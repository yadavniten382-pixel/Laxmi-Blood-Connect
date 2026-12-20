-- ============================================================================
-- Laxmi Blood Connect (LBC) — Row Level Security Policies
-- Migration: 002_rls_policies.sql
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS TEXT AS $$
  SELECT role FROM public.user_roles WHERE user_id = auth.uid() LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role IN ('admin', 'super_admin')
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'super_admin'
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

-- Safe public view for donors that respects consent flags for phone & email
CREATE OR REPLACE VIEW public.public_donors_view AS
SELECT
  d.id,
  d.full_name,
  d.profile_image,
  d.blood_group,
  CASE WHEN d.show_phone_publicly THEN d.phone ELSE NULL END AS phone,
  CASE WHEN d.show_email_publicly THEN d.email ELSE NULL END AS email,
  d.province_id,
  d.district_id,
  d.municipality_id,
  d.ward_id,
  d.address,
  d.last_donation_date,
  d.availability,
  d.description,
  d.is_verified,
  d.is_featured,
  d.total_donations,
  d.created_at
FROM public.donors d
WHERE d.public_display_consent = TRUE;

-- Safe public view for approved beneficiary cases (strips private medical docs, phone, email, bank info, private QR)
CREATE OR REPLACE VIEW public.public_beneficiaries_view AS
SELECT
  b.id,
  COALESCE(NULLIF(b.public_display_name, ''), b.full_name) AS display_name,
  b.case_title,
  b.reason_for_assistance,
  b.detailed_description,
  b.province_id,
  b.district_id,
  b.municipality_id,
  b.required_amount,
  b.collected_amount,
  GREATEST(b.required_amount - b.collected_amount, 0) AS remaining_amount,
  b.applicant_photo_url,
  b.status,
  b.created_at
FROM public.beneficiary_applications b
WHERE b.is_public = TRUE AND b.status IN ('approved', 'completed');

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.locations_provinces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.locations_districts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.locations_municipalities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.locations_wards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.donor_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.donors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blood_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hospitals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blood_banks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ambulance_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_gallery ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blogs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_payment_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.donations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.beneficiary_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.beneficiary_donations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partner_organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_activity_logs ENABLE ROW LEVEL SECURITY;

-- Profiles
CREATE POLICY "Users view own profile or admins view all"
  ON public.profiles FOR SELECT USING (auth.uid() = id OR public.is_admin());
CREATE POLICY "Users update own profile"
  ON public.profiles FOR UPDATE USING (auth.uid() = id OR public.is_admin())
  WITH CHECK (auth.uid() = id OR public.is_admin());

-- User Roles (never allow users to escalate their own role)
CREATE POLICY "Users read own role or admins read all"
  ON public.user_roles FOR SELECT USING (auth.uid() = user_id OR public.is_admin());
CREATE POLICY "Only super admins manage roles"
  ON public.user_roles FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- Locations (public read active, admin write)
CREATE POLICY "Public read active provinces" ON public.locations_provinces FOR SELECT USING (is_active = TRUE OR public.is_admin());
CREATE POLICY "Admins manage provinces" ON public.locations_provinces FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Public read active districts" ON public.locations_districts FOR SELECT USING (is_active = TRUE OR public.is_admin());
CREATE POLICY "Admins manage districts" ON public.locations_districts FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Public read active municipalities" ON public.locations_municipalities FOR SELECT USING (is_active = TRUE OR public.is_admin());
CREATE POLICY "Admins manage municipalities" ON public.locations_municipalities FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Public read active wards" ON public.locations_wards FOR SELECT USING (is_active = TRUE OR public.is_admin());
CREATE POLICY "Admins manage wards" ON public.locations_wards FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Donor Applications
CREATE POLICY "Users read own donor apps or admin"
  ON public.donor_applications FOR SELECT USING (auth.uid() = user_id OR public.is_admin());
CREATE POLICY "Anyone can submit pending donor application"
  ON public.donor_applications FOR INSERT WITH CHECK (status = 'pending' AND (user_id IS NULL OR auth.uid() = user_id));
CREATE POLICY "Admins manage donor applications"
  ON public.donor_applications FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admins delete donor applications"
  ON public.donor_applications FOR DELETE USING (public.is_admin());

-- Approved Donors (public read consented donors via public_donors_view; admin full)
CREATE POLICY "Public read consented donors"
  ON public.donors FOR SELECT USING (public_display_consent = TRUE OR auth.uid() = user_id OR public.is_admin());
CREATE POLICY "Admins manage donors"
  ON public.donors FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Blood Requests
CREATE POLICY "Public read verified blood requests, users read own"
  ON public.blood_requests FOR SELECT USING (status IN ('verified','fulfilled') OR auth.uid() = user_id OR public.is_admin());
CREATE POLICY "Anyone can create pending blood request"
  ON public.blood_requests FOR INSERT WITH CHECK (status = 'pending' AND (user_id IS NULL OR auth.uid() = user_id));
CREATE POLICY "Admins manage blood requests"
  ON public.blood_requests FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admins delete blood requests"
  ON public.blood_requests FOR DELETE USING (public.is_admin());

