-- ============================================================================
-- Laxmi Blood Connect (LBC) — Grants Fix, Latest Columns & 102 Cleanup
-- Migration: 005_grants_and_latest_fields.sql
-- Run this once in your Supabase SQL Editor.
-- ============================================================================

-- 1. Add latest schema columns (safe & idempotent)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS nagrita_number TEXT;

ALTER TABLE public.donor_applications
  ADD COLUMN IF NOT EXISTS nagrita_number TEXT;

ALTER TABLE public.blood_requests
  ADD COLUMN IF NOT EXISTS nagrita_number TEXT;

ALTER TABLE public.hospitals
  ADD COLUMN IF NOT EXISTS google_maps_url TEXT;

ALTER TABLE public.blood_banks
  ADD COLUMN IF NOT EXISTS google_maps_url TEXT;

ALTER TABLE public.ambulance_services
  ADD COLUMN IF NOT EXISTS google_maps_url TEXT;

-- 2. Remove legacy 102 hotline from existing site_settings contact row
UPDATE public.site_settings
SET value = jsonb_set(
  value,
  '{emergency_hotline}',
  to_jsonb(COALESCE(NULLIF(value->>'phone', ''), '+977 970-9030500'))
)
WHERE key = 'contact'
  AND (value->>'emergency_hotline') LIKE '%102%';

-- 3. Grant schema usage
GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- 4. Least-privilege grants for PUBLIC (anon) role
--    Row-Level Security (RLS) still restricts which rows are visible/insertable.
GRANT SELECT ON
  public.locations_provinces,
  public.locations_districts,
  public.locations_municipalities,
  public.locations_wards,
  public.public_donors_view,
  public.public_beneficiaries_view,
  public.hospitals,
  public.blood_banks,
  public.ambulance_services,
  public.campaigns,
  public.campaign_gallery,
  public.blog_categories,
  public.blogs,
  public.organization_payment_settings,
  public.partner_organizations,
  public.team_members,
  public.site_settings
TO anon;

-- Expose only non-sensitive columns of blood_requests publicly (never nagrita_number)
REVOKE SELECT ON public.blood_requests FROM anon;
GRANT SELECT (
  id, user_id, target_donor_id, patient_name, required_blood_group,
  hospital_name, location, province_id, district_id, required_date,
  contact_details, urgency, units_needed, additional_info, status, created_at
) ON public.blood_requests TO anon;

-- Allow public submissions (RLS enforces pending status only)
GRANT INSERT ON
  public.donor_applications,
  public.blood_requests,
  public.donations,
  public.beneficiary_applications,
  public.beneficiary_donations,
  public.feedback
TO anon;

-- 5. Grants for signed-in (authenticated) users (RLS enforces owner/admin access)
GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.profiles,
  public.user_roles,
  public.locations_provinces,
  public.locations_districts,
  public.locations_municipalities,
  public.locations_wards,
  public.donor_applications,
  public.donors,
  public.blood_requests,
  public.hospitals,
  public.blood_banks,
  public.ambulance_services,
  public.campaigns,
  public.campaign_gallery,
  public.blog_categories,
  public.blogs,
  public.organization_payment_settings,
  public.donations,
  public.beneficiary_applications,
  public.beneficiary_donations,
  public.partner_organizations,
  public.team_members,
  public.feedback,
  public.notifications,
  public.site_settings,
  public.admin_activity_logs
TO authenticated;

GRANT SELECT ON
  public.public_donors_view,
  public.public_beneficiaries_view
TO authenticated;

-- Reload PostgREST schema cache so changes take effect immediately
NOTIFY pgrst, 'reload schema';
