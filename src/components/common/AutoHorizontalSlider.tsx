import { useEffect, useRef, type ReactNode } from 'react';

interface AutoHorizontalSliderProps {
  children: ReactNode[];
  ariaLabel: string;
  speedPxPerSec?: number;
  resumeDelayMs?: number;
  paused?: boolean;
  gapClassName?: string;
  className?: string;
  hintText?: string;
}

const DRAG_CLICK_THRESHOLD_PX = 6;

export function AutoHorizontalSlider({
  children,
  ariaLabel,
  speedPxPerSec = 30,
  resumeDelayMs = 2000,
  paused: externalPaused = false,
  gapClassName = 'gap-5',
  className = '',
  hintText = 'Drag or swipe left/right to browse • Click any item to view details',
}: AutoHorizontalSliderProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);

  const isHoveringRef = useRef(false);
  const isPointerDownRef = useRef(false);
  const isCapturedRef = useRef(false);
  const didDragRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragStartScrollLeftRef = useRef(0);
  const resumeAtRef = useRef(0);
  const scrollFloatRef = useRef(0);
  const externalPausedRef = useRef(externalPaused);
  externalPausedRef.current = externalPaused;

  const shouldDuplicate = children.length > 1;
  const displayItems = shouldDuplicate ? [...children, ...children] : children;

  useEffect(() => {
    const scroller = scrollerRef.current;
    const track = trackRef.current;
    if (!scroller || !track || children.length <= 1) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let lastTime = performance.now();
    scrollFloatRef.current = scroller.scrollLeft;

    const wrapScroll = () => {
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
        externalPausedRef.current ||
        isHoveringRef.current ||
        isPointerDownRef.current ||
        now < resumeAtRef.current;

      if (!paused) {
        const halfWidth = track.scrollWidth / 2;
        if (halfWidth > scroller.clientWidth) {
          scrollFloatRef.current += speedPxPerSec * dt;
          if (scrollFloatRef.current >= halfWidth) {
            scrollFloatRef.current -= halfWidth;
          }
          scroller.scrollLeft = scrollFloatRef.current;
        }
      } else {
        scrollFloatRef.current = scroller.scrollLeft;
        wrapScroll();
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [children.length, speedPxPerSec]);

  const scheduleResume = (delayMs = resumeDelayMs) => {
    resumeAtRef.current = performance.now() + delayMs;
  };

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

    const halfWidth = shouldDuplicate ? track.scrollWidth / 2 : 0;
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

  if (children.length === 0) return null;

  return (
    <div className={`space-y-2 ${className}`}>
      <div
        ref={scrollerRef}
        aria-label={ariaLabel}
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
        onWheel={() => scheduleResume()}
        onScroll={() => {
          const scroller = scrollerRef.current;
          const track = trackRef.current;
          if (!scroller || !track) return;
          if (isHoveringRef.current || isPointerDownRef.current || performance.now() < resumeAtRef.current) {
            scrollFloatRef.current = scroller.scrollLeft;
            if (shouldDuplicate) {
              const halfWidth = track.scrollWidth / 2;
              if (halfWidth > 0 && scroller.scrollLeft >= halfWidth) {
                scroller.scrollLeft -= halfWidth;
                scrollFloatRef.current = scroller.scrollLeft;
              }
            }
          }
        }}
        onClickCapture={(e) => {
          if (didDragRef.current) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
        onDragStart={(e) => e.preventDefault()}
        className="w-full overflow-x-auto pb-2 select-none cursor-grab active:cursor-grabbing touch-pan-x [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <div ref={trackRef} className={`flex w-max items-stretch ${gapClassName} px-1`}>
          {displayItems.map((item, idx) => (
            <div key={idx} className="shrink-0 flex">
              {item}
            </div>
          ))}
        </div>
      </div>
      {children.length > 1 && hintText && (
        <p className="text-center text-[11px] text-gray-500">{hintText}</p>
      )}
    </div>
  );
}
