-- ============================================================================
-- Laxmi Blood Connect (LBC) — Verified Nepal Hospitals, Blood Banks & NRCS Seed
-- Migration: 011_seed_verified_hospitals_bloodbanks_redcross.sql
--
-- Prerequisites: Run 010_seed_all_nepal_locations.sql first so province/district/
-- municipality foreign keys link cleanly across all 7 provinces (P1–P7).
--
-- Contains:
--   • 43 verified major hospitals across Nepal
--   • 39 verified blood banks & Nepal Red Cross Society (NRCS) centers
--   • Total: 82 unique records
--
-- Idempotent & safe to re-run (uses WHERE NOT EXISTS by normalized name).
-- Only verified published GPS coordinates are included; all records include
-- exact Google Maps search links (google_maps_url).
-- ============================================================================

ALTER TABLE public.hospitals
  ADD COLUMN IF NOT EXISTS google_maps_url TEXT;

ALTER TABLE public.blood_banks
  ADD COLUMN IF NOT EXISTS google_maps_url TEXT;

-- 1. Verified Major Hospitals Across All 7 Provinces (43)
INSERT INTO public.hospitals (
  name,
  facility_type,
  province_id,
  district_id,
  municipality_id,
  full_address,
  contact_number,
  services,
  opening_hours,
  latitude,
  longitude,
  google_maps_url,
  website,
  is_published
)
SELECT
  v.name,
  v.facility_type,
  p.id AS province_id,
  d.id AS district_id,
  m.id AS municipality_id,
  v.full_address,
  v.contact_number,
  v.services,
  v.opening_hours,
  v.latitude::double precision,
  v.longitude::double precision,
  v.google_maps_url,
  v.website,
  TRUE
