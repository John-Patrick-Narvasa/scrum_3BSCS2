-- Migration 015: Password status check and password removal RPCs
-- Provides secure detection of whether a user has set a password,
-- and allows removing a password only if the account has an alternative login method (e.g. Google OAuth).

CREATE OR REPLACE FUNCTION public.user_has_password(p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT EXISTS (
    SELECT 1 FROM auth.users
    WHERE id = COALESCE(p_user_id, auth.uid())
      AND encrypted_password IS NOT NULL
      AND encrypted_password != ''
  );
$$;

GRANT EXECUTE ON FUNCTION public.user_has_password(UUID) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.remove_user_password(p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_providers jsonb;
  v_target_id UUID;
BEGIN
  v_target_id := COALESCE(p_user_id, auth.uid());

  IF v_target_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated.';
  END IF;

  -- Verify caller is the user or admin
  IF auth.uid() != v_target_id AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized to remove password.';
  END IF;

  SELECT raw_app_meta_data->'providers' INTO v_providers
  FROM auth.users
  WHERE id = v_target_id;

  -- Ensure they have google or oauth provider so they are not locked out
  IF v_providers IS NULL OR NOT (v_providers ? 'google') THEN
    RAISE EXCEPTION 'Cannot remove password: Account does not have an active Google OAuth provider attached.';
  END IF;

  UPDATE auth.users
  SET encrypted_password = NULL,
      updated_at = now()
  WHERE id = v_target_id;

  RETURN TRUE;
END;
$$;

GRANT EXECUTE ON FUNCTION public.remove_user_password(UUID) TO authenticated, service_role;
