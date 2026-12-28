-- ============================================================================
-- Laxmi Blood Connects (LBC) — Blood Request Requisition / Prescription Visibility
-- Migration: 034_blood_request_public_requisition.sql
-- Safe & idempotent: run once in your Supabase SQL Editor.
--
-- Features:
--   1. Adds show_requisition_publicly (default FALSE) and
--      public_requisition_photo_url to public.blood_requests so patient
--      prescription/requisition forms stay private by default and are ONLY
--      shown publicly after explicit admin approval.
--   2. Updates public.get_verified_sos_requests() to return the approved
--      public paper URL only when show_requisition_publicly = TRUE.
--   3. Ensures admins (admin & super_admin) can read private uploaded files in
--      beneficiary-documents and allows admin-published PDF copies in public-media.
-- ============================================================================

ALTER TABLE public.blood_requests
  ADD COLUMN IF NOT EXISTS show_requisition_publicly BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.blood_requests
  ADD COLUMN IF NOT EXISTS public_requisition_photo_url TEXT;

-- Ensure admins can read/download private blood request documents
DROP POLICY IF EXISTS "Admins read private beneficiary and request docs" ON storage.objects;
CREATE POLICY "Admins read private beneficiary and request docs"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id IN ('beneficiary-documents', 'donation-receipts')
    AND public.is_admin()
  );

DROP POLICY IF EXISTS "Public upload blood request docs to beneficiary-documents" ON storage.objects;
CREATE POLICY "Public upload blood request docs to beneficiary-documents"
  ON storage.objects FOR INSERT
  TO anon, authenticated
  WITH CHECK (bucket_id = 'beneficiary-documents');

-- Allow PDFs in public-media bucket so admins can publish approved PDF forms
UPDATE storage.buckets
SET allowed_mime_types = ARRAY['image/jpeg','image/png','image/webp','application/pdf']
WHERE id = 'public-media';

-- Update public SOS RPC: only expose prescription/requisition paper when admin approves
CREATE OR REPLACE FUNCTION public.get_verified_sos_requests()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', b.id,
        'patient_name', b.patient_name,
        'required_blood_group', b.required_blood_group,
        'blood_component', b.blood_component,
        'hospital_name', b.hospital_name,
        'department', b.department,
        'bed_number', b.bed_number,
        'show_requisition_publicly', COALESCE(b.show_requisition_publicly, FALSE),
        'requisition_photo_url', CASE
          WHEN COALESCE(b.show_requisition_publicly, FALSE) IS TRUE THEN
            COALESCE(
              NULLIF(b.public_requisition_photo_url, ''),
              CASE
                WHEN b.requisition_photo_url IS NOT NULL AND b.requisition_photo_url ~* '^https?://'
                THEN b.requisition_photo_url
                ELSE NULL
              END
            )
          ELSE NULL
        END,
        'location', b.location,
        'required_date', b.required_date,
        'urgency', b.urgency,
        'units_needed', b.units_needed,
        'additional_info', b.additional_info,
        'status', b.status,
        'created_at', b.created_at
      )
      ORDER BY
        CASE b.urgency
          WHEN 'critical' THEN 1
          WHEN 'urgent' THEN 2
          ELSE 3
        END,
        b.created_at DESC
    ),
    '[]'::jsonb
  )
  FROM public.blood_requests b
  WHERE b.status = 'verified';
$$;

REVOKE ALL ON FUNCTION public.get_verified_sos_requests() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_verified_sos_requests() TO anon, authenticated;

-- Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
