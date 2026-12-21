-- ============================================================================
-- Laxmi Blood Connect (LBC) — Auto-Publish Consented Blood Donors
-- Migration: 018_auto_publish_consented_donors.sql
-- Safe & idempotent: run once in your Supabase SQL Editor.
--
-- Behavior:
--   • If public_display_consent = TRUE  -> automatically published to
--     public.donors (immediately visible via public_donors_view) and marked
--     status = 'approved' (with is_verified = FALSE so admins can add a
--     verified badge later or hide/remove if needed).
--   • If public_display_consent = FALSE -> stays status = 'pending' in
--     public.donor_applications and requires admin approval before appearing
--     in the public Donor Directory.
--
-- Security:
--   • Keeps donor_applications INSERT policy locked to status = 'pending'.
--   • Publishing happens server-side inside this SECURITY DEFINER trigger.
-- ============================================================================

-- 1. Trigger function: auto-publish newly submitted consented donor applications
CREATE OR REPLACE FUNCTION public.handle_donor_application_consent()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF COALESCE(NEW.public_display_consent, FALSE) = TRUE THEN
    INSERT INTO public.donors (
      application_id,
      user_id,
      full_name,
      profile_image,
      age,
      blood_group,
      phone,
      email,
      province_id,
      district_id,
      municipality_id,
      ward_id,
      address,
      temporary_same_as_permanent,
      temporary_province_id,
      temporary_district_id,
      temporary_municipality_id,
      temporary_ward_id,
      temporary_address,
      last_donation_date,
      availability,
      description,
      public_display_consent,
      show_phone_publicly,
      show_email_publicly,
      is_verified,
      is_featured,
      total_donations
    )
    VALUES (
      NEW.id,
      NEW.user_id,
      NEW.full_name,
      NEW.profile_image,
      NEW.age,
      NEW.blood_group,
      NEW.phone,
      NEW.email,
      NEW.province_id,
      NEW.district_id,
      NEW.municipality_id,
      NEW.ward_id,
      NEW.address,
      COALESCE(NEW.temporary_same_as_permanent, TRUE),
      NEW.temporary_province_id,
      NEW.temporary_district_id,
      NEW.temporary_municipality_id,
      NEW.temporary_ward_id,
      NEW.temporary_address,
      NEW.last_donation_date,
      COALESCE(NEW.availability, 'available'),
      NEW.description,
      TRUE,
      COALESCE(NEW.show_phone_publicly, FALSE),
      COALESCE(NEW.show_email_publicly, FALSE),
      FALSE,
      FALSE,
      1
    )
    ON CONFLICT (application_id) DO NOTHING;

    UPDATE public.donor_applications
    SET
      status = 'approved',
      admin_notes = COALESCE(NULLIF(admin_notes, ''), 'Auto-published via public display consent.'),
      reviewed_at = COALESCE(reviewed_at, NOW())
    WHERE id = NEW.id
      AND status = 'pending';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_auto_publish_consented_donor ON public.donor_applications;
CREATE TRIGGER trg_auto_publish_consented_donor
  AFTER INSERT ON public.donor_applications
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_donor_application_consent();

-- 2. Backfill existing pending donor applications where consent was already ticked
INSERT INTO public.donors (
  application_id,
  user_id,
  full_name,
  profile_image,
  age,
  blood_group,
  phone,
  email,
  province_id,
  district_id,
  municipality_id,
  ward_id,
  address,
  temporary_same_as_permanent,
  temporary_province_id,
  temporary_district_id,
  temporary_municipality_id,
  temporary_ward_id,
  temporary_address,
  last_donation_date,
  availability,
  description,
  public_display_consent,
  show_phone_publicly,
  show_email_publicly,
  is_verified,
  is_featured,
  total_donations
)
SELECT
  a.id,
  a.user_id,
  a.full_name,
  a.profile_image,
  a.age,
  a.blood_group,
  a.phone,
  a.email,
  a.province_id,
  a.district_id,
  a.municipality_id,
  a.ward_id,
  a.address,
  COALESCE(a.temporary_same_as_permanent, TRUE),
  a.temporary_province_id,
  a.temporary_district_id,
  a.temporary_municipality_id,
  a.temporary_ward_id,
  a.temporary_address,
  a.last_donation_date,
  COALESCE(a.availability, 'available'),
  a.description,
  TRUE,
  COALESCE(a.show_phone_publicly, FALSE),
  COALESCE(a.show_email_publicly, FALSE),
  FALSE,
  FALSE,
  1
FROM public.donor_applications a
WHERE a.status = 'pending'
  AND COALESCE(a.public_display_consent, FALSE) = TRUE
ON CONFLICT (application_id) DO NOTHING;

UPDATE public.donor_applications
SET
  status = 'approved',
  admin_notes = COALESCE(NULLIF(admin_notes, ''), 'Auto-published via public display consent.'),
  reviewed_at = COALESCE(reviewed_at, NOW())
WHERE status = 'pending'
  AND COALESCE(public_display_consent, FALSE) = TRUE;

-- 3. Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
