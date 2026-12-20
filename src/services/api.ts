import { isSupabaseConfigured, supabase } from '@/src/lib/supabase';
import type {
  AdminActivityLog,
  AdminOverviewStats,
  AmbulanceService,
  AppNotification,
  BeneficiaryApplication,
  BeneficiaryDonation,
  BlogCategory,
  BlogPost,
  BloodRequest,
  BloodRequestSummary,
  Campaign,
  District,
  Donor,
  DonorApplication,
  EmailNotificationLog,
  FeedbackItem,
  GalleryPhoto,
  HeroSlide,
  MedicalFacility,
  Municipality,
  OrganizationDonation,
  OrganizationPaymentSettings,
  PartnerOrganization,
  Profile,
  Province,
  SiteSettings,
  TeamMember,
  TermsSettings,
  Ward,
} from '@/src/types/lbc';

let memoryBearerToken: string | null = null;

export function setMemoryAuthToken(token: string | null) {
  memoryBearerToken = token;
}

export function getMemoryAuthToken(): string | null {
  return memoryBearerToken;
}

const responseCache = new Map<string, { data: unknown; expiresAt: number }>();
const inflightRequests = new Map<string, Promise<unknown>>();

export function invalidatePublicCache(prefix?: string) {
  if (!prefix) {
    responseCache.clear();
    return;
  }
  for (const key of responseCache.keys()) {
    if (key.startsWith(prefix)) responseCache.delete(key);
  }
}

async function cachedApiFetch<T>(path: string, ttlMs: number): Promise<T> {
  const now = Date.now();
  const cached = responseCache.get(path);
  if (cached && cached.expiresAt > now) {
    return cached.data as T;
  }
  const existing = inflightRequests.get(path);
  if (existing) {
    return existing as Promise<T>;
  }
  const promise = apiFetch<T>(path)
    .then((data) => {
      responseCache.set(path, { data, expiresAt: Date.now() + ttlMs });
      return data;
    })
    .finally(() => {
      inflightRequests.delete(path);
    });
  inflightRequests.set(path, promise);
  return promise;
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init?.headers as Record<string, string>) || {}),
  };
  if (memoryBearerToken) {
    headers.Authorization = `Bearer ${memoryBearerToken}`;
  }
  const res = await fetch(path, { ...init, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function uploadFileToStorage(
  bucket: string,
  file: File
): Promise<string> {
  if (isSupabaseConfigured && supabase) {
    const ext = file.name.split('.').pop() || 'bin';
    const filePath = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const { error } = await supabase.storage.from(bucket).upload(filePath, file, {
      upsert: false,
      contentType: file.type,
    });
    if (error) throw new Error(error.message);
    if (bucket === 'donation-receipts' || bucket === 'beneficiary-documents') {
      return `${bucket}/${filePath}`;
    }
    const { data } = supabase.storage.from(bucket).getPublicUrl(filePath);
    return data.publicUrl;
  }

  const base64Data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read selected file'));
    reader.readAsDataURL(file);
  });

  const result = await apiFetch<{ url: string }>('/api/upload', {
    method: 'POST',
    body: JSON.stringify({
      bucket,
      fileName: file.name,
      mimeType: file.type,
      base64Data,
    }),
  });
  return result.url;
}

