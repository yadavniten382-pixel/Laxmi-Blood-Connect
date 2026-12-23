import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import DOMPurify from 'dompurify';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getInitials(name?: string | null): string {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'LBC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

let domPurifyHookRegistered = false;

export function sanitizeHtml(dirtyHtml: string): string {
  if (!domPurifyHookRegistered) {
    domPurifyHookRegistered = true;
    DOMPurify.addHook('afterSanitizeAttributes', (node) => {
      if (node.tagName === 'A') {
        const href = node.getAttribute('href') || '';
        if (href && !/^(https?:|mailto:|tel:|\/|#)/i.test(href.trim())) {
          node.removeAttribute('href');
        }
        if (node.getAttribute('target') === '_blank') {
          node.setAttribute('rel', 'noopener noreferrer');
        }
      }
    });
  }
  return DOMPurify.sanitize(dirtyHtml, {
    ALLOWED_TAGS: [
      'p', 'br', 'strong', 'b', 'em', 'i', 'u',
      'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'blockquote', 'a',
    ],
    ALLOWED_ATTR: ['href', 'target', 'rel'],
    ALLOW_DATA_ATTR: false,
  });
}

export function isSafeHttpUrl(url?: string | null): boolean {
  if (!url) return false;
  if (url.startsWith('/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isSafeImageUrl(url?: string | null): boolean {
  const trimmed = String(url || '').trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('//')) return false;
  if (trimmed.startsWith('/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isSafePdfUrl(url?: string | null): boolean {
  const trimmed = String(url || '').trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('//')) return false;
  if (trimmed.startsWith('/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function getVideoEmbedInfo(
  rawUrl?: string | null
): { kind: 'iframe' | 'video' | 'link'; src: string } | null {
  const url = String(rawUrl || '').trim();
  if (!url || !isSafeHttpUrl(url)) return null;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();

    // YouTube watch / short / shorts / embed URLs
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtu.be') {
      let videoId = '';
      if (host === 'youtu.be') {
        videoId = parsed.pathname.split('/').filter(Boolean)[0] || '';
      } else if (parsed.pathname.startsWith('/embed/')) {
        videoId = parsed.pathname.split('/embed/')[1]?.split('/')[0] || '';
      } else if (parsed.pathname.startsWith('/shorts/')) {
        videoId = parsed.pathname.split('/shorts/')[1]?.split('/')[0] || '';
      } else {
        videoId = parsed.searchParams.get('v') || '';
      }
      if (videoId && /^[A-Za-z0-9_-]{6,20}$/.test(videoId)) {
        return { kind: 'iframe', src: `https://www.youtube.com/embed/${videoId}` };
      }
    }

    // Vimeo URLs
    if (host === 'vimeo.com' || host === 'player.vimeo.com') {
      const m = parsed.pathname.match(/(?:video\/)?(\d{5,15})/);
      if (m) {
        return { kind: 'iframe', src: `https://player.vimeo.com/video/${m[1]}` };
      }
    }

    // Direct HTML5 video files
    if (/\.(mp4|webm|ogg)(\?|$)/i.test(url)) {
      return { kind: 'video', src: url };
    }
  } catch {
    return null;
  }
  return { kind: 'link', src: url };
}

export function getTelHref(phone?: string | null): string {
  const cleaned = String(phone || '').replace(/[^\d+]/g, '');
  return cleaned ? `tel:${cleaned}` : '#';
}

export function getWhatsAppUrl(phone?: string | null, text?: string): string {
  let digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '#';
  if (digits.length === 10 && digits.startsWith('9')) {
    digits = `977${digits}`;
  }
  const base = `https://wa.me/${digits}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

export function parseGoogleMapsCoordinates(url: string): { lat: number; lng: number } | null {
  if (!url) return null;
  const patterns = [
    /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
    /[?&](?:q|query|ll|destination)=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
  ];
  for (const re of patterns) {
    const match = url.match(re);
    if (match) {
      const lat = Number(match[1]);
      const lng = Number(match[2]);
      if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
        return { lat, lng };
      }
    }
  }
  return null;
}

export function getGoogleMapsDirectionUrl(opts: {
  google_maps_url?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  name?: string;
  address?: string;
}): string {
  if (opts.google_maps_url && isSafeHttpUrl(opts.google_maps_url)) {
    return opts.google_maps_url;
  }
  if (
    typeof opts.latitude === 'number' &&
    typeof opts.longitude === 'number' &&
    Number.isFinite(opts.latitude) &&
    Number.isFinite(opts.longitude)
  ) {
    return `https://www.google.com/maps/dir/?api=1&destination=${opts.latitude},${opts.longitude}`;
  }
  const query = [opts.name, opts.address].filter(Boolean).join(', ');
  if (query) {
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(query)}`;
  }
  return 'https://www.google.com/maps';
}

export const PRIMARY_PHONE = '+977 980-1676007';
export const SECONDARY_PHONE = '+977 970-9030500';

export function sanitizeDisplayPhone(raw?: string | null, fallback = PRIMARY_PHONE): string {
  const val = String(raw || '').trim();
  if (!val || val === '102') return fallback;
  const cleaned = val.replace(/\b102\s*\/\s*/g, '').replace(/\s*\/\s*102\b/g, '').trim();
  return cleaned || fallback;
}

export function formatCurrencyNPR(amount: number): string {
  return `NPR ${new Intl.NumberFormat('en-NP', {
    maximumFractionDigits: 0,
  }).format(amount)}`;
}

export function formatDate(dateStr?: string | null): string {
  if (!dateStr) return 'Not recorded';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;

export const HOSPITAL_DEPARTMENTS = [
  'Emergency',
  'ICU',
  'General Ward',
  'Surgery / OT',
  'Maternity / Gynecology',
  'Pediatrics / NICU',
  'Dialysis / Kidney',
  'Oncology / Cancer',
  'Trauma / Orthopedics',
  'Other',
] as const;

export const BLOOD_COMPONENTS = [
  'Whole Blood',
  'Packed Red Blood Cells (PRBC)',
  'Platelets (RDP - Random Donor Platelets)',
  'Single Donor Platelets (SDP / Apheresis)',
  'Fresh Frozen Plasma (FFP)',
  'Plasma',
  'Cryoprecipitate',
  'Granulocytes (White Blood Cells)',
  'Washed Red Blood Cells',
  'Irradiated Red Blood Cells',
  'Leukoreduced Red Blood Cells',
  'Pediatric / Split Units',
  'Albumin',
  'Other',
] as const;

export function calculateAgeFromDob(dob?: string | null): number | null {
  if (!dob) return null;
  const parsed = new Date(dob);
  if (Number.isNaN(parsed.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - parsed.getFullYear();
  const monthDiff = today.getMonth() - parsed.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < parsed.getDate())) {
    age -= 1;
  }
  return age >= 0 && age <= 120 ? age : null;
}

export const MEDICAL_ELIGIBILITY_NOTE =
  'Medical Notice: Donor profiles reflect voluntary self-reported availability and screening records. Final donor medical eligibility, hemoglobin checks, and blood cross-matching compatibility must always be determined by qualified medical professionals at a licensed hospital or blood bank.';

export function getDonorEligibilityInfo(
  lastDonationDate?: string | null,
  storedAvailability?: 'available' | 'recently_donated' | 'unavailable'
) {
  let nextEligibleDate: Date | null = null;
  let daysRemaining = 0;
  let inRecoveryWindow = false;

  if (lastDonationDate) {
    const parsed = new Date(lastDonationDate);
    if (!Number.isNaN(parsed.getTime())) {
      const eligible = new Date(parsed.getTime());
      eligible.setMonth(eligible.getMonth() + 3);
      nextEligibleDate = eligible;

      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const eligibleDay = new Date(eligible.getTime());
      eligibleDay.setHours(0, 0, 0, 0);

      if (today.getTime() < eligibleDay.getTime()) {
        inRecoveryWindow = true;
        daysRemaining = Math.ceil((eligibleDay.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      }
    }
  }

  let effectiveAvailability: 'available' | 'recently_donated' | 'unavailable' = storedAvailability || 'available';
  if (storedAvailability !== 'unavailable') {
    if (inRecoveryWindow) {
      effectiveAvailability = 'recently_donated';
    } else if (storedAvailability === 'recently_donated' && lastDonationDate) {
      effectiveAvailability = 'available';
    }
  }

  return {
    effectiveAvailability,
    inRecoveryWindow,
    daysRemaining,
    nextEligibleDate,
    nextEligibleDateFormatted: nextEligibleDate
      ? nextEligibleDate.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
      : null,
  };
}
