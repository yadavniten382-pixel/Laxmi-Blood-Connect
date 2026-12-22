-- ============================================================================
-- Laxmi Blood Connect (LBC) — Partner Logo Formats, Beneficiary Unlimited Photos & Video URL
-- Migration: 027_team_partner_and_beneficiary_media.sql
-- Safe & idempotent:
--   1. Adds additional_photos JSONB and video_url TEXT columns to public.beneficiary_applications.
--   2. Recreates public.public_beneficiaries_view exposing additional_photos and video_url.
--   3. Updates organization-logos and beneficiary-images buckets to accept all common
--      image formats (PNG, JPG, WebP, SVG, GIF, AVIF, BMP, TIFF) and PDF documents.
-- ============================================================================

-- 1. Add additional_photos and video_url to beneficiary_applications
ALTER TABLE public.beneficiary_applications
  ADD COLUMN IF NOT EXISTS additional_photos JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS video_url TEXT;

-- 2. Refresh public_beneficiaries_view so approved cases expose unlimited photos and video URL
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
  COALESCE(b.additional_photos, '[]'::jsonb) AS additional_photos,
  b.video_url,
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

-- 3. Allow all common image formats + SVG + PDF in organization-logos bucket
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'organization-logos',
  'organization-logos',
  TRUE,
  10485760,
  ARRAY[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/svg+xml',
    'image/gif',
    'image/avif',
    'image/bmp',
    'image/tiff',
    'application/pdf'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 4. Allow common image formats + PDF in beneficiary-images bucket
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'beneficiary-images',
  'beneficiary-images',
  TRUE,
  10485760,
  ARRAY[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'image/avif',
    'application/pdf'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

NOTIFY pgrst, 'reload schema';
