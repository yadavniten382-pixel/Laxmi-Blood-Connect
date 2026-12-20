-- ============================================================================
-- Laxmi Blood Connect (LBC) — Terms & Conditions PDF Storage & Default Setting
-- Migration: 009_terms_and_conditions.sql
-- Run this once in your Supabase SQL Editor.
-- ============================================================================

-- 1. Create public PDF-only bucket for official laws, regulations & policy PDFs
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('policy-documents', 'policy-documents', TRUE, 15728640, ARRAY['application/pdf'])
ON CONFLICT (id) DO NOTHING;

-- 2. Storage Policies (public can read/download; only admins can upload/replace/delete)
DROP POLICY IF EXISTS "Public read access for policy documents" ON storage.objects;
CREATE POLICY "Public read access for policy documents"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'policy-documents');

DROP POLICY IF EXISTS "Admins upload policy documents" ON storage.objects;
CREATE POLICY "Admins upload policy documents"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'policy-documents' AND public.is_admin());

DROP POLICY IF EXISTS "Admins update policy documents" ON storage.objects;
CREATE POLICY "Admins update policy documents"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'policy-documents' AND public.is_admin())
  WITH CHECK (bucket_id = 'policy-documents' AND public.is_admin());

DROP POLICY IF EXISTS "Admins delete policy documents" ON storage.objects;
CREATE POLICY "Admins delete policy documents"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'policy-documents' AND public.is_admin());

-- 3. Seed default Terms & Conditions entry inside site_settings (idempotent)
INSERT INTO public.site_settings (key, value)
VALUES (
  'terms_conditions',
  jsonb_build_object(
    'title', 'Terms, Conditions & Official Regulations',
    'summary', 'Guidelines for voluntary blood donation, emergency blood coordination, privacy protection, and fundraising transparency.',
    'pdf_url', '',
    'pdf_title', 'Official Laws & Regulations (PDF)',
    'pdf_file_name', '',
    'effective_date', '',
    'custom_notes', '',
    'updated_at', NOW()::text
  )
)
ON CONFLICT (key) DO NOTHING;
