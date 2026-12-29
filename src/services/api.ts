import { isSupabaseConfigured, supabase } from '@/src/lib/supabase';
import { compressImageForUpload, isLegacyDefaultAssetUrl } from '@/src/lib/imageOptimize';
import { ALL_VERIFIED_NEPAL_FACILITIES } from '@/src/constants/verifiedNepalFacilities';
import type {
  AdminActivityLog,
  AdminNotificationItem,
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
  CommunityVoiceConfig,
  CommunityVoiceItem,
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
  OrganizationQrItem,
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

async function recordSupabaseAdminActivity(
  action: string,
  entityType: string,
  entityId?: string,
  summary?: string
): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  try {
    const { data: userData } = await supabase.auth.getUser();
    const uid = userData.user?.id;
    if (!uid) return;
    const [profileRes, roleRes] = await Promise.all([
      supabase.from('profiles').select('full_name, email').eq('id', uid).maybeSingle(),
      supabase.from('user_roles').select('role').eq('user_id', uid).maybeSingle(),
    ]);
    const actorName = profileRes.data?.full_name || userData.user?.email?.split('@')[0] || 'Admin';
    const actorEmail = profileRes.data?.email || userData.user?.email || '';
    const actorRole = roleRes.data?.role || 'admin';
    await supabase.from('admin_activity_logs').insert({
      admin_id: uid,
      action,
      entity_type: entityType,
      entity_id: entityId || null,
      details: {
        summary: summary || '',
        actor_name: actorName,
        actor_email: actorEmail,
        actor_role: actorRole,
      },
    });
  } catch {
    // Non-blocking audit logging
  }
}

async function notifySupabaseUser(
  userId: string | null | undefined,
  title: string,
  message: string,
  link = '/dashboard'
): Promise<void> {
  if (!isSupabaseConfigured || !supabase || !userId) return;
  try {
    await supabase.from('notifications').insert({
      user_id: userId,
      title,
      message,
      link,
      is_read: false,
    });
  } catch {
    // Non-blocking user notification
  }
}

async function enrichSupabaseLogs(rows: any[]): Promise<AdminActivityLog[]> {
  if (!supabase || !rows.length) return [];
  const adminIds = Array.from(new Set(rows.map((r) => r.admin_id).filter(Boolean)));
  const profileMap = new Map<string, { full_name?: string; email?: string }>();
  const roleMap = new Map<string, string>();
  if (adminIds.length > 0) {
    const [pRes, rRes] = await Promise.all([
      supabase.from('profiles').select('id, full_name, email').in('id', adminIds),
      supabase.from('user_roles').select('user_id, role').in('user_id', adminIds),
    ]);
    for (const p of pRes.data || []) profileMap.set((p as any).id, p as any);
    for (const r of rRes.data || []) roleMap.set((r as any).user_id, (r as any).role);
  }
  return rows.map((r) => {
    const detailsObj =
      r.details && typeof r.details === 'object' ? (r.details as Record<string, any>) : null;
    const detailsStr =
      typeof r.details === 'string'
        ? r.details
        : detailsObj?.summary || (detailsObj && Object.keys(detailsObj).length > 0 ? JSON.stringify(detailsObj) : '');
    const prof = r.admin_id ? profileMap.get(r.admin_id) : undefined;
    const resolvedRole =
      (r.admin_id && roleMap.get(r.admin_id)) || detailsObj?.actor_role || r.admin_role || 'admin';
    return {
      id: r.id,
      admin_id: r.admin_id || null,
      admin_name: r.admin_name || prof?.full_name || detailsObj?.actor_name || 'Admin',
      admin_email: r.admin_email || prof?.email || detailsObj?.actor_email || '',
      admin_role: resolvedRole,
      action: r.action || '',
      entity_type: r.entity_type || '',
      entity_id: r.entity_id || '',
      details: detailsStr,
      created_at: r.created_at,
    } as AdminActivityLog;
  });
}

async function enrichSupabaseSubmitters<T extends Record<string, any>>(
  rows: T[],
  userKey: 'submitted_by' | 'user_id'
): Promise<T[]> {
  if (!supabase || !rows.length) return rows;
  const userIds = Array.from(new Set(rows.map((r) => r[userKey]).filter(Boolean)));
  if (userIds.length === 0) return rows;
  const { data } = await supabase.from('profiles').select('id, full_name, email, phone').in('id', userIds);
  const byId = new Map<string, { full_name?: string; email?: string; phone?: string }>();
  for (const p of data || []) byId.set((p as any).id, p as any);
  return rows.map((row) => {
    const u = row[userKey] ? byId.get(row[userKey]) : undefined;
    if (!u) return row;
    return {
      ...row,
      submitted_by_name: u.full_name || '',
      submitted_by_email: u.email || '',
      submitted_by_phone: u.phone || '',
    };
  });
}

const responseCache = new Map<string, { data: unknown; expiresAt: number }>();
const inflightRequests = new Map<string, Promise<unknown>>();
const SNAPSHOT_PREFIX = 'lbc_snap_v2_';
const LEGACY_SNAPSHOT_PREFIX = 'lbc_snap_v1_';

// Drop legacy v1 snapshots that could contain old bundled default placeholder photos
if (typeof window !== 'undefined') {
  try {
    for (const k of Object.keys(window.localStorage)) {
      if (k.startsWith(LEGACY_SNAPSHOT_PREFIX)) {
        window.localStorage.removeItem(k);
      }
    }
  } catch {
    // Ignore storage access errors
  }
}

const DEFAULT_COMMUNITY_VOICE_CONFIG: CommunityVoiceConfig = {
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
  layout_style: 'grid',
  columns: 3,
  card_theme: 'classic',
  show_share_buttons: true,
  show_photos: true,
};

function parseCommunityVoicesValue(raw: unknown): {
  config: CommunityVoiceConfig;
  voices: CommunityVoiceItem[];
} {
  const normalizeConfig = (cRaw: unknown): CommunityVoiceConfig => {
    const src = (cRaw && typeof cRaw === 'object' ? cRaw : {}) as Partial<CommunityVoiceConfig>;
    return {
      show_section: src.show_section !== false,
      eyebrow_en: typeof src.eyebrow_en === 'string' ? src.eyebrow_en.trim() : DEFAULT_COMMUNITY_VOICE_CONFIG.eyebrow_en,
      eyebrow_ne: typeof src.eyebrow_ne === 'string' ? src.eyebrow_ne.trim() : DEFAULT_COMMUNITY_VOICE_CONFIG.eyebrow_ne,
      heading_en: typeof src.heading_en === 'string' ? src.heading_en.trim() : DEFAULT_COMMUNITY_VOICE_CONFIG.heading_en,
      heading_ne: typeof src.heading_ne === 'string' ? src.heading_ne.trim() : DEFAULT_COMMUNITY_VOICE_CONFIG.heading_ne,
      subheading_en: typeof src.subheading_en === 'string' ? src.subheading_en.trim() : DEFAULT_COMMUNITY_VOICE_CONFIG.subheading_en,
      subheading_ne: typeof src.subheading_ne === 'string' ? src.subheading_ne.trim() : DEFAULT_COMMUNITY_VOICE_CONFIG.subheading_ne,
      empty_title_en: typeof src.empty_title_en === 'string' ? src.empty_title_en.trim() : DEFAULT_COMMUNITY_VOICE_CONFIG.empty_title_en,
      empty_title_ne: typeof src.empty_title_ne === 'string' ? src.empty_title_ne.trim() : DEFAULT_COMMUNITY_VOICE_CONFIG.empty_title_ne,
      empty_desc_en: typeof src.empty_desc_en === 'string' ? src.empty_desc_en.trim() : DEFAULT_COMMUNITY_VOICE_CONFIG.empty_desc_en,
      empty_desc_ne: typeof src.empty_desc_ne === 'string' ? src.empty_desc_ne.trim() : DEFAULT_COMMUNITY_VOICE_CONFIG.empty_desc_ne,
      layout_style: src.layout_style === 'list' || src.layout_style === 'spotlight' ? src.layout_style : 'grid',
      columns: Number(src.columns) === 2 ? 2 : 3,
      card_theme: src.card_theme === 'warm' || src.card_theme === 'crimson' ? src.card_theme : 'classic',
      show_share_buttons: src.show_share_buttons !== false,
      show_photos: src.show_photos !== false,
    };
  };

  const normalizeVoices = (vRaw: unknown): CommunityVoiceItem[] => {
    if (!Array.isArray(vRaw)) return [];
    return vRaw
      .map((item, idx) => {
        const entry = (item || {}) as Partial<CommunityVoiceItem>;
        return {
          id: String(entry.id || `voice-${idx + 1}`).trim(),
          name: String(entry.name || '').trim(),
          role_title: String(entry.role_title || '').trim(),
          organization: String(entry.organization || '').trim(),
          quote: String(entry.quote || '').trim(),
          photo_url: String(entry.photo_url || '').trim(),
          profile_url: String(entry.profile_url || '').trim(),
          featured: Boolean(entry.featured),
          display_order: Number.isFinite(Number(entry.display_order))
            ? Number(entry.display_order)
            : idx + 1,
          is_published: entry.is_published !== false,
          created_at: String(entry.created_at || new Date().toISOString()),
          updated_at: entry.updated_at ? String(entry.updated_at) : undefined,
        };
      })
      .filter((v) => v.name && v.quote && v.is_published !== false)
      .sort((a, b) => a.display_order - b.display_order || b.created_at.localeCompare(a.created_at));
  };

  if (!raw) return { config: DEFAULT_COMMUNITY_VOICE_CONFIG, voices: [] };
  if (Array.isArray(raw)) {
    return { config: DEFAULT_COMMUNITY_VOICE_CONFIG, voices: normalizeVoices(raw) };
  }
  const obj = raw as { config?: unknown; voices?: unknown };
  return {
    config: normalizeConfig(obj.config),
    voices: normalizeVoices(obj.voices),
  };
}

function sanitizeHomepageMedia<T extends Record<string, any>>(payload: T): T {
  if (!payload || typeof payload !== 'object') return payload;
  const cleanedSlides = Array.isArray(payload.hero_slides)
    ? payload.hero_slides.filter((s: any) => s && !isLegacyDefaultAssetUrl(s.image_url))
    : payload.hero_slides;
  return {
    ...payload,
    hero_slides: cleanedSlides,
  };
}