export const lbcApi = {
  // Locations
  async getLocations(): Promise<{
    provinces: Province[];
    districts: District[];
    municipalities: Municipality[];
    wards: Ward[];
  }> {
    if (isSupabaseConfigured && supabase) {
      const [p, d, m, w] = await Promise.all([
        supabase.from('locations_provinces').select('*').eq('is_active', true).order('name'),
        supabase.from('locations_districts').select('*').eq('is_active', true).order('name'),
        supabase.from('locations_municipalities').select('*').eq('is_active', true).order('name'),
        supabase.from('locations_wards').select('*').eq('is_active', true).order('ward_number'),
      ]);
      return {
        provinces: (p.data || []) as Province[],
        districts: (d.data || []) as District[],
        municipalities: (m.data || []) as Municipality[],
        wards: (w.data || []) as Ward[],
      };
    }
    return cachedApiFetch('/api/locations', 5 * 60 * 1000);
  },

  // Homepage
  async getHomepageData(): Promise<{
    site_settings: SiteSettings;
    visitors_count?: number;
    blood_request_summary?: BloodRequestSummary;
    stats: {
      verified_donors: number;
      blood_requests_pending: number;
      blood_requests_fulfilled: number;
      blood_requests_total: number;
      blood_units_collected: number;
      active_campaigns: number;
      completed_campaigns: number;
      verified_donations_npr: number;
    };
    featured_donors: Donor[];
    partners: PartnerOrganization[];
    campaigns: Campaign[];
    blogs: BlogPost[];
    beneficiaries: BeneficiaryApplication[];
    team_members: TeamMember[];
    payment_settings: OrganizationPaymentSettings;
    verified_donations_recent: Array<{ id: string; donor_name: string; amount: number; payment_date: string; message?: string }>;
    hero_slides?: HeroSlide[];
    gallery_preview?: GalleryPhoto[];
  }> {
    if (isSupabaseConfigured && supabase) {
      const [settingsRes, donorsRes, partnersRes, campsRes, blogsRes, bensRes, teamRes, payRes, donRes, slidesRes, galleryRes] = await Promise.all([
        supabase.from('site_settings').select('*'),
        supabase.from('public_donors_view').select('*').eq('is_featured', true).limit(6),
        supabase.from('partner_organizations').select('*').eq('is_published', true).order('display_order'),
        supabase.from('campaigns').select('*').eq('is_published', true).order('event_date', { ascending: false }).limit(6),
        supabase.from('blogs').select('*, blog_categories(name)').eq('status', 'approved').order('published_at', { ascending: false }).limit(3),
        supabase.from('public_beneficiaries_view').select('*').limit(4),
        supabase.from('team_members').select('*').eq('is_active', true).order('display_order'),
        supabase.from('organization_payment_settings').select('*').eq('is_active', true).limit(1).maybeSingle(),
        supabase.from('donations').select('id,donor_name,amount,payment_date,message').eq('status', 'verified').limit(4),
        supabase.from('hero_slides').select('*').eq('is_active', true).order('display_order', { ascending: true }),
        supabase.from('gallery_photos').select('*').eq('is_published', true).order('display_order', { ascending: true }).limit(6),
      ]);
      const settingsObj: Record<string, any> = {};
      for (const row of settingsRes.data || []) settingsObj[row.key] = row.value;
      const camps = (campsRes.data || []) as Campaign[];
      return {
        site_settings: settingsObj as SiteSettings,
        visitors_count: 0,
        stats: {
          verified_donors: (donorsRes.data || []).length,
          blood_requests_pending: 0,
          blood_requests_fulfilled: 0,
          blood_requests_total: 0,
          blood_units_collected: camps.reduce((s, c) => s + (c.units_verified ? Number(c.blood_units_collected || 0) : 0), 0),
          active_campaigns: camps.filter((c) => c.status !== 'completed').length,
          completed_campaigns: camps.filter((c) => c.status === 'completed').length,
          verified_donations_npr: (donRes.data || []).reduce((s, d: any) => s + Number(d.amount || 0), 0),
        },
        featured_donors: (donorsRes.data || []) as Donor[],
        partners: (partnersRes.data || []) as PartnerOrganization[],
        campaigns: camps,
        blogs: (blogsRes.data || []).map((b: any) => ({ ...b, category_name: b.blog_categories?.name || 'General' })),
        beneficiaries: (bensRes.data || []) as BeneficiaryApplication[],
        team_members: (teamRes.data || []) as TeamMember[],
        payment_settings: (payRes.data || {}) as OrganizationPaymentSettings,
        verified_donations_recent: (donRes.data || []) as any[],
        hero_slides: slidesRes.error ? [] : ((slidesRes.data || []) as HeroSlide[]),
        gallery_preview: galleryRes.error ? [] : ((galleryRes.data || []) as GalleryPhoto[]),
      };
    }
    return cachedApiFetch('/api/public/homepage', 20 * 1000);
  },

  async trackVisit(): Promise<{ visitors_count: number }> {
    if (isSupabaseConfigured && supabase) {
      return { visitors_count: 0 };
    }
    return apiFetch('/api/public/visit', { method: 'POST' });
  },

  // Donors & Blood Requests
  async getDonors(params?: Record<string, string>): Promise<{ donors: Donor[] }> {
    if (isSupabaseConfigured && supabase) {
      let query = supabase.from('public_donors_view').select('*');
      if (params?.blood_group) query = query.eq('blood_group', params.blood_group);
      if (params?.province_id) query = query.eq('province_id', params.province_id);
      if (params?.district_id) query = query.eq('district_id', params.district_id);
      if (params?.municipality_id) query = query.eq('municipality_id', params.municipality_id);
      if (params?.availability) query = query.eq('availability', params.availability);
      const { data, error } = await query;
      if (error) throw new Error(error.message);
      return { donors: (data || []) as Donor[] };
    }
    const qs = params ? '?' + new URLSearchParams(Object.entries(params).filter(([, v]) => Boolean(v))).toString() : '';
    return cachedApiFetch(`/api/donors${qs}`, 20 * 1000);
  },

  async submitDonorApplication(payload: Partial<DonorApplication>): Promise<{ application: DonorApplication }> {
    invalidatePublicCache();
    if (isSupabaseConfigured && supabase) {
      const { data: userData } = await supabase.auth.getUser();
      const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const toUuid = (v?: string | null) => (v && uuidRe.test(String(v)) ? String(v) : null);
      const { data, error } = await supabase
        .from('donor_applications')
        .insert({
          ...payload,
          province_id: toUuid(payload.province_id),
          district_id: toUuid(payload.district_id),
          municipality_id: toUuid(payload.municipality_id),
          ward_id: toUuid(payload.ward_id),
          temporary_province_id: toUuid(payload.temporary_province_id),
          temporary_district_id: toUuid(payload.temporary_district_id),
          temporary_municipality_id: toUuid(payload.temporary_municipality_id),
          temporary_ward_id: toUuid(payload.temporary_ward_id),
          date_of_birth: payload.date_of_birth || null,
          last_donation_date: payload.last_donation_date || null,
          user_id: userData.user?.id || null,
          status: 'pending',
        })
        .select()
        .single();
      if (error) throw new Error(error.message);
      return { application: data as DonorApplication };
    }
    return apiFetch('/api/donor-applications', { method: 'POST', body: JSON.stringify(payload) });
  },

  async getPublicBloodRequests(): Promise<{ requests: BloodRequest[]; summary?: BloodRequestSummary }> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('blood_requests')
        .select('id,user_id,target_donor_id,patient_name,required_blood_group,hospital_name,department,bed_number,location,province_id,district_id,required_date,contact_details,urgency,units_needed,additional_info,status,created_at')
        .in('status', ['verified', 'fulfilled'])
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      const list = (data || []) as BloodRequest[];
      const pending = list.filter((r) => r.status === 'pending').length;
      const verified = list.filter((r) => r.status === 'verified').length;
      const fulfilled = list.filter((r) => r.status === 'fulfilled').length;
      return {
        requests: list,
        summary: {
          pending,
          verified,
          open_pending: pending + verified,
          fulfilled,
          cancelled: 0,
          total_handled: pending + verified + fulfilled,
        },
      };
    }
    return cachedApiFetch('/api/blood-requests', 15 * 1000);
  },

  async submitBloodRequest(payload: Partial<BloodRequest>): Promise<{ request: BloodRequest }> {
    if (isSupabaseConfigured && supabase) {
      const { data: userData } = await supabase.auth.getUser();
      const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const toUuid = (v?: string | null) => (v && uuidRe.test(String(v)) ? String(v) : null);
      const insertPayload: Record<string, any> = {
        ...payload,
        province_id: toUuid(payload.province_id),
        district_id: toUuid(payload.district_id),
        user_id: userData.user?.id || null,
        department: payload.department || null,
        bed_number: payload.bed_number || null,
        requisition_photo_url: payload.requisition_photo_url || null,
        status: 'pending',
      };
      const { data, error } = await supabase
        .from('blood_requests')
        .insert(insertPayload)
        .select('id,patient_name,required_blood_group,hospital_name,department,bed_number,location,required_date,contact_details,urgency,units_needed,status,created_at')
        .single();
      if (error) throw new Error(error.message);
      invalidatePublicCache();
      return { request: data as BloodRequest };
    }
    const res = await apiFetch<{ request: BloodRequest }>('/api/blood-requests', { method: 'POST', body: JSON.stringify(payload) });
    invalidatePublicCache();
    return res;
  },

  // Facilities & Ambulances
  async getFacilities(params?: Record<string, string>): Promise<{ facilities: MedicalFacility[] }> {
    if (isSupabaseConfigured && supabase) {
      const [h, b] = await Promise.all([
        supabase.from('hospitals').select('*').eq('is_published', true),
        supabase.from('blood_banks').select('*').eq('is_published', true),
      ]);
      let combined = [
        ...(h.data || []).map((x: any) => ({ ...x, kind: 'hospital' as const })),
        ...(b.data || []).map((x: any) => ({ ...x, kind: 'blood_bank' as const })),
      ] as MedicalFacility[];
      if (params?.kind === 'hospital' || params?.kind === 'blood_bank') {
        combined = combined.filter((f) => f.kind === params.kind);
      }
      if (params?.province_id) {
        combined = combined.filter((f) => f.province_id === params.province_id);
      }
      if (params?.district_id) {
        combined = combined.filter((f) => f.district_id === params.district_id);
      }
      if (params?.municipality_id) {
        combined = combined.filter((f) => f.municipality_id === params.municipality_id);
      }
      if (params?.q && params.q.trim()) {
        const needle = params.q.trim().toLowerCase();
        combined = combined.filter((f) =>
          String(f.name || '').toLowerCase().includes(needle) ||
          String(f.full_address || '').toLowerCase().includes(needle) ||
          String(f.facility_type || '').toLowerCase().includes(needle) ||
          (Array.isArray(f.services) && f.services.some((s) => String(s).toLowerCase().includes(needle)))
        );
      }
      return { facilities: combined };
    }
    const qs = params ? '?' + new URLSearchParams(Object.entries(params).filter(([, v]) => Boolean(v))).toString() : '';
    return cachedApiFetch(`/api/facilities${qs}`, 30 * 1000);
  },

  async getAmbulances(params?: Record<string, string>): Promise<{ ambulances: AmbulanceService[] }> {
    if (isSupabaseConfigured && supabase) {
      const { data } = await supabase.from('ambulance_services').select('*').eq('is_published', true);
      return { ambulances: (data || []) as AmbulanceService[] };
    }
    const qs = params ? '?' + new URLSearchParams(Object.entries(params).filter(([, v]) => Boolean(v))).toString() : '';
    return cachedApiFetch(`/api/ambulances${qs}`, 30 * 1000);
  },

  // Campaigns
  async getCampaigns(status?: string): Promise<{ campaigns: Campaign[] }> {
    if (isSupabaseConfigured && supabase) {
      let q = supabase.from('campaigns').select('*, campaign_gallery(*)').eq('is_published', true).order('event_date', { ascending: false });
      if (status) q = q.eq('status', status);
      const { data } = await q;
      return { campaigns: (data || []).map((c: any) => ({ ...c, gallery: c.campaign_gallery || [] })) as Campaign[] };
    }
    return cachedApiFetch(`/api/campaigns${status ? `?status=${status}` : ''}`, 25 * 1000);
  },

  async getCampaignById(id: string): Promise<{ campaign: Campaign }> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.from('campaigns').select('*, campaign_gallery(*)').eq('id', id).single();
      if (error) throw new Error(error.message);
      return { campaign: { ...(data as any), gallery: (data as any).campaign_gallery || [] } as Campaign };
    }
    return apiFetch(`/api/campaigns/${id}`);
  },

  // Blogs
  async getBlogs(params?: { category_id?: string; q?: string }): Promise<{ blogs: BlogPost[]; categories: BlogCategory[] }> {
    if (isSupabaseConfigured && supabase) {
      const [bRes, cRes] = await Promise.all([
        supabase.from('blogs').select('*, blog_categories(name)').eq('status', 'approved').order('published_at', { ascending: false }),
        supabase.from('blog_categories').select('*').order('name'),
      ]);
      return {
        blogs: (bRes.data || []).map((b: any) => ({ ...b, category_name: b.blog_categories?.name || 'General' })),
        categories: (cRes.data || []) as BlogCategory[],
      };
    }
    const qs = params ? '?' + new URLSearchParams(Object.entries(params).filter(([, v]) => Boolean(v)) as [string, string][]).toString() : '';
    return cachedApiFetch(`/api/blogs${qs}`, 25 * 1000);
  },

  async getBlogBySlug(slug: string): Promise<{ blog: BlogPost; related: BlogPost[] }> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.from('blogs').select('*, blog_categories(name)').eq('slug', slug).eq('status', 'approved').single();
      if (error) throw new Error(error.message);
      const { data: rel } = await supabase.from('blogs').select('*, blog_categories(name)').eq('status', 'approved').neq('id', (data as any).id).limit(3);
      return {
        blog: { ...(data as any), category_name: (data as any).blog_categories?.name || 'General' },
        related: (rel || []).map((b: any) => ({ ...b, category_name: b.blog_categories?.name || 'General' })),
      };
    }
    return apiFetch(`/api/blogs/${encodeURIComponent(slug)}`);
  },

  async submitBlog(payload: Partial<BlogPost>): Promise<{ blog: BlogPost }> {
    if (isSupabaseConfigured && supabase) {
      const { data: userData } = await supabase.auth.getUser();
      const { data: profile } = await supabase.from('profiles').select('full_name').eq('id', userData.user?.id).single();
      const slug = `${(payload.title || 'post').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`;
      const { data, error } = await supabase
        .from('blogs')
        .insert({ ...payload, author_id: userData.user?.id, author_name: profile?.full_name || 'Member', slug })
        .select()
        .single();
      if (error) throw new Error(error.message);
      return { blog: data as BlogPost };
    }
    return apiFetch('/api/blogs', { method: 'POST', body: JSON.stringify(payload) });
  },

  // Fundraising & Beneficiaries
  async getFundraising(): Promise<{
    payment_settings: OrganizationPaymentSettings;
    beneficiaries: BeneficiaryApplication[];
    verified_donations: Array<{ id: string; donor_name: string; amount: number; payment_date: string; message?: string }>;
  }> {
    return apiFetch('/api/fundraising');
  },

  async submitDonation(payload: Partial<OrganizationDonation>): Promise<{ donation: OrganizationDonation }> {
    return apiFetch('/api/donations', { method: 'POST', body: JSON.stringify(payload) });
  },

  async submitBeneficiaryApplication(payload: Partial<BeneficiaryApplication>): Promise<{ application: BeneficiaryApplication }> {
    return apiFetch('/api/beneficiaries', { method: 'POST', body: JSON.stringify(payload) });
  },

  async submitBeneficiaryDonation(payload: Partial<BeneficiaryDonation>): Promise<{ donation: BeneficiaryDonation }> {
    return apiFetch('/api/beneficiary-donations', { method: 'POST', body: JSON.stringify(payload) });
  },

  // Feedback
  async submitFeedback(payload: Partial<FeedbackItem>): Promise<{ feedback: FeedbackItem }> {
    return apiFetch('/api/feedback', { method: 'POST', body: JSON.stringify(payload) });
  },

  // User Dashboard
  async getMyDashboard(): Promise<{
    profile: Profile;
    donor_applications: DonorApplication[];
    blood_requests: BloodRequest[];
    blogs: BlogPost[];
    donations: OrganizationDonation[];
    beneficiary_applications: BeneficiaryApplication[];
    feedback: FeedbackItem[];
    notifications: AppNotification[];
  }> {
    return apiFetch('/api/me/dashboard');
  },

  async markNotificationRead(id: string): Promise<void> {
    await apiFetch(`/api/me/notifications/${id}/read`, { method: 'POST' });
  },

  // Admin APIs
  async getAdminOverview(): Promise<{
    stats: AdminOverviewStats;
    charts: {
      bloodGroupCounts: Array<{ blood_group: string; donors: number; requests: number }>;
      campaignSummary: Array<{ name: string; count: number }>;
    };
    activity_logs: AdminActivityLog[];
  }> {
    return apiFetch('/api/admin/overview');
  },

  async getAdminUsers(): Promise<{ users: Profile[] }> {
    return apiFetch('/api/admin/users');
  },
  async updateAdminUserRole(id: string, body: { role?: string; is_active?: boolean }): Promise<{ user: Profile }> {
    return apiFetch(`/api/admin/users/${id}/role`, { method: 'PATCH', body: JSON.stringify(body) });
  },

  async getAdminDonors(): Promise<{ applications: DonorApplication[]; donors: Donor[] }> {
    return apiFetch('/api/admin/donors');
  },
  async reviewDonorApplication(id: string, status: 'approved' | 'rejected' | 'pending', admin_notes?: string) {
    return apiFetch(`/api/admin/donor-applications/${id}`, { method: 'PATCH', body: JSON.stringify({ status, admin_notes }) });
  },
  async updateAdminDonor(id: string, body: Partial<Donor>) {
    return apiFetch(`/api/admin/donors/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
  },
  async deleteAdminDonor(id: string) {
    return apiFetch(`/api/admin/donors/${id}`, { method: 'DELETE' });
  },

  async getAdminBloodRequests(): Promise<{ requests: BloodRequest[]; summary?: BloodRequestSummary }> {
    return apiFetch('/api/admin/blood-requests');
  },
  async updateAdminBloodRequest(id: string, body: Partial<BloodRequest>) {
    const res = await apiFetch(`/api/admin/blood-requests/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
    invalidatePublicCache();
    return res;
  },
  async deleteAdminBloodRequest(id: string) {
    const res = await apiFetch(`/api/admin/blood-requests/${id}`, { method: 'DELETE' });
    invalidatePublicCache();
    return res;
  },

  async getAdminFacilities(): Promise<{ hospitals: MedicalFacility[]; blood_banks: MedicalFacility[] }> {
    return apiFetch('/api/admin/facilities');
  },
  async createAdminFacility(kind: 'hospital' | 'blood_bank', body: Record<string, any>) {
    const res = await apiFetch(`/api/admin/facilities/${kind}`, { method: 'POST', body: JSON.stringify(body) });
    invalidatePublicCache('/api/facilities');
    return res;
  },
  async updateAdminFacility(kind: 'hospital' | 'blood_bank', id: string, body: Record<string, any>) {
    const res = await apiFetch(`/api/admin/facilities/${kind}/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
    invalidatePublicCache('/api/facilities');
    return res;
  },
  async deleteAdminFacility(kind: 'hospital' | 'blood_bank', id: string) {
    const res = await apiFetch(`/api/admin/facilities/${kind}/${id}`, { method: 'DELETE' });
    invalidatePublicCache('/api/facilities');
    return res;
  },

  async getAdminAmbulances(): Promise<{ ambulances: AmbulanceService[] }> {
    return apiFetch('/api/admin/ambulances');
  },
  async createAdminAmbulance(body: Record<string, any>) {
    const res = await apiFetch('/api/admin/ambulances', { method: 'POST', body: JSON.stringify(body) });
    invalidatePublicCache('/api/ambulances');
    return res;
  },
  async updateAdminAmbulance(id: string, body: Record<string, any>) {
    const res = await apiFetch(`/api/admin/ambulances/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
    invalidatePublicCache('/api/ambulances');
    return res;
  },
  async deleteAdminAmbulance(id: string) {
    const res = await apiFetch(`/api/admin/ambulances/${id}`, { method: 'DELETE' });
    invalidatePublicCache('/api/ambulances');
    return res;
  },

  async getAdminCampaigns(): Promise<{ campaigns: Campaign[] }> {
    return apiFetch('/api/admin/campaigns');
  },
  async createAdminCampaign(body: Record<string, any>) {
    return apiFetch('/api/admin/campaigns', { method: 'POST', body: JSON.stringify(body) });
  },
  async updateAdminCampaign(id: string, body: Record<string, any>) {
    return apiFetch(`/api/admin/campaigns/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
  },
  async deleteAdminCampaign(id: string) {
    return apiFetch(`/api/admin/campaigns/${id}`, { method: 'DELETE' });
  },

  async getAdminBlogs(): Promise<{ blogs: BlogPost[]; categories: BlogCategory[] }> {
    return apiFetch('/api/admin/blogs');
  },
  async updateAdminBlog(id: string, body: Partial<BlogPost>) {
    return apiFetch(`/api/admin/blogs/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
  },
  async deleteAdminBlog(id: string) {
    return apiFetch(`/api/admin/blogs/${id}`, { method: 'DELETE' });
  },

  async getAdminFundraising(): Promise<{
    payment_settings: OrganizationPaymentSettings;
    donations: OrganizationDonation[];
    beneficiaries: BeneficiaryApplication[];
    beneficiary_donations: BeneficiaryDonation[];
  }> {
    return apiFetch('/api/admin/fundraising');
  },
  async updatePaymentSettings(body: Partial<OrganizationPaymentSettings>) {
    return apiFetch('/api/admin/payment-settings', { method: 'PUT', body: JSON.stringify(body) });
  },
  async reviewDonation(id: string, status: 'verified' | 'rejected' | 'pending_verification', admin_notes?: string) {
    return apiFetch(`/api/admin/donations/${id}`, { method: 'PATCH', body: JSON.stringify({ status, admin_notes }) });
  },
  async updateBeneficiary(id: string, body: Partial<BeneficiaryApplication>) {
    return apiFetch(`/api/admin/beneficiaries/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
  },
  async reviewBeneficiaryDonation(id: string, status: 'verified' | 'rejected' | 'pending_verification') {
    return apiFetch(`/api/admin/beneficiary-donations/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
  },

  async getAdminPartners(): Promise<{ partners: PartnerOrganization[] }> {
    return apiFetch('/api/admin/partners');
  },
  async createAdminPartner(body: Partial<PartnerOrganization>) {
    return apiFetch('/api/admin/partners', { method: 'POST', body: JSON.stringify(body) });
  },
  async updateAdminPartner(id: string, body: Partial<PartnerOrganization>) {
    return apiFetch(`/api/admin/partners/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
  },
  async deleteAdminPartner(id: string) {
    return apiFetch(`/api/admin/partners/${id}`, { method: 'DELETE' });
  },

  async getAdminTeam(): Promise<{ team: TeamMember[] }> {
    return apiFetch('/api/admin/team');
  },
  async createAdminTeamMember(body: Partial<TeamMember>) {
    return apiFetch('/api/admin/team', { method: 'POST', body: JSON.stringify(body) });
  },
  async updateAdminTeamMember(id: string, body: Partial<TeamMember>) {
    return apiFetch(`/api/admin/team/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
  },
  async deleteAdminTeamMember(id: string) {
    return apiFetch(`/api/admin/team/${id}`, { method: 'DELETE' });
  },

  async getAdminFeedback(): Promise<{ feedback: FeedbackItem[] }> {
    return apiFetch('/api/admin/feedback');
  },
  async updateAdminFeedback(id: string, body: Partial<FeedbackItem>) {
    return apiFetch(`/api/admin/feedback/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
  },
  async deleteAdminFeedback(id: string) {
    return apiFetch(`/api/admin/feedback/${id}`, { method: 'DELETE' });
  },

  async updateSiteSettings(body: Partial<SiteSettings>) {
    return apiFetch('/api/admin/site-settings', { method: 'PUT', body: JSON.stringify(body) });
  },

  async createLocation(level: 'provinces' | 'districts' | 'municipalities' | 'wards', body: Record<string, any>) {
    return apiFetch(`/api/admin/locations/${level}`, { method: 'POST', body: JSON.stringify(body) });
  },
  async deleteLocation(level: 'provinces' | 'districts' | 'municipalities' | 'wards', id: string) {
    return apiFetch(`/api/admin/locations/${level}/${id}`, { method: 'DELETE' });
  },

  async getAdminEmailNotifications(): Promise<{
    smtp_configured: boolean;
    notification_email: string;
    logs: EmailNotificationLog[];
  }> {
    return apiFetch('/api/admin/email-notifications');
  },

  // Hero Slideshow (Image URL Only)
  async getHeroSlides(): Promise<{ slides: HeroSlide[] }> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('hero_slides')
        .select('*')
        .eq('is_active', true)
        .order('display_order', { ascending: true });
      if (error) return { slides: [] };
      return { slides: (data || []) as HeroSlide[] };
    }
    return cachedApiFetch('/api/hero-slides', 20 * 1000);
  },
  async getAdminHeroSlides(): Promise<{ slides: HeroSlide[] }> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('hero_slides')
        .select('*')
        .order('display_order', { ascending: true });
      if (error) throw new Error(error.message);
      return { slides: (data || []) as HeroSlide[] };
    }
    return apiFetch('/api/admin/hero-slides');
  },
  async createAdminHeroSlide(body: Partial<HeroSlide>): Promise<{ slide: HeroSlide }> {
    invalidatePublicCache();
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('hero_slides')
        .insert({
          image_url: String(body.image_url || '').trim(),
          alt_text: String(body.alt_text || '').trim(),
          display_order: Number(body.display_order ?? 0),
          is_active: body.is_active !== false,
        })
        .select()
        .single();
      if (error) throw new Error(error.message);
      return { slide: data as HeroSlide };
    }
    return apiFetch('/api/admin/hero-slides', { method: 'POST', body: JSON.stringify(body) });
  },
  async updateAdminHeroSlide(id: string, body: Partial<HeroSlide>): Promise<{ slide: HeroSlide }> {
    invalidatePublicCache();
    if (isSupabaseConfigured && supabase) {
      const patch: Record<string, any> = {};
      if (body.image_url !== undefined) patch.image_url = String(body.image_url).trim();
      if (body.alt_text !== undefined) patch.alt_text = String(body.alt_text).trim();
      if (body.display_order !== undefined) patch.display_order = Number(body.display_order);
      if (typeof body.is_active === 'boolean') patch.is_active = body.is_active;
      const { data, error } = await supabase
        .from('hero_slides')
        .update(patch)
        .eq('id', id)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return { slide: data as HeroSlide };
    }
    return apiFetch(`/api/admin/hero-slides/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
  },
  async deleteAdminHeroSlide(id: string): Promise<void> {
    invalidatePublicCache();
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('hero_slides').delete().eq('id', id);
      if (error) throw new Error(error.message);
      return;
    }
    await apiFetch(`/api/admin/hero-slides/${id}`, { method: 'DELETE' });
  },

  // Photo Gallery Collection (Image URL Only)
  async getGalleryPhotos(category?: string): Promise<{ photos: GalleryPhoto[] }> {
    if (isSupabaseConfigured && supabase) {
      let query = supabase
        .from('gallery_photos')
        .select('*')
        .eq('is_published', true)
        .order('display_order', { ascending: true });
      if (category) query = query.eq('category', category);
      const { data, error } = await query;
      if (error) return { photos: [] };
      return { photos: (data || []) as GalleryPhoto[] };
    }
    const qs = category ? `?category=${encodeURIComponent(category)}` : '';
    return cachedApiFetch(`/api/gallery${qs}`, 20 * 1000);
  },
  async getAdminGallery(): Promise<{ photos: GalleryPhoto[] }> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('gallery_photos')
        .select('*')
        .order('display_order', { ascending: true });
      if (error) throw new Error(error.message);
      return { photos: (data || []) as GalleryPhoto[] };
    }
    return apiFetch('/api/admin/gallery');
  },
  async createAdminGalleryPhoto(body: Partial<GalleryPhoto>): Promise<{ photo: GalleryPhoto }> {
    invalidatePublicCache();
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('gallery_photos')
        .insert({
          title: String(body.title || '').trim(),
          category: String(body.category || 'Community Drives').trim() || 'Community Drives',
          caption: String(body.caption || '').trim() || null,
          image_url: String(body.image_url || '').trim(),
          display_order: Number(body.display_order ?? 0),
          is_published: body.is_published !== false,
        })
        .select()
        .single();
      if (error) throw new Error(error.message);
      return { photo: data as GalleryPhoto };
    }
    return apiFetch('/api/admin/gallery', { method: 'POST', body: JSON.stringify(body) });
  },
  async updateAdminGalleryPhoto(id: string, body: Partial<GalleryPhoto>): Promise<{ photo: GalleryPhoto }> {
    invalidatePublicCache();
    if (isSupabaseConfigured && supabase) {
      const patch: Record<string, any> = {};
      if (body.title !== undefined) patch.title = String(body.title).trim();
      if (body.category !== undefined) patch.category = String(body.category).trim() || 'Community Drives';
      if (body.caption !== undefined) patch.caption = String(body.caption).trim() || null;
      if (body.image_url !== undefined) patch.image_url = String(body.image_url).trim();
      if (body.display_order !== undefined) patch.display_order = Number(body.display_order);
      if (typeof body.is_published === 'boolean') patch.is_published = body.is_published;
      const { data, error } = await supabase
        .from('gallery_photos')
        .update(patch)
        .eq('id', id)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return { photo: data as GalleryPhoto };
    }
    return apiFetch(`/api/admin/gallery/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
  },
  async deleteAdminGalleryPhoto(id: string): Promise<void> {
    invalidatePublicCache();
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('gallery_photos').delete().eq('id', id);
      if (error) throw new Error(error.message);
      return;
    }
    await apiFetch(`/api/admin/gallery/${id}`, { method: 'DELETE' });
  },

  // Terms & Conditions / Official Laws PDF
  async getTermsSettings(): Promise<{ terms: TermsSettings }> {
    const defaultTerms: TermsSettings = {
      title: 'Terms, Conditions & Official Regulations',
      summary:
        'Guidelines for voluntary blood donation, emergency blood coordination, privacy protection, and fundraising transparency.',
      pdf_url: '',
      pdf_title: 'Official Laws & Regulations (PDF)',
      pdf_file_name: '',
      effective_date: '',
      custom_notes: '',
    };
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('site_settings')
        .select('value')
        .eq('key', 'terms_conditions')
        .maybeSingle();
      if (error || !data?.value) return { terms: defaultTerms };
      return { terms: { ...defaultTerms, ...(data.value as Partial<TermsSettings>) } };
    }
    return apiFetch('/api/terms');
  },
  async updateTermsSettings(body: TermsSettings): Promise<{ terms: TermsSettings }> {
    invalidatePublicCache();
    const payload: TermsSettings = {
      title: String(body.title || 'Terms, Conditions & Official Regulations').trim(),
      summary: String(body.summary || '').trim(),
      pdf_url: String(body.pdf_url || '').trim(),
      pdf_title: String(body.pdf_title || 'Official Laws & Regulations (PDF)').trim(),
      pdf_file_name: String(body.pdf_file_name || '').trim(),
      effective_date: String(body.effective_date || '').trim(),
      custom_notes: String(body.custom_notes || '').trim(),
      updated_at: new Date().toISOString(),
    };
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('site_settings')
        .upsert({ key: 'terms_conditions', value: payload }, { onConflict: 'key' });
      if (error) throw new Error(error.message);
      return { terms: payload };
    }
    return apiFetch('/api/admin/terms', { method: 'PUT', body: JSON.stringify(payload) });
  },
  async uploadPolicyPdf(file: File): Promise<string> {
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      throw new Error('Please select a valid PDF file (.pdf).');
    }
    if (file.size > 15 * 1024 * 1024) {
      throw new Error('PDF file must be under 15 MB.');
    }
    return uploadFileToStorage('policy-documents', file);
  },
};
