-- ============================================================================
-- Laxmi Blood Connect (LBC) — Gallery & Portal Photo Buckets + Privacy Lock
-- Migration: 016_gallery_upload_bucket.sql
-- Safe & idempotent: run once in your Supabase SQL Editor.
-- ============================================================================

-- 1. Create public image-only storage buckets for Photo Gallery & Portal Card Photos
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('gallery-images', 'gallery-images', TRUE, 8388608, ARRAY['image/jpeg','image/png','image/webp']),
  ('public-media', 'public-media', TRUE, 8388608, ARRAY['image/jpeg','image/png','image/webp'])
ON CONFLICT (id) DO NOTHING;

-- Public read access for gallery & portal card photos
DROP POLICY IF EXISTS "Public read gallery and portal media" ON storage.objects;
CREATE POLICY "Public read gallery and portal media"
  ON storage.objects FOR SELECT
  USING (bucket_id IN ('gallery-images', 'public-media'));

-- Only verified admins may upload, update, or delete gallery & portal media files
DROP POLICY IF EXISTS "Admins manage gallery and portal media" ON storage.objects;
CREATE POLICY "Admins manage gallery and portal media"
  ON storage.objects FOR ALL
  USING (bucket_id IN ('gallery-images', 'public-media') AND public.is_admin())
  WITH CHECK (bucket_id IN ('gallery-images', 'public-media') AND public.is_admin());

-- 2. Defense-in-depth: revoke anonymous SELECT on all private admin/submission tables
REVOKE SELECT ON public.blood_requests FROM anon;
REVOKE SELECT ON public.donor_applications FROM anon;
REVOKE SELECT ON public.donations FROM anon;
REVOKE SELECT ON public.beneficiary_applications FROM anon;
REVOKE SELECT ON public.beneficiary_donations FROM anon;
REVOKE SELECT ON public.feedback FROM anon;
REVOKE SELECT ON public.admin_activity_logs FROM anon;
REVOKE SELECT ON public.profiles FROM anon;
REVOKE SELECT ON public.user_roles FROM anon;

-- Ensure public anonymous form submissions remain enabled (INSERT only)
GRANT INSERT ON public.blood_requests TO anon, authenticated;
GRANT INSERT ON public.donor_applications TO anon, authenticated;
GRANT INSERT ON public.donations TO anon, authenticated;
GRANT INSERT ON public.beneficiary_applications TO anon, authenticated;
GRANT INSERT ON public.beneficiary_donations TO anon, authenticated;
GRANT INSERT ON public.feedback TO anon, authenticated;

-- Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
