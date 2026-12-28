const SKIP_COMPRESSION_BUCKETS = new Set([
  'beneficiary-documents',
  'donation-receipts',
  'policy-documents',
  'organization-qr',
]);

const BUCKET_MAX_WIDTH: Record<string, { maxWidth: number; maxHeight: number; quality: number }> = {
  'donor-images': { maxWidth: 640, maxHeight: 640, quality: 0.8 },
  'team-images': { maxWidth: 640, maxHeight: 640, quality: 0.82 },
  'profile-images': { maxWidth: 640, maxHeight: 640, quality: 0.8 },
  'organization-logos': { maxWidth: 600, maxHeight: 600, quality: 0.85 },
  'beneficiary-images': { maxWidth: 960, maxHeight: 960, quality: 0.8 },
  'blog-images': { maxWidth: 1280, maxHeight: 960, quality: 0.8 },
  'campaign-images': { maxWidth: 1280, maxHeight: 960, quality: 0.8 },
  'gallery-images': { maxWidth: 1280, maxHeight: 960, quality: 0.78 },
  'public-media': { maxWidth: 1200, maxHeight: 800, quality: 0.78 },
};

const COMPRESSIBLE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

let cachedWebpSupport: boolean | null = null;

function supportsCanvasWebp(): boolean {
  if (cachedWebpSupport !== null) return cachedWebpSupport;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    cachedWebpSupport = canvas.toDataURL('image/webp').startsWith('data:image/webp');
  } catch {
    cachedWebpSupport = false;
  }
  return cachedWebpSupport;
}

/**
 * Returns true if the URL points to one of the legacy bundled default photos
 * under /src/assets/images/ so public UI never flashes placeholder photos.
 */
export function isLegacyDefaultAssetUrl(url?: string | null): boolean {
  return String(url || '').trim().startsWith('/src/assets/images/');
}

function extractGoogleDriveFileId(url: string): string | null {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    if (host !== 'drive.google.com' && host !== 'docs.google.com') return null;
    const fileMatch = parsed.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]{10,})/);
    if (fileMatch) return fileMatch[1];
    const dMatch = parsed.pathname.match(/\/d\/([a-zA-Z0-9_-]{10,})/);
    if (dMatch) return dMatch[1];
    const idParam = parsed.searchParams.get('id');
    if (idParam && /^[a-zA-Z0-9_-]{10,}$/.test(idParam)) return idParam;
  } catch {
    return null;
  }
  return null;
}

/**
 * Returns an ordered list of direct image URL candidates for a given URL.
 * Automatically fixes common share links (Google Drive, Dropbox, GitHub blob)
 * that browsers cannot render directly inside <img> tags.
 */
export function getImageUrlCandidates(rawUrl?: string | null): string[] {
  const trimmed = String(rawUrl || '')
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .trim();
  if (!trimmed) return [];

  const candidates: string[] = [];
  const pushUnique = (u: string) => {
    const val = u.trim();
    if (val && !candidates.includes(val)) candidates.push(val);
  };

  // Google Drive links (drive.google.com/uc?export=view was restricted by Google in 2024+)
  const driveId = extractGoogleDriveFileId(trimmed);
  if (driveId) {
    pushUnique(`https://drive.google.com/thumbnail?id=${driveId}&sz=w1600`);
    pushUnique(`https://lh3.googleusercontent.com/d/${driveId}=w1600`);
    pushUnique(`https://lh3.googleusercontent.com/d/${driveId}`);
    pushUnique(`https://drive.google.com/uc?export=view&id=${driveId}`);
    pushUnique(trimmed);
    return candidates;
  }

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();

    // Dropbox share links -> direct raw image
    if (host === 'www.dropbox.com' || host === 'dropbox.com') {
      const rawUrlObj = new URL(trimmed);
      rawUrlObj.searchParams.delete('dl');
      rawUrlObj.searchParams.set('raw', '1');
      pushUnique(rawUrlObj.toString());

      const directHost = new URL(rawUrlObj.toString());
      directHost.hostname = 'dl.dropboxusercontent.com';
      directHost.searchParams.delete('raw');
      pushUnique(directHost.toString());
    }

    // GitHub blob page -> raw.githubusercontent.com
    if (host === 'github.com' && parsed.pathname.includes('/blob/')) {
      const rawPath = parsed.pathname.replace('/blob/', '/');
      pushUnique(`https://raw.githubusercontent.com${rawPath}`);
    }

    // Imgur single-image page (https://imgur.com/ID) -> direct image
    if (host === 'imgur.com' || host === 'www.imgur.com' || host === 'm.imgur.com') {
      const match = parsed.pathname.match(/^\/([a-zA-Z0-9]{5,12})\/?$/);
      if (match) {
        pushUnique(`https://i.imgur.com/${match[1]}.jpg`);
        pushUnique(`https://i.imgur.com/${match[1]}.png`);
        pushUnique(`https://i.imgur.com/${match[1]}.webp`);
      }
    }
  } catch {
    // Relative path or non-standard URL — use trimmed as-is
  }

  pushUnique(trimmed);
  return candidates;
}

