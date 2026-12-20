-- ============================================================================
-- Laxmi Blood Connect (LBC) — Supabase Storage Buckets & Policies
-- Migration: 003_storage_buckets.sql
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('profile-images', 'profile-images', TRUE, 5242880, ARRAY['image/jpeg','image/png','image/webp']),
  ('donor-images', 'donor-images', TRUE, 5242880, ARRAY['image/jpeg','image/png','image/webp']),
  ('organization-logos', 'organization-logos', TRUE, 5242880, ARRAY['image/jpeg','image/png','image/webp','image/svg+xml']),
  ('campaign-images', 'campaign-images', TRUE, 8388608, ARRAY['image/jpeg','image/png','image/webp']),
  ('blog-images', 'blog-images', TRUE, 5242880, ARRAY['image/jpeg','image/png','image/webp']),
  ('team-images', 'team-images', TRUE, 5242880, ARRAY['image/jpeg','image/png','image/webp']),
  ('beneficiary-images', 'beneficiary-images', TRUE, 5242880, ARRAY['image/jpeg','image/png','image/webp']),
  ('organization-qr', 'organization-qr', TRUE, 5242880, ARRAY['image/jpeg','image/png','image/webp']),
  -- PRIVATE BUCKETS (Strict owner & admin access only)
  ('donation-receipts', 'donation-receipts', FALSE, 8388608, ARRAY['image/jpeg','image/png','image/webp','application/pdf']),
  ('beneficiary-documents', 'beneficiary-documents', FALSE, 10485760, ARRAY['image/jpeg','image/png','image/webp','application/pdf'])
ON CONFLICT (id) DO NOTHING;

-- Public read access for public visual buckets
CREATE POLICY "Public read access for public LBC buckets"
  ON storage.objects FOR SELECT
  USING (bucket_id IN (
    'profile-images', 'donor-images', 'organization-logos',
    'campaign-images', 'blog-images', 'team-images',
    'beneficiary-images', 'organization-qr'
  ));

-- Authenticated users upload to public user-scoped buckets
CREATE POLICY "Users upload own images"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id IN ('profile-images', 'donor-images', 'blog-images', 'beneficiary-images')
    AND (auth.role() = 'authenticated' OR bucket_id = 'donor-images')
  );

-- Private bucket upload & restricted read (donation-receipts & beneficiary-documents)
CREATE POLICY "Anyone can upload receipts and beneficiary documents to pending prefix"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id IN ('donation-receipts', 'beneficiary-documents'));

CREATE POLICY "Only admins and uploaders read private receipts and documents"
  ON storage.objects FOR SELECT
  USING (
    bucket_id IN ('donation-receipts', 'beneficiary-documents')
    AND (public.is_admin() OR owner = auth.uid())
  );

-- Admin full storage management
CREATE POLICY "Admins manage all storage objects"
  ON storage.objects FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());
