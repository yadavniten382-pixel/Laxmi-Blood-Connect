-- ============================================================================
-- Laxmi Blood Connect (LBC) — SOS Phone Privacy & Campaign Collaborating Partners
-- Migration: 025_sos_privacy_and_campaign_partners.sql
-- Safe & idempotent:
--   1. Removes patient contact_details from public get_verified_sos_requests() RPC
--      so NO requester/patient phone number is ever exposed publicly.
--   2. Adds optional collaborating_partners JSONB column to public.campaigns
--      for storing multiple collaborating/supporting partner names & logos.
-- ============================================================================

-- 1. Update public SOS RPC: never return patient/requester contact_details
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

-- 2. Add optional collaborating_partners JSONB array to campaigns
ALTER TABLE public.campaigns
  ADD COLUMN IF NOT EXISTS collaborating_partners JSONB NOT NULL DEFAULT '[]'::jsonb;

NOTIFY pgrst, 'reload schema';
