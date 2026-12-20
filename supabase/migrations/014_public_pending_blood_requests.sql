-- ============================================================================
-- Laxmi Blood Connect (LBC) — Live Public Pending/Fulfilled Blood Requests
-- Migration: 014_public_pending_blood_requests.sql
-- Safe & idempotent: run once in your Supabase SQL Editor.
-- ============================================================================

-- 1. Safe public view for blood requests (pending, verified, fulfilled)
-- Exposes ONLY public coordination details. Keeps requisition_photo_url,
-- nagrita_number, admin_notes, and user_id strictly private to admins.
CREATE OR REPLACE VIEW public.public_blood_requests_view AS
SELECT
  b.id,
  b.target_donor_id,
  b.patient_name,
  b.required_blood_group,
  b.hospital_name,
  b.department,
  b.bed_number,
  b.location,
  b.province_id,
  b.district_id,
  b.required_date,
  b.contact_details,
  b.urgency,
  b.units_needed,
  b.additional_info,
  b.status,
  b.created_at
FROM public.blood_requests b
WHERE b.status IN ('pending', 'verified', 'fulfilled');

GRANT SELECT ON public.public_blood_requests_view TO anon, authenticated;

-- 2. Aggregate-only counter RPC used by Homepage & Donor Directory counters
CREATE OR REPLACE FUNCTION public.get_public_portal_counts()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'pending', (SELECT COUNT(*)::int FROM public.blood_requests WHERE status = 'pending'),
    'verified', (SELECT COUNT(*)::int FROM public.blood_requests WHERE status = 'verified'),
    'open_pending', (SELECT COUNT(*)::int FROM public.blood_requests WHERE status IN ('pending', 'verified')),
    'fulfilled', (SELECT COUNT(*)::int FROM public.blood_requests WHERE status = 'fulfilled'),
    'cancelled', (SELECT COUNT(*)::int FROM public.blood_requests WHERE status = 'cancelled'),
    'total_handled', (SELECT COUNT(*)::int FROM public.blood_requests WHERE status IN ('pending', 'verified', 'fulfilled')),
    'verified_donors', (SELECT COUNT(*)::int FROM public.donors WHERE public_display_consent = TRUE)
  );
$$;

REVOKE ALL ON FUNCTION public.get_public_portal_counts() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_portal_counts() TO anon, authenticated;

-- 3. Ensure guests & logged-in users can submit pending blood requests & donor applications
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

-- 4. Keep base table full access for authenticated admins (RLS enforces is_admin())
GRANT SELECT, INSERT, UPDATE, DELETE ON public.blood_requests TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.donor_applications TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.donors TO authenticated;

-- 5. Ensure portal_card_images key exists in site_settings
INSERT INTO public.site_settings (key, value)
VALUES ('portal_card_images', '{}'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
