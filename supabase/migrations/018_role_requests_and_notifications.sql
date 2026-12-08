-- =====================================================================
-- 018_role_requests_and_notifications.sql
-- Phase 4: Role-Request, Preset Mapping, and In-App Notifications
-- =====================================================================

-- 1. Role Preset Mapping Table (seeded from 003_access.sql right catalog)
CREATE TABLE IF NOT EXISTS public.role_preset (
    role_key   VARCHAR(30) NOT NULL,
    right_code VARCHAR(30) NOT NULL REFERENCES public.right_catalog(right_code) ON DELETE CASCADE,
    PRIMARY KEY (role_key, right_code)
);

INSERT INTO public.role_preset (role_key, right_code) VALUES
    -- CUST_ADMIN
    ('CUST_ADMIN', 'CUST_VIEW'),
    ('CUST_ADMIN', 'CUST_ADD'),
    ('CUST_ADMIN', 'CUST_EDIT'),
    ('CUST_ADMIN', 'CUST_DEL'),
    ('CUST_ADMIN', 'REP_TOPCUST'),
    -- HR_ADMIN
    ('HR_ADMIN', 'DEPT_VIEW'), ('HR_ADMIN', 'DEPT_ADD'), ('HR_ADMIN', 'DEPT_EDIT'), ('HR_ADMIN', 'DEPT_DEL'),
    ('HR_ADMIN', 'JOB_VIEW'),  ('HR_ADMIN', 'JOB_ADD'),  ('HR_ADMIN', 'JOB_EDIT'),  ('HR_ADMIN', 'JOB_DEL'),
    ('HR_ADMIN', 'EMP_VIEW'),  ('HR_ADMIN', 'EMP_ADD'),  ('HR_ADMIN', 'EMP_EDIT'),  ('HR_ADMIN', 'EMP_DEL'),
    ('HR_ADMIN', 'JHIST_VIEW'),('HR_ADMIN', 'JHIST_ADD'),('HR_ADMIN', 'JHIST_EDIT'),('HR_ADMIN', 'JHIST_DEL'),
    ('HR_ADMIN', 'REP_ACTEMP'), ('HR_ADMIN', 'REP_ALLEMP'), ('HR_ADMIN', 'REP_JOBHIST'),
    -- PROD_ADMIN
    ('PROD_ADMIN', 'PROD_VIEW'),  ('PROD_ADMIN', 'PROD_ADD'),  ('PROD_ADMIN', 'PROD_EDIT'),  ('PROD_ADMIN', 'PROD_DEL'),
    ('PROD_ADMIN', 'PRICE_VIEW'), ('PROD_ADMIN', 'PRICE_ADD'), ('PROD_ADMIN', 'PRICE_EDIT'), ('PROD_ADMIN', 'PRICE_DEL'),
    ('PROD_ADMIN', 'REP_PRODMASTER'), ('PROD_ADMIN', 'REP_TOPPROD'),
    -- SALES_ADMIN
    ('SALES_ADMIN', 'CUST_VIEW'), ('SALES_ADMIN', 'EMP_VIEW'), ('SALES_ADMIN', 'PROD_VIEW'), ('SALES_ADMIN', 'PRICE_VIEW'),
    ('SALES_ADMIN', 'SALE_VIEW'), ('SALES_ADMIN', 'SALE_ADD'), ('SALES_ADMIN', 'SALE_EDIT'), ('SALES_ADMIN', 'SALE_DEL'),
    ('SALES_ADMIN', 'SDTL_VIEW'), ('SALES_ADMIN', 'SDTL_ADD'), ('SALES_ADMIN', 'SDTL_EDIT'), ('SALES_ADMIN', 'SDTL_DEL'),
    ('SALES_ADMIN', 'PAY_VIEW'),  ('SALES_ADMIN', 'PAY_ADD'),  ('SALES_ADMIN', 'PAY_EDIT'),  ('SALES_ADMIN', 'PAY_DEL'),
    ('SALES_ADMIN', 'REP_TOPSALES'), ('SALES_ADMIN', 'REP_TOPCUST')
ON CONFLICT (role_key, right_code) DO NOTHING;

-- 2. Role Request Table
CREATE TABLE IF NOT EXISTS public.role_request (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL REFERENCES public.app_user(id) ON DELETE CASCADE,
    requested_roles TEXT[] NOT NULL CHECK (
        array_length(requested_roles, 1) >= 1
        AND requested_roles <@ ARRAY['CUST_ADMIN', 'HR_ADMIN', 'PROD_ADMIN', 'SALES_ADMIN', 'SYSTEM_ADMIN', 'SUPERADMIN']::TEXT[]
    ),
    reason          TEXT NOT NULL CHECK (char_length(trim(reason)) >= 3),
    status          VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
    decided_by      UUID REFERENCES public.app_user(id),
    decided_at      TIMESTAMPTZ,
    decision_note   TEXT,
    granted_rights  JSONB,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_role_request_pending_per_user
    ON public.role_request (user_id)
    WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS idx_role_request_status_created
    ON public.role_request (status, created_at DESC);

-- 3. In-App Notification Table
CREATE TABLE IF NOT EXISTS public.notification (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recipient_id UUID NOT NULL REFERENCES public.app_user(id) ON DELETE CASCADE,
    type         VARCHAR(50) NOT NULL,
    payload      JSONB NOT NULL DEFAULT '{}'::jsonb,
    read_at      TIMESTAMPTZ,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notification_recipient_unread
    ON public.notification (recipient_id, read_at, created_at DESC);

-- 4. RLS Policies
ALTER TABLE public.role_preset  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_request ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification ENABLE ROW LEVEL SECURITY;

CREATE POLICY role_preset_select ON public.role_preset
    FOR SELECT TO authenticated USING (true);

CREATE POLICY role_request_select ON public.role_request
    FOR SELECT TO authenticated
    USING (
        user_id = auth.uid()
        OR is_superadmin()
        OR (
            is_admin()
            AND NOT (requested_roles && ARRAY['SYSTEM_ADMIN', 'SUPERADMIN']::TEXT[])
        )
    );

CREATE POLICY role_request_insert ON public.role_request
    FOR INSERT TO authenticated
    WITH CHECK (
        user_id = auth.uid()
        AND EXISTS (
            SELECT 1 FROM public.app_user
            WHERE id = auth.uid() AND status <> 'blocked'
        )
    );

CREATE POLICY role_request_update ON public.role_request
    FOR UPDATE TO authenticated
    USING (
        (user_id = auth.uid() AND status = 'pending')
        OR is_superadmin()
        OR (
            is_admin()
            AND NOT (requested_roles && ARRAY['SYSTEM_ADMIN', 'SUPERADMIN']::TEXT[])
        )
    );

CREATE POLICY notification_select ON public.notification
    FOR SELECT TO authenticated
    USING (recipient_id = auth.uid());

CREATE POLICY notification_update ON public.notification
    FOR UPDATE TO authenticated
    USING (recipient_id = auth.uid());

-- 5. RPC: Submit Role Request (allows pending & active users; blocks 'blocked'; enforces 3/24h limit; notifies eligible reviewers)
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
