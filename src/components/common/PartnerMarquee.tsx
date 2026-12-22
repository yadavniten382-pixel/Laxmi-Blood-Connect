import { useEffect, useRef } from 'react';
import { FileText } from 'lucide-react';
import { isSafeHttpUrl } from '@/src/lib/utils';
import type { PartnerOrganization } from '@/src/types/lbc';

interface PartnerMarqueeProps {
  partners: PartnerOrganization[];
  onSelectPartner: (partner: PartnerOrganization) => void;
  containerClassName?: string;
}

const AUTO_SCROLL_SPEED_PX_PER_SEC = 28;
const RESUME_DELAY_MS = 1800;
const DRAG_CLICK_THRESHOLD_PX = 6;

function getPartnerInitials(name: string): string {
  return String(name || '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
}

export function PartnerMarquee({
  partners,
  onSelectPartner,
  containerClassName = 'bg-white/94',
}: PartnerMarqueeProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);

  const isHoveringRef = useRef(false);
  const isPointerDownRef = useRef(false);
  const didDragRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragStartScrollLeftRef = useRef(0);
  const resumeAtRef = useRef(0);
  const scrollFloatRef = useRef(0);

  const basePartners =
    partners.length > 0 && partners.length < 6
      ? [...partners, ...partners, ...partners]
      : partners;
  const marqueePartners = [...basePartners, ...basePartners];

  useEffect(() => {
    const scroller = scrollerRef.current;
    const track = trackRef.current;
    if (!scroller || !track || marqueePartners.length === 0) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let lastTime = performance.now();
    scrollFloatRef.current = scroller.scrollLeft;

    const wrapScrollPosition = () => {
      const halfWidth = track.scrollWidth / 2;
      if (halfWidth <= 0) return;
      if (scroller.scrollLeft >= halfWidth) {
        scroller.scrollLeft -= halfWidth;
        scrollFloatRef.current = scroller.scrollLeft;
      } else if (scroller.scrollLeft <= 0 && (isPointerDownRef.current || scrollFloatRef.current < 0)) {
        scroller.scrollLeft += halfWidth;
        scrollFloatRef.current = scroller.scrollLeft;
      }
    };

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const paused =
        prefersReducedMotion ||
        isHoveringRef.current ||
        isPointerDownRef.current ||
        now < resumeAtRef.current;

      if (!paused) {
        const halfWidth = track.scrollWidth / 2;
        if (halfWidth > scroller.clientWidth) {
          scrollFloatRef.current += AUTO_SCROLL_SPEED_PX_PER_SEC * dt;
          if (scrollFloatRef.current >= halfWidth) {
            scrollFloatRef.current -= halfWidth;
          }
          scroller.scrollLeft = scrollFloatRef.current;
        }
      } else {
        scrollFloatRef.current = scroller.scrollLeft;
        wrapScrollPosition();
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [marqueePartners.length]);

  const scheduleResume = (delayMs = RESUME_DELAY_MS) => {
    resumeAtRef.current = performance.now() + delayMs;
  };

  const isCapturedRef = useRef(false);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const scroller = scrollerRef.current;
    if (!scroller) return;

    didDragRef.current = false;
    isCapturedRef.current = false;

    if (e.pointerType === 'mouse' && e.button === 0) {
      isPointerDownRef.current = true;
      dragStartXRef.current = e.clientX;
      dragStartScrollLeftRef.current = scroller.scrollLeft;
      scheduleResume();
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isPointerDownRef.current || e.pointerType !== 'mouse') return;
    const scroller = scrollerRef.current;
    const track = trackRef.current;
    if (!scroller || !track) return;

    const deltaX = e.clientX - dragStartXRef.current;
    if (!didDragRef.current && Math.abs(deltaX) > DRAG_CLICK_THRESHOLD_PX) {
      didDragRef.current = true;
      if (!isCapturedRef.current) {
        isCapturedRef.current = true;
        scroller.setPointerCapture?.(e.pointerId);
      }
    }
    if (!didDragRef.current) return;

    const halfWidth = track.scrollWidth / 2;
    let nextScroll = dragStartScrollLeftRef.current - deltaX;
    if (halfWidth > 0) {
      if (nextScroll < 0) {
        nextScroll += halfWidth;
        dragStartScrollLeftRef.current += halfWidth;
      } else if (nextScroll >= halfWidth) {
        nextScroll -= halfWidth;
        dragStartScrollLeftRef.current -= halfWidth;
      }
    }
    scroller.scrollLeft = nextScroll;
    scrollFloatRef.current = nextScroll;
    scheduleResume();
  };

  const endMouseDrag = (e?: React.PointerEvent<HTMLDivElement>) => {
    if (!isPointerDownRef.current) return;
    isPointerDownRef.current = false;
    const scroller = scrollerRef.current;
    if (scroller && e && isCapturedRef.current) {
      try {
        scroller.releasePointerCapture?.(e.pointerId);
      } catch {
        // Ignore if capture was already released
      }
    }
    isCapturedRef.current = false;
    scheduleResume();
    if (didDragRef.current) {
      window.setTimeout(() => {
        didDragRef.current = false;
      }, 60);
    }
  };

  if (marqueePartners.length === 0) return null;

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-gray-200/90 py-10 shadow-xs ${containerClassName}`}
    >
      <div
        ref={scrollerRef}
        aria-label="Partner organizations slideshow"
        onMouseEnter={() => {
          isHoveringRef.current = true;
        }}
        onMouseLeave={() => {
          isHoveringRef.current = false;
          endMouseDrag();
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endMouseDrag}
        onPointerCancel={endMouseDrag}
        onTouchStart={() => {
          isHoveringRef.current = true;
          scheduleResume();
        }}
        onTouchEnd={() => {
          isHoveringRef.current = false;
          scheduleResume();
        }}
        onWheel={() => {
          scheduleResume();
        }}
        onScroll={() => {
          const scroller = scrollerRef.current;
          const track = trackRef.current;
          if (!scroller || !track) return;
          if (isHoveringRef.current || isPointerDownRef.current || performance.now() < resumeAtRef.current) {
            scrollFloatRef.current = scroller.scrollLeft;
            const halfWidth = track.scrollWidth / 2;
            if (halfWidth > 0 && scroller.scrollLeft >= halfWidth) {
              scroller.scrollLeft -= halfWidth;
              scrollFloatRef.current = scroller.scrollLeft;
            }
          }
        }}
        onDragStart={(e) => e.preventDefault()}
        className="w-full overflow-x-auto select-none cursor-grab active:cursor-grabbing touch-pan-x [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <div ref={trackRef} className="flex w-max items-center gap-12 px-6">
          {marqueePartners.map((partner, idx) => {
            const isPdfLogo = Boolean(partner.logo_url && /\.pdf(\?|$)/i.test(partner.logo_url));
            const hasWebsite = isSafeHttpUrl(partner.website);
            const cardInner = (
              <div className="flex flex-col items-center text-center w-48 shrink-0 group">
                <div className="h-24 w-24 rounded-full border-2 border-[#D62828]/25 bg-white shadow-sm overflow-hidden flex items-center justify-center p-2.5 transition-transform group-hover:scale-105">
                  {partner.logo_url && !isPdfLogo ? (
                    <img
                      src={partner.logo_url}
                      alt={partner.name}
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                      referrerPolicy="no-referrer"
                      className="max-h-full max-w-full h-auto w-auto object-contain pointer-events-none"
                    />
                  ) : isPdfLogo ? (
                    <div className="flex flex-col items-center justify-center text-[#A4161A]">
                      <FileText className="h-7 w-7" />
                      <span className="text-[9px] font-bold uppercase mt-0.5">PDF</span>
                    </div>
                  ) : (
                    <span className="font-display text-xl font-extrabold text-[#A4161A]">
                      {getPartnerInitials(partner.name)}
                    </span>
                  )}
                </div>
                <p className="mt-3 font-display text-base font-bold text-[#1F242D] line-clamp-2">
                  {partner.name}
                </p>
                <p className="text-xs font-medium text-gray-500 mt-1 line-clamp-1">
                  {partner.partnership_category}
                </p>
              </div>
            );

            return hasWebsite ? (
              <button
                key={`${partner.id}-${idx}`}
                type="button"
                onClick={(e) => {
                  if (didDragRef.current) {
                    e.preventDefault();
                    e.stopPropagation();
                    return;
                  }
                  onSelectPartner(partner);
                }}
                title={`Visit ${partner.name}`}
                className="cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D62828] rounded-xl"
              >
                {cardInner}
              </button>
            ) : (
              <div key={`${partner.id}-${idx}`} title={partner.description}>
                {cardInner}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
