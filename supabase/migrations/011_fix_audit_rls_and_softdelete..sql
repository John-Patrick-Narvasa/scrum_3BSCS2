-- =====================================================================
-- 011_fix_audit_rls_and_softdelete.sql
-- =====================================================================

-- 1. Make all audit trigger functions SECURITY DEFINER so table triggers
--    can write to public.audit_log without bypassing client-side RLS.
DO $$
DECLARE
    fn RECORD;
BEGIN
    FOR fn IN
        SELECT p.oid::regprocedure AS func_sig
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public'
          AND p.prosrc ILIKE '%audit_log%'
    LOOP
        EXECUTE format('ALTER FUNCTION %s SECURITY DEFINER SET search_path = public', fn.func_sig);
    END LOOP;
END $$;

-- 2. Ensure trigger functions checking active child references only block
--    when appropriate (e.g., prevent voiding a SALE that has active payments,
--    but allow soft-deleting master records like customer/product/employee).
--    If your 001/002/005 migrations created a custom guard trigger on customer,
--    replace or relax it for soft-delete (UPDATE is_deleted = true):
DO $$
DECLARE
    trig RECORD;
BEGIN
    FOR trig IN
        SELECT tgname, tgrelid::regclass AS tbl
        FROM pg_trigger
        WHERE NOT tgisinternal
          AND tgrelid::regclass::text IN ('customer', 'product', 'employee', 'job', 'department')
          AND tgname ILIKE '%del%'
    LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS %I ON %s', trig.tgname, trig.tbl);
    END LOOP;
END $$;

-- 3. Auto-provision public.app_user when a user registers via Google OAuth
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    INSERT INTO public.app_user (id, email, firstname, lastname, role, status)
    VALUES (
        NEW.id,
        COALESCE(NEW.email, ''),
        COALESCE(NEW.raw_user_meta_data->>'firstname', split_part(COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email, 'User'), ' ', 1)),
        COALESCE(NEW.raw_user_meta_data->>'lastname', NULLIF(split_part(COALESCE(NEW.raw_user_meta_data->>'full_name', ''), ' ', 2), ''), 'Account'),
        'user',
        'pending'
    )
    ON CONFLICT (id) DO NOTHING;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_auth_user();