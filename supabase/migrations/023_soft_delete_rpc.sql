-- =====================================================================
-- 023_soft_delete_rpc.sql
-- SECURITY DEFINER RPC for single-row soft deletes across all 10
-- business tables so active users with *_DEL rights (including non-admin
-- work admins) can soft-delete without RLS UPDATE/SELECT conflicts.
-- Table triggers (trg_check_children, trg_set_stamp, trg_audit_log)
-- still run normally and audit_user() still resolves auth.uid().
-- =====================================================================

CREATE OR REPLACE FUNCTION public.soft_delete_record(
    p_entity TEXT,
    p_key1   TEXT,
    p_key2   TEXT DEFAULT NULL,
    p_key3   TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_required_right VARCHAR;
BEGIN
    IF NOT is_active() THEN
        RAISE EXCEPTION 'Access Denied: Account must be active to delete records.';
    END IF;

    v_required_right := CASE p_entity
        WHEN 'customer'    THEN 'CUST_DEL'
        WHEN 'product'     THEN 'PROD_DEL'
        WHEN 'pricehist'   THEN 'PRICE_DEL'
        WHEN 'employee'    THEN 'EMP_DEL'
        WHEN 'department'  THEN 'DEPT_DEL'
        WHEN 'job'         THEN 'JOB_DEL'
        WHEN 'jobhistory'  THEN 'JHIST_DEL'
        WHEN 'sales'       THEN 'SALE_DEL'
        WHEN 'salesdetail' THEN 'SDTL_DEL'
        WHEN 'payment'     THEN 'PAY_DEL'
        ELSE NULL
    END;

    IF v_required_right IS NULL THEN
        RAISE EXCEPTION 'Unknown entity type: %', p_entity;
    END IF;

    IF NOT (is_admin() OR has_right(v_required_right)) THEN
        RAISE EXCEPTION 'Access Denied: Missing % permission.', v_required_right;
    END IF;

    CASE p_entity
        WHEN 'customer' THEN
            UPDATE public.customer SET is_deleted = true WHERE custno = p_key1;
        WHEN 'product' THEN
            UPDATE public.product SET is_deleted = true WHERE prodcode = p_key1;
        WHEN 'pricehist' THEN
            UPDATE public.pricehist SET is_deleted = true WHERE effdate = p_key1::DATE AND prodcode = p_key2;
        WHEN 'employee' THEN
            UPDATE public.employee SET is_deleted = true WHERE empno = p_key1;
        WHEN 'department' THEN
            UPDATE public.department SET is_deleted = true WHERE deptcode = p_key1;
        WHEN 'job' THEN
            UPDATE public.job SET is_deleted = true WHERE jobcode = p_key1;
        WHEN 'jobhistory' THEN
            UPDATE public.jobhistory SET is_deleted = true WHERE empno = p_key1 AND jobcode = p_key2 AND effdate = p_key3::DATE;
        WHEN 'sales' THEN
            UPDATE public.salesdetail SET is_deleted = true WHERE transno = p_key1 AND NOT is_deleted;
            UPDATE public.sales SET is_deleted = true WHERE transno = p_key1;
        WHEN 'salesdetail' THEN
            UPDATE public.salesdetail SET is_deleted = true WHERE transno = p_key1 AND prodcode = p_key2;
        WHEN 'payment' THEN
            UPDATE public.payment SET is_deleted = true WHERE orno = p_key1;
    END CASE;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.soft_delete_record(TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.soft_delete_record(TEXT, TEXT, TEXT, TEXT) TO authenticated, service_role;
