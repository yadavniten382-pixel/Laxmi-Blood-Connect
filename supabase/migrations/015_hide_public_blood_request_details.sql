-- ============================================================================
-- Laxmi Blood Connect (LBC) — Keep Blood Request Details Private (Counts Only)
-- Migration: 015_hide_public_blood_request_details.sql
-- Safe & idempotent: run once in your Supabase SQL Editor.
-- ============================================================================

-- 1. Remove the public blood request details view if it was created previously
DROP VIEW IF EXISTS public.public_blood_requests_view;

-- 2. Block anonymous reads of individual rows on public.blood_requests
REVOKE SELECT ON public.blood_requests FROM anon;

DROP POLICY IF EXISTS "Public read verified blood requests, users read own" ON public.blood_requests;
DROP POLICY IF EXISTS "Admins and owners read blood requests" ON public.blood_requests;
CREATE POLICY "Admins and owners read blood requests"
  ON public.blood_requests
  FOR SELECT
  TO authenticated
  USING (public.is_admin() OR auth.uid() = user_id);

-- 3. Keep guest & authenticated emergency submissions working (INSERT only)
DROP POLICY IF EXISTS "Anyone can create pending blood request" ON public.blood_requests;
CREATE POLICY "Anyone can create pending blood request"
  ON public.blood_requests
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    status = 'pending'
    AND (user_id IS NULL OR auth.uid() = user_id)
  );
GRANT INSERT ON public.blood_requests TO anon, authenticated;

-- 4. Keep aggregate-only counter RPC public so Pending/Fulfilled counts stay live
CREATE OR REPLACE FUNCTION public.get_public_portal_counts()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'pending', (SELECT COUNT(*)::int FROM public.blood_requests WHERE status = 'pending'),
    'verified', (SELECT COUNT(*)::int FROM public.blood_requests WHERE status = 'verified'),
    'open_pending', (SELECT COUNT(*)::int FROM public.blood_requests WHERE status IN ('pending', 'verified')),
    'fulfilled', (SELECT COUNT(*)::int FROM public.blood_requests WHERE status = 'fulfilled'),
    'cancelled', (SELECT COUNT(*)::int FROM public.blood_requests WHERE status = 'cancelled'),
    'total_handled', (SELECT COUNT(*)::int FROM public.blood_requests WHERE status IN ('pending', 'verified', 'fulfilled')),
    'verified_donors', (SELECT COUNT(*)::int FROM public.donors WHERE public_display_consent = TRUE)
  );
$$;

REVOKE ALL ON FUNCTION public.get_public_portal_counts() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_portal_counts() TO anon, authenticated;

-- Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
