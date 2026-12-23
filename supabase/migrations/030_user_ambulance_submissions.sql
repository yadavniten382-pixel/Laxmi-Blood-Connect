-- ============================================================================
-- Laxmi Blood Connect (LBC) — Ambulance Full Details & User Submissions
-- Migration: 030_user_ambulance_submissions.sql
-- Safe & idempotent: run once in your Supabase SQL Editor.
--
-- Features:
--   1. Adds authorized_person, vehicle_number, submitted_by,
--      verification_status ('pending' | 'approved' | 'rejected'), and
--      admin_notes to public.ambulance_services.
--   2. Existing ambulance rows remain 'approved' and visible publicly.
--   3. Signed-in users can submit new ambulance records strictly as
--      verification_status = 'pending' and is_published = FALSE.
--   4. Public visitors only see approved & published ambulances; owners see
--      their own submissions; admins see and manage everything.
-- ============================================================================

ALTER TABLE public.ambulance_services
  ADD COLUMN IF NOT EXISTS authorized_person TEXT,
  ADD COLUMN IF NOT EXISTS vehicle_number TEXT,
  ADD COLUMN IF NOT EXISTS submitted_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS verification_status TEXT NOT NULL DEFAULT 'approved'
    CHECK (verification_status IN ('pending', 'approved', 'rejected')),
  ADD COLUMN IF NOT EXISTS admin_notes TEXT;

CREATE INDEX IF NOT EXISTS idx_ambulances_verification
  ON public.ambulance_services(verification_status, is_published);

CREATE INDEX IF NOT EXISTS idx_ambulances_submitted_by
  ON public.ambulance_services(submitted_by);

-- Ensure authenticated users can insert pending ambulance submissions
GRANT INSERT, SELECT ON public.ambulance_services TO authenticated;

-- Update RLS policies cleanly
DROP POLICY IF EXISTS "Public read published ambulances" ON public.ambulance_services;
CREATE POLICY "Public read published ambulances"
  ON public.ambulance_services FOR SELECT
  USING (
    (is_published = TRUE AND verification_status = 'approved')
    OR (auth.uid() IS NOT NULL AND submitted_by = auth.uid())
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "Authenticated users submit pending ambulances" ON public.ambulance_services;
CREATE POLICY "Authenticated users submit pending ambulances"
  ON public.ambulance_services FOR INSERT
  TO authenticated
  WITH CHECK (
    submitted_by = auth.uid()
    AND is_published = FALSE
    AND verification_status = 'pending'
  );

DROP POLICY IF EXISTS "Admins manage ambulances" ON public.ambulance_services;
CREATE POLICY "Admins manage ambulances"
  ON public.ambulance_services FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
