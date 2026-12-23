-- ============================================================================
-- Laxmi Blood Connects (LBC) — Enhanced Donor Keyword Search & Strict RBAC
-- Migration: 031_donor_search_and_rbac_roles.sql
-- Safe & idempotent: run once in your Supabase SQL Editor.
--
-- Features:
--   1. Exposes temporary address & location IDs in public.public_donors_view
--      so public donor keyword search matches permanent AND temporary addresses
--      while still protecting private phone/email consent and Nagrita numbers.
--   2. Enforces strict Super Admin vs Admin (limited operational access) RLS
--      on role assignments, site/payment settings, finances, partners, team,
--      hero slides, gallery, terms, and user deletion.
--   3. Preserves admin operational access for donors, donor applications,
--      blood requests, hospitals/blood banks, ambulances, campaigns, blogs,
--      beneficiaries, and feedback.
-- ============================================================================

-- 1. Expand public_donors_view (new columns MUST be appended at the end for CREATE OR REPLACE VIEW)
CREATE OR REPLACE VIEW public.public_donors_view AS
SELECT
  d.id,
  d.full_name,
  d.profile_image,
  d.blood_group,
  CASE WHEN d.show_phone_publicly THEN d.phone ELSE NULL END AS phone,
  CASE WHEN d.show_email_publicly THEN d.email ELSE NULL END AS email,
  d.province_id,
  d.district_id,
  d.municipality_id,
  d.ward_id,
  d.address,
  d.last_donation_date,
  d.availability,
  d.description,
  d.is_verified,
  d.is_featured,
  d.total_donations,
  d.created_at,
  d.age,
  d.temporary_same_as_permanent,
  d.temporary_province_id,
  d.temporary_district_id,
  d.temporary_municipality_id,
  d.temporary_ward_id,
  d.temporary_address
FROM public.donors d
WHERE d.public_display_consent = TRUE;

GRANT SELECT ON public.public_donors_view TO anon, authenticated;

-- 2. Strict Super Admin control over user_roles
DROP POLICY IF EXISTS "Admins delete non-super user roles" ON public.user_roles;
DROP POLICY IF EXISTS "Super admins manage all user roles" ON public.user_roles;
CREATE POLICY "Super admins manage all user roles"
  ON public.user_roles FOR ALL
  TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "Users read own role or admins read roles" ON public.user_roles;
DROP POLICY IF EXISTS "Users read own role or super admins read roles" ON public.user_roles;
CREATE POLICY "Users read own role or super admins read roles"
  ON public.user_roles FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id OR public.is_super_admin());

-- 3. Restrict admin_delete_user_record RPC to Super Admins only
CREATE OR REPLACE FUNCTION public.admin_delete_user_record(target_user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only Super Admins can delete user accounts.';
  END IF;

  IF target_user_id = auth.uid() THEN
    RAISE EXCEPTION 'You cannot delete your own active account.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = target_user_id AND role = 'super_admin'
  ) THEN
    RAISE EXCEPTION 'Cannot delete a Super Admin account.';
  END IF;

  DELETE FROM public.user_roles WHERE user_id = target_user_id;
  DELETE FROM public.notifications WHERE user_id = target_user_id;
  DELETE FROM public.profiles WHERE id = target_user_id;
  RETURN TRUE;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_delete_user_record(UUID) TO authenticated;

-- 4. Restrict site_settings, payment_settings, donations, beneficiary_donations,
--    partners, team_members, hero_slides, and gallery_items mutations to Super Admins
--    (while keeping public SELECT policies untouched where they already exist)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = 'site_settings') THEN
    EXECUTE 'DROP POLICY IF EXISTS "Admins manage site_settings" ON public.site_settings';
    EXECUTE 'DROP POLICY IF EXISTS "Super admins manage site_settings" ON public.site_settings';
    EXECUTE 'CREATE POLICY "Super admins manage site_settings" ON public.site_settings FOR ALL TO authenticated USING (public.is_super_admin()) WITH CHECK (public.is_super_admin())';
  END IF;

  IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = 'payment_settings') THEN
    EXECUTE 'DROP POLICY IF EXISTS "Admins manage payment_settings" ON public.payment_settings';
    EXECUTE 'DROP POLICY IF EXISTS "Super admins manage payment_settings" ON public.payment_settings';
    EXECUTE 'CREATE POLICY "Super admins manage payment_settings" ON public.payment_settings FOR ALL TO authenticated USING (public.is_super_admin()) WITH CHECK (public.is_super_admin())';
  END IF;

  IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = 'donations') THEN
    EXECUTE 'DROP POLICY IF EXISTS "Admins manage donations" ON public.donations';
    EXECUTE 'DROP POLICY IF EXISTS "Super admins manage donations" ON public.donations';
    EXECUTE 'CREATE POLICY "Super admins manage donations" ON public.donations FOR ALL TO authenticated USING (public.is_super_admin()) WITH CHECK (public.is_super_admin())';
  END IF;

  IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = 'beneficiary_donations') THEN
    EXECUTE 'DROP POLICY IF EXISTS "Admins manage beneficiary_donations" ON public.beneficiary_donations';
    EXECUTE 'DROP POLICY IF EXISTS "Super admins manage beneficiary_donations" ON public.beneficiary_donations';
    EXECUTE 'CREATE POLICY "Super admins manage beneficiary_donations" ON public.beneficiary_donations FOR ALL TO authenticated USING (public.is_super_admin()) WITH CHECK (public.is_super_admin())';
  END IF;

  IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = 'partners') THEN
    EXECUTE 'DROP POLICY IF EXISTS "Admins manage partners" ON public.partners';
    EXECUTE 'DROP POLICY IF EXISTS "Super admins manage partners" ON public.partners';
    EXECUTE 'CREATE POLICY "Super admins manage partners" ON public.partners FOR ALL TO authenticated USING (public.is_super_admin()) WITH CHECK (public.is_super_admin())';
  END IF;

  IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = 'team_members') THEN
    EXECUTE 'DROP POLICY IF EXISTS "Admins manage team_members" ON public.team_members';
    EXECUTE 'DROP POLICY IF EXISTS "Super admins manage team_members" ON public.team_members';
    EXECUTE 'CREATE POLICY "Super admins manage team_members" ON public.team_members FOR ALL TO authenticated USING (public.is_super_admin()) WITH CHECK (public.is_super_admin())';
  END IF;

  IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = 'hero_slides') THEN
    EXECUTE 'DROP POLICY IF EXISTS "Admins manage hero_slides" ON public.hero_slides';
    EXECUTE 'DROP POLICY IF EXISTS "Super admins manage hero_slides" ON public.hero_slides';
    EXECUTE 'CREATE POLICY "Super admins manage hero_slides" ON public.hero_slides FOR ALL TO authenticated USING (public.is_super_admin()) WITH CHECK (public.is_super_admin())';
  END IF;

  IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = 'gallery_items') THEN
    EXECUTE 'DROP POLICY IF EXISTS "Admins manage gallery_items" ON public.gallery_items';
    EXECUTE 'DROP POLICY IF EXISTS "Super admins manage gallery_items" ON public.gallery_items';
    EXECUTE 'CREATE POLICY "Super admins manage gallery_items" ON public.gallery_items FOR ALL TO authenticated USING (public.is_super_admin()) WITH CHECK (public.is_super_admin())';
  END IF;
END $$;

-- Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
