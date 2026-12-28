import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import nodemailer from 'nodemailer';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';

const PORT = Number(process.env.PORT || 3000);
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.resolve(DATA_DIR, 'lbc-store.json');
const UPLOAD_ROOT = path.resolve(DATA_DIR, 'uploads');

const PUBLIC_BUCKETS = new Set([
  'profile-images',
  'donor-images',
  'organization-logos',
  'campaign-images',
  'gallery-images',
  'public-media',
  'blog-images',
  'team-images',
  'beneficiary-images',
  'organization-qr',
  'policy-documents',
]);

const ADMIN_UPLOAD_BUCKETS = new Set([
  'gallery-images',
  'public-media',
  'campaign-images',
  'team-images',
  'organization-logos',
  'organization-qr',
  'policy-documents',
]);

const PRIVATE_BUCKETS = new Set(['donation-receipts', 'beneficiary-documents']);

const ALLOWED_IMAGE_MIME = new Map<string, string>([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
]);

const ALLOWED_DOC_MIME = new Map<string, string>([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
  ['application/pdf', 'pdf'],
]);

const ALLOWED_PDF_MIME = new Map<string, string>([
  ['application/pdf', 'pdf'],
]);

const ALLOWED_LOGO_MIME = new Map<string, string>([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
  ['image/svg+xml', 'svg'],
  ['image/gif', 'gif'],
  ['image/avif', 'avif'],
  ['image/bmp', 'bmp'],
  ['image/tiff', 'tiff'],
  ['application/pdf', 'pdf'],
]);

type UserRole = 'super_admin' | 'admin' | 'registered_user';

interface StoredUser {
  id: string;
  full_name: string;
  email: string;
  phone?: string;
  avatar_url?: string;
  date_of_birth?: string;
  age?: number | null;
  nagrita_number?: string;
  blood_group?: string;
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
  availability?: string;
  bio?: string;
  role: UserRole;
  is_active: boolean;
  password_hash: string;
  created_at: string;
  updated_at: string;
}

interface StoredFileMeta {
  bucket: string;
  fileName: string;
  mimeType: string;
  ownerId: string | null;
  createdAt: string;
}

interface LbcDatabase {
  users: StoredUser[];
  provinces: Array<{ id: string; name: string; code: string; is_active: boolean }>;
  districts: Array<{ id: string; province_id: string; name: string; is_active: boolean }>;
  municipalities: Array<{ id: string; district_id: string; name: string; municipality_type: string; is_active: boolean }>;
  wards: Array<{ id: string; municipality_id: string; ward_number: number; name: string; is_active: boolean }>;
  donor_applications: Array<Record<string, any>>;
  donors: Array<Record<string, any>>;
  blood_requests: Array<Record<string, any>>;
  hospitals: Array<Record<string, any>>;
  blood_banks: Array<Record<string, any>>;
  ambulance_services: Array<Record<string, any>>;
  campaigns: Array<Record<string, any>>;
  blog_categories: Array<{ id: string; name: string; slug: string }>;
  blogs: Array<Record<string, any>>;
  organization_payment_settings: Record<string, any>;
  donations: Array<Record<string, any>>;
  beneficiary_applications: Array<Record<string, any>>;
  beneficiary_donations: Array<Record<string, any>>;
  partner_organizations: Array<Record<string, any>>;
  team_members: Array<Record<string, any>>;
  feedback: Array<Record<string, any>>;
  notifications: Array<Record<string, any>>;
  email_notifications?: Array<Record<string, any>>;
  hero_slides?: Array<Record<string, any>>;
  gallery_photos?: Array<Record<string, any>>;
  site_settings: Record<string, any>;
  visitors_count?: number;
  visitors_real_tracked?: boolean;
  visitors_reset_v2?: boolean;
  dummy_blood_donor_cleared_v1?: boolean;
  admin_activity_logs: Array<Record<string, any>>;
  file_registry: Record<string, StoredFileMeta>;
}

function uuid(): string {
  return crypto.randomUUID();
}

