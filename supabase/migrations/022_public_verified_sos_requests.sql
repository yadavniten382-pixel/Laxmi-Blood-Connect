-- ============================================================================
-- Laxmi Blood Connect (LBC) — Public Verified SOS Help Requests RPC
-- Migration: 022_public_verified_sos_requests.sql
-- Safe & idempotent: returns ONLY admin-verified blood requests (status='verified')
-- without exposing sensitive fields like nagrita_number or internal admin_notes.
-- ============================================================================

ALTER TABLE public.blood_requests
  ADD COLUMN IF NOT EXISTS blood_component TEXT;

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
        'requisition_photo_url', CASE
          WHEN b.requisition_photo_url IS NOT NULL AND b.requisition_photo_url ~* '^https?://'
          THEN b.requisition_photo_url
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

NOTIFY pgrst, 'reload schema';
