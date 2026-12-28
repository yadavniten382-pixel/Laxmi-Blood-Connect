export type UserRole = 'super_admin' | 'admin' | 'registered_user';

export type BloodGroup = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-';

export type DonorAvailability = 'available' | 'recently_donated' | 'unavailable';

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  phone?: string;
  avatar_url?: string;
  date_of_birth?: string;
  age?: number;
  nagrita_number?: string;
  blood_group?: BloodGroup | '';
  province_id?: string;
  district_id?: string;
  municipality_id?: string;
  ward_id?: string;
  address?: string;
  permanent_province_id?: string;
  permanent_district_id?: string;
  permanent_municipality_id?: string;
  permanent_ward_id?: string;
  permanent_address?: string;
  temporary_same_as_permanent?: boolean;
  temporary_province_id?: string;
  temporary_district_id?: string;
  temporary_municipality_id?: string;
  temporary_ward_id?: string;
  temporary_address?: string;
  has_donated_before?: boolean;
  last_donation_date?: string;
  availability?: DonorAvailability;
  bio?: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Province {
  id: string;
  name: string;
  code: string;
  is_active: boolean;
}

export interface District {
  id: string;
  province_id: string;
  name: string;
  is_active: boolean;
}

export interface Municipality {
  id: string;
  district_id: string;
  name: string;
  municipality_type: string;
  is_active: boolean;
}

export interface Ward {
  id: string;
  municipality_id: string;
  ward_number: number;
  name: string;
  is_active: boolean;
}

export interface DonorApplication {
  id: string;
  user_id?: string | null;
  full_name: string;
  profile_image?: string;
  date_of_birth?: string;
  age?: number;
  nagrita_number?: string;
  blood_group: BloodGroup;
  phone: string;
  email?: string;
  province_id: string;
  district_id: string;
  municipality_id: string;
  ward_id?: string;
  address: string;
  temporary_same_as_permanent?: boolean;
  temporary_province_id?: string;
  temporary_district_id?: string;
  temporary_municipality_id?: string;
  temporary_ward_id?: string;
  temporary_address?: string;
  last_donation_date?: string;
  availability: DonorAvailability;
  description?: string;
  public_display_consent: boolean;
  show_phone_publicly: boolean;
  show_email_publicly: boolean;
  status: 'pending' | 'approved' | 'rejected';
  admin_notes?: string;
  created_at: string;
  updated_at: string;
}

export interface Donor {
  id: string;
  application_id?: string;
  user_id?: string | null;
  full_name: string;
  profile_image?: string;
  age?: number;
  blood_group: BloodGroup;
  phone?: string | null;
  email?: string | null;
  province_id: string;
  district_id: string;
  municipality_id: string;
  ward_id?: string;
  province_name?: string;
  district_name?: string;
  municipality_name?: string;
  address: string;
  permanent_address?: string;
  temporary_same_as_permanent?: boolean;
  temporary_province_id?: string;
  temporary_district_id?: string;
  temporary_municipality_id?: string;
  temporary_ward_id?: string;
  temporary_province_name?: string;
  temporary_district_name?: string;
  temporary_municipality_name?: string;
  temporary_address?: string;
  last_donation_date?: string;
  next_eligible_date?: string | null;
  availability: DonorAvailability;
  description?: string;
  public_display_consent: boolean;
  show_phone_publicly: boolean;
  show_email_publicly: boolean;
  is_verified: boolean;
  is_featured: boolean;
  total_donations: number;
  created_at: string;
}

export interface BloodRequest {
  id: string;
  user_id?: string | null;
  target_donor_id?: string | null;
  patient_name: string;
  nagrita_number?: string;
  required_blood_group: BloodGroup;
  blood_component?: string;
  hospital_name: string;
  department?: string;
  bed_number?: string;
  requisition_photo_url?: string;
  show_requisition_publicly?: boolean;
  public_requisition_photo_url?: string;
  location: string;
  province_id?: string;
  district_id?: string;
  required_date: string;
  contact_details: string;
  urgency: 'critical' | 'urgent' | 'standard';
  units_needed: number;
  additional_info?: string;
  status: 'pending' | 'verified' | 'fulfilled' | 'cancelled';
  admin_notes?: string;
  created_at: string;
}

export interface BloodRequestSummary {
  pending: number;
  verified: number;
  open_pending: number;
  fulfilled: number;
  cancelled: number;
  total_handled: number;
  total_campaigns?: number;
  raw_fulfilled?: number;
  raw_campaigns?: number;
  base_campaigns?: number;
  base_cases_solved?: number;
  total_mobilized?: string | number;
}

export interface MedicalFacility {
  id: string;
  kind: 'hospital' | 'blood_bank';
  name: string;
  facility_type: string;
  logo_url?: string;
  province_id: string;
  district_id: string;
  municipality_id: string;
  ward_id?: string;
  province_name?: string;
  district_name?: string;
  municipality_name?: string;
  full_address: string;
  contact_number: string;
  services: string[];
  opening_hours: string;
  latitude?: number | null;
  longitude?: number | null;
  google_maps_url?: string;
  website?: string;
  is_published: boolean;
  created_at: string;
}

