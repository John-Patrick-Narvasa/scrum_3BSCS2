-- =====================================================================
-- 014_auth_recovery_rpc.sql : Secure Password Reset & Auth Recovery RPC
-- =====================================================================

CREATE OR REPLACE FUNCTION public.reset_user_password(
    p_email TEXT,
    p_new_password TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, extensions
AS $$
BEGIN
    UPDATE auth.users
    SET encrypted_password = extensions.crypt(p_new_password, extensions.gen_salt('bf')),
        updated_at = NOW()
    WHERE LOWER(email) = LOWER(TRIM(p_email));

    IF NOT FOUND THEN
        RETURN FALSE;
    END IF;

    RETURN TRUE;
END;
$$;
