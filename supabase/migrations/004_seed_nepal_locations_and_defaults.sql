-- ============================================================================
-- Laxmi Blood Connect (LBC) — Initial Nepal Location Seed & Site Defaults
-- Migration: 004_seed_nepal_locations_and_defaults.sql
-- ============================================================================

INSERT INTO public.locations_provinces (name, code) VALUES
  ('Koshi Province', 'P1'),
  ('Madhesh Province', 'P2'),
  ('Bagmati Province', 'P3'),
  ('Gandaki Province', 'P4'),
  ('Lumbini Province', 'P5'),
  ('Karnali Province', 'P6'),
  ('Sudurpashchim Province', 'P7')
ON CONFLICT (name) DO NOTHING;

-- Seed districts for Bagmati, Gandaki, Koshi, Lumbini
WITH p AS (SELECT id, name FROM public.locations_provinces)
INSERT INTO public.locations_districts (province_id, name)
SELECT p.id, d.name FROM p
JOIN (VALUES
  ('Bagmati Province', 'Kathmandu'),
  ('Bagmati Province', 'Lalitpur'),
  ('Bagmati Province', 'Bhaktapur'),
  ('Bagmati Province', 'Chitwan'),
  ('Gandaki Province', 'Kaski'),
  ('Koshi Province', 'Morang'),
  ('Lumbini Province', 'Rupandehi'),
  ('Madhesh Province', 'Parsa'),
  ('Madhesh Province', 'Sarlahi'),
  ('Karnali Province', 'Surkhet'),
  ('Sudurpashchim Province', 'Kailali')
) AS d(pname, name) ON p.name = d.pname
ON CONFLICT (province_id, name) DO NOTHING;

WITH dist AS (SELECT id, name FROM public.locations_districts)
INSERT INTO public.locations_municipalities (district_id, name, municipality_type)
SELECT dist.id, m.name, m.mtype FROM dist
JOIN (VALUES
  ('Kathmandu', 'Kathmandu Metropolitan City', 'Metropolitan'),
  ('Kathmandu', 'Kirtipur Municipality', 'Municipality'),
  ('Lalitpur', 'Lalitpur Metropolitan City', 'Metropolitan'),
  ('Bhaktapur', 'Bhaktapur Municipality', 'Municipality'),
  ('Chitwan', 'Bharatpur Metropolitan City', 'Metropolitan'),
  ('Kaski', 'Pokhara Metropolitan City', 'Metropolitan'),
  ('Morang', 'Biratnagar Metropolitan City', 'Metropolitan'),
  ('Rupandehi', 'Butwal Sub-Metropolitan City', 'Sub-Metropolitan'),
  ('Parsa', 'Birgunj Metropolitan City', 'Metropolitan'),
  ('Sarlahi', 'Malangwa Municipality', 'Municipality'),
  ('Surkhet', 'Birendranagar Municipality', 'Municipality'),
  ('Kailali', 'Dhangadhi Sub-Metropolitan City', 'Sub-Metropolitan')
) AS m(dname, name, mtype) ON dist.name = m.dname
ON CONFLICT (district_id, name) DO NOTHING;

-- Seed wards 1-10 for primary municipalities
INSERT INTO public.locations_wards (municipality_id, ward_number, name)
SELECT m.id, w.num, 'Ward ' || w.num
FROM public.locations_municipalities m
CROSS JOIN generate_series(1, 10) AS w(num)
ON CONFLICT (municipality_id, ward_number) DO NOTHING;

-- Seed blog categories
INSERT INTO public.blog_categories (name, slug) VALUES
  ('Blood Donation Guide', 'blood-donation-guide'),
  ('Medical Research', 'medical-research'),
  ('Community Stories', 'community-stories'),
  ('Emergency Preparedness', 'emergency-preparedness')
ON CONFLICT (slug) DO NOTHING;

-- Seed organization payment settings
INSERT INTO public.organization_payment_settings (
  organization_name, bank_name, account_name, account_number, branch,
  payment_instructions, donation_purpose, donation_info
)
SELECT
  'Laxmi Blood Connect (LBC)',
  'Nepal Rastra Partner Bank Ltd.',
  'Laxmi Blood Connect Humanitarian Trust',
  '0140098765432101',
  'Malangwa, Sarlahi, Nepal, 45800',
  'Scan the official LBC QR code or transfer to the bank account listed above. Upload your bank slip or e-wallet screenshot below for manual verification by our finance desk.',
  'Supporting blood donor mobilization camps, cold-chain transport, emergency ambulance dispatch, and verified patient financial assistance.',
  'All donations are manually verified by an LBC administrator within 24 hours. Official receipts are issued upon verification.'
WHERE NOT EXISTS (SELECT 1 FROM public.organization_payment_settings);

-- Seed dynamic homepage site settings
INSERT INTO public.site_settings (key, value) VALUES
  ('emergency_banner', '{"enabled": false, "message": "", "cta_text": "Find Donors Now", "cta_link": "/donors"}'::jsonb),
  ('hero', '{"headline": "Every Drop Connects a Life Across Nepal.", "subheadline": "Laxmi Blood Connect unites voluntary blood donors, verified hospitals, emergency ambulances, and community fundraising into one trusted network.", "primary_cta": "Find Blood Now", "secondary_cta": "Become a Donor"}'::jsonb),
  ('about', '{"title": "About Laxmi Blood Connect (LBC)", "summary": "Founded to eliminate preventable delays in emergency blood access, LBC coordinates voluntary donor registries, hospital blood banks, and verified humanitarian medical assistance across all seven provinces.", "mission": "To build a transparent, zero-cost, rapid-response blood donor and medical assistance network accessible to every family.", "vision": "A Nepal where no patient waits in crisis for safe, screened blood or urgent humanitarian support."}'::jsonb),
  ('contact', '{"email": "contact@laxmibloodconnect.org", "phone": "+977 970-9030500", "emergency_hotline": "+977 970-9030500", "address": "Malangwa, Sarlahi, Nepal, 45800", "hours": "24/7 Emergency Coordination Desk"}'::jsonb)
ON CONFLICT (key) DO NOTHING;
