-- ============================================================================
-- Laxmi Blood Connect (LBC) — Blood Request & Donor Form Updates
-- Migration: 008_blood_request_and_donor_updates.sql
-- Run this once in your Supabase SQL Editor.
-- ============================================================================

-- 1. Blood Requests: add optional department, bed number & hospital requisition photo URL
ALTER TABLE public.blood_requests
  ADD COLUMN IF NOT EXISTS department TEXT,
  ADD COLUMN IF NOT EXISTS bed_number TEXT,
  ADD COLUMN IF NOT EXISTS requisition_photo_url TEXT;

-- 2. Donor Applications: make date_of_birth optional, add age + temporary address fields
ALTER TABLE public.donor_applications
  ALTER COLUMN date_of_birth DROP NOT NULL;

ALTER TABLE public.donor_applications
  ADD COLUMN IF NOT EXISTS age INTEGER CHECK (age BETWEEN 18 AND 65),
  ADD COLUMN IF NOT EXISTS temporary_same_as_permanent BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS temporary_province_id UUID,
  ADD COLUMN IF NOT EXISTS temporary_district_id UUID,
  ADD COLUMN IF NOT EXISTS temporary_municipality_id UUID,
  ADD COLUMN IF NOT EXISTS temporary_ward_id UUID,
  ADD COLUMN IF NOT EXISTS temporary_address TEXT;

-- 3. Approved Donors: add age + temporary address fields
ALTER TABLE public.donors
  ADD COLUMN IF NOT EXISTS age INTEGER CHECK (age BETWEEN 18 AND 65),
  ADD COLUMN IF NOT EXISTS temporary_same_as_permanent BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS temporary_province_id UUID,
  ADD COLUMN IF NOT EXISTS temporary_district_id UUID,
  ADD COLUMN IF NOT EXISTS temporary_municipality_id UUID,
  ADD COLUMN IF NOT EXISTS temporary_ward_id UUID,
  ADD COLUMN IF NOT EXISTS temporary_address TEXT;

-- 4. Keep requisition_photo_url and nagrita_number private from public (anon) reads
REVOKE SELECT ON public.blood_requests FROM anon;
GRANT SELECT (
  id, user_id, target_donor_id, patient_name, required_blood_group,
  hospital_name, department, bed_number, location, province_id, district_id,
  required_date, contact_details, urgency, units_needed, additional_info,
  status, created_at
) ON public.blood_requests TO anon;

-- Allow public emergency blood request submissions (no account required)
GRANT INSERT ON public.blood_requests TO anon;
GRANT INSERT ON public.donor_applications TO anon;

-- Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