-- Hospitals, Blood Banks, Ambulances
CREATE POLICY "Public read published hospitals" ON public.hospitals FOR SELECT USING (is_published = TRUE OR public.is_admin());
CREATE POLICY "Admins manage hospitals" ON public.hospitals FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Public read published blood banks" ON public.blood_banks FOR SELECT USING (is_published = TRUE OR public.is_admin());
CREATE POLICY "Admins manage blood banks" ON public.blood_banks FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Public read published ambulances" ON public.ambulance_services FOR SELECT USING (is_published = TRUE OR public.is_admin());
CREATE POLICY "Admins manage ambulances" ON public.ambulance_services FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Campaigns & Gallery
CREATE POLICY "Public read published campaigns" ON public.campaigns FOR SELECT USING (is_published = TRUE OR public.is_admin());
CREATE POLICY "Admins manage campaigns" ON public.campaigns FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Public read campaign gallery" ON public.campaign_gallery FOR SELECT USING (TRUE);
CREATE POLICY "Admins manage campaign gallery" ON public.campaign_gallery FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Blogs & Categories
CREATE POLICY "Public read blog categories" ON public.blog_categories FOR SELECT USING (TRUE);
CREATE POLICY "Admins manage blog categories" ON public.blog_categories FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Public read approved blogs, authors read own"
  ON public.blogs FOR SELECT USING (status = 'approved' OR auth.uid() = author_id OR public.is_admin());
CREATE POLICY "Authenticated users submit pending blogs"
  ON public.blogs FOR INSERT WITH CHECK (
    public.is_admin() OR (auth.uid() = author_id AND status IN ('draft', 'pending'))
  );
CREATE POLICY "Authors edit own pending/draft blogs or admins edit all"
  ON public.blogs FOR UPDATE USING (
    public.is_admin() OR (auth.uid() = author_id AND status IN ('draft', 'pending'))
  ) WITH CHECK (
    public.is_admin() OR (auth.uid() = author_id AND status IN ('draft', 'pending'))
  );
CREATE POLICY "Admins delete blogs"
  ON public.blogs FOR DELETE USING (public.is_admin());

-- Payment Settings & Donations
CREATE POLICY "Public read active payment settings"
  ON public.organization_payment_settings FOR SELECT USING (is_active = TRUE OR public.is_admin());
CREATE POLICY "Admins manage payment settings"
  ON public.organization_payment_settings FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Users read own donations or admins"
  ON public.donations FOR SELECT USING (auth.uid() = user_id OR public.is_admin());
CREATE POLICY "Anyone can submit pending donation"
  ON public.donations FOR INSERT WITH CHECK (status = 'pending_verification' AND (user_id IS NULL OR auth.uid() = user_id));
CREATE POLICY "Admins manage donations"
  ON public.donations FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Beneficiaries (sensitive columns only visible to owner & admin; public uses public_beneficiaries_view)
CREATE POLICY "Users read own beneficiary apps or admin"
  ON public.beneficiary_applications FOR SELECT USING (auth.uid() = user_id OR public.is_admin());
CREATE POLICY "Anyone can submit pending beneficiary application"
  ON public.beneficiary_applications FOR INSERT WITH CHECK (status = 'pending' AND is_public = FALSE AND (user_id IS NULL OR auth.uid() = user_id));
CREATE POLICY "Admins manage beneficiary applications"
  ON public.beneficiary_applications FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Users read own beneficiary donations or admin"
  ON public.beneficiary_donations FOR SELECT USING (auth.uid() = user_id OR public.is_admin());
CREATE POLICY "Anyone can submit pending beneficiary donation"
  ON public.beneficiary_donations FOR INSERT WITH CHECK (status = 'pending_verification' AND (user_id IS NULL OR auth.uid() = user_id));
CREATE POLICY "Admins manage beneficiary donations"
  ON public.beneficiary_donations FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Partners & Team
CREATE POLICY "Public read published partners" ON public.partner_organizations FOR SELECT USING (is_published = TRUE OR public.is_admin());
CREATE POLICY "Admins manage partners" ON public.partner_organizations FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Public read active team members" ON public.team_members FOR SELECT USING (is_active = TRUE OR public.is_admin());
CREATE POLICY "Admins manage team members" ON public.team_members FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Feedback
CREATE POLICY "Users read own feedback or admin" ON public.feedback FOR SELECT USING (auth.uid() = user_id OR public.is_admin());
CREATE POLICY "Anyone can submit feedback" ON public.feedback FOR INSERT WITH CHECK (user_id IS NULL OR auth.uid() = user_id);
CREATE POLICY "Admins manage feedback" ON public.feedback FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admins delete feedback" ON public.feedback FOR DELETE USING (public.is_admin());

-- Notifications
CREATE POLICY "Users read and mark own notifications" ON public.notifications FOR SELECT USING (auth.uid() = user_id OR public.is_admin());
CREATE POLICY "Users update own notifications" ON public.notifications FOR UPDATE USING (auth.uid() = user_id OR public.is_admin());
CREATE POLICY "Admins insert notifications" ON public.notifications FOR INSERT WITH CHECK (public.is_admin());

-- Site Settings
CREATE POLICY "Public read site settings" ON public.site_settings FOR SELECT USING (TRUE);
CREATE POLICY "Admins manage site settings" ON public.site_settings FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Admin Activity Logs
CREATE POLICY "Admins read activity logs" ON public.admin_activity_logs FOR SELECT USING (public.is_admin());
CREATE POLICY "Admins write activity logs" ON public.admin_activity_logs FOR INSERT WITH CHECK (public.is_admin());
