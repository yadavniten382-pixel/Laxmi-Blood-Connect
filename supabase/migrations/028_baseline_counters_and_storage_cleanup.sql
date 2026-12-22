-- ============================================================================
-- Laxmi Blood Connect (LBC) — Baseline Counters & Full Storage Delete Policies
-- Migration: 028_baseline_counters_and_storage_cleanup.sql
-- Safe & idempotent: run once in your Supabase SQL Editor.
--
-- Features:
--   1. Adds `impact_counters` inside public.site_settings so admins can set
--      historical baseline counts for campaigns done and blood donations /
--      cases solved before the portal launched.
--   2. Updates public.get_public_portal_counts() to add baseline counts to live
--      database counts automatically.
--   3. Ensures admins can permanently delete files across all LBC Storage
--      buckets when records are deleted from the Admin Panel (so storage is
--      not consumed by orphaned files).
-- ============================================================================

-- 1. Seed baseline counters in site_settings (safe if already present)
INSERT INTO public.site_settings (key, value)
VALUES (
  'impact_counters',
  jsonb_build_object(
    'base_campaigns', 0,
    'base_cases_solved', 0
  )
)
ON CONFLICT (key) DO NOTHING;

-- 2. Update aggregate public counter RPC to include admin baseline counters
CREATE OR REPLACE FUNCTION public.get_public_portal_counts()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH cfg AS (
    SELECT
      GREATEST(0, COALESCE((value->>'base_campaigns')::int, 0)) AS base_campaigns,
      GREATEST(0, COALESCE((value->>'base_cases_solved')::int, 0)) AS base_cases_solved
    FROM public.site_settings
    WHERE key = 'impact_counters'
    UNION ALL
    SELECT 0, 0
    LIMIT 1
  ),
  req AS (
    SELECT
      COUNT(*) FILTER (WHERE status = 'pending')::int AS pending,
      COUNT(*) FILTER (WHERE status = 'verified')::int AS verified,
      COUNT(*) FILTER (WHERE status IN ('pending', 'verified'))::int AS open_pending,
      COUNT(*) FILTER (WHERE status = 'fulfilled')::int AS raw_fulfilled,
      COUNT(*) FILTER (WHERE status = 'cancelled')::int AS cancelled
    FROM public.blood_requests
  ),
  camp AS (
    SELECT COUNT(*)::int AS raw_campaigns
    FROM public.campaigns
    WHERE is_published = TRUE
  )
  SELECT jsonb_build_object(
    'pending', req.pending,
    'verified', req.verified,
    'open_pending', req.open_pending,
    'raw_fulfilled', req.raw_fulfilled,
    'fulfilled', (cfg.base_cases_solved + req.raw_fulfilled),
    'cancelled', req.cancelled,
    'total_handled', (req.open_pending + cfg.base_cases_solved + req.raw_fulfilled),
    'verified_donors', (SELECT COUNT(*)::int FROM public.donors WHERE public_display_consent = TRUE),
    'raw_campaigns', camp.raw_campaigns,
    'total_campaigns', (cfg.base_campaigns + camp.raw_campaigns),
    'base_campaigns', cfg.base_campaigns,
    'base_cases_solved', cfg.base_cases_solved
  )
  FROM cfg, req, camp;
$$;

REVOKE ALL ON FUNCTION public.get_public_portal_counts() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_portal_counts() TO anon, authenticated;

-- 3. Ensure admins can permanently delete orphaned files from all LBC buckets
DROP POLICY IF EXISTS "Admins delete files across all LBC buckets" ON storage.objects;
CREATE POLICY "Admins delete files across all LBC buckets"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id IN (
      'profile-images',
      'donor-images',
      'team-images',
      'organization-logos',
      'organization-qr',
      'campaign-images',
      'gallery-images',
      'blog-images',
      'beneficiary-images',
      'beneficiary-documents',
      'donation-receipts',
      'policy-documents',
      'public-media'
    )
    AND public.is_admin()
  );

-- 4. Ensure feedback delete policy exists for admins
DROP POLICY IF EXISTS "Admins delete feedback" ON public.feedback;
CREATE POLICY "Admins delete feedback"
  ON public.feedback FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
