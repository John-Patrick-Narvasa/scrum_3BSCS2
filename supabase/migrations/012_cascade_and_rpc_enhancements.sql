-- =====================================================================
-- 012_systemwide_enhancements.sql
-- =====================================================================

-- 1. Add Price RPC (matches prod.service.ts signature)
CREATE OR REPLACE FUNCTION public.add_price(
    p_prodcode VARCHAR(6),
    p_effdate DATE,
    p_unitprice DECIMAL(10,2)
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NOT has_right('PRICE_ADD') THEN
        RAISE EXCEPTION 'Access Denied: Missing PRICE_ADD permission.';
    END IF;

    IF p_unitprice <= 0 THEN
        RAISE EXCEPTION 'Unit price must be greater than zero.';
    END IF;

    INSERT INTO public.pricehist (prodcode, effdate, unitprice, is_deleted)
    VALUES (p_prodcode, p_effdate, p_unitprice, false)
    ON CONFLICT (prodcode, effdate)
    DO UPDATE SET unitprice = EXCLUDED.unitprice, is_deleted = false;
END;
$$;

-- 2. Sequential Product Code Generator per Prefix (e.g. EL -> EL001, EL002)
CREATE OR REPLACE FUNCTION public.next_prodcode(p_prefix TEXT DEFAULT 'PR')
RETURNS VARCHAR(6)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_clean_prefix VARCHAR(3);
    v_max_num INT;
BEGIN
    v_clean_prefix := UPPER(REGEXP_REPLACE(COALESCE(NULLIF(TRIM(p_prefix), ''), 'PR'), '[^A-Za-z]', '', 'g'));
    IF LENGTH(v_clean_prefix) = 0 THEN
        v_clean_prefix := 'PR';
    END IF;
    v_clean_prefix := LEFT(v_clean_prefix, 3);

    SELECT COALESCE(
        MAX(NULLIF(REGEXP_REPLACE(prodcode, '^' || v_clean_prefix, ''), '')::INT),
        0
    )
    INTO v_max_num
    FROM public.product
    WHERE prodcode ~ ('^' || v_clean_prefix || '[0-9]+$');

    RETURN v_clean_prefix || LPAD((v_max_num + 1)::TEXT, 6 - LENGTH(v_clean_prefix), '0');
END;
$$;

-- 3. Email Existence Check RPC for Registration / Reset Pre-Check
CREATE OR REPLACE FUNCTION public.check_email_status(p_email TEXT)
RETURNS TABLE(exists_in_auth BOOLEAN, account_status TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN QUERY
    SELECT
        TRUE AS exists_in_auth,
        COALESCE(au.status, 'pending')::TEXT AS account_status
    FROM public.app_user au
    WHERE LOWER(au.email) = LOWER(TRIM(p_email))
    LIMIT 1;

    IF NOT FOUND THEN
        RETURN QUERY SELECT FALSE, NULL::TEXT;
    END IF;
END;
$$;

-- 4. Preview Related Active Rows Before Soft-Delete
CREATE OR REPLACE FUNCTION public.preview_delete_impact(
    p_entity TEXT,
    p_key TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_sales_count INT := 0;
    v_detail_count INT := 0;
    v_payment_count INT := 0;
    v_jhist_count INT := 0;
    v_price_count INT := 0;
BEGIN
    CASE p_entity
        WHEN 'customer' THEN
            SELECT COUNT(*) INTO v_sales_count FROM public.sales WHERE custno = p_key AND NOT is_deleted;
            SELECT COUNT(*) INTO v_detail_count FROM public.salesdetail sd JOIN public.sales s ON sd.transno = s.transno WHERE s.custno = p_key AND NOT sd.is_deleted;
            SELECT COUNT(*) INTO v_payment_count FROM public.payment p JOIN public.sales s ON p.transno = s.transno WHERE s.custno = p_key AND NOT p.is_deleted;
            RETURN jsonb_build_object('sales', v_sales_count, 'salesdetails', v_detail_count, 'payments', v_payment_count);

        WHEN 'employee' THEN
            SELECT COUNT(*) INTO v_jhist_count FROM public.jobhistory WHERE empno = p_key AND NOT is_deleted;
            SELECT COUNT(*) INTO v_sales_count FROM public.sales WHERE empno = p_key AND NOT is_deleted;
            RETURN jsonb_build_object('jobhistory', v_jhist_count, 'sales', v_sales_count);

        WHEN 'department' THEN
            SELECT COUNT(*) INTO v_jhist_count FROM public.jobhistory WHERE deptcode = p_key AND NOT is_deleted;
            RETURN jsonb_build_object('jobhistory', v_jhist_count);

        WHEN 'job' THEN
            SELECT COUNT(*) INTO v_jhist_count FROM public.jobhistory WHERE jobcode = p_key AND NOT is_deleted;
            RETURN jsonb_build_object('jobhistory', v_jhist_count);

        WHEN 'product' THEN
            SELECT COUNT(*) INTO v_price_count FROM public.pricehist WHERE prodcode = p_key AND NOT is_deleted;
            SELECT COUNT(*) INTO v_detail_count FROM public.salesdetail WHERE prodcode = p_key AND NOT is_deleted;
            RETURN jsonb_build_object('pricehist', v_price_count, 'salesdetails', v_detail_count);

        WHEN 'sales' THEN
            SELECT COUNT(*) INTO v_detail_count FROM public.salesdetail WHERE transno = p_key AND NOT is_deleted;
            SELECT COUNT(*) INTO v_payment_count FROM public.payment WHERE transno = p_key AND NOT is_deleted;
            RETURN jsonb_build_object('salesdetails', v_detail_count, 'payments', v_payment_count);

        ELSE
            RETURN '{}'::JSONB;
    END CASE;
END;
$$;

-- 5. Cascade Soft-Delete & Cascade Restore RPCs
CREATE OR REPLACE FUNCTION public.cascade_soft_delete(
    p_entity TEXT,
    p_key TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    CASE p_entity
        WHEN 'customer' THEN
            UPDATE public.payment SET is_deleted = true WHERE transno IN (SELECT transno FROM public.sales WHERE custno = p_key) AND NOT is_deleted;
            UPDATE public.salesdetail SET is_deleted = true WHERE transno IN (SELECT transno FROM public.sales WHERE custno = p_key) AND NOT is_deleted;
            UPDATE public.sales SET is_deleted = true WHERE custno = p_key AND NOT is_deleted;
            UPDATE public.customer SET is_deleted = true WHERE custno = p_key;

        WHEN 'employee' THEN
            UPDATE public.jobhistory SET is_deleted = true WHERE empno = p_key AND NOT is_deleted;
            UPDATE public.payment SET is_deleted = true WHERE transno IN (SELECT transno FROM public.sales WHERE empno = p_key) AND NOT is_deleted;
            UPDATE public.salesdetail SET is_deleted = true WHERE transno IN (SELECT transno FROM public.sales WHERE empno = p_key) AND NOT is_deleted;
            UPDATE public.sales SET is_deleted = true WHERE empno = p_key AND NOT is_deleted;
            UPDATE public.employee SET is_deleted = true WHERE empno = p_key;

        WHEN 'department' THEN
            UPDATE public.jobhistory SET is_deleted = true WHERE deptcode = p_key AND NOT is_deleted;
            UPDATE public.department SET is_deleted = true WHERE deptcode = p_key;

        WHEN 'job' THEN
            UPDATE public.jobhistory SET is_deleted = true WHERE jobcode = p_key AND NOT is_deleted;
            UPDATE public.job SET is_deleted = true WHERE jobcode = p_key;

        WHEN 'product' THEN
            UPDATE public.pricehist SET is_deleted = true WHERE prodcode = p_key AND NOT is_deleted;
            UPDATE public.salesdetail SET is_deleted = true WHERE prodcode = p_key AND NOT is_deleted;
            UPDATE public.product SET is_deleted = true WHERE prodcode = p_key;

        WHEN 'sales' THEN
            UPDATE public.payment SET is_deleted = true WHERE transno = p_key AND NOT is_deleted;
            UPDATE public.salesdetail SET is_deleted = true WHERE transno = p_key AND NOT is_deleted;
            UPDATE public.sales SET is_deleted = true WHERE transno = p_key;

        ELSE
            RAISE EXCEPTION 'Unknown entity type: %', p_entity;
    END CASE;
END;
$$;

CREATE OR REPLACE FUNCTION public.cascade_restore(
    p_entity TEXT,
    p_key TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NOT is_admin() THEN
        RAISE EXCEPTION 'Access Denied: Only Admin or Superadmin can restore records.';
    END IF;

    CASE p_entity
        WHEN 'customer' THEN
            UPDATE public.customer SET is_deleted = false WHERE custno = p_key;
            UPDATE public.sales SET is_deleted = false WHERE custno = p_key;
            UPDATE public.salesdetail SET is_deleted = false WHERE transno IN (SELECT transno FROM public.sales WHERE custno = p_key);
            UPDATE public.payment SET is_deleted = false WHERE transno IN (SELECT transno FROM public.sales WHERE custno = p_key);

        WHEN 'employee' THEN
            UPDATE public.employee SET is_deleted = false WHERE empno = p_key;
            UPDATE public.jobhistory SET is_deleted = false WHERE empno = p_key;
            UPDATE public.sales SET is_deleted = false WHERE empno = p_key;
            UPDATE public.salesdetail SET is_deleted = false WHERE transno IN (SELECT transno FROM public.sales WHERE empno = p_key);
            UPDATE public.payment SET is_deleted = false WHERE transno IN (SELECT transno FROM public.sales WHERE empno = p_key);

        WHEN 'department' THEN
            UPDATE public.department SET is_deleted = false WHERE deptcode = p_key;
            UPDATE public.jobhistory SET is_deleted = false WHERE deptcode = p_key;

        WHEN 'job' THEN
            UPDATE public.job SET is_deleted = false WHERE jobcode = p_key;
            UPDATE public.jobhistory SET is_deleted = false WHERE jobcode = p_key;

        WHEN 'product' THEN
            UPDATE public.product SET is_deleted = false WHERE prodcode = p_key;
            UPDATE public.pricehist SET is_deleted = false WHERE prodcode = p_key;
            UPDATE public.salesdetail SET is_deleted = false WHERE prodcode = p_key;

        WHEN 'sales' THEN
            UPDATE public.sales SET is_deleted = false WHERE transno = p_key;
            UPDATE public.salesdetail SET is_deleted = false WHERE transno = p_key;
            UPDATE public.payment SET is_deleted = false WHERE transno = p_key;

        ELSE
            RAISE EXCEPTION 'Unknown entity type: %', p_entity;
    END CASE;
END;
$$;