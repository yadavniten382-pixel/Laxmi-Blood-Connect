import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Ambulance,
  ArrowRight,
  BookOpen,
  Building2,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Droplet,
  ExternalLink,
  HandHeart,
  Images,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/src/components/ui/dialog';
import { Reveal, useCountUp } from '@/src/components/common/Reveal';
import { PartnerMarquee } from '@/src/components/common/PartnerMarquee';
import { CommunityVoiceSection } from '@/src/components/common/CommunityVoiceSection';
import { useAuth } from '@/src/context/AuthContext';
import { useLanguage } from '@/src/context/LanguageContext';
import { getCachedHomepageSnapshot, lbcApi } from '@/src/services/api';
import { getImageUrlCandidates, isLegacyDefaultAssetUrl } from '@/src/lib/imageOptimize';
import { getTelHref, getWhatsAppUrl, isSafeHttpUrl, isSafeImageUrl, PRIMARY_PHONE, SECONDARY_PHONE } from '@/src/lib/utils';
import type {
  BloodRequestSummary,
  HeroSlide,
  PartnerOrganization,
  SiteSettings,
  TeamMember,
} from '@/src/types/lbc';

interface HomepagePayload {
  site_settings: SiteSettings;
  blood_request_summary?: BloodRequestSummary;
  stats: {
    verified_donors: number;
    blood_requests_pending: number;
    blood_requests_fulfilled: number;
    blood_requests_total: number;
    total_campaigns?: number;
    total_mobilized?: string | number;
  };
  partners: PartnerOrganization[];
  team_members?: TeamMember[];
  hero_slides?: HeroSlide[];
}