function readSnapshot<T>(persistKey: string, maxAgeMs: number): T | null {
  try {
    const raw = window.localStorage.getItem(SNAPSHOT_PREFIX + persistKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { data: T; savedAt: number };
    if (!parsed || typeof parsed.savedAt !== 'number') return null;
    if (Date.now() - parsed.savedAt > maxAgeMs) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

function writeSnapshot<T>(persistKey: string, data: T): void {
  try {
    window.localStorage.setItem(
      SNAPSHOT_PREFIX + persistKey,
      JSON.stringify({ data, savedAt: Date.now() })
    );
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function getCachedHomepageSnapshot(): any | null {
  const mem = responseCache.get('homepage:v2') || responseCache.get('/api/public/homepage');
  if (mem?.data) return mem.data;
  const snap = readSnapshot<any>('homepage', 30 * 60 * 1000);
  return snap ? sanitizeHomepageMedia(snap) : null;
}

export function getCachedCommunityVoicesSnapshot(): {
  config: CommunityVoiceConfig;
  voices: CommunityVoiceItem[];
} | null {
  const mem = responseCache.get('community_voices:public');
  if (mem?.data) return mem.data as { config: CommunityVoiceConfig; voices: CommunityVoiceItem[] };
  return readSnapshot('community_voices', 30 * 60 * 1000);
}

export function invalidatePublicCache(prefix?: string) {
  if (!prefix) {
    responseCache.clear();
    try {
      for (const k of Object.keys(window.localStorage)) {
        if (k.startsWith(SNAPSHOT_PREFIX) || k.startsWith(LEGACY_SNAPSHOT_PREFIX)) {
          window.localStorage.removeItem(k);
        }
      }
    } catch {
      // ignore
    }
    return;
  }
  for (const key of responseCache.keys()) {
    if (key.startsWith(prefix)) responseCache.delete(key);
  }
  if (prefix.includes('homepage')) {
    try {
      window.localStorage.removeItem(SNAPSHOT_PREFIX + 'homepage');
    } catch {
      // ignore
    }
  }
  if (prefix.includes('community_voices')) {
    try {
      window.localStorage.removeItem(SNAPSHOT_PREFIX + 'community_voices');
    } catch {
      // ignore
    }
  }
}

export function parseTotalMobilizedText(raw: unknown): string {
  if (raw === null || raw === undefined) return '0';
  if (typeof raw === 'object') {
    const obj = raw as { value?: unknown; count?: unknown };
    const candidate = obj.value !== undefined ? obj.value : obj.count;
    if (candidate === null || candidate === undefined) return '0';
    const str = String(candidate).trim();
    return str || '0';
  }
  const str = String(raw).trim();
  return str || '0';
}

function normalizeOrganizationQrItems(
  rawList: unknown,
  fallback: OrganizationPaymentSettings
): OrganizationQrItem[] {
  if (Array.isArray(rawList) && rawList.length > 0) {
    const cleaned = rawList
      .filter((item): item is Record<string, any> => Boolean(item && typeof item === 'object'))
      .map((item, idx) => ({
        id: String(item.id || `qr-${idx + 1}`).trim(),
        label: String(item.label || '').trim(),
        qr_code_url: item.qr_code_url ? String(item.qr_code_url).trim() : '',
        bank_name: String(item.bank_name || '').trim(),
        account_name: String(item.account_name || '').trim(),
        account_number: String(item.account_number || '').trim(),
        payment_instructions: String(item.payment_instructions || '').trim(),
      }));
    if (cleaned.length > 0) return cleaned;
  }
  return [
    {
      id: 'qr-1',
      label: fallback.bank_name || 'Official QR 1',
      qr_code_url: fallback.qr_code_url || '',
      bank_name: fallback.bank_name || '',
      account_name: fallback.account_name || 'Laxmi Blood Connects',
      account_number: fallback.account_number || '',
      payment_instructions: fallback.payment_instructions || '',
    },
  ];
}

async function cachedQuery<T>(
  key: string,
  fetcher: () => Promise<T>,
  ttlMs: number,
  persistKey?: string,
  maxSnapshotAgeMs = 30 * 60 * 1000
): Promise<T> {
  const now = Date.now();
  const runFetch = () => {
    const existing = inflightRequests.get(key);
    if (existing) {
      return existing as Promise<T>;
    }
    const promise = fetcher()
      .then((data) => {
        responseCache.set(key, { data, expiresAt: Date.now() + ttlMs });
        if (persistKey) writeSnapshot(persistKey, data);
        return data;
      })
      .finally(() => {
        inflightRequests.delete(key);
      });
    inflightRequests.set(key, promise);
    return promise;
  };

  const cached = responseCache.get(key);
  if (cached) {
    if (cached.expiresAt > now) {
      return cached.data as T;
    }
    // Stale-while-revalidate: serve instantly and refresh silently in background
    runFetch().catch(() => {});
    return cached.data as T;
  }

  if (persistKey) {
    const snap = readSnapshot<T>(persistKey, maxSnapshotAgeMs);
    if (snap !== null) {
      responseCache.set(key, { data: snap, expiresAt: 0 });
      runFetch().catch(() => {});
      return snap;
    }
  }

  return runFetch();
}

async function cachedApiFetch<T>(path: string, ttlMs: number, persistKey?: string): Promise<T> {
  return cachedQuery(path, () => apiFetch<T>(path), ttlMs, persistKey);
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
  const optimizedFile = await compressImageForUpload(file, bucket);
  if (isSupabaseConfigured && supabase) {
    const ext = optimizedFile.name.split('.').pop() || 'bin';
    const filePath = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const { error } = await supabase.storage.from(bucket).upload(filePath, optimizedFile, {
      upsert: false,
      contentType: optimizedFile.type,
      cacheControl: '31536000',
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
    reader.readAsDataURL(optimizedFile);
  });

  const result = await apiFetch<{ url: string }>('/api/upload', {
    method: 'POST',
    body: JSON.stringify({
      bucket,
      fileName: optimizedFile.name,
      mimeType: optimizedFile.type,
      base64Data,
    }),
  });
  return result.url;
}

/**
 * Uploads a blood request requisition/prescription photo or PDF.
 * On Supabase, uploads to public-media/blood-requests/ so both admins and the public
 * can immediately view it; falls back to beneficiary-documents if the public-media
 * insert policy from migration 035 has not been applied yet.
 */
export async function uploadBloodRequestDocument(file: File): Promise<string> {
  const optimizedFile = await compressImageForUpload(file, 'public-media');
  if (isSupabaseConfigured && supabase) {
    const ext = optimizedFile.name.split('.').pop()?.toLowerCase() || (optimizedFile.type === 'application/pdf' ? 'pdf' : 'jpg');
    const filePath = `blood-requests/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const { error } = await supabase.storage.from('public-media').upload(filePath, optimizedFile, {
      upsert: false,
      contentType: optimizedFile.type,
      cacheControl: '31536000',
    });
    if (!error) {
      const { data } = supabase.storage.from('public-media').getPublicUrl(filePath);
      return data.publicUrl;
    }
    // Graceful fallback before migration 035 is run
    return uploadFileToStorage('beneficiary-documents', file);
  }
  return uploadFileToStorage('beneficiary-documents', file);
}

export async function uploadImageWithFallback(
  preferredBucket: string,
  file: File,
  fallbackBuckets: string[] = ['public-media', 'campaign-images', 'organization-logos']
): Promise<string> {
  const candidates = Array.from(new Set([preferredBucket, ...fallbackBuckets]));
  let lastError: Error | null = null;
  for (const bucket of candidates) {
    try {
      return await uploadFileToStorage(bucket, file);
    } catch (err: any) {
      lastError = err instanceof Error ? err : new Error(String(err || 'Upload failed'));
      const msg = lastError.message.toLowerCase();
      // Retry on bucket missing, policy mismatch, or mime rejection; stop on explicit auth/size errors
      if (msg.includes('too large') || msg.includes('exceeded the maximum')) {
        throw lastError;
      }
      continue;
    }
  }
  throw lastError || new Error('Image upload failed. Please try pasting a direct https:// image URL.');
}

const KNOWN_STORAGE_BUCKETS = new Set([
  'profile-images',
  'donor-images',
  'team-images',
  'organization-logos',
  'organization-qr',
  'campaign-images',
  'gallery-images',
  'blog-images',
  'beneficiary-images',
  'beneficiary-documents',
  'donation-receipts',
  'policy-documents',
  'public-media',
]);

function extractSupabaseStorageObject(raw?: string | null): { bucket: string; path: string } | null {
  const cleaned = String(raw || '').trim();
  if (!cleaned) return null;
  if (cleaned.startsWith('data:')) return null;

  // Match public or signed Supabase Storage URLs
  const urlMatch = cleaned.match(/\/storage\/v1\/object\/(?:public|sign|authenticated)\/([^/?#]+)\/([^?#]+)/i);
  if (urlMatch) {
    const bucket = decodeURIComponent(urlMatch[1]);
    const path = decodeURIComponent(urlMatch[2]);
    if (bucket && path && KNOWN_STORAGE_BUCKETS.has(bucket)) {
      return { bucket, path };
    }
    return null;
  }

  // Match relative private storage paths like "beneficiary-documents/123-abc.png"
  if (!/^https?:\/\//i.test(cleaned) && !cleaned.startsWith('/')) {
    const slashIdx = cleaned.indexOf('/');
    if (slashIdx > 0) {
      const bucket = cleaned.slice(0, slashIdx);
      const path = cleaned.slice(slashIdx + 1).split('?')[0];
      if (bucket && path && KNOWN_STORAGE_BUCKETS.has(bucket)) {
        return { bucket, path };
      }
    }
  }
  return null;
}

/**
 * Best-effort permanent removal of uploaded files from Supabase Storage
 * whenever an admin deletes a database record so orphaned media never consumes quota.
 */
export async function deleteSupabaseStorageFiles(rawUrls: Array<string | null | undefined>): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const byBucket = new Map<string, Set<string>>();
  for (const raw of rawUrls) {
    const obj = extractSupabaseStorageObject(raw);
    if (!obj) continue;
    if (!byBucket.has(obj.bucket)) byBucket.set(obj.bucket, new Set());
    byBucket.get(obj.bucket)!.add(obj.path);
  }
  for (const [bucket, paths] of byBucket.entries()) {
    const list = Array.from(paths);
    if (list.length === 0) continue;
    try {
      await supabase.storage.from(bucket).remove(list);
    } catch {
      // Non-fatal: still delete the DB row even if the storage file was already missing
    }
  }
}

const privateSignedUrlCache = new Map<string, { url: string; expiresAt: number; isBlob?: boolean }>();

export function invalidatePrivateDocumentUrlCache(rawPath?: string | null): void {
  if (!rawPath) {
    for (const entry of privateSignedUrlCache.values()) {
      if (entry.isBlob) {
        try {
          URL.revokeObjectURL(entry.url);
        } catch {
          // ignore
        }
      }
    }
    privateSignedUrlCache.clear();
    return;
  }
  const key = String(rawPath).trim();
  const entry = privateSignedUrlCache.get(key);
  if (entry?.isBlob) {
    try {
      URL.revokeObjectURL(entry.url);
    } catch {
      // ignore
    }
  }
  privateSignedUrlCache.delete(key);
}

/**
 * Resolves a public URL, private Supabase storage path/URL (e.g. "beneficiary-documents/..."),
 * or Express authenticated path ("/api/files/private/...") into a browser-viewable URL
 * so admins can preview uploaded blood request photos and documents reliably.
 */
export async function resolvePrivateDocumentUrl(rawPath?: string | null): Promise<string | null> {
  const cleaned = String(rawPath || '').trim();
  if (!cleaned) return null;

  if (
    cleaned.startsWith('blob:') ||
    cleaned.startsWith('data:image/') ||
    cleaned.startsWith('data:application/pdf')
  ) {
    return cleaned;
  }

  // Express authenticated private file endpoint: <img>/<iframe> cannot send Bearer headers,
  // so fetch the file with our token and return a local blob URL.
  if (cleaned.startsWith('/api/files/private/')) {
    const cached = privateSignedUrlCache.get(cleaned);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.url;
    }
    const headers: Record<string, string> = {};
    if (memoryBearerToken) {
      headers.Authorization = `Bearer ${memoryBearerToken}`;
    }
    const res = await fetch(cleaned, { headers });
    if (!res.ok) {
      throw new Error(`Unable to load uploaded document (${res.status}).`);
    }
    const blob = await res.blob();
    const blobUrl = URL.createObjectURL(blob);
    privateSignedUrlCache.set(cleaned, { url: blobUrl, expiresAt: Date.now() + 25 * 60 * 1000, isBlob: true });
    return blobUrl;
  }

  // Check if this is a private Supabase Storage path OR a full Supabase Storage URL pointing to a private bucket
  const storageObj = extractSupabaseStorageObject(cleaned);
  if (
    storageObj &&
    (storageObj.bucket === 'beneficiary-documents' || storageObj.bucket === 'donation-receipts') &&
    isSupabaseConfigured &&
    supabase
  ) {
    const cacheKey = cleaned;
    const cached = privateSignedUrlCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.url;
    }
    const { data, error } = await supabase.storage
      .from(storageObj.bucket)
      .createSignedUrl(storageObj.path, 1800);
    if (!error && data?.signedUrl) {
      privateSignedUrlCache.set(cacheKey, {
        url: data.signedUrl,
        expiresAt: Date.now() + 25 * 60 * 1000,
      });
      return data.signedUrl;
    }
    // Fallback: attempt direct authenticated download -> blob URL
    const dl = await supabase.storage.from(storageObj.bucket).download(storageObj.path);
    if (!dl.error && dl.data) {
      const blobUrl = URL.createObjectURL(dl.data);
      privateSignedUrlCache.set(cacheKey, {
        url: blobUrl,
        expiresAt: Date.now() + 25 * 60 * 1000,
        isBlob: true,
      });
      return blobUrl;
    }
    throw new Error(
      error?.message || dl.error?.message || 'Unable to load this uploaded document from storage.'
    );
  }

  if (/^https?:\/\//i.test(cleaned)) {
    return cleaned;
  }
  if (cleaned.startsWith('/')) {
    return cleaned;
  }
  return cleaned;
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
      const client = supabase;
      return cachedQuery(
        'locations:v1',
        async () => {
          const [p, d, m, w] = await Promise.all([
            client.from('locations_provinces').select('*').eq('is_active', true).order('name'),
            client.from('locations_districts').select('*').eq('is_active', true).order('name'),
            client.from('locations_municipalities').select('*').eq('is_active', true).order('name'),
            client.from('locations_wards').select('*').eq('is_active', true).order('ward_number'),
          ]);
          return {
            provinces: (p.data || []) as Province[],
            districts: (d.data || []) as District[],
            municipalities: (m.data || []) as Municipality[],
            wards: (w.data || []) as Ward[],
          };
        },
        10 * 60 * 1000,
        'locations'
      );
    }
    return cachedApiFetch('/api/locations', 10 * 60 * 1000, 'locations');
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
      total_campaigns: number;
      raw_campaigns?: number;
      base_campaigns?: number;
      base_cases_solved?: number;
      total_mobilized?: string | number;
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
      const client = supabase;
      return cachedQuery(
        'homepage:v2',
        async () => {
          // Fetch only the 7 lightweight datasets actually rendered by the homepage shell
          const [settingsRes, partnersRes, teamRes, slidesRes, countsRes, visitorsRes, campCountRes] = await Promise.all([
            client.from('site_settings').select('key,value'),
            client.from('partner_organizations').select('id,name,logo_url,website,partnership_category,description,display_order,is_published').eq('is_published', true).order('display_order'),
            client.from('team_members').select('id,full_name,designation,profile_image,social_links,display_order,is_active').eq('is_active', true).order('display_order'),
            client.from('hero_slides').select('id,image_url,alt_text,display_order,is_active').eq('is_active', true).order('display_order', { ascending: true }),
            client.rpc('get_public_portal_counts'),
            client.rpc('get_site_visitors'),
            client.from('campaigns').select('id', { count: 'exact', head: true }).eq('is_published', true),
          ]);
          const settingsObj: Record<string, any> = {};
          for (const row of settingsRes.data || []) settingsObj[row.key] = row.value;

          // Prime community_voices cache directly from the already-fetched site_settings row (zero extra round-trip)
          const parsedVoices = parseCommunityVoicesValue(settingsObj.community_voices);
          responseCache.set('community_voices:public', {
            data: parsedVoices,
            expiresAt: Date.now() + 60 * 1000,
          });
          writeSnapshot('community_voices', parsedVoices);

          const impactCfg = (settingsObj.impact_counters || {}) as { base_campaigns?: number; base_cases_solved?: number };
          const baseCampaignsCfg = Math.max(0, Number(impactCfg.base_campaigns || 0) || 0);
          const baseCasesSolvedCfg = Math.max(0, Number(impactCfg.base_cases_solved || 0) || 0);
          const rawMobilized = settingsObj.total_mobilized;
          const totalMobilizedCfg = parseTotalMobilizedText(rawMobilized);

          const rawCampaignsCount = typeof campCountRes?.count === 'number' ? campCountRes.count : 0;

          let requestSummary: BloodRequestSummary = {
            pending: 0,
            verified: 0,
            open_pending: 0,
            fulfilled: baseCasesSolvedCfg,
            cancelled: 0,
            total_handled: baseCasesSolvedCfg,
            total_campaigns: baseCampaignsCfg + rawCampaignsCount,
            raw_campaigns: rawCampaignsCount,
            base_campaigns: baseCampaignsCfg,
            base_cases_solved: baseCasesSolvedCfg,
            total_mobilized: totalMobilizedCfg,
          };
          let totalVerifiedDonors = 0;

          if (!countsRes.error && countsRes.data && typeof countsRes.data === 'object') {
            const c = countsRes.data as Record<string, any>;
            const rpcIncludesBaselines = c.base_cases_solved !== undefined || c.raw_fulfilled !== undefined;
            const pending = Number(c.pending || 0);
            const verified = Number(c.verified || 0);
            const openPending = Number(c.open_pending ?? pending + verified);
            const rawFulfilled = Number(c.raw_fulfilled ?? c.fulfilled ?? 0);
            const effectiveBaseCases = rpcIncludesBaselines ? Number(c.base_cases_solved || 0) : baseCasesSolvedCfg;
            const fulfilled = rpcIncludesBaselines ? Number(c.fulfilled ?? effectiveBaseCases + rawFulfilled) : effectiveBaseCases + rawFulfilled;
            const cancelled = Number(c.cancelled || 0);
            const rpcHasCampaigns = c.total_campaigns !== undefined;
            const effectiveBaseCampaigns = rpcHasCampaigns ? Number(c.base_campaigns || 0) : baseCampaignsCfg;
            const effectiveRawCampaigns = rpcHasCampaigns ? Number(c.raw_campaigns ?? rawCampaignsCount) : rawCampaignsCount;
            const totalCampaigns = rpcHasCampaigns
              ? Number(c.total_campaigns)
              : effectiveBaseCampaigns + effectiveRawCampaigns;
            requestSummary = {
              pending,
              verified,
              open_pending: openPending,
              fulfilled,
              raw_fulfilled: rawFulfilled,
              cancelled,
              total_handled: openPending + fulfilled,
              total_campaigns: totalCampaigns,
              raw_campaigns: effectiveRawCampaigns,
              base_campaigns: effectiveBaseCampaigns,
              base_cases_solved: effectiveBaseCases,
              total_mobilized: totalMobilizedCfg,
            };
            totalVerifiedDonors = Number(c.verified_donors ?? 0);
          } else {
            const donorCountRes = await client
              .from('public_donors_view')
              .select('id', { count: 'exact', head: true });
            if (typeof donorCountRes.count === 'number') totalVerifiedDonors = donorCountRes.count;
          }

          const cleanSlides = (slidesRes.error ? [] : ((slidesRes.data || []) as HeroSlide[])).filter(
            (s) => !isLegacyDefaultAssetUrl(s.image_url)
          );

          return {
            site_settings: settingsObj as SiteSettings,
            visitors_count: visitorsRes?.error ? 0 : Number(visitorsRes?.data ?? 0),
            blood_request_summary: requestSummary,
            stats: {
              verified_donors: totalVerifiedDonors,
              blood_requests_pending: requestSummary.open_pending,
              blood_requests_fulfilled: requestSummary.fulfilled,
              blood_requests_total: requestSummary.total_handled,
              blood_units_collected: 0,
              active_campaigns: 0,
              completed_campaigns: 0,
              total_campaigns: requestSummary.total_campaigns ?? baseCampaignsCfg + rawCampaignsCount,
              raw_campaigns: requestSummary.raw_campaigns ?? rawCampaignsCount,
              base_campaigns: requestSummary.base_campaigns ?? baseCampaignsCfg,
              base_cases_solved: requestSummary.base_cases_solved ?? baseCasesSolvedCfg,
              total_mobilized: requestSummary.total_mobilized ?? totalMobilizedCfg,
              verified_donations_npr: 0,
            },
            featured_donors: [] as Donor[],
            partners: (partnersRes.data || []) as PartnerOrganization[],
            campaigns: [] as Campaign[],
            blogs: [] as BlogPost[],
            beneficiaries: [] as BeneficiaryApplication[],
            team_members: (teamRes.data || []) as TeamMember[],
            payment_settings: {} as OrganizationPaymentSettings,
            verified_donations_recent: [] as any[],
            hero_slides: cleanSlides,
            gallery_preview: [] as GalleryPhoto[],
          };
        },
        30 * 1000,
        'homepage'
      );
    }
    return cachedQuery(
      '/api/public/homepage',
      async () => {
        const res = await apiFetch<any>('/api/public/homepage');
        const cleaned = sanitizeHomepageMedia(res);
        if (cleaned?.site_settings?.community_voices) {
          const parsedVoices = parseCommunityVoicesValue(cleaned.site_settings.community_voices);
          responseCache.set('community_voices:public', {
            data: parsedVoices,
            expiresAt: Date.now() + 60 * 1000,
          });
          writeSnapshot('community_voices', parsedVoices);
        }
        return cleaned;
      },
      45 * 1000,
      'homepage'
    );
  },

  async getVisitorsCount(): Promise<{ visitors_count: number }> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('get_site_visitors');
      if (error) return { visitors_count: 0 };
      return { visitors_count: Number(data ?? 0) };
    }
    return apiFetch('/api/public/visit');
  },

  async trackVisit(): Promise<{ visitors_count: number }> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('increment_site_visitors');
      if (error) return { visitors_count: 0 };
      return { visitors_count: Number(data ?? 0) };
    }
    return apiFetch('/api/public/visit', { method: 'POST' });
  },

  // Donors & Blood Requests
  async getDonors(params?: Record<string, string>): Promise<{ donors: Donor[] }> {
    const qs = params ? '?' + new URLSearchParams(Object.entries(params).filter(([, v]) => Boolean(v))).toString() : '';
    if (isSupabaseConfigured && supabase) {
      const client = supabase;
      const needle = String(params?.q || '').trim().toLowerCase();
      return cachedQuery(
        `donors:${qs}`,
        async () => {
          let query = client.from('public_donors_view').select('*');
          if (params?.blood_group) query = query.eq('blood_group', params.blood_group);
          if (params?.province_id) query = query.eq('province_id', params.province_id);
          if (params?.district_id) query = query.eq('district_id', params.district_id);
          if (params?.municipality_id) query = query.eq('municipality_id', params.municipality_id);
          if (params?.availability) query = query.eq('availability', params.availability);
          const [{ data, error }, locs] = await Promise.all([
            query,
            lbcApi.getLocations().catch(() => null),
          ]);
          if (error) throw new Error(error.message);

          const provMap = new Map<string, string>((locs?.provinces || []).map((p: any) => [p.id, p.name]));
          const distMap = new Map<string, string>((locs?.districts || []).map((d: any) => [d.id, d.name]));
          const munMap = new Map<string, string>((locs?.municipalities || []).map((m: any) => [m.id, m.name]));

          let enriched = ((data || []) as Donor[]).map((d) => ({
            ...d,
            province_name: d.province_name || (d.province_id ? provMap.get(d.province_id) : undefined),
            district_name: d.district_name || (d.district_id ? distMap.get(d.district_id) : undefined),
            municipality_name: d.municipality_name || (d.municipality_id ? munMap.get(d.municipality_id) : undefined),
            temporary_province_name:
              d.temporary_province_name ||
              (d.temporary_province_id ? provMap.get(d.temporary_province_id) : undefined),
            temporary_district_name:
              d.temporary_district_name ||
              (d.temporary_district_id ? distMap.get(d.temporary_district_id) : undefined),
            temporary_municipality_name:
              d.temporary_municipality_name ||
              (d.temporary_municipality_id ? munMap.get(d.temporary_municipality_id) : undefined),
          }));

          if (needle) {
            const terms = needle.split(/\s+/).filter(Boolean);
            enriched = enriched.filter((d) => {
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

          return { donors: enriched };
        },
        20 * 1000
      );
    }
    return cachedApiFetch(`/api/donors${qs}`, 20 * 1000);
  },

  async submitDonorApplication(payload: Partial<DonorApplication>): Promise<{ application: DonorApplication }> {
    invalidatePublicCache();
    if (isSupabaseConfigured && supabase) {
      const { data: userData } = await supabase.auth.getUser();
      const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const toUuid = (v?: string | null) => (v && uuidRe.test(String(v)) ? String(v) : null);
      const insertPayload: Record<string, any> = {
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
      };
      // Avoid .select().single(): Postgres checks the SELECT RLS policy on RETURNING rows,
      // which blocks anonymous submissions because pending rows are private to admins/owners.
      const { error } = await supabase
        .from('donor_applications')
        .insert(insertPayload);
      if (error) throw new Error(error.message);
      invalidatePublicCache();
      return {
        application: {
          ...insertPayload,
          status: payload.public_display_consent ? 'approved' : 'pending',
          id: '',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        } as DonorApplication,
      };
    }
    return apiFetch('/api/donor-applications', { method: 'POST', body: JSON.stringify(payload) });
  },

  async getPublicBloodRequests(): Promise<{ requests: BloodRequest[]; summary?: BloodRequestSummary }> {
    if (isSupabaseConfigured && supabase) {
      const client = supabase;
      return cachedQuery(
        'blood_requests:public',
        async () => {
          const [countsRes, counterSettingRes, mobilizedRes] = await Promise.all([
            client.rpc('get_public_portal_counts'),
            client.from('site_settings').select('value').eq('key', 'impact_counters').maybeSingle(),
            client.from('site_settings').select('value').eq('key', 'total_mobilized').maybeSingle(),
          ]);
          const cfg = (counterSettingRes.data?.value || {}) as { base_campaigns?: number; base_cases_solved?: number };
          const baseCasesCfg = Math.max(0, Number(cfg.base_cases_solved || 0) || 0);
          const baseCampaignsCfg = Math.max(0, Number(cfg.base_campaigns || 0) || 0);
          const rawMob = mobilizedRes.data?.value;
          const totalMobilizedCfg = parseTotalMobilizedText(rawMob);

          let summary: BloodRequestSummary = {
            pending: 0,
            verified: 0,
            open_pending: 0,
            fulfilled: baseCasesCfg,
            cancelled: 0,
            total_handled: baseCasesCfg,
            base_campaigns: baseCampaignsCfg,
            base_cases_solved: baseCasesCfg,
            total_mobilized: totalMobilizedCfg,
          };

          if (!countsRes.error && countsRes.data && typeof countsRes.data === 'object') {
            const c = countsRes.data as Record<string, any>;
            const rpcHasBaseline = c.base_cases_solved !== undefined || c.raw_fulfilled !== undefined;
            const pending = Number(c.pending || 0);
            const verified = Number(c.verified || 0);
            const openPending = Number(c.open_pending ?? pending + verified);
            const rawFulfilled = Number(c.raw_fulfilled ?? c.fulfilled ?? 0);
            const effectiveBaseCases = rpcHasBaseline ? Number(c.base_cases_solved || 0) : baseCasesCfg;
            const fulfilled = rpcHasBaseline ? Number(c.fulfilled ?? effectiveBaseCases + rawFulfilled) : effectiveBaseCases + rawFulfilled;
            summary = {
              pending,
              verified,
              open_pending: openPending,
              fulfilled,
              raw_fulfilled: rawFulfilled,
              cancelled: Number(c.cancelled || 0),
              total_handled: openPending + fulfilled,
              total_campaigns: c.total_campaigns !== undefined ? Number(c.total_campaigns) : undefined,
              raw_campaigns: c.raw_campaigns !== undefined ? Number(c.raw_campaigns) : undefined,
              base_campaigns: c.base_campaigns !== undefined ? Number(c.base_campaigns) : baseCampaignsCfg,
              base_cases_solved: effectiveBaseCases,
              total_mobilized: totalMobilizedCfg,
            };
          }

          return {
            requests: [],
            summary,
          };
        },
        30 * 1000,
        'blood_requests_summary',
        10 * 60 * 1000
      );
    }
    return cachedApiFetch('/api/blood-requests', 30 * 1000, 'blood_requests_summary');
  },

  async getVerifiedSosRequests(): Promise<{ requests: BloodRequest[] }> {
    const sanitize = (list: any[]) =>
      list
        .filter((raw) => raw && raw.status === 'verified')
        .map((raw) => {
          const {
            nagrita_number: _hiddenNagrita,
            admin_notes: _hiddenNotes,
            user_id: _hiddenUserId,
            contact_details: _hiddenContact,
            ...rest
          } = raw || {};
          const allowPublicPaper = rest.show_requisition_publicly !== false;
          return {
            ...rest,
            contact_details: '',
            show_requisition_publicly: allowPublicPaper,
            requisition_photo_url: allowPublicPaper ? rest.requisition_photo_url || '' : '',
          } as BloodRequest;
        });
    if (isSupabaseConfigured && supabase) {
      const client = supabase;
      return cachedQuery(
        'sos_requests:verified',
        async () => {
          try {
            const res = await client.rpc('get_verified_sos_requests');
            if (res.error || !Array.isArray(res.data)) {
              return { requests: [] };
            }
            return { requests: sanitize(res.data) };
          } catch {
            return { requests: [] };
          }
        },
        15 * 1000
      );
    }
    const res = await cachedApiFetch<{ requests?: BloodRequest[] }>('/api/sos-requests', 15 * 1000);
    return { requests: sanitize(Array.isArray(res?.requests) ? res.requests : []) };
  },

  async submitBloodRequest(payload: Partial<BloodRequest>): Promise<{ request: BloodRequest }> {
    const slipUrl = String(payload.requisition_photo_url || '').trim();
    if (!slipUrl) {
      throw new Error('Hospital blood request form or prescription photo is required.');
    }
    if (isSupabaseConfigured && supabase) {
      const { data: userData } = await supabase.auth.getUser();
      const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const toUuid = (v?: string | null) => (v && uuidRe.test(String(v)) ? String(v) : null);
      const insertPayload: Record<string, any> = {
        ...payload,
        province_id: toUuid(payload.province_id),
        district_id: toUuid(payload.district_id),
        user_id: userData.user?.id || null,
        blood_component: payload.blood_component || null,
        department: payload.department || null,
        bed_number: payload.bed_number || null,
        requisition_photo_url: slipUrl,
        status: 'pending',
      };
      // Avoid .select().single(): Postgres evaluates the SELECT RLS policy on RETURNING rows,
      // which rejects anonymous emergency blood requests because status='pending' is hidden from public SELECT.
      let { error } = await supabase
        .from('blood_requests')
        .insert(insertPayload);
      if (error && /blood_component/i.test(error.message)) {
        const { blood_component, ...fallbackPayload } = insertPayload;
        if (blood_component) {
          fallbackPayload.additional_info = [
            `Component: ${blood_component}`,
            fallbackPayload.additional_info || '',
          ]
            .filter(Boolean)
            .join('\n');
        }
        const retry = await supabase.from('blood_requests').insert(fallbackPayload);
        error = retry.error;
      }
      if (error) throw new Error(error.message);
      invalidatePublicCache();
      return {
        request: {
          ...insertPayload,
          id: '',
          created_at: new Date().toISOString(),
        } as BloodRequest,
      };
    }
    const res = await apiFetch<{ request: BloodRequest }>('/api/blood-requests', { method: 'POST', body: JSON.stringify(payload) });
    invalidatePublicCache();
    return res;
  },

  // Facilities & Ambulances
  async getFacilities(params?: Record<string, string>): Promise<{ facilities: MedicalFacility[] }> {
    const normalizeKey = (s?: string | null) =>
      String(s || '')
        .toLowerCase()
        .replace(/\b(province|pradesh)\b/g, '')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();

    const isRedCrossFacility = (f: MedicalFacility) =>
      /red\s*cross|\bnrcs\b/i.test(`${f.name || ''} ${f.facility_type || ''}`);

    const filterFacilities = (list: MedicalFacility[]): MedicalFacility[] => {
      let out = list;
      if (params?.kind === 'hospital' || params?.kind === 'blood_bank') {
        out = out.filter((f) => f.kind === params.kind);
      } else if (params?.kind === 'red_cross') {
        out = out.filter(isRedCrossFacility);
      }

      if (params?.province_id || params?.province_code || params?.province_name) {
        const pId = params.province_id || '';
        const pCode = String(params.province_code || '').toUpperCase();
        const pName = normalizeKey(params.province_name);
        out = out.filter((f) => {
          const fCode = String((f as any).province_code || '').toUpperCase();
          if (pId && f.province_id === pId) return true;
          if (pCode && fCode && fCode === pCode) return true;
          if (pName && f.province_name && normalizeKey(f.province_name) === pName) return true;
          return false;
        });
      }

      if (params?.district_id || params?.district_name) {
        const dId = params.district_id || '';
        const dName = normalizeKey(params.district_name);
        out = out.filter((f) => {
          if (dId && f.district_id === dId) return true;
          if (dName && f.district_name && normalizeKey(f.district_name) === dName) return true;
          return false;
        });
      }

      if (params?.municipality_id || params?.municipality_name) {
        const mId = params.municipality_id || '';
        const mName = normalizeKey(params.municipality_name);
        out = out.filter((f) => {
          if (mId && f.municipality_id === mId) return true;
          if (mName && f.municipality_name && normalizeKey(f.municipality_name) === mName) return true;
          return false;
        });
      }

      if (params?.q && params.q.trim()) {
        const needle = params.q.trim().toLowerCase();
        out = out.filter(
          (f) =>
            String(f.name || '').toLowerCase().includes(needle) ||
            String(f.full_address || '').toLowerCase().includes(needle) ||
            String(f.facility_type || '').toLowerCase().includes(needle) ||
            String(f.province_name || '').toLowerCase().includes(needle) ||
            String(f.district_name || '').toLowerCase().includes(needle) ||
            String(f.municipality_name || '').toLowerCase().includes(needle) ||
            String(f.contact_number || '').toLowerCase().includes(needle) ||
            (Array.isArray(f.services) && f.services.some((s) => String(s).toLowerCase().includes(needle)))
        );
      }
      return out;
    };

    if (isSupabaseConfigured && supabase) {
      const client = supabase;
      const merged = await cachedQuery(
        'facilities:remote_merged_v1',
        async () => {
          const [h, b] = await Promise.all([
            client.from('hospitals').select('*').eq('is_published', true),
            client.from('blood_banks').select('*').eq('is_published', true),
          ]);
          const remote = [
            ...((h.data || []) as any[]).map((x) => ({ ...x, kind: 'hospital' as const })),
            ...((b.data || []) as any[]).map((x) => ({ ...x, kind: 'blood_bank' as const })),
          ] as MedicalFacility[];

          // Merge remote Supabase records with verified Nepal dataset, deduplicating by normalized name (remote wins)
          const byName = new Map<string, MedicalFacility>();
          for (const item of remote) {
            const key = normalizeKey(item.name);
            if (key) byName.set(key, item);
          }
          for (const seed of ALL_VERIFIED_NEPAL_FACILITIES) {
            const key = normalizeKey(seed.name);
            if (key && !byName.has(key)) {
              byName.set(key, seed);
            }
          }
          return Array.from(byName.values());
        },
        2 * 60 * 1000
      );
      return { facilities: filterFacilities(merged) };
    }
    const qs = params ? '?' + new URLSearchParams(Object.entries(params).filter(([, v]) => Boolean(v))).toString() : '';
    return cachedApiFetch(`/api/facilities${qs}`, 60 * 1000);
  },

  async getAmbulances(params?: Record<string, string>): Promise<{ ambulances: AmbulanceService[] }> {
    const filterAndEnrich = (
      list: AmbulanceService[],
      locs: { provinces: Province[]; districts: District[]; municipalities: Municipality[] }
    ) => {
      const pMap = new Map(locs.provinces.map((p) => [p.id, p.name]));
      const dMap = new Map(locs.districts.map((d) => [d.id, d.name]));
      const mMap = new Map(locs.municipalities.map((m) => [m.id, m.name]));
      return list
        .filter((a) => a.is_published && (!a.verification_status || a.verification_status === 'approved'))
        .filter((a) => {
          if (params?.province_id && a.province_id !== params.province_id) return false;
          if (params?.district_id && a.district_id !== params.district_id) return false;
          if (params?.municipality_id && a.municipality_id !== params.municipality_id) return false;
          return true;
        })
        .map(({ vehicle_number: _hiddenVehicleNo, ...a }) => ({
          ...a,
          province_name: a.province_name || (a.province_id ? pMap.get(a.province_id) || '' : ''),
          district_name: a.district_name || (a.district_id ? dMap.get(a.district_id) || '' : ''),
          municipality_name: a.municipality_name || (a.municipality_id ? mMap.get(a.municipality_id) || '' : ''),
        }));
    };
    if (isSupabaseConfigured && supabase) {
      const client = supabase;
      const [ambData, locs] = await Promise.all([
        cachedQuery(
          'ambulances:public',
          async () => {
            const { data } = await client
              .from('ambulance_services')
              .select('id,service_name,provider_name,authorized_person,contact_number,province_id,district_id,municipality_id,address,service_details,availability_status,verification_status,is_published,created_at,updated_at')
              .eq('is_published', true)
              .order('created_at', { ascending: false });
            return (data || []) as AmbulanceService[];
          },
          2 * 60 * 1000,
          'ambulances_public'
        ),
        this.getLocations().catch(() => ({ provinces: [], districts: [], municipalities: [], wards: [] })),
      ]);
      return { ambulances: filterAndEnrich(ambData, locs) };
    }
    const qs = params ? '?' + new URLSearchParams(Object.entries(params).filter(([, v]) => Boolean(v))).toString() : '';
    const res = await cachedApiFetch<{ ambulances: AmbulanceService[] }>(`/api/ambulances${qs}`, 2 * 60 * 1000, !qs ? 'ambulances_public' : undefined);
    return { ambulances: res?.ambulances || [] };
  },

  // Campaigns
  async getCampaigns(status?: string): Promise<{ campaigns: Campaign[] }> {
    const toPublicCampaign = (c: any): Campaign => ({
      ...c,
      blood_units_collected: 0,
      units_verified: false,
      collaborating_partners: Array.isArray(c.collaborating_partners) ? c.collaborating_partners : [],
      gallery: c.campaign_gallery || c.gallery || [],
    });
    if (isSupabaseConfigured && supabase) {
      const client = supabase;
      return cachedQuery(
        `campaigns:${status || 'all'}`,
        async () => {
          let q = client.from('campaigns').select('*, campaign_gallery(*)').eq('is_published', true).order('event_date', { ascending: false });
          if (status) q = q.eq('status', status);
          const { data } = await q;
          return { campaigns: (data || []).map(toPublicCampaign) };
        },
        2 * 60 * 1000,
        `campaigns_${status || 'all'}`
      );
    }
    const res = await cachedApiFetch<{ campaigns?: Campaign[] }>(
      `/api/campaigns${status ? `?status=${status}` : ''}`,
      2 * 60 * 1000,
      `campaigns_${status || 'all'}`
    );
    return { campaigns: (res?.campaigns || []).map(toPublicCampaign) };
  },

  async getCampaignById(id: string): Promise<{ campaign: Campaign }> {
    const toPublicCampaign = (c: any): Campaign => ({
      ...c,
      blood_units_collected: 0,
      units_verified: false,
      collaborating_partners: Array.isArray(c.collaborating_partners) ? c.collaborating_partners : [],
      gallery: c.campaign_gallery || c.gallery || [],
    });
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.from('campaigns').select('*, campaign_gallery(*)').eq('id', id).single();
      if (error) throw new Error(error.message);
      return { campaign: toPublicCampaign(data) };
    }
    const res = await apiFetch<{ campaign?: Campaign }>(`/api/campaigns/${id}`);
    return { campaign: toPublicCampaign(res?.campaign || {}) };
  },

  // Blogs
  async getBlogs(params?: { category_id?: string; q?: string }): Promise<{ blogs: BlogPost[]; categories: BlogCategory[] }> {
    const mapBlog = (b: any): BlogPost => ({
      ...b,
      category_name: (b.custom_category && String(b.custom_category).trim()) || b.blog_categories?.name || b.category_name || 'General',
    });
    if (isSupabaseConfigured && supabase) {
      const client = supabase;
      const result = await cachedQuery(
        'blogs:public',
        async () => {
          const [bRes, cRes] = await Promise.all([
            client.from('blogs').select('*, blog_categories(name)').eq('status', 'approved').order('published_at', { ascending: false }),
            client.from('blog_categories').select('*').order('name'),
          ]);
          return {
            blogs: (bRes.data || []).map(mapBlog),
            categories: (cRes.data || []) as BlogCategory[],
          };
        },
        2 * 60 * 1000,
        'blogs_public'
      );
      let list = result.blogs;
      if (params?.category_id) list = list.filter((b) => b.category_id === params.category_id);
      if (params?.q && params.q.trim()) {
        const needle = params.q.trim().toLowerCase();
        list = list.filter((b) => {
          const plain = String(b.content_html || '').replace(/<[^>]+>/g, ' ').toLowerCase();
          return (
            String(b.title || '').toLowerCase().includes(needle) ||
            String(b.excerpt || '').toLowerCase().includes(needle) ||
            String(b.author_name || '').toLowerCase().includes(needle) ||
            String(b.category_name || '').toLowerCase().includes(needle) ||
            String(b.custom_category || '').toLowerCase().includes(needle) ||
            plain.includes(needle)
          );
        });
      }
      return { blogs: list, categories: result.categories };
    }
    const qs = params ? '?' + new URLSearchParams(Object.entries(params).filter(([, v]) => Boolean(v)) as [string, string][]).toString() : '';
    return cachedApiFetch(`/api/blogs${qs}`, 45 * 1000);
  },

  async getBlogBySlug(slug: string): Promise<{ blog: BlogPost; related: BlogPost[] }> {
    const mapBlog = (b: any): BlogPost => ({
      ...b,
      category_name: (b.custom_category && String(b.custom_category).trim()) || b.blog_categories?.name || b.category_name || 'General',
    });
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.from('blogs').select('*, blog_categories(name)').eq('slug', slug).eq('status', 'approved').single();
      if (error) throw new Error(error.message);
      const { data: rel } = await supabase.from('blogs').select('*, blog_categories(name)').eq('status', 'approved').neq('id', (data as any).id).limit(3);
      return {
        blog: mapBlog(data),
        related: (rel || []).map(mapBlog),
      };
    }
    return apiFetch(`/api/blogs/${encodeURIComponent(slug)}`);
  },

  async submitBlog(payload: Partial<BlogPost>): Promise<{ blog: BlogPost }> {
    if (isSupabaseConfigured && supabase) {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user?.id) throw new Error('Please sign in to submit an article.');
      const { data: profile } = await supabase.from('profiles').select('full_name').eq('id', userData.user.id).maybeSingle();
      const slug = `${(payload.title || 'post').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`;
      const insertRow: Record<string, any> = {
        ...payload,
        custom_category: payload.custom_category ? String(payload.custom_category).trim().slice(0, 80) : null,
        author_id: userData.user?.id,
        author_name: payload.author_name || profile?.full_name || 'Member',
        slug,
        ...(payload.status === 'approved' ? { published_at: new Date().toISOString() } : {}),
      };
      let res = await supabase.from('blogs').insert(insertRow).select().single();
      if (res.error && /custom_category/i.test(res.error.message)) {
        const { custom_category: _cc, ...fallback } = insertRow;
        res = await supabase.from('blogs').insert(fallback).select().single();
      }
      if (res.error) throw new Error(res.error.message);
      invalidatePublicCache();
      return { blog: res.data as BlogPost };
    }
    const res = await apiFetch<{ blog: BlogPost }>('/api/blogs', { method: 'POST', body: JSON.stringify(payload) });
    invalidatePublicCache();
    return res;
  },

  // Fundraising & Beneficiaries
  async getFundraising(): Promise<{
    payment_settings: OrganizationPaymentSettings;
    beneficiaries: BeneficiaryApplication[];
    verified_donations: Array<{ id: string; donor_name: string; amount: number; payment_date: string; message?: string }>;
  }> {
    if (isSupabaseConfigured && supabase) {
      const [payRes, qrSettingRes, benRes, donRes] = await Promise.all([
        supabase.from('organization_payment_settings').select('*').eq('is_active', true).order('updated_at', { ascending: false }).limit(1).maybeSingle(),
        supabase.from('site_settings').select('value').eq('key', 'organization_qr_items').maybeSingle(),
        supabase.from('public_beneficiaries_view').select('*').order('created_at', { ascending: false }),
        supabase.from('donations').select('id,donor_name,amount,payment_date,message').eq('status', 'verified').order('payment_date', { ascending: false }).limit(20),
      ]);
      const defaultPay: OrganizationPaymentSettings = {
        id: 'default',
        organization_name: 'Laxmi Blood Connects (LBC Nepal)',
        qr_code_url: '',
        bank_name: '',
        account_name: 'Laxmi Blood Connects',
        account_number: '',
        branch: '',
        payment_instructions: 'Scan the official QR code or transfer directly to our bank account, then submit your receipt for verification.',
        donation_purpose: 'Supports voluntary blood donation camps and emergency coordination across Nepal.',
        donation_info: 'All donations are manually verified by LBC Nepal administrators.',
        updated_at: new Date().toISOString(),
      };
      const mergedPay: OrganizationPaymentSettings = payRes.data
        ? ({ ...defaultPay, ...(payRes.data as any) })
        : defaultPay;
      const qrItems = normalizeOrganizationQrItems(qrSettingRes.data?.value, mergedPay);
      mergedPay.qr_items = qrItems;
      return {
        payment_settings: mergedPay,
        beneficiaries: (benRes.data || []).map((b: any) => ({
          ...b,
          full_name: b.full_name || b.public_display_name || b.display_name || 'Beneficiary',
          public_display_name: b.public_display_name || b.display_name || b.full_name || 'Beneficiary',
          additional_photos: Array.isArray(b.additional_photos) ? b.additional_photos : [],
          video_url: b.video_url || '',
        })) as BeneficiaryApplication[],
        verified_donations: (donRes.data || []) as any[],
      };
    }
    return apiFetch('/api/fundraising');
  },

  async submitDonation(payload: Partial<OrganizationDonation>): Promise<{ donation: OrganizationDonation }> {
    if (isSupabaseConfigured && supabase) {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user?.id) throw new Error('Please sign in first before submitting a donation receipt.');
      const row = {
        user_id: userData.user.id,
        donor_name: String(payload.donor_name || '').trim(),
        phone: String(payload.phone || '').trim(),
        email: payload.email ? String(payload.email).trim() : null,
        amount: Number(payload.amount || 0),
        transaction_reference: String(payload.transaction_reference || '').trim(),
        payment_date: String(payload.payment_date || new Date().toISOString().slice(0, 10)),
        receipt_url: String(payload.receipt_url || '').trim(),
        message: payload.message ? String(payload.message).trim() : null,
        status: 'pending_verification',
      };
      const { data, error } = await supabase.from('donations').insert(row).select('*').single();
      if (error) throw new Error(error.message);
      return { donation: data as OrganizationDonation };
    }
    return apiFetch('/api/donations', { method: 'POST', body: JSON.stringify(payload) });
  },

  async submitBeneficiaryApplication(payload: Partial<BeneficiaryApplication>): Promise<{ application: BeneficiaryApplication }> {
    if (isSupabaseConfigured && supabase) {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user?.id) throw new Error('Please sign in first before submitting an assistance application.');
      const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const toUuid = (v?: string | null) => (v && uuidRe.test(String(v)) ? String(v) : null);
      const baseRow: Record<string, any> = {
        user_id: userData.user.id,
        full_name: String(payload.full_name || '').trim(),
        public_display_name: payload.public_display_name ? String(payload.public_display_name).trim() : String(payload.full_name || '').trim(),
        case_title: String(payload.case_title || '').trim(),
        contact_number: String(payload.contact_number || '').trim(),
        email: payload.email ? String(payload.email).trim() : null,
        province_id: toUuid(payload.province_id),
        district_id: toUuid(payload.district_id),
        municipality_id: toUuid(payload.municipality_id),
        address: String(payload.address || '').trim(),
        reason_for_assistance: String(payload.reason_for_assistance || '').trim(),
        required_amount: Number(payload.required_amount || 0),
        detailed_description: String(payload.detailed_description || '').trim(),
        medical_document_url: String(payload.medical_document_url || '').trim(),
        applicant_photo_url: payload.applicant_photo_url ? String(payload.applicant_photo_url).trim() : null,
        private_qr_url: payload.private_qr_url ? String(payload.private_qr_url).trim() : null,
        bank_details: String(payload.bank_details || '').trim(),
        status: 'pending',
        is_public: false,
      };
      const rowWithExtras = {
        ...baseRow,
        additional_photos: Array.isArray(payload.additional_photos) ? payload.additional_photos : [],
        video_url: payload.video_url ? String(payload.video_url).trim() : null,
      };
      let { data, error } = await supabase.from('beneficiary_applications').insert(rowWithExtras).select('*').single();
      if (error && /additional_photos|video_url|private_qr_url/i.test(error.message)) {
        const retryRow = { ...baseRow };
        if (/private_qr_url/i.test(error.message)) delete retryRow.private_qr_url;
        const retry = await supabase.from('beneficiary_applications').insert(retryRow).select('*').single();
        data = retry.data;
        error = retry.error;
      }
      if (error) throw new Error(error.message);
      return { application: data as BeneficiaryApplication };
    }
    return apiFetch('/api/beneficiaries', { method: 'POST', body: JSON.stringify(payload) });
  },

  async submitBeneficiaryDonation(payload: Partial<BeneficiaryDonation>): Promise<{ donation: BeneficiaryDonation }> {
    if (isSupabaseConfigured && supabase) {
      const { data: userData } = await supabase.auth.getUser();
      const row = {
        beneficiary_id: String(payload.beneficiary_id || '').trim(),
        user_id: userData.user?.id || null,
        donor_name: String(payload.donor_name || '').trim(),
        phone: String(payload.phone || '').trim(),
        email: payload.email ? String(payload.email).trim() : null,
        amount: Number(payload.amount || 0),
        transaction_reference: String(payload.transaction_reference || '').trim(),
        payment_date: String(payload.payment_date || new Date().toISOString().slice(0, 10)),
        receipt_url: String(payload.receipt_url || '').trim(),
        message: payload.message ? String(payload.message).trim() : null,
        status: 'pending_verification',
      };
      const { data, error } = await supabase.from('beneficiary_donations').insert(row).select('*').single();
      if (error) throw new Error(error.message);
      return { donation: data as BeneficiaryDonation };
    }
    return apiFetch('/api/beneficiary-donations', { method: 'POST', body: JSON.stringify(payload) });
  },

  // Feedback
  async submitFeedback(payload: Partial<FeedbackItem>): Promise<{ feedback: FeedbackItem }> {
    if (isSupabaseConfigured && supabase) {
      const { data: userData } = await supabase.auth.getUser();
      const row = {
        user_id: userData.user?.id || null,
        name: String(payload.name || '').trim(),
        email: payload.email ? String(payload.email).trim() : null,
        category: String(payload.category || 'General').trim(),
        rating: Number(payload.rating || 5),
        message: String(payload.message || '').trim(),
        status: 'new',
      };
      const { data, error } = await supabase.from('feedback').insert(row).select('*').single();
      if (error) throw new Error(error.message);
      return { feedback: data as FeedbackItem };
    }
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
    ambulance_submissions: AmbulanceService[];
    feedback: FeedbackItem[];
    notifications: AppNotification[];
  }> {
    if (isSupabaseConfigured && supabase) {
      const { data: userRes, error: userErr } = await supabase.auth.getUser();
      if (userErr || !userRes.user) {
        throw new Error('Authentication required');
      }
      const sbUser = userRes.user;
      const uid = sbUser.id;
      const [
        profileRes,
        roleRes,
        donorAppsRes,
        bloodReqsRes,
        blogsRes,
        donationsRes,
        benAppsRes,
        ambAppsRes,
        feedbackRes,
        notifsRes,
        locs,
      ] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
        supabase.from('user_roles').select('role').eq('user_id', uid).maybeSingle(),
        supabase.from('donor_applications').select('*').eq('user_id', uid).order('created_at', { ascending: false }),
        supabase.from('blood_requests').select('*').eq('user_id', uid).order('created_at', { ascending: false }),
        supabase.from('blogs').select('*').eq('author_id', uid).order('created_at', { ascending: false }),
        supabase.from('donations').select('*').eq('user_id', uid).order('created_at', { ascending: false }),
        supabase.from('beneficiary_applications').select('*').eq('user_id', uid).order('created_at', { ascending: false }),
        supabase.from('ambulance_services').select('*').eq('submitted_by', uid).order('created_at', { ascending: false }),
        supabase.from('feedback').select('*').eq('user_id', uid).order('created_at', { ascending: false }),
        supabase.from('notifications').select('*').eq('user_id', uid).order('created_at', { ascending: false }),
        this.getLocations().catch(() => ({ provinces: [], districts: [], municipalities: [], wards: [] })),
      ]);

      const pMap = new Map(locs.provinces.map((p) => [p.id, p.name]));
      const dMap = new Map(locs.districts.map((d) => [d.id, d.name]));
      const mMap = new Map(locs.municipalities.map((m) => [m.id, m.name]));
      const ambulance_submissions: AmbulanceService[] = (ambAppsRes.error ? [] : (ambAppsRes.data || [])).map((a: any) => ({
        ...a,
        province_name: a.province_name || (a.province_id ? pMap.get(a.province_id) || '' : ''),
        district_name: a.district_name || (a.district_id ? dMap.get(a.district_id) || '' : ''),
        municipality_name: a.municipality_name || (a.municipality_id ? mMap.get(a.municipality_id) || '' : ''),
      }));

      const meta = sbUser.user_metadata || {};
      const rawRow = (profileRes.data || {}) as Record<string, any>;
      const rawRole = roleRes.data?.role;
      const role: Profile['role'] =
        rawRole === 'super_admin' || rawRole === 'admin' || rawRole === 'registered_user'
          ? rawRole
          : 'registered_user';
      const parsedMetaAge =
        meta.age !== undefined && meta.age !== null && meta.age !== '' && Number.isFinite(Number(meta.age))
          ? Number(meta.age)
          : undefined;

      const profile: Profile = {
        ...rawRow,
        id: rawRow.id || uid,
        full_name: rawRow.full_name || meta.full_name || (sbUser.email || '').split('@')[0] || 'Member',
        email: rawRow.email || sbUser.email || '',
        phone: rawRow.phone || meta.phone || '',
        age: typeof rawRow.age === 'number' ? rawRow.age : parsedMetaAge,
        nagrita_number: rawRow.nagrita_number || meta.nagrita_number || '',
        blood_group: rawRow.blood_group || meta.blood_group || '',
        address: rawRow.address || meta.address || meta.permanent_address || '',
        permanent_address: rawRow.permanent_address || meta.permanent_address || rawRow.address || '',
        temporary_same_as_permanent:
          typeof rawRow.temporary_same_as_permanent === 'boolean'
            ? rawRow.temporary_same_as_permanent
            : typeof meta.temporary_same_as_permanent === 'boolean'
              ? meta.temporary_same_as_permanent
              : true,
        temporary_address: rawRow.temporary_address || meta.temporary_address || '',
        has_donated_before:
          typeof rawRow.has_donated_before === 'boolean'
            ? rawRow.has_donated_before
            : Boolean(meta.has_donated_before),
        last_donation_date: rawRow.last_donation_date || meta.last_donation_date || '',
        role,
        is_active: rawRow.is_active !== false,
        created_at: rawRow.created_at || sbUser.created_at || new Date().toISOString(),
        updated_at: rawRow.updated_at || sbUser.updated_at || new Date().toISOString(),
      };

      return {
        profile,
        donor_applications: (donorAppsRes.data || []) as DonorApplication[],
        blood_requests: (bloodReqsRes.data || []) as BloodRequest[],
        blogs: (blogsRes.data || []) as BlogPost[],
        donations: (donationsRes.data || []) as OrganizationDonation[],
        beneficiary_applications: (benAppsRes.data || []) as BeneficiaryApplication[],
        ambulance_submissions,
        feedback: (feedbackRes.data || []) as FeedbackItem[],
        notifications: (notifsRes.data || []) as AppNotification[],
      };
    }
    const res = await apiFetch<{
      profile: Profile;
      donor_applications: DonorApplication[];
      blood_requests: BloodRequest[];
      blogs: BlogPost[];
      donations: OrganizationDonation[];
      beneficiary_applications: BeneficiaryApplication[];
      ambulance_submissions?: AmbulanceService[];
      feedback: FeedbackItem[];
      notifications: AppNotification[];
    }>('/api/me/dashboard');
    return {
      ...res,
      ambulance_submissions: Array.isArray(res?.ambulance_submissions) ? res.ambulance_submissions : [],
    };
  },

  async submitUserAmbulance(body: Record<string, any>): Promise<{ ambulance: AmbulanceService }> {
    if (isSupabaseConfigured && supabase) {
      const { data: userRes, error: userErr } = await supabase.auth.getUser();
      if (userErr || !userRes.user) throw new Error('Please sign in to submit an ambulance.');
      const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const toUuid = (v: unknown) => (typeof v === 'string' && uuidRe.test(v) ? v : null);
      const row = {
        service_name: String(body.service_name || '').trim(),
        provider_name: String(body.provider_name || '').trim(),
        authorized_person: body.authorized_person ? String(body.authorized_person).trim() : null,
        vehicle_number: body.vehicle_number ? String(body.vehicle_number).trim() : null,
        contact_number: String(body.contact_number || '').trim(),
        province_id: toUuid(body.province_id),
        district_id: toUuid(body.district_id),
        municipality_id: toUuid(body.municipality_id),
        address: String(body.address || '').trim(),
        service_details: body.service_details ? String(body.service_details).trim() : null,
        availability_status: ['available', 'on_call', 'unavailable'].includes(body.availability_status)
          ? body.availability_status
          : 'available',
        submitted_by: userRes.user.id,
        verification_status: 'pending',
        is_published: false,
      };
      if (!row.service_name || !row.provider_name || !row.contact_number) {
        throw new Error('Service name, provider organization, and contact number are required.');
      }
      if (!row.vehicle_number) {
        throw new Error('Vehicle number is required.');
      }
      const { data, error } = await supabase.from('ambulance_services').insert(row).select('*').single();
      if (error) {
        if (/column .* does not exist/i.test(error.message)) {
          throw new Error('Please run supabase/migrations/030_user_ambulance_submissions.sql in your Supabase SQL Editor to enable user ambulance submissions.');
        }
        throw new Error(error.message);
      }
      return { ambulance: data as AmbulanceService };
    }
    return apiFetch('/api/me/ambulances', { method: 'POST', body: JSON.stringify(body) });
  },

  async markNotificationRead(id: string): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      await supabase.from('notifications').update({ is_read: true }).eq('id', id);
      return;
    }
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
    if (isSupabaseConfigured && supabase) {
      const [
        profilesRes,
        donorsRes,
        donorAppsRes,
        requestsRes,
        campaignsRes,
        donationsRes,
        benDonationsRes,
        benAppsRes,
        blogsRes,
        hospitalsRes,
        banksRes,
        ambulancesRes,
        logsRes,
      ] = await Promise.all([
        supabase.from('profiles').select('id', { count: 'exact', head: true }),
        supabase.from('donors').select('blood_group, public_display_consent'),
        supabase.from('donor_applications').select('status, public_display_consent'),
        supabase.from('blood_requests').select('required_blood_group'),
        supabase.from('campaigns').select('status'),
        supabase.from('donations').select('amount, status'),
        supabase.from('beneficiary_donations').select('amount, status'),
        supabase.from('beneficiary_applications').select('status'),
        supabase.from('blogs').select('status'),
        supabase.from('hospitals').select('id', { count: 'exact', head: true }),
        supabase.from('blood_banks').select('id', { count: 'exact', head: true }),
        supabase.from('ambulance_services').select('id', { count: 'exact', head: true }),
        supabase.from('admin_activity_logs').select('*').order('created_at', { ascending: false }).limit(30),
      ]);

      const donors = donorsRes.data || [];
      const requests = requestsRes.data || [];
      const campaigns = campaignsRes.data || [];
      const donations = donationsRes.data || [];
      const benDonations = benDonationsRes.data || [];
      const verifiedOrg = donations.filter((d: any) => d.status === 'verified');
      const verifiedBen = benDonations.filter((d: any) => d.status === 'verified');

      const stats: AdminOverviewStats = {
        totalUsers: profilesRes.count ?? 0,
        totalDonors: donors.length,
        approvedDonors: donors.filter((d: any) => d.public_display_consent).length,
        pendingDonorApplications: (donorAppsRes.data || []).filter(
          (a: any) => a.status === 'pending' && !a.public_display_consent
        ).length,
        totalBloodRequests: requests.length,
        totalCampaigns: campaigns.length,
        completedCampaigns: campaigns.filter((c: any) => c.status === 'completed').length,
        ongoingCampaigns: campaigns.filter((c: any) => c.status === 'ongoing').length,
        upcomingCampaigns: campaigns.filter((c: any) => c.status === 'upcoming').length,
        totalVerifiedDonationsAmount:
          verifiedOrg.reduce((sum: number, d: any) => sum + Number(d.amount || 0), 0) +
          verifiedBen.reduce((sum: number, d: any) => sum + Number(d.amount || 0), 0),
        totalVerifiedDonationsCount: verifiedOrg.length + verifiedBen.length,
        pendingReceiptVerifications:
          donations.filter((d: any) => d.status === 'pending_verification').length +
          benDonations.filter((d: any) => d.status === 'pending_verification').length,
        pendingBeneficiaryApplications: (benAppsRes.data || []).filter(
          (b: any) => b.status === 'pending' || b.status === 'under_review'
        ).length,
        pendingBlogSubmissions: (blogsRes.data || []).filter((b: any) => b.status === 'pending').length,
        totalHospitals: hospitalsRes.count ?? 0,
        totalBloodBanks: banksRes.count ?? 0,
        totalAmbulances: ambulancesRes.count ?? 0,
      };

      const bloodGroupCounts = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((bg) => ({
        blood_group: bg,
        donors: donors.filter((d: any) => d.blood_group === bg).length,
        requests: requests.filter((r: any) => r.required_blood_group === bg).length,
      }));
      const campaignSummary = [
        { name: 'Upcoming', count: stats.upcomingCampaigns },
        { name: 'Ongoing', count: stats.ongoingCampaigns },
        { name: 'Completed', count: stats.completedCampaigns },
      ];

      const activity_logs = await enrichSupabaseLogs(logsRes.data || []);

      return {
        stats,
        charts: { bloodGroupCounts, campaignSummary },
        activity_logs,
      };
    }
    return apiFetch('/api/admin/overview');
  },

  async getAdminActivityLogs(): Promise<{ logs: AdminActivityLog[] }> {
    if (isSupabaseConfigured && supabase) {
      const sinceIso = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
      const { data, error } = await supabase
        .from('admin_activity_logs')
        .select('*')
        .gte('created_at', sinceIso)
        .order('created_at', { ascending: false })
        .limit(500);
      if (error) throw new Error(error.message);
      const logs = await enrichSupabaseLogs(data || []);
      return { logs };
    }
    return apiFetch('/api/admin/activity-logs');
  },

  async getAdminNotifications(isSuperAdmin: boolean): Promise<{ notifications: AdminNotificationItem[] }> {
    if (isSupabaseConfigured && supabase) {
      const userCutoffIso = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();
      const [bloodReqsRes, ambRes, donorsRes, benRes, blogsRes, fbRes, usersRes, donRes] = await Promise.all([
        supabase
          .from('blood_requests')
          .select('id, patient_name, required_blood_group, urgency, hospital_name, location, status, created_at')
          .in('status', ['pending', 'verified'])
          .order('created_at', { ascending: false })
          .limit(15),
        supabase
          .from('ambulance_services')
          .select('id, service_name, provider_name, submitted_by, verification_status, is_published, created_at')
          .or('verification_status.eq.pending,is_published.eq.false')
          .order('created_at', { ascending: false })
          .limit(15),
        supabase
          .from('donor_applications')
          .select('id, full_name, blood_group, status, created_at')
          .eq('status', 'pending')
          .order('created_at', { ascending: false })
          .limit(15),
        supabase
          .from('beneficiary_applications')
          .select('id, case_title, full_name, status, created_at')
          .in('status', ['pending', 'under_review'])
          .order('created_at', { ascending: false })
          .limit(15),
        supabase
          .from('blogs')
          .select('id, title, author_name, status, created_at')
          .eq('status', 'pending')
          .order('created_at', { ascending: false })
          .limit(15),
        supabase
          .from('feedback')
          .select('id, name, message, status, created_at')
          .eq('status', 'new')
          .order('created_at', { ascending: false })
          .limit(15),
        isSuperAdmin
          ? supabase
              .from('profiles')
              .select('id, full_name, email, created_at')
              .gte('created_at', userCutoffIso)
              .order('created_at', { ascending: false })
              .limit(15)
          : Promise.resolve({ data: [], error: null }),
        isSuperAdmin
          ? supabase
              .from('donations')
              .select('id, donor_name, amount, transaction_reference, status, created_at')
              .eq('status', 'pending_verification')
              .order('created_at', { ascending: false })
              .limit(15)
          : Promise.resolve({ data: [], error: null }),
      ]);

      const items: AdminNotificationItem[] = [];

      for (const r of (bloodReqsRes.data || []) as any[]) {
        items.push({
          id: `blood_request:${r.id}`,
          category: 'blood_request',
          title: `Blood Request: ${r.required_blood_group} (${r.urgency || 'standard'})`,
          description: `${r.patient_name} at ${r.hospital_name || r.location || 'Nepal'}`,
          targetPath: '/admin/blood-requests',
          created_at: r.created_at,
        });
      }

      const ambRows = await enrichSupabaseSubmitters((ambRes.data || []) as any[], 'submitted_by');
      for (const a of ambRows) {
        if (a.verification_status === 'rejected') continue;
        items.push({
          id: `ambulance:${a.id}`,
          category: 'ambulance',
          title: `Ambulance Pending Approval: ${a.service_name}`,
          description: a.submitted_by_name
            ? `Added by ${a.submitted_by_name}${a.submitted_by_email ? ` (${a.submitted_by_email})` : ''}`
            : a.provider_name || 'Awaiting verification',
          targetPath: '/admin/ambulances',
          created_at: a.created_at,
        });
      }

      for (const d of (donorsRes.data || []) as any[]) {
        items.push({
          id: `donor:${d.id}`,
          category: 'donor',
          title: `Donor Application: ${d.full_name} (${d.blood_group})`,
          description: 'Awaiting admin approval',
          targetPath: '/admin/donors',
          created_at: d.created_at,
        });
      }

      for (const b of (benRes.data || []) as any[]) {
        items.push({
          id: `beneficiary:${b.id}`,
          category: 'beneficiary',
          title: `Beneficiary Case: ${b.case_title}`,
          description: `Applicant: ${b.full_name}`,
          targetPath: '/admin/beneficiaries',
          created_at: b.created_at,
        });
      }

      for (const bl of (blogsRes.data || []) as any[]) {
        items.push({
          id: `blog:${bl.id}`,
          category: 'blog',
          title: `Blog Awaiting Review: ${bl.title}`,
          description: `By ${bl.author_name || 'Member'}`,
          targetPath: '/admin/blogs',
          created_at: bl.created_at,
        });
      }

      for (const fb of (fbRes.data || []) as any[]) {
        items.push({
          id: `feedback:${fb.id}`,
          category: 'feedback',
          title: `New Feedback: ${fb.name || 'Visitor'}`,
          description: String(fb.message || '').slice(0, 80),
          targetPath: '/admin/feedback',
          created_at: fb.created_at,
        });
      }

      if (isSuperAdmin) {
        for (const u of (usersRes.data || []) as any[]) {
          items.push({
            id: `user:${u.id}`,
            category: 'user',
            title: `New User Registered: ${u.full_name || 'Member'}`,
            description: u.email || '',
            targetPath: '/admin/users',
            created_at: u.created_at,
            superAdminOnly: true,
          });
        }

        for (const dn of (donRes.data || []) as any[]) {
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

      items.sort((a, b) => Date.parse(b.created_at || '') - Date.parse(a.created_at || ''));
      return { notifications: items.slice(0, 60) };
    }
    return apiFetch('/api/admin/notifications');
  },

  async getAdminUsers(): Promise<{ users: Profile[] }> {
    if (isSupabaseConfigured && supabase) {
      const [profilesRes, rolesRes] = await Promise.all([
        supabase.from('profiles').select('*').order('created_at', { ascending: false }),
        supabase.from('user_roles').select('user_id, role'),
      ]);
      if (profilesRes.error) throw new Error(profilesRes.error.message);
      if (rolesRes.error) throw new Error(rolesRes.error.message);
      const roleByUserId = new Map<string, Profile['role']>();
      for (const row of rolesRes.data || []) {
        const r = (row as any).role;
        if (r === 'super_admin' || r === 'admin' || r === 'registered_user') {
          roleByUserId.set((row as any).user_id, r);
        }
      }
      const users: Profile[] = (profilesRes.data || []).map((row: any) => ({
        ...row,
        role: roleByUserId.get(row.id) || 'registered_user',
        is_active: row.is_active !== false,
      }));
      return { users };
    }
    return apiFetch('/api/admin/users');
  },
  async updateAdminUserRole(id: string, body: { role?: string; is_active?: boolean }): Promise<{ user: Profile }> {
    if (isSupabaseConfigured && supabase) {
      if (body.role && ['super_admin', 'admin', 'registered_user'].includes(body.role)) {
        const { error: roleErr } = await supabase
          .from('user_roles')
          .upsert({ user_id: id, role: body.role }, { onConflict: 'user_id' });
        if (roleErr) throw new Error(roleErr.message);
      }
      if (typeof body.is_active === 'boolean') {
        const { error: profileErr } = await supabase
          .from('profiles')
          .update({ is_active: body.is_active })
          .eq('id', id);
        if (profileErr) throw new Error(profileErr.message);
      }
      const [profileRes, roleRes] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', id).single(),
        supabase.from('user_roles').select('role').eq('user_id', id).maybeSingle(),
      ]);
      if (profileRes.error) throw new Error(profileRes.error.message);
      const r = roleRes.data?.role;
      const role: Profile['role'] =
        r === 'super_admin' || r === 'admin' || r === 'registered_user' ? r : 'registered_user';
      return {
        user: {
          ...(profileRes.data as any),
          role,
          is_active: (profileRes.data as any).is_active !== false,
        },
      };
    }
    return apiFetch(`/api/admin/users/${id}/role`, { method: 'PATCH', body: JSON.stringify(body) });
  },
  async deleteAdminUser(id: string) {
    if (isSupabaseConfigured && supabase) {
      const { error: rpcErr } = await supabase.rpc('admin_delete_user_record', { target_user_id: id });
      if (rpcErr) {
        // Fallback when migration 024 RPC is not yet installed
        const { error: roleDelErr } = await supabase.from('user_roles').delete().eq('user_id', id);
        if (roleDelErr && !/permission|policy/i.test(roleDelErr.message)) {
          throw new Error(roleDelErr.message);
        }
        const { error: profileDelErr } = await supabase.from('profiles').delete().eq('id', id);
        if (profileDelErr) {
          throw new Error(
            `${profileDelErr.message}. Run supabase/migrations/024_donor_visibility_and_admin_controls.sql in Supabase SQL Editor to enable full user deletion.`
          );
        }
      }
      invalidatePublicCache();
      return { ok: true };
    }
    const res = await apiFetch(`/api/admin/users/${id}`, { method: 'DELETE' });
    invalidatePublicCache();
    return res;
  },

  async getAdminDonors(): Promise<{ applications: DonorApplication[]; donors: Donor[] }> {
    if (isSupabaseConfigured && supabase) {
      const [appsRes, donorsRes] = await Promise.all([
        supabase.from('donor_applications').select('*').order('created_at', { ascending: false }),
        supabase.from('donors').select('*').order('created_at', { ascending: false }),
      ]);
      if (appsRes.error) throw new Error(appsRes.error.message);
      if (donorsRes.error) throw new Error(donorsRes.error.message);

      let apps = (appsRes.data || []) as DonorApplication[];
      let donors = (donorsRes.data || []) as Donor[];

      // Safety sync: if any donor ticked public display consent before DB trigger
      // migration 018 was executed, auto-promote them into approved donors now.
      const existingAppIds = new Set(donors.map((d) => d.application_id).filter(Boolean));
      const stuckConsented = apps.filter(
        (a) => a.status === 'pending' && Boolean(a.public_display_consent)
      );
      if (stuckConsented.length > 0) {
        let changed = false;
        for (const appRow of stuckConsented) {
          try {
            if (!existingAppIds.has(appRow.id)) {
              const { error: upsertErr } = await supabase.from('donors').upsert(
                {
                  application_id: appRow.id,
                  user_id: appRow.user_id || null,
                  full_name: appRow.full_name,
                  profile_image: appRow.profile_image || null,
                  age: appRow.age ?? null,
                  blood_group: appRow.blood_group,
                  phone: appRow.phone || null,
                  email: appRow.email || null,
                  province_id: appRow.province_id || null,
                  district_id: appRow.district_id || null,
                  municipality_id: appRow.municipality_id || null,
                  ward_id: appRow.ward_id || null,
                  address: appRow.address || '',
                  temporary_same_as_permanent: appRow.temporary_same_as_permanent ?? true,
                  temporary_province_id: appRow.temporary_province_id || null,
                  temporary_district_id: appRow.temporary_district_id || null,
                  temporary_municipality_id: appRow.temporary_municipality_id || null,
                  temporary_ward_id: appRow.temporary_ward_id || null,
                  temporary_address: appRow.temporary_address || null,
                  last_donation_date: appRow.last_donation_date || null,
                  availability: appRow.availability || 'available',
                  description: appRow.description || null,
                  public_display_consent: true,
                  show_phone_publicly: Boolean(appRow.show_phone_publicly),
                  show_email_publicly: Boolean(appRow.show_email_publicly),
                  is_verified: false,
                  is_featured: false,
                  total_donations: 1,
                },
                { onConflict: 'application_id' }
              );
              if (upsertErr) continue;
            }
            const { error: updateErr } = await supabase
              .from('donor_applications')
              .update({
                status: 'approved',
                admin_notes: appRow.admin_notes || 'Auto-published via public display consent.',
                reviewed_at: new Date().toISOString(),
              })
              .eq('id', appRow.id);
            if (!updateErr) changed = true;
          } catch {
            // Skip individual row sync failures without blocking the admin page
          }
        }
        if (changed) {
          invalidatePublicCache();
          const [refreshedApps, refreshedDonors] = await Promise.all([
            supabase.from('donor_applications').select('*').order('created_at', { ascending: false }),
            supabase.from('donors').select('*').order('created_at', { ascending: false }),
          ]);
          if (!refreshedApps.error && refreshedApps.data) {
            apps = refreshedApps.data as DonorApplication[];
          }
          if (!refreshedDonors.error && refreshedDonors.data) {
            donors = refreshedDonors.data as Donor[];
          }
        }
      }

      return {
        applications: apps.filter(
          (a) => a.status === 'pending' && !Boolean(a.public_display_consent)
        ),
        donors,
      };
    }
    const res = await apiFetch<{ applications: DonorApplication[]; donors: Donor[] }>('/api/admin/donors');
    const donorAppIds = new Set((res.donors || []).map((d) => d.application_id).filter(Boolean));
    return {
      applications: (res.applications || []).filter(
        (a) =>
          a.status === 'pending' &&
          !Boolean(a.public_display_consent) &&
          !donorAppIds.has(a.id)
      ),
      donors: res.donors || [],
    };
  },
  async reviewDonorApplication(
    id: string,
    status: 'approved' | 'rejected' | 'pending',
    admin_notes?: string,
    forcePublic?: boolean
  ) {
    if (isSupabaseConfigured && supabase) {
      const { data: appRow, error: updateErr } = await supabase
        .from('donor_applications')
        .update({ status, admin_notes: admin_notes || null, reviewed_at: new Date().toISOString() })
        .eq('id', id)
        .select('*')
        .single();
      if (updateErr) throw new Error(updateErr.message);

      if (status === 'approved' && appRow) {
        const allowPublic = Boolean(forcePublic || appRow.public_display_consent);
        const donorPayload: Record<string, any> = {
          application_id: appRow.id,
          user_id: appRow.user_id || null,
          full_name: appRow.full_name,
          profile_image: appRow.profile_image || null,
          age: appRow.age ?? null,
          blood_group: appRow.blood_group,
          phone: appRow.phone || null,
          email: appRow.email || null,
          province_id: appRow.province_id || null,
          district_id: appRow.district_id || null,
          municipality_id: appRow.municipality_id || null,
          ward_id: appRow.ward_id || null,
          address: appRow.address || '',
          temporary_same_as_permanent: appRow.temporary_same_as_permanent ?? true,
          temporary_province_id: appRow.temporary_province_id || null,
          temporary_district_id: appRow.temporary_district_id || null,
          temporary_municipality_id: appRow.temporary_municipality_id || null,
          temporary_ward_id: appRow.temporary_ward_id || null,
          temporary_address: appRow.temporary_address || null,
          last_donation_date: appRow.last_donation_date || null,
          availability: appRow.availability || 'available',
          description: appRow.description || null,
          public_display_consent: allowPublic,
          show_phone_publicly: Boolean(forcePublic ? true : appRow.show_phone_publicly),
          show_email_publicly: Boolean(appRow.show_email_publicly),
          is_verified: true,
          is_featured: false,
          total_donations: 1,
        };
        const { error: upsertErr } = await supabase
          .from('donors')
          .upsert(donorPayload, { onConflict: 'application_id' });
        if (upsertErr) throw new Error(upsertErr.message);
      }

      if (appRow) {
        const noteSuffix = admin_notes ? ` Admin message: ${String(admin_notes).trim()}` : '';
        if (status === 'approved') {
          await notifySupabaseUser(
            appRow.user_id,
            'Donor Application Approved',
            `Your voluntary blood donor profile has been verified by LBC Nepal.${noteSuffix}`,
            '/donors'
          );
        } else if (status === 'rejected') {
          await notifySupabaseUser(
            appRow.user_id,
            'Donor Application Rejected',
            `Your donor application status: Rejected.${noteSuffix}`,
            '/dashboard'
          );
        } else if (admin_notes) {
          await notifySupabaseUser(
            appRow.user_id,
            'Donor Application Message',
            `Update on your donor application:${noteSuffix}`,
            '/dashboard'
          );
        }
        await recordSupabaseAdminActivity(`Set donor application ${status}`, 'donor_application', appRow.id, appRow.full_name);
      }

      invalidatePublicCache();
      return { application: appRow as DonorApplication };
    }
    const res = await apiFetch(`/api/admin/donor-applications/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, admin_notes, force_public: Boolean(forcePublic) }),
    });
    invalidatePublicCache();
    return res;
  },
  async deleteAdminDonorApplication(id: string) {
    if (isSupabaseConfigured && supabase) {
      const { data: row } = await supabase
        .from('donor_applications')
        .select('profile_image')
        .eq('id', id)
        .maybeSingle();
      if (row?.profile_image) {
        await deleteSupabaseStorageFiles([row.profile_image]);
      }
      const { error } = await supabase.from('donor_applications').delete().eq('id', id);
      if (error) throw new Error(error.message);
      invalidatePublicCache();
      return { ok: true };
    }
    const res = await apiFetch(`/api/admin/donor-applications/${id}`, { method: 'DELETE' });
    invalidatePublicCache();
    return res;
  },
  async updateAdminDonor(id: string, body: Partial<Donor>) {
    const cleanPatch: Record<string, any> = { ...body };
    delete cleanPatch.id;
    delete cleanPatch.created_at;
    delete cleanPatch.province_name;
    delete cleanPatch.district_name;
    delete cleanPatch.municipality_name;
    delete cleanPatch.next_eligible_date;

    const nullableUuidKeys = [
      'province_id',
      'district_id',
      'municipality_id',
      'ward_id',
      'temporary_province_id',
      'temporary_district_id',
      'temporary_municipality_id',
      'temporary_ward_id',
    ];
    for (const k of nullableUuidKeys) {
      if (k in cleanPatch && !cleanPatch[k]) cleanPatch[k] = null;
    }
    if ('last_donation_date' in cleanPatch && !cleanPatch.last_donation_date) {
      cleanPatch.last_donation_date = null;
    }
    if ('email' in cleanPatch && !cleanPatch.email) cleanPatch.email = null;
    if ('phone' in cleanPatch && !cleanPatch.phone) cleanPatch.phone = null;
    if ('age' in cleanPatch) {
      const n = Number(cleanPatch.age);
      cleanPatch.age = Number.isFinite(n) && n > 0 ? Math.round(n) : null;
    }
    if ('total_donations' in cleanPatch) {
      const n = Number(cleanPatch.total_donations);
      cleanPatch.total_donations = Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
    }

    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('donors')
        .update({ ...cleanPatch, updated_at: new Date().toISOString() })
        .eq('id', id);
      if (error) throw new Error(error.message);
      invalidatePublicCache();
      return { ok: true };
    }
    const res = await apiFetch(`/api/admin/donors/${id}`, { method: 'PATCH', body: JSON.stringify(cleanPatch) });
    invalidatePublicCache();
    return res;
  },
  async deleteAdminDonor(id: string) {
    if (isSupabaseConfigured && supabase) {
      const { data: row } = await supabase
        .from('donors')
        .select('profile_image')
        .eq('id', id)
        .maybeSingle();
      if (row?.profile_image) {
        await deleteSupabaseStorageFiles([row.profile_image]);
      }
      const { error } = await supabase.from('donors').delete().eq('id', id);
      if (error) throw new Error(error.message);
      invalidatePublicCache();
      return { ok: true };
    }
    const res = await apiFetch(`/api/admin/donors/${id}`, { method: 'DELETE' });
    invalidatePublicCache();
    return res;
  },

  async getAdminBloodRequests(): Promise<{ requests: BloodRequest[]; summary?: BloodRequestSummary }> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('blood_requests')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      const requests = (data || []) as BloodRequest[];
      const pending = requests.filter((r) => r.status === 'pending').length;
      const verified = requests.filter((r) => r.status === 'verified').length;
      const fulfilled = requests.filter((r) => r.status === 'fulfilled').length;
      const cancelled = requests.filter((r) => r.status === 'cancelled').length;
      const open_pending = pending + verified;
      return {
        requests,
        summary: {
          pending,
          verified,
          open_pending,
          fulfilled,
          cancelled,
          total_handled: open_pending + fulfilled,
        },
      };
    }
    return apiFetch('/api/admin/blood-requests');
  },
  async updateAdminBloodRequest(id: string, body: Partial<BloodRequest>) {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('blood_requests')
        .update(body)
        .eq('id', id)
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      if (data) {
        const reqNote = body.admin_notes ? ` Admin message: ${String(body.admin_notes).trim()}` : '';
        await notifySupabaseUser(
          (data as any).user_id,
          'Blood Request Updated',
          `Your request for ${(data as any).required_blood_group} is now ${(data as any).status}.${reqNote}`,
          '/dashboard'
        );
        await recordSupabaseAdminActivity(`Updated blood request (${(data as any).status})`, 'blood_request', id, (data as any).patient_name);
      }
      invalidatePublicCache();
      return { request: data as BloodRequest };
    }
    const res = await apiFetch(`/api/admin/blood-requests/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
    invalidatePublicCache();
    return res;
  },
  async setBloodRequestPublicRequisition(request: BloodRequest, showPublicly: boolean): Promise<{ request: BloodRequest }> {
    const id = request.id;
    if (isSupabaseConfigured && supabase) {
      let nextPublicUrl: string | null = request.public_requisition_photo_url || null;

      if (showPublicly) {
        const raw = String(request.requisition_photo_url || '').trim();
        if (!raw) {
          throw new Error('No requisition or prescription photo was uploaded for this request.');
        }
        if (!nextPublicUrl) {
          const storageObj = extractSupabaseStorageObject(raw);
          if (
            storageObj &&
            (storageObj.bucket === 'beneficiary-documents' || storageObj.bucket === 'donation-receipts')
          ) {
            const { data: blob, error: dlError } = await supabase.storage
              .from(storageObj.bucket)
              .download(storageObj.path);
            if (dlError || !blob) {
              throw new Error(
                dlError?.message || 'Could not read the private uploaded document to publish it.'
              );
            }
            const extMatch = storageObj.path.match(/\.([a-zA-Z0-9]{2,5})$/);
            const ext = extMatch ? extMatch[1].toLowerCase() : blob.type === 'application/pdf' ? 'pdf' : 'jpg';
            const contentType = blob.type || (ext === 'pdf' ? 'application/pdf' : `image/${ext === 'jpg' ? 'jpeg' : ext}`);
            const publicPath = `public-requisitions/${id}-${Date.now()}.${ext}`;
            const { error: upError } = await supabase.storage
              .from('public-media')
              .upload(publicPath, blob, {
                upsert: true,
                contentType,
                cacheControl: '3600',
              });
            if (upError) {
              throw new Error(
                upError.message ||
                  'Could not publish a public copy of this file. Please run migration 034_blood_request_public_requisition.sql if this is a PDF.'
              );
            }
            const { data: pubData } = supabase.storage.from('public-media').getPublicUrl(publicPath);
            nextPublicUrl = pubData.publicUrl;
          } else if (/^https?:\/\//i.test(raw)) {
            nextPublicUrl = raw;
          }
        }
      } else {
        if (request.public_requisition_photo_url && extractSupabaseStorageObject(request.public_requisition_photo_url)?.bucket === 'public-media') {
          await deleteSupabaseStorageFiles([request.public_requisition_photo_url]);
        }
        nextPublicUrl = null;
      }

      const { data, error } = await supabase
        .from('blood_requests')
        .update({
          show_requisition_publicly: showPublicly,
          public_requisition_photo_url: nextPublicUrl,
        })
        .eq('id', id)
        .select('*')
        .single();

      if (error) {
        if (showPublicly && nextPublicUrl && nextPublicUrl !== request.public_requisition_photo_url && extractSupabaseStorageObject(nextPublicUrl)?.bucket === 'public-media') {
          await deleteSupabaseStorageFiles([nextPublicUrl]);
        }
        if (/show_requisition_publicly|public_requisition_photo_url|column/i.test(error.message)) {
          throw new Error(
            'Database update needed: please run migration 035_public_blood_requests_and_requisitions.sql in your Supabase SQL Editor.'
          );
        }
        throw new Error(error.message);
      }

      await recordSupabaseAdminActivity(
        showPublicly ? 'Approved requisition paper for public SOS view' : 'Hid requisition paper from public SOS view',
        'blood_request',
        id,
        request.patient_name
      );
      invalidatePublicCache();
      return { request: data as BloodRequest };
    }

    const res = await apiFetch<{ request: BloodRequest }>(`/api/admin/blood-requests/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ show_requisition_publicly: showPublicly }),
    });
    invalidatePublicCache();
    return res;
  },
  async deleteAdminBloodRequest(id: string) {
    if (isSupabaseConfigured && supabase) {
      const { data: row } = await supabase
        .from('blood_requests')
        .select('requisition_photo_url, public_requisition_photo_url')
        .eq('id', id)
        .maybeSingle();
      const urlsToDelete = [row?.requisition_photo_url, (row as any)?.public_requisition_photo_url].filter(Boolean);
      if (urlsToDelete.length > 0) {
        await deleteSupabaseStorageFiles(urlsToDelete);
      }
      const { error } = await supabase.from('blood_requests').delete().eq('id', id);
      if (error) throw new Error(error.message);
      invalidatePublicCache();
      return { ok: true };
    }
    const res = await apiFetch(`/api/admin/blood-requests/${id}`, { method: 'DELETE' });
    invalidatePublicCache();
    return res;
  },

  async getAdminFacilities(): Promise<{ hospitals: MedicalFacility[]; blood_banks: MedicalFacility[] }> {
    if (isSupabaseConfigured && supabase) {
      const [hRes, bRes] = await Promise.all([
        supabase.from('hospitals').select('*').order('name', { ascending: true }),
        supabase.from('blood_banks').select('*').order('name', { ascending: true }),
      ]);
      if (hRes.error) throw new Error(hRes.error.message);
      if (bRes.error) throw new Error(bRes.error.message);

      const remoteHospitals = ((hRes.data || []) as any[]).map((x) => ({
        ...x,
        kind: 'hospital' as const,
      })) as MedicalFacility[];
      const remoteBloodBanks = ((bRes.data || []) as any[]).map((x) => ({
        ...x,
        kind: 'blood_bank' as const,
      })) as MedicalFacility[];

      const normalizeKey = (s?: string | null) =>
        String(s || '')
          .toLowerCase()
          .replace(/\b(province|pradesh)\b/g, '')
          .replace(/[^a-z0-9]+/g, ' ')
          .trim();

      // Merge remote Supabase records with verified Nepal dataset (remote wins on normalized name match)
      const hByName = new Map<string, MedicalFacility>();
      for (const item of remoteHospitals) {
        const key = normalizeKey(item.name);
        if (key) hByName.set(key, item);
      }
      const bByName = new Map<string, MedicalFacility>();
      for (const item of remoteBloodBanks) {
        const key = normalizeKey(item.name);
        if (key) bByName.set(key, item);
      }
      for (const seed of ALL_VERIFIED_NEPAL_FACILITIES) {
        const key = normalizeKey(seed.name);
        if (!key) continue;
        if (seed.kind === 'blood_bank') {
          if (!bByName.has(key)) bByName.set(key, seed);
        } else {
          if (!hByName.has(key)) hByName.set(key, seed);
        }
      }

      return {
        hospitals: Array.from(hByName.values()),
        blood_banks: Array.from(bByName.values()),
      };
    }
    return apiFetch('/api/admin/facilities');
  },
  async createAdminFacility(kind: 'hospital' | 'blood_bank', body: Record<string, any>) {
    if (isSupabaseConfigured && supabase) {
      const table = kind === 'blood_bank' ? 'blood_banks' : 'hospitals';
      const isUuid = (v: unknown) =>
        typeof v === 'string' &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
      const services = Array.isArray(body.services)
        ? body.services
        : String(body.services || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
      const row = {
        name: String(body.name || '').trim(),
        facility_type:
          String(body.facility_type || '').trim() ||
          (kind === 'blood_bank' ? 'Regional Blood Bank' : 'General Hospital'),
        province_id: isUuid(body.province_id) ? body.province_id : null,
        district_id: isUuid(body.district_id) ? body.district_id : null,
        municipality_id: isUuid(body.municipality_id) ? body.municipality_id : null,
        full_address: String(body.full_address || '').trim(),
        contact_number: String(body.contact_number || '').trim(),
        services,
        opening_hours: String(body.opening_hours || '24 Hours Daily').trim(),
        google_maps_url: body.google_maps_url ? String(body.google_maps_url).trim() : null,
        latitude: body.latitude != null && body.latitude !== '' ? Number(body.latitude) : null,
        longitude: body.longitude != null && body.longitude !== '' ? Number(body.longitude) : null,
        website: body.website ? String(body.website).trim() : null,
        is_published: body.is_published ?? true,
      };
      const { data, error } = await supabase.from(table).insert(row).select('*').single();
      if (error) throw new Error(error.message);
      invalidatePublicCache();
      return { facility: { ...data, kind } as MedicalFacility };
    }
    const res = await apiFetch(`/api/admin/facilities/${kind}`, { method: 'POST', body: JSON.stringify(body) });
    invalidatePublicCache('/api/facilities');
    return res;
  },
  async updateAdminFacility(kind: 'hospital' | 'blood_bank', id: string, body: Record<string, any>) {
    if (isSupabaseConfigured && supabase) {
      const table = kind === 'blood_bank' ? 'blood_banks' : 'hospitals';
      const isUuid = (v: unknown) =>
        typeof v === 'string' &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
      const services = Array.isArray(body.services)
        ? body.services
        : String(body.services || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
      const row = {
        name: String(body.name || '').trim(),
        facility_type:
          String(body.facility_type || '').trim() ||
          (kind === 'blood_bank' ? 'Regional Blood Bank' : 'General Hospital'),
        province_id: isUuid(body.province_id) ? body.province_id : null,
        district_id: isUuid(body.district_id) ? body.district_id : null,
        municipality_id: isUuid(body.municipality_id) ? body.municipality_id : null,
        full_address: String(body.full_address || '').trim(),
        contact_number: String(body.contact_number || '').trim(),
        services,
        opening_hours: String(body.opening_hours || '24 Hours Daily').trim(),
        google_maps_url: body.google_maps_url ? String(body.google_maps_url).trim() : null,
        latitude: body.latitude != null && body.latitude !== '' ? Number(body.latitude) : null,
        longitude: body.longitude != null && body.longitude !== '' ? Number(body.longitude) : null,
        website: body.website ? String(body.website).trim() : null,
        is_published: body.is_published ?? true,
      };
      // If editing a built-in verified dataset item (non-UUID id), persist it as a Supabase row
      if (!isUuid(id)) {
        const { data, error } = await supabase.from(table).insert(row).select('*').single();
        if (error) throw new Error(error.message);
        invalidatePublicCache();
        return { facility: { ...data, kind } as MedicalFacility };
      }
      const { data, error } = await supabase.from(table).update(row).eq('id', id).select('*').single();
      if (error) throw new Error(error.message);
      invalidatePublicCache();
      return { facility: { ...data, kind } as MedicalFacility };
    }
    const res = await apiFetch(`/api/admin/facilities/${kind}/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
    invalidatePublicCache('/api/facilities');
    return res;
  },
  async deleteAdminFacility(kind: 'hospital' | 'blood_bank', id: string) {
    if (isSupabaseConfigured && supabase) {
      const isUuid = (v: unknown) =>
        typeof v === 'string' &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
      if (!isUuid(id)) {
        throw new Error(
          'This record comes from the built-in verified Nepal directory. Run migration 020 in Supabase SQL Editor first to manage or delete it from the database.'
        );
      }
      const table = kind === 'blood_bank' ? 'blood_banks' : 'hospitals';
      const { error } = await supabase.from(table).delete().eq('id', id);
      if (error) throw new Error(error.message);
      invalidatePublicCache();
      return { ok: true };
    }
    const res = await apiFetch(`/api/admin/facilities/${kind}/${id}`, { method: 'DELETE' });
    invalidatePublicCache('/api/facilities');
    return res;
  },

  async getAdminAmbulances(): Promise<{ ambulances: AmbulanceService[] }> {
    if (isSupabaseConfigured && supabase) {
      const [{ data, error }, locs] = await Promise.all([
        supabase.from('ambulance_services').select('*').order('created_at', { ascending: false }),
        this.getLocations().catch(() => ({ provinces: [], districts: [], municipalities: [], wards: [] })),
      ]);
      if (error) throw new Error(error.message);
      const pMap = new Map(locs.provinces.map((p) => [p.id, p.name]));
      const dMap = new Map(locs.districts.map((d) => [d.id, d.name]));
      const mMap = new Map(locs.municipalities.map((m) => [m.id, m.name]));
      const enriched = await enrichSupabaseSubmitters(
        (data || []).map((a: any) => ({
          ...a,
          province_name: a.province_name || (a.province_id ? pMap.get(a.province_id) || '' : ''),
          district_name: a.district_name || (a.district_id ? dMap.get(a.district_id) || '' : ''),
          municipality_name: a.municipality_name || (a.municipality_id ? mMap.get(a.municipality_id) || '' : ''),
        })) as AmbulanceService[],
        'submitted_by'
      );
      return { ambulances: enriched };
    }
    return apiFetch('/api/admin/ambulances');
  },
  async createAdminAmbulance(body: Record<string, any>) {
    if (isSupabaseConfigured && supabase) {
      const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const toUuid = (v: unknown) => (typeof v === 'string' && uuidRe.test(v) ? v : null);
      const row: Record<string, any> = {
        service_name: String(body.service_name || '').trim(),
        provider_name: String(body.provider_name || '').trim(),
        authorized_person: body.authorized_person ? String(body.authorized_person).trim() : null,
        vehicle_number: body.vehicle_number ? String(body.vehicle_number).trim() : null,
        contact_number: String(body.contact_number || '').trim(),
        province_id: toUuid(body.province_id),
        district_id: toUuid(body.district_id),
        municipality_id: toUuid(body.municipality_id),
        address: String(body.address || '').trim(),
        service_details: body.service_details ? String(body.service_details).trim() : null,
        availability_status: ['available', 'on_call', 'unavailable'].includes(body.availability_status) ? body.availability_status : 'available',
        latitude: body.latitude != null && body.latitude !== '' ? Number(body.latitude) : null,
        longitude: body.longitude != null && body.longitude !== '' ? Number(body.longitude) : null,
        verification_status: body.verification_status || 'approved',
        admin_notes: body.admin_notes ? String(body.admin_notes).trim() : null,
        is_published: body.is_published ?? true,
      };
      let { data, error } = await supabase.from('ambulance_services').insert(row).select('*').single();
      if (error && /column .* does not exist/i.test(error.message)) {
        const legacy = { ...row };
        delete legacy.authorized_person;
        delete legacy.vehicle_number;
        delete legacy.verification_status;
        delete legacy.admin_notes;
        const retry = await supabase.from('ambulance_services').insert(legacy).select('*').single();
        data = retry.data;
        error = retry.error;
      }
      if (error) throw new Error(error.message);
      await recordSupabaseAdminActivity('Added ambulance service', 'ambulance', (data as any)?.id, row.service_name);
      invalidatePublicCache();
      return { ambulance: data as AmbulanceService };
    }
    const res = await apiFetch('/api/admin/ambulances', { method: 'POST', body: JSON.stringify(body) });
    invalidatePublicCache('/api/ambulances');
    return res;
  },
  async updateAdminAmbulance(id: string, body: Record<string, any>) {
    if (isSupabaseConfigured && supabase) {
      const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const toUuid = (v: unknown) => (typeof v === 'string' && uuidRe.test(v) ? v : null);
      const patch: Record<string, any> = {
        updated_at: new Date().toISOString(),
      };
      if (body.service_name !== undefined) patch.service_name = String(body.service_name || '').trim();
      if (body.provider_name !== undefined) patch.provider_name = String(body.provider_name || '').trim();
      if (body.authorized_person !== undefined) patch.authorized_person = body.authorized_person ? String(body.authorized_person).trim() : null;
      if (body.vehicle_number !== undefined) patch.vehicle_number = body.vehicle_number ? String(body.vehicle_number).trim() : null;
      if (body.contact_number !== undefined) patch.contact_number = String(body.contact_number || '').trim();
      if (body.province_id !== undefined) patch.province_id = toUuid(body.province_id);
      if (body.district_id !== undefined) patch.district_id = toUuid(body.district_id);
      if (body.municipality_id !== undefined) patch.municipality_id = toUuid(body.municipality_id);
      if (body.address !== undefined) patch.address = String(body.address || '').trim();
      if (body.service_details !== undefined) patch.service_details = body.service_details ? String(body.service_details).trim() : null;
      if (body.availability_status !== undefined) patch.availability_status = ['available', 'on_call', 'unavailable'].includes(body.availability_status) ? body.availability_status : 'available';
      if (body.latitude !== undefined) patch.latitude = body.latitude != null && body.latitude !== '' ? Number(body.latitude) : null;
      if (body.longitude !== undefined) patch.longitude = body.longitude != null && body.longitude !== '' ? Number(body.longitude) : null;
      if (body.verification_status !== undefined) patch.verification_status = body.verification_status;
      if (body.admin_notes !== undefined) patch.admin_notes = body.admin_notes ? String(body.admin_notes).trim() : null;
      if (body.is_published !== undefined) patch.is_published = Boolean(body.is_published);

      let { data, error } = await supabase.from('ambulance_services').update(patch).eq('id', id).select('*').single();
      if (error && /column .* does not exist/i.test(error.message)) {
        const legacy = { ...patch };
        delete legacy.authorized_person;
        delete legacy.vehicle_number;
        delete legacy.verification_status;
        delete legacy.admin_notes;
        const retry = await supabase.from('ambulance_services').update(legacy).eq('id', id).select('*').single();
        data = retry.data;
        error = retry.error;
      }
      if (error) throw new Error(error.message);
      if (data) {
        const amb = data as any;
        const noteText = body.admin_notes ? ` Admin message: ${String(body.admin_notes).trim()}` : '';
        if (amb.submitted_by && (body.verification_status !== undefined || body.admin_notes !== undefined)) {
          const statusLabel = amb.verification_status === 'approved' ? 'Approved' : amb.verification_status === 'rejected' ? 'Rejected' : 'Updated';
          await notifySupabaseUser(
            amb.submitted_by,
            `Ambulance Submission ${statusLabel}`,
            `Your ambulance "${amb.service_name}" status is now ${amb.verification_status || 'pending'}.${noteText}`,
            '/dashboard'
          );
        }
        await recordSupabaseAdminActivity(`Updated ambulance (${amb.verification_status || 'approved'})`, 'ambulance', id, amb.service_name);
      }
      invalidatePublicCache();
      return { ambulance: data as AmbulanceService };
    }
    const res = await apiFetch(`/api/admin/ambulances/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
    invalidatePublicCache('/api/ambulances');
    return res;
  },
  async deleteAdminAmbulance(id: string) {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('ambulance_services').delete().eq('id', id);
      if (error) throw new Error(error.message);
      await recordSupabaseAdminActivity('Deleted ambulance service', 'ambulance', id);
      invalidatePublicCache();
      return { ok: true };
    }
    const res = await apiFetch(`/api/admin/ambulances/${id}`, { method: 'DELETE' });
    invalidatePublicCache('/api/ambulances');
    return res;
  },

  async getAdminCampaigns(): Promise<{ campaigns: Campaign[] }> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.from('campaigns').select('*').order('event_date', { ascending: false });
      if (error) throw new Error(error.message);
      return {
        campaigns: (data || []).map((c: any) => ({
          ...c,
          collaborating_partners: Array.isArray(c.collaborating_partners) ? c.collaborating_partners : [],
        })) as Campaign[],
      };
    }
    return apiFetch('/api/admin/campaigns');
  },
  async createAdminCampaign(body: Record<string, any>) {
    const cleanPartners = Array.isArray(body.collaborating_partners)
      ? body.collaborating_partners
          .map((p: any) => ({
            name: String(p?.name || '').trim(),
            ...(p?.logo_url ? { logo_url: String(p.logo_url).trim() } : {}),
          }))
          .filter((p: any) => p.name.length > 0)
      : [];
    const packets = Math.max(0, Math.floor(Number(body.blood_units_collected || 0)));
    if (isSupabaseConfigured && supabase) {
      const baseRow: Record<string, any> = {
        title: String(body.title || '').trim(),
        description: String(body.description || '').trim(),
        cover_image: body.cover_image ? String(body.cover_image).trim() : null,
        event_date: String(body.event_date || new Date().toISOString().slice(0, 10)),
        event_time: String(body.event_time || '09:00 AM - 03:00 PM').trim(),
        venue: String(body.venue || '').trim(),
        organizer: String(body.organizer || 'Laxmi Blood Connects (LBC)').trim(),
        supporting_partners:
          cleanPartners.length > 0
            ? cleanPartners.map((p: any) => p.name).join(', ')
            : body.supporting_partners
              ? String(body.supporting_partners).trim()
              : null,
        campaign_results: body.campaign_results ? String(body.campaign_results).trim() : null,
        total_participants: Math.max(0, Math.floor(Number(body.total_participants || 0))),
        blood_units_collected: Number.isFinite(packets) ? packets : 0,
        units_verified: packets > 0,
        status: ['upcoming', 'ongoing', 'completed'].includes(body.status) ? body.status : 'upcoming',
        is_published: body.is_published ?? true,
      };
      const rowWithPartners = { ...baseRow, collaborating_partners: cleanPartners };
      let res = await supabase.from('campaigns').insert(rowWithPartners).select('*').single();
      if (res.error && /collaborating_partners/i.test(res.error.message)) {
        if (cleanPartners.length > 0) {
          throw new Error('Please run supabase/migrations/025_sos_privacy_and_campaign_partners.sql in Supabase SQL Editor to save collaborating partner logos.');
        }
        res = await supabase.from('campaigns').insert(baseRow).select('*').single();
      }
      if (res.error) throw new Error(res.error.message);
      invalidatePublicCache();
      return { campaign: res.data as Campaign };
    }
    const res = await apiFetch('/api/admin/campaigns', {
      method: 'POST',
      body: JSON.stringify({ ...body, collaborating_partners: cleanPartners, blood_units_collected: packets }),
    });
    invalidatePublicCache();
    return res;
  },
  async updateAdminCampaign(id: string, body: Record<string, any>) {
    const cleanPartners = Array.isArray(body.collaborating_partners)
      ? body.collaborating_partners
          .map((p: any) => ({
            name: String(p?.name || '').trim(),
            ...(p?.logo_url ? { logo_url: String(p.logo_url).trim() } : {}),
          }))
          .filter((p: any) => p.name.length > 0)
      : [];
    const packets = Math.max(0, Math.floor(Number(body.blood_units_collected || 0)));
    if (isSupabaseConfigured && supabase) {
      const basePatch: Record<string, any> = {
        title: String(body.title || '').trim(),
        description: String(body.description || '').trim(),
        cover_image: body.cover_image ? String(body.cover_image).trim() : null,
        event_date: String(body.event_date || new Date().toISOString().slice(0, 10)),
        event_time: String(body.event_time || '09:00 AM - 03:00 PM').trim(),
        venue: String(body.venue || '').trim(),
        organizer: String(body.organizer || 'Laxmi Blood Connects (LBC)').trim(),
        supporting_partners:
          cleanPartners.length > 0
            ? cleanPartners.map((p: any) => p.name).join(', ')
            : body.supporting_partners
              ? String(body.supporting_partners).trim()
              : null,
        campaign_results: body.campaign_results ? String(body.campaign_results).trim() : null,
        total_participants: Math.max(0, Math.floor(Number(body.total_participants || 0))),
        blood_units_collected: Number.isFinite(packets) ? packets : 0,
        units_verified: packets > 0,
        status: ['upcoming', 'ongoing', 'completed'].includes(body.status) ? body.status : 'upcoming',
        is_published: body.is_published ?? true,
        updated_at: new Date().toISOString(),
      };
      const patchWithPartners = { ...basePatch, collaborating_partners: cleanPartners };
      let res = await supabase.from('campaigns').update(patchWithPartners).eq('id', id).select('*').single();
      if (res.error && /collaborating_partners/i.test(res.error.message)) {
        if (cleanPartners.length > 0) {
          throw new Error('Please run supabase/migrations/025_sos_privacy_and_campaign_partners.sql in Supabase SQL Editor to save collaborating partner logos.');
        }
        res = await supabase.from('campaigns').update(basePatch).eq('id', id).select('*').single();
      }
      if (res.error) throw new Error(res.error.message);
      invalidatePublicCache();
      return { campaign: res.data as Campaign };
    }
    const res = await apiFetch(`/api/admin/campaigns/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ ...body, collaborating_partners: cleanPartners, blood_units_collected: packets }),
    });
    invalidatePublicCache();
    return res;
  },
  async deleteAdminCampaign(id: string) {
    if (isSupabaseConfigured && supabase) {
      const { data: row } = await supabase
        .from('campaigns')
        .select('cover_image, collaborating_partners')
        .eq('id', id)
        .maybeSingle();
      const urls: Array<string | null | undefined> = [row?.cover_image];
      if (Array.isArray(row?.collaborating_partners)) {
        for (const p of row.collaborating_partners) {
          urls.push((p as any)?.logo_url);
        }
      }
      await deleteSupabaseStorageFiles(urls);
      const { error } = await supabase.from('campaigns').delete().eq('id', id);
      if (error) throw new Error(error.message);
      invalidatePublicCache();
      return { ok: true };
    }
    const res = await apiFetch(`/api/admin/campaigns/${id}`, { method: 'DELETE' });
    invalidatePublicCache();
    return res;
  },

  async getAdminBlogs(): Promise<{ blogs: BlogPost[]; categories: BlogCategory[] }> {
    if (isSupabaseConfigured && supabase) {
      const [blogsRes, catsRes] = await Promise.all([
        supabase.from('blogs').select('*, blog_categories(name)').order('created_at', { ascending: false }),
        supabase.from('blog_categories').select('*').order('name', { ascending: true }),
      ]);
      if (blogsRes.error) throw new Error(blogsRes.error.message);
      if (catsRes.error) throw new Error(catsRes.error.message);
      return {
        blogs: (blogsRes.data || []).map((b: any) => ({
          ...b,
          category_name: (b.custom_category && String(b.custom_category).trim()) || b.blog_categories?.name || 'General',
        })) as BlogPost[],
        categories: (catsRes.data || []) as BlogCategory[],
      };
    }
    return apiFetch('/api/admin/blogs');
  },
  async updateAdminBlog(id: string, body: Partial<BlogPost>) {
    if (isSupabaseConfigured && supabase) {
      const { category_name: _cn, blog_categories: _bc, id: _id, created_at: _ca, ...cleanBody } = body as any;
      const patch: Record<string, any> = {
        ...cleanBody,
        ...('custom_category' in cleanBody
          ? { custom_category: cleanBody.custom_category ? String(cleanBody.custom_category).trim().slice(0, 80) : null }
          : {}),
        updated_at: new Date().toISOString(),
      };
      if (body.status === 'approved' && !body.published_at) {
        patch.published_at = new Date().toISOString();
      }
      let res = await supabase.from('blogs').update(patch).eq('id', id).select('*').single();
      if (res.error && /custom_category/i.test(res.error.message)) {
        const { custom_category: _cc, ...fallback } = patch;
        res = await supabase.from('blogs').update(fallback).eq('id', id).select('*').single();
      }
      if (res.error) throw new Error(res.error.message);
      if (res.data) {
        const bl = res.data as any;
        const noteText = bl.admin_notes ? ` Admin message: ${String(bl.admin_notes).trim()}` : '';
        if (body.status || body.admin_notes !== undefined) {
          await notifySupabaseUser(
            bl.author_id,
            'Blog Review Update',
            `Your article "${bl.title}" was marked ${bl.status}.${noteText}`,
            '/dashboard'
          );
        }
        await recordSupabaseAdminActivity(`Updated blog (${bl.status})`, 'blog', id, bl.title);
      }
      invalidatePublicCache();
      return { blog: res.data as BlogPost };
    }
    const res = await apiFetch(`/api/admin/blogs/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
    invalidatePublicCache();
    return res;
  },
  async deleteAdminBlog(id: string) {
    if (isSupabaseConfigured && supabase) {
      const { data: row } = await supabase
        .from('blogs')
        .select('cover_image')
        .eq('id', id)
        .maybeSingle();
      if (row?.cover_image) {
        await deleteSupabaseStorageFiles([row.cover_image]);
      }
      const { error } = await supabase.from('blogs').delete().eq('id', id);
      if (error) throw new Error(error.message);
      invalidatePublicCache();
      return { ok: true };
    }
    const res = await apiFetch(`/api/admin/blogs/${id}`, { method: 'DELETE' });
    invalidatePublicCache();
    return res;
  },

  async getAdminFundraising(): Promise<{
    payment_settings: OrganizationPaymentSettings;
    donations: OrganizationDonation[];
    beneficiaries: BeneficiaryApplication[];
    beneficiary_donations: BeneficiaryDonation[];
  }> {
    if (isSupabaseConfigured && supabase) {
      const [payRes, qrSettingRes, donRes, benRes, benDonRes] = await Promise.all([
        supabase.from('organization_payment_settings').select('*').order('updated_at', { ascending: false }).limit(1).maybeSingle(),
        supabase.from('site_settings').select('value').eq('key', 'organization_qr_items').maybeSingle(),
        supabase.from('donations').select('*').order('created_at', { ascending: false }),
        supabase.from('beneficiary_applications').select('*').order('created_at', { ascending: false }),
        supabase.from('beneficiary_donations').select('*, beneficiary_applications(case_title)').order('created_at', { ascending: false }),
      ]);
      if (payRes.error) throw new Error(payRes.error.message);
      if (donRes.error) throw new Error(donRes.error.message);
      if (benRes.error) throw new Error(benRes.error.message);
      if (benDonRes.error) throw new Error(benDonRes.error.message);

      const defaultPay: OrganizationPaymentSettings = {
        id: '',
        organization_name: 'Laxmi Blood Connects (LBC Nepal)',
        qr_code_url: '',
        bank_name: '',
        account_name: 'Laxmi Blood Connects',
        account_number: '',
        branch: '',
        payment_instructions: 'Scan the official QR code or transfer directly to the bank account below, then submit your transaction reference and receipt screenshot for admin verification.',
        donation_purpose: 'Supports voluntary blood donation camps, emergency coordination, and verified patient assistance across Nepal.',
        donation_info: 'All donations are manually verified by LBC Nepal administrators before appearing publicly.',
        updated_at: new Date().toISOString(),
      };
      const mergedPay: OrganizationPaymentSettings = payRes.data
        ? ({ ...defaultPay, ...(payRes.data as any) })
        : defaultPay;
      mergedPay.qr_items = normalizeOrganizationQrItems(qrSettingRes.data?.value, mergedPay);
      const beneficiaries = await enrichSupabaseSubmitters(
        (benRes.data || []) as BeneficiaryApplication[],
        'user_id'
      );
      return {
        payment_settings: mergedPay,
        donations: (donRes.data || []) as OrganizationDonation[],
        beneficiaries,
        beneficiary_donations: (benDonRes.data || []).map((p: any) => ({
          ...p,
          beneficiary_title: p.beneficiary_applications?.case_title || 'Patient Case',
        })) as BeneficiaryDonation[],
      };
    }
    return apiFetch('/api/admin/fundraising');
  },
  async updatePaymentSettings(body: Partial<OrganizationPaymentSettings>) {
    if (isSupabaseConfigured && supabase) {
      const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const cleanedItems: OrganizationQrItem[] = Array.isArray(body.qr_items)
        ? body.qr_items
            .map((item, idx) => ({
              id: String(item.id || `qr-${Date.now()}-${idx}`).trim(),
              label: String(item.label || '').trim(),
              qr_code_url: item.qr_code_url ? String(item.qr_code_url).trim() : '',
              bank_name: String(item.bank_name || '').trim(),
              account_name: String(item.account_name || '').trim(),
              account_number: String(item.account_number || '').trim(),
              payment_instructions: String(item.payment_instructions || '').trim(),
            }))
        : [
            {
              id: 'qr-1',
              label: String(body.bank_name || 'Official QR 1').trim(),
              qr_code_url: body.qr_code_url ? String(body.qr_code_url).trim() : '',
              bank_name: String(body.bank_name || '').trim(),
              account_name: String(body.account_name || '').trim(),
              account_number: String(body.account_number || '').trim(),
              payment_instructions: String(body.payment_instructions || '').trim(),
            },
          ];
      const primary = cleanedItems[0] || {
        qr_code_url: '',
        bank_name: '',
        account_name: '',
        account_number: '',
        payment_instructions: '',
      };
      const payload = {
        organization_name: String(body.organization_name || 'Laxmi Blood Connects (LBC Nepal)').trim(),
        qr_code_url: primary.qr_code_url ? String(primary.qr_code_url).trim() : null,
        bank_name: String(primary.bank_name || '').trim(),
        account_name: String(primary.account_name || '').trim(),
        account_number: String(primary.account_number || '').trim(),
        branch: null,
        payment_instructions: String(primary.payment_instructions || body.payment_instructions || '').trim(),
        donation_purpose: String(body.donation_purpose || '').trim(),
        donation_info: String(body.donation_info || 'All donations are manually verified by LBC Nepal administrators.').trim(),
        is_active: true,
        updated_at: new Date().toISOString(),
      };
      const { error: qrErr } = await supabase
        .from('site_settings')
        .upsert(
          { key: 'organization_qr_items', value: cleanedItems as any, updated_at: new Date().toISOString() },
          { onConflict: 'key' }
        );
      if (qrErr) throw new Error(qrErr.message);

      const existingId = body.id && uuidRe.test(body.id) ? body.id : null;
      if (existingId) {
        const { data, error } = await supabase
          .from('organization_payment_settings')
          .update(payload)
          .eq('id', existingId)
          .select('*')
          .single();
        if (error) throw new Error(error.message);
        invalidatePublicCache();
        return { payment_settings: { ...(data as OrganizationPaymentSettings), qr_items: cleanedItems } };
      }
      const { data: firstRow } = await supabase
        .from('organization_payment_settings')
        .select('id')
        .limit(1)
        .maybeSingle();
      if (firstRow?.id) {
        const { data, error } = await supabase
          .from('organization_payment_settings')
          .update(payload)
          .eq('id', firstRow.id)
          .select('*')
          .single();
        if (error) throw new Error(error.message);
        invalidatePublicCache();
        return { payment_settings: { ...(data as OrganizationPaymentSettings), qr_items: cleanedItems } };
      }
      const { data, error } = await supabase
        .from('organization_payment_settings')
        .insert(payload)
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      invalidatePublicCache();
      return { payment_settings: { ...(data as OrganizationPaymentSettings), qr_items: cleanedItems } };
    }
    const res = (await apiFetch('/api/admin/payment-settings', { method: 'PUT', body: JSON.stringify(body) })) as {
      payment_settings: OrganizationPaymentSettings;
    };
    invalidatePublicCache();
    return res;
  },
  async reviewDonation(id: string, status: 'verified' | 'rejected' | 'pending_verification', admin_notes?: string) {
    if (isSupabaseConfigured && supabase) {
      const { data: userData } = await supabase.auth.getUser();
      const patch: Record<string, any> = {
        status,
        admin_notes: admin_notes || null,
        updated_at: new Date().toISOString(),
      };
      if (status === 'verified') {
        patch.verified_by = userData.user?.id || null;
        patch.verified_at = new Date().toISOString();
      }
      const { data, error } = await supabase.from('donations').update(patch).eq('id', id).select('*').single();
      if (error) throw new Error(error.message);
      if (data) {
        const don = data as any;
        const donNote = admin_notes ? ` Admin message: ${String(admin_notes).trim()}` : '';
        await notifySupabaseUser(
          don.user_id,
          'Donation Receipt Verification',
          `Your NPR ${don.amount} donation receipt was marked ${status.replace('_', ' ')}.${donNote}`,
          '/dashboard'
        );
        await recordSupabaseAdminActivity(`Donation ${status}`, 'donation', id, `NPR ${don.amount}`);
      }
      invalidatePublicCache();
      return { donation: data as OrganizationDonation };
    }
    const res = await apiFetch(`/api/admin/donations/${id}`, { method: 'PATCH', body: JSON.stringify({ status, admin_notes }) });
    invalidatePublicCache();
    return res;
  },
  async updateBeneficiary(id: string, body: Partial<BeneficiaryApplication>) {
    if (isSupabaseConfigured && supabase) {
      let patch: Record<string, any> = { ...body, updated_at: new Date().toISOString() };
      delete patch.submitted_by_name;
      delete patch.submitted_by_email;
      delete patch.submitted_by_phone;
      let { data, error } = await supabase
        .from('beneficiary_applications')
        .update(patch)
        .eq('id', id)
        .select('*')
        .single();
      if (error && /additional_photos|video_url/i.test(error.message)) {
        const { additional_photos: _ap, video_url: _vu, ...fallbackPatch } = patch;
        const retry = await supabase
          .from('beneficiary_applications')
          .update(fallbackPatch)
          .eq('id', id)
          .select('*')
          .single();
        data = retry.data;
        error = retry.error;
      }
      if (error) throw new Error(error.message);
      if (data) {
        const ben = data as any;
        const benNote = ben.admin_notes ? ` Admin message: ${String(ben.admin_notes).trim()}` : '';
        await notifySupabaseUser(
          ben.user_id,
          'Beneficiary Case Update',
          `Your assistance case "${ben.case_title}" status: ${ben.status}.${benNote}`,
          '/dashboard'
        );
        await recordSupabaseAdminActivity(`Updated beneficiary (${ben.status})`, 'beneficiary', id, ben.case_title);
      }
      invalidatePublicCache();
      return { beneficiary: data as BeneficiaryApplication };
    }
    const res = await apiFetch(`/api/admin/beneficiaries/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
    invalidatePublicCache();
    return res;
  },
  async reviewBeneficiaryDonation(id: string, status: 'verified' | 'rejected' | 'pending_verification') {
    if (isSupabaseConfigured && supabase) {
      const { data: existing, error: fetchErr } = await supabase
        .from('beneficiary_donations')
        .select('*')
        .eq('id', id)
        .single();
      if (fetchErr) throw new Error(fetchErr.message);
      const { data: userData } = await supabase.auth.getUser();
      const { data, error } = await supabase
        .from('beneficiary_donations')
        .update({
          status,
          verified_by: status === 'verified' ? userData.user?.id || null : null,
          verified_at: status === 'verified' ? new Date().toISOString() : null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      if (status === 'verified' && existing.status !== 'verified' && existing.beneficiary_id) {
        const { data: benRow } = await supabase
          .from('beneficiary_applications')
          .select('collected_amount')
          .eq('id', existing.beneficiary_id)
          .single();
        if (benRow) {
          const nextAmount = Number(benRow.collected_amount || 0) + Number(existing.amount || 0);
          await supabase
            .from('beneficiary_applications')
            .update({ collected_amount: nextAmount, updated_at: new Date().toISOString() })
            .eq('id', existing.beneficiary_id);
        }
      }
      await notifySupabaseUser(
        existing.user_id,
        'Support Receipt Updated',
        `Your NPR ${existing.amount} beneficiary support receipt was marked ${status.replace('_', ' ')}.`,
        '/dashboard'
      );
      await recordSupabaseAdminActivity(`Beneficiary donation ${status}`, 'beneficiary_donation', id, `NPR ${existing.amount}`);
      invalidatePublicCache();
      return { donation: data as BeneficiaryDonation };
    }
    const res = await apiFetch(`/api/admin/beneficiary-donations/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    invalidatePublicCache();
    return res;
  },
  async deleteAdminDonation(id: string) {
    if (isSupabaseConfigured && supabase) {
      const { data: row } = await supabase
        .from('donations')
        .select('receipt_url')
        .eq('id', id)
        .maybeSingle();
      if (row?.receipt_url) {
        await deleteSupabaseStorageFiles([row.receipt_url]);
      }
      const { error } = await supabase.from('donations').delete().eq('id', id);
      if (error) throw new Error(error.message);
      invalidatePublicCache();
      return { ok: true };
    }
    const res = await apiFetch(`/api/admin/donations/${id}`, { method: 'DELETE' });
    invalidatePublicCache();
    return res;
  },
  async deleteAdminBeneficiary(id: string) {
    if (isSupabaseConfigured && supabase) {
      const [{ data: row }, { data: pledgeRows }] = await Promise.all([
        supabase
          .from('beneficiary_applications')
          .select('applicant_photo_url, medical_document_url, private_qr_url, additional_photos')
          .eq('id', id)
          .maybeSingle(),
        supabase
          .from('beneficiary_donations')
          .select('receipt_url')
          .eq('beneficiary_id', id),
      ]);
      const urls: Array<string | null | undefined> = [
        row?.applicant_photo_url,
        row?.medical_document_url,
        row?.private_qr_url,
      ];
      if (Array.isArray(row?.additional_photos)) {
        for (const item of row.additional_photos) {
          urls.push((item as any)?.url);
        }
      }
      for (const p of pledgeRows || []) {
        urls.push((p as any)?.receipt_url);
      }
      await deleteSupabaseStorageFiles(urls);
      const { error } = await supabase.from('beneficiary_applications').delete().eq('id', id);
      if (error) throw new Error(error.message);
      invalidatePublicCache();
      return { ok: true };
    }
    const res = await apiFetch(`/api/admin/beneficiaries/${id}`, { method: 'DELETE' });
    invalidatePublicCache();
    return res;
  },
  async deleteAdminBeneficiaryDonation(id: string) {
    if (isSupabaseConfigured && supabase) {
      const { data: row } = await supabase
        .from('beneficiary_donations')
        .select('receipt_url')
        .eq('id', id)
        .maybeSingle();
      if (row?.receipt_url) {
        await deleteSupabaseStorageFiles([row.receipt_url]);
      }
      const { error } = await supabase.from('beneficiary_donations').delete().eq('id', id);
      if (error) throw new Error(error.message);
      invalidatePublicCache();
      return { ok: true };
    }
    const res = await apiFetch(`/api/admin/beneficiary-donations/${id}`, { method: 'DELETE' });
    invalidatePublicCache();
    return res;
  },

  async getAdminPartners(): Promise<{ partners: PartnerOrganization[] }> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('partner_organizations')
        .select('*')
        .order('display_order', { ascending: true })
        .order('created_at', { ascending: true });
      if (error) throw new Error(error.message);
      return { partners: (data || []) as PartnerOrganization[] };
    }
    return apiFetch('/api/admin/partners');
  },
  async createAdminPartner(body: Partial<PartnerOrganization>) {
    if (isSupabaseConfigured && supabase) {
      const payload = {
        name: String(body.name || '').trim(),
        logo_url: body.logo_url ? String(body.logo_url).trim() : null,
        description: String(body.description || '').trim(),
        website: body.website ? String(body.website).trim() : null,
        contact_info: body.contact_info ? String(body.contact_info).trim() : null,
        partnership_category: String(body.partnership_category || 'Partner Organization').trim(),
        display_order: Number(body.display_order || 0),
        is_published: body.is_published ?? true,
      };
      const { data, error } = await supabase
        .from('partner_organizations')
        .insert(payload)
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      invalidatePublicCache('homepage');
      return { partner: data as PartnerOrganization };
    }
    const res = await apiFetch('/api/admin/partners', { method: 'POST', body: JSON.stringify(body) });
    invalidatePublicCache('homepage');
    return res;
  },
  async updateAdminPartner(id: string, body: Partial<PartnerOrganization>) {
    if (isSupabaseConfigured && supabase) {
      const patch: Record<string, any> = {};
      if (body.name !== undefined) patch.name = String(body.name).trim();
      if (body.logo_url !== undefined) patch.logo_url = body.logo_url ? String(body.logo_url).trim() : null;
      if (body.description !== undefined) patch.description = String(body.description).trim();
      if (body.website !== undefined) patch.website = body.website ? String(body.website).trim() : null;
      if (body.contact_info !== undefined) patch.contact_info = body.contact_info ? String(body.contact_info).trim() : null;
      if (body.partnership_category !== undefined) patch.partnership_category = String(body.partnership_category).trim();
      if (body.display_order !== undefined) patch.display_order = Number(body.display_order);
      if (body.is_published !== undefined) patch.is_published = Boolean(body.is_published);
      patch.updated_at = new Date().toISOString();

      const { data, error } = await supabase
        .from('partner_organizations')
        .update(patch)
        .eq('id', id)
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      invalidatePublicCache('homepage');
      return { partner: data as PartnerOrganization };
    }
    const res = await apiFetch(`/api/admin/partners/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
    invalidatePublicCache('homepage');
    return res;
  },
  async deleteAdminPartner(id: string) {
    if (isSupabaseConfigured && supabase) {
      const { data: row } = await supabase
        .from('partner_organizations')
        .select('logo_url')
        .eq('id', id)
        .maybeSingle();
      if (row?.logo_url) {
        await deleteSupabaseStorageFiles([row.logo_url]);
      }
      const { error } = await supabase.from('partner_organizations').delete().eq('id', id);
      if (error) throw new Error(error.message);
      invalidatePublicCache('homepage');
      return { ok: true };
    }
    const res = await apiFetch(`/api/admin/partners/${id}`, { method: 'DELETE' });
    invalidatePublicCache('homepage');
    return res;
  },

  async getAdminTeam(): Promise<{ team: TeamMember[] }> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('team_members')
        .select('*')
        .order('display_order', { ascending: true })
        .order('created_at', { ascending: true });
      if (error) throw new Error(error.message);
      return { team: (data || []) as TeamMember[] };
    }
    return apiFetch('/api/admin/team');
  },
  async createAdminTeamMember(body: Partial<TeamMember>) {
    if (isSupabaseConfigured && supabase) {
      const allowedCategories = ['core', 'executive', 'general', 'volunteer'] as const;
      const category = allowedCategories.includes(body.team_category as any)
        ? body.team_category
        : 'core';
      const payload = {
        full_name: String(body.full_name || '').trim(),
        profile_image: body.profile_image ? String(body.profile_image).trim() : null,
        designation: String(body.designation || '').trim(),
        team_category: category,
        description: body.description ? String(body.description).trim() : null,
        social_links: body.social_links || {},
        display_order: Number(body.display_order || 0),
        is_active: body.is_active ?? true,
      };
      const { data, error } = await supabase
        .from('team_members')
        .insert(payload)
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      invalidatePublicCache('homepage');
      return { member: data as TeamMember };
    }
    const res = await apiFetch('/api/admin/team', { method: 'POST', body: JSON.stringify(body) });
    invalidatePublicCache('homepage');
    return res;
  },
  async updateAdminTeamMember(id: string, body: Partial<TeamMember>) {
    if (isSupabaseConfigured && supabase) {
      const patch: Record<string, any> = {};
      if (body.full_name !== undefined) patch.full_name = String(body.full_name).trim();
      if (body.profile_image !== undefined) patch.profile_image = body.profile_image ? String(body.profile_image).trim() : null;
      if (body.designation !== undefined) patch.designation = String(body.designation).trim();
      if (body.team_category !== undefined) patch.team_category = body.team_category;
      if (body.description !== undefined) patch.description = body.description ? String(body.description).trim() : null;
      if (body.social_links !== undefined) patch.social_links = body.social_links || {};
      if (body.display_order !== undefined) patch.display_order = Number(body.display_order);
      if (body.is_active !== undefined) patch.is_active = Boolean(body.is_active);
      patch.updated_at = new Date().toISOString();

      const { data, error } = await supabase
        .from('team_members')
        .update(patch)
        .eq('id', id)
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      invalidatePublicCache('homepage');
      return { member: data as TeamMember };
    }
    const res = await apiFetch(`/api/admin/team/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
    invalidatePublicCache('homepage');
    return res;
  },
  async deleteAdminTeamMember(id: string) {
    if (isSupabaseConfigured && supabase) {
      const { data: row } = await supabase
        .from('team_members')
        .select('profile_image')
        .eq('id', id)
        .maybeSingle();
      if (row?.profile_image) {
        await deleteSupabaseStorageFiles([row.profile_image]);
      }
      const { error } = await supabase.from('team_members').delete().eq('id', id);
      if (error) throw new Error(error.message);
      invalidatePublicCache('homepage');
      return { ok: true };
    }
    const res = await apiFetch(`/api/admin/team/${id}`, { method: 'DELETE' });
    invalidatePublicCache('homepage');
    return res;
  },

  async getAdminFeedback(): Promise<{ feedback: FeedbackItem[] }> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.from('feedback').select('*').order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      return { feedback: (data || []) as FeedbackItem[] };
    }
    return apiFetch('/api/admin/feedback');
  },
  async updateAdminFeedback(id: string, body: Partial<FeedbackItem>) {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('feedback')
        .update({ ...body, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      return { feedback: data as FeedbackItem };
    }
    return apiFetch(`/api/admin/feedback/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
  },
  async deleteAdminFeedback(id: string) {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('feedback').delete().eq('id', id);
      if (error) throw new Error(error.message);
      return { ok: true };
    }
    return apiFetch(`/api/admin/feedback/${id}`, { method: 'DELETE' });
  },

  async updateSiteSettings(body: Partial<SiteSettings>) {
    if (isSupabaseConfigured && supabase) {
      const allowedKeys: Array<keyof SiteSettings> = [
        'emergency_banner',
        'hero',
        'about',
        'contact',
        'terms_conditions',
        'portal_card_images',
        'explore_cards',
        'text_overrides',
        'impact_counters',
        'total_mobilized',
      ];
      const rows = allowedKeys
        .filter((k) => body[k] !== undefined)
        .map((k) => ({
          key: k,
          value: body[k] as any,
          updated_at: new Date().toISOString(),
        }));
      if (rows.length > 0) {
        const { error } = await supabase.from('site_settings').upsert(rows, { onConflict: 'key' });
        if (error) throw new Error(error.message);
      }
      invalidatePublicCache();
      if (body.text_overrides && typeof body.text_overrides === 'object') {
        window.dispatchEvent(new CustomEvent('lbc:text-overrides-updated', { detail: body.text_overrides }));
      }
      return { site_settings: body };
    }
    const res = await apiFetch('/api/admin/site-settings', { method: 'PUT', body: JSON.stringify(body) });
    invalidatePublicCache();
    if (body.text_overrides && typeof body.text_overrides === 'object') {
      window.dispatchEvent(new CustomEvent('lbc:text-overrides-updated', { detail: body.text_overrides }));
    }
    return res;
  },

  async createLocation(level: 'provinces' | 'districts' | 'municipalities' | 'wards', body: Record<string, any>) {
    if (isSupabaseConfigured && supabase) {
      const tableMap = {
        provinces: 'locations_provinces',
        districts: 'locations_districts',
        municipalities: 'locations_municipalities',
        wards: 'locations_wards',
      } as const;
      const payload =
        level === 'wards'
          ? {
              municipality_id: body.municipality_id,
              ward_number: Number(body.ward_number || 1),
              name: body.name || `Ward ${Number(body.ward_number || 1)}`,
              is_active: true,
            }
          : { ...body, is_active: true };
      const { data, error } = await supabase.from(tableMap[level]).insert(payload as any).select('*').single();
      if (error) throw new Error(error.message);
      invalidatePublicCache();
      return { item: data };
    }
    const res = await apiFetch(`/api/admin/locations/${level}`, { method: 'POST', body: JSON.stringify(body) });
    invalidatePublicCache();
    return res;
  },
  async deleteLocation(level: 'provinces' | 'districts' | 'municipalities' | 'wards', id: string) {
    if (isSupabaseConfigured && supabase) {
      const tableMap = {
        provinces: 'locations_provinces',
        districts: 'locations_districts',
        municipalities: 'locations_municipalities',
        wards: 'locations_wards',
      } as const;
      const { error } = await supabase.from(tableMap[level]).delete().eq('id', id);
      if (error) throw new Error(error.message);
      invalidatePublicCache();
      return { ok: true };
    }
    const res = await apiFetch(`/api/admin/locations/${level}/${id}`, { method: 'DELETE' });
    invalidatePublicCache();
    return res;
  },

  async getAdminEmailNotifications(): Promise<{
    smtp_configured: boolean;
    notification_email: string;
    logs: EmailNotificationLog[];
  }> {
    if (isSupabaseConfigured && supabase) {
      const { data } = await supabase
        .from('site_settings')
        .select('value')
        .eq('key', 'contact')
        .maybeSingle();
      const email = (data?.value as any)?.email || 'laxmibloodconnects@gmail.com';
      return {
        smtp_configured: false,
        notification_email: email,
        logs: [],
      };
    }
    return apiFetch('/api/admin/email-notifications');
  },

  // Hero Slideshow (Image URL Only)
  async getHeroSlides(): Promise<{ slides: HeroSlide[] }> {
    if (isSupabaseConfigured && supabase) {
      const client = supabase;
      return cachedQuery(
        'hero_slides:public',
        async () => {
          const { data, error } = await client
            .from('hero_slides')
            .select('*')
            .eq('is_active', true)
            .order('display_order', { ascending: true });
          if (error) return { slides: [] };
          return { slides: (data || []) as HeroSlide[] };
        },
        60 * 1000
      );
    }
    return cachedApiFetch('/api/hero-slides', 60 * 1000);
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
      const { data: row } = await supabase
        .from('hero_slides')
        .select('image_url')
        .eq('id', id)
        .maybeSingle();
      if (row?.image_url) {
        await deleteSupabaseStorageFiles([row.image_url]);
      }
      const { error } = await supabase.from('hero_slides').delete().eq('id', id);
      if (error) throw new Error(error.message);
      return;
    }
    await apiFetch(`/api/admin/hero-slides/${id}`, { method: 'DELETE' });
  },

  // Photo Gallery Collection (Image URL Only)
  async getGalleryPhotos(category?: string): Promise<{ photos: GalleryPhoto[] }> {
    if (isSupabaseConfigured && supabase) {
      const client = supabase;
      return cachedQuery(
        `gallery:${category || 'all'}`,
        async () => {
          let query = client
            .from('gallery_photos')
            .select('*')
            .eq('is_published', true)
            .order('display_order', { ascending: true });
          if (category) query = query.eq('category', category);
          const { data, error } = await query;
          if (error) return { photos: [] };
          return { photos: (data || []) as GalleryPhoto[] };
        },
        2 * 60 * 1000,
        `gallery_${category || 'all'}`
      );
    }
    const qs = category ? `?category=${encodeURIComponent(category)}` : '';
    return cachedApiFetch(`/api/gallery${qs}`, 2 * 60 * 1000, `gallery_${category || 'all'}`);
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
      const { data: row } = await supabase
        .from('gallery_photos')
        .select('image_url')
        .eq('id', id)
        .maybeSingle();
      if (row?.image_url) {
        await deleteSupabaseStorageFiles([row.image_url]);
      }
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
      const client = supabase;
      return cachedQuery(
        'terms:public',
        async () => {
          const { data, error } = await client
            .from('site_settings')
            .select('value')
            .eq('key', 'terms_conditions')
            .maybeSingle();
          if (error || !data?.value) return { terms: defaultTerms };
          return { terms: { ...defaultTerms, ...(data.value as Partial<TermsSettings>) } };
        },
        2 * 60 * 1000
      );
    }
    return cachedApiFetch('/api/terms', 2 * 60 * 1000);
  },
  async updateTermsSettings(body: TermsSettings): Promise<{ terms: TermsSettings }> {
    invalidatePublicCache();
    const normalizedClauses = Array.isArray(body.clauses)
      ? body.clauses
          .map((c, idx) => ({
            id: String(c?.id || `clause-${idx + 1}`).trim(),
            enTitle: String(c?.enTitle || '').trim(),
            neTitle: String(c?.neTitle || '').trim(),
            enBody: Array.isArray(c?.enBody)
              ? c.enBody.map((p) => String(p ?? '').trim()).filter(Boolean)
              : [],
            neBody: Array.isArray(c?.neBody)
              ? c.neBody.map((p) => String(p ?? '').trim()).filter(Boolean)
              : [],
          }))
          .filter((c) => c.enTitle || c.neTitle || c.enBody.length > 0 || c.neBody.length > 0)
      : undefined;
    const payload: TermsSettings = {
      title: String(body.title || 'Terms, Conditions & Official Regulations').trim(),
      summary: String(body.summary || '').trim(),
      pdf_url: String(body.pdf_url || '').trim(),
      pdf_title: String(body.pdf_title || 'Official Laws & Regulations (PDF)').trim(),
      pdf_file_name: String(body.pdf_file_name || '').trim(),
      effective_date: String(body.effective_date || '').trim(),
      custom_notes: String(body.custom_notes || '').trim(),
      ...(normalizedClauses !== undefined ? { clauses: normalizedClauses } : {}),
      contact_heading: String(body.contact_heading || '').trim(),
      contact_heading_ne: String(body.contact_heading_ne || '').trim(),
      contact_description: String(body.contact_description || '').trim(),
      contact_description_ne: String(body.contact_description_ne || '').trim(),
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

  // Explore Portal Card Photos (Admin-Managed)
  async getPortalCardImages(): Promise<{ images: Record<string, string> }> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('site_settings')
        .select('value')
        .eq('key', 'portal_card_images')
        .maybeSingle();
      if (error || !data?.value || typeof data.value !== 'object') {
        return { images: {} };
      }
      return { images: data.value as Record<string, string> };
    }
    return apiFetch('/api/portal-card-images');
  },
  async updatePortalCardImages(images: Record<string, string>): Promise<{ images: Record<string, string> }> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('site_settings')
        .upsert({ key: 'portal_card_images', value: images }, { onConflict: 'key' });
      if (error) throw new Error(error.message);
      invalidatePublicCache();
      return { images };
    }
    const res = await apiFetch<{ images: Record<string, string> }>('/api/admin/portal-card-images', {
      method: 'PUT',
      body: JSON.stringify({ images }),
    });
    invalidatePublicCache();
    return res;
  },

  // Community Voice (Admin-Curated Section Config & Voices stored in site_settings.community_voices)
  async getCommunityVoices(): Promise<{ config: CommunityVoiceConfig; voices: CommunityVoiceItem[] }> {
    if (isSupabaseConfigured && supabase) {
      const client = supabase;
      return cachedQuery(
        'community_voices:public',
        async () => {
          const { data, error } = await client
            .from('site_settings')
            .select('value')
            .eq('key', 'community_voices')
            .maybeSingle();
          if (error || !data?.value) return { config: DEFAULT_COMMUNITY_VOICE_CONFIG, voices: [] };
          return parseCommunityVoicesValue(data.value);
        },
        60 * 1000,
        'community_voices'
      );
    }
    return cachedQuery(
      'community_voices:public',
      async () => {
        const res = await apiFetch<{ config?: Partial<CommunityVoiceConfig>; voices?: CommunityVoiceItem[] }>(
          '/api/community-voices'
        );
        return parseCommunityVoicesValue(res);
      },
      60 * 1000,
      'community_voices'
    );
  },
  async getAdminCommunityVoices(): Promise<{ config: CommunityVoiceConfig; voices: CommunityVoiceItem[] }> {
    const defaultConfig: CommunityVoiceConfig = {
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
      layout_style: 'grid',
      columns: 3,
      card_theme: 'classic',
      show_share_buttons: true,
      show_photos: true,
    };

    const normalizeConfig = (raw: unknown): CommunityVoiceConfig => {
      const src = (raw && typeof raw === 'object' ? raw : {}) as Partial<CommunityVoiceConfig>;
      return {
        show_section: src.show_section !== false,
        eyebrow_en: typeof src.eyebrow_en === 'string' ? src.eyebrow_en.trim() : defaultConfig.eyebrow_en,
        eyebrow_ne: typeof src.eyebrow_ne === 'string' ? src.eyebrow_ne.trim() : defaultConfig.eyebrow_ne,
        heading_en: typeof src.heading_en === 'string' ? src.heading_en.trim() : defaultConfig.heading_en,
        heading_ne: typeof src.heading_ne === 'string' ? src.heading_ne.trim() : defaultConfig.heading_ne,
        subheading_en: typeof src.subheading_en === 'string' ? src.subheading_en.trim() : defaultConfig.subheading_en,
        subheading_ne: typeof src.subheading_ne === 'string' ? src.subheading_ne.trim() : defaultConfig.subheading_ne,
        empty_title_en: typeof src.empty_title_en === 'string' ? src.empty_title_en.trim() : defaultConfig.empty_title_en,
        empty_title_ne: typeof src.empty_title_ne === 'string' ? src.empty_title_ne.trim() : defaultConfig.empty_title_ne,
        empty_desc_en: typeof src.empty_desc_en === 'string' ? src.empty_desc_en.trim() : defaultConfig.empty_desc_en,
        empty_desc_ne: typeof src.empty_desc_ne === 'string' ? src.empty_desc_ne.trim() : defaultConfig.empty_desc_ne,
        layout_style: src.layout_style === 'list' || src.layout_style === 'spotlight' ? src.layout_style : 'grid',
        columns: Number(src.columns) === 2 ? 2 : 3,
        card_theme: src.card_theme === 'warm' || src.card_theme === 'crimson' ? src.card_theme : 'classic',
        show_share_buttons: src.show_share_buttons !== false,
        show_photos: src.show_photos !== false,
      };
    };

    const normalizeVoices = (raw: unknown): CommunityVoiceItem[] => {
      if (!Array.isArray(raw)) return [];
      return raw
        .map((item, idx) => {
          const entry = (item || {}) as Partial<CommunityVoiceItem>;
          return {
            id: String(entry.id || `voice-${idx + 1}`).trim(),
            name: String(entry.name || '').trim(),
            role_title: String(entry.role_title || '').trim(),
            organization: String(entry.organization || '').trim(),
            quote: String(entry.quote || '').trim(),
            photo_url: String(entry.photo_url || '').trim(),
            profile_url: String(entry.profile_url || '').trim(),
            featured: Boolean(entry.featured),
            display_order: Number.isFinite(Number(entry.display_order))
              ? Number(entry.display_order)
              : idx + 1,
            is_published: entry.is_published !== false,
            created_at: String(entry.created_at || new Date().toISOString()),
            updated_at: entry.updated_at ? String(entry.updated_at) : undefined,
          };
        })
        .filter((v) => v.name && v.quote)
        .sort((a, b) => a.display_order - b.display_order || b.created_at.localeCompare(a.created_at));
    };

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('site_settings')
        .select('value')
        .eq('key', 'community_voices')
        .maybeSingle();
      if (error || !data?.value) return { config: defaultConfig, voices: [] };
      if (Array.isArray(data.value)) {
        return { config: defaultConfig, voices: normalizeVoices(data.value) };
      }
      const obj = data.value as { config?: unknown; voices?: unknown };
      return {
        config: normalizeConfig(obj.config),
        voices: normalizeVoices(obj.voices),
      };
    }
    const res = await apiFetch<{ config?: Partial<CommunityVoiceConfig>; voices?: CommunityVoiceItem[] }>(
      '/api/admin/community-voices'
    );
    return {
      config: normalizeConfig(res?.config),
      voices: normalizeVoices(res?.voices),
    };
  },
  async updateCommunityVoices(
    voices: CommunityVoiceItem[],
    config?: CommunityVoiceConfig
  ): Promise<{ config: CommunityVoiceConfig; voices: CommunityVoiceItem[] }> {
    invalidatePublicCache();
    const now = new Date().toISOString();
    const payloadVoices: CommunityVoiceItem[] = voices
      .map((entry, idx) => ({
        id: String(entry.id || `voice-${Date.now()}-${idx}`).trim(),
        name: String(entry.name || '').trim(),
        role_title: String(entry.role_title || '').trim(),
        organization: String(entry.organization || '').trim(),
        quote: String(entry.quote || '').trim(),
        photo_url: String(entry.photo_url || '').trim(),
        profile_url: String(entry.profile_url || '').trim(),
        featured: Boolean(entry.featured),
        display_order: Number.isFinite(Number(entry.display_order))
          ? Number(entry.display_order)
          : idx + 1,
        is_published: entry.is_published !== false,
        created_at: entry.created_at || now,
        updated_at: now,
      }))
      .filter((v) => v.name && v.quote)
      .sort((a, b) => a.display_order - b.display_order || b.created_at.localeCompare(a.created_at));

    const defaultConfig: CommunityVoiceConfig = {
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
      layout_style: 'grid',
      columns: 3,
      card_theme: 'classic',
      show_share_buttons: true,
      show_photos: true,
    };

    const payloadConfig: CommunityVoiceConfig = config
      ? {
          show_section: config.show_section !== false,
          eyebrow_en: String(config.eyebrow_en ?? defaultConfig.eyebrow_en).trim(),
          eyebrow_ne: String(config.eyebrow_ne ?? defaultConfig.eyebrow_ne).trim(),
          heading_en: String(config.heading_en ?? defaultConfig.heading_en).trim(),
          heading_ne: String(config.heading_ne ?? defaultConfig.heading_ne).trim(),
          subheading_en: String(config.subheading_en ?? defaultConfig.subheading_en).trim(),
          subheading_ne: String(config.subheading_ne ?? defaultConfig.subheading_ne).trim(),
          empty_title_en: String(config.empty_title_en ?? defaultConfig.empty_title_en).trim(),
          empty_title_ne: String(config.empty_title_ne ?? defaultConfig.empty_title_ne).trim(),
          empty_desc_en: String(config.empty_desc_en ?? defaultConfig.empty_desc_en).trim(),
          empty_desc_ne: String(config.empty_desc_ne ?? defaultConfig.empty_desc_ne).trim(),
          layout_style:
            config.layout_style === 'list' || config.layout_style === 'spotlight'
              ? config.layout_style
              : 'grid',
          columns: Number(config.columns) === 2 ? 2 : 3,
          card_theme:
            config.card_theme === 'warm' || config.card_theme === 'crimson'
              ? config.card_theme
              : 'classic',
          show_share_buttons: config.show_share_buttons !== false,
          show_photos: config.show_photos !== false,
        }
      : defaultConfig;

    if (isSupabaseConfigured && supabase) {
      let nextConfig = payloadConfig;
      if (!config) {
        const existing = await this.getAdminCommunityVoices();
        nextConfig = existing.config;
      }
      const { error } = await supabase
        .from('site_settings')
        .upsert(
          { key: 'community_voices', value: { config: nextConfig, voices: payloadVoices } },
          { onConflict: 'key' }
        );
      if (error) throw new Error(error.message);
      return { config: nextConfig, voices: payloadVoices };
    }
    const res = await apiFetch<{ config: CommunityVoiceConfig; voices: CommunityVoiceItem[] }>(
      '/api/admin/community-voices',
      {
        method: 'PUT',
        body: JSON.stringify(config ? { config: payloadConfig, voices: payloadVoices } : { voices: payloadVoices }),
      }
    );
    return { config: res.config || payloadConfig, voices: res.voices || payloadVoices };
  },

  // Total Donors Mobilized (Manual value editable by Admin & Super Admin — numbers, text, or symbols)
  async getTotalMobilized(): Promise<{ value: string; count: string }> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('site_settings')
        .select('value')
        .eq('key', 'total_mobilized')
        .maybeSingle();
      if (error || !data?.value) return { value: '0', count: '0' };
      const val = parseTotalMobilizedText(data.value);
      return { value: val, count: val };
    }
    const res = (await apiFetch('/api/total-mobilized')) as { value?: unknown; count?: unknown };
    const val = parseTotalMobilizedText(res.value !== undefined ? res.value : res.count);
    return { value: val, count: val };
  },
  async updateTotalMobilized(rawValue: string | number): Promise<{ value: string; count: string }> {
    const clean = String(rawValue ?? '').trim().slice(0, 60) || '0';
    const numericIfPure = /^\d+$/.test(clean) ? Number(clean) : undefined;
    invalidatePublicCache();
    if (isSupabaseConfigured && supabase) {
      const payload: Record<string, any> = {
        value: clean,
        count: numericIfPure !== undefined ? numericIfPure : clean,
        updated_at: new Date().toISOString(),
      };
      const { error } = await supabase
        .from('site_settings')
        .upsert(
          { key: 'total_mobilized', value: payload },
          { onConflict: 'key' }
        );
      if (error) throw new Error(error.message);
      return { value: clean, count: clean };
    }
    const res = (await apiFetch('/api/admin/total-mobilized', {
      method: 'PUT',
      body: JSON.stringify({ value: clean, count: clean }),
    })) as { value?: unknown; count?: unknown };
    const val = parseTotalMobilizedText(res.value !== undefined ? res.value : res.count);
    return { value: val, count: val };
  },

  // AI Portal Assistant (Server-side Groq API Proxy)
  async chatWithAssistant(
    messages: Array<{ role: 'user' | 'assistant'; content: string }>,
    lang: 'en' | 'ne' = 'en'
  ): Promise<{
    reply: string;
    actions: Array<{ label: string; path: string }>;
    navigateTo?: string | null;
    mode: string;
  }> {
    return apiFetch('/api/chat', {
      method: 'POST',
      body: JSON.stringify({ messages, lang }),
    });
  },
};
