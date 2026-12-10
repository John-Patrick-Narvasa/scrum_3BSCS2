-- =====================================================================
-- 020_fix_auth_trigger_and_app_user_grants.sql
-- Ensures public.handle_new_auth_user() matches the VARCHAR(20) schema
-- (no user_role enum reference) and grants service_role table access
-- on public.app_user for server-side OTP provisioning.
-- =====================================================================

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF (
        COALESCE(NEW.raw_user_meta_data->>'otp_verified', 'false') = 'true'
        OR LOWER(COALESCE(NEW.email, '')) = 'superadmin@hope.com'
    )
    AND (NEW.email_confirmed_at IS NOT NULL OR NEW.confirmed_at IS NOT NULL)
    THEN
        INSERT INTO public.app_user (id, email, firstname, lastname, role, status)
        VALUES (
            NEW.id,
            LOWER(COALESCE(NEW.email, '')),
            COALESCE(NULLIF(NEW.raw_user_meta_data->>'firstname', ''), NULLIF(NEW.raw_user_meta_data->>'first_name', ''), split_part(COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email, 'User'), ' ', 1)),
            COALESCE(NULLIF(NEW.raw_user_meta_data->>'lastname', ''), NULLIF(NEW.raw_user_meta_data->>'last_name', ''), NULLIF(split_part(COALESCE(NEW.raw_user_meta_data->>'full_name', ''), ' ', 2), ''), 'Account'),
            CASE WHEN LOWER(COALESCE(NEW.email, '')) = 'superadmin@hope.com' THEN 'superadmin' ELSE 'user' END,
            CASE WHEN LOWER(COALESCE(NEW.email, '')) = 'superadmin@hope.com' THEN 'active' ELSE 'pending' END
        )
        ON CONFLICT (id) DO UPDATE SET
            email = EXCLUDED.email,
            updated_at = NOW();
    END IF;
    RETURN NEW;
END;
$$;

GRANT SELECT, INSERT, UPDATE ON public.app_user TO service_role;
