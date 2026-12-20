-- ============================================================================
-- Laxmi Blood Connect (LBC) — Initial PostgreSQL Schema
-- Migration: 001_initial_schema.sql
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Helper trigger function for updated_at timestamps
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 1. Profiles (linked to auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  avatar_url TEXT,
  blood_group TEXT CHECK (blood_group IN ('A+','A-','B+','B-','AB+','AB-','O+','O-')),
  province_id UUID,
  district_id UUID,
  municipality_id UUID,
  ward_id UUID,
  address TEXT,
  bio TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. User Roles (normalized RBAC table)
CREATE TABLE IF NOT EXISTS public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('super_admin', 'admin', 'registered_user')),
  assigned_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id)
);

-- 3. Structured Location Hierarchy (Province -> District -> Municipality -> Ward)
CREATE TABLE IF NOT EXISTS public.locations_provinces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  code TEXT UNIQUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.locations_districts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  province_id UUID NOT NULL REFERENCES public.locations_provinces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (province_id, name)
);

CREATE TABLE IF NOT EXISTS public.locations_municipalities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  district_id UUID NOT NULL REFERENCES public.locations_districts(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  municipality_type TEXT DEFAULT 'Municipality',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (district_id, name)
);

CREATE TABLE IF NOT EXISTS public.locations_wards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  municipality_id UUID NOT NULL REFERENCES public.locations_municipalities(id) ON DELETE CASCADE,
  ward_number INTEGER NOT NULL CHECK (ward_number > 0),
  name TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (municipality_id, ward_number)
);

-- 4. Donor Applications & Approved Donors
CREATE TABLE IF NOT EXISTS public.donor_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  profile_image TEXT,
  date_of_birth DATE NOT NULL,
  blood_group TEXT NOT NULL CHECK (blood_group IN ('A+','A-','B+','B-','AB+','AB-','O+','O-')),
  phone TEXT NOT NULL,
  email TEXT,
  province_id UUID REFERENCES public.locations_provinces(id) ON DELETE SET NULL,
  district_id UUID REFERENCES public.locations_districts(id) ON DELETE SET NULL,
  municipality_id UUID REFERENCES public.locations_municipalities(id) ON DELETE SET NULL,
  ward_id UUID REFERENCES public.locations_wards(id) ON DELETE SET NULL,
  address TEXT NOT NULL,
  last_donation_date DATE,
  availability TEXT NOT NULL CHECK (availability IN ('available', 'recently_donated', 'unavailable')),
  description TEXT,
  public_display_consent BOOLEAN NOT NULL DEFAULT FALSE,
  show_phone_publicly BOOLEAN NOT NULL DEFAULT FALSE,
  show_email_publicly BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  admin_notes TEXT,
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.donors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID UNIQUE REFERENCES public.donor_applications(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  profile_image TEXT,
  blood_group TEXT NOT NULL CHECK (blood_group IN ('A+','A-','B+','B-','AB+','AB-','O+','O-')),
  phone TEXT,
  email TEXT,
  province_id UUID REFERENCES public.locations_provinces(id) ON DELETE SET NULL,
  district_id UUID REFERENCES public.locations_districts(id) ON DELETE SET NULL,
  municipality_id UUID REFERENCES public.locations_municipalities(id) ON DELETE SET NULL,
  ward_id UUID REFERENCES public.locations_wards(id) ON DELETE SET NULL,
  address TEXT NOT NULL,
  last_donation_date DATE,
  availability TEXT NOT NULL DEFAULT 'available' CHECK (availability IN ('available', 'recently_donated', 'unavailable')),
  description TEXT,
  public_display_consent BOOLEAN NOT NULL DEFAULT TRUE,
  show_phone_publicly BOOLEAN NOT NULL DEFAULT FALSE,
  show_email_publicly BOOLEAN NOT NULL DEFAULT FALSE,
  is_verified BOOLEAN NOT NULL DEFAULT TRUE,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  total_donations INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Blood Requests
CREATE TABLE IF NOT EXISTS public.blood_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  target_donor_id UUID REFERENCES public.donors(id) ON DELETE SET NULL,
  patient_name TEXT NOT NULL,
  required_blood_group TEXT NOT NULL CHECK (required_blood_group IN ('A+','A-','B+','B-','AB+','AB-','O+','O-')),
  hospital_name TEXT NOT NULL,
  location TEXT NOT NULL,
  province_id UUID REFERENCES public.locations_provinces(id) ON DELETE SET NULL,
  district_id UUID REFERENCES public.locations_districts(id) ON DELETE SET NULL,
  required_date DATE NOT NULL,
  contact_details TEXT NOT NULL,
  urgency TEXT NOT NULL CHECK (urgency IN ('critical', 'urgent', 'standard')),
  units_needed INTEGER NOT NULL DEFAULT 1 CHECK (units_needed > 0),
  additional_info TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'fulfilled', 'cancelled')),
  admin_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Hospitals & Blood Banks
