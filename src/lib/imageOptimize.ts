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
  'gallery-images': { maxWidth: 1400, maxHeight: 1100, quality: 0.8 },
  'public-media': { maxWidth: 1440, maxHeight: 1080, quality: 0.8 },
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
  if (file.size < 110 * 1024 && (file.type === 'image/webp' || file.type === 'image/jpeg')) {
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
