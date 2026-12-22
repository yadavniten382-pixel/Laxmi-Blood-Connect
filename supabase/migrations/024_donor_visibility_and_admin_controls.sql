-- ============================================================================
-- Laxmi Blood Connect (LBC) — Admin User Delete, Donor Public Visibility
-- & Private Blood Request Photo Access
-- Migration: 024_donor_visibility_and_admin_controls.sql
-- Safe & idempotent: run once in your Supabase SQL Editor.
-- ============================================================================

-- 1. Allow admins to delete user profile rows (e.g., unwanted / duplicate accounts)
DROP POLICY IF EXISTS "Admins delete profiles" ON public.profiles;
CREATE POLICY "Admins delete profiles"
  ON public.profiles FOR DELETE
  USING (public.is_admin());

-- Also ensure admins can delete rows from user_roles (when deleting a user account)
DROP POLICY IF EXISTS "Admins delete non-super user roles" ON public.user_roles;
CREATE POLICY "Admins delete non-super user roles"
  ON public.user_roles FOR DELETE
  USING (public.is_super_admin());

-- 2. RPC for safe admin deletion of a user profile + role (blocks self-deletion)
CREATE OR REPLACE FUNCTION public.admin_delete_user_record(target_user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can delete user records.';
  END IF;

  IF target_user_id = auth.uid() THEN
    RAISE EXCEPTION 'You cannot delete your own active admin account.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = target_user_id AND role = 'super_admin'
  ) THEN
    RAISE EXCEPTION 'Cannot delete a super_admin account from here.';
  END IF;

  DELETE FROM public.user_roles WHERE user_id = target_user_id;
  DELETE FROM public.profiles WHERE id = target_user_id;

  -- Also clean up Supabase Auth user record if permitted
  BEGIN
    DELETE FROM auth.users WHERE id = target_user_id;
  EXCEPTION WHEN OTHERS THEN
    -- Ignore if auth.users deletion is restricted; profile & role are already removed
    NULL;
  END;

  RETURN TRUE;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_delete_user_record(UUID) TO authenticated;

-- 3. Ensure public_donors_view includes latest donor fields cleanly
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
  d.created_at
FROM public.donors d
WHERE d.public_display_consent = TRUE;

GRANT SELECT ON public.public_donors_view TO anon, authenticated;

-- 4. Ensure admins can view & generate signed URLs for uploaded blood request
--    prescription photos (stored in private 'beneficiary-documents' bucket)
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('beneficiary-documents', 'beneficiary-documents', false),
  ('donation-receipts', 'donation-receipts', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Admins read private beneficiary and request docs" ON storage.objects;
CREATE POLICY "Admins read private beneficiary and request docs"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id IN ('beneficiary-documents', 'donation-receipts')
    AND public.is_admin()
  );

DROP POLICY IF EXISTS "Public upload blood request docs to beneficiary-documents" ON storage.objects;
CREATE POLICY "Public upload blood request docs to beneficiary-documents"
  ON storage.objects FOR INSERT
  TO anon, authenticated
  WITH CHECK (bucket_id = 'beneficiary-documents');

-- 5. Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