CREATE TABLE IF NOT EXISTS public.hospitals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  facility_type TEXT NOT NULL DEFAULT 'General Hospital',
  logo_url TEXT,
  province_id UUID REFERENCES public.locations_provinces(id) ON DELETE SET NULL,
  district_id UUID REFERENCES public.locations_districts(id) ON DELETE SET NULL,
  municipality_id UUID REFERENCES public.locations_municipalities(id) ON DELETE SET NULL,
  ward_id UUID REFERENCES public.locations_wards(id) ON DELETE SET NULL,
  full_address TEXT NOT NULL,
  contact_number TEXT NOT NULL,
  services TEXT[] NOT NULL DEFAULT '{}',
  opening_hours TEXT NOT NULL DEFAULT '24 Hours',
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  website TEXT,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.blood_banks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  facility_type TEXT NOT NULL DEFAULT 'Regional Blood Bank',
  logo_url TEXT,
  province_id UUID REFERENCES public.locations_provinces(id) ON DELETE SET NULL,
  district_id UUID REFERENCES public.locations_districts(id) ON DELETE SET NULL,
  municipality_id UUID REFERENCES public.locations_municipalities(id) ON DELETE SET NULL,
  ward_id UUID REFERENCES public.locations_wards(id) ON DELETE SET NULL,
  full_address TEXT NOT NULL,
  contact_number TEXT NOT NULL,
  services TEXT[] NOT NULL DEFAULT '{}',
  opening_hours TEXT NOT NULL DEFAULT '24 Hours',
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  website TEXT,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Ambulance Services
CREATE TABLE IF NOT EXISTS public.ambulance_services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_name TEXT NOT NULL,
  provider_name TEXT NOT NULL,
  contact_number TEXT NOT NULL,
  province_id UUID REFERENCES public.locations_provinces(id) ON DELETE SET NULL,
  district_id UUID REFERENCES public.locations_districts(id) ON DELETE SET NULL,
  municipality_id UUID REFERENCES public.locations_municipalities(id) ON DELETE SET NULL,
  address TEXT NOT NULL,
  service_details TEXT,
  availability_status TEXT NOT NULL DEFAULT 'available' CHECK (availability_status IN ('available', 'on_call', 'unavailable')),
  vehicle_photo TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Campaigns & Gallery
