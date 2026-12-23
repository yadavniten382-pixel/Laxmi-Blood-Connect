-- ============================================================================
-- Laxmi Blood Connects (LBC) — Admin Access for Community Voice
-- Migration: 032_community_voice_admin_access.sql
-- Safe & idempotent: run once in your Supabase SQL Editor.
--
-- Allows assigned Admins (in addition to Super Admins) to add, edit, publish,
-- hide, and delete entries under ONLY the `community_voices` key in
-- public.site_settings. All other site_settings keys remain Super Admin only.
-- Normal visitor feedback remains strictly private to admins.
-- ============================================================================

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = 'site_settings') THEN
    EXECUTE 'DROP POLICY IF EXISTS "Admins manage community_voices" ON public.site_settings';
    EXECUTE 'CREATE POLICY "Admins manage community_voices"
      ON public.site_settings FOR ALL
      TO authenticated
      USING (key = ''community_voices'' AND public.is_admin())
      WITH CHECK (key = ''community_voices'' AND public.is_admin())';
  END IF;
END $$;