export interface AmbulanceService {
  id: string;
  service_name: string;
  provider_name: string;
  contact_number: string;
  province_id: string;
  district_id: string;
  municipality_id: string;
  province_name?: string;
  district_name?: string;
  municipality_name?: string;
  address?: string;
  authorized_person?: string;
  vehicle_number?: string;
  service_details?: string;
  availability_status: 'available' | 'on_call' | 'unavailable';
  vehicle_photo?: string;
  latitude?: number | null;
  longitude?: number | null;
  google_maps_url?: string;
  submitted_by?: string | null;
  submitted_by_name?: string;
  submitted_by_email?: string;
  submitted_by_phone?: string;
  verification_status?: 'pending' | 'approved' | 'rejected';
  admin_notes?: string;
  is_published: boolean;
  created_at: string;
}

export interface CampaignGalleryItem {
  id: string;
  image_url: string;
  caption?: string;
}

export interface CampaignPartner {
  name: string;
  logo_url?: string;
}

export interface Campaign {
  id: string;
  title: string;
  description: string;
  cover_image?: string;
  gallery: CampaignGalleryItem[];
  event_date: string;
  event_time: string;
  venue: string;
  province_id?: string;
  district_id?: string;
  municipality_id?: string;
  province_name?: string;
  district_name?: string;
  municipality_name?: string;
  organizer: string;
  supporting_partners?: string;
  collaborating_partners?: CampaignPartner[];
  campaign_results?: string;
  total_participants: number;
  blood_units_collected: number;
  units_verified: boolean;
  status: 'upcoming' | 'ongoing' | 'completed';
  is_published: boolean;
  created_at: string;
}

export interface BlogCategory {
  id: string;
  name: string;
  slug: string;
}

export interface BlogPost {
  id: string;
  author_id?: string | null;
  author_name: string;
  category_id: string;
  category_name?: string;
  custom_category?: string;
  title: string;
  slug: string;
  cover_image?: string;
  excerpt?: string;
  content_html: string;
  status: 'draft' | 'pending' | 'approved' | 'rejected';
  admin_notes?: string;
  published_at?: string;
  created_at: string;
}

export interface OrganizationQrItem {
  id: string;
  label?: string;
  qr_code_url?: string;
  bank_name: string;
  account_name: string;
  account_number: string;
  payment_instructions?: string;
}

export interface OrganizationPaymentSettings {
  id: string;
  organization_name: string;
  qr_code_url?: string;
  bank_name: string;
  account_name: string;
  account_number: string;
  branch?: string;
  payment_instructions: string;
  donation_purpose: string;
  donation_info: string;
  qr_items?: OrganizationQrItem[];
  updated_at: string;
}

export interface OrganizationDonation {
  id: string;
  user_id?: string | null;
  donor_name: string;
  phone: string;
  email?: string;
  amount: number;
  transaction_reference: string;
  payment_date: string;
  receipt_url: string;
  message?: string;
  status: 'pending_verification' | 'verified' | 'rejected';
  admin_notes?: string;
  created_at: string;
}

export interface BeneficiaryMediaItem {
  url: string;
  caption?: string;
  name?: string;
}

export interface BeneficiaryApplication {
  id: string;
  user_id?: string | null;
  full_name: string;
  public_display_name?: string;
  case_title: string;
  contact_number?: string;
  email?: string;
  province_id?: string;
  district_id?: string;
  municipality_id?: string;
  province_name?: string;
  district_name?: string;
  address?: string;
  reason_for_assistance: string;
  required_amount: number;
  collected_amount: number;
  detailed_description: string;
  medical_document_url?: string;
  applicant_photo_url?: string;
  additional_photos?: BeneficiaryMediaItem[];
  video_url?: string;
  bank_details?: string;
  private_qr_url?: string;
  status: 'pending' | 'under_review' | 'approved' | 'rejected' | 'completed';
  is_public: boolean;
  admin_notes?: string;
  submitted_by_name?: string;
  submitted_by_email?: string;
  submitted_by_phone?: string;
  created_at: string;
}

export interface BeneficiaryDonation {
  id: string;
  beneficiary_id: string;
  beneficiary_title?: string;
  user_id?: string | null;
  donor_name: string;
  phone: string;
  email?: string;
  amount: number;
  transaction_reference: string;
  payment_date: string;
  receipt_url: string;
  message?: string;
  status: 'pending_verification' | 'verified' | 'rejected';
  created_at: string;
}

export interface PartnerOrganization {
  id: string;
  name: string;
  logo_url?: string;
  description: string;
  website?: string;
  contact_info?: string;
  partnership_category: string;
  display_order: number;
  is_published: boolean;
}

export interface TeamMember {
  id: string;
  full_name: string;
  profile_image?: string;
  designation: string;
  team_category: 'core' | 'executive' | 'general' | 'volunteer';
  description?: string;
  social_links: {
    profile_url?: string;
    facebook?: string;
    instagram?: string;
    linkedin?: string;
    email?: string;
  };
  display_order: number;
  is_active: boolean;
}