export function HomePage() {
  const { lang, t } = useLanguage();
  const { isAdmin } = useAuth();
  const [data, setData] = useState<HomepagePayload | null>(() => getCachedHomepageSnapshot());
  const [loading, setLoading] = useState(() => !getCachedHomepageSnapshot());
  const [slideIndex, setSlideIndex] = useState(0);
  const [loadedSlideIds, setLoadedSlideIds] = useState<Record<string, boolean>>({});
  const [failedSlideIds, setFailedSlideIds] = useState<Record<string, boolean>>({});
  const [slideAttemptMap, setSlideAttemptMap] = useState<Record<string, number>>({});
  const [failedTeamIds, setFailedTeamIds] = useState<Record<string, boolean>>({});
  const [loadedPortalRoutes, setLoadedPortalRoutes] = useState<Record<string, boolean>>({});
  const retryTimersRef = useRef<Record<string, number>>({});
  const slideAttemptRef = useRef<Record<string, number>>({});
  const [pendingPartner, setPendingPartner] = useState<PartnerOrganization | null>(null);
  const [pendingTeamMember, setPendingTeamMember] = useState<{
    name: string;
    designation: string;
    profileUrl: string;
  } | null>(null);
  const [selectedPillar, setSelectedPillar] = useState<{
    label: string;
    title: string;
    text: string;
  } | null>(null);

  // Show only real admin-managed slides — never flash legacy default placeholder photos
  const activeSlides = useMemo(
    () =>
      (data?.hero_slides || []).filter(
        (s) => s.is_active !== false && isSafeImageUrl(s.image_url) && !isLegacyDefaultAssetUrl(s.image_url)
      ),
    [data?.hero_slides]
  );

  // Build deduplicated direct-image attempts (candidate URL × referrer policy) for each slide
  const slideAttemptsById = useMemo(() => {
    const map: Record<string, Array<{ src: string; referrerPolicy: 'no-referrer' | 'strict-origin-when-cross-origin' }>> = {};
    for (const slide of activeSlides) {
      const candidates = getImageUrlCandidates(slide.image_url);
      const attempts: Array<{ src: string; referrerPolicy: 'no-referrer' | 'strict-origin-when-cross-origin' }> = [];
      for (const src of candidates) {
        attempts.push({ src, referrerPolicy: 'no-referrer' });
      }
      // If a host rejects no-referrer, retry top candidates with standard referrer policy
      for (const src of candidates.slice(0, 2)) {
        attempts.push({ src, referrerPolicy: 'strict-origin-when-cross-origin' });
      }
      map[slide.id] = attempts;
    }
    return map;
  }, [activeSlides]);

  const usableSlides = useMemo(
    () => activeSlides.filter((s) => !failedSlideIds[s.id]),
    [activeSlides, failedSlideIds]
  );

  const markSlideLoaded = (id: string) => {
    if (retryTimersRef.current[id]) {
      window.clearTimeout(retryTimersRef.current[id]);
      delete retryTimersRef.current[id];
    }
    setLoadedSlideIds((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
    setFailedSlideIds((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const handleSlideError = (id: string) => {
    const attempts = slideAttemptsById[id] || [];
    const currentIdx = slideAttemptRef.current[id] || 0;
    const nextIdx = currentIdx + 1;
    if (nextIdx < attempts.length) {
      slideAttemptRef.current[id] = nextIdx;
      // Advance cleanly to the next URL candidate / referrer policy
      setSlideAttemptMap((prev) => ({ ...prev, [id]: nextIdx }));
      return;
    }
    setFailedSlideIds((f) => (f[id] ? f : { ...f, [id]: true }));
  };

  useEffect(() => {
    const timers = retryTimersRef.current;
    return () => {
      Object.values(timers).forEach((timerId) => window.clearTimeout(timerId));
    };
  }, []);

  useEffect(() => {
    if (usableSlides.length > 0 && slideIndex >= usableSlides.length) {
      setSlideIndex(0);
    }
  }, [usableSlides.length, slideIndex]);

  useEffect(() => {
    if (usableSlides.length <= 1) return;
    const timer = setInterval(() => {
      setSlideIndex((prev) => {
        const nextIdx = (prev + 1) % usableSlides.length;
        // Prefer advancing to a slide that is already loaded to avoid blank frames
        if (loadedSlideIds[usableSlides[nextIdx].id]) {
          return nextIdx;
        }
        const anyOtherLoaded = usableSlides.findIndex((s, i) => i !== prev && loadedSlideIds[s.id]);
        return anyOtherLoaded >= 0 ? anyOtherLoaded : prev;
      });
    }, 4500);
    return () => clearInterval(timer);
  }, [usableSlides, loadedSlideIds]);

  useEffect(() => {
    let active = true;
    lbcApi
      .getHomepageData()
      .then((res) => {
        if (active) setData(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const hero = data?.site_settings?.hero;
  const about = data?.site_settings?.about;
  const contact = data?.site_settings?.contact;
  const stats = data?.stats;
  const requestSummary = data?.blood_request_summary;
  const pendingRequests = requestSummary?.open_pending ?? stats?.blood_requests_pending ?? 0;
  const fulfilledRequests = requestSummary?.fulfilled ?? stats?.blood_requests_fulfilled ?? 0;
  const totalRequestsHandled = requestSummary?.total_handled ?? stats?.blood_requests_total ?? 0;
  const verifiedDonors = stats?.verified_donors ?? 0;
  const totalCampaigns = requestSummary?.total_campaigns ?? stats?.total_campaigns ?? 0;
  const rawMobilizedSetting = data?.site_settings?.total_mobilized;
  const totalMobilizedDisplay = (() => {
    const raw =
      requestSummary?.total_mobilized ??
      stats?.total_mobilized ??
      (typeof rawMobilizedSetting === 'object' && rawMobilizedSetting !== null
        ? rawMobilizedSetting.value ?? rawMobilizedSetting.count
        : rawMobilizedSetting);
    const str = String(raw ?? '0').trim();
    return str || '0';
  })();
  const isMobilizedPureInt = /^\d+$/.test(totalMobilizedDisplay);
  const pendingCount = useCountUp(pendingRequests, !loading, 750);
  const fulfilledCount = useCountUp(fulfilledRequests, !loading, 850);
  const totalCount = useCountUp(totalRequestsHandled, !loading, 900);
  const donorsCount = useCountUp(verifiedDonors, !loading, 950);
  const campaignsCount = useCountUp(totalCampaigns, !loading, 1000);
  const mobilizedCount = useCountUp(isMobilizedPureInt ? Number(totalMobilizedDisplay) : 0, !loading && isMobilizedPureInt, 1000);
  const partners = data?.partners || [];

  const teamMembers = (data?.team_members || [])
    .filter((m) => m.is_active !== false)
    .slice()
    .sort((a, b) => (Number(a.display_order) || 9999) - (Number(b.display_order) || 9999));

  const getInitials = (name: string) =>
    String(name || '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase();

  const customPortalImages = data?.site_settings?.portal_card_images || {};
  const customExploreCards = data?.site_settings?.explore_cards || {};
  const resolvePortalImage = (route: string) => {
    const cardImg = customExploreCards[route]?.image_url;
    if (typeof cardImg === 'string' && isSafeImageUrl(cardImg) && !isLegacyDefaultAssetUrl(cardImg)) {
      return cardImg.trim();
    }
    const custom = customPortalImages[route];
    if (typeof custom === 'string' && isSafeImageUrl(custom) && !isLegacyDefaultAssetUrl(custom)) {
      return custom.trim();
    }
    return '';
  };

  const basePortalDefs = [
    {
      to: '/donors',
      title: t('hub.donors.title'),
      description: t('hub.donors.desc'),
      icon: Droplet,
      imageAlt: 'Compassionate volunteer blood donor assisted by a nurse',
      imageClass: 'object-center',
    },
    {
      to: '/donor-register',
      title: t('hub.register.title'),
      description: t('hub.register.desc'),
      icon: UserPlus,
      imageAlt: 'Smiling community volunteer ready to register as a blood donor',
      imageClass: 'object-top',
    },
    {
      to: '/hospitals',
      title: t('hub.hospitals.title'),
      description: t('hub.hospitals.desc'),
      icon: Building2,
      imageAlt: 'Modern hospital blood bank storage and cross-matching laboratory',
      imageClass: 'object-center',
    },
    {
      to: '/ambulances',
      title: t('hub.ambulances.title'),
      description: t('hub.ambulances.desc'),
      icon: Ambulance,
      imageAlt: 'Emergency ambulance parked outside hospital entrance ready for dispatch',
      imageClass: 'object-[55%_76%]',
    },
    {
      to: '/campaigns',
      title: t('hub.campaigns.title'),
      description: t('hub.campaigns.desc'),
      icon: Calendar,
      imageAlt: 'Community blood donation camp mobilization drive',
      imageClass: 'object-center',
    },
    {
      to: '/gallery',
      title: t('hub.gallery.title'),
      description: t('hub.gallery.desc'),
      icon: Images,
      imageAlt: 'Smiling Nepali volunteers sharing photos from a blood donation camp',
      imageClass: 'object-top',
    },
    {
      to: '/fundraising',
      title: t('hub.fundraising.title'),
      description: t('hub.fundraising.desc'),
      icon: HandHeart,
      imageAlt: 'Community hands supporting humanitarian fundraising beside fresh marigolds',
      imageClass: 'object-center',
    },
    {
      to: '/blogs',
      title: t('hub.blogs.title'),
      description: t('hub.blogs.desc'),
      icon: BookOpen,
      imageAlt: 'Clinical blood science and diagnostic laboratory research',
      imageClass: 'object-center',
    },
  ];

  const portalSections = basePortalDefs
    .filter((def) => customExploreCards[def.to]?.visible !== false)
    .map((def) => {
      const ov = customExploreCards[def.to];
      return {
        ...def,
        title: lang === 'ne' ? def.title : (ov?.title?.trim() || def.title),
        description: lang === 'ne' ? def.description : (ov?.description?.trim() || def.description),
        buttonLabel: lang === 'ne' ? t('common.openSection') : (ov?.button_label?.trim() || t('common.openSection')),
        imageUrl: resolvePortalImage(def.to),
      };
    });

  const headlineText =
    lang === 'ne' ? t('hero.defaultHeadline') : hero?.headline || t('hero.defaultHeadline');
  const subheadlineText =
    lang === 'ne' ? t('hero.defaultSubheadline') : hero?.subheadline || t('hero.defaultSubheadline');
  const primaryCtaText =
    lang === 'ne' ? t('hero.findBloodCta') : hero?.primary_cta || t('hero.findBloodCta');
  const secondaryCtaText =
    lang === 'ne' ? t('hero.becomeDonorCta') : hero?.secondary_cta || t('hero.becomeDonorCta');

  return (
    <div className="relative">
      {/* 1. Split 50/50 Top Section: Photo Slideshow (Left) & Live Blood Request Status (Right) */}
      <section
        aria-label="Photo slideshow and live blood request status"
        className="relative border-b border-gray-200/80 bg-white/75"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-5 sm:py-7 lg:py-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5 lg:gap-6 items-stretch">
            {/* Left Half: Admin-Managed Hero Photo Slideshow */}
            {(() => {
              const allSlidesFailed = activeSlides.length > 0 && usableSlides.length === 0;
              const currentSlide = usableSlides[slideIndex] || usableSlides[0];
              const currentCaption = currentSlide?.alt_text?.trim() || '';
              const nextSlideIdx = usableSlides.length > 1 ? (slideIndex + 1) % usableSlides.length : -1;
              const activeLoaded = currentSlide ? Boolean(loadedSlideIds[currentSlide.id]) : false;

              if (usableSlides.length === 0) {
                return (
                  <div
                    aria-label="Laxmi Blood Connect photo slideshow"
                    className={`relative flex w-full h-[230px] sm:h-[310px] lg:h-full lg:min-h-[390px] flex-col items-center justify-center overflow-hidden rounded-2xl border border-[#D62828]/20 bg-gradient-to-br from-[#FDF2F2] via-white to-[#FEF2F2] shadow-sm px-6 text-center ${
                      loading && !allSlidesFailed ? 'animate-pulse' : ''
                    }`}
                  >
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#D62828]/10 text-[#B91C1C] mb-3">
                      <Droplet className="h-7 w-7 fill-[#D62828]/20" aria-hidden="true" />
                    </div>
                    <p className="font-display text-lg sm:text-xl font-bold text-[#1F242D]">
                      {loading ? 'Loading photos…' : 'Laxmi Blood Connects'}
                    </p>
                    <p className="text-xs sm:text-sm text-gray-500 mt-1 max-w-xs">
                      {loading
                        ? 'Fetching the latest slideshow photos'
                        : allSlidesFailed
                          ? 'Photos are temporarily unavailable on this connection.'
                          : 'Malangwa, Sarlahi · Serving across Nepal'}
                    </p>
                    {allSlidesFailed && (
                      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            slideAttemptRef.current = {};
                            setFailedSlideIds({});
                            setSlideAttemptMap({});
                            setSlideIndex(0);
                          }}
                          className="rounded-lg border border-[#D62828]/30 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#B91C1C] shadow-xs hover:bg-[#FDF2F2] transition-colors cursor-pointer"
                        >
                          Retry photos
                        </button>
                        {isAdmin && (
                          <Link
                            to="/admin/hero-slides"
                            className="rounded-lg bg-[#B91C1C] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-[#991B1B] transition-colors"
                          >
                            Fix slideshow photos
                          </Link>
                        )}
                      </div>
                    )}
                  </div>
                );
              }

              return (
                <div
                  aria-label="Laxmi Blood Connect photo slideshow"
                  className="group relative w-full h-[230px] sm:h-[310px] lg:h-full lg:min-h-[390px] overflow-hidden rounded-2xl border border-gray-200/80 bg-gradient-to-br from-[#FDF2F2] via-[#FAF6F6] to-[#F3E9E9] shadow-sm"
                >
                  {!activeLoaded && (
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center bg-gradient-to-br from-[#FDF2F2] via-white to-[#F7ECEC]"
                    >
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#D62828]/10 text-[#B91C1C] mb-2 animate-pulse">
                        <Droplet className="h-6 w-6 fill-[#D62828]/20" aria-hidden="true" />
                      </div>
                      <p className="text-xs sm:text-sm font-semibold text-[#7F1D1D]/80">
                        LBC Nepal
                      </p>
                    </div>
                  )}
                  {usableSlides.map((slide, idx) => {
                    const isActive = idx === slideIndex;
                    const isNext = idx === nextSlideIdx && activeLoaded;
                    const shouldLoad = isActive || isNext || Boolean(loadedSlideIds[slide.id]);
                    if (!shouldLoad) return null;
                    const isLoaded = Boolean(loadedSlideIds[slide.id]);
                    const attempts = slideAttemptsById[slide.id] || [
                      { src: slide.image_url, referrerPolicy: 'no-referrer' as const },
                    ];
                    const attemptIdx = Math.min(slideAttemptMap[slide.id] || 0, Math.max(0, attempts.length - 1));
                    const attempt = attempts[attemptIdx] || { src: slide.image_url, referrerPolicy: 'no-referrer' as const };
                    return (
                      <img
                        key={`${slide.id}-${attemptIdx}-${attempt.referrerPolicy}`}
                        ref={(el) => {
                          if (el && el.complete && el.naturalWidth > 0 && !loadedSlideIds[slide.id]) {
                            queueMicrotask(() => markSlideLoaded(slide.id));
                          }
                        }}
                        src={attempt.src}
                        alt={slide.alt_text || 'Laxmi Blood Connect slideshow photo'}
                        loading={isActive || idx === 0 ? 'eager' : 'lazy'}
                        decoding="async"
                        fetchPriority={isActive || idx === 0 ? 'high' : 'low'}
                        referrerPolicy={attempt.referrerPolicy}
                        onLoad={(e) => {
                          if (e.currentTarget.naturalWidth > 0) {
                            markSlideLoaded(slide.id);
                          } else {
                            handleSlideError(slide.id);
                          }
                        }}
                        onError={() => handleSlideError(slide.id)}
                        className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${
                          isActive && isLoaded
                            ? 'opacity-100 animate-lbc-ken-burns'
                            : 'opacity-0 pointer-events-none'
                        }`}
                      />
                    );
                  })}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/35 to-transparent"
                  />

                  {currentCaption && (
                    <div
                      key={currentSlide?.id}
                      className={`pointer-events-none absolute inset-x-2 sm:inset-x-3 z-10 flex justify-center ${
                        usableSlides.length > 1 ? 'bottom-8' : 'bottom-3'
                      }`}
                    >
                      <div className="w-fit max-w-full text-center rounded bg-[#DC2626]/65 backdrop-blur-[3px] px-3 py-1 border border-white/20">
                        <p className="text-[10px] sm:text-xs font-normal leading-snug text-white whitespace-normal break-words">
                          {currentCaption}
                        </p>
                      </div>
                    </div>
                  )}

                  {usableSlides.length > 1 && (
                    <>
                      <button
                        type="button"
                        aria-label="Previous slide"
                        onClick={() => setSlideIndex((prev) => (prev - 1 + usableSlides.length) % usableSlides.length)}
                        className="absolute left-3 top-1/2 -translate-y-1/2 z-20 inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full bg-black/50 text-white shadow-md backdrop-blur-[2px] opacity-85 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 hover:bg-black/75 transition-opacity cursor-pointer"
                      >
                        <ChevronLeft className="h-5 w-5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Next slide"
                        onClick={() => setSlideIndex((prev) => (prev + 1) % usableSlides.length)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 z-20 inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full bg-black/50 text-white shadow-md backdrop-blur-[2px] opacity-85 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 hover:bg-black/75 transition-opacity cursor-pointer"
                      >
                        <ChevronRight className="h-5 w-5" />
                      </button>
                      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 z-10">
                        {usableSlides.map((slide, idx) => (
                          <button
                            key={slide.id}
                            type="button"
                            aria-label={`Show slide ${idx + 1}`}
                            onClick={() => setSlideIndex(idx)}
                            className={`h-2 rounded-full transition-all cursor-pointer ${
                              idx === slideIndex ? 'w-7 bg-white shadow-sm' : 'w-2 bg-white/55 hover:bg-white/80'
                            }`}
                          />
                        ))}
                      </div>
                    </>
                  )}
                </div>
              );
            })()}

            {/* Right Half: Simple, Energetic Blood-Themed Live Request Tracker */}
            {(() => {
              const resolvedBase = pendingRequests + fulfilledRequests;
              const isAllFulfilled = resolvedBase > 0 && pendingRequests === 0;
              const fulfillmentPct = (() => {
                if (resolvedBase <= 0) return 0;
                if (pendingRequests === 0) return 100;
                const exactPct = (fulfilledRequests / resolvedBase) * 100;
                const floored = Math.floor(exactPct * 10) / 10;
                return Math.min(floored, 99.9);
              })();
              const barWidthPct = (() => {
                if (loading || resolvedBase <= 0) return 0;
                if (pendingRequests === 0) return 100;
                if (fulfillmentPct <= 0) return 0;
                // Keep a visible gap whenever even 1 pending request remains
                return Math.min(Math.max(fulfillmentPct, 5), 95);
              })();
              const formattedPct = Number.isInteger(fulfillmentPct)
                ? `${fulfillmentPct}%`
                : `${fulfillmentPct.toFixed(1)}%`;
              return (
                <div className="flex flex-col overflow-hidden rounded-2xl border border-[#D62828]/25 bg-white shadow-sm">
                  {/* Bold Blood-Red Header with subtle heartbeat & drop motif */}
                  <div className="relative overflow-hidden bg-gradient-to-r from-[#8F1116] via-[#B91C1C] to-[#D62828] px-5 py-4 text-white">
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 360 64"
                      fill="none"
                      preserveAspectRatio="none"
                      className="pointer-events-none absolute inset-0 h-full w-full"
                    >
                      {/* Subtle continuous ECG baseline trace */}
                      <path
                        d="M0 38 H90 L108 38 L120 14 L134 52 L146 28 L156 38 H220 L236 38 L246 18 L258 48 L268 32 L276 38 H360"
                        stroke="white"
                        strokeOpacity="0.18"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        vectorEffect="non-scaling-stroke"
                      />
                      {/* Soft glowing outer sweep trail */}
                      <path
                        d="M0 38 H90 L108 38 L120 14 L134 52 L146 28 L156 38 H220 L236 38 L246 18 L258 48 L268 32 L276 38 H360"
                        pathLength="100"
                        stroke="white"
                        strokeOpacity="0.28"
                        strokeWidth="4.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeDasharray="24 76"
                        vectorEffect="non-scaling-stroke"
                        className="animate-lbc-ecg-trail"
                      />
                      {/* Crisp bright live pulse core */}
                      <path
                        d="M0 38 H90 L108 38 L120 14 L134 52 L146 28 L156 38 H220 L236 38 L246 18 L258 48 L268 32 L276 38 H360"
                        pathLength="100"
                        stroke="white"
                        strokeOpacity="0.68"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeDasharray="14 86"
                        vectorEffect="non-scaling-stroke"
                        className="animate-lbc-ecg-mid drop-shadow-[0_0_4px_rgba(255,255,255,0.75)]"
                      />
                      {/* Glowing leading heartbeat monitor tip */}
                      <path
                        d="M0 38 H90 L108 38 L120 14 L134 52 L146 28 L156 38 H220 L236 38 L246 18 L258 48 L268 32 L276 38 H360"
                        pathLength="100"
                        stroke="white"
                        strokeOpacity="0.95"
                        strokeWidth="4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeDasharray="1.5 98.5"
                        vectorEffect="non-scaling-stroke"
                        className="animate-lbc-ecg-tip drop-shadow-[0_0_6px_rgba(255,255,255,0.95)]"
                      />
                    </svg>
                    <div className="relative flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 border border-white/25">
                          <Droplet className="h-5 w-5 text-white fill-white/85" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <h2 className="font-display text-lg sm:text-xl font-bold leading-tight text-white">
                            {t('status.title')}
                          </h2>
                          <p className="text-xs text-white/85 leading-snug mt-0.5 line-clamp-1">
                            {t('status.subtitle')}
                          </p>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1.5 shrink-0 font-mono-num text-xs font-bold tracking-wide text-white border-b border-white/40 pb-0.5 whitespace-nowrap">
                        <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-85" />
                          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400 ring-1 ring-white/70" />
                        </span>
                        <span>24/7 Live</span>
                      </span>
                    </div>
                  </div>

                  {/* Clean 2x2 Blood Track Counters */}
                  <div className="flex flex-1 flex-col justify-between gap-4 p-4 sm:p-5">
                    <div className="grid grid-cols-2 gap-3">
                      <Link
                        to="/sos"
                        aria-label="View verified pending emergency blood requests on SOS"
                        className="group block rounded-xl border border-[#D62828]/20 bg-[#FEF2F2]/80 p-3.5 sm:p-4 transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-[#D62828]/60 hover:shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D62828]"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <p className="text-xs font-semibold text-[#7F1D1D] group-hover:text-[#A4161A]">{t('status.pending')}</p>
                          <ArrowRight className="h-3.5 w-3.5 text-[#D62828] transition-transform group-hover:translate-x-0.5 shrink-0" aria-hidden="true" />
                        </div>
                        <p className="font-mono-num text-3xl sm:text-4xl font-extrabold tracking-tight text-[#D62828] mt-1 leading-none">
                          {loading ? '—' : pendingCount}
                        </p>
                        <p className="text-[11px] text-[#7F1D1D]/75 mt-1.5 leading-snug line-clamp-1">
                          {t('status.pendingNote')}
                        </p>
                      </Link>

                      <div className="rounded-xl border border-emerald-600/20 bg-emerald-50/75 p-3.5 sm:p-4 transition-transform duration-200 hover:-translate-y-0.5">
                        <div className="flex items-center justify-between gap-1">
                          <p className="text-xs font-semibold text-emerald-900">{t('status.fulfilled')}</p>
                          <ShieldCheck className="h-3.5 w-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                        </div>
                        <p className="font-mono-num text-3xl sm:text-4xl font-extrabold tracking-tight text-emerald-700 mt-1 leading-none">
                          {loading ? '—' : fulfilledCount}
                        </p>
                        <p className="text-[11px] text-emerald-900/70 mt-1.5 leading-snug line-clamp-1">
                          {t('status.fulfilledNote')}
                        </p>
                      </div>

                      <div className="rounded-xl border border-gray-200 bg-[#F8F9FA] p-3.5 sm:p-4 transition-transform duration-200 hover:-translate-y-0.5">
                        <p className="text-xs font-semibold text-gray-700">{t('status.total')}</p>
                        <p className="font-mono-num text-3xl sm:text-4xl font-extrabold tracking-tight text-[#1F242D] mt-1 leading-none">
                          {loading ? '—' : totalCount}
                        </p>
                        <p className="text-[11px] text-gray-500 mt-1.5 leading-snug line-clamp-1">
                          {t('status.totalNote')}
                        </p>
                      </div>

                      <Link
                        to="/donors"
                        className="group block rounded-xl border border-[#A4161A]/20 bg-[#FFF5F5] p-3.5 sm:p-4 transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-[#D62828]/60 hover:shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D62828]"
                        aria-label="View approved volunteer donors list"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <p className="text-xs font-semibold text-[#7F1D1D] group-hover:text-[#A4161A]">{t('status.donors')}</p>
                          <ArrowRight className="h-3.5 w-3.5 text-[#A4161A] transition-transform group-hover:translate-x-0.5 shrink-0" aria-hidden="true" />
                        </div>
                        <p className="font-mono-num text-3xl sm:text-4xl font-extrabold tracking-tight text-[#A4161A] mt-1 leading-none">
                          {loading ? '—' : donorsCount}
                        </p>
                        <p className="text-[11px] text-gray-600 mt-1.5 leading-snug line-clamp-1">
                          {t('status.donorsNote')}
                        </p>
                      </Link>
                    </div>

                    {/* Highlighted Campaigns & Total Donors Mobilized Strips */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <Link
                        to="/campaigns"
                        className="flex items-center justify-between gap-2.5 rounded-xl border border-[#D62828]/20 bg-[#FEF2F2]/75 px-3.5 py-2.5 hover:bg-[#FEE2E2]/80 transition-colors"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Calendar className="h-4 w-4 text-[#B91C1C] shrink-0" aria-hidden="true" />
                          <span className="text-xs font-bold text-[#7F1D1D] leading-tight">
                            {t('status.campaigns')}
                          </span>
                        </div>
                        <span className="font-mono-num text-xl sm:text-2xl font-extrabold text-[#B91C1C] shrink-0">
                          {loading ? '—' : campaignsCount}
                        </span>
                      </Link>

                      <div className="flex items-center justify-between gap-2.5 rounded-xl border-2 border-[#D97706]/50 bg-gradient-to-r from-[#FFFBEB] via-[#FEF3C7]/75 to-[#FFF7ED] px-3.5 py-2.5 shadow-2xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#D97706]/15 text-[#B45309]">
                            <Users className="h-4 w-4" aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-[#78350F] leading-tight">
                              {t('status.mobilized')}
                            </p>
                            <p className="text-[10.5px] text-[#92400E]/85 leading-snug line-clamp-1">
                              {t('status.mobilizedNote')}
                            </p>
                          </div>
                        </div>
                        <span className="font-mono-num text-base sm:text-xl font-extrabold text-[#B45309] shrink-0 text-right leading-tight max-w-[140px] break-words">
                          {loading ? '—' : isMobilizedPureInt ? mobilizedCount.toLocaleString() : totalMobilizedDisplay}
                        </span>
                      </div>
                    </div>

                    {/* Real Blood Request Response Progress Bar */}
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-xs font-semibold text-gray-600">
                        <span>Request Response Progress</span>
                        <span
                          className={`font-mono-num ${
                            isAllFulfilled
                              ? 'text-emerald-700'
                              : pendingRequests > 0
                                ? 'text-[#B91C1C]'
                                : 'text-gray-600'
                          }`}
                        >
                          {loading
                            ? '—'
                            : isAllFulfilled
                              ? '100% fulfilled · All clear'
                              : `${formattedPct} fulfilled${
                                  pendingRequests > 0 ? ` · ${pendingRequests} pending` : ''
                                }`}
                        </span>
                      </div>
                      <div
                        className="h-2.5 w-full overflow-hidden rounded-full bg-[#FEE2E2]"
                        role="progressbar"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={loading ? 0 : Math.round(fulfillmentPct)}
                        aria-label="Request response progress"
                      >
                        <div
                          className={`h-full rounded-full transition-all duration-700 ${
                            isAllFulfilled
                              ? 'bg-emerald-600'
                              : 'bg-gradient-to-r from-[#D62828] via-[#DC2626] to-[#F59E0B]'
                          }`}
                          style={{ width: `${barWidthPct}%` }}
                        />
                      </div>
                    </div>

                    {/* Single Primary Action */}
                    <Link
                      to="/donors#request-blood"
                      className="btn-liquid btn-liquid-primary inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#D62828] px-4 py-2.5 text-sm font-bold text-white shadow-xs"
                    >
                      <Droplet className="h-4 w-4 fill-white/80 shrink-0" aria-hidden="true" />
                      <span>{t('status.submitOrTrack')}</span>
                      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      </section>

      {/* 3. Main Headline & Primary Actions (Below Live Blood Request Status) */}
      <section className="relative border-b border-gray-200/75 bg-white/55">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20 flex flex-col lg:flex-row lg:items-center justify-between gap-8 lg:gap-10">
          <div className="space-y-4 sm:space-y-5 max-w-2xl animate-lbc-fade-up">
            <h1 className="font-display text-3xl sm:text-5xl lg:text-[52px] font-bold tracking-[-0.015em] text-[#1F242D] leading-[1.15] text-balance">
              {headlineText}
            </h1>
            <p className="text-base sm:text-[18px] text-gray-600 leading-relaxed max-w-[62ch]">
              {subheadlineText}
            </p>
          </div>
          <div
            style={{ animationDelay: '120ms' }}
            className="flex flex-wrap items-center gap-3 sm:gap-4 shrink-0 animate-lbc-fade-up"
          >
            <Button asChild size="lg" className="h-12 sm:h-14 px-6 sm:px-8 text-sm sm:text-lg font-bold shadow-sm">
              <Link to="/donors">
                <Droplet className="h-5 w-5" />
                {primaryCtaText}
                <ArrowRight className="h-5 w-5" />
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="h-12 sm:h-14 px-6 sm:px-8 text-sm sm:text-lg font-bold border-2 border-[#B91C1C]/30 bg-white/90 text-[#1F242D]"
            >
              <Link to="/donor-register">{secondaryCtaText}</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* 4. Compact, Professional Light-Themed Explore Portal Hub (2-Column Mobile Grid + Liquid Fill Buttons) */}
      <section className="relative py-12 sm:py-16 px-3 sm:px-6 lg:px-8 mx-auto max-w-7xl">
        <Reveal className="mb-8 sm:mb-10 max-w-3xl space-y-2">
          <p className="text-xs sm:text-sm font-bold uppercase tracking-wider text-[#B91C1C]">
            {t('hub.eyebrow')}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-[#1F242D] leading-tight text-balance">
            {t('hub.title')}
          </h2>
          <p className="text-sm sm:text-base text-gray-600 leading-relaxed">
            {t('hub.subtitle')}
          </p>
        </Reveal>

        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
          {portalSections.map((sec, idx) => {
            const Icon = sec.icon;
            return (
              <Reveal key={sec.to} delay={Math.min(idx * 25, 140)} className="h-full">
                <Link
                  to={sec.to}
                  className="group h-full overflow-hidden rounded-xl border border-gray-200/90 bg-white shadow-xs hover:border-[#D62828]/40 hover:shadow-md hover:-translate-y-0.5 transition-[transform,box-shadow,border-color] duration-200 flex flex-col"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#FAF5F5] border-b border-gray-100 shrink-0">
                    <div className="absolute inset-0 flex items-center justify-center text-[#B91C1C]/30">
                      <Icon className="h-8 w-8 sm:h-10 sm:w-10" aria-hidden="true" />
                    </div>
                    {sec.imageUrl && (
                      <img
                        ref={(el) => {
                          if (el && el.complete && el.naturalWidth > 0 && !loadedPortalRoutes[sec.to]) {
                            queueMicrotask(() => {
                              setLoadedPortalRoutes((prev) => (prev[sec.to] ? prev : { ...prev, [sec.to]: true }));
                            });
                          }
                        }}
                        src={sec.imageUrl}
                        alt={sec.imageAlt}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        onLoad={() => {
                          setLoadedPortalRoutes((prev) => (prev[sec.to] ? prev : { ...prev, [sec.to]: true }));
                        }}
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                        className={`relative z-10 h-full w-full object-cover transition-[opacity,transform] duration-500 ease-out group-hover:scale-105 ${
                          loadedPortalRoutes[sec.to] ? 'opacity-100' : 'opacity-0'
                        } ${sec.imageClass}`}
                      />
                    )}
                  </div>

                  <div className="flex flex-1 flex-col justify-between gap-3 p-3 sm:p-4">
                    <div className="space-y-1.5">
                      <div className="flex items-start gap-2">
                        <span className="mt-0.5 flex h-6 w-6 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-lg bg-[#FDF2F2] border border-[#FECACA]/70 text-[#B91C1C] transition-colors duration-200 group-hover:bg-[#B91C1C] group-hover:text-white group-hover:border-[#B91C1C]">
                          <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                        </span>
                        <h3 className="font-display text-[13px] sm:text-[15px] font-bold tracking-tight text-[#1F242D] leading-snug line-clamp-2 group-hover:text-[#B91C1C] transition-colors">
                          {sec.title}
                        </h3>
                      </div>
                      <p className="text-[11px] sm:text-xs text-[#525B68] leading-relaxed line-clamp-2">
                        {sec.description}
                      </p>
                    </div>

                    <span className="btn-liquid portal-liquid-btn inline-flex items-center justify-between gap-1.5 rounded-lg border border-[#FECACA] bg-[#FDF7F7] px-2.5 sm:px-3 py-1.5 sm:py-2 text-[11px] sm:text-xs font-bold text-[#B91C1C]">
                      <span className="truncate">{sec.buttonLabel}</span>
                      <ArrowRight className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0 transition-transform duration-300 group-hover:translate-x-1" />
                    </span>
                  </div>
                </Link>
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* 5. Streamlined About LBC Nepal + Mission & Vision */}
      {(() => {
        const fullAboutText =
          lang === 'ne' ? t('about.defaultSummary') : about?.summary || t('about.defaultSummary');
        const blankLineParas = fullAboutText
          .split(/\r?\n\s*\r?\n+/)
          .map((p) => p.trim())
          .filter(Boolean);
        const lineParas =
          blankLineParas.length >= 2
            ? blankLineParas
            : fullAboutText
                .split(/\r?\n+/)
                .map((p) => p.trim())
                .filter(Boolean);
        const previewAboutText =
          lineParas.length > 2 ? lineParas.slice(0, 2).join('\n\n') : fullAboutText;

        const pillars = [
          {
            label: t('about.missionLabel'),
            title: t('about.missionTitle'),
            text: lang === 'ne' ? t('about.missionText') : about?.mission || t('about.missionText'),
          },
          {
            label: t('about.visionLabel'),
            title: t('about.visionTitle'),
            text: lang === 'ne' ? t('about.visionText') : about?.vision || t('about.visionText'),
          },
        ];

        return (
          <section id="about" className="lbc-section-defer scroll-mt-28 bg-white/88 border-y border-gray-200/80 py-14 sm:py-22 px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-7xl grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
              <Reveal className="lg:col-span-5 space-y-5">
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#1F242D] leading-tight text-balance">
                  {lang === 'ne' ? t('about.defaultTitle') : about?.title || t('about.defaultTitle')}
                </h2>
                <p className="text-base sm:text-lg text-gray-600 leading-relaxed whitespace-pre-line">
                  {previewAboutText}
                </p>
                <Button asChild variant="outline" size="lg">
                  <Link to="/about">
                    <span>Read Full About Page</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </Reveal>

              <div className="lg:col-span-7 lg:pl-10 lg:border-l lg:border-gray-200/80 space-y-2.5">
                <div
                  className="flex flex-nowrap overflow-x-auto snap-x snap-mandatory gap-3.5 pb-2 sm:pb-0 sm:grid sm:grid-cols-2 sm:gap-8 sm:overflow-visible scroll-smooth"
                  style={{ scrollbarWidth: 'thin' }}
                >
                  {pillars.map((pillar, idx) => {
                    const needsSeeMore = pillar.text.length > 95 || pillar.text.includes('\n');
                    return (
                      <Reveal
                        key={pillar.label}
                        delay={idx === 0 ? 80 : 160}
                        className="snap-start shrink-0 w-[68vw] min-w-[235px] max-w-[300px] sm:w-auto sm:min-w-0 sm:max-w-none"
                      >
                        <div className="h-full rounded-2xl border border-gray-200/80 bg-[#FAF8F8]/95 p-5 sm:p-7 flex flex-col justify-between gap-3 transition-all duration-300 hover:-translate-y-1 hover:border-[#D62828]/30 hover:shadow-md">
                          <div className="space-y-2 sm:space-y-3">
                            <p className="text-xs sm:text-sm font-bold text-[#D62828]">{pillar.label}</p>
                            <h3 className="font-display text-lg sm:text-2xl font-bold text-[#1F242D] leading-snug">
                              {pillar.title}
                            </h3>
                            <p className="text-sm sm:text-base text-gray-600 leading-relaxed whitespace-pre-line line-clamp-3 sm:line-clamp-none">
                              {pillar.text}
                            </p>
                          </div>
                          {needsSeeMore && (
                            <button
                              type="button"
                              onClick={() => setSelectedPillar(pillar)}
                              className="inline-flex items-center gap-1 self-start text-xs font-bold text-[#B91C1C] hover:underline cursor-pointer sm:hidden"
                            >
                              <span>{lang === 'ne' ? 'थप हेर्नुहोस्' : 'See more'}</span>
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </Reveal>
                    );
                  })}
                </div>
                <p className="sm:hidden text-center text-[11px] text-gray-400">
                  {lang === 'ne' ? 'अर्को हेर्न दायाँ/बायाँ स्लाइड गर्नुहोस्' : 'Swipe left or right to view both'}
                </p>
              </div>
            </div>

            <Dialog open={Boolean(selectedPillar)} onOpenChange={(open) => !open && setSelectedPillar(null)}>
              <DialogContent className="max-w-md">
                {selectedPillar && (
                  <>
                    <DialogHeader>
                      <p className="text-xs font-bold text-[#D62828]">{selectedPillar.label}</p>
                      <DialogTitle className="font-display text-xl">{selectedPillar.title}</DialogTitle>
                      <DialogDescription className="sr-only">Full details</DialogDescription>
                    </DialogHeader>
                    <p className="text-sm sm:text-base text-gray-700 leading-relaxed whitespace-pre-line pt-1">
                      {selectedPillar.text}
                    </p>
                    <div className="flex justify-end pt-3">
                      <Button type="button" variant="outline" size="sm" onClick={() => setSelectedPillar(null)}>
                        {lang === 'ne' ? 'बन्द गर्नुहोस्' : 'Close'}
                      </Button>
                    </div>
                  </>
                )}
              </DialogContent>
            </Dialog>
          </section>
        );
      })()}

      {/* 5b. Community Voice — Publicly Displayed on Main Portal (Admin-Managed & Customizable) */}
      <CommunityVoiceSection id="community-voice" shareBasePath="/" syncKey={loading ? 0 : 1} />

      {/* 6. Team Members Slideshow, Supporting Organizations RTL Circular Slideshow & Direct Contact Desk */}
      <section id="partners" className="lbc-section-defer scroll-mt-28 py-14 sm:py-20 px-4 sm:px-6 lg:px-8 mx-auto max-w-7xl space-y-14 sm:space-y-16">
        {teamMembers.length > 0 && (
          <div id="team" className="scroll-mt-28">
            <div className="mb-8 sm:mb-10 flex items-center justify-center">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1F242D] text-center">
                {t('team.title')}
              </h2>
            </div>

            <div
              id="home-team-slider"
              className={`flex flex-nowrap overflow-x-auto snap-x snap-mandatory gap-6 sm:gap-8 lg:gap-10 pb-3 px-2 scroll-smooth ${
                teamMembers.length <= 4 ? 'md:justify-center' : ''
              }`}
              style={{ scrollbarWidth: 'thin' }}
            >
              {teamMembers.map((member) => {
                const rawProfileUrl =
                  member.social_links?.profile_url ||
                  member.social_links?.linkedin ||
                  member.social_links?.facebook ||
                  member.social_links?.instagram ||
                  '';
                const profileUrl = rawProfileUrl && isSafeHttpUrl(rawProfileUrl) ? rawProfileUrl : '';
                const isLinkedIn = /linkedin\.com/i.test(profileUrl);
                const emailAddress = member.social_links?.email?.trim() || '';
                const openProfilePrompt = () => {
                  if (!profileUrl) return;
                  setPendingTeamMember({
                    name: member.full_name,
                    designation: member.designation,
                    profileUrl,
                  });
                };
                return (
                  <article
                    key={member.id}
                    className="snap-start flex flex-col items-center text-center shrink-0 w-[160px] sm:w-[190px] lg:w-[210px]"
                  >
                    {profileUrl ? (
                      <button
                        type="button"
                        onClick={openProfilePrompt}
                        aria-label={`Open ${member.full_name}'s social profile`}
                        className="h-28 w-28 sm:h-36 sm:w-36 md:h-40 md:w-40 rounded-full border-[3.5px] border-[#C63D36] bg-[#E5E7EB] overflow-hidden flex items-center justify-center shrink-0 transition-transform duration-200 hover:scale-[1.04] hover:ring-4 hover:ring-[#C63D36]/20 focus:outline-none focus:ring-4 focus:ring-[#C63D36]/30 cursor-pointer"
                      >
                        {member.profile_image && isSafeImageUrl(member.profile_image) && !failedTeamIds[member.id] ? (
                          <img
                            src={member.profile_image}
                            alt={member.full_name}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            onError={() => setFailedTeamIds((prev) => ({ ...prev, [member.id]: true }))}
                            className="h-full w-full object-cover object-top"
                          />
                        ) : (
                          <span className="font-display text-2xl font-extrabold text-[#A4161A]">
                            {getInitials(member.full_name)}
                          </span>
                        )}
                      </button>
                    ) : (
                      <div className="h-28 w-28 sm:h-36 sm:w-36 md:h-40 md:w-40 rounded-full border-[3.5px] border-[#C63D36] bg-[#E5E7EB] overflow-hidden flex items-center justify-center shrink-0">
                        {member.profile_image && isSafeImageUrl(member.profile_image) && !failedTeamIds[member.id] ? (
                          <img
                            src={member.profile_image}
                            alt={member.full_name}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            onError={() => setFailedTeamIds((prev) => ({ ...prev, [member.id]: true }))}
                            className="h-full w-full object-cover object-top"
                          />
                        ) : (
                          <span className="font-display text-2xl font-extrabold text-[#A4161A]">
                            {getInitials(member.full_name)}
                          </span>
                        )}
                      </div>
                    )}

                    {profileUrl ? (
                      <button
                        type="button"
                        onClick={openProfilePrompt}
                        className="font-display text-sm sm:text-base lg:text-lg font-bold text-[#1F242D] hover:text-[#C63D36] mt-3.5 leading-snug line-clamp-2 cursor-pointer transition-colors"
                      >
                        {member.full_name}
                      </button>
                    ) : (
                      <h3 className="font-display text-sm sm:text-base lg:text-lg font-bold text-[#1F242D] mt-3.5 leading-snug line-clamp-2">
                        {member.full_name}
                      </h3>
                    )}
                    <p className="text-xs sm:text-sm text-gray-500 mt-0.5 leading-snug line-clamp-2">
                      {member.designation}
                    </p>

                    <div className="mt-2 flex items-center justify-center gap-3 min-h-[20px]">
                      {profileUrl && isLinkedIn && (
                        <button
                          type="button"
                          onClick={openProfilePrompt}
                          aria-label={`View ${member.full_name} LinkedIn profile`}
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#0A66C2] hover:text-[#004182] transition-colors cursor-pointer"
                        >
                          <span className="font-sans text-[15px] font-extrabold leading-none tracking-tighter">in</span>
                        </button>
                      )}
                      {emailAddress && (
                        <a
                          href={`mailto:${emailAddress}`}
                          aria-label={`Email ${member.full_name}`}
                          className="text-gray-500 hover:text-[#C63D36] transition-colors"
                        >
                          <Mail className="h-4 w-4" />
                        </a>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
            {teamMembers.length > 2 && (
              <p className="sm:hidden text-center text-[11px] text-gray-400 mt-1">
                Swipe horizontally to see more team members
              </p>
            )}
          </div>
        )}

        {partners.length > 0 && (
          <div>
            <div className="mb-8 space-y-2">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1F242D]">
                {t('partners.title')}
              </h2>
              <p className="text-base text-gray-600">{t('partners.subtitle')}</p>
            </div>

            <PartnerMarquee
              partners={partners}
              onSelectPartner={setPendingPartner}
              containerClassName="bg-white/94"
            />
          </div>
        )}

        {/* Direct Contact Desk Card */}
        <Reveal>
          <div
            id="contact"
            className="scroll-mt-28 rounded-2xl border border-gray-200/90 bg-white/95 shadow-xs p-6 sm:p-10 grid grid-cols-1 md:grid-cols-3 gap-7 sm:gap-8"
          >
            <div className="flex items-start gap-4">
              <Phone className="h-6 w-6 text-[#D62828] mt-1 shrink-0" />
              <div className="space-y-3">
                <div>
                  <p className="text-sm font-semibold text-gray-500">{t('contact.emergencySupport')}</p>
                  <p className="font-mono-num text-xl font-bold text-[#1F242D] mt-0.5">
                    {PRIMARY_PHONE}
                  </p>
                  <p className="font-mono-num text-xs text-gray-600 mt-0.5">
                    Secondary: {SECONDARY_PHONE}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={getTelHref(PRIMARY_PHONE)}
                    className="btn-liquid btn-liquid-primary inline-flex items-center gap-1.5 rounded-lg bg-[#D62828] px-4 py-2 text-sm font-bold text-white"
                  >
                    <Phone className="h-4 w-4" />
                    {t('common.callNow')}
                  </a>
                <a
                  href={getWhatsAppUrl(
                    PRIMARY_PHONE,
                    'Hello Laxmi Blood Connects, I need assistance.'
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-700 transition-colors"
                >
                  <MessageCircle className="h-4 w-4" />
                  {t('common.whatsapp')}
                </a>
              </div>
            </div>
          </div>

          <div className="flex items-start gap-4">
            <MapPin className="h-6 w-6 text-[#D62828] mt-1 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-gray-500">{t('contact.center')}</p>
              <p className="text-base sm:text-lg font-semibold text-[#1F242D] mt-1">
                {contact?.address || 'Malangwa, Sarlahi, Nepal, 45800'}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4">
            <ShieldCheck className="h-6 w-6 text-[#D62828] mt-1 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-gray-500">{t('contact.emailLabel')}</p>
              <p className="text-base sm:text-lg font-semibold text-[#1F242D] mt-1 break-all">
                {contact?.email || 'contact@laxmibloodconnect.org'}
              </p>
            </div>
          </div>
          </div>
        </Reveal>
      </section>

      {/* Partner Website Visit Confirmation Dialog */}
      <Dialog open={Boolean(pendingPartner)} onOpenChange={(open) => !open && setPendingPartner(null)}>
        <DialogContent className="max-w-md">
          {pendingPartner && (
            <>
              <DialogHeader>
                <DialogTitle>Open Partner Website?</DialogTitle>
                <DialogDescription>
                  You are about to visit <strong>{pendingPartner.name}</strong>&apos;s official website in a new tab.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 pt-1">
                {pendingPartner.website && (
                  <p className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-xs text-gray-700 break-all">
                    {pendingPartner.website}
                  </p>
                )}
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setPendingPartner(null)}>
                    Cancel
                  </Button>
                  <Button asChild onClick={() => setPendingPartner(null)}>
                    <a href={pendingPartner.website} target="_blank" rel="noopener noreferrer">
                      <span>Visit Website</span>
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
      {/* Team Member Social Profile Visit Confirmation Dialog */}
      <Dialog open={Boolean(pendingTeamMember)} onOpenChange={(open) => !open && setPendingTeamMember(null)}>
        <DialogContent className="max-w-md">
          {pendingTeamMember && (
            <>
              <DialogHeader>
                <DialogTitle>Open {pendingTeamMember.name}&apos;s Profile?</DialogTitle>
                <DialogDescription>
                  You are about to visit <strong>{pendingTeamMember.name}</strong> ({pendingTeamMember.designation})&apos;s social media profile in a new tab.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 pt-1">
                <p className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-xs text-gray-700 break-all">
                  {pendingTeamMember.profileUrl}
                </p>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setPendingTeamMember(null)}>
                    Cancel
                  </Button>
                  <Button asChild onClick={() => setPendingTeamMember(null)}>
                    <a href={pendingTeamMember.profileUrl} target="_blank" rel="noopener noreferrer">
                      <span>Go to Profile</span>
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
