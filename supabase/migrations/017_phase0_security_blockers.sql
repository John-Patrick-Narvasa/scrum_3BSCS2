-- =====================================================================
-- 017_phase0_security_blockers.sql
-- Phase 0 Security Hardening:
--   0.2 Revoke execute on privileged/enumeration RPCs from PUBLIC/anon/authenticated
--   0.3 Add is_active() + is_admin()/has_right() guard inside cascade_soft_delete
-- =====================================================================

-- 0.2 Revoke execute on privileged & enumeration RPCs from PUBLIC, anon, authenticated
REVOKE EXECUTE ON FUNCTION public.reset_user_password(TEXT, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.confirm_verified_app_user(UUID, TEXT, TEXT, TEXT, BOOLEAN) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.check_email_status(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.preview_delete_impact(TEXT, TEXT) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.reset_user_password(TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.confirm_verified_app_user(UUID, TEXT, TEXT, TEXT, BOOLEAN) TO service_role;
GRANT EXECUTE ON FUNCTION public.check_email_status(TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.preview_delete_impact(TEXT, TEXT) TO service_role;

-- 0.3 Enforce authorization inside cascade_soft_delete
CREATE OR REPLACE FUNCTION public.cascade_soft_delete(
    p_entity TEXT,
    p_key TEXT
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
        WHEN 'customer'   THEN 'CUST_DEL'
        WHEN 'employee'   THEN 'EMP_DEL'
        WHEN 'department' THEN 'DEPT_DEL'
        WHEN 'job'        THEN 'JOB_DEL'
        WHEN 'product'    THEN 'PROD_DEL'
        WHEN 'sales'      THEN 'SALE_DEL'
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
    END CASE;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.cascade_soft_delete(TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cascade_soft_delete(TEXT, TEXT) TO authenticated, service_role;