function nowIso(): string {
  return new Date().toISOString();
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, key] = stored.split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function signToken(payload: { sub: string; exp: number }): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): { sub: string; exp: number } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as { sub: string; exp: number };
    if (!parsed.sub || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function stripDangerousHtml(input: string): string {
  return String(input || '')
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, '')
    .replace(/on\w+\s*=\s*(['"]).*?\1/gi, '')
    .replace(/javascript:/gi, '');
}

function loadOfficialNepalLocations(): {
  provinces: Array<{ id: string; name: string; code: string; is_active: boolean }>;
  districts: Array<{ id: string; province_id: string; name: string; is_active: boolean }>;
  municipalities: Array<{ id: string; district_id: string; name: string; municipality_type: string; is_active: boolean }>;
} {
  const locPath = path.resolve(process.cwd(), 'src/constants/nepalLocations.json');
  const raw = fs.readFileSync(locPath, 'utf8');
  return JSON.parse(raw);
}

function loadVerifiedNepalFacilities(): {
  hospitals: Array<Record<string, any>>;
  blood_banks: Array<Record<string, any>>;
} {
  const facPath = path.resolve(process.cwd(), 'src/constants/verifiedNepalFacilities.json');
  const raw = fs.readFileSync(facPath, 'utf8');
  return JSON.parse(raw);
}

function normalizeFacilityKey(value: unknown): string {
  return String(value || '')
    .toLowerCase()
    .replace(/\b(province|pradesh)\b/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function createInitialDb(): LbcDatabase {
  const { provinces, districts, municipalities } = loadOfficialNepalLocations();
  const verifiedFacilities = loadVerifiedNepalFacilities();

  const wards: Array<{ id: string; municipality_id: string; ward_number: number; name: string; is_active: boolean }> = [];
  for (const m of municipalities.slice(0, 12)) {
    for (let w = 1; w <= 10; w += 1) {
      wards.push({
        id: `ward-${m.id}-${w}`,
        municipality_id: m.id,
        ward_number: w,
        name: `Ward ${w}`,
        is_active: true,
      });
    }
  }

  const ts = nowIso();

  return {
    users: [],
    provinces,
    districts,
    municipalities,
    wards,
    donor_applications: [],
    donors: [],
    blood_requests: [],
    hospitals: verifiedFacilities.hospitals.map((h) => ({ ...h, created_at: h.created_at || ts })),
    blood_banks: verifiedFacilities.blood_banks.map((b) => ({ ...b, created_at: b.created_at || ts })),
    ambulance_services: [
      {
        id: 'amb-1',
        service_name: 'Kathmandu Rapid Cardiac & Trauma Ambulance',
        provider_name: 'Nepal Ambulance Service',
        contact_number: '+977 970-9030500',
        province_id: 'prov-3',
        district_id: 'dist-ktm',
        municipality_id: 'mun-ktm',
        address: 'Bansbari / Central Valley Dispatch, Kathmandu',
        service_details: 'EMT-staffed ALS ambulance with oxygen, AED, and emergency blood transport cooler.',
        availability_status: 'available',
        vehicle_photo: '',
        latitude: 27.7433,
        longitude: 85.3446,
        is_published: true,
        created_at: ts,
      },
      {
        id: 'amb-2',
        service_name: 'Lalitpur Community Emergency Unit',
        provider_name: 'Lalitpur District Relief Corps',
        contact_number: '+977-9801022044',
        province_id: 'prov-3',
        district_id: 'dist-lal',
        municipality_id: 'mun-lal',
        address: 'Jawalakhel Chowk, Lalitpur',
        service_details: '24-hour patient transport and urgent blood sample transfer across Lalitpur.',
        availability_status: 'available',
        vehicle_photo: '',
        latitude: 27.6736,
        longitude: 85.3136,
        is_published: true,
        created_at: ts,
      },
      {
        id: 'amb-3',
        service_name: 'Pokhara Valley Highway Rescue Ambulance',
        provider_name: 'Kaski Humanitarian Network',
        contact_number: '+977-9856022311',
        province_id: 'prov-4',
        district_id: 'dist-kas',
        municipality_id: 'mun-pok',
        address: 'Prithvi Chowk, Pokhara',
        service_details: 'Basic life support ambulance serving Pokhara Metropolitan & Prithvi Highway.',
        availability_status: 'on_call',
        vehicle_photo: '',
        latitude: 28.2096,
        longitude: 83.9856,
        is_published: true,
        created_at: ts,
      },
    ],
    campaigns: [
      {
        id: 'camp-1',
        title: 'Winter University Blood Mobilization Drive 2026',
        description: 'Joint voluntary blood collection camp organized with student medical volunteers and regional transfusion technicians to strengthen winter blood reserves.',
        cover_image: '/src/assets/images/campaign_community_drive_1797585672551.jpg',
        gallery: [
          { id: 'cg-1', image_url: '/src/assets/images/campaign_community_drive_1797585672551.jpg', caption: 'Volunteer registration desk at campus courtyard' },
          { id: 'cg-2', image_url: '/src/assets/images/hero_blood_donation_1797585672105.jpg', caption: 'Donor screening and nurse-assisted collection' },
        ],
        event_date: '2026-12-26',
        event_time: '08:00 AM - 03:00 PM',
        venue: 'Kirtipur Central Campus Quadrangle',
        province_id: 'prov-3',
        district_id: 'dist-ktm',
        municipality_id: 'mun-kir',
        organizer: 'Laxmi Blood Connect & Youth Medical Circle',
        supporting_partners: 'National Blood Transfusion Center, Kirtipur Health Post',
        campaign_results: 'Registration open for 200+ expected voluntary donors.',
        total_participants: 64,
        blood_units_collected: 0,
        units_verified: false,
        status: 'upcoming',
        is_published: true,
        created_at: ts,
      },
      {
        id: 'camp-2',
        title: 'Bagmati Hospital Reserve Replenishment Week',
        description: 'Multi-ward community camp currently collecting screened whole blood units for emergency trauma and maternal care departments.',
        cover_image: '/src/assets/images/hero_blood_donation_1797585672105.jpg',
        gallery: [
          { id: 'cg-3', image_url: '/src/assets/images/hero_blood_donation_1797585672105.jpg', caption: 'Morning donor check-in in Kathmandu' },
        ],
        event_date: '2026-12-18',
        event_time: '09:00 AM - 04:00 PM',
        venue: 'Malangwa Civic Hall, Sarlahi',
        province_id: 'prov-2',
        district_id: 'dist-sar',
        municipality_id: 'mun-mal',
        organizer: 'Laxmi Blood Connects (LBC Nepal)',
        supporting_partners: 'Nepal Clinical Lab Association',
        campaign_results: 'Active collection underway with certified phlebotomy team.',
        total_participants: 112,
        blood_units_collected: 89,
        units_verified: true,
        status: 'ongoing',
        is_published: true,
        created_at: ts,
      },
      {
        id: 'camp-3',
        title: 'Pokhara Autumn Lifesaver Camp',
        description: 'Completed regional blood drive in Kaski District delivering verified units directly to Western Regional Hospital blood bank.',
        cover_image: '/src/assets/images/hospital_blood_center_1797585672584.jpg',
        gallery: [
          { id: 'cg-4', image_url: '/src/assets/images/hospital_blood_center_1797585672584.jpg', caption: 'Cold-chain storage handoff at regional lab' },
        ],
        event_date: '2026-10-14',
        event_time: '08:30 AM - 02:30 PM',
        venue: 'Prithvi Chowk Civic Grounds, Pokhara',
        province_id: 'prov-4',
        district_id: 'dist-kas',
        municipality_id: 'mun-pok',
        organizer: 'LBC Nepal Gandaki Chapter',
        supporting_partners: 'Pokhara Regional Blood Bank',
        campaign_results: '148 units screened, verified, and transferred to hospital cold storage.',
        total_participants: 185,
        blood_units_collected: 148,
        units_verified: true,
        status: 'completed',
        is_published: true,
        created_at: ts,
      },
    ],
    blog_categories: [
      { id: 'bcat-1', name: 'Blood Donation', slug: 'blood-donation' },
      { id: 'bcat-2', name: 'Health & Wellness', slug: 'health-wellness' },
      { id: 'bcat-3', name: 'Emergency & Safety', slug: 'emergency-safety' },
      { id: 'bcat-4', name: 'Community Stories', slug: 'community-stories' },
      { id: 'bcat-5', name: 'Awareness & Education', slug: 'awareness-education' },
      { id: 'bcat-6', name: 'Campaign Updates', slug: 'campaign-updates' },
      { id: 'bcat-other', name: 'Other', slug: 'other' },
    ],
    blogs: [
      {
        id: 'blog-1',
        author_id: null,
        author_name: 'Dr. Kamala Acharya',
        category_id: 'bcat-1',
        title: 'What Happens to Your Donated Unit: Screening, Separation, and Storage',
        slug: 'what-happens-to-your-donated-unit',
        cover_image: '/src/assets/images/blog_blood_science_1797585674387.jpg',
        excerpt: 'Understanding how one voluntary 350ml blood donation is tested, separated into components, and safely matched for three hospital patients.',
        content_html: '<p>Every voluntary blood donation undergoes rigorous laboratory screening before reaching a hospital bedside. Within hours of collection, certified technologists test blood group compatibility and screen for transfusion-transmissible infections.</p><h2>Component Separation</h2><p>Whole blood is commonly separated via centrifugation into packed red blood cells, fresh frozen plasma, and platelet concentrates—allowing a single donation to support trauma surgery, oncology care, and obstetric emergencies.</p><blockquote>Safe blood starts with voluntary, non-remunerated donors who maintain regular donation intervals and honest health histories.</blockquote><p>Always consult medical staff at the collection site for hemoglobin verification and post-donation hydration guidance.</p>',
        status: 'approved',
        published_at: '2026-11-28T09:00:00.000Z',
        created_at: ts,
      },
      {
        id: 'blog-2',
        author_id: null,
        author_name: 'Bikram KC',
        category_id: 'bcat-4',
        title: 'Coordinating Rare Negative Blood Requests During Mountain Travel Emergencies',
        slug: 'coordinating-rare-negative-blood-requests',
        cover_image: '/src/assets/images/campaign_community_drive_1797585672551.jpg',
        excerpt: 'How regional hospital directories and verified donor registries reduce critical dispatch delays across provinces.',
        content_html: '<p>When a trauma patient requires O-negative or B-negative blood outside major urban hubs, families often lose precious hours calling fragmented phone lists. Structured province-to-ward directories help emergency coordinators identify nearby verified blood banks and willing donors swiftly.</p><h3>Essential Steps for Families</h3><ul><li>Confirm the exact blood group, component type, and cross-match requisition slip from the attending hospital.</li><li>Contact the nearest regional blood bank first before mobilizing individual replacement donors.</li><li>Verify ambulance cold-chain transport protocols if transferring units between districts.</li></ul>',
        status: 'approved',
        published_at: '2026-12-05T11:30:00.000Z',
        created_at: ts,
      },
    ],
    organization_payment_settings: {
      id: 'org-pay-1',
      organization_name: 'Laxmi Blood Connects (LBC Nepal)',
      qr_code_url: '',
      bank_name: 'Nepal Rastra Partner Bank Ltd.',
      account_name: 'Laxmi Blood Connects Humanitarian Trust',
      account_number: '0140098765432101',
      branch: '',
      payment_instructions: 'Scan the official LBC Nepal QR code or transfer directly to our trust bank account. After completing your transfer, submit the transaction reference number and receipt image below for manual admin verification.',
      donation_purpose: 'Funds mobile blood camp medical supplies, insulated blood transport coolers, 24/7 emergency coordination, and direct patient assistance.',
      donation_info: 'Every receipt is manually reviewed and verified by an LBC Nepal finance administrator. No automated payment claims are made prior to verification.',
      qr_items: [
        {
          id: 'qr-1',
          label: 'Primary Bank QR',
          qr_code_url: '',
          bank_name: 'Nepal Rastra Partner Bank Ltd.',
          account_name: 'Laxmi Blood Connects Humanitarian Trust',
          account_number: '0140098765432101',
          payment_instructions: 'Scan the official LBC Nepal QR code or transfer directly to our trust bank account. After completing your transfer, submit the transaction reference number and receipt image below for manual admin verification.',
        },
      ],
      updated_at: ts,
    },
    donations: [
      {
        id: 'don-1',
        donor_name: 'Nabin Maharjan',
        phone: '+977-9841554433',
        email: 'nabin@example.org',
        amount: 5000,
        transaction_reference: 'ESW-8841209',
        payment_date: '2026-12-10',
        receipt_url: '',
        message: 'For winter blood camp cold-chain supplies.',
        status: 'verified',
        created_at: ts,
      },
      {
        id: 'don-2',
        donor_name: 'Ritu Basnet',
        phone: '+977-9808112299',
        email: '',
        amount: 2500,
        transaction_reference: 'FONE-449012',
        payment_date: '2026-12-15',
        receipt_url: '',
        message: 'In support of emergency ambulance fuel fund.',
        status: 'verified',
        created_at: ts,
      },
    ],
    beneficiary_applications: [
      {
        id: 'ben-1',
        full_name: 'Sita Maya Tamang',
        public_display_name: 'Sita Maya T. (Sindhupalchok)',
        case_title: 'Thalassemia Monthly Transfusion & Chelation Support',
        contact_number: '+977-9849000111',
        email: 'sita.family@example.org',
        province_id: 'prov-3',
        district_id: 'dist-ktm',
        municipality_id: 'mun-ktm',
        address: 'Jorpati, Kathmandu',
        reason_for_assistance: 'Chronic pediatric hematology treatment and transfusion co-pay',
        required_amount: 120000,
        collected_amount: 78500,
        detailed_description: 'Supporting ongoing monthly blood filtration sets, diagnostic CBC monitoring, and iron-chelation medication for an 8-year-old thalassemia patient receiving care in Kathmandu.',
        medical_document_url: '',
        applicant_photo_url: '/src/assets/images/donor_community_avatar_1797585674080.jpg',
        bank_details: 'Verified Medical Escrow — Hospital Billing Desk',
        private_qr_url: '',
        status: 'approved',
        is_public: true,
        created_at: ts,
      },
      {
        id: 'ben-2',
        full_name: 'Dinesh BK',
        public_display_name: 'Dinesh B. (Kaski)',
        case_title: 'Emergency Orthopedic Trauma & Blood Replacement Recovery',
        contact_number: '+977-9856000222',
        email: '',
        province_id: 'prov-4',
        district_id: 'dist-kas',
        municipality_id: 'mun-pok',
        address: 'Hemja, Pokhara',
        reason_for_assistance: 'Post-accident surgical blood component & ICU support',
        required_amount: 85000,
        collected_amount: 42000,
        detailed_description: 'Assistance covering ICU recovery fees and specialized cross-matched blood units following a highway construction injury in Kaski district.',
        medical_document_url: '',
        applicant_photo_url: '',
        bank_details: 'Verified Family Account — Pokhara',
        private_qr_url: '',
        status: 'approved',
        is_public: true,
        created_at: ts,
      },
    ],
    beneficiary_donations: [],
    partner_organizations: [
      {
        id: 'part-1',
        name: 'Nepal Clinical Pathology Alliance',
        logo_url: '',
        description: 'Provides laboratory cross-matching oversight and volunteer technician training for regional blood camps.',
        website: 'https://example.org',
        contact_info: 'partners@laxmibloodconnect.org',
        partnership_category: 'Medical & Diagnostic',
        display_order: 1,
        is_published: true,
      },
      {
        id: 'part-2',
        name: 'Himalayan Youth Civic Forum',
        logo_url: '',
        description: 'Mobilizes university student volunteers across Bagmati and Gandaki provinces for quarterly blood drives.',
        website: 'https://example.org',
        contact_info: 'youth@laxmibloodconnect.org',
        partnership_category: 'Community Mobilization',
        display_order: 2,
        is_published: true,
      },
      {
        id: 'part-3',
        name: 'Valley Emergency Transport Collective',
        logo_url: '',
        description: 'Coordinates rapid inter-hospital ambulance transfers and insulated blood carrier logistics.',
        website: 'https://example.org',
        contact_info: 'logistics@laxmibloodconnect.org',
        partnership_category: 'Emergency Logistics',
        display_order: 3,
        is_published: true,
      },
    ],
    team_members: [
      {
        id: 'team-1',
        full_name: 'Dr. Laxmi Narayan Poudel',
        profile_image: '/src/assets/images/team_director_portrait_1797585671221.jpg',
        designation: 'Founder & Medical Director',
        team_category: 'core',
        description: 'Hematology advisor overseeing clinical compliance, donor safety protocols, and hospital partnerships.',
        social_links: { linkedin: 'https://linkedin.com', email: 'director@laxmibloodconnect.org' },
        display_order: 1,
        is_active: true,
      },
      {
        id: 'team-2',
        full_name: 'Sunita Rana Magar',
        profile_image: '/src/assets/images/donor_community_avatar_1797585674080.jpg',
        designation: 'Head of Emergency Dispatch & Donor Relations',
        team_category: 'executive',
        description: 'Coordinates 24/7 urgent blood request verification and province-wide donor mobilization.',
        social_links: { email: 'dispatch@laxmibloodconnect.org' },
        display_order: 2,
        is_active: true,
      },
      {
        id: 'team-3',
        full_name: 'Dipendra Joshi',
        profile_image: '',
        designation: 'Humanitarian Relief & Finance Verification Lead',
        team_category: 'executive',
        description: 'Audits beneficiary medical documentation and manually verifies public donation receipts.',
        social_links: { email: 'finance@laxmibloodconnect.org' },
        display_order: 3,
        is_active: true,
      },
      {
        id: 'team-4',
        full_name: 'Aarav Bhattarai',
        profile_image: '',
        designation: 'Provincial Campus Volunteer Coordinator',
        team_category: 'volunteer',
        description: 'Leads student volunteer orientation and mobile blood camp logistics.',
        social_links: {},
        display_order: 4,
        is_active: true,
      },
    ],
    feedback: [
      {
        id: 'fb-1',
        name: 'Kiran Gautam',
        email: 'kiran@example.org',
        category: 'Donor Directory',
        rating: 5,
        message: 'Found an O-positive donor near Patan Hospital within 25 minutes during our family emergency.',
        status: 'reviewed',
        created_at: ts,
      },
    ],
    notifications: [],
    site_settings: {
      emergency_banner: {
        enabled: false,
        message: '',
        cta_text: 'Find Donors Now',
        cta_link: '/donors',
      },
      hero: {
        headline: 'Every Drop Connects a Life Across Nepal.',
        subheadline: 'Laxmi Blood Connect unites voluntary blood donors, verified hospitals, emergency ambulances, and community fundraising into one transparent humanitarian network.',
        primary_cta: 'Find Blood Now',
        secondary_cta: 'Become a Donor',
      },
      about: {
        title: 'About Laxmi Blood Connects (LBC Nepal)',
        summary: 'Founded to eliminate preventable delays in emergency blood access, LBC Nepal coordinates voluntary donor registries, hospital blood banks, and verified humanitarian medical assistance across all seven provinces.',
        mission: 'To build a transparent, zero-cost, rapid-response blood donor and medical assistance network accessible to every family.',
        vision: 'A Nepal where no patient waits in crisis for safe, screened blood or urgent humanitarian support.',
      },
      contact: {
        email: 'contact@laxmibloodconnect.org',
        phone: '+977 980-1676007',
        secondary_phone: '+977 970-9030500',
        emergency_hotline: '+977 980-1676007',
        address: 'Malangwa, Sarlahi, Nepal, 45800',
        hours: '24/7 Emergency Coordination Desk',
      },
      terms_conditions: {
        title: 'Terms, Conditions & Official Regulations',
        summary:
          'Guidelines for voluntary blood donation, emergency blood coordination, privacy protection, and fundraising transparency.',
        pdf_url: '',
        pdf_title: 'Official Laws & Regulations (PDF)',
        pdf_file_name: '',
        effective_date: '',
        custom_notes: '',
        updated_at: ts,
      },
    },
    visitors_count: 0,
    visitors_real_tracked: false,
    visitors_reset_v2: true,
    email_notifications: [],
    hero_slides: [],
    gallery_photos: [],
    admin_activity_logs: [],
    file_registry: {},
  };
}

function loadDb(): LbcDatabase {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOAD_ROOT, { recursive: true });
  if (!fs.existsSync(DB_FILE)) {
    const initial = createInitialDb();
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  const raw = fs.readFileSync(DB_FILE, 'utf8');
  const parsed = JSON.parse(raw) as LbcDatabase;

  // Migrate legacy Kathmandu/Putalisadak contact defaults and ensure Sarlahi/Malangwa + visitor count exist
  let changed = false;
  if (parsed.site_settings?.contact) {
    const c = parsed.site_settings.contact;
    if (String(c.address || '').includes('Putalisadak')) {
      c.address = 'Malangwa, Sarlahi, Nepal, 45800';
      changed = true;
    }
    if (c.phone === '+977-01-4428910' || c.phone === '+977 970-9030500') {
      c.phone = '+977 980-1676007';
      c.secondary_phone = '+977 970-9030500';
      changed = true;
    }
    if (!c.secondary_phone) {
      c.secondary_phone = '+977 970-9030500';
      changed = true;
    }
    if (!c.emergency_hotline || String(c.emergency_hotline).includes('102') || c.emergency_hotline === '+977 970-9030500') {
      c.emergency_hotline = '+977 980-1676007';
      changed = true;
    }
  }
  if (!Array.isArray(parsed.email_notifications)) {
    parsed.email_notifications = [];
    changed = true;
  }
  if (!Array.isArray(parsed.hero_slides)) {
    parsed.hero_slides = [];
    changed = true;
  } else {
    const cleanedSlides = parsed.hero_slides.filter(
      (s) => !String(s?.image_url || '').trim().startsWith('/src/assets/images/')
    );
    if (cleanedSlides.length !== parsed.hero_slides.length) {
      parsed.hero_slides = cleanedSlides;
      changed = true;
    }
  }
  if (!Array.isArray(parsed.gallery_photos)) {
    parsed.gallery_photos = [];
    changed = true;
  }
  for (const amb of parsed.ambulance_services || []) {
    if (String(amb.contact_number || '').trim() === '102') {
      amb.contact_number = '+977 970-9030500';
      amb.provider_name = String(amb.provider_name || '').replace(/\s*\(102\)\s*/g, '').trim() || 'Nepal Ambulance Service';
      changed = true;
    }
  }
  if (parsed.organization_payment_settings) {
    const pay = parsed.organization_payment_settings;
    if (pay.branch) {
      pay.branch = '';
      changed = true;
    }
    if (String(pay.organization_name || '').includes('(LBC)')) {
      pay.organization_name = 'Laxmi Blood Connects (LBC Nepal)';
      changed = true;
    }
    if (typeof pay.payment_instructions === 'string' && /\bLBC\b(?!\s+Nepal)/.test(pay.payment_instructions)) {
      pay.payment_instructions = pay.payment_instructions.replace(/\bLBC\b(?!\s+Nepal)/g, 'LBC Nepal');
      changed = true;
    }
    if (typeof pay.donation_info === 'string' && /\bLBC\b(?!\s+Nepal)/.test(pay.donation_info)) {
      pay.donation_info = pay.donation_info.replace(/\bLBC\b(?!\s+Nepal)/g, 'LBC Nepal');
      changed = true;
    }
  }
  if (parsed.site_settings?.about) {
    const about = parsed.site_settings.about;
    if (typeof about.title === 'string' && /\bLBC\b(?!\s+Nepal)/.test(about.title)) {
      about.title = about.title.replace(/\bLBC\b(?!\s+Nepal)/g, 'LBC Nepal');
      changed = true;
    }
    if (typeof about.summary === 'string' && /\bLBC\b(?!\s+Nepal)/.test(about.summary)) {
      about.summary = about.summary.replace(/\bLBC\b(?!\s+Nepal)/g, 'LBC Nepal');
      changed = true;
    }
  }
  const legacyCamp = (parsed.campaigns || []).find((c) => String(c.venue || '').includes('Putalisadak'));
  if (legacyCamp) {
    legacyCamp.venue = 'Malangwa Civic Hall, Sarlahi';
    legacyCamp.province_id = 'prov-2';
    legacyCamp.district_id = 'dist-sar';
    legacyCamp.municipality_id = 'mun-mal';
    changed = true;
  }
  if (parsed.districts && !parsed.districts.some((d) => d.id === 'dist-sar')) {
    parsed.districts.push({ id: 'dist-sar', province_id: 'prov-2', name: 'Sarlahi', is_active: true });
    changed = true;
  }
  if (parsed.municipalities && !parsed.municipalities.some((m) => m.id === 'mun-mal')) {
    parsed.municipalities.push({
      id: 'mun-mal',
      district_id: 'dist-sar',
      name: 'Malangwa Municipality',
      municipality_type: 'Municipality',
      is_active: true,
    });
    for (let w = 1; w <= 10; w += 1) {
      parsed.wards.push({
        id: `ward-mun-mal-${w}`,
        municipality_id: 'mun-mal',
        ward_number: w,
        name: `Ward ${w}`,
        is_active: true,
      });
    }
    changed = true;
  }
  if (!parsed.visitors_reset_v2) {
    parsed.visitors_count = 0;
    parsed.visitors_real_tracked = false;
    parsed.visitors_reset_v2 = true;
    changed = true;
  }
  if (parsed.site_settings?.emergency_banner) {
    const eb = parsed.site_settings.emergency_banner;
    if (String(eb.message || '').startsWith('Urgent need for O-')) {
      eb.enabled = false;
      eb.message = '';
      changed = true;
    }
  }
  if (!parsed.dummy_blood_donor_cleared_v1) {
    const legacyDonorIds = new Set(['donor-1', 'donor-2', 'donor-3', 'donor-4']);
    const legacyReqIds = new Set(['req-1', 'req-2']);
    const beforeDonors = (parsed.donors || []).length;
    const beforeReqs = (parsed.blood_requests || []).length;
    parsed.donors = (parsed.donors || []).filter((d) => !legacyDonorIds.has(String(d.id || '')));
    parsed.blood_requests = (parsed.blood_requests || []).filter((r) => !legacyReqIds.has(String(r.id || '')));
    parsed.dummy_blood_donor_cleared_v1 = true;
    if (parsed.donors.length !== beforeDonors || parsed.blood_requests.length !== beforeReqs) {
      console.log(
        `Cleaned starter dummy records: donors ${beforeDonors} -> ${parsed.donors.length}, blood_requests ${beforeReqs} -> ${parsed.blood_requests.length}`
      );
    }
    changed = true;
  }
  // Merge complete official Nepal 7 provinces, 77 districts, and 753 local levels while preserving admin-added records
  try {
    const official = loadOfficialNepalLocations();
    const provMap = new Map((parsed.provinces || []).map((p) => [p.id, p]));
    for (const p of official.provinces) {
      const existing = provMap.get(p.id);
      if (!existing) {
        parsed.provinces.push(p);
        changed = true;
      } else if (existing.name !== p.name) {
        existing.name = p.name;
        changed = true;
      }
    }
    const distIds = new Set((parsed.districts || []).map((d) => d.id));
    for (const d of official.districts) {
      if (!distIds.has(d.id)) {
        parsed.districts.push(d);
        changed = true;
      }
    }
    const munIds = new Set((parsed.municipalities || []).map((m) => m.id));
    for (const m of official.municipalities) {
      if (!munIds.has(m.id)) {
        parsed.municipalities.push(m);
        changed = true;
      }
    }
  } catch (err) {
    console.warn('Could not merge official Nepal locations:', err);
  }
  // Merge verified Nepal hospitals, blood banks & NRCS Red Cross centers while preserving admin-added records
  try {
    const verified = loadVerifiedNepalFacilities();
    if (!Array.isArray(parsed.hospitals)) parsed.hospitals = [];
    if (!Array.isArray(parsed.blood_banks)) parsed.blood_banks = [];
    const legacyHospIds = new Set(['hosp-1', 'hosp-2', 'hosp-3']);
    const legacyBbIds = new Set(['bb-1', 'bb-2']);
    const hospBefore = parsed.hospitals.length;
    parsed.hospitals = parsed.hospitals.filter((h) => !legacyHospIds.has(String(h.id || '')));
    if (parsed.hospitals.length !== hospBefore) changed = true;
    const bbBefore = parsed.blood_banks.length;
    parsed.blood_banks = parsed.blood_banks.filter((b) => !legacyBbIds.has(String(b.id || '')));
    if (parsed.blood_banks.length !== bbBefore) changed = true;

    const hospNames = new Set(parsed.hospitals.map((h) => normalizeFacilityKey(h.name)));
    for (const h of verified.hospitals) {
      const k = normalizeFacilityKey(h.name);
      if (k && !hospNames.has(k)) {
        parsed.hospitals.push(h);
        hospNames.add(k);
        changed = true;
      }
    }
    const bbNames = new Set(parsed.blood_banks.map((b) => normalizeFacilityKey(b.name)));
    for (const b of verified.blood_banks) {
      const k = normalizeFacilityKey(b.name);
      if (k && !bbNames.has(k)) {
        parsed.blood_banks.push(b);
        bbNames.add(k);
        changed = true;
      }
    }
  } catch (err) {
    console.warn('Could not merge verified Nepal facilities:', err);
  }
  if (changed) {
    fs.writeFileSync(DB_FILE, JSON.stringify(parsed, null, 2), 'utf8');
  }
  return parsed;
}

let db: LbcDatabase = loadDb();

interface CachedPayload {
  raw: string;
  gzip: Buffer;
}

let cachedLocationsPayload: CachedPayload | null = null;
let cachedHomepagePayload: CachedPayload | null = null;
let writeTimer: ReturnType<typeof setTimeout> | null = null;

function invalidateResponseCaches(): void {
  cachedLocationsPayload = null;
  cachedHomepagePayload = null;
}

function buildCachedPayload(data: unknown): CachedPayload {
  const raw = JSON.stringify(data);
  return { raw, gzip: zlib.gzipSync(raw) };
}

function sendCachedPayload(req: Request, res: Response, payload: CachedPayload, cacheControl: string): void {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', cacheControl);
  res.setHeader('Vary', 'Accept-Encoding');
  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  if (acceptEncoding.includes('gzip')) {
    res.setHeader('Content-Encoding', 'gzip');
    res.send(payload.gzip);
    return;
  }
  res.send(payload.raw);
}

function computeBloodRequestSummary() {
  let pending = 0;
  let verified = 0;
  let raw_fulfilled = 0;
  let cancelled = 0;
  for (const r of db.blood_requests) {
    if (r.status === 'fulfilled') raw_fulfilled += 1;
    else if (r.status === 'verified') verified += 1;
    else if (r.status === 'cancelled') cancelled += 1;
    else pending += 1;
  }
  const open_pending = pending + verified;
  const cfg = (db.site_settings as any)?.impact_counters || {};
  const base_cases_solved = Math.max(0, Number(cfg.base_cases_solved || 0) || 0);
  const base_campaigns = Math.max(0, Number(cfg.base_campaigns || 0) || 0);
  const raw_campaigns = db.campaigns.filter((c) => c.is_published).length;
  const rawMobilized = (db.site_settings as any)?.total_mobilized;
  const total_mobilized = (() => {
    if (rawMobilized === null || rawMobilized === undefined) return '0';
    if (typeof rawMobilized === 'object') {
      const candidate = rawMobilized.value !== undefined ? rawMobilized.value : rawMobilized.count;
      return String(candidate ?? '0').trim() || '0';
    }
    return String(rawMobilized).trim() || '0';
  })();
  const fulfilled = base_cases_solved + raw_fulfilled;
  return {
    pending,
    verified,
    open_pending,
    fulfilled,
    raw_fulfilled,
    cancelled,
    total_handled: open_pending + fulfilled,
    raw_campaigns,
    total_campaigns: base_campaigns + raw_campaigns,
    base_campaigns,
    base_cases_solved,
    total_mobilized,
  };
}

function saveDb(): void {
  invalidateResponseCaches();
  if (writeTimer) clearTimeout(writeTimer);
  writeTimer = setTimeout(() => {
    writeTimer = null;
    fs.writeFile(DB_FILE, JSON.stringify(db, null, 2), 'utf8', (err) => {
      if (err) console.error('Failed to persist lbc-store.json:', err);
    });
  }, 60);
}

function enrichLocation<T extends Record<string, any>>(item: T): T & { province_name?: string; district_name?: string; municipality_name?: string } {
  const province = db.provinces.find((p) => p.id === item.province_id);
  const district = db.districts.find((d) => d.id === item.district_id);
  const municipality = db.municipalities.find((m) => m.id === item.municipality_id);
  return {
    ...item,
    province_name: province?.name || item.province_name || '',
    district_name: district?.name || item.district_name || '',
    municipality_name: municipality?.name || item.municipality_name || '',
  };
}

function computeDonorEligibility(lastDonationDate?: string, storedAvailability?: string) {
  let nextEligibleIso: string | null = null;
  let inRecovery = false;
  if (lastDonationDate) {
    const parsed = new Date(lastDonationDate);
    if (!Number.isNaN(parsed.getTime())) {
      const eligible = new Date(parsed.getTime());
      eligible.setMonth(eligible.getMonth() + 3);
      nextEligibleIso = eligible.toISOString().slice(0, 10);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const eligibleDay = new Date(eligible.getTime());
      eligibleDay.setHours(0, 0, 0, 0);
      if (today.getTime() < eligibleDay.getTime()) {
        inRecovery = true;
      }
    }
  }
  let availability = storedAvailability || 'available';
  if (availability !== 'unavailable') {
    if (inRecovery) {
      availability = 'recently_donated';
    } else if (availability === 'recently_donated' && lastDonationDate) {
      availability = 'available';
    }
  }
  return { availability, next_eligible_date: inRecovery ? nextEligibleIso : null };
}

function sanitizePublicDonor(d: Record<string, any>) {
  const eligibility = computeDonorEligibility(d.last_donation_date, d.availability);
  const showPhone = d.show_phone_publicly !== false;
  const enriched = enrichLocation({
    id: d.id,
    full_name: d.full_name,
    profile_image: d.profile_image || '',
    age: d.age,
    blood_group: d.blood_group,
    phone: showPhone ? d.phone || null : null,
    email: d.show_email_publicly ? d.email : null,
    province_id: d.province_id,
    district_id: d.district_id,
    municipality_id: d.municipality_id,
    ward_id: d.ward_id,
    address: d.address,
    permanent_address: d.permanent_address || d.address,
    temporary_same_as_permanent: d.temporary_same_as_permanent !== false,
    temporary_province_id: d.temporary_province_id,
    temporary_district_id: d.temporary_district_id,
    temporary_municipality_id: d.temporary_municipality_id,
    temporary_ward_id: d.temporary_ward_id,
    temporary_address: d.temporary_address || '',
    last_donation_date: d.last_donation_date,
    next_eligible_date: eligibility.next_eligible_date,
    availability: eligibility.availability,
    description: d.description,
    public_display_consent: Boolean(d.public_display_consent),
    show_phone_publicly: showPhone,
    show_email_publicly: Boolean(d.show_email_publicly),
    is_verified: Boolean(d.is_verified),
    is_featured: Boolean(d.is_featured),
    total_donations: Number(d.total_donations || 0),
    created_at: d.created_at,
  });
  const tempProv = d.temporary_province_id
    ? db.provinces.find((p) => p.id === d.temporary_province_id)?.name
    : undefined;
  const tempDist = d.temporary_district_id
    ? db.districts.find((x) => x.id === d.temporary_district_id)?.name
    : undefined;
  const tempMun = d.temporary_municipality_id
    ? db.municipalities.find((m) => m.id === d.temporary_municipality_id)?.name
    : undefined;
  return {
    ...enriched,
    temporary_province_name: tempProv,
    temporary_district_name: tempDist,
    temporary_municipality_name: tempMun,
  };
}

function sanitizePublicBeneficiary(b: Record<string, any>) {
  return enrichLocation({
    id: b.id,
    full_name: b.public_display_name || b.full_name,
    public_display_name: b.public_display_name || b.full_name,
    case_title: b.case_title,
    province_id: b.province_id,
    district_id: b.district_id,
    municipality_id: b.municipality_id,
    address: b.address || '',
    reason_for_assistance: b.reason_for_assistance,
    required_amount: Number(b.required_amount || 0),
    collected_amount: Number(b.collected_amount || 0),
    detailed_description: b.detailed_description,
    applicant_photo_url: b.applicant_photo_url || '',
    medical_document_url: b.medical_document_url || '',
    private_qr_url: b.private_qr_url || '',
    additional_photos: Array.isArray(b.additional_photos) ? b.additional_photos : [],
    video_url: b.video_url || '',
    bank_details: b.bank_details || '',
    status: b.status,
    is_public: Boolean(b.is_public),
    created_at: b.created_at,
  });
}

function publicUserShape(u: StoredUser) {
  const eligibility = computeDonorEligibility(u.last_donation_date, u.availability);
  return {
    id: u.id,
    full_name: u.full_name,
    email: u.email,
    phone: u.phone || '',
    avatar_url: u.avatar_url || '',
    date_of_birth: u.date_of_birth || '',
    age: typeof u.age === 'number' ? u.age : undefined,
    nagrita_number: u.nagrita_number || '',
    blood_group: u.blood_group || '',
    province_id: u.province_id || u.permanent_province_id || '',
    district_id: u.district_id || u.permanent_district_id || '',
    municipality_id: u.municipality_id || u.permanent_municipality_id || '',
    ward_id: u.ward_id || u.permanent_ward_id || '',
    address: u.address || u.permanent_address || '',
    permanent_province_id: u.permanent_province_id || u.province_id || '',
    permanent_district_id: u.permanent_district_id || u.district_id || '',
    permanent_municipality_id: u.permanent_municipality_id || u.municipality_id || '',
    permanent_ward_id: u.permanent_ward_id || u.ward_id || '',
    permanent_address: u.permanent_address || u.address || '',
    temporary_same_as_permanent: u.temporary_same_as_permanent ?? true,
    temporary_province_id: u.temporary_province_id || '',
    temporary_district_id: u.temporary_district_id || '',
    temporary_municipality_id: u.temporary_municipality_id || '',
    temporary_ward_id: u.temporary_ward_id || '',
    temporary_address: u.temporary_address || '',
    has_donated_before: Boolean(u.has_donated_before),
    last_donation_date: u.last_donation_date || '',
    availability: eligibility.availability,
    bio: u.bio || '',
    role: u.role,
    is_active: u.is_active,
    created_at: u.created_at,
    updated_at: u.updated_at,
  };
}

function logAdminAction(admin: StoredUser, action: string, entityType: string, entityId?: string, details?: string) {
  db.admin_activity_logs.unshift({
    id: uuid(),
    admin_id: admin.id,
    admin_name: admin.full_name,
    admin_email: admin.email,
    admin_role: admin.role,
    action,
    entity_type: entityType,
    entity_id: entityId || '',
    details: details || '',
    created_at: nowIso(),
  });
  if (db.admin_activity_logs.length > 1000) {
    db.admin_activity_logs = db.admin_activity_logs.slice(0, 1000);
  }
}

function enrichSubmitter<T extends Record<string, any>>(record: T, userId?: string | null): T {
  if (!userId) return record;
  const user = db.users.find((u) => u.id === userId);
  if (!user) return record;
  return {
    ...record,
    submitted_by_name: user.full_name || '',
    submitted_by_email: user.email || '',
    submitted_by_phone: user.phone || '',
  };
}

function enrichActivityLog(log: Record<string, any>) {
  const actor = log.admin_id ? db.users.find((u) => u.id === log.admin_id) : undefined;
  return {
    ...log,
    admin_name: log.admin_name || actor?.full_name || 'Admin',
    admin_email: log.admin_email || actor?.email || '',
    admin_role: log.admin_role || actor?.role || 'admin',
  };
}

function notifyUser(userId: string | null | undefined, title: string, message: string, link?: string) {
  if (!userId) return;
  db.notifications.unshift({
    id: uuid(),
    user_id: userId,
    title,
    message,
    link: link || '/dashboard',
    is_read: false,
    created_at: nowIso(),
  });
}

function notifyAdmins(title: string, message: string, link?: string) {
  for (const u of db.users) {
    if (u.role === 'admin' || u.role === 'super_admin') {
      notifyUser(u.id, title, message, link || '/admin');
    }
  }
}

function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeSafeHttpUrlServer(raw: unknown): string {
  const val = String(raw ?? '').trim();
  if (!val) return '';
  try {
    const parsed = new URL(val);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

function sanitizePublicBloodRequest(r: Record<string, any>) {
  const {
    nagrita_number: _hiddenNagrita,
    requisition_photo_url: _hiddenSlip,
    admin_notes: _hiddenNotes,
    user_id: _hiddenUserId,
    ...safeRest
  } = r;
  return enrichLocation(safeRest);
}

function sanitizePublicBlog(b: Record<string, any>) {
  const { admin_notes: _hiddenNotes, author_id: _hiddenAuthorId, ...safeRest } = b;
  const custom = typeof b.custom_category === 'string' ? b.custom_category.trim() : '';
  return {
    ...safeRest,
    category_name: custom || db.blog_categories.find((c) => c.id === b.category_id)?.name || 'General',
  };
}

const IMMUTABLE_PATCH_KEYS = new Set([
  'id',
  'created_at',
  'password_hash',
  'role',
  '__proto__',
  'constructor',
  'prototype',
]);

function stripUnsafePatchKeys(raw: unknown): Record<string, any> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, any> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (IMMUTABLE_PATCH_KEYS.has(key)) continue;
    out[key] = value;
  }
  return out;
}

function isSafeImageOrPathServer(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  const val = raw.trim();
  if (!val) return true;
  if (val.length > 2048 || val.startsWith('//') || /[\r\n\0\\]/.test(val)) return false;
  if (val.startsWith('/')) return true;
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function hasValidMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (mimeType === 'image/jpeg') {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (mimeType === 'image/webp') {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (mimeType === 'application/pdf') {
    return buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-';
  }
  if (mimeType === 'image/gif') {
    const hdr = buffer.subarray(0, 6).toString('ascii');
    return buffer.length >= 6 && (hdr === 'GIF87a' || hdr === 'GIF89a');
  }
  if (mimeType === 'image/bmp') {
    return buffer.length >= 2 && buffer[0] === 0x42 && buffer[1] === 0x4d;
  }
  if (mimeType === 'image/tiff') {
    return (
      buffer.length >= 4 &&
      ((buffer[0] === 0x49 && buffer[1] === 0x49 && buffer[2] === 0x2a && buffer[3] === 0x00) ||
        (buffer[0] === 0x4d && buffer[1] === 0x4d && buffer[2] === 0x00 && buffer[3] === 0x2a))
    );
  }
  if (mimeType === 'image/avif') {
    return buffer.length >= 12 && buffer.subarray(4, 8).toString('ascii') === 'ftyp';
  }
  if (mimeType === 'image/svg+xml') {
    const head = buffer.subarray(0, 512).toString('utf8').toLowerCase();
    return head.includes('<svg') && !head.includes('<script');
  }
  return false;
}

const authAttempts = new Map<string, { count: number; resetAt: number }>();

function checkAuthRateLimit(req: Request, res: Response, maxAttempts = 20, windowMs = 15 * 60 * 1000): boolean {
  const key = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const entry = authAttempts.get(key);
  if (!entry || entry.resetAt <= now) {
    authAttempts.set(key, { count: 1, resetAt: now + windowMs });
    if (authAttempts.size > 1000) {
      for (const [k, v] of authAttempts.entries()) {
        if (v.resetAt <= now) authAttempts.delete(k);
      }
    }
    return true;
  }
  if (entry.count >= maxAttempts) {
    res.status(429).json({ error: 'Too many attempts. Please wait a few minutes and try again.' });
    return false;
  }
  entry.count += 1;
  return true;
}

function isSmtpConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

function getOrgNotificationEmail(): string {
  return (
    process.env.NOTIFICATION_EMAIL ||
    db.site_settings?.contact?.email ||
    'contact@laxmibloodconnect.org'
  ).trim();
}

function isValidEmailAddress(email?: string | null): boolean {
  return Boolean(email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()));
}

async function dispatchEmailNotification(opts: {
  eventType: 'donor_application' | 'blood_request' | 'donation' | 'beneficiary_application' | 'beneficiary_donation';
  subject: string;
  lines: string[];
  extraRecipients?: Array<string | undefined | null>;
}) {
  const recipientSet = new Set<string>();
  const orgEmail = getOrgNotificationEmail();
  if (isValidEmailAddress(orgEmail)) recipientSet.add(orgEmail);
  for (const u of db.users) {
    if ((u.role === 'admin' || u.role === 'super_admin') && isValidEmailAddress(u.email)) {
      recipientSet.add(u.email.trim());
    }
  }
  const recipients = Array.from(recipientSet);
  const submitterRecipients = Array.from(
    new Set(
      (opts.extraRecipients || [])
        .map((e) => String(e || '').trim())
        .filter((e) => isValidEmailAddress(e) && !recipientSet.has(e))
    )
  );

  const textBody = [
    'Laxmi Blood Connects (LBC Nepal) Notification',
    '-------------------------------------',
    ...opts.lines,
    '',
    'This is an automated alert from Laxmi Blood Connects.',
    `Contact: ${db.site_settings?.contact?.phone || '+977 980-1676007'} (Secondary: ${db.site_settings?.contact?.secondary_phone || '+977 970-9030500'})`,
  ].join('\n');

  const htmlBody = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #e5e7eb;border-radius:12px;">
      <h2 style="color:#A4161A;margin:0 0 12px;">Laxmi Blood Connects</h2>
      <p style="font-size:15px;font-weight:600;color:#252525;margin:0 0 16px;">${escapeHtml(opts.subject)}</p>
      <div style="background:#F8F9FA;padding:16px;border-radius:8px;font-size:14px;line-height:1.6;color:#252525;">
        ${opts.lines.map((line) => `<p style="margin:4px 0;">${escapeHtml(line)}</p>`).join('')}
      </div>
      <p style="font-size:12px;color:#6b7280;margin-top:16px;">
        Contact: ${escapeHtml(db.site_settings?.contact?.phone || '+977 980-1676007')} (Secondary: ${escapeHtml(db.site_settings?.contact?.secondary_phone || '+977 970-9030500')}) · ${escapeHtml(db.site_settings?.contact?.address || 'Malangwa, Sarlahi, Nepal, 45800')}
      </p>
    </div>
  `;

  const logEntry: Record<string, any> = {
    id: uuid(),
    event_type: opts.eventType,
    subject: opts.subject,
    recipients: [...recipients, ...submitterRecipients],
    body_preview: opts.lines.join(' | ').slice(0, 320),
    status: 'queued_unconfigured',
    created_at: nowIso(),
  };

  if (isSmtpConfigured()) {
    try {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: String(process.env.SMTP_SECURE || 'false') === 'true',
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });
      const fromAddress = process.env.SMTP_FROM || process.env.SMTP_USER;
      if (recipients.length > 0) {
        await transporter.sendMail({
          from: fromAddress,
          to: recipients.join(', '),
          subject: `[LBC Nepal Alert] ${opts.subject}`,
          text: textBody,
          html: htmlBody,
        });
      }
      for (const subEmail of submitterRecipients) {
        await transporter.sendMail({
          from: fromAddress,
          to: subEmail,
          subject: `[LBC Nepal Confirmation] ${opts.subject}`,
          text: textBody,
          html: htmlBody,
        });
      }
      logEntry.status = 'sent';
    } catch (err: any) {
      logEntry.status = 'failed';
      logEntry.error = String(err?.message || 'SMTP delivery failed');
    }
  }

  if (!Array.isArray(db.email_notifications)) db.email_notifications = [];
  db.email_notifications.unshift(logEntry);
  if (db.email_notifications.length > 200) {
    db.email_notifications = db.email_notifications.slice(0, 200);
  }
  saveDb();
}

interface AuthedRequest extends Request {
  currentUser?: StoredUser;
}

const supabaseTokenCache = new Map<string, { user: StoredUser; expiresAt: number }>();

function getSupabaseServerConfig(): { url: string; anonKey: string } | null {
  const url = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const anonKey = (process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '').trim();
  if (!url.startsWith('http') || anonKey.length <= 20) return null;
  return { url, anonKey };
}

async function verifySupabaseAccessToken(token: string): Promise<StoredUser | null> {
  const cfg = getSupabaseServerConfig();
  if (!cfg || token.length < 20) return null;

  const cacheKey = crypto.createHash('sha256').update(token).digest('hex');
  const now = Date.now();
  const cached = supabaseTokenCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return cached.user;
  }

  try {
    const headers = {
      apikey: cfg.anonKey,
      Authorization: `Bearer ${token}`,
    };
    const userRes = await fetch(`${cfg.url}/auth/v1/user`, {
      headers,
      signal: AbortSignal.timeout(6000),
    });
    if (!userRes.ok) return null;
    const sbUser = (await userRes.json()) as {
      id?: string;
      email?: string;
      user_metadata?: { full_name?: string; phone?: string };
      created_at?: string;
      updated_at?: string;
    };
    if (!sbUser?.id || !sbUser?.email) return null;

    const [roleRes, profileRes] = await Promise.all([
      fetch(`${cfg.url}/rest/v1/user_roles?user_id=eq.${encodeURIComponent(sbUser.id)}&select=role&limit=1`, {
        headers,
        signal: AbortSignal.timeout(6000),
      }),
      fetch(`${cfg.url}/rest/v1/profiles?id=eq.${encodeURIComponent(sbUser.id)}&select=id,full_name,email,phone,avatar_url,blood_group,nagrita_number,address,is_active,created_at,updated_at&limit=1`, {
        headers,
        signal: AbortSignal.timeout(6000),
      }),
    ]);

    let resolvedRole: UserRole = 'registered_user';
    if (roleRes.ok) {
      const roles = (await roleRes.json()) as Array<{ role?: string }>;
      const candidate = roles?.[0]?.role;
      if (candidate === 'super_admin' || candidate === 'admin' || candidate === 'registered_user') {
        resolvedRole = candidate;
      }
    }

    let profile: Record<string, any> | null = null;
    if (profileRes.ok) {
      const rows = (await profileRes.json()) as Array<Record<string, any>>;
      profile = rows?.[0] || null;
    }

    if (profile && profile.is_active === false) {
      return null;
    }

    const fallbackName =
      sbUser.user_metadata?.full_name ||
      sbUser.email.split('@')[0] ||
      'User';

    const verifiedUser: StoredUser = {
      id: sbUser.id,
      full_name: String(profile?.full_name || fallbackName),
      email: String(profile?.email || sbUser.email),
      phone: profile?.phone || sbUser.user_metadata?.phone || '',
      avatar_url: profile?.avatar_url || undefined,
      blood_group: profile?.blood_group || undefined,
      nagrita_number: profile?.nagrita_number || undefined,
      address: profile?.address || undefined,
      role: resolvedRole,
      is_active: true,
      password_hash: '',
      created_at: String(profile?.created_at || sbUser.created_at || nowIso()),
      updated_at: String(profile?.updated_at || sbUser.updated_at || nowIso()),
    };

    if (supabaseTokenCache.size > 500) {
      for (const [k, v] of supabaseTokenCache.entries()) {
        if (v.expiresAt <= now) supabaseTokenCache.delete(k);
      }
      if (supabaseTokenCache.size > 500) supabaseTokenCache.clear();
    }

    // Keep short TTL for non-admin tokens so role promotions take effect quickly.
    const ttlMs = resolvedRole === 'admin' || resolvedRole === 'super_admin' ? 60_000 : 10_000;
    supabaseTokenCache.set(cacheKey, { user: verifiedUser, expiresAt: now + ttlMs });
    return verifiedUser;
  } catch {
    return null;
  }
}

async function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization;
    if (header && header.startsWith('Bearer ')) {
      const token = header.slice(7).trim();
      const payload = verifyToken(token);
      if (payload) {
        const user = db.users.find((u) => u.id === payload.sub && u.is_active);
        if (user) req.currentUser = user;
      } else if (token.includes('.')) {
        const sbUser = await verifySupabaseAccessToken(token);
        if (sbUser) req.currentUser = sbUser;
      }
    }
  } catch {
    // Fail closed: leave req.currentUser undefined
  } finally {
    next();
  }
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.currentUser) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.currentUser) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  if (req.currentUser.role !== 'admin' && req.currentUser.role !== 'super_admin') {
    res.status(403).json({ error: 'Administrator privileges required' });
    return;
  }
  next();
}

function requireSuperAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.currentUser || req.currentUser.role !== 'super_admin') {
    res.status(403).json({ error: 'Super Admin privileges required' });
    return;
  }
  next();
}

function computeOverviewStats() {
  const verifiedOrgDonations = db.donations.filter((d) => d.status === 'verified');
  const verifiedBenDonations = db.beneficiary_donations.filter((d) => d.status === 'verified');
  const totalVerifiedAmount =
    verifiedOrgDonations.reduce((acc, d) => acc + Number(d.amount || 0), 0) +
    verifiedBenDonations.reduce((acc, d) => acc + Number(d.amount || 0), 0);

  return {
    totalUsers: db.users.length,
    totalDonors: db.donors.length,
    approvedDonors: db.donors.filter((d) => d.public_display_consent).length,
    pendingDonorApplications: db.donor_applications.filter((a) => a.status === 'pending' && !a.public_display_consent).length,
    totalBloodRequests: db.blood_requests.length,
    totalCampaigns: db.campaigns.length,
    completedCampaigns: db.campaigns.filter((c) => c.status === 'completed').length,
    ongoingCampaigns: db.campaigns.filter((c) => c.status === 'ongoing').length,
    upcomingCampaigns: db.campaigns.filter((c) => c.status === 'upcoming').length,
    totalVerifiedDonationsAmount: totalVerifiedAmount,
    totalVerifiedDonationsCount: verifiedOrgDonations.length + verifiedBenDonations.length,
    pendingReceiptVerifications:
      db.donations.filter((d) => d.status === 'pending_verification').length +
      db.beneficiary_donations.filter((d) => d.status === 'pending_verification').length,
    pendingBeneficiaryApplications: db.beneficiary_applications.filter((b) => b.status === 'pending' || b.status === 'under_review').length,
    pendingBlogSubmissions: db.blogs.filter((b) => b.status === 'pending').length,
    totalHospitals: db.hospitals.length,
    totalBloodBanks: db.blood_banks.length,
    totalAmbulances: db.ambulance_services.length,
  };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use((req, res, next) => {
    const isProd = process.env.NODE_ENV === 'production';
    const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
    const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
    const isLocalHost = /^(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$/i.test(rawHost);
    const isSafeHost = /^[A-Za-z0-9.-]+(:\d+)?$/.test(rawHost);

    if (isProd && forwardedProto === 'http' && isSafeHost && !isLocalHost) {
      const safePath = req.originalUrl.startsWith('/') && !req.originalUrl.startsWith('//') ? req.originalUrl : '/';
      res.redirect(301, `https://${rawHost}${safePath}`);
      return;
    }

    const isHttps = forwardedProto === 'https' || req.secure;
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=(self), payment=(), usb=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    res.setHeader('X-DNS-Prefetch-Control', 'off');

    if (isHttps || isProd) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
      res.setHeader(
        'Content-Security-Policy',
        [
          'upgrade-insecure-requests',
          "default-src 'self'",
          "base-uri 'self'",
          "object-src 'none'",
          isProd ? "script-src 'self' 'unsafe-inline'" : "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
          "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
          "font-src 'self' https://fonts.gstatic.com data:",
          "img-src 'self' https: data: blob:",
          "media-src 'self' https: data: blob:",
          isProd ? "connect-src 'self' https: wss:" : "connect-src 'self' https: wss: ws:",
          "worker-src 'self'",
          "manifest-src 'self'",
          "frame-src 'self' https://www.youtube.com https://player.vimeo.com https://www.google.com https://maps.google.com",
          "form-action 'self'",
        ].join('; ')
      );
    }
    next();
  });
  app.use(['/api/admin', '/api/auth', '/api/me'], (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.use(express.json({ limit: '12mb' }));
  app.use(optionalAuth);

  // ==========================================================================
  // AUTHENTICATION & ADMIN BOOTSTRAP
  // ==========================================================================
  app.get('/api/auth/admin-status', (_req, res) => {
    const hasSuperAdmin = db.users.some((u) => u.role === 'super_admin');
    const envPasscodeConfigured = Boolean(process.env.LBC_ADMIN_PASSCODE && process.env.LBC_ADMIN_PASSCODE.trim().length > 0);
    res.json({ hasSuperAdmin, envPasscodeConfigured });
  });

  app.post('/api/auth/claim-admin', (req, res) => {
    if (!checkAuthRateLimit(req, res, 10)) return;
    const hasSuperAdmin = db.users.some((u) => u.role === 'super_admin');
    const envPasscode = process.env.LBC_ADMIN_PASSCODE?.trim();
    if (hasSuperAdmin) {
      res.status(409).json({ error: 'An administrator account has already been claimed.' });
      return;
    }
    const { full_name, email, password, passcode } = req.body || {};
    if (envPasscode && passcode !== envPasscode) {
      res.status(403).json({ error: 'Configured administrator passcode did not match.' });
      return;
    }
    if (!full_name || !email || !password || String(password).length < 8) {
      res.status(400).json({ error: 'Full name, valid email, and password (8+ chars) are required.' });
      return;
    }
    const normalizedEmail = String(email).trim().toLowerCase();
    if (db.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }
    const ts = nowIso();
    const adminUser: StoredUser = {
      id: uuid(),
      full_name: String(full_name).trim(),
      email: normalizedEmail,
      phone: '',
      role: 'super_admin',
      is_active: true,
      password_hash: hashPassword(String(password)),
      created_at: ts,
      updated_at: ts,
    };
    db.users.push(adminUser);
    logAdminAction(adminUser, 'Claimed initial Super Admin account', 'user', adminUser.id);
    saveDb();
    const token = signToken({ sub: adminUser.id, exp: Date.now() + 1000 * 60 * 60 * 24 * 7 });
    res.status(201).json({ token, user: publicUserShape(adminUser) });
  });

  app.post('/api/auth/register', (req, res) => {
    if (!checkAuthRateLimit(req, res, 15)) return;
    const body = req.body || {};
    const { full_name, email, phone, password } = body;
    if (!full_name || !email || !password || String(password).length < 8) {
      res.status(400).json({ error: 'Name, email, and password (minimum 8 characters) are required.' });
      return;
    }
    const normalizedEmail = String(email).trim().toLowerCase();
    if (db.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }
    const tempSame = body.temporary_same_as_permanent !== false;
    const permProv = String(body.permanent_province_id || body.province_id || '').trim();
    const permDist = String(body.permanent_district_id || body.district_id || '').trim();
    const permMun = String(body.permanent_municipality_id || body.municipality_id || '').trim();
    const permWard = String(body.permanent_ward_id || body.ward_id || '').trim();
    const permAddr = String(body.permanent_address || body.address || '').trim();
    const hasDonated = Boolean(body.has_donated_before);
    const lastDonation = hasDonated ? String(body.last_donation_date || '').trim() : '';
    const eligibility = computeDonorEligibility(lastDonation, 'available');

    const rawAge = body.age;
    let parsedAge: number | null = null;
    if (rawAge !== undefined && rawAge !== null && rawAge !== '') {
      const n = Number(rawAge);
      if (!Number.isInteger(n) || n < 1 || n > 120) {
        res.status(400).json({ error: 'Age must be a whole number between 1 and 120.' });
        return;
      }
      parsedAge = n;
    }

    const ts = nowIso();
    const newUser: StoredUser = {
      id: uuid(),
      full_name: String(full_name).trim(),
      email: normalizedEmail,
      phone: phone ? String(phone).trim() : '',
      date_of_birth: body.date_of_birth ? String(body.date_of_birth).trim() : '',
      age: parsedAge,
      nagrita_number: body.nagrita_number ? String(body.nagrita_number).trim() : '',
      blood_group: body.blood_group ? String(body.blood_group).trim() : '',
      permanent_province_id: permProv,
      permanent_district_id: permDist,
      permanent_municipality_id: permMun,
      permanent_ward_id: permWard,
      permanent_address: permAddr,
      temporary_same_as_permanent: tempSame,
      temporary_province_id: tempSame ? permProv : String(body.temporary_province_id || '').trim(),
      temporary_district_id: tempSame ? permDist : String(body.temporary_district_id || '').trim(),
      temporary_municipality_id: tempSame ? permMun : String(body.temporary_municipality_id || '').trim(),
      temporary_ward_id: tempSame ? permWard : String(body.temporary_ward_id || '').trim(),
      temporary_address: tempSame ? permAddr : String(body.temporary_address || '').trim(),
      province_id: tempSame ? permProv : String(body.temporary_province_id || permProv).trim(),
      district_id: tempSame ? permDist : String(body.temporary_district_id || permDist).trim(),
      municipality_id: tempSame ? permMun : String(body.temporary_municipality_id || permMun).trim(),
      ward_id: tempSame ? permWard : String(body.temporary_ward_id || permWard).trim(),
      address: String(body.address || permAddr).trim(),
      has_donated_before: hasDonated,
      last_donation_date: lastDonation,
      availability: eligibility.availability,
      role: 'registered_user',
      is_active: true,
      password_hash: hashPassword(String(password)),
      created_at: ts,
      updated_at: ts,
    };
    db.users.push(newUser);
    notifyUser(newUser.id, 'Welcome to Laxmi Blood Connect', 'Your profile is saved. Whenever you click Donate Blood, your details will auto-fill automatically.');
    saveDb();
    const token = signToken({ sub: newUser.id, exp: Date.now() + 1000 * 60 * 60 * 24 * 7 });
    res.status(201).json({ token, user: publicUserShape(newUser) });
  });

  app.post('/api/auth/login', (req, res) => {
    if (!checkAuthRateLimit(req, res, 20)) return;
    const { email, password } = req.body || {};
    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }
    const normalizedEmail = String(email).trim().toLowerCase();
    const user = db.users.find((u) => u.email.toLowerCase() === normalizedEmail);
    if (!user || !verifyPassword(String(password), user.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    if (!user.is_active) {
      res.status(403).json({ error: 'This account has been deactivated by an administrator.' });
      return;
    }
    const token = signToken({ sub: user.id, exp: Date.now() + 1000 * 60 * 60 * 24 * 7 });
    res.json({ token, user: publicUserShape(user) });
  });

  app.post('/api/auth/developer-login', (req, res) => {
    if (!checkAuthRateLimit(req, res, 15)) return;
    const { email, password, required_role } = req.body || {};
    if (!email || !password) {
      res.status(400).json({ error: 'Administrator email and password are required.' });
      return;
    }
    const normalizedEmail = String(email).trim().toLowerCase();
    const user = db.users.find((u) => u.email.toLowerCase() === normalizedEmail);
    if (!user || !verifyPassword(String(password), user.password_hash)) {
      res.status(401).json({ error: 'Invalid administrator credentials.' });
      return;
    }
    if (!user.is_active) {
      res.status(403).json({ error: 'This account has been deactivated.' });
      return;
    }
    if (required_role === 'super_admin' && user.role !== 'super_admin') {
      res.status(403).json({ error: 'Access denied. Only Super Admin accounts can sign in through /lbc/superadmin.' });
      return;
    }
    if (required_role === 'admin' && user.role !== 'admin') {
      res.status(403).json({ error: 'Access denied. Only assigned Admin accounts can sign in through /lbc/admin.' });
      return;
    }
    if (user.role !== 'admin' && user.role !== 'super_admin') {
      res.status(403).json({ error: 'Access denied. Public user accounts cannot access the admin portal.' });
      return;
    }
    const token = signToken({ sub: user.id, exp: Date.now() + 1000 * 60 * 60 * 24 * 7 });
    res.json({ token, user: publicUserShape(user) });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: publicUserShape(req.currentUser!) });
  });

  app.patch('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const u = req.currentUser!;
    const allowedFields = [
      'full_name',
      'phone',
      'avatar_url',
      'date_of_birth',
      'nagrita_number',
      'blood_group',
      'province_id',
      'district_id',
      'municipality_id',
      'ward_id',
      'address',
      'permanent_province_id',
      'permanent_district_id',
      'permanent_municipality_id',
      'permanent_ward_id',
      'permanent_address',
      'temporary_same_as_permanent',
      'temporary_province_id',
      'temporary_district_id',
      'temporary_municipality_id',
      'temporary_ward_id',
      'temporary_address',
      'has_donated_before',
      'last_donation_date',
      'bio',
    ] as const;
    if (req.body?.avatar_url !== undefined && !isSafeImageOrPathServer(req.body.avatar_url)) {
      res.status(400).json({ error: 'Invalid avatar URL.' });
      return;
    }
    for (const key of allowedFields) {
      if (req.body[key] !== undefined) {
        (u as any)[key] = req.body[key];
      }
    }
    if (u.temporary_same_as_permanent) {
      u.temporary_province_id = u.permanent_province_id || u.province_id || '';
      u.temporary_district_id = u.permanent_district_id || u.district_id || '';
      u.temporary_municipality_id = u.permanent_municipality_id || u.municipality_id || '';
      u.temporary_ward_id = u.permanent_ward_id || u.ward_id || '';
      u.temporary_address = u.permanent_address || u.address || '';
    }
    if (u.has_donated_before === false) {
      u.last_donation_date = '';
    }
    const eligibility = computeDonorEligibility(u.last_donation_date, u.availability);
    u.availability = eligibility.availability;
    u.updated_at = nowIso();
    saveDb();
    res.json({ user: publicUserShape(u) });
  });

  app.post('/api/auth/change-password', requireAuth, (req: AuthedRequest, res) => {
    const { current_password, new_password } = req.body || {};
    if (!current_password || !new_password || String(new_password).length < 8) {
      res.status(400).json({ error: 'Current password and new password (8+ chars) are required.' });
      return;
    }
    const u = req.currentUser!;
    if (!verifyPassword(String(current_password), u.password_hash)) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }
    u.password_hash = hashPassword(String(new_password));
    u.updated_at = nowIso();
    saveDb();
    res.json({ ok: true });
  });

  // ==========================================================================
  // SECURE FILE UPLOAD & ACCESS CONTROL
  // ==========================================================================
  app.post('/api/upload', (req: AuthedRequest, res) => {
    const { bucket, mimeType, base64Data } = req.body || {};
    if (!bucket || (!PUBLIC_BUCKETS.has(bucket) && !PRIVATE_BUCKETS.has(bucket))) {
      res.status(400).json({ error: 'Invalid storage bucket specified.' });
      return;
    }
    const isPrivate = PRIVATE_BUCKETS.has(bucket);
    const isPolicyPdf = bucket === 'policy-documents';
    const isRichMediaBucket = bucket === 'organization-logos' || bucket === 'beneficiary-images';
    if (ADMIN_UPLOAD_BUCKETS.has(bucket)) {
      if (!req.currentUser || (req.currentUser.role !== 'admin' && req.currentUser.role !== 'super_admin')) {
        res.status(403).json({ error: 'Admin access required to upload files to this section.' });
        return;
      }
    }
    const allowedMap = isPolicyPdf
      ? ALLOWED_PDF_MIME
      : isRichMediaBucket
        ? ALLOWED_LOGO_MIME
        : isPrivate
          ? ALLOWED_DOC_MIME
          : ALLOWED_IMAGE_MIME;
    const ext = allowedMap.get(String(mimeType));
    if (!ext) {
      res.status(400).json({
        error: isPolicyPdf
          ? 'Only PDF files (application/pdf) are allowed in policy-documents.'
          : isRichMediaBucket
            ? 'Unsupported file type. Allowed: PNG, JPG, WebP, SVG, GIF, AVIF, BMP, TIFF, PDF.'
            : 'Unsupported file type. Allowed: JPG, PNG, WebP' + (isPrivate ? ', PDF' : ''),
      });
      return;
    }
    if (!base64Data || typeof base64Data !== 'string') {
      res.status(400).json({ error: 'Missing file content.' });
      return;
    }
    const cleanBase64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
    const buffer = Buffer.from(cleanBase64, 'base64');
    const maxBytes = isPolicyPdf ? 15 * 1024 * 1024 : 8 * 1024 * 1024;
    if (buffer.length === 0 || buffer.length > maxBytes) {
      res.status(400).json({ error: isPolicyPdf ? 'PDF size must be under 15 MB.' : 'File size must be under 8 MB.' });
      return;
    }
    if (!hasValidMagicBytes(buffer, String(mimeType))) {
      res.status(400).json({
        error: isPolicyPdf
          ? 'Uploaded file is not a valid PDF document.'
          : 'Uploaded file contents do not match the selected image or PDF format.',
      });
      return;
    }

    const bucketDir = path.resolve(UPLOAD_ROOT, bucket);
    if (!bucketDir.startsWith(UPLOAD_ROOT + path.sep)) {
      res.status(400).json({ error: 'Invalid bucket path.' });
      return;
    }
    fs.mkdirSync(bucketDir, { recursive: true });
    const safeFileName = `${uuid()}.${ext}`;
    const destPath = path.resolve(bucketDir, safeFileName);
    if (!destPath.startsWith(bucketDir + path.sep)) {
      res.status(400).json({ error: 'Invalid file path.' });
      return;
    }
    fs.writeFileSync(destPath, buffer);
    const key = `${bucket}/${safeFileName}`;
    db.file_registry[key] = {
      bucket,
      fileName: safeFileName,
      mimeType: String(mimeType),
      ownerId: req.currentUser?.id || null,
      createdAt: nowIso(),
    };
    saveDb();

    const url = isPrivate
      ? `/api/files/private/${bucket}/${safeFileName}`
      : `/api/files/public/${bucket}/${safeFileName}`;
    res.status(201).json({ url, bucket, fileName: safeFileName });
  });

  app.get('/api/files/public/:bucket/:fileName', (req, res) => {
    const { bucket, fileName } = req.params;
    if (!PUBLIC_BUCKETS.has(bucket) || fileName.includes('..') || fileName.includes('/')) {
      res.status(404).end();
      return;
    }
    const targetPath = path.resolve(UPLOAD_ROOT, bucket, fileName);
    const bucketDir = path.resolve(UPLOAD_ROOT, bucket);
    if (!targetPath.startsWith(bucketDir + path.sep) || !fs.existsSync(targetPath)) {
      res.status(404).end();
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(targetPath);
  });

  app.get('/api/files/private/:bucket/:fileName', requireAuth, (req: AuthedRequest, res) => {
    const { bucket, fileName } = req.params;
    if (!PRIVATE_BUCKETS.has(bucket) || fileName.includes('..') || fileName.includes('/')) {
      res.status(404).end();
      return;
    }
    const meta = db.file_registry[`${bucket}/${fileName}`];
    const user = req.currentUser!;
    const isAdminUser = user.role === 'admin' || user.role === 'super_admin';
    if (!isAdminUser && meta?.ownerId !== user.id) {
      res.status(403).json({ error: 'Access denied to private document.' });
      return;
    }
    const targetPath = path.resolve(UPLOAD_ROOT, bucket, fileName);
    const bucketDir = path.resolve(UPLOAD_ROOT, bucket);
    if (!targetPath.startsWith(bucketDir + path.sep) || !fs.existsSync(targetPath)) {
      res.status(404).end();
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    res.sendFile(targetPath);
  });

  // ==========================================================================
  // PUBLIC ENDPOINTS
  // ==========================================================================
  app.get('/api/locations', (req, res) => {
    if (!cachedLocationsPayload) {
      cachedLocationsPayload = buildCachedPayload({
        provinces: db.provinces.filter((p) => p.is_active),
        districts: db.districts.filter((d) => d.is_active),
        municipalities: db.municipalities.filter((m) => m.is_active),
        wards: db.wards.filter((w) => w.is_active),
      });
    }
    sendCachedPayload(req, res, cachedLocationsPayload, 'public, max-age=300');
  });

  app.get('/api/public/homepage', (req, res) => {
    if (!cachedHomepagePayload) {
      const stats = computeOverviewStats();
      const requestSummary = computeBloodRequestSummary();
      const sanitizePublicCampaign = (c: Record<string, any>) => {
        const enriched = enrichLocation(c);
        const { blood_units_collected: _b, units_verified: _u, ...rest } = enriched;
        return {
          ...rest,
          collaborating_partners: Array.isArray(c.collaborating_partners) ? c.collaborating_partners : [],
        };
      };
      cachedHomepagePayload = buildCachedPayload({
        site_settings: db.site_settings,
        visitors_count: db.visitors_count ?? 0,
        blood_request_summary: requestSummary,
        stats: {
          verified_donors: stats.approvedDonors,
          blood_requests_pending: requestSummary.open_pending,
          blood_requests_fulfilled: requestSummary.fulfilled,
          blood_requests_total: requestSummary.total_handled,
          blood_units_collected: 0,
          active_campaigns: stats.ongoingCampaigns + stats.upcomingCampaigns,
          completed_campaigns: stats.completedCampaigns,
          total_campaigns: requestSummary.total_campaigns,
          raw_campaigns: requestSummary.raw_campaigns,
          base_campaigns: requestSummary.base_campaigns,
          base_cases_solved: requestSummary.base_cases_solved,
          total_mobilized: requestSummary.total_mobilized,
          verified_donations_npr: stats.totalVerifiedDonationsAmount,
        },
        featured_donors: db.donors.filter((d) => d.public_display_consent && d.is_featured).slice(0, 6).map(sanitizePublicDonor),
        partners: db.partner_organizations.filter((p) => p.is_published).sort((a, b) => a.display_order - b.display_order),
        campaigns: db.campaigns.filter((c) => c.is_published).map(sanitizePublicCampaign).slice(0, 6),
        blogs: db.blogs
          .filter((b) => b.status === 'approved')
          .map(sanitizePublicBlog)
          .slice(0, 3),
        beneficiaries: db.beneficiary_applications
          .filter((b) => b.is_public && (b.status === 'approved' || b.status === 'completed'))
          .map(sanitizePublicBeneficiary)
          .slice(0, 4),
        team_members: db.team_members.filter((t) => t.is_active).sort((a, b) => a.display_order - b.display_order),
        payment_settings: db.organization_payment_settings,
        verified_donations_recent: db.donations
          .filter((d) => d.status === 'verified')
          .slice(0, 4)
          .map((d) => ({ id: d.id, donor_name: d.donor_name, amount: d.amount, payment_date: d.payment_date, message: d.message })),
        hero_slides: (db.hero_slides || [])
          .filter((s) => s.is_active !== false)
          .sort((a, b) => Number(a.display_order || 0) - Number(b.display_order || 0)),
        gallery_preview: (db.gallery_photos || [])
          .filter((g) => g.is_published !== false)
          .sort((a, b) => Number(a.display_order || 0) - Number(b.display_order || 0))
          .slice(0, 6),
      });
    }
    sendCachedPayload(req, res, cachedHomepagePayload, 'public, max-age=10');
  });

  app.get('/api/public/visit', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ visitors_count: db.visitors_count ?? 0 });
  });

  app.post('/api/public/visit', (_req, res) => {
    db.visitors_count = (db.visitors_count ?? 0) + 1;
    db.visitors_real_tracked = true;
    cachedHomepagePayload = null;
    saveDb();
    res.setHeader('Cache-Control', 'no-store');
    res.json({ visitors_count: db.visitors_count });
  });

  app.get('/api/donors', (req, res) => {
    const { blood_group, province_id, district_id, municipality_id, availability, q } = req.query;
    let list = db.donors.filter((d) => d.public_display_consent === true).map(sanitizePublicDonor);
    if (blood_group) list = list.filter((d) => d.blood_group === blood_group);
    if (province_id) list = list.filter((d) => d.province_id === province_id);
    if (district_id) list = list.filter((d) => d.district_id === district_id);
    if (municipality_id) list = list.filter((d) => d.municipality_id === municipality_id);
    if (availability) list = list.filter((d) => d.availability === availability);
    if (q) {
      const terms = String(q).toLowerCase().trim().split(/\s+/).filter(Boolean);
      list = list.filter((d) => {
        const haystack = [
          d.full_name,
          d.blood_group,
          d.age ? `${d.age}` : '',
          d.address,
          d.permanent_address,
          d.province_name,
          d.district_name,
          d.municipality_name,
          d.temporary_address,
          d.temporary_province_name,
          d.temporary_district_name,
          d.temporary_municipality_name,
          d.phone,
          d.email,
          d.description,
          d.availability,
          d.availability?.replace(/_/g, ' '),
          d.last_donation_date,
          d.total_donations ? `${d.total_donations}` : '',
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return terms.every((term) => haystack.includes(term));
      });
    }
    res.json({ donors: list });
  });

  app.post('/api/donor-applications', (req: AuthedRequest, res) => {
    const body = req.body || {};
    if (!body.full_name || !body.blood_group || !body.phone || !body.province_id || !body.district_id || !body.municipality_id || !body.address) {
      res.status(400).json({ error: 'All required donor fields must be filled.' });
      return;
    }
    const parsedAge = body.age !== undefined && body.age !== '' ? Number(body.age) : null;
    if (parsedAge !== null && (!Number.isInteger(parsedAge) || parsedAge < 18 || parsedAge > 65)) {
      res.status(400).json({ error: 'Donor age must be a whole number between 18 and 65.' });
      return;
    }
    if (parsedAge === null && !body.date_of_birth) {
      res.status(400).json({ error: 'Age is required.' });
      return;
    }
    const tempSame = body.temporary_same_as_permanent !== false;
    if (!tempSame && (!body.temporary_province_id || !body.temporary_district_id || !body.temporary_municipality_id || !body.temporary_address)) {
      res.status(400).json({ error: 'Please complete the temporary address or select "Same as Permanent Address".' });
      return;
    }
    const ts = nowIso();
    const record = {
      id: uuid(),
      user_id: req.currentUser?.id || null,
      full_name: String(body.full_name).trim(),
      profile_image: body.profile_image || '',
      date_of_birth: body.date_of_birth ? String(body.date_of_birth) : '',
      age: parsedAge,
      nagrita_number: body.nagrita_number ? String(body.nagrita_number).trim().slice(0, 40) : '',
      blood_group: body.blood_group,
      phone: String(body.phone).trim(),
      email: body.email ? String(body.email).trim() : '',
      province_id: body.province_id,
      district_id: body.district_id,
      municipality_id: body.municipality_id,
      ward_id: body.ward_id || '',
      address: String(body.address).trim(),
      temporary_same_as_permanent: tempSame,
      temporary_province_id: tempSame ? body.province_id : String(body.temporary_province_id || ''),
      temporary_district_id: tempSame ? body.district_id : String(body.temporary_district_id || ''),
      temporary_municipality_id: tempSame ? body.municipality_id : String(body.temporary_municipality_id || ''),
      temporary_ward_id: tempSame ? (body.ward_id || '') : String(body.temporary_ward_id || ''),
      temporary_address: tempSame ? String(body.address).trim() : String(body.temporary_address || '').trim(),
      last_donation_date: body.last_donation_date || '',
      availability: computeDonorEligibility(body.last_donation_date, body.availability || 'available').availability,
      description: body.description ? String(body.description).trim() : '',
      public_display_consent: Boolean(body.public_display_consent),
      show_phone_publicly: body.show_phone_publicly !== undefined ? Boolean(body.show_phone_publicly) : true,
      show_email_publicly: Boolean(body.show_email_publicly),
      status: Boolean(body.public_display_consent) ? 'approved' : 'pending',
      admin_notes: Boolean(body.public_display_consent) ? 'Auto-published via public display consent.' : '',
      created_at: ts,
      updated_at: ts,
    };
    db.donor_applications.unshift(record);

    if (record.public_display_consent) {
      db.donors.unshift({
        id: uuid(),
        application_id: record.id,
        user_id: record.user_id,
        full_name: record.full_name,
        profile_image: record.profile_image,
        age: record.age,
        blood_group: record.blood_group,
        phone: record.phone,
        email: record.email,
        province_id: record.province_id,
        district_id: record.district_id,
        municipality_id: record.municipality_id,
        ward_id: record.ward_id,
        address: record.address,
        temporary_same_as_permanent: record.temporary_same_as_permanent,
        temporary_province_id: record.temporary_province_id,
        temporary_district_id: record.temporary_district_id,
        temporary_municipality_id: record.temporary_municipality_id,
        temporary_ward_id: record.temporary_ward_id,
        temporary_address: record.temporary_address,
        last_donation_date: record.last_donation_date,
        availability: record.availability,
        description: record.description,
        public_display_consent: true,
        show_phone_publicly: record.show_phone_publicly,
        show_email_publicly: record.show_email_publicly,
        is_verified: false,
        is_featured: false,
        total_donations: 1,
        created_at: ts,
        updated_at: ts,
      });
      notifyAdmins(
        'New Consented Donor Published',
        `${record.full_name} (${record.blood_group}) gave public consent and is now live in the donor directory.`,
        '/admin/donors'
      );
      notifyUser(
        req.currentUser?.id,
        'Donor Profile Published',
        'Because you gave public display consent, your donor profile is now live in the Donor Directory.',
        '/donors'
      );
    } else {
      notifyAdmins(
        'New Donor Application (Approval Required)',
        `${record.full_name} (${record.blood_group}) submitted without public consent and requires admin approval.`,
        '/admin/donors'
      );
      notifyUser(
        req.currentUser?.id,
        'Donor Application Received',
        'Your donor application is pending administrator approval before appearing publicly.',
        '/dashboard'
      );
    }
    saveDb();
    void dispatchEmailNotification({
      eventType: 'donor_application',
      subject: `New Blood Donor Application: ${record.full_name} (${record.blood_group})`,
      lines: [
        `Applicant: ${record.full_name}`,
        record.age ? `Age: ${record.age}` : 'Age: Not provided',
        `Blood Group: ${record.blood_group}`,
        `Phone: ${record.phone}`,
        `Email: ${record.email || 'Not provided'}`,
        `Permanent Address: ${record.address}`,
        `Temporary Address: ${record.temporary_same_as_permanent ? 'Same as permanent address' : record.temporary_address}`,
        record.public_display_consent
          ? `Status: Auto-published via public display consent (awaiting optional verification badge)`
          : `Status: Pending admin approval (no public consent ticked)`,
      ],
      extraRecipients: [record.email],
    });
    res.status(201).json({
      application: {
        id: record.id,
        full_name: record.full_name,
        blood_group: record.blood_group,
        status: record.status,
        public_display_consent: record.public_display_consent,
        created_at: record.created_at,
      },
    });
  });

  app.get('/api/blood-requests', (_req, res) => {
    res.json({
      requests: [],
      summary: computeBloodRequestSummary(),
    });
  });

  app.get('/api/sos-requests', (_req, res) => {
    const urgencyRank: Record<string, number> = { critical: 0, urgent: 1, standard: 2 };
    const statusRank: Record<string, number> = { verified: 0, pending: 1 };
    const activeRequests = db.blood_requests
      .filter((r) => r.status === 'verified' || r.status === 'pending')
      .slice()
      .sort((a, b) => {
        const sa = statusRank[String(a.status || 'pending')] ?? 2;
        const sb = statusRank[String(b.status || 'pending')] ?? 2;
        if (sa !== sb) return sa - sb;
        const ua = urgencyRank[String(a.urgency || 'standard')] ?? 3;
        const ub = urgencyRank[String(b.urgency || 'standard')] ?? 3;
        if (ua !== ub) return ua - ub;
        return String(b.created_at || '').localeCompare(String(a.created_at || ''));
      })
      .map((r) => {
        const showPublic = r.show_requisition_publicly !== false && Boolean(r.requisition_photo_url);
        const rawUrl = String(r.requisition_photo_url || '');
        const publicPaperUrl = showPublic
          ? rawUrl.startsWith('/api/files/private/') ||
            rawUrl.startsWith('beneficiary-documents/') ||
            rawUrl.startsWith('donation-receipts/')
            ? `/api/sos-requests/${r.id}/requisition`
            : rawUrl
          : '';
        return {
          id: r.id,
          patient_name: r.patient_name,
          required_blood_group: r.required_blood_group,
          blood_component: r.blood_component || '',
          hospital_name: r.hospital_name,
          department: r.department || '',
          bed_number: r.bed_number || '',
          show_requisition_publicly: showPublic,
          requisition_photo_url: publicPaperUrl,
          location: r.location,
          province_id: r.province_id || '',
          district_id: r.district_id || '',
          required_date: r.required_date,
          contact_details: r.contact_details || '',
          urgency: r.urgency,
          units_needed: r.units_needed,
          additional_info: r.additional_info || '',
          status: r.status,
          created_at: r.created_at,
        };
      });
    res.json({ requests: activeRequests });
  });

  app.get('/api/sos-requests/:id/requisition', (req, res) => {
    const r = db.blood_requests.find(
      (item) =>
        item.id === req.params.id &&
        (item.status === 'verified' || item.status === 'pending') &&
        item.show_requisition_publicly !== false
    );
    const rawUrl = String(r?.requisition_photo_url || '').trim();
    if (!r || !rawUrl) {
      res.status(404).json({ error: 'Document not available publicly.' });
      return;
    }
    if (/^https?:\/\//i.test(rawUrl)) {
      res.redirect(302, rawUrl);
      return;
    }
    let relPath = rawUrl;
    if (relPath.startsWith('/api/files/private/')) {
      relPath = relPath.slice('/api/files/private/'.length);
    }
    const slashIdx = relPath.indexOf('/');
    if (slashIdx <= 0) {
      res.status(404).end();
      return;
    }
    const bucket = relPath.slice(0, slashIdx);
    const fileName = relPath.slice(slashIdx + 1);
    if (!PRIVATE_BUCKETS.has(bucket) || fileName.includes('..') || fileName.includes('/')) {
      res.status(404).end();
      return;
    }
    const bucketDir = path.resolve(UPLOAD_ROOT, bucket);
    const targetPath = path.resolve(bucketDir, fileName);
    if (!targetPath.startsWith(bucketDir + path.sep) || !fs.existsSync(targetPath)) {
      res.status(404).end();
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    res.sendFile(targetPath);
  });

  app.post('/api/blood-requests', (req: AuthedRequest, res) => {
    const body = req.body || {};
    if (!body.patient_name || !body.required_blood_group || !body.hospital_name || !body.location || !body.required_date || !body.contact_details) {
      res.status(400).json({ error: 'Required blood request fields are missing.' });
      return;
    }
    const rawSlipUrl = typeof body.requisition_photo_url === 'string' ? body.requisition_photo_url.trim() : '';
    const safeSlipUrl =
      rawSlipUrl && (rawSlipUrl.startsWith('/') || /^https?:\/\//i.test(rawSlipUrl) || rawSlipUrl.startsWith('beneficiary-documents/'))
        ? rawSlipUrl
        : '';
    if (!safeSlipUrl) {
      res.status(400).json({ error: 'Hospital blood request form or prescription photo is required.' });
      return;
    }
    const ts = nowIso();
    const record = {
      id: uuid(),
      user_id: req.currentUser?.id || null,
      target_donor_id: body.target_donor_id || null,
      patient_name: String(body.patient_name).trim(),
      nagrita_number: body.nagrita_number ? String(body.nagrita_number).trim().slice(0, 40) : '',
      required_blood_group: body.required_blood_group,
      blood_component: body.blood_component ? String(body.blood_component).trim().slice(0, 120) : '',
      hospital_name: String(body.hospital_name).trim(),
      department: body.department ? String(body.department).trim().slice(0, 100) : '',
      bed_number: body.bed_number ? String(body.bed_number).trim().slice(0, 40) : '',
      requisition_photo_url: safeSlipUrl,
      show_requisition_publicly: true,
      public_requisition_photo_url: '',
      location: String(body.location).trim(),
      province_id: body.province_id || '',
      district_id: body.district_id || '',
      required_date: String(body.required_date),
      contact_details: String(body.contact_details).trim(),
      urgency: body.urgency || 'urgent',
      units_needed: Number(body.units_needed || 1),
      additional_info: body.additional_info ? String(body.additional_info).trim() : '',
      status: 'pending',
      admin_notes: '',
      created_at: ts,
    };
    db.blood_requests.unshift(record);
    notifyAdmins('Urgent Blood Request', `${record.required_blood_group} requested at ${record.hospital_name} (${record.urgency}).`, '/admin/blood-requests');
    notifyUser(req.currentUser?.id, 'Blood Request Submitted', `Request for ${record.required_blood_group} is awaiting coordinator verification.`, '/dashboard');
    saveDb();
    void dispatchEmailNotification({
      eventType: 'blood_request',
      subject: `Blood Request (${record.urgency.toUpperCase()}): ${record.required_blood_group} at ${record.hospital_name}`,
      lines: [
        `Patient Name: ${record.patient_name}`,
        `Blood Group Needed: ${record.required_blood_group} (${record.units_needed} unit${record.units_needed > 1 ? 's' : ''})`,
        record.blood_component ? `Component: ${record.blood_component}` : 'Component: Not specified',
        `Hospital: ${record.hospital_name}`,
        record.department ? `Department: ${record.department}` : 'Department: Not specified',
        record.bed_number ? `Bed Number: ${record.bed_number}` : 'Bed Number: Not specified',
        `Address / Location: ${record.location}`,
        `Required Date: ${record.required_date}`,
        `Urgency: ${record.urgency}`,
        `Contact Number: ${record.contact_details}`,
        record.requisition_photo_url ? `Hospital Request Form: Attached (review inside Developer Console)` : 'Hospital Request Form: Not attached',
        record.additional_info ? `Notes: ${record.additional_info}` : 'Notes: None',
      ],
      extraRecipients: [req.currentUser?.email],
    });
    res.status(201).json({
      request: {
        id: record.id,
        required_blood_group: record.required_blood_group,
        status: record.status,
        created_at: record.created_at,
      },
    });
  });

  app.get('/api/facilities', (req, res) => {
    const {
      kind,
      province_id,
      province_code,
      province_name,
      district_id,
      district_name,
      municipality_id,
      municipality_name,
      q,
    } = req.query;
    const combined: Array<Record<string, any>> = [
      ...db.hospitals.filter((h) => h.is_published).map((h) => ({ ...enrichLocation(h), kind: 'hospital' })),
      ...db.blood_banks.filter((b) => b.is_published).map((b) => ({ ...enrichLocation(b), kind: 'blood_bank' })),
    ];
    let list = combined;
    if (kind === 'hospital' || kind === 'blood_bank') {
      list = list.filter((f) => f.kind === kind);
    } else if (kind === 'red_cross') {
      list = list.filter((f) => /red\s*cross|\bnrcs\b/i.test(`${f.name || ''} ${f.facility_type || ''}`));
    }
    if (province_id || province_code || province_name) {
      const pId = String(province_id || '');
      const pCode = String(province_code || '').toUpperCase();
      const pName = normalizeFacilityKey(province_name);
      list = list.filter((f) => {
        const fCode = String(f.province_code || '').toUpperCase();
        if (pId && f.province_id === pId) return true;
        if (pCode && fCode && fCode === pCode) return true;
        if (pName && f.province_name && normalizeFacilityKey(f.province_name) === pName) return true;
        return false;
      });
    }
    if (district_id || district_name) {
      const dId = String(district_id || '');
      const dName = normalizeFacilityKey(district_name);
      list = list.filter((f) => {
        if (dId && f.district_id === dId) return true;
        if (dName && f.district_name && normalizeFacilityKey(f.district_name) === dName) return true;
        return false;
      });
    }
    if (municipality_id || municipality_name) {
      const mId = String(municipality_id || '');
      const mName = normalizeFacilityKey(municipality_name);
      list = list.filter((f) => {
        if (mId && f.municipality_id === mId) return true;
        if (mName && f.municipality_name && normalizeFacilityKey(f.municipality_name) === mName) return true;
        return false;
      });
    }
    if (q) {
      const needle = String(q).trim().toLowerCase();
      if (needle) {
        list = list.filter((f) =>
          String(f.name || '').toLowerCase().includes(needle) ||
          String(f.full_address || '').toLowerCase().includes(needle) ||
          String(f.facility_type || '').toLowerCase().includes(needle) ||
          String(f.province_name || '').toLowerCase().includes(needle) ||
          String(f.district_name || '').toLowerCase().includes(needle) ||
          String(f.municipality_name || '').toLowerCase().includes(needle) ||
          String(f.contact_number || '').toLowerCase().includes(needle) ||
          (Array.isArray(f.services) && f.services.some((s: string) => String(s).toLowerCase().includes(needle)))
        );
      }
    }
    res.json({ facilities: list });
  });

  app.get('/api/ambulances', (req, res) => {
    const { province_id, district_id, municipality_id, q } = req.query;
    let list = db.ambulance_services
      .filter((a) => a.is_published && (!a.verification_status || a.verification_status === 'approved'))
      .map(enrichLocation);
    if (province_id) list = list.filter((a) => a.province_id === province_id);
    if (district_id) list = list.filter((a) => a.district_id === district_id);
    if (municipality_id) list = list.filter((a) => a.municipality_id === municipality_id);
    if (q) {
      const needle = String(q).toLowerCase();
      list = list.filter((a) =>
        [
          a.service_name,
          a.provider_name,
          a.authorized_person,
          a.contact_number,
          a.address,
          a.province_name,
          a.district_name,
          a.municipality_name,
          a.service_details,
        ]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(needle))
      );
    }
    res.json({
      ambulances: list.map(({ vehicle_number: _hiddenVehicleNo, ...publicAmb }) => publicAmb),
    });
  });

  const sanitizePublicCampaignRow = (c: Record<string, any>): Record<string, any> => {
    const enriched = enrichLocation(c);
    const { blood_units_collected: _b, units_verified: _u, ...rest } = enriched;
    return {
      ...rest,
      collaborating_partners: Array.isArray(c.collaborating_partners) ? c.collaborating_partners : [],
    };
  };

  app.get('/api/campaigns', (req, res) => {
    const { status } = req.query;
    let list = db.campaigns.filter((c) => c.is_published).map(sanitizePublicCampaignRow);
    if (status && ['upcoming', 'ongoing', 'completed'].includes(String(status))) {
      list = list.filter((c) => c.status === status);
    }
    res.json({ campaigns: list });
  });

  app.get('/api/campaigns/:id', (req, res) => {
    const campaign = db.campaigns.find((c) => c.id === req.params.id && c.is_published);
    if (!campaign) {
      res.status(404).json({ error: 'Campaign not found' });
      return;
    }
    res.json({ campaign: sanitizePublicCampaignRow(campaign) });
  });

  app.get('/api/blogs', (req, res) => {
    const { category_id, q } = req.query;
    let list: Array<Record<string, any>> = db.blogs
      .filter((b) => b.status === 'approved')
      .map(sanitizePublicBlog);
    if (category_id) list = list.filter((b) => b.category_id === category_id);
    if (q) {
      const needle = String(q).trim().toLowerCase();
      if (needle) {
        list = list.filter((b) => {
          const plainContent = String(b.content_html || '').replace(/<[^>]+>/g, ' ').toLowerCase();
          return (
            String(b.title || '').toLowerCase().includes(needle) ||
            String(b.excerpt || '').toLowerCase().includes(needle) ||
            String(b.author_name || '').toLowerCase().includes(needle) ||
            String(b.category_name || '').toLowerCase().includes(needle) ||
            String(b.custom_category || '').toLowerCase().includes(needle) ||
            plainContent.includes(needle)
          );
        });
      }
    }
    res.json({ blogs: list, categories: db.blog_categories });
  });

  app.get('/api/blogs/:slug', (req, res) => {
    const blog = db.blogs.find((b) => (b.slug === req.params.slug || b.id === req.params.slug) && b.status === 'approved');
    if (!blog) {
      res.status(404).json({ error: 'Article not found' });
      return;
    }
    const enriched = sanitizePublicBlog(blog);
    const related = db.blogs
      .filter((b) => b.status === 'approved' && b.id !== blog.id)
      .slice(0, 3)
      .map(sanitizePublicBlog);
    res.json({ blog: enriched, related });
  });

  app.post('/api/blogs', requireAuth, (req: AuthedRequest, res) => {
    const user = req.currentUser!;
    const { title, category_id, custom_category, cover_image, excerpt, content_html, status } = req.body || {};
    if (!title || !category_id || !content_html) {
      res.status(400).json({ error: 'Title, category, and article content are required.' });
      return;
    }
    const isAdminUser = user.role === 'admin' || user.role === 'super_admin';
    const assignedStatus = isAdminUser && status === 'approved' ? 'approved' : status === 'draft' ? 'draft' : 'pending';
    if (cover_image && !isSafeImageOrPathServer(cover_image)) {
      res.status(400).json({ error: 'Invalid cover image URL.' });
      return;
    }
    const slugBase = String(title).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const record = {
      id: uuid(),
      author_id: user.id,
      author_name: user.full_name,
      category_id,
      custom_category: custom_category ? String(custom_category).trim().slice(0, 80) : '',
      title: String(title).trim(),
      slug: `${slugBase}-${Date.now().toString(36)}`,
      cover_image: cover_image ? String(cover_image).trim() : '',
      excerpt: excerpt ? String(excerpt).trim() : '',
      content_html: stripDangerousHtml(String(content_html)),
      status: assignedStatus,
      admin_notes: '',
      published_at: assignedStatus === 'approved' ? nowIso() : undefined,
      created_at: nowIso(),
    };
    db.blogs.unshift(record);
    if (assignedStatus === 'pending') {
      notifyAdmins('New Blog Submission', `"${record.title}" by ${user.full_name} awaits editorial review.`, '/admin/blogs');
    }
    saveDb();
    res.status(201).json({ blog: record });
  });

  const getPaymentSettingsWithQrItems = () => {
    const pay = { ...(db.organization_payment_settings || {}) } as Record<string, any>;
    const savedItems = (db.site_settings as any)?.organization_qr_items;
    if (Array.isArray(savedItems) && savedItems.length > 0) {
      pay.qr_items = savedItems;
    } else if (!Array.isArray(pay.qr_items) || pay.qr_items.length === 0) {
      pay.qr_items = [
        {
          id: 'qr-1',
          label: pay.bank_name || 'Official QR 1',
          qr_code_url: pay.qr_code_url || '',
          bank_name: pay.bank_name || '',
          account_name: pay.account_name || 'Laxmi Blood Connects',
          account_number: pay.account_number || '',
          payment_instructions: pay.payment_instructions || '',
        },
      ];
    }
    return pay;
  };

  app.get('/api/fundraising', (_req, res) => {
    res.json({
      payment_settings: getPaymentSettingsWithQrItems(),
      beneficiaries: db.beneficiary_applications
        .filter((b) => b.is_public && (b.status === 'approved' || b.status === 'completed'))
        .map(sanitizePublicBeneficiary),
      verified_donations: db.donations
        .filter((d) => d.status === 'verified')
        .slice(0, 12)
        .map((d) => ({
          id: d.id,
          donor_name: d.donor_name,
          amount: d.amount,
          payment_date: d.payment_date,
          message: d.message,
        })),
    });
  });

  app.post('/api/donations', requireAuth, (req: AuthedRequest, res) => {
    const body = req.body || {};
    if (!body.donor_name || !body.phone || !body.amount || !body.transaction_reference || !body.payment_date || !body.receipt_url) {
      res.status(400).json({ error: 'All required donation fields and transaction receipt upload are required.' });
      return;
    }
    const record = {
      id: uuid(),
      user_id: req.currentUser?.id || null,
      donor_name: String(body.donor_name).trim(),
      phone: String(body.phone).trim(),
      email: body.email ? String(body.email).trim() : '',
      amount: Number(body.amount),
      transaction_reference: String(body.transaction_reference).trim(),
      payment_date: String(body.payment_date),
      receipt_url: String(body.receipt_url),
      message: body.message ? String(body.message).trim() : '',
      status: 'pending_verification',
      admin_notes: '',
      created_at: nowIso(),
    };
    db.donations.unshift(record);
    notifyAdmins('New Donation Receipt', `NPR ${record.amount} submitted by ${record.donor_name} for manual verification.`, '/admin/donations');
    notifyUser(req.currentUser?.id, 'Donation Receipt Submitted', `Your NPR ${record.amount} transfer is pending finance verification.`, '/dashboard');
    saveDb();
    void dispatchEmailNotification({
      eventType: 'donation',
      subject: `New Fundraising Donation Received: NPR ${record.amount} from ${record.donor_name}`,
      lines: [
        `Donor Name: ${record.donor_name}`,
        `Amount: NPR ${record.amount}`,
        `Phone: ${record.phone}`,
        `Email: ${record.email || 'Not provided'}`,
        `Transaction Reference: ${record.transaction_reference}`,
        `Payment Date: ${record.payment_date}`,
        record.message ? `Message: ${record.message}` : 'Message: None',
        `Status: Pending receipt verification`,
      ],
      extraRecipients: [record.email],
    });
    res.status(201).json({ donation: record });
  });

  app.post('/api/beneficiaries', requireAuth, (req: AuthedRequest, res) => {
    const body = req.body || {};
    if (!body.full_name || !body.case_title || !body.contact_number || !body.province_id || !body.district_id || !body.municipality_id || !body.address || !body.reason_for_assistance || !body.required_amount || !body.detailed_description || !body.medical_document_url || !body.bank_details) {
      res.status(400).json({ error: 'Please complete all required beneficiary fields and upload supporting medical documentation.' });
      return;
    }
    const record = {
      id: uuid(),
      user_id: req.currentUser?.id || null,
      full_name: String(body.full_name).trim(),
      public_display_name: body.public_display_name ? String(body.public_display_name).trim() : String(body.full_name).trim(),
      case_title: String(body.case_title).trim(),
      contact_number: String(body.contact_number).trim(),
      email: body.email ? String(body.email).trim() : '',
      province_id: body.province_id,
      district_id: body.district_id,
      municipality_id: body.municipality_id,
      address: String(body.address).trim(),
      reason_for_assistance: String(body.reason_for_assistance).trim(),
      required_amount: Number(body.required_amount),
      collected_amount: 0,
      detailed_description: String(body.detailed_description).trim(),
      medical_document_url: String(body.medical_document_url),
      applicant_photo_url: body.applicant_photo_url || '',
      additional_photos: Array.isArray(body.additional_photos) ? body.additional_photos : [],
      video_url: body.video_url ? String(body.video_url).trim() : '',
      bank_details: String(body.bank_details).trim(),
      private_qr_url: body.private_qr_url || '',
      status: 'pending',
      is_public: false,
      admin_notes: '',
      created_at: nowIso(),
    };
    db.beneficiary_applications.unshift(record);
    notifyAdmins('New Beneficiary Application', `${record.case_title} requires medical document review.`, '/admin/beneficiaries');
    notifyUser(req.currentUser?.id, 'Beneficiary Application Submitted', 'Your assistance request has been encrypted in private storage for admin review.', '/dashboard');
    saveDb();
    void dispatchEmailNotification({
      eventType: 'beneficiary_application',
      subject: `New Financial Assistance Application: ${record.case_title}`,
      lines: [
        `Applicant: ${record.full_name}`,
        `Case Title: ${record.case_title}`,
        `Contact Number: ${record.contact_number}`,
        `Email: ${record.email || 'Not provided'}`,
        `Required Amount: NPR ${record.required_amount}`,
        `Reason: ${record.reason_for_assistance}`,
      ],
      extraRecipients: [record.email],
    });
    res.status(201).json({ application: sanitizePublicBeneficiary(record) });
  });

  app.post('/api/beneficiary-donations', (req: AuthedRequest, res) => {
    const body = req.body || {};
    const target = db.beneficiary_applications.find((b) => b.id === body.beneficiary_id && b.is_public);
    if (!target) {
      res.status(404).json({ error: 'Beneficiary case not found.' });
      return;
    }
    if (!body.donor_name || !body.phone || !body.amount || !body.transaction_reference || !body.payment_date || !body.receipt_url) {
      res.status(400).json({ error: 'All required support fields and payment receipt are required.' });
      return;
    }
    const record = {
      id: uuid(),
      beneficiary_id: target.id,
      beneficiary_title: target.case_title,
      user_id: req.currentUser?.id || null,
      donor_name: String(body.donor_name).trim(),
      phone: String(body.phone).trim(),
      email: body.email ? String(body.email).trim() : '',
      amount: Number(body.amount),
      transaction_reference: String(body.transaction_reference).trim(),
      payment_date: String(body.payment_date),
      receipt_url: String(body.receipt_url),
      message: body.message ? String(body.message).trim() : '',
      status: 'pending_verification',
      created_at: nowIso(),
    };
    db.beneficiary_donations.unshift(record);
    notifyAdmins('Beneficiary Support Receipt', `NPR ${record.amount} pledged to "${target.case_title}" awaits verification.`, '/admin/beneficiaries');
    saveDb();
    void dispatchEmailNotification({
      eventType: 'beneficiary_donation',
      subject: `Beneficiary Support Donation: NPR ${record.amount} for "${target.case_title}"`,
      lines: [
        `Case: ${target.case_title}`,
        `Donor Name: ${record.donor_name}`,
        `Amount: NPR ${record.amount}`,
        `Phone: ${record.phone}`,
        `Email: ${record.email || 'Not provided'}`,
        `Transaction Reference: ${record.transaction_reference}`,
        `Payment Date: ${record.payment_date}`,
        record.message ? `Message: ${record.message}` : 'Message: None',
      ],
      extraRecipients: [record.email],
    });
    res.status(201).json({ donation: record });
  });

  app.get('/api/partners', (_req, res) => {
    res.json({ partners: db.partner_organizations.filter((p) => p.is_published).sort((a, b) => a.display_order - b.display_order) });
  });

  app.get('/api/team', (_req, res) => {
    res.json({ team: db.team_members.filter((t) => t.is_active).sort((a, b) => a.display_order - b.display_order) });
  });

  app.post('/api/feedback', (req: AuthedRequest, res) => {
    const body = req.body || {};
    if (!body.name || !body.category || !body.rating || !body.message) {
      res.status(400).json({ error: 'Name, category, rating, and message are required.' });
      return;
    }
    const record = {
      id: uuid(),
      user_id: req.currentUser?.id || null,
      name: String(body.name).trim(),
      email: body.email ? String(body.email).trim() : '',
      category: String(body.category).trim(),
      rating: Math.max(1, Math.min(5, Number(body.rating))),
      message: String(body.message).trim(),
      status: 'new',
      created_at: nowIso(),
    };
    db.feedback.unshift(record);
    notifyAdmins('New User Feedback', `${record.name} submitted ${record.rating}/5 feedback (${record.category}).`, '/admin/feedback');
    saveDb();
    res.status(201).json({ feedback: record });
  });

  // ==========================================================================
  // REGISTERED USER DASHBOARD ENDPOINTS (/api/me/*)
  // ==========================================================================
  app.get('/api/me/dashboard', requireAuth, (req: AuthedRequest, res) => {
    const uid = req.currentUser!.id;
    res.json({
      profile: publicUserShape(req.currentUser!),
      donor_applications: db.donor_applications.filter((d) => d.user_id === uid).map(enrichLocation),
      blood_requests: db.blood_requests.filter((r) => r.user_id === uid).map(enrichLocation),
      blogs: db.blogs.filter((b) => b.author_id === uid).map((b) => ({
        ...b,
        category_name: db.blog_categories.find((c) => c.id === b.category_id)?.name || 'General',
      })),
      donations: db.donations.filter((d) => d.user_id === uid),
      beneficiary_applications: db.beneficiary_applications.filter((b) => b.user_id === uid).map(enrichLocation),
      ambulance_submissions: db.ambulance_services.filter((a) => a.submitted_by === uid).map(enrichLocation),
      feedback: db.feedback.filter((f) => f.user_id === uid),
      notifications: db.notifications.filter((n) => n.user_id === uid),
    });
  });

  app.post('/api/me/ambulances', requireAuth, (req: AuthedRequest, res) => {
    const body = req.body || {};
    const service_name = String(body.service_name || '').trim();
    const provider_name = String(body.provider_name || '').trim();
    const vehicle_number = String(body.vehicle_number || '').trim();
    const contact_number = String(body.contact_number || '').trim();
    if (!service_name || !provider_name || !contact_number) {
      res.status(400).json({ error: 'Service name, provider organization, and contact number are required.' });
      return;
    }
    if (!vehicle_number) {
      res.status(400).json({ error: 'Vehicle number is required.' });
      return;
    }
    const item = {
      id: uuid(),
      service_name,
      provider_name,
      authorized_person: String(body.authorized_person || '').trim(),
      vehicle_number,
      contact_number,
      province_id: String(body.province_id || ''),
      district_id: String(body.district_id || ''),
      municipality_id: String(body.municipality_id || ''),
      address: String(body.address || '').trim(),
      service_details: String(body.service_details || '').trim(),
      availability_status: ['available', 'on_call', 'unavailable'].includes(body.availability_status)
        ? body.availability_status
        : 'available',
      submitted_by: req.currentUser!.id,
      verification_status: 'pending',
      is_published: false,
      created_at: nowIso(),
    };
    db.ambulance_services.unshift(item);
    notifyAdmins(
      'New Ambulance Submission',
      `${req.currentUser!.full_name} submitted "${service_name}" for verification.`,
      '/admin/ambulances'
    );
    saveDb();
    res.status(201).json({ ambulance: enrichLocation(item) });
  });

  app.post('/api/me/notifications/:id/read', requireAuth, (req: AuthedRequest, res) => {
    const notif = db.notifications.find((n) => n.id === req.params.id && n.user_id === req.currentUser!.id);
    if (notif) {
      notif.is_read = true;
      saveDb();
    }
    res.json({ ok: true });
  });

  // ==========================================================================
  // ADMIN PORTAL ENDPOINTS (/api/admin/*)
  // ==========================================================================
  app.get('/api/admin/overview', requireAdmin, (req: AuthedRequest, res) => {
    const isSuper = req.currentUser?.role === 'super_admin';
    const stats = computeOverviewStats();
    const bloodGroupCounts = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((bg) => ({
      blood_group: bg,
      donors: db.donors.filter((d) => d.blood_group === bg).length,
      requests: db.blood_requests.filter((r) => r.required_blood_group === bg).length,
    }));
    const campaignSummary = [
      { name: 'Upcoming', count: stats.upcomingCampaigns },
      { name: 'Ongoing', count: stats.ongoingCampaigns },
      { name: 'Completed', count: stats.completedCampaigns },
    ];
    res.json({
      stats: isSuper
        ? stats
        : {
            ...stats,
            totalUsers: 0,
            totalVerifiedDonationsAmount: 0,
            pendingReceiptVerifications: 0,
          },
      charts: { bloodGroupCounts, campaignSummary },
      activity_logs: isSuper ? db.admin_activity_logs.slice(0, 30).map(enrichActivityLog) : [],
    });
  });

  app.get('/api/admin/activity-logs', requireSuperAdmin, (_req, res) => {
    const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const logs = db.admin_activity_logs
      .filter((l) => {
        const ts = Date.parse(String(l.created_at || ''));
        return Number.isFinite(ts) && ts >= cutoff;
      })
      .map(enrichActivityLog);
    res.json({ logs });
  });

  app.get('/api/admin/notifications', requireAdmin, (req: AuthedRequest, res) => {
    const isSuper = req.currentUser?.role === 'super_admin';
    const items: Array<{
      id: string;
      category: string;
      title: string;
      description: string;
      targetPath: string;
      created_at: string;
      superAdminOnly?: boolean;
    }> = [];

    for (const r of db.blood_requests) {
      if (r.status === 'pending' || r.status === 'verified') {
        items.push({
          id: `blood_request:${r.id}`,
          category: 'blood_request',
          title: `Blood Request: ${r.required_blood_group} (${r.urgency || 'standard'})`,
          description: `${r.patient_name} at ${r.hospital_name || r.location}`,
          targetPath: '/admin/blood-requests',
          created_at: r.created_at,
        });
      }
    }

    for (const a of db.ambulance_services) {
      if (a.verification_status === 'pending' || (!a.verification_status && !a.is_published)) {
        const submitter = a.submitted_by ? db.users.find((u) => u.id === a.submitted_by) : undefined;
        items.push({
          id: `ambulance:${a.id}`,
          category: 'ambulance',
          title: `Ambulance Pending Approval: ${a.service_name}`,
          description: submitter ? `Added by ${submitter.full_name} (${submitter.email})` : `${a.provider_name}`,
          targetPath: '/admin/ambulances',
          created_at: a.created_at,
        });
      }
    }

    for (const d of db.donor_applications) {
      if (d.status === 'pending') {
        items.push({
          id: `donor:${d.id}`,
          category: 'donor',
          title: `Donor Application: ${d.full_name} (${d.blood_group})`,
          description: 'Awaiting admin approval',
          targetPath: '/admin/donors',
          created_at: d.created_at,
        });
      }
    }

    for (const b of db.beneficiary_applications) {
      if (b.status === 'pending' || b.status === 'under_review') {
        items.push({
          id: `beneficiary:${b.id}`,
          category: 'beneficiary',
          title: `Beneficiary Case: ${b.case_title}`,
          description: `Applicant: ${b.full_name}`,
          targetPath: '/admin/beneficiaries',
          created_at: b.created_at,
        });
      }
    }

    for (const bl of db.blogs) {
      if (bl.status === 'pending') {
        items.push({
          id: `blog:${bl.id}`,
          category: 'blog',
          title: `Blog Awaiting Review: ${bl.title}`,
          description: `By ${bl.author_name || 'Member'}`,
          targetPath: '/admin/blogs',
          created_at: bl.created_at,
        });
      }
    }

    for (const fb of db.feedback) {
      if (fb.status === 'new') {
        items.push({
          id: `feedback:${fb.id}`,
          category: 'feedback',
          title: `New Feedback: ${fb.name || 'Visitor'}`,
          description: String(fb.message || '').slice(0, 80),
          targetPath: '/admin/feedback',
          created_at: fb.created_at,
        });
      }
    }

    if (isSuper) {
      const userCutoff = Date.now() - 14 * 24 * 60 * 60 * 1000;
      for (const u of db.users) {
        const ts = Date.parse(String(u.created_at || ''));
        if (u.role === 'registered_user' && Number.isFinite(ts) && ts >= userCutoff) {
          items.push({
            id: `user:${u.id}`,
            category: 'user',
            title: `New User Registered: ${u.full_name}`,
            description: u.email,
            targetPath: '/admin/users',
            created_at: u.created_at,
            superAdminOnly: true,
          });
        }
      }

      for (const dn of db.donations) {
        if (dn.status === 'pending_verification') {
          items.push({
            id: `donation:${dn.id}`,
            category: 'donation',
            title: `Donation Receipt: NPR ${dn.amount}`,
            description: `From ${dn.donor_name} (Ref: ${dn.transaction_reference})`,
            targetPath: '/admin/donations',
            created_at: dn.created_at,
            superAdminOnly: true,
          });
        }
      }
    }

    items.sort((a, b) => Date.parse(b.created_at || '') - Date.parse(a.created_at || ''));
    res.json({ notifications: items.slice(0, 60) });
  });

  // 1. Users & Roles (Super Admin ONLY)
  app.get('/api/admin/users', requireSuperAdmin, (_req, res) => {
    res.json({ users: db.users.map(publicUserShape) });
  });

  app.patch('/api/admin/users/:id/role', requireSuperAdmin, (req: AuthedRequest, res) => {
    const target = db.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    const { role, is_active } = req.body || {};
    if (role && ['super_admin', 'admin', 'registered_user'].includes(role)) {
      target.role = role;
    }
    if (typeof is_active === 'boolean') {
      target.is_active = is_active;
    }
    target.updated_at = nowIso();
    logAdminAction(req.currentUser!, `Updated user role/status (${target.role})`, 'user', target.id);
    saveDb();
    res.json({ user: publicUserShape(target) });
  });

  app.delete('/api/admin/users/:id', requireSuperAdmin, (req: AuthedRequest, res) => {
    const target = db.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    if (target.id === req.currentUser?.id) {
      res.status(400).json({ error: 'You cannot delete your own active admin account.' });
      return;
    }
    if (target.role === 'super_admin') {
      res.status(403).json({ error: 'Cannot delete a super_admin account.' });
      return;
    }
    db.users = db.users.filter((u) => u.id !== target.id);
    logAdminAction(req.currentUser!, `Deleted user account (${target.email})`, 'user', target.id);
    saveDb();
    res.json({ ok: true });
  });

  // 2. Donor Applications & Approved Donors
  app.get('/api/admin/donors', requireAdmin, (_req, res) => {
    res.json({
      applications: db.donor_applications.map(enrichLocation),
      donors: db.donors.map(enrichLocation),
    });
  });

  app.patch('/api/admin/donor-applications/:id', requireAdmin, (req: AuthedRequest, res) => {
    const appItem = db.donor_applications.find((a) => a.id === req.params.id);
    if (!appItem) {
      res.status(404).json({ error: 'Donor application not found' });
      return;
    }
    const { status, admin_notes, force_public } = req.body || {};
    if (!['pending', 'approved', 'rejected'].includes(status)) {
      res.status(400).json({ error: 'Invalid status' });
      return;
    }
    appItem.status = status;
    appItem.admin_notes = admin_notes || '';
    appItem.updated_at = nowIso();

    const noteSuffix = admin_notes ? ` Admin message: ${String(admin_notes).trim()}` : '';
    if (status === 'approved') {
      const allowPublic = Boolean(force_public || appItem.public_display_consent);
      const existing = db.donors.find((d) => d.application_id === appItem.id);
      if (!existing) {
        db.donors.unshift({
          id: uuid(),
          application_id: appItem.id,
          user_id: appItem.user_id || null,
          full_name: appItem.full_name,
          profile_image: appItem.profile_image || '',
          blood_group: appItem.blood_group,
          phone: appItem.phone,
          email: appItem.email,
          province_id: appItem.province_id,
          district_id: appItem.district_id,
          municipality_id: appItem.municipality_id,
          ward_id: appItem.ward_id,
          address: appItem.address,
          last_donation_date: appItem.last_donation_date,
          availability: appItem.availability,
          description: appItem.description,
          public_display_consent: allowPublic,
          show_phone_publicly: Boolean(force_public ? true : appItem.show_phone_publicly),
          show_email_publicly: appItem.show_email_publicly,
          is_verified: true,
          is_featured: false,
          total_donations: 1,
          created_at: nowIso(),
        });
      } else if (force_public) {
        existing.public_display_consent = true;
        existing.show_phone_publicly = true;
      }
      notifyUser(appItem.user_id, 'Donor Application Approved', `Your voluntary blood donor profile has been verified by LBC Nepal.${noteSuffix}`, '/donors');
    } else if (status === 'rejected') {
      notifyUser(appItem.user_id, 'Donor Application Rejected', `Your donor application status: Rejected.${noteSuffix}`, '/dashboard');
    } else if (admin_notes) {
      notifyUser(appItem.user_id, 'Donor Application Message', `Update on your donor application:${noteSuffix}`, '/dashboard');
    }

    logAdminAction(req.currentUser!, `Set donor application ${status}`, 'donor_application', appItem.id, appItem.full_name);
    saveDb();
    res.json({ application: appItem });
  });

  app.delete('/api/admin/donor-applications/:id', requireAdmin, (req: AuthedRequest, res) => {
    const exists = db.donor_applications.some((a) => a.id === req.params.id);
    if (!exists) {
      res.status(404).json({ error: 'Donor application not found' });
      return;
    }
    db.donor_applications = db.donor_applications.filter((a) => a.id !== req.params.id);
    logAdminAction(req.currentUser!, 'Deleted donor application', 'donor_application', req.params.id);
    saveDb();
    res.json({ ok: true });
  });

  app.patch('/api/admin/donors/:id', requireAdmin, (req: AuthedRequest, res) => {
    const donor = db.donors.find((d) => d.id === req.params.id);
    if (!donor) {
      res.status(404).json({ error: 'Donor not found' });
      return;
    }
    Object.assign(donor, stripUnsafePatchKeys(req.body));
    logAdminAction(req.currentUser!, 'Updated donor profile', 'donor', donor.id);
    saveDb();
    res.json({ donor: enrichLocation(donor) });
  });

  app.delete('/api/admin/donors/:id', requireAdmin, (req: AuthedRequest, res) => {
    db.donors = db.donors.filter((d) => d.id !== req.params.id);
    logAdminAction(req.currentUser!, 'Deleted donor record', 'donor', req.params.id);
    saveDb();
    res.json({ ok: true });
  });

  // 3. Blood Requests
  app.get('/api/admin/blood-requests', requireAdmin, (_req, res) => {
    res.json({
      requests: db.blood_requests.map(enrichLocation),
      summary: computeBloodRequestSummary(),
    });
  });

  app.patch('/api/admin/blood-requests/:id', requireAdmin, (req: AuthedRequest, res) => {
    const item = db.blood_requests.find((r) => r.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Blood request not found' });
      return;
    }
    const patch = stripUnsafePatchKeys(req.body);
    if ('show_requisition_publicly' in patch) {
      patch.show_requisition_publicly = Boolean(patch.show_requisition_publicly);
    }
    Object.assign(item, patch);
    const reqNote = req.body?.admin_notes ? ` Admin message: ${String(req.body.admin_notes).trim()}` : '';
    notifyUser(item.user_id, 'Blood Request Updated', `Your request for ${item.required_blood_group} is now ${item.status}.${reqNote}`, '/dashboard');
    logAdminAction(req.currentUser!, `Updated blood request (${item.status})`, 'blood_request', item.id, item.patient_name);
    saveDb();
    res.json({ request: item });
  });

  app.delete('/api/admin/blood-requests/:id', requireAdmin, (req: AuthedRequest, res) => {
    db.blood_requests = db.blood_requests.filter((r) => r.id !== req.params.id);
    logAdminAction(req.currentUser!, 'Deleted blood request', 'blood_request', req.params.id);
    saveDb();
    res.json({ ok: true });
  });

  // 4 & 5. Hospitals & Blood Banks
  app.get('/api/admin/facilities', requireAdmin, (_req, res) => {
    res.json({
      hospitals: db.hospitals.map((h) => ({ ...enrichLocation(h), kind: 'hospital' })),
      blood_banks: db.blood_banks.map((b) => ({ ...enrichLocation(b), kind: 'blood_bank' })),
    });
  });

  app.post('/api/admin/facilities/:kind', requireAdmin, (req: AuthedRequest, res) => {
    const { kind } = req.params;
    const collection = kind === 'blood_bank' ? db.blood_banks : db.hospitals;
    const item = {
      id: uuid(),
      kind: kind === 'blood_bank' ? 'blood_bank' : 'hospital',
      ...req.body,
      google_maps_url: sanitizeSafeHttpUrlServer(req.body.google_maps_url),
      services: Array.isArray(req.body.services) ? req.body.services : String(req.body.services || '').split(',').map((s: string) => s.trim()).filter(Boolean),
      is_published: req.body.is_published ?? true,
      created_at: nowIso(),
    };
    collection.unshift(item);
    logAdminAction(req.currentUser!, `Created ${kind}`, kind, item.id, item.name);
    saveDb();
    res.status(201).json({ facility: enrichLocation(item) });
  });

  app.patch('/api/admin/facilities/:kind/:id', requireAdmin, (req: AuthedRequest, res) => {
    const { kind, id } = req.params;
    const collection = kind === 'blood_bank' ? db.blood_banks : db.hospitals;
    const item = collection.find((x) => x.id === id);
    if (!item) {
      res.status(404).json({ error: 'Facility not found' });
      return;
    }
    const patch = stripUnsafePatchKeys(req.body);
    if (patch.google_maps_url !== undefined) {
      patch.google_maps_url = sanitizeSafeHttpUrlServer(patch.google_maps_url);
    }
    if (typeof patch.services === 'string') {
      patch.services = patch.services.split(',').map((s: string) => s.trim()).filter(Boolean);
    }
    Object.assign(item, patch);
    logAdminAction(req.currentUser!, `Updated ${kind}`, kind, id, item.name);
    saveDb();
    res.json({ facility: enrichLocation(item) });
  });

  app.delete('/api/admin/facilities/:kind/:id', requireAdmin, (req: AuthedRequest, res) => {
    const { kind, id } = req.params;
    if (kind === 'blood_bank') {
      db.blood_banks = db.blood_banks.filter((x) => x.id !== id);
    } else {
      db.hospitals = db.hospitals.filter((x) => x.id !== id);
    }
    logAdminAction(req.currentUser!, `Deleted ${kind}`, kind, id);
    saveDb();
    res.json({ ok: true });
  });

  // 6. Ambulances
  app.get('/api/admin/ambulances', requireAdmin, (_req, res) => {
    res.json({
      ambulances: db.ambulance_services.map((a) => enrichSubmitter(enrichLocation(a), a.submitted_by)),
    });
  });

  app.post('/api/admin/ambulances', requireAdmin, (req: AuthedRequest, res) => {
    const item = {
      id: uuid(),
      ...req.body,
      authorized_person: String(req.body?.authorized_person || '').trim(),
      vehicle_number: String(req.body?.vehicle_number || '').trim(),
      google_maps_url: sanitizeSafeHttpUrlServer(req.body.google_maps_url),
      submitted_by: req.body?.submitted_by || req.currentUser!.id,
      verification_status: req.body?.verification_status || 'approved',
      is_published: req.body.is_published ?? true,
      created_at: nowIso(),
    };
    db.ambulance_services.unshift(item);
    logAdminAction(req.currentUser!, 'Added ambulance service', 'ambulance', item.id, item.service_name);
    saveDb();
    res.status(201).json({ ambulance: enrichSubmitter(enrichLocation(item), item.submitted_by) });
  });

  app.patch('/api/admin/ambulances/:id', requireAdmin, (req: AuthedRequest, res) => {
    const item = db.ambulance_services.find((a) => a.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Ambulance not found' });
      return;
    }
    const prevStatus = item.verification_status;
    const prevNotes = item.admin_notes || '';
    const patch = stripUnsafePatchKeys(req.body);
    if (patch.google_maps_url !== undefined) {
      patch.google_maps_url = sanitizeSafeHttpUrlServer(patch.google_maps_url);
    }
    Object.assign(item, patch);
    if (item.submitted_by && (item.verification_status !== prevStatus || (item.admin_notes || '') !== prevNotes)) {
      const noteText = item.admin_notes ? ` Admin message: ${String(item.admin_notes).trim()}` : '';
      const statusLabel = item.verification_status === 'approved' ? 'Approved' : item.verification_status === 'rejected' ? 'Rejected' : 'Updated';
      notifyUser(
        item.submitted_by,
        `Ambulance Submission ${statusLabel}`,
        `Your ambulance "${item.service_name}" status is now ${item.verification_status || 'pending'}.${noteText}`,
        '/dashboard'
      );
    }
    logAdminAction(req.currentUser!, `Updated ambulance (${item.verification_status || 'approved'})`, 'ambulance', item.id, item.service_name);
    saveDb();
    res.json({ ambulance: enrichSubmitter(enrichLocation(item), item.submitted_by) });
  });

  app.delete('/api/admin/ambulances/:id', requireAdmin, (req: AuthedRequest, res) => {
    db.ambulance_services = db.ambulance_services.filter((a) => a.id !== req.params.id);
    logAdminAction(req.currentUser!, 'Deleted ambulance service', 'ambulance', req.params.id);
    saveDb();
    res.json({ ok: true });
  });

  // 7. Campaigns
  app.get('/api/admin/campaigns', requireAdmin, (_req, res) => {
    res.json({ campaigns: db.campaigns.map(enrichLocation) });
  });

  const normalizePartners = (raw: unknown): Array<{ name: string; logo_url?: string }> => {
    if (!Array.isArray(raw)) return [];
    return raw
      .map((p: any) => {
        const name = String(p?.name || '').trim();
        const rawLogo = String(p?.logo_url || '').trim();
        const logo_url = rawLogo && (rawLogo.startsWith('/') || /^https?:\/\//i.test(rawLogo)) ? rawLogo : '';
        return name ? (logo_url ? { name, logo_url } : { name }) : null;
      })
      .filter(Boolean) as Array<{ name: string; logo_url?: string }>;
  };

  app.post('/api/admin/campaigns', requireAdmin, (req: AuthedRequest, res) => {
    const partners = normalizePartners(req.body.collaborating_partners);
    const packets = Math.max(0, Math.floor(Number(req.body.blood_units_collected || 0)));
    const item: Record<string, any> = {
      id: uuid(),
      ...stripUnsafePatchKeys(req.body),
      gallery: Array.isArray(req.body.gallery) ? req.body.gallery : [],
      collaborating_partners: partners,
      supporting_partners: partners.length > 0 ? partners.map((p) => p.name).join(', ') : String(req.body.supporting_partners || '').trim(),
      total_participants: Math.max(0, Math.floor(Number(req.body.total_participants || 0))),
      blood_units_collected: Number.isFinite(packets) ? packets : 0,
      units_verified: packets > 0,
      is_published: req.body.is_published ?? true,
      created_at: nowIso(),
    };
    db.campaigns.unshift(item);
    logAdminAction(req.currentUser!, 'Created campaign', 'campaign', item.id, item.title);
    saveDb();
    res.status(201).json({ campaign: enrichLocation(item) });
  });

  app.patch('/api/admin/campaigns/:id', requireAdmin, (req: AuthedRequest, res) => {
    const item = db.campaigns.find((c) => c.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Campaign not found' });
      return;
    }
    const patch: Record<string, any> = stripUnsafePatchKeys(req.body);
    if ('collaborating_partners' in req.body) {
      const partners = normalizePartners(req.body.collaborating_partners);
      patch.collaborating_partners = partners;
      patch.supporting_partners = partners.length > 0 ? partners.map((p) => p.name).join(', ') : String(req.body.supporting_partners || '').trim();
    }
    if ('blood_units_collected' in req.body) {
      const packets = Math.max(0, Math.floor(Number(req.body.blood_units_collected || 0)));
      patch.blood_units_collected = Number.isFinite(packets) ? packets : 0;
      patch.units_verified = patch.blood_units_collected > 0;
    }
    Object.assign(item, patch);
    logAdminAction(req.currentUser!, 'Updated campaign', 'campaign', item.id, item.title);
    saveDb();
    res.json({ campaign: enrichLocation(item) });
  });

  app.delete('/api/admin/campaigns/:id', requireAdmin, (req: AuthedRequest, res) => {
    db.campaigns = db.campaigns.filter((c) => c.id !== req.params.id);
    logAdminAction(req.currentUser!, 'Deleted campaign', 'campaign', req.params.id);
    saveDb();
    res.json({ ok: true });
  });

  // 8. Blogs
  app.get('/api/admin/blogs', requireAdmin, (_req, res) => {
    res.json({
      blogs: db.blogs.map((b) => ({
        ...b,
        category_name: db.blog_categories.find((c) => c.id === b.category_id)?.name || 'General',
      })),
      categories: db.blog_categories,
    });
  });

  app.patch('/api/admin/blogs/:id', requireAdmin, (req: AuthedRequest, res) => {
    const blog = db.blogs.find((b) => b.id === req.params.id);
    if (!blog) {
      res.status(404).json({ error: 'Blog not found' });
      return;
    }
    const patch = stripUnsafePatchKeys(req.body);
    if (patch.content_html) patch.content_html = stripDangerousHtml(String(patch.content_html));
    if (patch.status === 'approved' && !blog.published_at) patch.published_at = nowIso();
    Object.assign(blog, patch);
    if (patch.status || patch.admin_notes !== undefined) {
      const noteText = blog.admin_notes ? ` Admin message: ${String(blog.admin_notes).trim()}` : '';
      notifyUser(blog.author_id, 'Blog Review Update', `Your article "${blog.title}" was marked ${blog.status}.${noteText}`, '/dashboard');
    }
    logAdminAction(req.currentUser!, `Updated blog (${blog.status})`, 'blog', blog.id, blog.title);
    saveDb();
    res.json({ blog });
  });

  app.delete('/api/admin/blogs/:id', requireAdmin, (req: AuthedRequest, res) => {
    db.blogs = db.blogs.filter((b) => b.id !== req.params.id);
    logAdminAction(req.currentUser!, 'Deleted blog', 'blog', req.params.id);
    saveDb();
    res.json({ ok: true });
  });

  // 9 & 10. Donations, Payment Settings (Super Admin) & Beneficiaries (Admin)
  app.get('/api/admin/fundraising', requireAdmin, (req: AuthedRequest, res) => {
    const isSuper = req.currentUser?.role === 'super_admin';
    res.json({
      payment_settings: isSuper ? getPaymentSettingsWithQrItems() : undefined,
      donations: isSuper ? db.donations : [],
      beneficiaries: db.beneficiary_applications.map((b) => enrichSubmitter(enrichLocation(b), b.user_id)),
      beneficiary_donations: isSuper ? db.beneficiary_donations : [],
    });
  });

  app.put('/api/admin/payment-settings', requireSuperAdmin, (req: AuthedRequest, res) => {
    const body = stripUnsafePatchKeys(req.body || {});
    const cleanedItems = Array.isArray(body.qr_items)
      ? body.qr_items
          .filter((item: any) => item && typeof item === 'object')
          .map((item: any, idx: number) => ({
            id: String(item.id || `qr-${Date.now()}-${idx}`).trim(),
            label: String(item.label || '').trim(),
            qr_code_url: item.qr_code_url ? String(item.qr_code_url).trim() : '',
            bank_name: String(item.bank_name || '').trim(),
            account_name: String(item.account_name || '').trim(),
            account_number: String(item.account_number || '').trim(),
            payment_instructions: String(item.payment_instructions || '').trim(),
          }))
      : undefined;
    if (cleanedItems && cleanedItems.length > 0) {
      const primary = cleanedItems[0];
      Object.assign(db.organization_payment_settings, {
        ...body,
        qr_code_url: primary.qr_code_url,
        bank_name: primary.bank_name,
        account_name: primary.account_name,
        account_number: primary.account_number,
        branch: '',
        payment_instructions: primary.payment_instructions || body.payment_instructions || db.organization_payment_settings.payment_instructions,
        qr_items: cleanedItems,
        updated_at: nowIso(),
      });
      db.site_settings = {
        ...db.site_settings,
        organization_qr_items: cleanedItems,
      } as any;
    } else {
      Object.assign(db.organization_payment_settings, body, { branch: '', updated_at: nowIso() });
    }
    logAdminAction(req.currentUser!, 'Updated organization QR & bank settings', 'payment_settings', 'org-pay-1');
    saveDb();
    res.json({ payment_settings: getPaymentSettingsWithQrItems() });
  });

  app.patch('/api/admin/donations/:id', requireSuperAdmin, (req: AuthedRequest, res) => {
    const item = db.donations.find((d) => d.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Donation not found' });
      return;
    }
    const { status, admin_notes } = req.body || {};
    if (!['pending_verification', 'verified', 'rejected'].includes(status)) {
      res.status(400).json({ error: 'Invalid status' });
      return;
    }
    item.status = status;
    item.admin_notes = admin_notes || '';
    item.verified_at = status === 'verified' ? nowIso() : undefined;
    const donNote = item.admin_notes ? ` Admin message: ${String(item.admin_notes).trim()}` : '';
    notifyUser(item.user_id, 'Donation Receipt Verification', `Your NPR ${item.amount} donation receipt was marked ${status.replace('_', ' ')}.${donNote}`, '/dashboard');
    logAdminAction(req.currentUser!, `Donation ${status}`, 'donation', item.id, `NPR ${item.amount}`);
    saveDb();
    res.json({ donation: item });
  });

  app.patch('/api/admin/beneficiaries/:id', requireAdmin, (req: AuthedRequest, res) => {
    const item = db.beneficiary_applications.find((b) => b.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Beneficiary application not found' });
      return;
    }
    Object.assign(item, stripUnsafePatchKeys(req.body));
    if (req.body.required_amount !== undefined) item.required_amount = Number(req.body.required_amount);
    if (req.body.collected_amount !== undefined) item.collected_amount = Number(req.body.collected_amount);
    if (req.body.additional_photos !== undefined) {
      item.additional_photos = Array.isArray(req.body.additional_photos) ? req.body.additional_photos : [];
    }
    if (req.body.video_url !== undefined) {
      item.video_url = req.body.video_url ? String(req.body.video_url).trim() : '';
    }
    const benNote = item.admin_notes ? ` Admin message: ${String(item.admin_notes).trim()}` : '';
    notifyUser(item.user_id, 'Beneficiary Case Update', `Your assistance case "${item.case_title}" status: ${item.status}.${benNote}`, '/dashboard');
    logAdminAction(req.currentUser!, `Updated beneficiary (${item.status})`, 'beneficiary', item.id, item.case_title);
    saveDb();
    res.json({ beneficiary: enrichSubmitter(enrichLocation(item), item.user_id) });
  });

  app.patch('/api/admin/beneficiary-donations/:id', requireSuperAdmin, (req: AuthedRequest, res) => {
    const item = db.beneficiary_donations.find((d) => d.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Beneficiary donation not found' });
      return;
    }
    const prevStatus = item.status;
    const { status } = req.body || {};
    if (!['pending_verification', 'verified', 'rejected'].includes(status)) {
      res.status(400).json({ error: 'Invalid status' });
      return;
    }
    item.status = status;
    const target = db.beneficiary_applications.find((b) => b.id === item.beneficiary_id);
    if (target && prevStatus !== 'verified' && status === 'verified') {
      target.collected_amount = Number(target.collected_amount || 0) + Number(item.amount || 0);
      if (target.collected_amount >= target.required_amount) {
        target.status = 'completed';
      }
    }
    notifyUser(
      item.user_id,
      'Support Receipt Updated',
      `Your NPR ${item.amount} support pledge for "${target?.case_title || 'beneficiary case'}" was marked ${status.replace('_', ' ')}.`,
      '/dashboard'
    );
    logAdminAction(req.currentUser!, `Beneficiary donation ${status}`, 'beneficiary_donation', item.id, `NPR ${item.amount}`);
    saveDb();
    res.json({ donation: item, beneficiary: target });
  });

  app.delete('/api/admin/donations/:id', requireSuperAdmin, (req: AuthedRequest, res) => {
    const exists = db.donations.some((d) => d.id === req.params.id);
    if (!exists) {
      res.status(404).json({ error: 'Donation not found' });
      return;
    }
    db.donations = db.donations.filter((d) => d.id !== req.params.id);
    logAdminAction(req.currentUser!, 'Deleted donation', 'donation', req.params.id);
    saveDb();
    res.json({ ok: true });
  });

  app.delete('/api/admin/beneficiaries/:id', requireAdmin, (req: AuthedRequest, res) => {
    const exists = db.beneficiary_applications.some((b) => b.id === req.params.id);
    if (!exists) {
      res.status(404).json({ error: 'Beneficiary application not found' });
      return;
    }
    db.beneficiary_applications = db.beneficiary_applications.filter((b) => b.id !== req.params.id);
    db.beneficiary_donations = db.beneficiary_donations.filter((d) => d.beneficiary_id !== req.params.id);
    logAdminAction(req.currentUser!, 'Deleted beneficiary application', 'beneficiary', req.params.id);
    saveDb();
    res.json({ ok: true });
  });

  app.delete('/api/admin/beneficiary-donations/:id', requireSuperAdmin, (req: AuthedRequest, res) => {
    const exists = db.beneficiary_donations.some((d) => d.id === req.params.id);
    if (!exists) {
      res.status(404).json({ error: 'Beneficiary donation not found' });
      return;
    }
    db.beneficiary_donations = db.beneficiary_donations.filter((d) => d.id !== req.params.id);
    logAdminAction(req.currentUser!, 'Deleted beneficiary donation', 'beneficiary_donation', req.params.id);
    saveDb();
    res.json({ ok: true });
  });

  // 11. Partners (Super Admin ONLY)
  app.get('/api/admin/partners', requireSuperAdmin, (_req, res) => {
    res.json({ partners: db.partner_organizations });
  });

  app.post('/api/admin/partners', requireSuperAdmin, (req: AuthedRequest, res) => {
    const item = { id: uuid(), ...req.body, display_order: Number(req.body.display_order || 0), is_published: req.body.is_published ?? true };
    db.partner_organizations.push(item);
    logAdminAction(req.currentUser!, 'Added partner organization', 'partner', item.id, item.name);
    saveDb();
    res.status(201).json({ partner: item });
  });

  app.patch('/api/admin/partners/:id', requireSuperAdmin, (req: AuthedRequest, res) => {
    const item = db.partner_organizations.find((p) => p.id === req.params.id);
    if (!item) { res.status(404).json({ error: 'Not found' }); return; }
    Object.assign(item, stripUnsafePatchKeys(req.body));
    logAdminAction(req.currentUser!, 'Updated partner organization', 'partner', item.id);
    saveDb();
    res.json({ partner: item });
  });

  app.delete('/api/admin/partners/:id', requireSuperAdmin, (req: AuthedRequest, res) => {
    db.partner_organizations = db.partner_organizations.filter((p) => p.id !== req.params.id);
    logAdminAction(req.currentUser!, 'Deleted partner organization', 'partner', req.params.id);
    saveDb();
    res.json({ ok: true });
  });

  // 12. Team Members (Super Admin ONLY)
  app.get('/api/admin/team', requireSuperAdmin, (_req, res) => {
    const sorted = [...db.team_members].sort(
      (a, b) => (Number(a.display_order) || 0) - (Number(b.display_order) || 0)
    );
    res.json({ team: sorted });
  });

  app.post('/api/admin/team', requireSuperAdmin, (req: AuthedRequest, res) => {
    const item = {
      id: uuid(),
      ...req.body,
      social_links: req.body.social_links || {},
      display_order: Number(req.body.display_order || 0),
      is_active: req.body.is_active ?? true,
    };
    db.team_members.push(item);
    logAdminAction(req.currentUser!, 'Added team member', 'team_member', item.id, item.full_name);
    saveDb();
    res.status(201).json({ member: item });
  });

  app.patch('/api/admin/team/:id', requireSuperAdmin, (req: AuthedRequest, res) => {
    const item = db.team_members.find((t) => t.id === req.params.id);
    if (!item) { res.status(404).json({ error: 'Not found' }); return; }
    const patch = stripUnsafePatchKeys(req.body);
    if (patch.display_order !== undefined && Number.isFinite(Number(patch.display_order))) {
      patch.display_order = Number(patch.display_order);
    }
    Object.assign(item, patch);
    logAdminAction(req.currentUser!, 'Updated team member', 'team_member', item.id);
    saveDb();
    res.json({ member: item });
  });

  app.delete('/api/admin/team/:id', requireSuperAdmin, (req: AuthedRequest, res) => {
    db.team_members = db.team_members.filter((t) => t.id !== req.params.id);
    logAdminAction(req.currentUser!, 'Deleted team member', 'team_member', req.params.id);
    saveDb();
    res.json({ ok: true });
  });

  // 13. Feedback
  app.get('/api/admin/feedback', requireAdmin, (_req, res) => {
    res.json({ feedback: db.feedback });
  });

  app.patch('/api/admin/feedback/:id', requireAdmin, (req: AuthedRequest, res) => {
    const item = db.feedback.find((f) => f.id === req.params.id);
    if (!item) { res.status(404).json({ error: 'Not found' }); return; }
    Object.assign(item, stripUnsafePatchKeys(req.body));
    saveDb();
    res.json({ feedback: item });
  });

  app.delete('/api/admin/feedback/:id', requireAdmin, (req: AuthedRequest, res) => {
    db.feedback = db.feedback.filter((f) => f.id !== req.params.id);
    saveDb();
    res.json({ ok: true });
  });

  // 14. Website Content Management (Super Admin ONLY)
  app.put('/api/admin/site-settings', requireSuperAdmin, (req: AuthedRequest, res) => {
    const incoming = req.body || {};
    if (incoming.terms_conditions?.pdf_url) {
      const pdfUrl = String(incoming.terms_conditions.pdf_url).trim();
      const safe = pdfUrl.startsWith('/') && !pdfUrl.startsWith('//')
        ? true
        : (() => {
            try {
              const p = new URL(pdfUrl);
              return p.protocol === 'http:' || p.protocol === 'https:';
            } catch {
              return false;
            }
          })();
      if (!safe) {
        res.status(400).json({ error: 'Invalid PDF URL. Only https://, http://, or local /paths are allowed.' });
        return;
      }
    }
    db.site_settings = { ...db.site_settings, ...incoming };
    logAdminAction(req.currentUser!, 'Updated website content settings', 'site_settings', 'global');
    saveDb();
    res.json({ site_settings: db.site_settings });
  });

  // 15. Location Hierarchy Management (Super Admin ONLY)
  app.post('/api/admin/locations/:level', requireSuperAdmin, (req: AuthedRequest, res) => {
    const { level } = req.params;
    const id = uuid();
    if (level === 'provinces') {
      const rec = { id, name: req.body.name, code: req.body.code || 'P', is_active: true };
      db.provinces.push(rec);
      saveDb();
      res.status(201).json({ item: rec });
      return;
    }
    if (level === 'districts') {
      const rec = { id, province_id: req.body.province_id, name: req.body.name, is_active: true };
      db.districts.push(rec);
      saveDb();
      res.status(201).json({ item: rec });
      return;
    }
    if (level === 'municipalities') {
      const rec = { id, district_id: req.body.district_id, name: req.body.name, municipality_type: req.body.municipality_type || 'Municipality', is_active: true };
      db.municipalities.push(rec);
      saveDb();
      res.status(201).json({ item: rec });
      return;
    }
    if (level === 'wards') {
      const wardNum = Number(req.body.ward_number || 1);
      const rec = { id, municipality_id: req.body.municipality_id, ward_number: wardNum, name: req.body.name || `Ward ${wardNum}`, is_active: true };
      db.wards.push(rec);
      saveDb();
      res.status(201).json({ item: rec });
      return;
    }
    res.status(400).json({ error: 'Invalid location level' });
  });

  app.delete('/api/admin/locations/:level/:id', requireSuperAdmin, (req: AuthedRequest, res) => {
    const { level, id } = req.params;
    if (level === 'provinces') db.provinces = db.provinces.filter((x) => x.id !== id);
    else if (level === 'districts') db.districts = db.districts.filter((x) => x.id !== id);
    else if (level === 'municipalities') db.municipalities = db.municipalities.filter((x) => x.id !== id);
    else if (level === 'wards') db.wards = db.wards.filter((x) => x.id !== id);
    saveDb();
    res.json({ ok: true });
  });

  // 16. Email Notifications Log (Super Admin ONLY)
  app.get('/api/admin/email-notifications', requireSuperAdmin, (_req, res) => {
    res.json({
      smtp_configured: isSmtpConfigured(),
      notification_email: getOrgNotificationEmail(),
      logs: Array.isArray(db.email_notifications) ? db.email_notifications : [],
    });
  });

  // 17. Hero Slideshow & Photo Gallery (Image URL Only)
  const isValidImageUrl = (raw: unknown): raw is string => {
    if (typeof raw !== 'string') return false;
    const val = raw.trim();
    if (!val || val.length > 2048 || val.startsWith('//') || /[\r\n\0\\]/.test(val)) return false;
    if (val.startsWith('/')) return true;
    try {
      const parsed = new URL(val);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  };

  app.get('/api/hero-slides', (_req, res) => {
    const slides = (db.hero_slides || [])
      .filter((s) => s.is_active !== false)
      .sort((a, b) => Number(a.display_order || 0) - Number(b.display_order || 0));
    res.json({ slides });
  });

  app.get('/api/gallery', (req, res) => {
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    let photos = (db.gallery_photos || [])
      .filter((g) => g.is_published !== false)
      .sort((a, b) => Number(a.display_order || 0) - Number(b.display_order || 0));
    if (category) {
      photos = photos.filter((g) => g.category === category);
    }
    res.json({ photos });
  });

  app.get('/api/admin/hero-slides', requireSuperAdmin, (_req, res) => {
    const slides = (db.hero_slides || [])
      .slice()
      .sort((a, b) => Number(a.display_order || 0) - Number(b.display_order || 0));
    res.json({ slides });
  });

  app.post('/api/admin/hero-slides', requireSuperAdmin, (req: AuthedRequest, res) => {
    const { image_url, alt_text, display_order, is_active } = req.body || {};
    if (!isValidImageUrl(image_url)) {
      res.status(400).json({ error: 'Please provide a valid image URL (https://, http://, or local /path). Data/base64 images are not allowed.' });
      return;
    }
    if (!Array.isArray(db.hero_slides)) db.hero_slides = [];
    const ts = nowIso();
    const slide = {
      id: uuid(),
      image_url: image_url.trim(),
      alt_text: String(alt_text || '').trim().slice(0, 300),
      display_order: Number.isFinite(Number(display_order)) ? Number(display_order) : db.hero_slides.length + 1,
      is_active: is_active !== false,
      created_at: ts,
      updated_at: ts,
    };
    db.hero_slides.push(slide);
    logAdminAction(req.currentUser!, `Added hero slide`, 'hero_slide', slide.id);
    saveDb();
    res.status(201).json({ slide });
  });

  app.patch('/api/admin/hero-slides/:id', requireSuperAdmin, (req: AuthedRequest, res) => {
    if (!Array.isArray(db.hero_slides)) db.hero_slides = [];
    const slide = db.hero_slides.find((s) => s.id === req.params.id);
    if (!slide) {
      res.status(404).json({ error: 'Slide not found' });
      return;
    }
    const { image_url, alt_text, display_order, is_active } = req.body || {};
    if (image_url !== undefined) {
      if (!isValidImageUrl(image_url)) {
        res.status(400).json({ error: 'Please provide a valid image URL (https://, http://, or local /path). Data/base64 images are not allowed.' });
        return;
      }
      slide.image_url = image_url.trim();
    }
    if (alt_text !== undefined) slide.alt_text = String(alt_text || '').trim().slice(0, 300);
    if (display_order !== undefined && Number.isFinite(Number(display_order))) slide.display_order = Number(display_order);
    if (typeof is_active === 'boolean') slide.is_active = is_active;
    slide.updated_at = nowIso();
    logAdminAction(req.currentUser!, `Updated hero slide`, 'hero_slide', slide.id);
    saveDb();
    res.json({ slide });
  });

  app.delete('/api/admin/hero-slides/:id', requireSuperAdmin, (req: AuthedRequest, res) => {
    if (!Array.isArray(db.hero_slides)) db.hero_slides = [];
    db.hero_slides = db.hero_slides.filter((s) => s.id !== req.params.id);
    logAdminAction(req.currentUser!, `Deleted hero slide`, 'hero_slide', req.params.id);
    saveDb();
    res.json({ ok: true });
  });

  app.get('/api/admin/gallery', requireSuperAdmin, (_req, res) => {
    const photos = (db.gallery_photos || [])
      .slice()
      .sort((a, b) => Number(a.display_order || 0) - Number(b.display_order || 0));
    res.json({ photos });
  });

  app.post('/api/admin/gallery', requireSuperAdmin, (req: AuthedRequest, res) => {
    const { title, category, caption, image_url, display_order, is_published } = req.body || {};
    if (!title || !String(title).trim()) {
      res.status(400).json({ error: 'Photo title is required.' });
      return;
    }
    if (!isValidImageUrl(image_url)) {
      res.status(400).json({ error: 'Please provide a valid image URL (https://, http://, or local /path). Data/base64 images are not allowed.' });
      return;
    }
    if (!Array.isArray(db.gallery_photos)) db.gallery_photos = [];
    const ts = nowIso();
    const photo = {
      id: uuid(),
      title: String(title).trim().slice(0, 180),
      category: String(category || 'Community Drives').trim().slice(0, 80) || 'Community Drives',
      caption: String(caption || '').trim().slice(0, 500),
      image_url: image_url.trim(),
      display_order: Number.isFinite(Number(display_order)) ? Number(display_order) : db.gallery_photos.length + 1,
      is_published: is_published !== false,
      created_at: ts,
      updated_at: ts,
    };
    db.gallery_photos.push(photo);
    logAdminAction(req.currentUser!, `Added gallery photo "${photo.title}"`, 'gallery_photo', photo.id);
    saveDb();
    res.status(201).json({ photo });
  });

  app.patch('/api/admin/gallery/:id', requireSuperAdmin, (req: AuthedRequest, res) => {
    if (!Array.isArray(db.gallery_photos)) db.gallery_photos = [];
    const photo = db.gallery_photos.find((g) => g.id === req.params.id);
    if (!photo) {
      res.status(404).json({ error: 'Gallery photo not found' });
      return;
    }
    const { title, category, caption, image_url, display_order, is_published } = req.body || {};
    if (title !== undefined) {
      if (!String(title).trim()) {
        res.status(400).json({ error: 'Photo title cannot be empty.' });
        return;
      }
      photo.title = String(title).trim().slice(0, 180);
    }
    if (category !== undefined) photo.category = String(category || 'Community Drives').trim().slice(0, 80) || 'Community Drives';
    if (caption !== undefined) photo.caption = String(caption || '').trim().slice(0, 500);
    if (image_url !== undefined) {
      if (!isValidImageUrl(image_url)) {
        res.status(400).json({ error: 'Please provide a valid image URL (https://, http://, or local /path). Data/base64 images are not allowed.' });
        return;
      }
      photo.image_url = image_url.trim();
    }
    if (display_order !== undefined && Number.isFinite(Number(display_order))) photo.display_order = Number(display_order);
    if (typeof is_published === 'boolean') photo.is_published = is_published;
    photo.updated_at = nowIso();
    logAdminAction(req.currentUser!, `Updated gallery photo "${photo.title}"`, 'gallery_photo', photo.id);
    saveDb();
    res.json({ photo });
  });

  app.delete('/api/admin/gallery/:id', requireSuperAdmin, (req: AuthedRequest, res) => {
    if (!Array.isArray(db.gallery_photos)) db.gallery_photos = [];
    db.gallery_photos = db.gallery_photos.filter((g) => g.id !== req.params.id);
    logAdminAction(req.currentUser!, `Deleted gallery photo`, 'gallery_photo', req.params.id);
    saveDb();
    res.json({ ok: true });
  });

  // 22. Terms & Conditions / Official Policy PDF
  app.get('/api/terms', (_req, res) => {
    const terms = db.site_settings?.terms_conditions || {
      title: 'Terms, Conditions & Official Regulations',
      summary:
        'Guidelines for voluntary blood donation, emergency blood coordination, privacy protection, and fundraising transparency.',
      pdf_url: '',
      pdf_title: 'Official Laws & Regulations (PDF)',
      pdf_file_name: '',
      effective_date: '',
      custom_notes: '',
      updated_at: nowIso(),
    };
    res.json({ terms });
  });

  app.put('/api/admin/terms', requireSuperAdmin, (req: AuthedRequest, res) => {
    const {
      title,
      summary,
      pdf_url,
      pdf_title,
      pdf_file_name,
      effective_date,
      custom_notes,
      clauses,
      contact_heading,
      contact_heading_ne,
      contact_description,
      contact_description_ne,
    } = req.body || {};
    const trimmedPdfUrl = String(pdf_url || '').trim();
    if (trimmedPdfUrl && !isValidImageUrl(trimmedPdfUrl)) {
      res.status(400).json({ error: 'Please provide a valid PDF URL (https://, http://, or local /path). JavaScript/data URLs are not allowed.' });
      return;
    }
    const normalizedClauses = Array.isArray(clauses)
      ? clauses
          .map((c: any, idx: number) => ({
            id: String(c?.id || `clause-${idx + 1}`).trim(),
            enTitle: String(c?.enTitle || '').trim(),
            neTitle: String(c?.neTitle || '').trim(),
            enBody: Array.isArray(c?.enBody)
              ? c.enBody.map((p: any) => String(p ?? '').trim()).filter(Boolean)
              : [],
            neBody: Array.isArray(c?.neBody)
              ? c.neBody.map((p: any) => String(p ?? '').trim()).filter(Boolean)
              : [],
          }))
          .filter((c: any) => c.enTitle || c.neTitle || c.enBody.length > 0 || c.neBody.length > 0)
      : undefined;
    const updated = {
      title: String(title || 'Terms, Conditions & Official Regulations').trim(),
      summary: String(summary || '').trim(),
      pdf_url: trimmedPdfUrl,
      pdf_title: String(pdf_title || 'Official Laws & Regulations (PDF)').trim(),
      pdf_file_name: String(pdf_file_name || '').trim(),
      effective_date: String(effective_date || '').trim(),
      custom_notes: String(custom_notes || '').trim(),
      ...(normalizedClauses !== undefined ? { clauses: normalizedClauses } : {}),
      contact_heading: String(contact_heading || '').trim(),
      contact_heading_ne: String(contact_heading_ne || '').trim(),
      contact_description: String(contact_description || '').trim(),
      contact_description_ne: String(contact_description_ne || '').trim(),
      updated_at: nowIso(),
    };
    db.site_settings = { ...db.site_settings, terms_conditions: updated };
    logAdminAction(req.currentUser!, 'Updated Terms & Conditions / Policy PDF', 'site_settings', 'terms_conditions');
    saveDb();
    res.json({ terms: updated });
  });

  // 23. Explore Portal Card Photos (Admin-Managed)
  const ALLOWED_PORTAL_CARD_ROUTES = new Set([
    '/donors',
    '/donor-register',
    '/hospitals',
    '/ambulances',
    '/campaigns',
    '/gallery',
    '/fundraising',
    '/blogs',
  ]);

  app.get('/api/portal-card-images', (_req, res) => {
    const images =
      db.site_settings?.portal_card_images && typeof db.site_settings.portal_card_images === 'object'
        ? db.site_settings.portal_card_images
        : {};
    res.json({ images });
  });

  app.put('/api/admin/portal-card-images', requireSuperAdmin, (req: AuthedRequest, res) => {
    const raw = req.body?.images;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      res.status(400).json({ error: 'Invalid images payload.' });
      return;
    }
    const cleaned: Record<string, string> = {};
    for (const [route, value] of Object.entries(raw as Record<string, unknown>)) {
      if (!ALLOWED_PORTAL_CARD_ROUTES.has(route)) continue;
      const url = String(value || '').trim();
      if (!url) continue;
      if (!isValidImageUrl(url)) {
        res.status(400).json({ error: `Invalid image URL for ${route}. Use https://, http://, or a local /path.` });
        return;
      }
      cleaned[route] = url;
    }
    db.site_settings = { ...db.site_settings, portal_card_images: cleaned };
    logAdminAction(req.currentUser!, 'Updated Explore Portal card photos', 'site_settings', 'portal_card_images');
    saveDb();
    res.json({ images: cleaned });
  });

  // 23b. Community Voice (Admin-Curated Section Settings & Voices)
  const DEFAULT_COMMUNITY_VOICE_CONFIG = {
    show_section: true,
    eyebrow_en: 'Community Voice',
    eyebrow_ne: 'समुदायको आवाज',
    heading_en: 'What People Say About Us',
    heading_ne: 'लक्ष्मी ब्लड कनेक्ट्सबारे सकारात्मक विचारहरू',
    subheading_en: 'Positive words and encouragement shared about Laxmi Blood Connects.',
    subheading_ne: 'लक्ष्मी ब्लड कनेक्ट्सको मानवीय सेवाबारे व्यक्त गरिएका सकारात्मक विचार र शुभेच्छाहरू।',
    empty_title_en: 'Community Voices Coming Soon',
    empty_title_ne: 'समुदायको आवाज चाँडै थपिँदैछ',
    empty_desc_en: 'Positive messages and endorsements published by our team will be featured here.',
    empty_desc_ne: 'प्रशासक प्यानलबाट प्रकाशित गरिएका सकारात्मक सन्देशहरू यहाँ देखिनेछन्।',
    layout_style: 'grid' as const,
    columns: 3 as const,
    card_theme: 'classic' as const,
    show_share_buttons: true,
    show_photos: true,
  };

  const normalizeCommunityVoiceConfig = (raw: unknown) => {
    const src = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const pickStr = (key: keyof typeof DEFAULT_COMMUNITY_VOICE_CONFIG, max = 500) => {
      const val = src[key];
      if (typeof val === 'string') return val.trim().slice(0, max);
      return String(DEFAULT_COMMUNITY_VOICE_CONFIG[key]);
    };
    const layout = src.layout_style === 'list' || src.layout_style === 'spotlight' ? src.layout_style : 'grid';
    const columns = Number(src.columns) === 2 ? 2 : 3;
    const card_theme = src.card_theme === 'warm' || src.card_theme === 'crimson' ? src.card_theme : 'classic';
    return {
      show_section: src.show_section !== false,
      eyebrow_en: pickStr('eyebrow_en', 80),
      eyebrow_ne: pickStr('eyebrow_ne', 80),
      heading_en: pickStr('heading_en', 160),
      heading_ne: pickStr('heading_ne', 160),
      subheading_en: pickStr('subheading_en', 500),
      subheading_ne: pickStr('subheading_ne', 500),
      empty_title_en: pickStr('empty_title_en', 140),
      empty_title_ne: pickStr('empty_title_ne', 140),
      empty_desc_en: pickStr('empty_desc_en', 400),
      empty_desc_ne: pickStr('empty_desc_ne', 400),
      layout_style: layout,
      columns,
      card_theme,
      show_share_buttons: src.show_share_buttons !== false,
      show_photos: src.show_photos !== false,
    };
  };

  const normalizeCommunityVoicesList = (rawList: unknown): Array<Record<string, any>> => {
    if (!Array.isArray(rawList)) return [];
    const now = new Date().toISOString();
    return rawList
      .map((item, idx) => {
        const entry = (item || {}) as Record<string, unknown>;
        const name = String(entry.name || '').trim().slice(0, 120);
        const role_title = String(entry.role_title || '').trim().slice(0, 160);
        const organization = String(entry.organization || '').trim().slice(0, 160);
        const quote = String(entry.quote || '').trim().slice(0, 2000);
        const rawPhoto = String(entry.photo_url || '').trim();
        const photo_url = rawPhoto && isValidImageUrl(rawPhoto) ? rawPhoto : '';
        const rawProfile = String(entry.profile_url || '').trim();
        let profile_url = '';
        if (rawProfile) {
          try {
            const parsed = new URL(rawProfile);
            if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
              profile_url = rawProfile;
            }
          } catch {
            profile_url = '';
          }
        }
        const display_order = Number.isFinite(Number(entry.display_order))
          ? Number(entry.display_order)
          : idx + 1;
        return {
          id: String(entry.id || crypto.randomUUID()).trim() || crypto.randomUUID(),
          name,
          role_title,
          organization,
          quote,
          photo_url,
          profile_url,
          featured: Boolean(entry.featured),
          display_order,
          is_published: entry.is_published !== false,
          created_at: String(entry.created_at || now),
          updated_at: now,
        };
      })
      .filter((v) => v.name.length > 0 && v.quote.length > 0)
      .sort((a, b) => a.display_order - b.display_order || b.created_at.localeCompare(a.created_at));
  };

  const unpackCommunityVoiceStore = (stored: unknown) => {
    if (Array.isArray(stored)) {
      return {
        config: { ...DEFAULT_COMMUNITY_VOICE_CONFIG },
        voices: normalizeCommunityVoicesList(stored),
      };
    }
    if (stored && typeof stored === 'object') {
      const obj = stored as Record<string, unknown>;
      return {
        config: normalizeCommunityVoiceConfig(obj.config),
        voices: normalizeCommunityVoicesList(obj.voices),
      };
    }
    return {
      config: { ...DEFAULT_COMMUNITY_VOICE_CONFIG },
      voices: [] as Array<Record<string, any>>,
    };
  };

  app.get('/api/community-voices', (_req, res) => {
    const { config, voices } = unpackCommunityVoiceStore(db.site_settings?.community_voices);
    res.json({
      config,
      voices: voices.filter((v) => v.is_published !== false),
    });
  });

  app.get('/api/admin/community-voices', requireAdmin, (_req, res) => {
    const { config, voices } = unpackCommunityVoiceStore(db.site_settings?.community_voices);
    res.json({ config, voices });
  });

  app.put('/api/admin/community-voices', requireAdmin, (req: AuthedRequest, res) => {
    const current = unpackCommunityVoiceStore(db.site_settings?.community_voices);
    const hasVoices = Array.isArray(req.body?.voices);
    const hasConfig = req.body?.config && typeof req.body.config === 'object';
    if (!hasVoices && !hasConfig) {
      res.status(400).json({ error: 'Invalid community voices payload.' });
      return;
    }
    const cleanedVoices = hasVoices ? normalizeCommunityVoicesList(req.body.voices) : current.voices;
    const cleanedConfig = hasConfig ? normalizeCommunityVoiceConfig(req.body.config) : current.config;
    db.site_settings = {
      ...db.site_settings,
      community_voices: { config: cleanedConfig, voices: cleanedVoices },
    };
    logAdminAction(req.currentUser!, 'Updated Community Voice section', 'site_settings', 'community_voices');
    saveDb();
    res.json({ config: cleanedConfig, voices: cleanedVoices });
  });

  // 23c. Total Donors Mobilized (Admin-Controlled Live Value — Numbers, Text & Symbols)
  const readTotalMobilized = (): string => {
    const raw = (db.site_settings as any)?.total_mobilized;
    if (raw === null || raw === undefined) return '0';
    if (typeof raw === 'object') {
      const val = raw.value !== undefined ? raw.value : raw.count;
      return String(val ?? '0').trim() || '0';
    }
    return String(raw).trim() || '0';
  };

  app.get('/api/total-mobilized', (_req, res) => {
    const value = readTotalMobilized();
    res.json({ value, count: value });
  });

  app.put('/api/admin/total-mobilized', requireAdmin, (req: AuthedRequest, res) => {
    const raw = req.body?.value !== undefined ? req.body.value : req.body?.count;
    const value = String(raw ?? '').trim().slice(0, 60);
    if (!value) {
      res.status(400).json({ error: 'Please enter a value (numbers, text, or symbols).' });
      return;
    }
    const numericIfPure = /^\d+$/.test(value) ? Number(value) : undefined;
    db.site_settings = {
      ...db.site_settings,
      total_mobilized: {
        value,
        count: numericIfPure !== undefined ? numericIfPure : value,
        updated_at: new Date().toISOString(),
      },
    };
    logAdminAction(
      req.currentUser!,
      `Updated Total Donors Mobilized to ${value}`,
      'site_settings',
      'total_mobilized'
    );
    saveDb();
    res.json({ value, count: value });
  });

  // 24. Portal Assistant Chatbot (Server-side Groq API Proxy)
  const CHAT_PORTAL_ROUTES: Array<{
    path: string;
    labelEn: string;
    labelNe: string;
    keywords: string[];
  }> = [
    {
      path: '/donors#request-blood',
      labelEn: 'Request Blood',
      labelNe: 'रगत माग गर्नुहोस्',
      keywords: ['request blood', 'need blood', 'blood request', 'emergency blood', 'रगत माग', 'रगत चाहियो', 'आपतकालीन'],
    },
    {
      path: '/donors',
      labelEn: 'Find Donors',
      labelNe: 'दाता खोज्नुहोस्',
      keywords: ['find donor', 'donors', 'search donor', 'blood group', 'दाता खोज'],
    },
    {
      path: '/donor-register',
      labelEn: 'Become a Donor',
      labelNe: 'दाता बन्नुहोस्',
      keywords: ['become a donor', 'donate blood', 'donor register', 'register as donor', 'रक्तदान', 'दाता बन्नु'],
    },
    {
      path: '/hospitals',
      labelEn: 'Hospitals & Red Cross',
      labelNe: 'अस्पताल र रेडक्रस',
      keywords: ['hospital', 'blood bank', 'red cross', 'nrcs', 'अस्पताल', 'ब्लड बैंक', 'रेडक्रस'],
    },
    {
      path: '/ambulances',
      labelEn: 'Emergency Ambulances',
      labelNe: 'एम्बुलेन्स सेवा',
      keywords: ['ambulance', 'ems', 'एम्बुलेन्स'],
    },
    {
      path: '/campaigns',
      labelEn: 'Blood Drives & Campaigns',
      labelNe: 'अभियान र क्याम्प',
      keywords: ['campaign', 'camp', 'blood drive', 'event', 'अभियान', 'क्याम्प'],
    },
    {
      path: '/gallery',
      labelEn: 'Photo Gallery',
      labelNe: 'फोटो ग्यालरी',
      keywords: ['gallery', 'photo', 'picture', 'ग्यालरी', 'फोटो'],
    },
    {
      path: '/fundraising',
      labelEn: 'Fundraising & Support',
      labelNe: 'आर्थिक सहयोग',
      keywords: ['fundraising', 'donate money', 'financial', 'beneficiary', 'qr', 'सहयोग', 'फन्ड'],
    },
    {
      path: '/blogs',
      labelEn: 'Health Blogs',
      labelNe: 'स्वास्थ्य ब्लग',
      keywords: ['blog', 'article', 'guide', 'news', 'ब्लग', 'लेख'],
    },
    {
      path: '/terms',
      labelEn: 'Terms & Regulations',
      labelNe: 'नियम तथा सर्तहरू',
      keywords: ['terms', 'condition', 'regulation', 'policy', 'law', 'pdf', 'नियम', 'सर्त'],
    },
    {
      path: '/feedback',
      labelEn: 'Share Feedback',
      labelNe: 'प्रतिक्रिया पठाउनुहोस्',
      keywords: ['feedback', 'suggestion', 'complaint', 'प्रतिक्रिया'],
    },
    {
      path: '/login',
      labelEn: 'Sign In',
      labelNe: 'साइन इन',
      keywords: ['login', 'sign in', 'account', 'लगइन'],
    },
    {
      path: '/dashboard',
      labelEn: 'My Dashboard',
      labelNe: 'मेरो ड्यासबोर्ड',
      keywords: ['dashboard', 'my profile', 'ड्यासबोर्ड'],
    },
  ];

  function detectChatNavigation(text: string, lang: 'en' | 'ne') {
    const q = text.toLowerCase();
    const matched = CHAT_PORTAL_ROUTES.filter((r) => r.keywords.some((kw) => q.includes(kw)));
    const actions = matched.slice(0, 4).map((r) => ({
      label: lang === 'ne' ? r.labelNe : r.labelEn,
      path: r.path,
    }));
    const wantsAutoNav =
      /(take me to|go to|open|navigate to|show me|खोल्नुहोस्|लैजानुहोस्|जान चाहन्छु)/i.test(text);
    const navigateTo = wantsAutoNav && matched.length > 0 ? matched[0].path : null;
    return { actions, navigateTo };
  }

  app.post('/api/chat', async (req, res) => {
    const rawMessages = req.body?.messages;
    const lang: 'en' | 'ne' = req.body?.lang === 'ne' ? 'ne' : 'en';

    if (!Array.isArray(rawMessages) || rawMessages.length === 0) {
      res.status(400).json({ error: 'Please provide at least one message.' });
      return;
    }

    const sanitizedMessages = rawMessages
      .slice(-10)
      .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
      .map((m) => ({
        role: m.role as 'user' | 'assistant',
        content: m.content.trim().slice(0, 800),
      }))
      .filter((m) => m.content.length > 0);

    if (sanitizedMessages.length === 0) {
      res.status(400).json({ error: 'Message content cannot be empty.' });
      return;
    }

    const latestUserText =
      [...sanitizedMessages].reverse().find((m) => m.role === 'user')?.content || '';
    const { actions, navigateTo } = detectChatNavigation(latestUserText, lang);
    const defaultActions =
      actions.length > 0
        ? actions
        : [
            { label: lang === 'ne' ? 'दाता खोज्नुहोस्' : 'Find Donors', path: '/donors' },
            { label: lang === 'ne' ? 'रगत माग गर्नुहोस्' : 'Request Blood', path: '/donors#request-blood' },
            { label: lang === 'ne' ? 'दाता बन्नुहोस्' : 'Become a Donor', path: '/donor-register' },
            { label: lang === 'ne' ? 'अस्पताल र रेडक्रस' : 'Hospitals & Red Cross', path: '/hospitals' },
          ];

    const groqApiKey = String(process.env.GROQ_API_KEY || '').trim();
    const rawGroqModel = String(process.env.GROQ_MODEL || '').trim();
    const RETIRED_OR_TYPO_GROQ_MODELS = new Set([
      '',
      'llama-3.3-70b-versatile',
      'lama-3.3-70b-versatile',
    ]);
    const groqModel = RETIRED_OR_TYPO_GROQ_MODELS.has(rawGroqModel)
      ? 'openai/gpt-oss-120b'
      : rawGroqModel;

    if (!groqApiKey) {
      const guideReply =
        lang === 'ne'
          ? `लक्ष्मी ब्लड कनेक्ट्स (LBC Nepal) नेपालभरका ७७ वटै जिल्लामा स्वैच्छिक रक्तदाता, १७० प्रमाणित अस्पताल/ब्लड बैंक/रेडक्रस केन्द्र, र आपतकालीन एम्बुलेन्स सम्पर्क जोड्ने पोर्टल हो। आपतकालीन रगत माग गर्न खाता अनिवार्य छैन। सिधै तलको बटन थिचेर पृष्ठ खोल्नुहोस्।\n\nसम्पर्क: +977 980-1676007 (वैकल्पिक: +977 970-9030500) | laxmibloodconnects@gmail.com (मलंगवा, सर्लाही)।\n(नोट: पूर्ण AI उत्तरको लागि सर्भरमा GROQ_API_KEY सेट गर्नुपर्छ।)`
          : `Laxmi Blood Connects (LBC Nepal) connects voluntary blood donors, 170 verified hospitals, blood banks & Nepal Red Cross centers across all 77 districts of Nepal, and emergency ambulances. Emergency blood requests do NOT require an account. Use the buttons below to jump straight to any page.\n\nContact Desk: +977 980-1676007 (Secondary: +977 970-9030500) | laxmibloodconnects@gmail.com (Malangwa, Sarlahi, Nepal).\n(Note: Live Groq AI replies activate once GROQ_API_KEY is configured on the server.)`;

      res.json({
        reply: guideReply,
        actions: defaultActions,
        navigateTo,
        mode: 'guide_fallback',
      });
      return;
    }

    const systemPrompt = [
      'You are the helpful, concise assistant for Laxmi Blood Connects (LBC Nepal), a free voluntary blood donation and emergency coordination portal in Nepal.',
      'Portal pages you can guide users to:',
      '- Home (/) — live Pending Requests, Fulfilled Requests, Total Requests, and Verified Donors counters, hero slideshow, Explore Portal cards.',
      '- Find Donors & Emergency Blood Request (/donors and /donors#request-blood) — search consented donors by blood group & Nepal province/district/municipality. ANYONE can submit an emergency blood request without creating an account. A hospital blood request form or doctor prescription photo is required (can take with camera or upload). Optional fields: department, bed number.',
      '- Become a Donor (/donor-register) — register as a voluntary blood donor with optional last donation date (no hard 3-month blocking restriction on submitting).',
      '- Hospitals, Blood Banks & Red Cross (/hospitals) — 170 verified real-world Nepal records (122 government, private & teaching hospitals + 48 NRCS blood banks & chapters) covering all 77 districts across all 7 provinces with phone numbers and Google Maps links.',
      '- Emergency Ambulances (/ambulances) — 24/7 ambulance contact numbers.',
      '- Campaigns (/campaigns) — upcoming and completed blood drives.',
      '- Photo Gallery (/gallery) — community photos.',
      '- Fundraising (/fundraising) — donations & verified patient financial support.',
      '- Health Blogs (/blogs) — blood science & donation awareness.',
      '- Terms & Regulations (/terms) — official rules & downloadable policy PDF (linked in footer).',
      '- Feedback (/feedback) — send suggestions/feedback (linked in footer).',
      '- Language switcher — EN / NE toggle in the top header (translates the whole portal automatically).',
      '- Contact Desk — Primary Phone/WhatsApp: +977 980-1676007, Secondary Phone: +977 970-9030500, Email: laxmibloodconnects@gmail.com, Address: Malangwa, Sarlahi, Nepal, 45800.',
      '- Developer — Developed by Niten Yadav, Web Developer (+977-9801972382, nitenydv382@gmail.com).',
      'Rules: Keep answers short (2-5 sentences), warm, clear, plain text ONLY (do NOT use markdown bold **asterisks** or headings), and strictly accurate to LBC Nepal. Never invent phone numbers, fake donor names, or medical diagnoses. Reply in Nepali if lang is "ne" or if the user writes in Nepali; otherwise reply in English.',
    ].join('\n');

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 20000);
    try {
      const apiRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${groqApiKey}`,
        },
        body: JSON.stringify({
          model: groqModel,
          messages: [{ role: 'system', content: systemPrompt }, ...sanitizedMessages],
          temperature: 0.3,
          max_tokens: 800,
        }),
        signal: controller.signal,
      });

      if (!apiRes.ok) {
        const errBody = await apiRes.text().catch(() => '');
        const safeDetail = errBody.replace(/gsk_[A-Za-z0-9_-]+/g, '[redacted]').slice(0, 200);
        console.error('Groq chat upstream error:', apiRes.status, safeDetail);
        res.status(502).json({
          error: 'Assistant service is temporarily unavailable. Please try again shortly.',
        });
        return;
      }

      const data = (await apiRes.json()) as any;
      const rawReply = String(data?.choices?.[0]?.message?.content || '').trim();
      const reply = rawReply
        .replace(/<think>[\s\S]*?<\/think>/gi, '')
        .replace(/\*\*/g, '')
        .trim();
      if (!reply) {
        res.status(502).json({ error: 'Received an empty response from the assistant.' });
        return;
      }

      res.json({
        reply,
        actions: defaultActions,
        navigateTo,
        mode: 'groq',
      });
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        res.status(504).json({ error: 'Assistant request timed out. Please try again.' });
        return;
      }
      console.error('Chat proxy error:', err?.message || err);
      res.status(502).json({ error: 'Unable to reach assistant service right now.' });
    } finally {
      clearTimeout(timeoutId);
    }
  });

  // ==========================================================================
  // VITE / STATIC SERVING
  // ==========================================================================
  // Long-term immutable cache headers for timestamped local images and brand assets
  app.use((req, res, next) => {
    if (
      req.method === 'GET' &&
      (req.path.startsWith('/src/assets/images/') || req.path.startsWith('/assets/'))
    ) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    }
    next();
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(
      express.static(distDir, {
        maxAge: '30d',
        index: false,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('manifest.webmanifest')) {
            res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
            res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
          } else if (filePath.endsWith('sw.js') || filePath.endsWith('registerSW.js')) {
            res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
            if (filePath.endsWith('sw.js')) {
              res.setHeader('Service-Worker-Allowed', '/');
            }
          } else if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          } else if (/\.(jpg|jpeg|png|webp|svg|woff2?)$/i.test(filePath)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: false,
        hmr: false,
        watch: process.env.DISABLE_HMR === 'true' ? null : undefined,
      },
      plugins: [
        {
          name: 'disable-hmr-websocket-connect',
          transform(code, id) {
            if (id.includes('vite/dist/client/client.mjs')) {
              return code
                .replace(
                  'transport.connect(createHMRHandler(handleMessage));',
                  '/* HMR WebSocket disabled in middleware mode */'
                )
                .replace(
                  'else throw new SendBeforeConnectError("send was called before connect");',
                  'else return;'
                );
            }
          },
        },
      ],
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Laxmi Blood Connect server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
