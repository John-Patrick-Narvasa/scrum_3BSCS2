-- =====================================================================
-- 021_grant_role_requests_and_notifications.sql
-- Grants table-level privileges to authenticated and service_role on
-- public.role_preset, public.role_request, and public.notification so
-- RLS policies can operate without 42501 permission denied errors.
-- =====================================================================

GRANT SELECT ON public.role_preset TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE ON public.role_request TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE ON public.notification TO authenticated, service_role;
