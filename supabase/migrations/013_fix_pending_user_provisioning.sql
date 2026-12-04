-- ============================================================================
-- 013_fix_pending_user_provisioning.sql
-- Ensure app_user is only provisioned when email is confirmed or verified via OTP/OAuth
-- ============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    -- Only provision to public.app_user if the email has been verified/confirmed!
    IF NEW.email_confirmed_at IS NOT NULL OR NEW.confirmed_at IS NOT NULL THEN
        INSERT INTO public.app_user (id, email, firstname, lastname, role, status)
        VALUES (
            NEW.id,
            COALESCE(NEW.email, ''),
            COALESCE(NEW.raw_user_meta_data->>'firstname', split_part(COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email, 'User'), ' ', 1)),
            COALESCE(NEW.raw_user_meta_data->>'lastname', NULLIF(split_part(COALESCE(NEW.raw_user_meta_data->>'full_name', ''), ' ', 2), ''), 'Account'),
            'user',
            'pending'
        )
        ON CONFLICT (id) DO UPDATE SET
            email = EXCLUDED.email,
            updated_at = NOW();
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT OR UPDATE OF email_confirmed_at, confirmed_at ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_auth_user();
