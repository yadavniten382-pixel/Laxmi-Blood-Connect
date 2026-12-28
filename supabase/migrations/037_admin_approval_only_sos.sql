-- ============================================================================
-- Laxmi Blood Connects (LBC) — Admin Approval Required for Public SOS View
-- Migration: 037_admin_approval_only_sos.sql
-- Safe & idempotent: run once in your Supabase SQL Editor.
--
-- Features:
--   1. Restricts public.get_verified_sos_requests() strictly to blood requests
--      with status = 'verified' (approved by an admin). Pending, cancelled, and
--      fulfilled requests are NEVER returned to the public.
--   2. Keeps requester contact_details, nagrita_number, admin_notes, and
--      user_id hidden from public responses.
--   3. Shows the uploaded requisition/prescription form when
--      show_requisition_publicly is TRUE (default).
-- ============================================================================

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
