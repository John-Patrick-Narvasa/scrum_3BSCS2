-- =====================================================================
-- 019_restrict_role_requests_to_active_users.sql
-- Restricts role/access request submission to active (approved) users
-- only, at both the RLS policy and submit_role_request RPC layers.
-- =====================================================================

-- 1. Tighten INSERT RLS policy on public.role_request to require status = 'active'
DROP POLICY IF EXISTS role_request_insert ON public.role_request;

CREATE POLICY role_request_insert ON public.role_request
    FOR INSERT TO authenticated
    WITH CHECK (
        user_id = auth.uid()
        AND EXISTS (
            SELECT 1 FROM public.app_user
            WHERE id = auth.uid() AND status = 'active'
        )
    );

-- 2. Update submit_role_request RPC to reject pending (non-active) accounts
CREATE OR REPLACE FUNCTION public.submit_role_request(
    p_requested_roles TEXT[],
    p_reason TEXT
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_user public.app_user%ROWTYPE;
    v_recent_count INT;
    v_request_id UUID;
    v_requires_superadmin BOOLEAN;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Authentication required.';
    END IF;

    SELECT * INTO v_user FROM public.app_user WHERE id = v_uid;
    IF v_user.id IS NULL THEN
        RAISE EXCEPTION 'User profile not found.';
    END IF;

    IF v_user.status = 'blocked' THEN
        RAISE EXCEPTION 'Blocked accounts cannot submit access requests.';
    END IF;

    IF v_user.status <> 'active' THEN
        RAISE EXCEPTION 'Pending accounts cannot submit role requests until approved by an administrator.';
    END IF;

    IF p_requested_roles IS NULL OR array_length(p_requested_roles, 1) IS NULL THEN
        RAISE EXCEPTION 'Select at least one role to request.';
    END IF;

    IF NOT (p_requested_roles <@ ARRAY['CUST_ADMIN', 'HR_ADMIN', 'PROD_ADMIN', 'SALES_ADMIN', 'SYSTEM_ADMIN', 'SUPERADMIN']::TEXT[]) THEN
        RAISE EXCEPTION 'Invalid role key in request.';
    END IF;

    IF char_length(trim(COALESCE(p_reason, ''))) < 3 THEN
        RAISE EXCEPTION 'Please provide a brief reason (at least 3 characters).';
    END IF;

    IF EXISTS (SELECT 1 FROM public.role_request WHERE user_id = v_uid AND status = 'pending') THEN
        RAISE EXCEPTION 'You already have a pending access request. Cancel it before submitting a new one.';
    END IF;

    SELECT COUNT(*) INTO v_recent_count
    FROM public.role_request
    WHERE user_id = v_uid
      AND created_at >= NOW() - INTERVAL '24 hours';

    IF v_recent_count >= 3 THEN
        RAISE EXCEPTION 'Rate limit reached: maximum 3 access requests per 24 hours.';
    END IF;

    INSERT INTO public.role_request (user_id, requested_roles, reason)
    VALUES (v_uid, p_requested_roles, trim(p_reason))
    RETURNING id INTO v_request_id;

    v_requires_superadmin := p_requested_roles && ARRAY['SYSTEM_ADMIN', 'SUPERADMIN']::TEXT[];

    INSERT INTO public.notification (recipient_id, type, payload)
    SELECT
        au.id,
        'ROLE_REQUEST_SUBMITTED',
        jsonb_build_object(
            'request_id', v_request_id,
            'requester_id', v_uid,
            'requester_email', v_user.email,
            'requester_name', trim(COALESCE(v_user.firstname, '') || ' ' || COALESCE(v_user.lastname, '')),
            'requester_status', v_user.status,
            'requested_roles', to_jsonb(p_requested_roles),
            'reason', trim(p_reason)
        )
    FROM public.app_user au
    WHERE au.status = 'active'
      AND (
          au.role = 'superadmin'
          OR (NOT v_requires_superadmin AND au.role = 'admin')
      );

    RETURN v_request_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.submit_role_request(TEXT[], TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_role_request(TEXT[], TEXT) TO authenticated, service_role;
