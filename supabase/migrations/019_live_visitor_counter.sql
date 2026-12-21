-- ============================================================================
-- Laxmi Blood Connect (LBC) — Real Persistent Live Visitor Counter
-- Migration: 019_live_visitor_counter.sql
-- Safe & idempotent: run once in your Supabase SQL Editor.
--
-- Security:
--   • Uses public.site_settings (key = 'visitor_stats') via SECURITY DEFINER
--     RPC functions so anonymous users can increment atomically by +1 and read
--     the total count, without ever granting UPDATE/DELETE on site_settings.
-- ============================================================================

-- 1. Seed the visitor_stats row at 0 if it does not exist yet
INSERT INTO public.site_settings (key, value)
VALUES ('visitor_stats', jsonb_build_object('count', 0))
ON CONFLICT (key) DO NOTHING;

-- 2. Read current real visitor count (no increment)
CREATE OR REPLACE FUNCTION public.get_site_visitors()
RETURNS INTEGER
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((
    SELECT GREATEST((value->>'count')::int, 0)
    FROM public.site_settings
    WHERE key = 'visitor_stats'
    LIMIT 1
  ), 0);
$$;

-- 3. Atomically increment real visitor count by +1 and return updated total
CREATE OR REPLACE FUNCTION public.increment_site_visitors()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count INTEGER;
BEGIN
  INSERT INTO public.site_settings (key, value)
  VALUES ('visitor_stats', jsonb_build_object('count', 1))
  ON CONFLICT (key) DO UPDATE
    SET value = jsonb_build_object(
      'count',
      COALESCE(GREATEST((public.site_settings.value->>'count')::int, 0), 0) + 1
    ),
    updated_at = NOW()
  RETURNING (value->>'count')::int INTO v_count;

  RETURN COALESCE(v_count, 0);
END;
$$;

REVOKE ALL ON FUNCTION public.get_site_visitors() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.increment_site_visitors() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_site_visitors() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_site_visitors() TO anon, authenticated;

-- Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
