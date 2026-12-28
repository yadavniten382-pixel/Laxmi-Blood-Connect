import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Images, X } from 'lucide-react';
import { useLanguage } from '@/src/context/LanguageContext';
import { lbcApi } from '@/src/services/api';
import { AutoHorizontalSlider } from '@/src/components/common/AutoHorizontalSlider';
import { isSafeImageUrl } from '@/src/lib/utils';
import { resolveDirectImageUrl } from '@/src/lib/imageOptimize';
import type { GalleryPhoto } from '@/src/types/lbc';

export function GalleryPage() {
  const { t } = useLanguage();
  const [photos, setPhotos] = useState<GalleryPhoto[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  useEffect(() => {
    lbcApi
      .getGalleryPhotos()
      .then((res) => {
        setPhotos((res.photos || []).filter((p) => isSafeImageUrl(p.image_url)));
      })
      .finally(() => setLoading(false));
  }, []);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const p of photos) {
      if (p.category) set.add(p.category);
    }
    return ['All', ...Array.from(set)];
  }, [photos]);

  const filtered = useMemo(() => {
    if (activeCategory === 'All') return photos;
    return photos.filter((p) => p.category === activeCategory);
  }, [photos, activeCategory]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      if (e.key === 'ArrowRight') {
        setLightboxIndex((prev) => (prev === null ? null : (prev + 1) % filtered.length));
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIndex((prev) => (prev === null ? null : (prev - 1 + filtered.length) % filtered.length));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIndex, filtered.length]);

  const activePhoto = lightboxIndex !== null ? filtered[lightboxIndex] : null;

  return (
    <div className="min-h-[70vh]">
      {/* Page Header */}
      <section className="bg-white border-b border-gray-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 sm:py-14 space-y-3">
          <p className="text-sm font-bold text-[#D62828]">{t('gallery.eyebrow')}</p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F242D] tracking-tight">
            {t('gallery.title')}
          </h1>
          <p className="text-base sm:text-lg text-gray-600 max-w-2xl leading-relaxed">
            {t('gallery.subtitle')}
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        {/* Category Filter Tabs */}
        {categories.length > 1 && (
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter gallery by category">
            {categories.map((cat) => {
              const isSelected = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => {
                    setActiveCategory(cat);
                    setLightboxIndex(null);
                  }}
                  className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#D62828] text-white'
                      : 'bg-white border border-gray-200 text-gray-700 hover:border-[#D62828]/50 hover:text-[#D62828]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        )}

        {/* Loading State */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="rounded-xl border border-gray-200 bg-white overflow-hidden animate-pulse">
                <div className="aspect-[4/3] bg-gray-200" />
                <div className="p-4 space-y-2">
                  <div className="h-4 w-2/3 bg-gray-200 rounded" />
                  <div className="h-3 w-1/3 bg-gray-100 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-300 bg-white py-20 px-6 text-center space-y-3">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-[#D62828]">
              <Images className="h-7 w-7" />
            </div>
            <h2 className="font-display text-xl font-bold text-[#252525]">No Photos Yet</h2>
            <p className="text-sm text-gray-600 max-w-md mx-auto">
              Our photo collection will appear here as soon as administrators publish photos from the Developer Console.
            </p>
          </div>
        ) : (
          <AutoHorizontalSlider
            ariaLabel="Photo gallery slideshow"
            speedPxPerSec={30}
            resumeDelayMs={2000}
            paused={lightboxIndex !== null}
            gapClassName="gap-5"
            hintText="Drag or swipe left/right to browse photos • Click any photo to enlarge"
          >
            {filtered.map((photo, idx) => (
              <button
                key={photo.id}
                type="button"
                onClick={() => setLightboxIndex(idx)}
                className="group text-left rounded-xl border border-gray-200 bg-white overflow-hidden shadow-xs hover:border-[#D62828]/50 transition-colors cursor-pointer flex flex-col w-[270px] sm:w-[320px] shrink-0"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-gray-100">
                  <img
                    src={resolveDirectImageUrl(photo.image_url)}
                    alt={photo.title}
                    loading="lazy"
                    draggable={false}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 pointer-events-none"
                  />
                </div>
                <div className="p-4 space-y-1 flex-1">
                  <p className="text-xs font-semibold text-[#D62828]">{photo.category}</p>
                  <h2 className="font-display text-base font-bold text-[#252525] leading-snug line-clamp-1">
                    {photo.title}
                  </h2>
                  {photo.caption && (
                    <p className="text-sm text-gray-600 line-clamp-2 leading-relaxed">{photo.caption}</p>
                  )}
                </div>
              </button>
            ))}
          </AutoHorizontalSlider>
        )}
      </div>

      {/* Lightbox Modal */}
      {activePhoto && lightboxIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activePhoto.title}
          className="fixed inset-0 z-50 bg-black/90 flex flex-col items-center justify-center p-4 sm:p-8"
          onClick={() => setLightboxIndex(null)}
        >
          <button
            type="button"
            aria-label="Close photo viewer"
            onClick={() => setLightboxIndex(null)}
            className="absolute top-4 right-4 rounded-full bg-white/15 p-2.5 text-white hover:bg-white/25 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>

          {filtered.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous photo"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIndex((lightboxIndex - 1 + filtered.length) % filtered.length);
                }}
                className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 rounded-full bg-white/15 p-2.5 text-white hover:bg-white/25 transition-colors cursor-pointer"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
              <button
                type="button"
                aria-label="Next photo"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIndex((lightboxIndex + 1) % filtered.length);
                }}
                className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 rounded-full bg-white/15 p-2.5 text-white hover:bg-white/25 transition-colors cursor-pointer"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
            </>
          )}

          <div
            className="max-w-5xl w-full flex flex-col items-center gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={activePhoto.image_url}
              alt={activePhoto.title}
              referrerPolicy="no-referrer"
              className="max-h-[72vh] w-auto rounded-lg object-contain bg-black"
            />
            <div className="text-center text-white space-y-1 max-w-2xl">
              <p className="text-xs font-semibold text-red-300">
                {activePhoto.category} &middot; {lightboxIndex + 1} / {filtered.length}
              </p>
              <h3 className="font-display text-lg font-bold">{activePhoto.title}</h3>
              {activePhoto.caption && (
                <p className="text-sm text-gray-300 leading-relaxed">{activePhoto.caption}</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