export interface FeedbackItem {
  id: string;
  user_id?: string | null;
  name: string;
  email?: string;
  category: string;
  rating: number;
  message: string;
  status: 'new' | 'reviewed' | 'archived';
  created_at: string;
}

export interface AppNotification {
  id: string;
  user_id: string;
  title: string;
  message: string;
  link?: string;
  is_read: boolean;
  created_at: string;
}

export interface TermsClauseItem {
  id: string;
  enTitle: string;
  neTitle: string;
  enBody: string[];
  neBody: string[];
}

export interface TermsSettings {
  title: string;
  summary: string;
  pdf_url?: string;
  pdf_title?: string;
  pdf_file_name?: string;
  effective_date?: string;
  custom_notes?: string;
  clauses?: TermsClauseItem[];
  contact_heading?: string;
  contact_heading_ne?: string;
  contact_description?: string;
  contact_description_ne?: string;
  updated_at?: string;
}

export interface ExploreCardConfig {
  title?: string;
  description?: string;
  button_label?: string;
  image_url?: string;
  visible?: boolean;
}

export interface SiteSettings {
  emergency_banner: {
    enabled: boolean;
    message: string;
    cta_text: string;
    cta_link: string;
  };
  hero: {
    headline: string;
    subheadline: string;
    primary_cta: string;
    secondary_cta: string;
  };
  about: {
    title: string;
    summary: string;
    mission: string;
    vision: string;
  };
  contact: {
    email: string;
    phone: string;
    secondary_phone?: string;
    emergency_hotline: string;
    address: string;
    hours: string;
  };
  terms_conditions?: TermsSettings;
  portal_card_images?: Record<string, string>;
  explore_cards?: Record<string, ExploreCardConfig>;
  text_overrides?: Record<string, { en?: string; ne?: string }>;
  impact_counters?: {
    base_campaigns: number;
    base_cases_solved: number;
  };
  total_mobilized?: string | number | { value?: string; count?: number | string; updated_at?: string };
  community_voices?: CommunityVoiceItem[] | { config?: CommunityVoiceConfig; voices?: CommunityVoiceItem[] };
}

export interface CommunityVoiceConfig {
  show_section: boolean;
  eyebrow_en: string;
  eyebrow_ne: string;
  heading_en: string;
  heading_ne: string;
  subheading_en: string;
  subheading_ne: string;
  empty_title_en: string;
  empty_title_ne: string;
  empty_desc_en: string;
  empty_desc_ne: string;
  layout_style: 'grid' | 'spotlight' | 'list';
  columns: 2 | 3;
  card_theme: 'classic' | 'warm' | 'crimson';
  show_share_buttons: boolean;
  show_photos: boolean;
}

export interface CommunityVoiceItem {
  id: string;
  name: string;
  role_title?: string;
  organization?: string;
  quote: string;
  photo_url?: string;
  profile_url?: string;
  featured?: boolean;
  display_order: number;
  is_published: boolean;
  created_at: string;
  updated_at?: string;
}

export interface AdminActivityLog {
  id: string;
  admin_id?: string | null;
  admin_name: string;
  admin_email?: string;
  admin_role?: UserRole | string;
  action: string;
  entity_type: string;
  entity_id?: string;
  details?: string;
  created_at: string;
}

export type AdminNotificationCategory =
  | 'blood_request'
  | 'ambulance'
  | 'user'
  | 'donor'
  | 'beneficiary'
  | 'donation'
  | 'blog'
  | 'feedback';

export interface AdminNotificationItem {
  id: string;
  category: AdminNotificationCategory;
  title: string;
  description: string;
  targetPath: string;
  created_at: string;
  superAdminOnly?: boolean;
}

export interface AdminOverviewStats {
  totalUsers: number;
  totalDonors: number;
  approvedDonors: number;
  pendingDonorApplications: number;
  totalBloodRequests: number;
  totalCampaigns: number;
  completedCampaigns: number;
  ongoingCampaigns: number;
  upcomingCampaigns: number;
  totalVerifiedDonationsAmount: number;
  totalVerifiedDonationsCount: number;
  pendingReceiptVerifications: number;
  pendingBeneficiaryApplications: number;
  pendingBlogSubmissions: number;
  totalHospitals: number;
  totalBloodBanks: number;
  totalAmbulances: number;
}

export interface EmailNotificationLog {
  id: string;
  event_type: string;
  subject: string;
  recipients: string[];
  body_preview: string;
  status: 'sent' | 'queued_unconfigured' | 'failed';
  error?: string;
  created_at: string;
}

export interface HeroSlide {
  id: string;
  image_url: string;
  alt_text: string;
  display_order: number;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface GalleryPhoto {
  id: string;
  title: string;
  category: string;
  caption?: string;
  image_url: string;
  display_order: number;
  is_published: boolean;
  created_at?: string;
  updated_at?: string;
}

