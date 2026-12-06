-- ============================================================================
-- 016_otp_strict_provisioning.sql
-- Enforces strict OTP-first user provisioning:
--   1. Only OTP-verified accounts (otp_verified = true) are inserted into app_user.
--   2. confirm_verified_app_user RPC confirms email_confirmed_at, marks otp_verified,
--      and creates the initial 'pending' app_user row AFTER OTP verification.
--   3. purge_unverified_oauth_user RPC cleans up unverified/unregistered OAuth attempts
--      so unverified or unregistered users never linger in auth.users or app_user.
-- ============================================================================

-- 1. Allow authenticated users to read/insert/update only via controlled flows
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'app_user' AND policyname = 'app_user_self_insert'
    ) THEN
        CREATE POLICY app_user_self_insert ON public.app_user
            FOR INSERT WITH CHECK (id = auth.uid());
    END IF;
END $$;

-- 2. Trigger: Do NOT auto-provision app_user before OTP verification
--    (Only auto-provision if raw_user_meta_data->>'otp_verified' = 'true' or seeded superadmin)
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
            CASE WHEN LOWER(COALESCE(NEW.email, '')) = 'superadmin@hope.com' THEN 'superadmin'::user_role ELSE 'user'::user_role END,
            CASE WHEN LOWER(COALESCE(NEW.email, '')) = 'superadmin@hope.com' THEN 'active'::user_status ELSE 'pending'::user_status END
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

-- 3. SECURITY DEFINER RPC: Provision app_user strictly AFTER Nodemailer OTP succeeds
CREATE OR REPLACE FUNCTION public.confirm_verified_app_user(
    p_user_id UUID,
    p_email TEXT,
    p_firstname TEXT,
    p_lastname TEXT,
    p_clear_password BOOLEAN DEFAULT FALSE
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
    v_clean_email TEXT := LOWER(TRIM(COALESCE(p_email, '')));
BEGIN
    IF p_user_id IS NULL OR v_clean_email = '' THEN
        RETURN FALSE;
    END IF;

    -- Confirm the matching auth.users record and mark otp_verified = true
    UPDATE auth.users
    SET email_confirmed_at = COALESCE(email_confirmed_at, NOW()),
        raw_user_meta_data = COALESCE(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object(
            'otp_verified', TRUE,
            'firstname', COALESCE(NULLIF(TRIM(p_firstname), ''), 'User'),
            'lastname', COALESCE(NULLIF(TRIM(p_lastname), ''), 'Member')
        ),
        encrypted_password = CASE WHEN p_clear_password THEN NULL ELSE encrypted_password END,
        updated_at = NOW()
    WHERE id = p_user_id
      AND LOWER(email) = v_clean_email;

    IF NOT FOUND THEN
        RETURN FALSE;
    END IF;

    -- Insert initial pending user into public.app_user (preserving active/admin if already existed)
    INSERT INTO public.app_user (id, email, firstname, lastname, role, status)
    VALUES (
        p_user_id,
        v_clean_email,
        COALESCE(NULLIF(TRIM(p_firstname), ''), 'User'),
        COALESCE(NULLIF(TRIM(p_lastname), ''), 'Member'),
        'user',
        'pending'
    )
    ON CONFLICT (id) DO UPDATE SET
        email = EXCLUDED.email,
        firstname = COALESCE(NULLIF(EXCLUDED.firstname, ''), public.app_user.firstname),
        lastname = COALESCE(NULLIF(EXCLUDED.lastname, ''), public.app_user.lastname),
        updated_at = NOW();

    RETURN TRUE;
END;
$$;

GRANT EXECUTE ON FUNCTION public.confirm_verified_app_user(UUID, TEXT, TEXT, TEXT, BOOLEAN) TO anon, authenticated, service_role;

-- 4. SECURITY DEFINER RPC: Purge unverified/unregistered OAuth attempt
CREATE OR REPLACE FUNCTION public.purge_unverified_oauth_user(
    p_user_id UUID,
    p_delete_auth BOOLEAN DEFAULT TRUE
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
    v_existing_status TEXT;
    v_existing_role TEXT;
    v_otp_verified BOOLEAN;
BEGIN
    IF p_user_id IS NULL OR auth.uid() IS DISTINCT FROM p_user_id THEN
        RETURN FALSE;
    END IF;

    SELECT status::TEXT, role::TEXT INTO v_existing_status, v_existing_role
    FROM public.app_user
    WHERE id = p_user_id;

    SELECT COALESCE((raw_user_meta_data->>'otp_verified')::BOOLEAN, FALSE)
    INTO v_otp_verified
    FROM auth.users
    WHERE id = p_user_id;

    -- Safety guard: NEVER purge verified, active, blocked, or admin accounts
    IF v_otp_verified THEN
        RETURN FALSE;
    END IF;

    IF v_existing_status IS NOT NULL AND (v_existing_status != 'pending' OR v_existing_role != 'user') THEN
        RETURN FALSE;
    END IF;

    DELETE FROM public.app_user
    WHERE id = p_user_id
      AND status = 'pending'
      AND role = 'user';

    IF p_delete_auth THEN
        DELETE FROM auth.identities WHERE user_id = p_user_id;
        DELETE FROM auth.sessions WHERE user_id = p_user_id;
        DELETE FROM auth.users WHERE id = p_user_id;
    END IF;

    RETURN TRUE;
END;
$$;

GRANT EXECUTE ON FUNCTION public.purge_unverified_oauth_user(UUID, BOOLEAN) TO authenticated, service_role;
