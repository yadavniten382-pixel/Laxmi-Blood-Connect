-- ============================================================================
-- Laxmi Blood Connects (LBC) — Public Blood Requests & Requisition Forms
-- Migration: 035_public_blood_requests_and_requisitions.sql
-- Safe & idempotent: run once in your Supabase SQL Editor.
--
-- Features:
--   1. Defaults show_requisition_publicly to TRUE so uploaded prescription /
--      requisition forms are visible to the public by default (admins can
--      still click "Hide from Public" on any individual request).
--   2. Allows public/authenticated upload of blood request forms (images/PDF)
--      only under the blood-requests/ prefix in the public-media bucket so
--      newly submitted forms display immediately for both admins & the public.
--   3. Updates public.get_verified_sos_requests() to return ALL active
--      (pending & verified) blood requests with full coordination details
--      including contact_details and requisition_photo_url — while still
--      strictly hiding sensitive nagrita_number, admin_notes, and user_id.
-- ============================================================================

ALTER TABLE public.blood_requests
  ADD COLUMN IF NOT EXISTS show_requisition_publicly BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE public.blood_requests
  ADD COLUMN IF NOT EXISTS public_requisition_photo_url TEXT;

ALTER TABLE public.blood_requests
  ALTER COLUMN show_requisition_publicly SET DEFAULT TRUE;

-- Enable public visibility for existing requests unless explicitly hidden
UPDATE public.blood_requests
SET show_requisition_publicly = TRUE
WHERE show_requisition_publicly IS NULL OR show_requisition_publicly = FALSE;

-- Allow PDF & image uploads for blood request forms inside public-media/blood-requests/
UPDATE storage.buckets
SET allowed_mime_types = ARRAY['image/jpeg','image/png','image/webp','application/pdf']
WHERE id = 'public-media';

DROP POLICY IF EXISTS "Public upload blood request forms to public-media" ON storage.objects;
CREATE POLICY "Public upload blood request forms to public-media"
  ON storage.objects FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    bucket_id = 'public-media'
    AND (storage.foldername(name))[1] = 'blood-requests'
  );

-- Ensure admins can still read private beneficiary-documents for older submissions
DROP POLICY IF EXISTS "Admins read private beneficiary and request docs" ON storage.objects;
CREATE POLICY "Admins read private beneficiary and request docs"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id IN ('beneficiary-documents', 'donation-receipts')
    AND public.is_admin()
  );

-- Public active blood requests RPC (pending + verified, full details + paper URL)
-- Strictly excludes nagrita_number, admin_notes, and user_id.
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
        'show_requisition_publicly', COALESCE(b.show_requisition_publicly, TRUE),
        'requisition_photo_url', CASE
          WHEN COALESCE(b.show_requisition_publicly, TRUE) IS TRUE THEN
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
        'contact_details', b.contact_details,
        'urgency', b.urgency,
        'units_needed', b.units_needed,
        'additional_info', b.additional_info,
        'status', b.status,
        'created_at', b.created_at
      )
      ORDER BY
        CASE b.status
          WHEN 'verified' THEN 0
          ELSE 1
        END,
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
  WHERE b.status IN ('pending', 'verified');
$$;

REVOKE ALL ON FUNCTION public.get_verified_sos_requests() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_verified_sos_requests() TO anon, authenticated;

-- Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