/**
 * Convenience helper returning the best direct image URL for a given raw URL.
 */
export function resolveDirectImageUrl(rawUrl?: string | null): string {
  return getImageUrlCandidates(rawUrl)[0] || String(rawUrl || '').trim();
}

/**
 * Returns a short, plain-English hint explaining why a pasted image URL may fail to load.
 */
export function diagnoseImageUrl(rawUrl?: string | null): string | null {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('http://')) {
    return 'This link uses http:// instead of https:// and is blocked on secure sites.';
  }
  if (/^https?:\/\/(www\.)?ibb\.co\//i.test(trimmed)) {
    return 'This is an ImgBB viewer page, not the direct image file. Open the image and copy its i.ibb.co direct link, or upload the photo here instead.';
  }
  if (/^https?:\/\/(www\.)?postimg\.cc\//i.test(trimmed)) {
    return 'This is a PostImage viewer page, not the direct image file. Copy the i.postimg.cc direct link, or upload the photo here instead.';
  }
  if (/fbcdn\.net|facebook\.com|instagram\.com|cdninstagram\.com/i.test(trimmed)) {
    return 'Facebook and Instagram photo links expire quickly and stop loading. Please download the photo and upload it directly here.';
  }
  if (/photos\.app\.goo\.gl|photos\.google\.com/i.test(trimmed)) {
    return 'Google Photos share links cannot be displayed directly in websites. Please download the photo and upload it directly here.';
  }
  if (/drive\.google\.com|docs\.google\.com/i.test(trimmed)) {
    return 'Make sure this Google Drive file is shared as "Anyone with the link — Viewer", or upload the photo directly here for fastest loading.';
  }
  if (/1drv\.ms|onedrive\.live\.com/i.test(trimmed)) {
    return 'OneDrive share links cannot be displayed directly in websites. Please upload the photo directly here instead.';
  }
  if (/^\/uploads\//i.test(trimmed)) {
    return 'This local server path does not exist on the live site. Please upload the photo directly here.';
  }
  return null;
}

/**
 * Resizes and compresses uploaded raster images in the browser (WebP with JPEG fallback)
 * so photos load rapidly on mobile and low-bandwidth connections across all devices.
 * Preserves PDFs, SVGs, QR codes, private medical documents, and tiny files untouched.
 */
export async function compressImageForUpload(file: File, bucket: string): Promise<File> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return file;
  if (SKIP_COMPRESSION_BUCKETS.has(bucket)) return file;
  if (!COMPRESSIBLE_TYPES.has(file.type)) return file;

  // Keep already-compact PNG logos/icons and tiny photos untouched
  if (file.size < 75 * 1024 && (file.type === 'image/webp' || file.type === 'image/jpeg')) {
    return file;
  }
  if (bucket === 'organization-logos' && file.type === 'image/png' && file.size < 250 * 1024) {
    return file;
  }

  const cfg = BUCKET_MAX_WIDTH[bucket] || { maxWidth: 1400, maxHeight: 1080, quality: 0.8 };
  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image decode failed'));
      el.src = objectUrl;
    });

    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    if (!srcW || !srcH) return file;

    const scale = Math.min(1, cfg.maxWidth / srcW, cfg.maxHeight / srcH);
    const targetW = Math.max(1, Math.round(srcW * scale));
    const targetH = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;

    // Keep transparency for PNG logos when possible; otherwise draw cleanly
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const preservePng = bucket === 'organization-logos' && file.type === 'image/png';
    const targetMime = preservePng
      ? 'image/png'
      : supportsCanvasWebp()
        ? 'image/webp'
        : 'image/jpeg';

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((b) => resolve(b), targetMime, preservePng ? undefined : cfg.quality);
    });

    if (!blob || blob.size === 0) return file;
    // Only use compressed output if it actually reduced file size
    if (blob.size >= file.size * 0.96) return file;

    const ext = targetMime === 'image/webp' ? 'webp' : targetMime === 'image/png' ? 'png' : 'jpg';
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'image';
    return new File([blob], `${baseName}.${ext}`, {
      type: targetMime,
      lastModified: Date.now(),
    });
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
