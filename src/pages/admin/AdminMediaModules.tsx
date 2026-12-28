import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Eye,
  EyeOff,
  ImagePlus,
  Images,
  Pencil,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/src/components/ui/card';
import { Input, Textarea } from '@/src/components/ui/input';
import { lbcApi, uploadFileToStorage } from '@/src/services/api';
import { isSafeImageUrl } from '@/src/lib/utils';
import { diagnoseImageUrl, getImageUrlCandidates, resolveDirectImageUrl } from '@/src/lib/imageOptimize';
import type { GalleryPhoto, HeroSlide } from '@/src/types/lbc';

async function uploadAdminImageWithFallback(preferredBucket: string, file: File): Promise<string> {
  try {
    return await uploadFileToStorage(preferredBucket, file);
  } catch (err: any) {
    const msg = String(err?.message || '').toLowerCase();
    if (msg.includes('bucket') || msg.includes('not found') || msg.includes('invalid storage')) {
      return await uploadFileToStorage('campaign-images', file);
    }
    throw err;
  }
}

const GALLERY_CATEGORY_PRESETS = [
  'Community Drives',
  'Blood Camps',
  'Hospital Visits',
  'Volunteers',
  'Awareness Events',
  'Awards & Recognition',
];

function ImagePreview({ url, alt }: { url: string; alt?: string }) {
  const candidates = useMemo(() => getImageUrlCandidates(url), [url]);
  const [attemptIdx, setAttemptIdx] = useState(0);
  const [failed, setFailed] = useState(false);
  const diagnostic = useMemo(() => diagnoseImageUrl(url), [url]);

  useEffect(() => {
    setAttemptIdx(0);
    setFailed(false);
  }, [url]);

  if (!url.trim() || !isSafeImageUrl(url)) {
    return (
      <div className="aspect-[16/9] w-full rounded-lg border border-dashed border-gray-300 bg-gray-50 flex flex-col items-center justify-center text-xs text-gray-500 p-4 text-center">
        <ImagePlus className="h-6 w-6 mb-1.5 text-gray-400" />
        Upload a photo or paste a valid image URL (https://...) to preview
      </div>
    );
  }

  if (failed || candidates.length === 0) {
    return (
      <div className="aspect-[16/9] w-full rounded-lg border border-red-200 bg-red-50 flex flex-col items-center justify-center gap-1.5 text-xs text-[#A4161A] p-4 text-center">
        <p className="font-semibold">Unable to load preview from this link.</p>
        <p className="text-[11px] text-[#7F1D1D] max-w-xs">
          {diagnostic || 'Make sure the link points directly to a public image file, or use the Upload Photo button instead.'}
        </p>
      </div>
    );
  }

  const currentSrc = candidates[attemptIdx] || url.trim();
  return (
    <div className="aspect-[16/9] w-full rounded-lg border border-gray-200 bg-gray-100 overflow-hidden">
      <img
        key={`${attemptIdx}-${currentSrc}`}
        src={currentSrc}
        alt={alt || 'Preview'}
        referrerPolicy={attemptIdx === 0 ? 'no-referrer' : 'strict-origin-when-cross-origin'}
        onError={() => {
          if (attemptIdx + 1 < candidates.length) {
            setAttemptIdx((i) => i + 1);
          } else {
            setFailed(true);
          }
        }}
        className="h-full w-full object-cover"
      />
    </div>
  );
}

export function AdminHeroSlidesPage() {
  const [slides, setSlides] = useState<HeroSlide[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [brokenSlideIds, setBrokenSlideIds] = useState<Record<string, boolean>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    image_url: '',
    alt_text: '',
    display_order: 1,
    is_active: true,
  });

  const handleSlideFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please select a JPG, PNG, or WebP image file.');
      return;
    }
    setUploading(true);
    try {
      const publicUrl = await uploadAdminImageWithFallback('public-media', file);
      setForm((f) => ({ ...f, image_url: publicUrl }));
      toast.success('Photo uploaded! Click Save to publish it to the slideshow.');
    } catch (err: any) {
      toast.error(err?.message || 'Could not upload photo');
    } finally {
      setUploading(false);
    }
  };

  const loadSlides = async () => {
    setLoadError(null);
    try {
      const res = await lbcApi.getAdminHeroSlides();
      setSlides(res.slides || []);
    } catch (err: any) {
      setLoadError(err.message || 'Failed to load hero slides');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSlides();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setForm({
      image_url: '',
      alt_text: '',
      display_order: slides.length + 1,
      is_active: true,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = form.image_url.trim();
    if (!isSafeImageUrl(url)) {
      toast.error('Please enter a valid image URL starting with https://, http://, or /. Data/base64 URLs are not stored.');
      return;
    }
    setSaving(true);
    try {
      if (editingId) {
        await lbcApi.updateAdminHeroSlide(editingId, { ...form, image_url: url });
        toast.success('Hero slide updated');
      } else {
        await lbcApi.createAdminHeroSlide({ ...form, image_url: url });
        toast.success('Hero slide added to public slideshow');
      }
      await loadSlides();
      setEditingId(null);
      setForm({
        image_url: '',
        alt_text: '',
        display_order: slides.length + 2,
        is_active: true,
      });
    } catch (err: any) {
      toast.error(err.message || 'Could not save hero slide');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (slide: HeroSlide) => {
    setEditingId(slide.id);
    setForm({
      image_url: slide.image_url,
      alt_text: slide.alt_text || '',
      display_order: Number(slide.display_order || 0),
      is_active: slide.is_active !== false,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleActive = async (slide: HeroSlide) => {
    try {
      await lbcApi.updateAdminHeroSlide(slide.id, { is_active: !slide.is_active });
      toast.success(slide.is_active ? 'Slide hidden from homepage' : 'Slide published to homepage');
      await loadSlides();
    } catch (err: any) {
      toast.error(err.message || 'Failed to update slide');
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const swapIdx = index + direction;
    if (swapIdx < 0 || swapIdx >= slides.length) return;
    const current = slides[index];
    const target = slides[swapIdx];
    try {
      await Promise.all([
        lbcApi.updateAdminHeroSlide(current.id, { display_order: target.display_order }),
        lbcApi.updateAdminHeroSlide(target.id, { display_order: current.display_order }),
      ]);
      await loadSlides();
    } catch (err: any) {
      toast.error(err.message || 'Failed to reorder slides');
    }
  };

  const handleDelete = async (slide: HeroSlide) => {
    try {
      await lbcApi.deleteAdminHeroSlide(slide.id);
      toast.success('Hero slide deleted');
      if (editingId === slide.id) resetForm();
      await loadSlides();
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete slide');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#252525]">Hero Slideshow Manager</h1>
        <p className="text-sm text-gray-600 mt-1">
          Manage the full-screen photo slideshow on the public homepage. Only the image URL is saved in the database.
        </p>
      </div>

      {loadError && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">Setup needed in Supabase</p>
          <p className="text-xs mt-1">
            {loadError}. Run <code className="font-mono-num">supabase/migrations/007_hero_slides_and_gallery.sql</code> in your Supabase SQL Editor to create the <code className="font-mono-num">hero_slides</code> table.
          </p>
        </div>
      )}

      {/* Add / Edit Slide Form */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle className="text-lg">
            {editingId ? 'Edit Slideshow Photo' : 'Add Slideshow Photo URL'}
          </CardTitle>
          {editingId && (
            <Button type="button" size="sm" variant="ghost" onClick={resetForm}>
              <X className="h-4 w-4" />
              Cancel Edit
            </Button>
          )}
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-xs font-semibold text-gray-700">Photo Upload or Image URL *</label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#D62828]/30 bg-[#FDF2F2] px-3 py-1.5 text-xs font-semibold text-[#B91C1C] hover:bg-[#FEE2E2] transition-colors">
                    <Upload className="h-3.5 w-3.5" />
                    {uploading ? 'Uploading…' : 'Upload Photo'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={uploading}
                      onChange={handleSlideFileUpload}
                      className="sr-only"
                    />
                  </label>
                </div>
                <Input
                  type="url"
                  required
                  placeholder="https://example.com/photo.jpg"
                  value={form.image_url}
                  onChange={(e) => setForm((f) => ({ ...f, image_url: e.target.value }))}
                />
                <p className="text-[11px] text-gray-500">
                  Best option: click <strong>Upload Photo</strong> so images are automatically compressed and always load fast on every device. Avoid Facebook/Instagram links because they expire.
                </p>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-700">
                  Photo Description / Caption (thin light-red ribbon on photo)
                </label>
                <Textarea
                  rows={2}
                  placeholder="Voluntary blood donation camp in Malangwa, Sarlahi"
                  value={form.alt_text}
                  onChange={(e) => setForm((f) => ({ ...f, alt_text: e.target.value }))}
                />
                <p className="mt-1 text-[11px] text-gray-500">
                  Shown as a small, thin, light-red ribbon with white text at the bottom corner over this photo on the homepage slideshow. Leave blank to show no caption.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-700">Display Order</label>
                  <Input
                    type="number"
                    min={0}
                    value={form.display_order}
                    onChange={(e) => setForm((f) => ({ ...f, display_order: Number(e.target.value || 0) }))}
                  />
                </div>
                <label className="flex items-center gap-2 text-sm text-gray-700 pb-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.is_active}
                    onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
                    className="h-4 w-4 rounded border-gray-300 text-[#D62828]"
                  />
                  Show on public homepage
                </label>
              </div>

              <Button type="submit" disabled={saving}>
                <ImagePlus className="h-4 w-4" />
                {saving ? 'Saving...' : editingId ? 'Update Slide' : 'Add Slide to Slideshow'}
              </Button>
            </div>

            <div className="lg:col-span-5 space-y-2">
              <p className="text-xs font-semibold text-gray-700">Live Preview</p>
              <div className="relative overflow-hidden rounded-lg border border-gray-200 bg-neutral-900">
                <div className="[&>div]:rounded-none [&>div]:border-0">
                  <ImagePreview url={form.image_url} alt={form.alt_text} />
                </div>
                {form.alt_text.trim() && (
                  <div className="pointer-events-none absolute left-2.5 bottom-2.5 max-w-[calc(100%-1.25rem)] rounded bg-[#DC2626]/52 backdrop-blur-[3px] px-2.5 py-0.5 border border-white/20">
                    <p className="text-[11px] font-normal leading-snug text-white line-clamp-1">
                      {form.alt_text.trim()}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Slides List */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Slideshow Photos ({slides.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-gray-500 py-6 text-center">Loading slides...</p>
          ) : slides.length === 0 ? (
            <p className="text-sm text-gray-500 py-8 text-center">
              No slides added yet. Add your first image URL above to customize the homepage slideshow.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {slides.map((slide, idx) => (
                <div
                  key={slide.id}
                  className={`rounded-xl border overflow-hidden flex flex-col bg-white ${
                    slide.is_active ? 'border-gray-200' : 'border-dashed border-gray-300 opacity-75'
                  }`}
                >
                  <div className="aspect-[16/9] bg-gray-100 overflow-hidden relative">
                    {brokenSlideIds[slide.id] ? (
                      <div className="flex h-full w-full flex-col items-center justify-center bg-red-50 px-4 text-center text-xs text-[#A4161A]">
                        <p className="font-semibold">This photo link is broken or expired</p>
                        <p className="mt-1 text-[11px] text-[#7F1D1D]">
                          {diagnoseImageUrl(slide.image_url) || 'Click Edit and upload this photo directly to fix it.'}
                        </p>
                      </div>
                    ) : (
                      <img
                        src={resolveDirectImageUrl(slide.image_url)}
                        alt={slide.alt_text || 'Hero slide'}
                        referrerPolicy="no-referrer"
                        onLoad={() => setBrokenSlideIds((prev) => (prev[slide.id] ? { ...prev, [slide.id]: false } : prev))}
                        onError={() => setBrokenSlideIds((prev) => ({ ...prev, [slide.id]: true }))}
                        className="h-full w-full object-cover"
                      />
                    )}
                    <span className="absolute top-2 left-2 rounded bg-black/70 px-2 py-0.5 text-[11px] font-bold text-white">
                      #{slide.display_order}
                    </span>
                    <span
                      className={`absolute top-2 right-2 rounded px-2 py-0.5 text-[11px] font-bold ${
                        brokenSlideIds[slide.id]
                          ? 'bg-[#B91C1C] text-white'
                          : slide.is_active
                            ? 'bg-emerald-600 text-white'
                            : 'bg-gray-600 text-white'
                      }`}
                    >
                      {brokenSlideIds[slide.id] ? 'Broken Link' : slide.is_active ? 'Active' : 'Hidden'}
                    </span>
                    {slide.alt_text?.trim() && !brokenSlideIds[slide.id] && (
                      <div className="pointer-events-none absolute left-2 bottom-2 max-w-[calc(100%-1rem)] rounded bg-[#DC2626]/52 backdrop-blur-[3px] px-2 py-0.5 border border-white/20">
                        <p className="text-[11px] font-normal leading-snug text-white line-clamp-1">
                          {slide.alt_text.trim()}
                        </p>
                      </div>
                    )}
                  </div>
                  <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-[#252525] line-clamp-1">
                        {slide.alt_text?.trim() || 'No description (click Edit to add)'}
                      </p>
                      <a
                        href={isSafeImageUrl(slide.image_url) ? slide.image_url : '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-[#D62828] max-w-full"
                      >
                        <span className="truncate">{slide.image_url}</span>
                        <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-gray-100">
                      <Button size="sm" variant="outline" onClick={() => handleMove(idx, -1)} disabled={idx === 0} aria-label="Move up">
                        <ArrowUp className="h-3.5 w-3.5" />
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => handleMove(idx, 1)} disabled={idx === slides.length - 1} aria-label="Move down">
                        <ArrowDown className="h-3.5 w-3.5" />
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => handleToggleActive(slide)}>
                        {slide.is_active ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        {slide.is_active ? 'Hide' : 'Show'}
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => handleEdit(slide)}>
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                      <Button size="sm" variant="ghost" className="text-[#A4161A] ml-auto" onClick={() => handleDelete(slide)}>
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export function AdminGalleryPage() {
  const [photos, setPhotos] = useState<GalleryPhoto[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [photoSourceMode, setPhotoSourceMode] = useState<'upload' | 'url'>('upload');
  const [filterCategory, setFilterCategory] = useState('All');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: '',
    category: 'Community Drives',
    image_url: '',
    caption: '',
    display_order: 1,
    is_published: true,
  });

  const loadPhotos = async () => {
    setLoadError(null);
    try {
      const res = await lbcApi.getAdminGallery();
      setPhotos(res.photos || []);
    } catch (err: any) {
      setLoadError(err.message || 'Failed to load gallery photos');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPhotos();
  }, []);

  const categories = useMemo(() => {
    const set = new Set<string>(['All']);
    for (const p of photos) {
      if (p.category) set.add(p.category);
    }
    return Array.from(set);
  }, [photos]);

  const filtered = useMemo(() => {
    if (filterCategory === 'All') return photos;
    return photos.filter((p) => p.category === filterCategory);
  }, [photos, filterCategory]);

  const resetForm = () => {
    setEditingId(null);
    setForm({
      title: '',
      category: 'Community Drives',
      image_url: '',
      caption: '',
      display_order: photos.length + 1,
      is_published: true,
    });
  };

  const handleDirectUpload = async (file?: File) => {
    if (!file) return;
    const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
    if (!allowedTypes.has(file.type)) {
      toast.error('Please upload a JPG, PNG, or WebP image file.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast.error('Image file must be under 8 MB.');
      return;
    }
    setUploading(true);
    try {
      const url = await uploadAdminImageWithFallback('gallery-images', file);
      setForm((f) => ({
        ...f,
        image_url: url,
        title: f.title.trim() ? f.title : file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim(),
      }));
      toast.success('Photo uploaded — review details and click Add to Gallery to publish.');
    } catch (err: any) {
      toast.error(err.message || 'Direct upload failed. You can also switch to Paste Image URL.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = form.image_url.trim();
    if (!form.title.trim()) {
      toast.error('Please enter a title for the photo.');
      return;
    }
    if (!isSafeImageUrl(url)) {
      toast.error('Please upload a photo or enter a valid image URL starting with https://, http://, or /.');
      return;
    }
    setSaving(true);
    try {
      if (editingId) {
        await lbcApi.updateAdminGalleryPhoto(editingId, { ...form, image_url: url });
        toast.success('Gallery photo updated');
      } else {
        await lbcApi.createAdminGalleryPhoto({ ...form, image_url: url });
        toast.success('Photo added to public gallery');
      }
      await loadPhotos();
      setEditingId(null);
      setForm({
        title: '',
        category: form.category || 'Community Drives',
        image_url: '',
        caption: '',
        display_order: photos.length + 2,
        is_published: true,
      });
    } catch (err: any) {
      toast.error(err.message || 'Could not save gallery photo');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (photo: GalleryPhoto) => {
    setEditingId(photo.id);
    setPhotoSourceMode(photo.image_url.startsWith('/api/files/') ? 'upload' : 'url');
    setForm({
      title: photo.title,
      category: photo.category || 'Community Drives',
      image_url: photo.image_url,
      caption: photo.caption || '',
      display_order: Number(photo.display_order || 0),
      is_published: photo.is_published !== false,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTogglePublished = async (photo: GalleryPhoto) => {
    try {
      await lbcApi.updateAdminGalleryPhoto(photo.id, { is_published: !photo.is_published });
      toast.success(photo.is_published ? 'Photo hidden from public gallery' : 'Photo published');
      await loadPhotos();
    } catch (err: any) {
      toast.error(err.message || 'Failed to update status');
    }
  };

  const handleDelete = async (photo: GalleryPhoto) => {
    try {
      await lbcApi.deleteAdminGalleryPhoto(photo.id);
      toast.success('Photo deleted from gallery');
      if (editingId === photo.id) resetForm();
      await loadPhotos();
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete photo');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#252525]">Photo Gallery Collection</h1>
          <p className="text-sm text-gray-600 mt-1">
            Add and organize photos for the public <strong>/gallery</strong> page by uploading directly from your device or pasting an image URL.
          </p>
        </div>
        <Button asChild size="sm" variant="outline">
          <a href="/gallery" target="_blank" rel="noopener noreferrer">
            <ExternalLink className="h-3.5 w-3.5" />
            Open Public Gallery
          </a>
        </Button>
      </div>

      {loadError && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">Setup needed in Supabase</p>
          <p className="text-xs mt-1">
            {loadError}. Run <code className="font-mono-num">supabase/migrations/007_hero_slides_and_gallery.sql</code> in your Supabase SQL Editor to create the <code className="font-mono-num">gallery_photos</code> table.
          </p>
        </div>
      )}

      {/* Add / Edit Photo Form */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle className="text-lg">
            {editingId ? 'Edit Gallery Photo' : 'Add Photo to Collection'}
          </CardTitle>
          {editingId && (
            <Button type="button" size="sm" variant="ghost" onClick={resetForm}>
              <X className="h-4 w-4" />
              Cancel Edit
            </Button>
          )}
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-700">Title *</label>
                  <Input
                    required
                    placeholder="Malangwa Youth Blood Drive"
                    value={form.title}
                    onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-700">Category / Album</label>
                  <Input
                    list="lbc-gallery-categories"
                    placeholder="Community Drives"
                    value={form.category}
                    onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                  />
                  <datalist id="lbc-gallery-categories">
                    {GALLERY_CATEGORY_PRESETS.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-xs font-semibold text-gray-700">Photo Source *</label>
                  <div className="inline-flex rounded-lg bg-gray-100 p-0.5">
                    <button
                      type="button"
                      onClick={() => setPhotoSourceMode('upload')}
                      className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        photoSourceMode === 'upload'
                          ? 'bg-white text-[#1F242D] shadow-xs'
                          : 'text-gray-600 hover:text-[#1F242D]'
                      }`}
                    >
                      Direct Upload
                    </button>
                    <button
                      type="button"
                      onClick={() => setPhotoSourceMode('url')}
                      className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        photoSourceMode === 'url'
                          ? 'bg-white text-[#1F242D] shadow-xs'
                          : 'text-gray-600 hover:text-[#1F242D]'
                      }`}
                    >
                      Image URL
                    </button>
                  </div>
                </div>

                {photoSourceMode === 'upload' ? (
                  <div className="space-y-2">
                    <label
                      className={`flex flex-col items-center justify-center rounded-xl border border-dashed px-4 py-5 text-center transition-colors cursor-pointer ${
                        uploading
                          ? 'border-gray-300 bg-gray-50 cursor-wait'
                          : 'border-gray-300 bg-gray-50/70 hover:border-[#D62828]/60 hover:bg-red-50/30'
                      }`}
                    >
                      <Upload className="h-5 w-5 text-[#D62828] mb-1.5" />
                      <span className="text-sm font-semibold text-[#1F242D]">
                        {uploading ? 'Uploading photo...' : 'Click to choose a photo from your device'}
                      </span>
                      <span className="text-xs text-gray-500 mt-0.5">
                        JPG, PNG, or WebP · Max 8 MB
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        disabled={uploading}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          void handleDirectUpload(file);
                        }}
                      />
                    </label>
                    {form.image_url && (
                      <div className="flex items-center justify-between gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs">
                        <span className="truncate text-gray-600">{form.image_url}</span>
                        <button
                          type="button"
                          onClick={() => setForm((f) => ({ ...f, image_url: '' }))}
                          className="shrink-0 font-semibold text-[#A4161A] hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div>
                    <Input
                      type="text"
                      placeholder="https://example.com/gallery-photo.jpg or /path/photo.jpg"
                      value={form.image_url}
                      onChange={(e) => setForm((f) => ({ ...f, image_url: e.target.value }))}
                    />
                    <p className="mt-1 text-[11px] text-gray-500">
                      Paste a direct public image URL (https://...) or a previously uploaded image path (/...).
                    </p>
                  </div>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-700">Caption (Optional)</label>
                <Textarea
                  placeholder="Brief description of the event or moment..."
                  value={form.caption}
                  onChange={(e) => setForm((f) => ({ ...f, caption: e.target.value }))}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-700">Display Order</label>
                  <Input
                    type="number"
                    min={0}
                    value={form.display_order}
                    onChange={(e) => setForm((f) => ({ ...f, display_order: Number(e.target.value || 0) }))}
                  />
                </div>
                <label className="flex items-center gap-2 text-sm text-gray-700 pb-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.is_published}
                    onChange={(e) => setForm((f) => ({ ...f, is_published: e.target.checked }))}
                    className="h-4 w-4 rounded border-gray-300 text-[#D62828]"
                  />
                  Publish on public gallery
                </label>
              </div>

              <Button type="submit" disabled={saving || uploading}>
                <Images className="h-4 w-4" />
                {saving ? 'Saving...' : uploading ? 'Uploading...' : editingId ? 'Update Photo' : 'Add to Gallery'}
              </Button>
            </div>

            <div className="lg:col-span-5 space-y-2">
              <p className="text-xs font-semibold text-gray-700">Live Preview</p>
              <ImagePreview url={form.image_url} alt={form.title} />
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Gallery Grid */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 space-y-0">
          <CardTitle className="text-lg">Collection ({filtered.length})</CardTitle>
          {categories.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFilterCategory(cat)}
                  className={`rounded-md px-3 py-1 text-xs font-semibold cursor-pointer ${
                    filterCategory === cat
                      ? 'bg-[#D62828] text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-gray-500 py-6 text-center">Loading gallery...</p>
          ) : filtered.length === 0 ? (
            <p className="text-sm text-gray-500 py-8 text-center">
              No photos in this collection yet. Add your first photo URL above.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filtered.map((photo) => (
                <div
                  key={photo.id}
                  className={`rounded-xl border overflow-hidden flex flex-col bg-white ${
                    photo.is_published ? 'border-gray-200' : 'border-dashed border-gray-300 opacity-75'
                  }`}
                >
                  <div className="aspect-[4/3] bg-gray-100 overflow-hidden relative">
                    <img
                      src={photo.image_url}
                      alt={photo.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute top-2 left-2 rounded bg-black/70 px-2 py-0.5 text-[11px] font-bold text-white">
                      #{photo.display_order}
                    </span>
                    <span
                      className={`absolute top-2 right-2 rounded px-2 py-0.5 text-[11px] font-bold ${
                        photo.is_published ? 'bg-emerald-600 text-white' : 'bg-gray-600 text-white'
                      }`}
                    >
                      {photo.is_published ? 'Published' : 'Hidden'}
                    </span>
                  </div>
                  <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-[#D62828]">{photo.category}</p>
                      <p className="text-sm font-bold text-[#252525] line-clamp-1">{photo.title}</p>
                      {photo.caption && (
                        <p className="text-xs text-gray-600 line-clamp-2">{photo.caption}</p>
                      )}
                      <a
                        href={isSafeImageUrl(photo.image_url) ? photo.image_url : '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-gray-500 hover:text-[#D62828] max-w-full"
                      >
                        <span className="truncate">{photo.image_url}</span>
                        <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-gray-100">
                      <Button size="sm" variant="outline" onClick={() => handleTogglePublished(photo)}>
                        {photo.is_published ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        {photo.is_published ? 'Hide' : 'Publish'}
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => handleEdit(photo)}>
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                      <Button size="sm" variant="ghost" className="text-[#A4161A] ml-auto" onClick={() => handleDelete(photo)}>
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

const EXPLORE_PORTAL_CARD_DEFS: Array<{
  route: string;
  label: string;
  description: string;
}> = [
  {
    route: '/donors',
    label: 'Find Donors',
    description: 'Primary wide card linking to the blood donor directory and emergency request form.',
  },
  {
    route: '/donor-register',
    label: 'Become a Donor',
    description: 'Voluntary donor registration card.',
  },
  {
    route: '/hospitals',
    label: 'Hospitals, Blood Banks & Red Cross',
    description: 'Verified Nepal hospitals, blood banks, and NRCS Red Cross directory card.',
  },
  {
    route: '/ambulances',
    label: 'Emergency Ambulances',
    description: '24/7 ambulance contact directory card.',
  },
  {
    route: '/campaigns',
    label: 'Blood Drives & Campaigns',
    description: 'Upcoming and completed donation camps card.',
  },
  {
    route: '/gallery',
    label: 'Photo Gallery',
    description: 'Community photo collection card.',
  },
  {
    route: '/fundraising',
    label: 'Fundraising & Support',
    description: 'Donations and verified patient assistance card.',
  },
  {
    route: '/blogs',
    label: 'Awareness & Health Blogs',
    description: 'Health articles and donation awareness card.',
  },
];

export function AdminPortalImagesPage() {
  const [images, setImages] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingRoute, setUploadingRoute] = useState<string | null>(null);

  useEffect(() => {
    lbcApi
      .getPortalCardImages()
      .then((res) => setImages(res.images || {}))
      .catch((err: any) => toast.error(err.message || 'Failed to load portal card photos'))
      .finally(() => setLoading(false));
  }, []);

  const handleUpload = async (route: string, file?: File) => {
    if (!file) return;
    const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
    if (!allowedTypes.has(file.type)) {
      toast.error('Please select a valid image file (JPG, PNG, or WebP).');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      toast.error('Image file must be under 6 MB.');
      return;
    }
    setUploadingRoute(route);
    try {
      const url = await uploadAdminImageWithFallback('public-media', file);
      setImages((prev) => ({ ...prev, [route]: url }));
      toast.success('Photo uploaded — click Save All Changes to publish.');
    } catch (err: any) {
      toast.error(err.message || 'Failed to upload image. You can also paste a public image URL directly.');
    } finally {
      setUploadingRoute(null);
    }
  };

  const handleSaveAll = async () => {
    const cleaned: Record<string, string> = {};
    for (const def of EXPLORE_PORTAL_CARD_DEFS) {
      const val = String(images[def.route] || '').trim();
      if (!val) continue;
      if (!isSafeImageUrl(val)) {
        toast.error(`Invalid image URL for "${def.label}". Use https://, http://, or a local /path.`);
        return;
      }
      cleaned[def.route] = val;
    }
    setSaving(true);
    try {
      const res = await lbcApi.updatePortalCardImages(cleaned);
      setImages(res.images || cleaned);
      toast.success('Explore Portal card photos updated on the homepage.');
    } catch (err: any) {
      toast.error(err.message || 'Failed to save portal card photos.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#252525]">Explore Portal Photos</h1>
          <p className="text-sm text-gray-600 mt-1">
            Change the photo displayed on each of the 8 cards in &ldquo;Everything You Need, One Click Away&rdquo; on the public homepage.
          </p>
        </div>
        <Button onClick={handleSaveAll} disabled={saving || loading}>
          <Save className="h-4 w-4" />
          {saving ? 'Saving...' : 'Save All Changes'}
        </Button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-64 rounded-xl bg-gray-100 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {EXPLORE_PORTAL_CARD_DEFS.map((def) => {
            const customUrl = String(images[def.route] || '').trim();
            const previewUrl = customUrl && isSafeImageUrl(customUrl) ? customUrl : '';
            const isUploading = uploadingRoute === def.route;
            return (
              <Card key={def.route}>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-base">{def.label}</CardTitle>
                    <span className="text-xs font-mono text-gray-500">{def.route}</span>
                  </div>
                  <p className="text-xs text-gray-500">{def.description}</p>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="aspect-[16/9] w-full overflow-hidden rounded-lg border border-gray-200 bg-gray-50 flex items-center justify-center">
                    {previewUrl ? (
                      <img
                        src={previewUrl}
                        alt={def.label}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center gap-1.5 text-gray-400 text-xs p-4 text-center">
                        <ImagePlus className="h-6 w-6" />
                        <span>No custom photo uploaded yet</span>
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-gray-700 block">
                      Custom Image URL
                    </label>
                    <Input
                      placeholder="https://example.com/photo.jpg"
                      value={customUrl}
                      onChange={(e) =>
                        setImages((prev) => ({
                          ...prev,
                          [def.route]: e.target.value,
                        }))
                      }
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <label className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer">
                      <Upload className="h-3.5 w-3.5" />
                      {isUploading ? 'Uploading...' : 'Upload Photo'}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        disabled={isUploading}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          void handleUpload(def.route, file);
                        }}
                      />
                    </label>

                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={!customUrl}
                      onClick={() =>
                        setImages((prev) => {
                          const next = { ...prev };
                          delete next[def.route];
                          return next;
                        })
                      }
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reset to Default
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
