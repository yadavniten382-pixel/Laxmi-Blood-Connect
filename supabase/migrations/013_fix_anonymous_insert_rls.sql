-- ============================================================================
-- Laxmi Blood Connect (LBC) — Ensure Guest & User Pending Submissions Succeed
-- Migration: 013_fix_anonymous_insert_rls.sql
-- Safe & idempotent: run once in Supabase SQL Editor if RLS still blocks inserts.
-- ============================================================================

-- 1. Blood Requests: allow anyone (guest or logged-in) to insert a pending request
-- while keeping pending rows private from public SELECT (admins & owners only).
DROP POLICY IF EXISTS "Anyone can create pending blood request" ON public.blood_requests;
CREATE POLICY "Anyone can create pending blood request"
  ON public.blood_requests
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    status = 'pending'
    AND (user_id IS NULL OR auth.uid() = user_id)
  );

GRANT INSERT ON public.blood_requests TO anon, authenticated;

-- 2. Donor Applications: allow anyone (guest or logged-in) to submit a pending application
-- while keeping pending applications private to admins & owners.
DROP POLICY IF EXISTS "Anyone can submit pending donor application" ON public.donor_applications;
CREATE POLICY "Anyone can submit pending donor application"
  ON public.donor_applications
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    status = 'pending'
    AND (user_id IS NULL OR auth.uid() = user_id)
  );

GRANT INSERT ON public.donor_applications TO anon, authenticated;

-- Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
