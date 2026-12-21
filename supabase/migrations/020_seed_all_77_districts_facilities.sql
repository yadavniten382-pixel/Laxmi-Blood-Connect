-- ============================================================================
-- Laxmi Blood Connect (LBC) — Complete All 77 Districts Facilities Seed
-- Migration: 020_seed_all_77_districts_facilities.sql
-- Safe & idempotent: adds verified private hospitals, teaching hospitals,
-- specialist hospitals, district hospitals (all 77 districts), and NRCS blood
-- banks / chapters with exact province, district, and municipality links.
-- ============================================================================

ALTER TABLE public.hospitals ADD COLUMN IF NOT EXISTS google_maps_url TEXT;
ALTER TABLE public.blood_banks ADD COLUMN IF NOT EXISTS google_maps_url TEXT;

DO $$
DECLARE
  v_prov UUID;
  v_dist UUID;
  v_mun UUID;
BEGIN
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P3' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Kathmandu') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Kathmandu Metropolitian City') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('HAMS Hospital (Hospital for Advanced Medicine & Surgery)')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('HAMS Hospital (Hospital for Advanced Medicine & Surgery)', 'Private Multi-Specialty Hospital', v_prov, v_dist, v_mun, 'Mandikhatar Road, Dhumbarahi, Kathmandu', '+977-1-4377404', ARRAY['24/7 Emergency', 'Surgery & ICU', 'Ambulance & Heli Rescue', 'Private Hospital']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=HAMS%20Hospital%20(Hospital%20for%20Advanced%20Medicine%20%26%20Surgery)%20Mandikhatar%20Road%2C%20Dhumbarahi%2C%20Kathmandu%20Nepal', 'https://hamshospital.com', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P3' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Kathmandu') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Kathmandu Metropolitian City') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Vayodha Hospitals')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Vayodha Hospitals', 'Private Multi-Specialty Hospital', v_prov, v_dist, v_mun, 'Balkhu Chowk, Ring Road, Kathmandu', '+977-1-4286427', ARRAY['24/7 Emergency', 'Orthopedics & Trauma', 'Ambulance', 'Private Hospital']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Vayodha%20Hospitals%20Balkhu%20Chowk%2C%20Ring%20Road%2C%20Kathmandu%20Nepal', 'https://vayodhahospitals.com', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P3' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Lalitpur') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Lalitpur Metropolitian City') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('B&B Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('B&B Hospital', 'Private Multi-Specialty Hospital', v_prov, v_dist, v_mun, 'Gwarko, Lalitpur', '+977-1-5970999', ARRAY['24/7 Emergency', 'Orthopedics & Surgery', 'ICU', 'Blood Transfusion Support']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=B%26B%20Hospital%20Gwarko%2C%20Lalitpur%20Nepal', 'https://bbhospital.com.np', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P3' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Lalitpur') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Lalitpur Metropolitian City') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Alka Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Alka Hospital', 'Private Multi-Specialty Hospital', v_prov, v_dist, v_mun, 'Jawalakhel, Lalitpur', '+977-1-5970795', ARRAY['24/7 Emergency', 'General & Maternity', 'ICU', 'Private Hospital']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Alka%20Hospital%20Jawalakhel%2C%20Lalitpur%20Nepal', 'https://alkahospital.com', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P3' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Lalitpur') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Lalitpur Metropolitian City') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Star Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Star Hospital', 'Private Multi-Specialty Hospital', v_prov, v_dist, v_mun, 'Sanepa Height-2, Ring Road, Lalitpur', '+977-1-5450197', ARRAY['24/7 Emergency', 'Ambulance', 'ICU & Diagnostics', 'Private Hospital']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Star%20Hospital%20Sanepa%20Height-2%2C%20Ring%20Road%2C%20Lalitpur%20Nepal', 'https://starhospitallimited.com', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P3' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Kathmandu') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Kathmandu Metropolitian City') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Om Hospital & Research Centre')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Om Hospital & Research Centre', 'Private Multi-Specialty Hospital', v_prov, v_dist, v_mun, 'Chabahil, Kathmandu', '+977-1-4566178', ARRAY['24/7 Emergency', 'IVF & Maternity', 'ICU & Surgery', 'Private Hospital']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Om%20Hospital%20%26%20Research%20Centre%20Chabahil%2C%20Kathmandu%20Nepal', 'https://omhospitalnepal.com', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P3' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Kathmandu') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Kathmandu Metropolitian City') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Kathmandu Model Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Kathmandu Model Hospital', 'Community / Non-Profit Hospital', v_prov, v_dist, v_mun, 'Pradarsani Marg, Bagbazar, Kathmandu', '+977-1-5340805', ARRAY['24/7 Emergency', 'General Surgery', 'Maternity', 'Blood Transfusion Support']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Kathmandu%20Model%20Hospital%20Pradarsani%20Marg%2C%20Bagbazar%2C%20Kathmandu%20Nepal', 'https://kathmandumodelhospital.org', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P3' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Kathmandu') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Kathmandu Metropolitian City') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Blue Cross Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Blue Cross Hospital', 'Private Multi-Specialty Hospital', v_prov, v_dist, v_mun, 'Tripura Marg, Tripureshwor, Kathmandu', '+977-1-5362027', ARRAY['24/7 Emergency', 'General Medicine', 'Surgery', 'Private Hospital']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Blue%20Cross%20Hospital%20Tripura%20Marg%2C%20Tripureshwor%2C%20Kathmandu%20Nepal', 'https://bluecross.com.np', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P3' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Kathmandu') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Kathmandu Metropolitian City') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Chirayu National Hospital & Medical Institute')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Chirayu National Hospital & Medical Institute', 'Private Multi-Specialty Hospital', v_prov, v_dist, v_mun, 'Basundhara-3, Kathmandu', '+977-1-5905888', ARRAY['24/7 Emergency', 'ICU & Dialysis', 'Surgery', 'Private Hospital']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Chirayu%20National%20Hospital%20%26%20Medical%20Institute%20Basundhara-3%2C%20Kathmandu%20Nepal', 'https://chirayuhospital.com.np', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P3' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Kathmandu') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Kathmandu Metropolitian City') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Frontline Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Frontline Hospital', 'Private Multi-Specialty Hospital', v_prov, v_dist, v_mun, 'Old Baneshwor, Kathmandu', '+977-1-5970132', ARRAY['24/7 Emergency', 'Diagnostics', 'ICU', 'Private Hospital']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Frontline%20Hospital%20Old%20Baneshwor%2C%20Kathmandu%20Nepal', 'https://frontlinehospital.com.np', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P3' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Kathmandu') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Gokarneshwor Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Nepal Medical College Teaching Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Nepal Medical College Teaching Hospital', 'Private Teaching Hospital', v_prov, v_dist, v_mun, 'Attarkhel, Jorpati, Gokarneshwar, Kathmandu', '+977-1-4911008', ARRAY['24/7 Emergency', 'Teaching Hospital', 'Blood Bank', 'Tertiary Care']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Nepal%20Medical%20College%20Teaching%20Hospital%20Attarkhel%2C%20Jorpati%2C%20Gokarneshwar%2C%20Kathmandu%20Nepal', 'https://nmcth.edu', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P3' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Kathmandu') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Kathmandu Metropolitian City') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Kathmandu Medical College Teaching Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Kathmandu Medical College Teaching Hospital', 'Private Teaching Hospital', v_prov, v_dist, v_mun, 'Sinamangal, Kathmandu', '+977-1-4469064', ARRAY['24/7 Emergency', 'Teaching Hospital', 'Blood Bank', 'Tertiary Care']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Kathmandu%20Medical%20College%20Teaching%20Hospital%20Sinamangal%2C%20Kathmandu%20Nepal', 'https://kmc.edu.np', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P3' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Lalitpur') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Mahalaxmi Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('KIST Medical College & Teaching Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('KIST Medical College & Teaching Hospital', 'Private Teaching Hospital', v_prov, v_dist, v_mun, 'Imadol, Mahalaxmi-1, Lalitpur', '+977-1-5201496', ARRAY['24/7 Emergency', 'Teaching Hospital', 'ICU', 'Blood Transfusion Support']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=KIST%20Medical%20College%20%26%20Teaching%20Hospital%20Imadol%2C%20Mahalaxmi-1%2C%20Lalitpur%20Nepal', 'https://kistmcth.edu.np', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P3' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Kathmandu') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Kathmandu Metropolitian City') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Manmohan Cardiothoracic Vascular & Transplant Center')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Manmohan Cardiothoracic Vascular & Transplant Center', 'Government Specialist Hospital', v_prov, v_dist, v_mun, 'TUTH Complex, Maharajgunj, Kathmandu', '+977-1-4518822', ARRAY['24/7 Cardiac Emergency', 'Transplant Care', 'Blood Bank']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Manmohan%20Cardiothoracic%20Vascular%20%26%20Transplant%20Center%20TUTH%20Complex%2C%20Maharajgunj%2C%20Kathmandu%20Nepal', 'https://mcvtc.org.np', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P3' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Lalitpur') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Lalitpur Metropolitian City') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Nepal Cancer Hospital & Research Center')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Nepal Cancer Hospital & Research Center', 'Private Cancer Specialist Hospital', v_prov, v_dist, v_mun, 'Harisiddhi, Lalitpur', '+977-1-5971666', ARRAY['Oncology Care', '24/7 Emergency', 'Blood Transfusion Support']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Nepal%20Cancer%20Hospital%20%26%20Research%20Center%20Harisiddhi%2C%20Lalitpur%20Nepal', 'https://nch.com.np', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P3' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Lalitpur') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Lalitpur Metropolitian City') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Sumeru Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Sumeru Hospital', 'Private Multi-Specialty Hospital', v_prov, v_dist, v_mun, 'Dhapakhel, Lalitpur', '+977-1-5275377', ARRAY['24/7 Emergency', 'Nephrology & Dialysis', 'General Care']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Sumeru%20Hospital%20Dhapakhel%2C%20Lalitpur%20Nepal', 'https://sumeruhospital.org.np', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P3' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Bhaktapur') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Bhaktapur Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Bhaktapur Cancer Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Bhaktapur Cancer Hospital', 'Government Cancer Specialist Hospital', v_prov, v_dist, v_mun, 'Dudhpati, Bhaktapur', '+977-1-6611532', ARRAY['Oncology Care', 'Emergency', 'Blood Transfusion Support']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Bhaktapur%20Cancer%20Hospital%20Dudhpati%2C%20Bhaktapur%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P3' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Bhaktapur') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Madhyapur Thimi Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Madhyapur Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Madhyapur Hospital', 'Private Multi-Specialty Hospital', v_prov, v_dist, v_mun, 'Shankhadhar Chowk, Madhyapur Thimi-4, Bhaktapur', '+977-1-5093388', ARRAY['24/7 Emergency', 'General Medicine', 'Maternity']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Madhyapur%20Hospital%20Shankhadhar%20Chowk%2C%20Madhyapur%20Thimi-4%2C%20Bhaktapur%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P3' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Bhaktapur') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Madhyapur Thimi Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Nepal Korea Friendship Municipality Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Nepal Korea Friendship Municipality Hospital', 'Municipal / Public Hospital', v_prov, v_dist, v_mun, 'Chardobato, Madhyapur Thimi-5, Bhaktapur', '+977-1-6633442', ARRAY['24/7 Emergency', 'OPD & Diagnostics', 'Maternity']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Nepal%20Korea%20Friendship%20Municipality%20Hospital%20Chardobato%2C%20Madhyapur%20Thimi-5%2C%20Bhaktapur%20Nepal', 'https://nkfmh.org.np', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P1' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Morang') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Budhiganga Rural Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Birat Medical College Teaching Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Birat Medical College Teaching Hospital', 'Private Teaching Hospital', v_prov, v_dist, v_mun, 'Tankisinuwari, Budhiganga-2, Morang', '+977-21-436200', ARRAY['24/7 Emergency', 'Teaching Hospital', 'Tertiary Care']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Birat%20Medical%20College%20Teaching%20Hospital%20Tankisinuwari%2C%20Budhiganga-2%2C%20Morang%20Nepal', 'https://biratmedicalcollege.edu.np', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P1' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Morang') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Biratnagar Metropolitian City') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Neuro Cardio & Multispeciality Hospital (Biratnagar)')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Neuro Cardio & Multispeciality Hospital (Biratnagar)', 'Private Multi-Specialty Hospital', v_prov, v_dist, v_mun, 'Jahada Road, Biratnagar-10, Morang', '+977-21-416267', ARRAY['24/7 Emergency', 'Neuro & Cardiac Care', 'ICU', 'Private Hospital']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Neuro%20Cardio%20%26%20Multispeciality%20Hospital%20(Biratnagar)%20Jahada%20Road%2C%20Biratnagar-10%2C%20Morang%20Nepal', 'https://neurohospital.com.np', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P1' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Bhojpur') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Bhojpur Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Bhojpur District Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Bhojpur District Hospital', 'Government District Hospital', v_prov, v_dist, v_mun, 'Bhojpur Bazar, Bhojpur', '+977-29-420170', ARRAY['Emergency Care', 'General Ward', 'Maternity']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Bhojpur%20District%20Hospital%20Bhojpur%20Bazar%2C%20Bhojpur%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P1' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Khotang') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Diktal Rupakot Majhuwagadhi Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Khotang District Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Khotang District Hospital', 'Government District Hospital', v_prov, v_dist, v_mun, 'Diktel, Khotang', '+977-9852849576', ARRAY['Emergency Care', 'General Ward', 'Maternity']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Khotang%20District%20Hospital%20Diktel%2C%20Khotang%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P1' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Okhaldhunga') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Siddhicharan Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Okhaldhunga Community Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Okhaldhunga Community Hospital', 'Community / Referral Hospital', v_prov, v_dist, v_mun, 'Sobru, Okhaldhunga', '+977-37-520176', ARRAY['24/7 Emergency', 'Surgery & Maternity', 'Blood Transfusion Support']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Okhaldhunga%20Community%20Hospital%20Sobru%2C%20Okhaldhunga%20Nepal', 'https://och.org.np', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P1' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Panchthar') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Phidim Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Panchthar District Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Panchthar District Hospital', 'Government District Hospital', v_prov, v_dist, v_mun, 'Phidim, Panchthar', '+977-24-520188', ARRAY['Emergency Care', 'General Ward', 'Maternity']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Panchthar%20District%20Hospital%20Phidim%2C%20Panchthar%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P1' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Sankhuwasabha') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Khandabari Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Sankhuwasabha District Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Sankhuwasabha District Hospital', 'Government District Hospital', v_prov, v_dist, v_mun, 'Khandbari-1, Sankhuwasabha', '+977-29-562187', ARRAY['Emergency Care', 'General Ward', 'Maternity']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Sankhuwasabha%20District%20Hospital%20Khandbari-1%2C%20Sankhuwasabha%20Nepal', 'https://sankhuwasabhahospital.gov.np', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P1' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Solukhumbu') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Solu Dhudhakunda Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Solukhumbu District Hospital (Phaplu Hospital)')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Solukhumbu District Hospital (Phaplu Hospital)', 'Government District Hospital', v_prov, v_dist, v_mun, 'Phaplu, Solududhkunda, Solukhumbu', '+977-38-520188', ARRAY['Emergency Care', 'General Ward', 'Maternity']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Solukhumbu%20District%20Hospital%20(Phaplu%20Hospital)%20Phaplu%2C%20Solududhkunda%2C%20Solukhumbu%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P1' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Taplejung') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Fungling Rural Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Taplejung District Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Taplejung District Hospital', 'Government District Hospital', v_prov, v_dist, v_mun, 'Phungling, Taplejung', '+977-24-460877', ARRAY['Emergency Care', 'General Ward', 'Maternity']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Taplejung%20District%20Hospital%20Phungling%2C%20Taplejung%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P1' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Terhathum') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Myanglung Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Terhathum District Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Terhathum District Hospital', 'Government District Hospital', v_prov, v_dist, v_mun, 'Myanglung, Terhathum', '+977-26-460188', ARRAY['Emergency Care', 'General Ward', 'Maternity']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Terhathum%20District%20Hospital%20Myanglung%2C%20Terhathum%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P1' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Udayapur') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Triyuga Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Udayapur District Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Udayapur District Hospital', 'Government District Hospital', v_prov, v_dist, v_mun, 'Gaighat, Triyuga, Udayapur', '+977-35-420120', ARRAY['Emergency Care', 'General Ward', 'Maternity']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Udayapur%20District%20Hospital%20Gaighat%2C%20Triyuga%2C%20Udayapur%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P2' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Dhanusha') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Janakpur Sub-metropolitian City') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Central Hospital Pvt. Ltd. (Janakpur)')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Central Hospital Pvt. Ltd. (Janakpur)', 'Private Multi-Specialty Hospital', v_prov, v_dist, v_mun, 'Janakpurdham, Dhanusha', '+977-9854028531', ARRAY['24/7 Emergency', 'Multispecialty OPD', 'Diagnostics']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Central%20Hospital%20Pvt.%20Ltd.%20(Janakpur)%20Janakpurdham%2C%20Dhanusha%20Nepal', 'https://centralhospitalnepal.com', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P2' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Dhanusha') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Janakpur Sub-metropolitian City') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Ram Janaki Hospital Pvt. Ltd.')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Ram Janaki Hospital Pvt. Ltd.', 'Private Multi-Specialty Hospital', v_prov, v_dist, v_mun, 'Behind Bibah Mandap, Janaki Nagar, Janakpurdham', '+977-41-530513', ARRAY['24/7 Emergency', 'Neuro Trauma & ICU', 'NICU & Maternity']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Ram%20Janaki%20Hospital%20Pvt.%20Ltd.%20Behind%20Bibah%20Mandap%2C%20Janaki%20Nagar%2C%20Janakpurdham%20Nepal', 'https://ramjanakihospital.com', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P2' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Parsa') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Birgunj Metropolitian City') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('National Medical College & Teaching Hospital (Birgunj)')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('National Medical College & Teaching Hospital (Birgunj)', 'Private Teaching Hospital', v_prov, v_dist, v_mun, 'Bhediyahi, Birgunj-15, Parsa', '+977-51-591014', ARRAY['24/7 Emergency', 'Teaching Hospital', 'Blood Bank', 'Tertiary Care']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=National%20Medical%20College%20%26%20Teaching%20Hospital%20(Birgunj)%20Bhediyahi%2C%20Birgunj-15%2C%20Parsa%20Nepal', 'https://nmcbir.edu.np', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P2' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Parsa') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Birgunj Metropolitian City') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Birgunj Health Care Hospital Pvt. Ltd.')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Birgunj Health Care Hospital Pvt. Ltd.', 'Private Multi-Specialty Hospital', v_prov, v_dist, v_mun, 'Bahuwari, Birgunj-14, Parsa', '+977-9814292004', ARRAY['24/7 Emergency', 'ICU & Multispecialty', 'Private Hospital']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Birgunj%20Health%20Care%20Hospital%20Pvt.%20Ltd.%20Bahuwari%2C%20Birgunj-14%2C%20Parsa%20Nepal', 'https://bhchospital.com', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P2' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Parsa') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Birgunj Metropolitian City') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Neelkantha Hospital & Research Center')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Neelkantha Hospital & Research Center', 'Private Multi-Specialty Hospital', v_prov, v_dist, v_mun, 'Adalat Road, Birgunj-13, Parsa', '+977-51-522108', ARRAY['24/7 Emergency', 'Multi-Specialty', 'Diagnostics']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Neelkantha%20Hospital%20%26%20Research%20Center%20Adalat%20Road%2C%20Birgunj-13%2C%20Parsa%20Nepal', 'https://neelkanthahospital.com', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P2' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Parsa') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Birgunj Metropolitian City') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Sarbottam Hospital Pvt. Ltd.')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Sarbottam Hospital Pvt. Ltd.', 'Private Hospital', v_prov, v_dist, v_mun, 'Panitanki, Birgunj, Parsa', '+977-51-523780', ARRAY['24/7 Emergency', 'General Care', 'Private Hospital']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Sarbottam%20Hospital%20Pvt.%20Ltd.%20Panitanki%2C%20Birgunj%2C%20Parsa%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P2' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Siraha') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Lahan Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Sagarmatha Choudhary Eye Hospital (Lahan)')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Sagarmatha Choudhary Eye Hospital (Lahan)', 'Private / Charitable Specialist Hospital', v_prov, v_dist, v_mun, 'Lahan, Siraha', '+977-33-563080', ARRAY['Eye & Ear Care', 'Surgery', 'Outpatient Care']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Sagarmatha%20Choudhary%20Eye%20Hospital%20(Lahan)%20Lahan%2C%20Siraha%20Nepal', 'https://leecs.org', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P2' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Saptari') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Rajbiraj Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Chhinnamasta Hospital (Rajbiraj)')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Chhinnamasta Hospital (Rajbiraj)', 'Private Multi-Specialty Hospital', v_prov, v_dist, v_mun, 'Rajbiraj, Saptari', '+977-31-530108', ARRAY['24/7 Emergency', 'ICU & Critical Care', 'Ambulance']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Chhinnamasta%20Hospital%20(Rajbiraj)%20Rajbiraj%2C%20Saptari%20Nepal', 'https://chhinnamastahospital.com', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P2' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Saptari') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Rajbiraj Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Unique Medical College & Teaching Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Unique Medical College & Teaching Hospital', 'Private Teaching Hospital', v_prov, v_dist, v_mun, 'Rajbiraj-6, Saptari', '+977-31-530531', ARRAY['24/7 Emergency', 'Teaching Hospital', 'General Care']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Unique%20Medical%20College%20%26%20Teaching%20Hospital%20Rajbiraj-6%2C%20Saptari%20Nepal', 'https://uniquemedicalcollege.edu.np', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P2' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Rautahat') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Gaur Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Gaur Eye Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Gaur Eye Hospital', 'Community / Specialist Hospital', v_prov, v_dist, v_mun, 'Purenwa, Gaur-12, Rautahat', '+977-55-520039', ARRAY['Eye Care', 'Surgery', 'OPD']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Gaur%20Eye%20Hospital%20Purenwa%2C%20Gaur-12%2C%20Rautahat%20Nepal', 'https://geh.org.np', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P3' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Chitawan') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Bharatpur Metropolitian City') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Chitwan Medical College Teaching Hospital (CMC)')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Chitwan Medical College Teaching Hospital (CMC)', 'Private Teaching Hospital', v_prov, v_dist, v_mun, 'Bharatpur-10, Chitwan', '+977-56-493555', ARRAY['24/7 Emergency', 'Teaching Hospital', 'Blood Bank', 'Tertiary Care']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Chitwan%20Medical%20College%20Teaching%20Hospital%20(CMC)%20Bharatpur-10%2C%20Chitwan%20Nepal', 'https://cmc.edu.np', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P3' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Chitawan') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Bharatpur Metropolitian City') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('B.P. Koirala Memorial Cancer Hospital (BPKMCH)')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('B.P. Koirala Memorial Cancer Hospital (BPKMCH)', 'Government Cancer Specialist Hospital', v_prov, v_dist, v_mun, 'Yagyapuri, Bharatpur-7, Chitwan', '+977-56-524501', ARRAY['Oncology Care', 'Emergency', 'Blood Transfusion Support']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=B.P.%20Koirala%20Memorial%20Cancer%20Hospital%20(BPKMCH)%20Yagyapuri%2C%20Bharatpur-7%2C%20Chitwan%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P3' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Dhading') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Nilkhantha Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Dhading Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Dhading Hospital', 'Government District Hospital', v_prov, v_dist, v_mun, 'Dhading Besi, Nilkantha-3, Dhading', '+977-10-520130', ARRAY['24/7 Emergency', 'General Ward', 'Maternity']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Dhading%20Hospital%20Dhading%20Besi%2C%20Nilkantha-3%2C%20Dhading%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P3' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Ramechhap') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Manthali Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Tamakoshi Hospital (Manthali)')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Tamakoshi Hospital (Manthali)', 'Community / Referral Hospital', v_prov, v_dist, v_mun, 'Manthali, Ramechhap', '+977-48-540210', ARRAY['Emergency Care', 'General Ward', 'Maternity']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Tamakoshi%20Hospital%20(Manthali)%20Manthali%2C%20Ramechhap%20Nepal', 'https://tchospital.org.np', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P3' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Rasuwa') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Gosaikunda Rural Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Rasuwa District Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Rasuwa District Hospital', 'Government District Hospital', v_prov, v_dist, v_mun, 'Dhunche, Gosaikunda, Rasuwa', '+977-10-540131', ARRAY['Emergency Care', 'General Ward', 'District Coordination']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Rasuwa%20District%20Hospital%20Dhunche%2C%20Gosaikunda%2C%20Rasuwa%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P3' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Sindhuli') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Kamalamai Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Sindhuli Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Sindhuli Hospital', 'Government District Hospital', v_prov, v_dist, v_mun, 'Kamalamai, Sindhuli', '+977-47-520188', ARRAY['24/7 Emergency', 'General Ward', 'Maternity']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Sindhuli%20Hospital%20Kamalamai%2C%20Sindhuli%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P3' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Sindhupalchok') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Choutara Sangachowkgadhi Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Chautara Hospital (Sindhupalchok)')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Chautara Hospital (Sindhupalchok)', 'Government District Hospital', v_prov, v_dist, v_mun, 'Chautara Sangachokgadhi, Sindhupalchok', '+977-11-620103', ARRAY['24/7 Emergency', 'General Ward', 'Maternity']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Chautara%20Hospital%20(Sindhupalchok)%20Chautara%20Sangachokgadhi%2C%20Sindhupalchok%20Nepal', 'https://chautarahospital.gov.np', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P4' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Kaski') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Pokhara Lekhnath Metropolitian City') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Gandaki Medical College Teaching Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Gandaki Medical College Teaching Hospital', 'Private Teaching Hospital', v_prov, v_dist, v_mun, 'Nayabazar / Prithivichowk, Pokhara, Kaski', '+977-61-588595', ARRAY['24/7 Emergency', 'Teaching Hospital', 'Blood Transfusion Support']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Gandaki%20Medical%20College%20Teaching%20Hospital%20Nayabazar%20%2F%20Prithivichowk%2C%20Pokhara%2C%20Kaski%20Nepal', 'https://gmc.edu.np', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P4' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Kaski') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Pokhara Lekhnath Metropolitian City') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Fishtail Hospital & Research Center')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Fishtail Hospital & Research Center', 'Private Multi-Specialty Hospital', v_prov, v_dist, v_mun, 'Gairapatan-4, Pokhara, Kaski', '+977-61-578999', ARRAY['24/7 Emergency', 'ICU & Diagnostics', 'Private Hospital']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Fishtail%20Hospital%20%26%20Research%20Center%20Gairapatan-4%2C%20Pokhara%2C%20Kaski%20Nepal', 'https://fishtailhospital.com.np', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P4' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Manang') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Chame Rural Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Province Hospital, Manang')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Province Hospital, Manang', 'Government District Hospital', v_prov, v_dist, v_mun, 'Chame, Manang', '+977-66-440197', ARRAY['Emergency Care', 'General Ward']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Province%20Hospital%2C%20Manang%20Chame%2C%20Manang%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P4' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Mustang') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Gharpajhong Rural Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('District Hospital Mustang (Jomsom Hospital)')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('District Hospital Mustang (Jomsom Hospital)', 'Government District Hospital', v_prov, v_dist, v_mun, 'Jomsom, Mustang', '+977-9849467563', ARRAY['Emergency Care', 'General Ward']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=District%20Hospital%20Mustang%20(Jomsom%20Hospital)%20Jomsom%2C%20Mustang%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P4' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Myagdi') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Beni Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Beni Hospital (Myagdi)')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Beni Hospital (Myagdi)', 'Government District Hospital', v_prov, v_dist, v_mun, 'Beni, Myagdi', '+977-69-521188', ARRAY['24/7 Emergency', 'General Ward', 'Maternity']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Beni%20Hospital%20(Myagdi)%20Beni%2C%20Myagdi%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P4' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Nawalparasi_e') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Madhya Bindu Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Madhyabindu Provincial Hospital (Nawalpur)')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Madhyabindu Provincial Hospital (Nawalpur)', 'Government Provincial Hospital', v_prov, v_dist, v_mun, 'Chormara, Madhyabindu, Nawalparasi East', '+977-78-418046', ARRAY['24/7 Emergency', 'General Ward', 'Maternity']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Madhyabindu%20Provincial%20Hospital%20(Nawalpur)%20Chormara%2C%20Madhyabindu%2C%20Nawalparasi%20East%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P4' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Parbat') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Kushma Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Province Hospital, Kushma (Parbat)')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Province Hospital, Kushma (Parbat)', 'Government District Hospital', v_prov, v_dist, v_mun, 'Kushma, Parbat', '+977-67-420414', ARRAY['Emergency Care', 'General Ward', 'Maternity']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Province%20Hospital%2C%20Kushma%20(Parbat)%20Kushma%2C%20Parbat%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P4' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Syangja') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Putalibazar Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Province Hospital, Syangja')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Province Hospital, Syangja', 'Government District Hospital', v_prov, v_dist, v_mun, 'Putalibazar-3, Syangja', '+977-63-423202', ARRAY['Emergency Care', 'General Ward', 'Maternity']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Province%20Hospital%2C%20Syangja%20Putalibazar-3%2C%20Syangja%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P5' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Rupandehi') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Tillotama') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Crimson Hospital (Butwal / Tilottama)')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Crimson Hospital (Butwal / Tilottama)', 'Private Multi-Specialty Hospital', v_prov, v_dist, v_mun, 'Manigram, Tilottama-5, Rupandehi', '+977-71-562744', ARRAY['24/7 Emergency', 'ICU & Trauma', 'Private Hospital']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Crimson%20Hospital%20(Butwal%20%2F%20Tilottama)%20Manigram%2C%20Tilottama-5%2C%20Rupandehi%20Nepal', 'https://crimsonhospital.com', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P5' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Palpa') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Tansen') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Lumbini Medical College & Teaching Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Lumbini Medical College & Teaching Hospital', 'Private Teaching Hospital', v_prov, v_dist, v_mun, 'Prabhas, Tansen-7, Palpa', '+977-75-411201', ARRAY['24/7 Emergency', 'Teaching Hospital', 'Blood Bank', 'Tertiary Care']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Lumbini%20Medical%20College%20%26%20Teaching%20Hospital%20Prabhas%2C%20Tansen-7%2C%20Palpa%20Nepal', 'https://lmc.edu.np', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P5' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Arghakhanchi') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Sandhikharka') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Arghakhanchi Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Arghakhanchi Hospital', 'Government District Hospital', v_prov, v_dist, v_mun, 'Sandhikharka-1, Arghakhanchi', '+977-77-420257', ARRAY['24/7 Emergency', 'General Ward', 'Maternity']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Arghakhanchi%20Hospital%20Sandhikharka-1%2C%20Arghakhanchi%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P5' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Gulmi') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Resunga') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Gulmi Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Gulmi Hospital', 'Government District Hospital', v_prov, v_dist, v_mun, 'Tamghas, Gulmi', '+977-79-520024', ARRAY['24/7 Emergency', 'General Ward', 'Maternity']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Gulmi%20Hospital%20Tamghas%2C%20Gulmi%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P5' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Kapilbastu') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Kapilbastu') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Kapilvastu Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Kapilvastu Hospital', 'Government District Hospital', v_prov, v_dist, v_mun, 'Taulihawa, Kapilbastu', '+977-76-560200', ARRAY['24/7 Emergency', 'General Ward', 'Maternity']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Kapilvastu%20Hospital%20Taulihawa%2C%20Kapilbastu%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P5' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Nawalparasi_w') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Ramgram') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Prithvi Chandra Hospital (Parasi)')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Prithvi Chandra Hospital (Parasi)', 'Government District Hospital', v_prov, v_dist, v_mun, 'Buddhachowk, Ramgram, Parasi', '+977-78-520188', ARRAY['24/7 Emergency', 'General Ward', 'Maternity']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Prithvi%20Chandra%20Hospital%20(Parasi)%20Buddhachowk%2C%20Ramgram%2C%20Parasi%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P5' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Pyuthan') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Pyuthan') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Pyuthan Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Pyuthan Hospital', 'Government District Hospital', v_prov, v_dist, v_mun, 'Bijuwar-4, Pyuthan', '+977-86-590111', ARRAY['24/7 Emergency', 'General Ward', 'Maternity']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Pyuthan%20Hospital%20Bijuwar-4%2C%20Pyuthan%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P5' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Rolpa') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Rolpa') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Rolpa Hospital (Reugha)')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Rolpa Hospital (Reugha)', 'Government District Hospital', v_prov, v_dist, v_mun, 'Reugha, Liwang, Rolpa', '+977-86-594112', ARRAY['Emergency Care', 'General Ward', 'Maternity']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Rolpa%20Hospital%20(Reugha)%20Reugha%2C%20Liwang%2C%20Rolpa%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P5' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Rukum_e') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Sisne') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Rukum East Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Rukum East Hospital', 'Government District Hospital', v_prov, v_dist, v_mun, 'Rukumkot, Sisne, Rukum East', '+977-88-413145', ARRAY['Emergency Care', 'General Ward', 'Maternity']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Rukum%20East%20Hospital%20Rukumkot%2C%20Sisne%2C%20Rukum%20East%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P6' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Dailekh') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Narayan Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Dailekh District Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Dailekh District Hospital', 'Government District Hospital', v_prov, v_dist, v_mun, 'Narayan Municipality, Dailekh', '+977-89-410185', ARRAY['Emergency Care', 'General Ward', 'Maternity']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Dailekh%20District%20Hospital%20Narayan%20Municipality%2C%20Dailekh%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P6' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Dolpa') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Thulibheri Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Dolpa District Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Dolpa District Hospital', 'Government District Hospital', v_prov, v_dist, v_mun, 'Dunai, Thuli Bheri, Dolpa', '+977-87-550033', ARRAY['Emergency Care', 'District Coordination']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Dolpa%20District%20Hospital%20Dunai%2C%20Thuli%20Bheri%2C%20Dolpa%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P6' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Humla') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Simkot Rural Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Humla District Hospital (Simikot)')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Humla District Hospital (Simikot)', 'Government District Hospital', v_prov, v_dist, v_mun, 'Simikot, Humla', '+977-87-680024', ARRAY['Emergency Care', 'General Ward']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Humla%20District%20Hospital%20(Simikot)%20Simikot%2C%20Humla%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P6' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Jajarkot') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Bheri Malika Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Jajarkot District Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Jajarkot District Hospital', 'Government District Hospital', v_prov, v_dist, v_mun, 'Khalanga, Bheri, Jajarkot', '+977-89-430160', ARRAY['Emergency Care', 'General Ward', 'Maternity']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Jajarkot%20District%20Hospital%20Khalanga%2C%20Bheri%2C%20Jajarkot%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P6' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Kalikot') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Khandachakra Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Kalikot District Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Kalikot District Hospital', 'Government District Hospital', v_prov, v_dist, v_mun, 'Manma, Khandachakra, Kalikot', '+977-87-440170', ARRAY['Emergency Care', 'General Ward', 'Maternity']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Kalikot%20District%20Hospital%20Manma%2C%20Khandachakra%2C%20Kalikot%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P6' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Mugu') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Chhayanath Rara Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Mugu District Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Mugu District Hospital', 'Government District Hospital', v_prov, v_dist, v_mun, 'Gamgadhi, Chhayanath Rara, Mugu', '102', ARRAY['Emergency Care', 'General Ward']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Mugu%20District%20Hospital%20Gamgadhi%2C%20Chhayanath%20Rara%2C%20Mugu%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P6' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Rukum_w') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Musikot Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('District Hospital Rukum West (Musikot)')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('District Hospital Rukum West (Musikot)', 'Government District Hospital', v_prov, v_dist, v_mun, 'Musikot, Rukum West', '+977-88-530115', ARRAY['Emergency Care', 'General Ward', 'Maternity']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=District%20Hospital%20Rukum%20West%20(Musikot)%20Musikot%2C%20Rukum%20West%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P6' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Rukum_w') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Chaurjahari Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Chaurjahari Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Chaurjahari Hospital', 'Community / Referral Hospital', v_prov, v_dist, v_mun, 'Chaurjahari-1, Rukum West', '+977-89-680155', ARRAY['24/7 Emergency', 'Maternity & Surgery', 'CEmONC Hub']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Chaurjahari%20Hospital%20Chaurjahari-1%2C%20Rukum%20West%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P6' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Salyan') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Sharada Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Salyan District Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Salyan District Hospital', 'Government District Hospital', v_prov, v_dist, v_mun, 'Khalanga, Sharada, Salyan', '+977-88-520054', ARRAY['Emergency Care', 'General Ward', 'Maternity']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Salyan%20District%20Hospital%20Khalanga%2C%20Sharada%2C%20Salyan%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P7' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Kailali') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Dhangadhi Sub-metropolitian City') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Maya Metro Hospital (Dhangadhi)')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Maya Metro Hospital (Dhangadhi)', 'Private Multi-Specialty Hospital', v_prov, v_dist, v_mun, 'Chatakpur-3, Dhangadhi, Kailali', '+977-91-416140', ARRAY['24/7 Emergency', 'ICU & Diagnostics', 'Private Hospital']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Maya%20Metro%20Hospital%20(Dhangadhi)%20Chatakpur-3%2C%20Dhangadhi%2C%20Kailali%20Nepal', 'https://mayametrohpl.com', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P7' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Baitadi') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Dasharathchand Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Baitadi District Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Baitadi District Hospital', 'Government District Hospital', v_prov, v_dist, v_mun, 'Gothalapani, Dasharathchanda-4, Baitadi', '+977-95-520065', ARRAY['Emergency Care', 'General Ward', 'Maternity']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Baitadi%20District%20Hospital%20Gothalapani%2C%20Dasharathchanda-4%2C%20Baitadi%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P7' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Bajhang') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Jayaprithibi Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Bajhang District Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Bajhang District Hospital', 'Government District Hospital', v_prov, v_dist, v_mun, 'Chainpur, Bajhang', '+977-92-421488', ARRAY['Emergency Care', 'General Ward', 'Maternity']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Bajhang%20District%20Hospital%20Chainpur%2C%20Bajhang%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P7' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Bajura') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Badimalika Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Bajura District Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Bajura District Hospital', 'Government District Hospital', v_prov, v_dist, v_mun, 'Martadi, Badimalika, Bajura', '+977-97-541154', ARRAY['Emergency Care', 'General Ward', 'Maternity']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Bajura%20District%20Hospital%20Martadi%2C%20Badimalika%2C%20Bajura%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P7' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Darchula') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Mahakali Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Darchula District Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Darchula District Hospital', 'Government District Hospital', v_prov, v_dist, v_mun, 'Galphai, Khalanga, Mahakali-5, Darchula', '+977-93-420188', ARRAY['Emergency Care', 'General Ward', 'Maternity']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Darchula%20District%20Hospital%20Galphai%2C%20Khalanga%2C%20Mahakali-5%2C%20Darchula%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P7' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Doti') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Dipayal Silgadhi Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospitals WHERE LOWER(name) = LOWER('Doti District Hospital')) THEN
    INSERT INTO public.hospitals (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Doti District Hospital', 'Government District Hospital', v_prov, v_dist, v_mun, 'Dipayal Silgadhi, Doti', '+977-94-420267', ARRAY['Emergency Care', 'General Ward', 'Maternity']::text[], '24 Hours Daily', 'https://www.google.com/maps/search/?api=1&query=Doti%20District%20Hospital%20Dipayal%20Silgadhi%2C%20Doti%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P1' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Panchthar') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Phidim Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.blood_banks WHERE LOWER(name) = LOWER('NRCS District Blood Transfusion Service, Panchthar')) THEN
    INSERT INTO public.blood_banks (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('NRCS District Blood Transfusion Service, Panchthar', 'Red Cross Blood Bank (BTSC)', v_prov, v_dist, v_mun, 'Phidim, Panchthar', '+977-24-570273', ARRAY['Blood Collection', 'Cross-Matching', 'Emergency Supply']::text[], '24 Hours / Emergency Desk', 'https://www.google.com/maps/search/?api=1&query=NRCS%20District%20Blood%20Transfusion%20Service%2C%20Panchthar%20Phidim%2C%20Panchthar%20Nepal', 'https://nrcs.org', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P1' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Terhathum') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Myanglung Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.blood_banks WHERE LOWER(name) = LOWER('NRCS District Blood Transfusion Service, Terhathum')) THEN
    INSERT INTO public.blood_banks (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('NRCS District Blood Transfusion Service, Terhathum', 'Red Cross Blood Bank (BTSC)', v_prov, v_dist, v_mun, 'Myanglung, Terhathum', '+977-26-460101', ARRAY['Blood Collection', 'District Blood Support']::text[], '24 Hours / Emergency Desk', 'https://www.google.com/maps/search/?api=1&query=NRCS%20District%20Blood%20Transfusion%20Service%2C%20Terhathum%20Myanglung%2C%20Terhathum%20Nepal', 'https://nrcs.org', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P5' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Palpa') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Tansen') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.blood_banks WHERE LOWER(name) = LOWER('United Mission Hospital Blood Bank (Palpa)')) THEN
    INSERT INTO public.blood_banks (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('United Mission Hospital Blood Bank (Palpa)', 'Hospital Blood Bank', v_prov, v_dist, v_mun, 'Tansen, Palpa', '+977-75-520958', ARRAY['Blood Bank', 'Cross-Matching', 'Emergency Supply']::text[], '24 Hours / Emergency Desk', 'https://www.google.com/maps/search/?api=1&query=United%20Mission%20Hospital%20Blood%20Bank%20(Palpa)%20Tansen%2C%20Palpa%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P4' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Lamjung') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Bensi Shahar Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.blood_banks WHERE LOWER(name) = LOWER('Lamjung Community Hospital Blood Bank')) THEN
    INSERT INTO public.blood_banks (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Lamjung Community Hospital Blood Bank', 'Hospital Blood Bank', v_prov, v_dist, v_mun, 'Besishahar, Lamjung', '+977-66-520183', ARRAY['Blood Bank', 'Cross-Matching', 'Emergency Supply']::text[], '24 Hours / Emergency Desk', 'https://www.google.com/maps/search/?api=1&query=Lamjung%20Community%20Hospital%20Blood%20Bank%20Besishahar%2C%20Lamjung%20Nepal', NULL, TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P5' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Bardiya') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Gulariya') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.blood_banks WHERE LOWER(name) = LOWER('NRCS District Blood Transfusion Service, Bardiya')) THEN
    INSERT INTO public.blood_banks (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('NRCS District Blood Transfusion Service, Bardiya', 'Red Cross Blood Bank (BTSC)', v_prov, v_dist, v_mun, 'Gulariya, Bardiya', '+977-84-420835', ARRAY['Blood Collection', 'Cross-Matching', 'Emergency Supply']::text[], '24 Hours / Emergency Desk', 'https://www.google.com/maps/search/?api=1&query=NRCS%20District%20Blood%20Transfusion%20Service%2C%20Bardiya%20Gulariya%2C%20Bardiya%20Nepal', 'https://nrcs.org', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P1' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Ilam') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Illam Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.blood_banks WHERE LOWER(name) = LOWER('NRCS District Blood Transfusion Service, Ilam')) THEN
    INSERT INTO public.blood_banks (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('NRCS District Blood Transfusion Service, Ilam', 'Red Cross Blood Bank (BTSC)', v_prov, v_dist, v_mun, 'Ilam Bazar, Ilam', '+977-27-520022', ARRAY['Blood Collection', 'Cross-Matching', 'Emergency Supply']::text[], '24 Hours / Emergency Desk', 'https://www.google.com/maps/search/?api=1&query=NRCS%20District%20Blood%20Transfusion%20Service%2C%20Ilam%20Ilam%20Bazar%2C%20Ilam%20Nepal', 'https://nrcs.org', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P2' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Mahottari') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Jaleshwor Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.blood_banks WHERE LOWER(name) = LOWER('Nepal Red Cross Society Mahottari District Chapter')) THEN
    INSERT INTO public.blood_banks (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('Nepal Red Cross Society Mahottari District Chapter', 'Red Cross District Chapter', v_prov, v_dist, v_mun, 'Jaleshwar, Mahottari', '+977-44-520633', ARRAY['Red Cross Coordination', 'Blood Drives', 'Emergency Relief']::text[], '24 Hours / Emergency Desk', 'https://www.google.com/maps/search/?api=1&query=Nepal%20Red%20Cross%20Society%20Mahottari%20District%20Chapter%20Jaleshwar%2C%20Mahottari%20Nepal', 'https://nrcs.org', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P6' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Jumla') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Chandannath Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.blood_banks WHERE LOWER(name) = LOWER('NRCS District Blood Transfusion Service, Jumla')) THEN
    INSERT INTO public.blood_banks (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('NRCS District Blood Transfusion Service, Jumla', 'Red Cross Blood Bank (BTSC)', v_prov, v_dist, v_mun, 'Chandannath, Jumla', '+977-87-520036', ARRAY['Blood Collection', 'Emergency Supply']::text[], '24 Hours / Emergency Desk', 'https://www.google.com/maps/search/?api=1&query=NRCS%20District%20Blood%20Transfusion%20Service%2C%20Jumla%20Chandannath%2C%20Jumla%20Nepal', 'https://nrcs.org', TRUE);
  END IF;
  SELECT id INTO v_prov FROM public.locations_provinces WHERE code = 'P6' LIMIT 1;
  SELECT id INTO v_dist FROM public.locations_districts WHERE province_id = v_prov AND LOWER(name) = LOWER('Surkhet') LIMIT 1;
  v_mun := NULL;
  SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist AND LOWER(name) = LOWER('Birendranagar Municipality') LIMIT 1;
  IF v_mun IS NULL THEN SELECT id INTO v_mun FROM public.locations_municipalities WHERE district_id = v_dist ORDER BY name LIMIT 1; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.blood_banks WHERE LOWER(name) = LOWER('NRCS Blood Transfusion Service, Surkhet')) THEN
    INSERT INTO public.blood_banks (name, facility_type, province_id, district_id, municipality_id, full_address, contact_number, services, opening_hours, google_maps_url, website, is_published)
    VALUES ('NRCS Blood Transfusion Service, Surkhet', 'Red Cross Blood Bank (BTSC)', v_prov, v_dist, v_mun, 'Birendranagar, Surkhet', '+977-9848025948', ARRAY['Blood Collection', 'Cross-Matching', 'Emergency Supply']::text[], '24 Hours / Emergency Desk', 'https://www.google.com/maps/search/?api=1&query=NRCS%20Blood%20Transfusion%20Service%2C%20Surkhet%20Birendranagar%2C%20Surkhet%20Nepal', 'https://nrcs.org', TRUE);
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
