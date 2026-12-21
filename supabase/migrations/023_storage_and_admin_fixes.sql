-- ============================================================================
-- Laxmi Blood Connect (LBC) — Storage Buckets & Full Content Customizer Seed
-- Migration: 023_storage_and_admin_fixes.sql
-- Safe & idempotent: ensures organization-qr and admin media buckets exist
-- with public read + admin upload/update/delete policies, and seeds
-- explore_cards and text_overrides keys inside public.site_settings.
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('organization-qr', 'organization-qr', TRUE, 5242880, ARRAY['image/jpeg','image/png','image/webp']),
  ('organization-logos', 'organization-logos', TRUE, 5242880, ARRAY['image/jpeg','image/png','image/webp','image/svg+xml']),
  ('team-images', 'team-images', TRUE, 5242880, ARRAY['image/jpeg','image/png','image/webp']),
  ('campaign-images', 'campaign-images', TRUE, 8388608, ARRAY['image/jpeg','image/png','image/webp']),
  ('gallery-images', 'gallery-images', TRUE, 8388608, ARRAY['image/jpeg','image/png','image/webp']),
  ('public-media', 'public-media', TRUE, 8388608, ARRAY['image/jpeg','image/png','image/webp'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Public read access for LBC admin media buckets" ON storage.objects;
CREATE POLICY "Public read access for LBC admin media buckets"
  ON storage.objects FOR SELECT
  USING (bucket_id IN (
    'organization-qr', 'organization-logos', 'team-images',
    'campaign-images', 'gallery-images', 'public-media'
  ));

DROP POLICY IF EXISTS "Admins upload and manage LBC admin media buckets" ON storage.objects;
CREATE POLICY "Admins upload and manage LBC admin media buckets"
  ON storage.objects FOR ALL
  USING (
    bucket_id IN (
      'organization-qr', 'organization-logos', 'team-images',
      'campaign-images', 'gallery-images', 'public-media'
    )
    AND public.is_admin()
  )
  WITH CHECK (
    bucket_id IN (
      'organization-qr', 'organization-logos', 'team-images',
      'campaign-images', 'gallery-images', 'public-media'
    )
    AND public.is_admin()
  );

-- Ensure full-site customization keys exist in site_settings
INSERT INTO public.site_settings (key, value)
VALUES
  ('explore_cards', '{}'::jsonb),
  ('text_overrides', '{}'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- Ensure organization_payment_settings has an active row for QR/bank updates
INSERT INTO public.organization_payment_settings (
  organization_name,
  bank_name,
  account_name,
  account_number,
  branch,
  payment_instructions,
  donation_purpose,
  donation_info,
  is_active
)
SELECT
  'Laxmi Blood Connects (LBC)',
  'Nabil Bank Ltd.',
  'Laxmi Blood Connects',
  '0000000000000000',
  'Malangwa Branch, Sarlahi',
  'Scan the official QR code or transfer directly to the bank account below, then submit your transaction reference and receipt screenshot for admin verification.',
  'Supports voluntary blood donation camps, emergency blood coordination, and verified patient assistance across Nepal.',
  'All financial donations are manually verified by LBC administrators before appearing publicly.',
  TRUE
WHERE NOT EXISTS (SELECT 1 FROM public.organization_payment_settings);

NOTIFY pgrst, 'reload schema';
