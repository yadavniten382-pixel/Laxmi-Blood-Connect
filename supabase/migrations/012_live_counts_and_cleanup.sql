-- ============================================================================
-- Laxmi Blood Connect (LBC) — Live Public Counts, Portal Card Photos & Cleanup
-- Migration: 012_live_counts_and_cleanup.sql
-- Safe & idempotent: run once in your Supabase SQL Editor.
-- ============================================================================

-- 1. Aggregate-only RPC for public homepage & directory counters
-- Exposes NO patient names, phone numbers, bed numbers, or request photos.
-- Counts ALL pending + verified requests as open_pending, and fulfilled separately,
-- so public counters automatically update on submission and admin status changes.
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

-- 2. Default site_settings key for admin-manageable Explore Portal card photos
-- Keys map route paths (e.g., '/donors', '/donor-register', '/hospitals', etc.) to image URLs.
INSERT INTO public.site_settings (key, value)
VALUES ('portal_card_images', '{}'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- 3. Safe cleanup of any legacy starter dummy donor or blood request rows
-- Only targets exact starter example records if they were ever imported manually.
DELETE FROM public.donors
WHERE email IN ('srijana@example.org', 'ramesh@example.org', 'prakash@example.org', 'anjali@example.org')
  AND phone IN ('+977-9841002211', '+977-9856011442', '+977-9845123490', '+977-9801987654');

DELETE FROM public.blood_requests
WHERE (patient_name = 'Hari Bahadur Karki' AND contact_details = '+977-9841223344')
   OR (patient_name = 'Mina Shrestha' AND contact_details = '+977-9803445566');

-- 4. Ensure admins can read and manage all blood requests and donor applications via PostgREST
GRANT SELECT, INSERT, UPDATE, DELETE ON public.blood_requests TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.donor_applications TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.donors TO authenticated;

-- Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
