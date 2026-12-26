-- ============================================================================
-- Laxmi Blood Connects (LBC) — Admin Access for Total Donors Mobilized Counter
-- Migration: 033_total_mobilized_admin_access.sql
-- Safe & idempotent: run once in your Supabase SQL Editor.
--
-- Allows assigned Admins (in addition to Super Admins) to update ONLY the
-- `total_mobilized` key in public.site_settings so the live donor mobilization
-- count on the public portal can be updated whenever needed.
-- All other baseline/site_settings keys remain Super Admin only.
-- ============================================================================

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = 'site_settings') THEN
    EXECUTE 'DROP POLICY IF EXISTS "Admins manage total_mobilized" ON public.site_settings';
    EXECUTE 'CREATE POLICY "Admins manage total_mobilized"
      ON public.site_settings FOR ALL
      TO authenticated
      USING (key = ''total_mobilized'' AND public.is_admin())
      WITH CHECK (key = ''total_mobilized'' AND public.is_admin())';
  END IF;
END $$;
