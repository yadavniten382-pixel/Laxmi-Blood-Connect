-- ============================================================================
-- Laxmi Blood Connect (LBC) — Auto-Confirm New Users & Complete Profile Fields
-- Migration: 017_auto_confirm_users_and_profiles.sql
-- Safe & idempotent: run once in your Supabase SQL Editor.
-- ============================================================================

-- 1. Add missing profile fields used during account creation (safe & idempotent)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS age INTEGER CHECK (age IS NULL OR (age BETWEEN 1 AND 120)),
  ADD COLUMN IF NOT EXISTS date_of_birth TEXT,
  ADD COLUMN IF NOT EXISTS permanent_province_id TEXT,
  ADD COLUMN IF NOT EXISTS permanent_district_id TEXT,
  ADD COLUMN IF NOT EXISTS permanent_municipality_id TEXT,
  ADD COLUMN IF NOT EXISTS permanent_ward_id TEXT,
  ADD COLUMN IF NOT EXISTS permanent_address TEXT,
  ADD COLUMN IF NOT EXISTS temporary_same_as_permanent BOOLEAN DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS temporary_province_id TEXT,
  ADD COLUMN IF NOT EXISTS temporary_district_id TEXT,
  ADD COLUMN IF NOT EXISTS temporary_municipality_id TEXT,
  ADD COLUMN IF NOT EXISTS temporary_ward_id TEXT,
  ADD COLUMN IF NOT EXISTS temporary_address TEXT,
  ADD COLUMN IF NOT EXISTS has_donated_before BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS last_donation_date TEXT;

-- 2. Auto-confirm all existing unconfirmed users so they can sign in immediately
UPDATE auth.users
SET email_confirmed_at = NOW()
WHERE email_confirmed_at IS NULL;

-- 3. Automatically confirm every newly created account (no email wait / no admin approval)
--    NOTE: Only sets email_confirmed_at (confirmed_at is generated automatically by Supabase).
CREATE OR REPLACE FUNCTION public.auto_confirm_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = auth, public
AS $$
BEGIN
  IF NEW.email_confirmed_at IS NULL THEN
    NEW.email_confirmed_at := NOW();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_auto_confirm ON auth.users;
CREATE TRIGGER on_auth_user_auto_confirm
  BEFORE INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_confirm_auth_user();

-- 4. Keep public.profiles and public.user_roles synced immediately on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_age INTEGER := NULL;
  v_blood_group TEXT := NULL;
  v_raw_age TEXT := NULLIF(BTRIM(COALESCE(NEW.raw_user_meta_data->>'age', '')), '');
  v_raw_bg TEXT := NULLIF(BTRIM(COALESCE(NEW.raw_user_meta_data->>'blood_group', '')), '');
  v_has_donated BOOLEAN := LOWER(COALESCE(NEW.raw_user_meta_data->>'has_donated_before', '')) IN ('true', 't', '1', 'yes');
  v_temp_same BOOLEAN := NOT (LOWER(COALESCE(NEW.raw_user_meta_data->>'temporary_same_as_permanent', '')) IN ('false', 'f', '0', 'no'));
BEGIN
  IF v_raw_age ~ '^\d{1,3}$' AND v_raw_age::int BETWEEN 1 AND 120 THEN
    v_age := v_raw_age::int;
  END IF;

  IF v_raw_bg IN ('A+','A-','B+','B-','AB+','AB-','O+','O-') THEN
    v_blood_group := v_raw_bg;
  END IF;

  INSERT INTO public.profiles (
    id,
    full_name,
    email,
    phone,
    age,
    blood_group,
    nagrita_number,
    address,
    permanent_address,
    temporary_same_as_permanent,
    temporary_address,
    has_donated_before,
    last_donation_date
  )
  VALUES (
    NEW.id,
    COALESCE(NULLIF(BTRIM(NEW.raw_user_meta_data->>'full_name'), ''), split_part(NEW.email, '@', 1)),
    NEW.email,
    NULLIF(BTRIM(COALESCE(NEW.raw_user_meta_data->>'phone', '')), ''),
    v_age,
    v_blood_group,
    NULLIF(BTRIM(COALESCE(NEW.raw_user_meta_data->>'nagrita_number', '')), ''),
    NULLIF(BTRIM(COALESCE(NEW.raw_user_meta_data->>'address', NEW.raw_user_meta_data->>'permanent_address', '')), ''),
    NULLIF(BTRIM(COALESCE(NEW.raw_user_meta_data->>'permanent_address', '')), ''),
    v_temp_same,
    NULLIF(BTRIM(COALESCE(NEW.raw_user_meta_data->>'temporary_address', '')), ''),
    v_has_donated,
    NULLIF(BTRIM(COALESCE(NEW.raw_user_meta_data->>'last_donation_date', '')), '')
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'registered_user')
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- 5. Backfill any existing auth.users missing a profile or role row so they show in Admin Panel
INSERT INTO public.profiles (id, full_name, email, phone)
SELECT
  u.id,
  COALESCE(NULLIF(BTRIM(u.raw_user_meta_data->>'full_name'), ''), split_part(u.email, '@', 1)),
  u.email,
  NULLIF(BTRIM(COALESCE(u.raw_user_meta_data->>'phone', '')), '')
FROM auth.users u
WHERE NOT EXISTS (
  SELECT 1 FROM public.profiles p WHERE p.id = u.id
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.user_roles (user_id, role)
SELECT p.id, 'registered_user'
FROM public.profiles p
WHERE NOT EXISTS (
  SELECT 1 FROM public.user_roles r WHERE r.user_id = p.id
)
ON CONFLICT (user_id) DO NOTHING;

-- 6. Ensure authenticated users/admins can access profiles & roles (RLS still enforced)
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_roles TO authenticated;

-- Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