CREATE TABLE IF NOT EXISTS public.campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  cover_image TEXT,
  event_date DATE NOT NULL,
  event_time TEXT NOT NULL,
  venue TEXT NOT NULL,
  province_id UUID REFERENCES public.locations_provinces(id) ON DELETE SET NULL,
  district_id UUID REFERENCES public.locations_districts(id) ON DELETE SET NULL,
  municipality_id UUID REFERENCES public.locations_municipalities(id) ON DELETE SET NULL,
  organizer TEXT NOT NULL,
  supporting_partners TEXT,
  campaign_results TEXT,
  total_participants INTEGER NOT NULL DEFAULT 0,
  blood_units_collected INTEGER NOT NULL DEFAULT 0,
  units_verified BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'upcoming' CHECK (status IN ('upcoming', 'ongoing', 'completed')),
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.campaign_gallery (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  caption TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Blogs & Categories
CREATE TABLE IF NOT EXISTS public.blog_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.blogs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  author_name TEXT NOT NULL,
  category_id UUID REFERENCES public.blog_categories(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  cover_image TEXT,
  excerpt TEXT,
  content_html TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('draft', 'pending', 'approved', 'rejected')),
  admin_notes TEXT,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Fundraising: Organization Donations & Payment Settings
CREATE TABLE IF NOT EXISTS public.organization_payment_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_name TEXT NOT NULL DEFAULT 'Laxmi Blood Connect (LBC)',
  qr_code_url TEXT,
  bank_name TEXT NOT NULL,
  account_name TEXT NOT NULL,
  account_number TEXT NOT NULL,
  branch TEXT,
  payment_instructions TEXT NOT NULL,
  donation_purpose TEXT NOT NULL,
  donation_info TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.donations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  donor_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  transaction_reference TEXT NOT NULL,
  payment_date DATE NOT NULL,
  receipt_url TEXT NOT NULL,
  message TEXT,
  status TEXT NOT NULL DEFAULT 'pending_verification' CHECK (status IN ('pending_verification', 'verified', 'rejected')),
  admin_notes TEXT,
  verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Beneficiary Financial Assistance
CREATE TABLE IF NOT EXISTS public.beneficiary_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  public_display_name TEXT,
  case_title TEXT NOT NULL,
  contact_number TEXT NOT NULL,
  email TEXT,
  province_id UUID REFERENCES public.locations_provinces(id) ON DELETE SET NULL,
  district_id UUID REFERENCES public.locations_districts(id) ON DELETE SET NULL,
  municipality_id UUID REFERENCES public.locations_municipalities(id) ON DELETE SET NULL,
  address TEXT NOT NULL,
  reason_for_assistance TEXT NOT NULL,
  required_amount NUMERIC(12, 2) NOT NULL CHECK (required_amount > 0),
  collected_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (collected_amount >= 0),
  detailed_description TEXT NOT NULL,
  medical_document_url TEXT NOT NULL,
  applicant_photo_url TEXT,
  bank_details TEXT NOT NULL,
  private_qr_url TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'under_review', 'approved', 'rejected', 'completed')),
  is_public BOOLEAN NOT NULL DEFAULT FALSE,
  admin_notes TEXT,
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.beneficiary_donations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  beneficiary_id UUID NOT NULL REFERENCES public.beneficiary_applications(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  donor_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  transaction_reference TEXT NOT NULL,
  payment_date DATE NOT NULL,
  receipt_url TEXT NOT NULL,
  message TEXT,
  status TEXT NOT NULL DEFAULT 'pending_verification' CHECK (status IN ('pending_verification', 'verified', 'rejected')),
  verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Partner Organizations & Team Members
CREATE TABLE IF NOT EXISTS public.partner_organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  logo_url TEXT,
  description TEXT NOT NULL,
  website TEXT,
  contact_info TEXT,
  partnership_category TEXT NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.team_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  profile_image TEXT,
  designation TEXT NOT NULL,
  team_category TEXT NOT NULL CHECK (team_category IN ('core', 'executive', 'general', 'volunteer')),
  description TEXT,
  social_links JSONB NOT NULL DEFAULT '{}'::jsonb,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. Feedback, Notifications, Site Settings & Admin Audit Logs
CREATE TABLE IF NOT EXISTS public.feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  email TEXT,
  category TEXT NOT NULL,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'reviewed', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  link TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.site_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.admin_activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for fast lookups
CREATE INDEX IF NOT EXISTS idx_donors_blood_group ON public.donors(blood_group);
CREATE INDEX IF NOT EXISTS idx_donors_location ON public.donors(province_id, district_id, municipality_id);
CREATE INDEX IF NOT EXISTS idx_blood_requests_status ON public.blood_requests(status, urgency);
CREATE INDEX IF NOT EXISTS idx_hospitals_location ON public.hospitals(province_id, district_id, municipality_id);
CREATE INDEX IF NOT EXISTS idx_blood_banks_location ON public.blood_banks(province_id, district_id, municipality_id);
CREATE INDEX IF NOT EXISTS idx_ambulances_location ON public.ambulance_services(province_id, district_id, municipality_id);
CREATE INDEX IF NOT EXISTS idx_campaigns_status ON public.campaigns(status, event_date);
CREATE INDEX IF NOT EXISTS idx_blogs_status ON public.blogs(status, published_at);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON public.notifications(user_id, is_read);

-- Attach updated_at triggers
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'profiles','user_roles','locations_provinces','locations_districts','locations_municipalities','locations_wards',
    'donor_applications','donors','blood_requests','hospitals','blood_banks','ambulance_services',
    'campaigns','blogs','donations','beneficiary_applications','beneficiary_donations',
    'partner_organizations','team_members','feedback'
  ] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I', tbl, tbl);
    EXECUTE format('CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at()', tbl, tbl);
  END LOOP;
END $$;

-- Automatically create profile & default registered_user role on Supabase Auth signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    NEW.email
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'registered_user')
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
