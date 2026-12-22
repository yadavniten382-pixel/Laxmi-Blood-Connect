-- ============================================================================
-- Laxmi Blood Connect (LBC) — Basic Blog Categories & Beneficiary Public Profiles
-- Migration: 026_blog_categories_and_beneficiary_profile.sql
-- Safe & idempotent:
--   1. Adds optional custom_category TEXT column to public.blogs for "Other" topics.
--   2. Ensures the 7 clean basic blog categories exist (including "Other").
--   3. Ensures beneficiary-images public bucket exists so approved beneficiary
--      photos, reports, and QR codes can be viewed cleanly on public profiles.
--   4. Updates public.public_beneficiaries_view so approved/public cases expose
--      their full public profile, medical report, QR, and payout details
--      (keeping private contact_number and email hidden from public view).
-- ============================================================================

-- 1. Custom category column on blogs
ALTER TABLE public.blogs
  ADD COLUMN IF NOT EXISTS custom_category TEXT;

-- 2. Seed clean basic blog categories (preserving any existing FK references)
INSERT INTO public.blog_categories (name, slug)
VALUES
  ('Blood Donation', 'blood-donation'),
  ('Health & Wellness', 'health-wellness'),
  ('Emergency & Safety', 'emergency-safety'),
  ('Community Stories', 'community-stories'),
  ('Awareness & Education', 'awareness-education'),
  ('Campaign Updates', 'campaign-updates'),
  ('Other', 'other')
ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;

-- 3. Ensure beneficiary-images public bucket exists with admin upload/manage policy
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('beneficiary-images', 'beneficiary-images', TRUE, 8388608, ARRAY['image/jpeg','image/png','image/webp','application/pdf'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Public read beneficiary-images" ON storage.objects;
CREATE POLICY "Public read beneficiary-images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'beneficiary-images');

DROP POLICY IF EXISTS "Users upload beneficiary-images" ON storage.objects;
CREATE POLICY "Users upload beneficiary-images"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'beneficiary-images' AND (auth.uid() IS NOT NULL OR public.is_admin()));

DROP POLICY IF EXISTS "Admins manage beneficiary-images" ON storage.objects;
CREATE POLICY "Admins manage beneficiary-images"
  ON storage.objects FOR ALL
  USING (bucket_id = 'beneficiary-images' AND public.is_admin())
  WITH CHECK (bucket_id = 'beneficiary-images' AND public.is_admin());

-- 4. Update public_beneficiaries_view for full approved beneficiary profile pop-ups
DROP VIEW IF EXISTS public.public_beneficiaries_view;
CREATE VIEW public.public_beneficiaries_view AS
SELECT
  b.id,
  COALESCE(NULLIF(b.public_display_name, ''), b.full_name) AS display_name,
  COALESCE(NULLIF(b.public_display_name, ''), b.full_name) AS public_display_name,
  b.full_name,
  b.case_title,
  b.reason_for_assistance,
  b.detailed_description,
  b.province_id,
  b.district_id,
  b.municipality_id,
  b.address,
  b.required_amount,
  b.collected_amount,
  GREATEST(b.required_amount - b.collected_amount, 0) AS remaining_amount,
  b.applicant_photo_url,
  b.medical_document_url,
  b.private_qr_url,
  b.bank_details,
  b.status,
  b.is_public,
  b.created_at,
  p.name AS province_name,
  d.name AS district_name
FROM public.beneficiary_applications b
LEFT JOIN public.locations_provinces p ON p.id = b.province_id
LEFT JOIN public.locations_districts d ON d.id = b.district_id
WHERE b.is_public = TRUE AND b.status IN ('approved', 'completed');

GRANT SELECT ON public.public_beneficiaries_view TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
