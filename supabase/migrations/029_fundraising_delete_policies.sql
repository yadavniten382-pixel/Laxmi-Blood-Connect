-- ============================================================================
-- Laxmi Blood Connect (LBC) — Admin Delete Policies for Fundraising Tables
-- Migration: 029_fundraising_delete_policies.sql
-- Safe & idempotent: run once in your Supabase SQL Editor.
-- Allows verified admins to permanently delete donations, beneficiary
-- fundraising applications, and beneficiary support pledges.
-- ============================================================================

DROP POLICY IF EXISTS "Admins delete donations" ON public.donations;
CREATE POLICY "Admins delete donations"
  ON public.donations FOR DELETE
  TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admins delete beneficiary applications" ON public.beneficiary_applications;
CREATE POLICY "Admins delete beneficiary applications"
  ON public.beneficiary_applications FOR DELETE
  TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admins delete beneficiary donations" ON public.beneficiary_donations;
CREATE POLICY "Admins delete beneficiary donations"
  ON public.beneficiary_donations FOR DELETE
  TO authenticated
  USING (public.is_admin());

GRANT DELETE ON public.donations, public.beneficiary_applications, public.beneficiary_donations TO authenticated;

NOTIFY pgrst, 'reload schema';
