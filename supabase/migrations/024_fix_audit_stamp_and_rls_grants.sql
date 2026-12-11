-- =====================================================================
-- 024_fix_audit_stamp_and_rls_grants.sql
-- 1. Widen stamp (to VARCHAR(120)) across all 10 business tables and
--    audit_log.action_by (to VARCHAR(120)) so OAuth users with longer
--    names never fail triggers with "value too long for type varchar(60)".
-- 2. Cap audit_user() length inside audit_stamp() and trg_audit_log()
--    as a defensive guard.
-- 3. Make ID generator RPCs SECURITY DEFINER and guard next_empno()
--    against non-numeric IDs.
-- 4. Ensure EXECUTE grants on add_price, create_sale, update_sale_line.
-- =====================================================================

-- 1. Widen audit_log.action_by and business table stamp columns
ALTER TABLE public.audit_log
    ALTER COLUMN action_by TYPE VARCHAR(120);

DO $$
DECLARE
    t TEXT;
BEGIN
    FOREACH t IN ARRAY ARRAY[
        'employee', 'department', 'job', 'jobhistory',
        'customer', 'sales', 'salesdetail', 'product',
        'payment', 'pricehist'
    ]
    LOOP
        EXECUTE format('ALTER TABLE public.%I ALTER COLUMN stamp TYPE VARCHAR(120)', t);
    END LOOP;
END $$;

-- 2. Defensive length cap in audit_stamp() & trg_audit_log()
CREATE OR REPLACE FUNCTION public.audit_stamp(p_action TEXT) RETURNS TEXT
LANGUAGE sql STABLE AS $$
    SELECT p_action || ' ' || LEFT(audit_user(), 80) || ' ' ||
           to_char(now() AT TIME ZONE 'Asia/Manila', 'YYYY-MM-DD HH12:MI AM');
$$;

CREATE OR REPLACE FUNCTION public.trg_audit_log() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_action TEXT;
    v_key    TEXT;
BEGIN
    SELECT string_agg(to_jsonb(NEW) ->> k, '|' ORDER BY ord)
      INTO v_key
      FROM unnest(TG_ARGV) WITH ORDINALITY AS t(k, ord);

    IF TG_OP = 'INSERT' THEN
        INSERT INTO public.audit_log (table_name, action, record_key, old_values, new_values, action_by)
        VALUES (TG_TABLE_NAME, 'ADD', v_key, NULL, to_jsonb(NEW), LEFT(audit_user(), 120));
    ELSE
        IF (to_jsonb(OLD) - 'stamp') = (to_jsonb(NEW) - 'stamp') THEN
            RETURN NULL;
        END IF;
        v_action := CASE
                      WHEN NOT OLD.is_deleted AND NEW.is_deleted THEN 'DELETE'
                      WHEN OLD.is_deleted AND NOT NEW.is_deleted THEN 'RESTORE'
                      ELSE 'EDIT'
                    END;
        INSERT INTO public.audit_log (table_name, action, record_key, old_values, new_values, action_by)
        VALUES (TG_TABLE_NAME, v_action, v_key, to_jsonb(OLD), to_jsonb(NEW), LEFT(audit_user(), 120));
    END IF;
    RETURN NULL;
END;
$$;

-- 3. Harden ID generators as SECURITY DEFINER
CREATE OR REPLACE FUNCTION public.next_custno() RETURNS VARCHAR(5)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_max INT;
BEGIN
    SELECT COALESCE(MAX(SUBSTRING(custno FROM 2)::INT), 0) + 1
    INTO v_max
    FROM public.customer
    WHERE custno ~ '^C[0-9]+$';
    RETURN 'C' || LPAD(v_max::TEXT, 4, '0');
END;
$$;

CREATE OR REPLACE FUNCTION public.next_empno() RETURNS VARCHAR(5)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_max INT;
BEGIN
    SELECT COALESCE(MAX(empno::INT), 0) + 1
    INTO v_max
    FROM public.employee
    WHERE empno ~ '^[0-9]+$';
    RETURN LPAD(v_max::TEXT, 5, '0');
END;
$$;

CREATE OR REPLACE FUNCTION public.next_transno() RETURNS VARCHAR(8)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_max INT;
BEGIN
    SELECT COALESCE(MAX(SUBSTRING(transno FROM 3)::INT), 0) + 1
    INTO v_max
    FROM public.sales
    WHERE transno ~ '^TR[0-9]+$';
    RETURN 'TR' || LPAD(v_max::TEXT, 6, '0');
END;
$$;

CREATE OR REPLACE FUNCTION public.next_orno() RETURNS VARCHAR(8)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_max INT;
BEGIN
    SELECT COALESCE(MAX(SUBSTRING(orno FROM 3)::INT), 0) + 1
    INTO v_max
    FROM public.payment
    WHERE orno ~ '^OR[0-9]+$';
    RETURN 'OR' || LPAD(v_max::TEXT, 6, '0');
END;
$$;

-- 4. Ensure authenticated EXECUTE grants on operational RPCs
GRANT EXECUTE ON FUNCTION public.add_price(VARCHAR, DATE, DECIMAL) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.create_sale(VARCHAR, VARCHAR, DATE, JSONB) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.update_sale_line(VARCHAR, VARCHAR, DECIMAL) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.next_custno() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.next_empno() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.next_transno() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.next_orno() TO authenticated, service_role;
