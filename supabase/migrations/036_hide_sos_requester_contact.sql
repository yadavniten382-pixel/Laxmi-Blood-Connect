-- ============================================================================
-- Laxmi Blood Connects (LBC) — Hide Requester Contact Number from Public SOS
-- Migration: 036_hide_sos_requester_contact.sql
-- Safe & idempotent: run once in your Supabase SQL Editor if migration 035
-- was already executed. Removes contact_details from public SOS responses
-- while keeping active requests (pending & verified) and public requisition
-- forms visible.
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

NOTIFY pgrst, 'reload schema';