FROM (VALUES
  ('B.P. Koirala Institute of Health Sciences (BPKIHS)', 'Autonomous University & Teaching Hospital', 'P1', 'Sunsari', 'Dharan Sub-metropolitian City', 'Buddha Road, Ghopa Camp, Dharan, Sunsari', '+977-25-525555', ARRAY['24/7 Emergency', 'Tertiary Care', 'Teaching Hospital', 'Blood Transfusion Support']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=B.P.%20Koirala%20Institute%20of%20Health%20Sciences%20Ghopa%20Camp%20Dharan%20Nepal', 'https://bpkihs.edu'),
  ('Koshi Hospital', 'Federal / Provincial Referral Hospital', 'P1', 'Morang', 'Biratnagar Metropolitian City', 'Biratnagar, Morang, Koshi Province', '+977-21-522062', ARRAY['24/7 Emergency', 'General Medicine', 'Surgery', 'Referral Care']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Koshi%20Hospital%20Biratnagar%20Nepal', NULL),
  ('Nobel Medical College Teaching Hospital', 'Teaching Hospital', 'P1', 'Morang', 'Biratnagar Metropolitian City', 'Kanchanbari, Biratnagar-5, Morang', '+977-21-460736', ARRAY['24/7 Emergency', 'Multi-Specialty', 'ICU', 'Teaching Hospital']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Nobel%20Medical%20College%20Teaching%20Hospital%20Kanchanbari%20Biratnagar%20Nepal', NULL),
  ('Mechi Provincial Hospital', 'Provincial Hospital', 'P1', 'Jhapa', 'Bhadrapur Municipality', 'Bhadrapur-8, Jhapa, Koshi Province', '+977-23-523024', ARRAY['24/7 Emergency', 'General Ward', 'Maternal Care']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Mechi%20Provincial%20Hospital%20Bhadrapur%20Jhapa%20Nepal', NULL),
  ('B&C Medical College Teaching Hospital', 'Teaching Hospital', 'P1', 'Jhapa', 'Birtamod Municipality', 'Birtamod-05, Jhapa, Koshi Province', '+977-23-535566', ARRAY['24/7 Emergency', 'Cardiology', 'ICU', 'Teaching Hospital']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=B%26C%20Medical%20College%20Teaching%20Hospital%20Birtamod%20Jhapa%20Nepal', NULL),
  ('Provincial Hospital Malangwa', 'Provincial Hospital', 'P2', 'Sarlahi', 'Malangwa Municipality', 'Malangwa, Sarlahi, Madhesh Province', '+977-46-520195', ARRAY['Emergency', 'OPD', 'Maternal Care', 'District Red Cross Coordination (NRCS Sarlahi)']::text[], '24 Hours Daily (Emergency)', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Provincial%20Hospital%20Malangwa%20Sarlahi%20Nepal', NULL),
  ('Janakpur Provincial Hospital (MIHS)', 'Provincial Teaching Hospital', 'P2', 'Dhanusha', 'Janakpur Sub-metropolitian City', 'Janakpurdham, Dhanusha, Madhesh Province', '+977-41-590867', ARRAY['24/7 Emergency', 'Referral Care', 'Surgery', 'Teaching Hospital']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Janakpur%20Provincial%20Hospital%20Janakpurdham%20Dhanusha%20Nepal', 'https://hospital.mihs.edu.np'),
  ('Narayani Hospital', 'Federal Referral Hospital', 'P2', 'Parsa', 'Birgunj Metropolitian City', 'Birgunj, Parsa, Madhesh Province', '+977-51-522170', ARRAY['24/7 Emergency', 'Referral Care', 'Dialysis', 'Maternity']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Narayani%20Hospital%20Birgunj%20Parsa%20Nepal', NULL),
  ('Gajendra Narayan Singh Hospital', 'Federal / Provincial Hospital', 'P2', 'Saptari', 'Rajbiraj Municipality', 'Rajbiraj, Saptari, Madhesh Province', '+977-31-520133', ARRAY['24/7 Emergency', 'General Medicine', 'Maternity']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Gajendra%20Narayan%20Singh%20Hospital%20Rajbiraj%20Saptari%20Nepal', NULL),
  ('Provincial Hospital Gaur', 'Provincial Hospital', 'P2', 'Rautahat', 'Gaur Municipality', 'Gaur Municipality, Rautahat, Madhesh Province', '+977-55-520142', ARRAY['24/7 Emergency', 'General Medicine', 'Maternity']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Provincial%20Hospital%20Gaur%20Rautahat%20Nepal', NULL),
  ('Provincial Hospital Kalaiya', 'Provincial Hospital', 'P2', 'Bara', 'Kalaiya Sub-metropolitian City', 'Kalaiya, Bara, Madhesh Province', '+977-51-520119', ARRAY['24/7 Emergency', 'General Medicine', 'OPD']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Provincial%20Hospital%20Kalaiya%20Bara%20Nepal', 'https://kalaiyahospital.gov.np'),
  ('Provincial Hospital Jaleshwor', 'District / Provincial Hospital', 'P2', 'Mahottari', 'Jaleshwor Municipality', 'Jaleshwar-02, Mahottari, Madhesh Province', '+977-44-520070', ARRAY['24/7 Emergency', 'General Medicine', 'Maternity']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Jaleshwor%20Hospital%20Mahottari%20Nepal', NULL),
  ('Tribhuvan University Teaching Hospital (TUTH)', 'Central Teaching Hospital', 'P3', 'Kathmandu', 'Kathmandu Metropolitian City', 'Maharajgunj Road, Kathmandu', '+977-1-4412404', ARRAY['24/7 Emergency', 'Blood Bank', 'Component Separation', 'ICU', 'Trauma Surgery']::text[], '24 Hours Daily', 27.7362, 85.3304, 'https://www.google.com/maps/search/?api=1&query=Tribhuvan%20University%20Teaching%20Hospital%20Maharajgunj%20Kathmandu%20Nepal', 'https://tuth.org.np'),
  ('Bir Hospital (NAMS)', 'Central Government Teaching Hospital', 'P3', 'Kathmandu', 'Kathmandu Metropolitian City', 'Mahaboudha, Ratnapark, Kathmandu', '+977-1-5321119', ARRAY['24/7 Emergency', 'Referral Care', 'Surgery', 'ICU']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Bir%20Hospital%20Mahaboudha%20Ratnapark%20Kathmandu%20Nepal', 'https://birhospital.gov.np'),
  ('National Trauma Center', 'Specialized Government Trauma Hospital', 'P3', 'Kathmandu', 'Kathmandu Metropolitian City', 'Mahankal, Kathmandu', '+977-1-5339161', ARRAY['24/7 Trauma Emergency', 'Orthopedics', 'Neurosurgery', 'ICU']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=National%20Trauma%20Center%20Mahankal%20Kathmandu%20Nepal', 'https://nationaltraumacenter.gov.np'),
  ('Shahid Gangalal National Heart Center', 'National Cardiac Center', 'P3', 'Kathmandu', 'Kathmandu Metropolitian City', 'Bansbari, Kathmandu', '+977-1-4371322', ARRAY['Cardiology', 'Cardiac Surgery', 'CCU', '24/7 Cardiac Emergency']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Shahid%20Gangalal%20National%20Heart%20Center%20Bansbari%20Kathmandu%20Nepal', NULL),
  ('Kanti Children''s Hospital', 'Government Pediatric Hospital', 'P3', 'Kathmandu', 'Kathmandu Metropolitian City', 'Maharajgunj, Kathmandu', '+977-1-4511550', ARRAY['Pediatric Emergency', 'NICU', 'PICU', 'Child Care']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Kanti%20Childrens%20Hospital%20Maharajgunj%20Kathmandu%20Nepal', 'https://kantichildrenhospital.gov.np'),
  ('Civil Service Hospital', 'Government Multi-Specialty Hospital', 'P3', 'Kathmandu', 'Kathmandu Metropolitian City', 'Minbhawan Marg, Kathmandu', '+977-1-4107000', ARRAY['24/7 Emergency', 'Hematology', 'Oncology', 'Multi-Specialty']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Civil%20Service%20Hospital%20Minbhawan%20Kathmandu%20Nepal', NULL),
  ('Paropakar Maternity and Women''s Hospital (Prasuti Griha)', 'Government Maternity Hospital', 'P3', 'Kathmandu', 'Kathmandu Metropolitian City', 'Thapathali, Kathmandu', '+977-1-5361363', ARRAY['Maternity & Labor', 'Obstetrics & Gynecology', 'Neonatal Care', '24/7 Emergency']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Paropakar%20Maternity%20and%20Womens%20Hospital%20Thapathali%20Kathmandu%20Nepal', NULL),
  ('Grande International Hospital', 'Tertiary Care Hospital', 'P3', 'Kathmandu', 'Tokha Municipality', 'Dhapasi, Tokha, Kathmandu', '+977-1-4381047', ARRAY['24/7 Emergency', 'Multi-Specialty', 'ICU', 'Transfusion Service']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Grande%20International%20Hospital%20Dhapasi%20Tokha%20Kathmandu%20Nepal', 'https://grandehospital.com'),
  ('Norvic International Hospital', 'Multi-Specialty Hospital', 'P3', 'Kathmandu', 'Kathmandu Metropolitian City', 'Thapathali, Kathmandu', '+977-1-4252922', ARRAY['24/7 Emergency', 'Cardiology', 'ICU', 'Multi-Specialty']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Norvic%20International%20Hospital%20Thapathali%20Kathmandu%20Nepal', NULL),
  ('Patan Hospital (PAHS)', 'Autonomous Academy Teaching Hospital', 'P3', 'Lalitpur', 'Lalitpur Metropolitian City', 'Lagankhel, Lalitpur', '+977-1-5422278', ARRAY['24/7 Emergency', 'Blood Cross-Matching', 'Maternal Care', 'Teaching Hospital']::text[], '24 Hours Daily', 27.6683, 85.3206, 'https://www.google.com/maps/search/?api=1&query=Patan%20Hospital%20Lagankhel%20Lalitpur%20Nepal', 'https://pahs.edu.np'),
  ('Nepal Mediciti Hospital', 'Quaternary Super-Specialty Hospital', 'P3', 'Lalitpur', 'Lalitpur Metropolitian City', 'Nakhhu, Bhaisepati, Lalitpur', '+977-1-4217766', ARRAY['24/7 Emergency', 'Heli Ambulance', 'Blood Bank', 'Super-Specialty']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Nepal%20Mediciti%20Hospital%20Bhaisepati%20Lalitpur%20Nepal', 'https://nepalmediciti.com'),
  ('Bhaktapur Hospital', 'Provincial Hospital', 'P3', 'Bhaktapur', 'Bhaktapur Municipality', 'Dudhpati, Bhaktapur', '+977-1-6610798', ARRAY['24/7 Emergency', 'General Medicine', 'Maternity']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Bhaktapur%20Hospital%20Dudhpati%20Bhaktapur%20Nepal', NULL),
  ('Dhulikhel Hospital (Kathmandu University Hospital)', 'University Teaching Hospital', 'P3', 'Kabhrepalanchok', 'Dhulikhel Municipality', 'Dhulikhel, Kavrepalanchok', '+977-11-490497', ARRAY['24/7 Emergency', 'Hospital Blood Bank', 'Surgery', 'Teaching Hospital']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Dhulikhel%20Hospital%20Kavrepalanchok%20Nepal', 'https://dhulikhelhospital.org'),
  ('Bharatpur Hospital', 'Federal Referral Hospital', 'P3', 'Chitawan', 'Bharatpur Metropolitian City', 'Hospital Road, Chaubiskothi, Bharatpur-10, Chitwan', '+977-56-597003', ARRAY['24/7 Emergency', 'Referral Care', 'ICU', 'Maternity']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Bharatpur%20Hospital%20Chaubiskothi%20Chitwan%20Nepal', 'https://bharatpurhospital.gov.np'),
  ('College of Medical Sciences (CMS) Teaching Hospital', 'Teaching Hospital', 'P3', 'Chitawan', 'Bharatpur Metropolitian City', 'Bharatpur, Chitwan, Bagmati Province', '+977-56-493012', ARRAY['24/7 Emergency', 'Multi-Specialty', 'Teaching Hospital']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=College%20of%20Medical%20Sciences%20Teaching%20Hospital%20Bharatpur%20Chitwan%20Nepal', 'https://cmsnepal.edu.np'),
  ('Hetauda Hospital', 'Provincial Hospital', 'P3', 'Makawanpur', 'Hetauda Sub-metropolitian City', 'Hospital Road, Ward 1, Hetauda, Makawanpur', '+977-57-520409', ARRAY['24/7 Emergency', 'General Medicine', 'Maternity']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Hetauda%20Hospital%20Makawanpur%20Nepal', NULL),
  ('Pokhara Academy of Health Sciences — Western Regional Hospital', 'Autonomous Academy & Regional Hospital', 'P4', 'Kaski', 'Pokhara Lekhnath Metropolitian City', 'Ramghat, Pokhara-11, Kaski', '+977-61-570066', ARRAY['24/7 Emergency', 'Surgical Blood Support', 'Dialysis', 'Teaching Hospital']::text[], '24 Hours Daily', 28.2141, 83.9977, 'https://www.google.com/maps/search/?api=1&query=Western%20Regional%20Hospital%20Pokhara%20Academy%20of%20Health%20Sciences%20Ramghat%20Nepal', NULL),
  ('Manipal Teaching Hospital Pokhara', 'Teaching Hospital', 'P4', 'Kaski', 'Pokhara Lekhnath Metropolitian City', 'Phulbari, Pokhara-11, Kaski', '+977-61-552666', ARRAY['24/7 Emergency', 'ICU', 'Multi-Specialty', 'Teaching Hospital']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Manipal%20Teaching%20Hospital%20Phulbari%20Pokhara%20Nepal', NULL),
  ('Dhaulagiri Provincial Hospital', 'Provincial Hospital', 'P4', 'Baglung', 'Baglung Municipality', 'Baglung, Gandaki Province', '+977-68-520288', ARRAY['24/7 Emergency', 'General Medicine', 'Maternity']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Dhaulagiri%20Provincial%20Hospital%20Baglung%20Nepal', NULL),
  ('Lumbini Provincial Hospital', 'Provincial Referral Hospital', 'P5', 'Rupandehi', 'Butwal', 'Hospital Road, Butwal, Rupandehi', '+977-71-532248', ARRAY['24/7 Emergency', 'Referral Care', 'ICU', 'Surgery']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Lumbini%20Provincial%20Hospital%20Butwal%20Rupandehi%20Nepal', 'https://www.lphospital.gov.np'),
  ('Universal College of Medical Sciences (UCMS) Teaching Hospital', 'Teaching Hospital', 'P5', 'Rupandehi', 'Siddharthanagar', 'Ranigaon, Bhairahawa, Siddharthanagar, Rupandehi', '+977-71-506138', ARRAY['24/7 Emergency', 'Blood Bank', 'Teaching Hospital', 'ICU']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Universal%20College%20of%20Medical%20Sciences%20Ranigaon%20Bhairahawa%20Nepal', 'https://ucms.edu.np'),
  ('Bheri Hospital', 'Federal Referral Hospital', 'P5', 'Banke', 'Nepalgunj', 'Sadarline Road, Nepalgunj, Banke', '+977-81-534120', ARRAY['24/7 Emergency', 'Referral Care', 'ICU', 'Surgery']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Bheri%20Hospital%20Sadarline%20Nepalgunj%20Banke%20Nepal', NULL),
  ('Nepalgunj Medical College Teaching Hospital (Kohalpur)', 'Teaching Hospital', 'P5', 'Banke', 'Kohalpur', 'Das Bigha, Kohalpur-11, Banke', '+977-81-540404', ARRAY['24/7 Emergency', 'Multi-Specialty', 'Teaching Hospital']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Nepalgunj%20Medical%20College%20Teaching%20Hospital%20Kohalpur%20Banke%20Nepal', 'https://ngmc.edu.np'),
  ('Rapti Academy of Health Sciences (RAHS Hospital)', 'Autonomous Academy Teaching Hospital', 'P5', 'Dang', 'Ghorahi', 'Traffic Chowk, Ghorahi-14, Dang', '+977-82-563973', ARRAY['24/7 Emergency', 'Teaching Hospital', 'Referral Care']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Rapti%20Academy%20of%20Health%20Sciences%20Ghorahi%20Dang%20Nepal', 'https://rahs.edu.np'),
  ('United Mission Hospital Tansen', 'Mission / Community Referral Hospital', 'P5', 'Palpa', 'Tansen', 'Bhusaldanda, Tansen, Palpa', '+977-75-520111', ARRAY['24/7 Emergency', 'Surgery', 'Maternity', 'Community Care']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=United%20Mission%20Hospital%20Tansen%20Palpa%20Nepal', 'https://umht.org.np'),
  ('Karnali Academy of Health Sciences (KAHS) Teaching Hospital', 'Autonomous Academy Teaching Hospital', 'P6', 'Jumla', 'Chandannath Municipality', 'Jumla, Karnali Province', '+977-87-520145', ARRAY['24/7 Emergency', 'Teaching Hospital', 'Referral Care']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Karnali%20Academy%20of%20Health%20Sciences%20Teaching%20Hospital%20Jumla%20Nepal', 'https://kahs.edu.np'),
  ('Provincial Hospital Surkhet', 'Provincial Referral Hospital', 'P6', 'Surkhet', 'Birendranagar Municipality', 'Birendranagar, Surkhet, Karnali Province', '+977-83-520155', ARRAY['24/7 Emergency', 'Referral Care', 'Surgery', 'Maternity']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Provincial%20Hospital%20Surkhet%20Birendranagar%20Nepal', NULL),
  ('Seti Provincial Hospital', 'Provincial Referral Hospital', 'P7', 'Kailali', 'Dhangadhi Sub-metropolitian City', 'Ward No. 01, Dhangadhi, Kailali', '+977-91-521271', ARRAY['24/7 Emergency', 'Referral Care', 'ICU', 'Maternity']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Seti%20Provincial%20Hospital%20Dhangadhi%20Kailali%20Nepal', 'https://sph.gov.np'),
  ('Mahakali Provincial Hospital', 'Provincial Hospital', 'P7', 'Kanchanpur', 'Bhimdatta Municipality', 'Mahendranagar, Bhimdatta Municipality, Kanchanpur', '+977-99-521393', ARRAY['24/7 Emergency', 'General Medicine', 'Maternity']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Mahakali%20Provincial%20Hospital%20Mahendranagar%20Kanchanpur%20Nepal', NULL),
  ('Dadeldhura Hospital', 'Federal Referral Hospital', 'P7', 'Dadeldhura', 'Amargadhi Municipality', 'Dadeldhura, Sudurpashchim Province', '+977-96-420121', ARRAY['24/7 Emergency', 'General Medicine', 'Referral Care']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Dadeldhura%20Hospital%20Amargadhi%20Nepal', NULL),
  ('Bayalpata Hospital', 'Community Referral Hospital', 'P7', 'Achham', 'Sanphebagar Municipality', 'Sanphebagar, Achham, Sudurpashchim Province', '+977-1-6200162', ARRAY['24/7 Emergency', 'Orthopedics', 'Maternity', 'Community Care']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Bayalpata%20Hospital%20Sanphebagar%20Achham%20Nepal', NULL)
) AS v(
  name,
  facility_type,
  province_code,
  district_name,
  municipality_name,
  full_address,
  contact_number,
  services,
  opening_hours,
  latitude,
  longitude,
  google_maps_url,
  website
)
LEFT JOIN public.locations_provinces p
  ON p.code = v.province_code
LEFT JOIN public.locations_districts d
  ON d.province_id = p.id AND LOWER(d.name) = LOWER(v.district_name)
LEFT JOIN public.locations_municipalities m
  ON m.district_id = d.id AND LOWER(m.name) = LOWER(v.municipality_name)
WHERE NOT EXISTS (
  SELECT 1 FROM public.hospitals existing
  WHERE LOWER(TRIM(existing.name)) = LOWER(TRIM(v.name))
);

-- 2. Verified Blood Banks & Nepal Red Cross Society Centers (39)
INSERT INTO public.blood_banks (
  name,
  facility_type,
  province_id,
  district_id,
  municipality_id,
  full_address,
  contact_number,
  services,
  opening_hours,
  latitude,
  longitude,
  google_maps_url,
  website,
  is_published
)
SELECT
  v.name,
  v.facility_type,
  p.id AS province_id,
  d.id AS district_id,
  m.id AS municipality_id,
  v.full_address,
  v.contact_number,
  v.services,
  v.opening_hours,
  v.latitude::double precision,
  v.longitude::double precision,
  v.google_maps_url,
  v.website,
  TRUE
FROM (VALUES
  ('Nepal Red Cross Society (NRCS) National Headquarters', 'Red Cross National HQ', 'P3', 'Kathmandu', 'Kathmandu Metropolitian City', 'Red Cross Marg, Kalimati, Kathmandu (Helpline: 1130)', '+977-1-5370650', ARRAY['National Red Cross Coordination', 'Blood Service Policy', 'Helpline 1130', 'Emergency Relief']::text[], 'Sun–Fri Office Hours (Helpline 1130)', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Nepal%20Red%20Cross%20Society%20National%20Headquarters%20Kalimati%20Kathmandu', 'https://nrcs.org'),
  ('NRCS Central Blood Transfusion Service Center — Soaltee Mode', 'Red Cross Central Blood Bank', 'P3', 'Kathmandu', 'Kathmandu Metropolitian City', 'Soaltee Mode, Kalimati, Kathmandu', '+977-1-4288485', ARRAY['24/7 Emergency Blood Bank', 'Whole Blood', 'Platelets & FFP', 'Packed RBC', 'Serology Screening']::text[], '24 Hours Daily', 27.6987, 85.2952, 'https://www.google.com/maps/search/?api=1&query=Central%20Blood%20Transfusion%20Service%20Nepal%20Red%20Cross%20Soaltee%20Mode%20Kathmandu', 'https://nrcs.org'),
  ('NRCS Lalitpur District Chapter & Blood Bank (Balkumari)', 'Red Cross Blood Bank', 'P3', 'Lalitpur', 'Lalitpur Metropolitian City', 'Balkumari, Lalitpur-9, Bagmati Province', '+977-1-5186320', ARRAY['Blood Collection', 'Emergency Blood Issue', 'Red Cross Chapter']::text[], '24/7 Emergency Readiness', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Nepal%20Red%20Cross%20Society%20Blood%20Bank%20Balkumari%20Lalitpur', 'https://nrcs.org'),
  ('NRCS Blood Bank — Pulchowk', 'Red Cross Blood Bank', 'P3', 'Lalitpur', 'Lalitpur Metropolitian City', 'Pulchowk, Lalitpur, Bagmati Province', '+977-1-5427033', ARRAY['Blood Storage', 'Cross-Matching', 'Emergency Blood Issue']::text[], 'Daily Emergency Service', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Nepal%20Red%20Cross%20Blood%20Bank%20Pulchowk%20Lalitpur', 'https://nrcs.org'),
  ('NRCS Bhaktapur Blood Bank', 'Red Cross Blood Bank', 'P3', 'Bhaktapur', 'Bhaktapur Municipality', 'Bhaktapur, Bagmati Province', '+977-1-6611661', ARRAY['Blood Bank', 'Cross-Matching', 'Emergency Blood Issue']::text[], '24/7 Emergency Service', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Nepal%20Red%20Cross%20Blood%20Bank%20Bhaktapur%20Nepal', 'https://nrcs.org'),
  ('NRCS Regional Blood Transfusion Service Center — Bharatpur', 'Red Cross Regional Blood Bank', 'P3', 'Chitawan', 'Bharatpur Metropolitian City', 'Bharatpur, Chitwan, Bagmati Province', '+977-56-520880', ARRAY['Regional Blood Bank', 'Component Separation', 'Cross-Matching']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Nepal%20Red%20Cross%20Regional%20Blood%20Transfusion%20Service%20Center%20Bharatpur%20Chitwan', 'https://nrcs.org'),
  ('NRCS Blood Bank — Hetauda', 'Red Cross District Blood Bank', 'P3', 'Makawanpur', 'Hetauda Sub-metropolitian City', 'Hetauda, Makawanpur, Bagmati Province', '+977-57-522977', ARRAY['Blood Storage', 'Emergency Issue', 'Red Cross Support']::text[], 'Daily Emergency Service', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Nepal%20Red%20Cross%20Blood%20Bank%20Hetauda%20Makawanpur', 'https://nrcs.org'),
  ('NRCS Banepa Blood Center (Kavre)', 'Red Cross District Blood Bank', 'P3', 'Kabhrepalanchok', 'Banepa Municipality', 'Banepa, Kavrepalanchok, Bagmati Province', '+977-11-661431', ARRAY['Blood Storage', 'Voluntary Donation', 'Cross-Matching']::text[], 'Daily Service', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Nepal%20Red%20Cross%20Blood%20Center%20Banepa%20Kavre%20Nepal', 'https://nrcs.org'),
  ('NRCS Dolakha District Chapter', 'Red Cross District Chapter', 'P3', 'Dolakha', 'Bhimeshwor Municipality', 'Bhimeshwor, Dolakha, Bagmati Province', '+977-49-421374', ARRAY['Red Cross District Chapter', 'Blood Donor Coordination', 'Emergency Relief']::text[], 'Office Hours & Emergency', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Nepal%20Red%20Cross%20Society%20Dolakha%20District%20Chapter%20Charikot', 'https://nrcs.org'),
  ('NRCS Nuwakot District Chapter', 'Red Cross District Chapter', 'P3', 'Nuwakot', 'Bidur Municipality', 'Bidur, Nuwakot, Bagmati Province', '+977-10-560070', ARRAY['Red Cross District Chapter', 'Blood Service Coordination']::text[], 'Office Hours & Emergency', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Nepal%20Red%20Cross%20Society%20Nuwakot%20District%20Chapter%20Bidur', 'https://nrcs.org'),
  ('NRCS Regional Blood Transfusion Service Center — Biratnagar', 'Red Cross Regional Blood Bank', 'P1', 'Morang', 'Biratnagar Metropolitian City', 'Rangeli Road, Biratnagar, Morang', '+977-21-523326', ARRAY['24/7 Regional Blood Bank', 'Component Separation', 'Cross-Matching']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Nepal%20Red%20Cross%20Regional%20Blood%20Transfusion%20Center%20Rangeli%20Road%20Biratnagar', 'https://nrcs.org'),
  ('NRCS Morang District Chapter', 'Red Cross District Chapter', 'P1', 'Morang', 'Biratnagar Metropolitian City', 'Red Cross Marg, Biratnagar-10, Morang', '+977-21-590281', ARRAY['Red Cross District Chapter', 'Donor Mobilization', 'Disaster Relief']::text[], 'Office Hours & Emergency', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Nepal%20Red%20Cross%20Society%20Morang%20District%20Chapter%20Biratnagar', 'https://nrcs.org'),
  ('NRCS Sunsari District Chapter & Blood Bank (Dharan)', 'Red Cross District Blood Bank', 'P1', 'Sunsari', 'Dharan Sub-metropolitian City', 'Red Cross Marg, Dharan-1, Sunsari', '+977-25-520968', ARRAY['Blood Bank', 'Red Cross Chapter', 'Emergency Blood Issue']::text[], '24/7 Emergency Readiness', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Nepal%20Red%20Cross%20Blood%20Bank%20Dharan%20Sunsari%20Nepal', 'https://nrcs.org'),
  ('NRCS Jhapa District Chapter & Blood Bank (Bhadrapur)', 'Red Cross District Blood Bank', 'P1', 'Jhapa', 'Bhadrapur Municipality', 'Bhadrapur Municipality-8, Jhapa', '+977-23-520814', ARRAY['Blood Bank', 'Red Cross Chapter', 'Mobile Camps']::text[], 'Daily Emergency Service', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Nepal%20Red%20Cross%20Society%20Jhapa%20District%20Chapter%20Bhadrapur', 'https://nrcs.org'),
  ('NRCS Blood Bank — Damak', 'Red Cross Blood Bank', 'P1', 'Jhapa', 'Damak Municipality', 'Damak, Jhapa, Koshi Province', '+977-23-582101', ARRAY['Blood Storage', 'Emergency Issue', 'Cross-Matching']::text[], 'Daily Emergency Service', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Nepal%20Red%20Cross%20Blood%20Bank%20Damak%20Jhapa', 'https://nrcs.org'),
  ('NRCS Ilam District Chapter', 'Red Cross District Chapter', 'P1', 'Ilam', 'Illam Municipality', 'Opidhara, Ilam Municipality-2, Ilam', '+977-27-520102', ARRAY['Red Cross District Chapter', 'Blood Donor Coordination']::text[], 'Office Hours & Emergency', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Nepal%20Red%20Cross%20Society%20Ilam%20District%20Chapter', 'https://nrcs.org'),
  ('NRCS Blood Bank — Dhankuta', 'Red Cross District Blood Bank', 'P1', 'Dhankuta', 'Dhankuta Municipality', 'Dhankuta, Koshi Province', '+977-26-520135', ARRAY['Blood Storage', 'Emergency Issue', 'Red Cross Support']::text[], 'Daily Service', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Nepal%20Red%20Cross%20Blood%20Bank%20Dhankuta%20Nepal', 'https://nrcs.org'),
  ('NRCS Sarlahi District Chapter (Malangwa)', 'Red Cross District Chapter', 'P2', 'Sarlahi', 'Malangwa Municipality', 'Malangwa Municipality-9, Sarlahi, Madhesh Province', '+977-46-520195', ARRAY['Red Cross District Chapter', 'Blood Donor Coordination', 'Humanitarian Relief']::text[], 'Office Hours & Emergency', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Nepal%20Red%20Cross%20Society%20Sarlahi%20District%20Chapter%20Malangwa', 'https://nrcs.org'),
  ('NRCS Blood Bank — Janakpur (Dhanusha)', 'Red Cross District Blood Bank', 'P2', 'Dhanusha', 'Janakpur Sub-metropolitian City', 'Janakpurdham, Dhanusha, Madhesh Province', '+977-41-520870', ARRAY['Blood Bank', 'Cross-Matching', 'Emergency Blood Issue']::text[], 'Daily Emergency Service', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Nepal%20Red%20Cross%20Blood%20Bank%20Janakpur%20Dhanusha', 'https://nrcs.org'),
  ('NRCS Blood Bank — Birgunj (Parsa)', 'Red Cross District Blood Bank', 'P2', 'Parsa', 'Birgunj Metropolitian City', 'Birgunj, Parsa, Madhesh Province', '+977-51-522504', ARRAY['Blood Bank', 'Cross-Matching', 'Emergency Blood Issue']::text[], 'Daily Emergency Service', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Nepal%20Red%20Cross%20Blood%20Bank%20Birgunj%20Parsa', 'https://nrcs.org'),
  ('NRCS Blood Bank — Rajbiraj (Saptari)', 'Red Cross District Blood Bank', 'P2', 'Saptari', 'Rajbiraj Municipality', 'Rajbiraj, Saptari, Madhesh Province', '+977-31-521121', ARRAY['Blood Bank', 'Emergency Blood Issue', 'Red Cross Support']::text[], 'Daily Emergency Service', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Nepal%20Red%20Cross%20Blood%20Bank%20Rajbiraj%20Saptari', 'https://nrcs.org'),
  ('NRCS Blood Transfusion Sub-Base — Lahan (Siraha)', 'Red Cross District Blood Bank', 'P2', 'Siraha', 'Lahan Municipality', 'Lahan, Siraha, Madhesh Province', '+977-33-560975', ARRAY['Blood Transfusion Service', 'Blood Storage', 'Emergency Issue']::text[], 'Daily Emergency Service', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Nepal%20Red%20Cross%20Blood%20Transfusion%20Service%20Lahan%20Siraha', 'https://nrcs.org'),
  ('NRCS Rautahat District Chapter (Gaur)', 'Red Cross District Chapter', 'P2', 'Rautahat', 'Gaur Municipality', 'Gaur Municipality-5, Rautahat, Madhesh Province', '+977-55-520141', ARRAY['Red Cross District Chapter', 'Blood Donor Coordination']::text[], 'Office Hours & Emergency', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Nepal%20Red%20Cross%20Society%20Rautahat%20District%20Chapter%20Gaur', 'https://nrcs.org'),
  ('NRCS Bara District Chapter (Kalaiya)', 'Red Cross District Chapter', 'P2', 'Bara', 'Kalaiya Sub-metropolitian City', 'Kalaiya-5 (Barewa), Bara, Madhesh Province', '+977-53-550096', ARRAY['Red Cross District Chapter', 'Blood Donor Coordination', 'Emergency Relief']::text[], 'Office Hours & Emergency', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Nepal%20Red%20Cross%20Society%20Bara%20District%20Chapter%20Kalaiya', 'https://nrcs.org'),
  ('NRCS Regional Blood Transfusion Service Center — Pokhara', 'Red Cross Regional Blood Bank', 'P4', 'Kaski', 'Pokhara Lekhnath Metropolitian City', 'Ramghat Hospital Compound, Pokhara, Kaski', '+977-61-521091', ARRAY['24/7 Regional Blood Bank', 'Component Separation', 'Cross-Matching']::text[], '24 Hours Daily', 28.2128, 83.9985, 'https://www.google.com/maps/search/?api=1&query=Nepal%20Red%20Cross%20Regional%20Blood%20Transfusion%20Service%20Center%20Pokhara%20Kaski', 'https://nrcs.org'),
  ('NRCS Kaski District Chapter', 'Red Cross District Chapter', 'P4', 'Kaski', 'Pokhara Lekhnath Metropolitian City', 'Srijana Chowk, Pokhara-8, Kaski', '+977-61-570347', ARRAY['Red Cross District Chapter', 'Donor Mobilization', 'Disaster Relief']::text[], 'Office Hours & Emergency', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Nepal%20Red%20Cross%20Society%20Kaski%20District%20Chapter%20Srijana%20Chowk%20Pokhara', 'https://nrcskaski.org'),
  ('NRCS Blood Bank — Baglung', 'Red Cross District Blood Bank', 'P4', 'Baglung', 'Baglung Municipality', 'Baglung, Gandaki Province', '+977-68-520273', ARRAY['Blood Storage', 'Emergency Issue', 'Red Cross Support']::text[], 'Daily Emergency Service', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Nepal%20Red%20Cross%20Blood%20Bank%20Baglung%20Nepal', 'https://nrcs.org'),
  ('NRCS Gorkha District Chapter', 'Red Cross District Chapter', 'P4', 'Gorkha', 'Gorkha Municipality', 'Harmatari, Gorkha Municipality-3, Gorkha', '+977-64-420104', ARRAY['Red Cross District Chapter', 'Blood Donor Coordination']::text[], 'Office Hours & Emergency', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Nepal%20Red%20Cross%20Society%20Gorkha%20District%20Chapter%20Harmatari', 'https://nrcs.org'),
  ('NRCS Lamjung District Chapter', 'Red Cross District Chapter', 'P4', 'Lamjung', 'Bensi Shahar Municipality', 'Bhimsen Chowk, Besisahar-10, Lamjung', '+977-66-520169', ARRAY['Red Cross District Chapter', 'Blood Donor Coordination']::text[], 'Office Hours & Emergency', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Nepal%20Red%20Cross%20Society%20Lamjung%20District%20Chapter%20Besisahar', 'https://nrcs.org'),
  ('NRCS Tanahu District Chapter (Damauli)', 'Red Cross District Chapter', 'P4', 'Tanahu', 'Byas Municipality', 'Damauli, Byas, Tanahu', '+977-65-563169', ARRAY['Red Cross District Chapter', 'Blood Service Coordination']::text[], 'Office Hours & Emergency', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Nepal%20Red%20Cross%20Society%20Tanahu%20District%20Chapter%20Damauli', 'https://nrcs.org'),
  ('NRCS Blood Bank — Butwal', 'Red Cross District Blood Bank', 'P5', 'Rupandehi', 'Butwal', 'Butwal, Rupandehi, Lumbini Province', '+977-71-541004', ARRAY['Blood Bank', 'Cross-Matching', 'Emergency Blood Issue']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Nepal%20Red%20Cross%20Blood%20Bank%20Butwal%20Rupandehi%20Nepal', 'https://nrcs.org'),
  ('NRCS Rupandehi District Chapter (Bhairahawa)', 'Red Cross District Chapter', 'P5', 'Rupandehi', 'Siddharthanagar', 'Hatbazar, Siddharthanagar-13, Bhairahawa, Rupandehi', '+977-71-520263', ARRAY['Red Cross District Chapter', 'Donor Coordination', 'Emergency Relief']::text[], 'Office Hours & Emergency', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Nepal%20Red%20Cross%20Society%20Rupandehi%20District%20Chapter%20Bhairahawa', 'https://nrcs.org'),
  ('NRCS Regional Blood Transfusion Service Center — Nepalgunj', 'Red Cross Regional Blood Bank', 'P5', 'Banke', 'Nepalgunj', 'Nepalgunj, Banke, Lumbini Province', '+977-81-520174', ARRAY['24/7 Regional Blood Bank', 'Component Separation', 'Cross-Matching']::text[], '24 Hours Daily', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Nepal%20Red%20Cross%20Regional%20Blood%20Transfusion%20Center%20Nepalgunj%20Banke', 'https://nrcs.org'),
  ('NRCS Blood Bank — Ghorahi (Dang)', 'Red Cross District Blood Bank', 'P5', 'Dang', 'Ghorahi', 'Ghorahi, Dang, Lumbini Province', '+977-82-561460', ARRAY['Blood Storage', 'Emergency Issue', 'Cross-Matching']::text[], 'Daily Emergency Service', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Nepal%20Red%20Cross%20Blood%20Bank%20Ghorahi%20Dang%20Nepal', 'https://nrcs.org'),
  ('NRCS Palpa District Chapter (Tansen)', 'Red Cross District Chapter', 'P5', 'Palpa', 'Tansen', 'Tansen, Palpa, Lumbini Province', '+977-75-520080', ARRAY['Red Cross District Chapter', 'Blood Donor Coordination']::text[], 'Office Hours & Emergency', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Nepal%20Red%20Cross%20Society%20Palpa%20District%20Chapter%20Tansen', 'https://nrcs.org'),
  ('NRCS Bardiya District Blood Bank (Gulariya)', 'Red Cross District Blood Bank', 'P5', 'Bardiya', 'Gulariya', 'Gulariya, Bardiya, Lumbini Province', '+977-84-421182', ARRAY['Blood Transfusion Service', 'Emergency Blood Issue', 'Red Cross Chapter']::text[], 'Daily Emergency Service', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Nepal%20Red%20Cross%20Blood%20Bank%20Gulariya%20Bardiya%20Nepal', 'https://nrcs.org'),
  ('NRCS Surkhet District Chapter & Blood Bank', 'Red Cross District Blood Bank', 'P6', 'Surkhet', 'Birendranagar Municipality', 'Birendranagar Municipality-9, Surkhet', '+977-83-520310', ARRAY['Blood Bank', 'Red Cross Chapter', 'Emergency Blood Issue']::text[], 'Daily Emergency Service', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Nepal%20Red%20Cross%20Society%20Surkhet%20District%20Chapter%20Birendranagar', 'https://nrcs.org'),
  ('NRCS Kailali District Chapter & Blood Bank (Dhangadhi)', 'Red Cross District Blood Bank', 'P7', 'Kailali', 'Dhangadhi Sub-metropolitian City', 'Bandevi Road, Dhangadhi-1, Kailali', '+977-91-521600', ARRAY['Blood Bank', 'Red Cross Chapter', 'Emergency Blood Issue']::text[], 'Daily Emergency Service', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Nepal%20Red%20Cross%20Society%20Blood%20Bank%20Dhangadhi%20Kailali', 'https://nrcs.org'),
  ('NRCS Kanchanpur District Chapter & Blood Bank (Mahendranagar)', 'Red Cross District Blood Bank', 'P7', 'Kanchanpur', 'Bhimdatta Municipality', 'Bhimdatta-18, Mahendranagar, Kanchanpur', '+977-99-523983', ARRAY['Blood Bank', 'Red Cross Chapter', 'Emergency Blood Issue']::text[], 'Daily Emergency Service', NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Nepal%20Red%20Cross%20Society%20Kanchanpur%20District%20Chapter%20Mahendranagar', 'https://nrcs.org')
) AS v(
  name,
  facility_type,
  province_code,
  district_name,
  municipality_name,
  full_address,
  contact_number,
  services,
  opening_hours,
  latitude,
  longitude,
  google_maps_url,
  website
)
LEFT JOIN public.locations_provinces p
  ON p.code = v.province_code
LEFT JOIN public.locations_districts d
  ON d.province_id = p.id AND LOWER(d.name) = LOWER(v.district_name)
LEFT JOIN public.locations_municipalities m
  ON m.district_id = d.id AND LOWER(m.name) = LOWER(v.municipality_name)
WHERE NOT EXISTS (
  SELECT 1 FROM public.blood_banks existing
  WHERE LOWER(TRIM(existing.name)) = LOWER(TRIM(v.name))
);

NOTIFY pgrst, 'reload schema';
