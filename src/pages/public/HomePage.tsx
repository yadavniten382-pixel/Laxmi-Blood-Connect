import { useEffect, useState } from 'react';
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
  FileText,
  HandHeart,
  Images,
  MapPin,
  MessageCircle,
  MessageSquareHeart,
  Phone,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import { useLanguage } from '@/src/context/LanguageContext';
import { lbcApi } from '@/src/services/api';
import { getTelHref, getWhatsAppUrl, isSafeHttpUrl, isSafeImageUrl, sanitizeDisplayPhone } from '@/src/lib/utils';
import type {
  BloodRequestSummary,
  HeroSlide,
  PartnerOrganization,
  SiteSettings,
} from '@/src/types/lbc';

interface HomepagePayload {
  site_settings: SiteSettings;
  blood_request_summary?: BloodRequestSummary;
  stats: {
    verified_donors: number;
    blood_requests_pending: number;
    blood_requests_fulfilled: number;
    blood_requests_total: number;
  };
  partners: PartnerOrganization[];
  hero_slides?: HeroSlide[];
}

const DEFAULT_HERO_SLIDES: Array<{ id: string; image_url: string; alt_text: string }> = [
  {
    id: 'default-1',
    image_url: '/src/assets/images/hero_blood_donation_1797585672105.jpg',
    alt_text: 'Voluntary blood donors and nurses at a Laxmi Blood Connect camp',
  },
  {
    id: 'default-2',
    image_url: '/src/assets/images/campaign_community_drive_1797585672551.jpg',
    alt_text: 'University campus blood donation mobilization drive in Nepal',
  },
  {
    id: 'default-3',
    image_url: '/src/assets/images/hospital_blood_center_1797585672584.jpg',
    alt_text: 'Modern hospital blood bank storage and cross-matching laboratory',
  },
  {
    id: 'default-4',
    image_url: '/src/assets/images/blog_blood_science_1797585674387.jpg',
    alt_text: 'Clinical blood screening and diagnostic laboratory testing',
  },
];

export function HomePage() {
  const { lang, t } = useLanguage();
  const [data, setData] = useState<HomepagePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [slideIndex, setSlideIndex] = useState(0);

  const activeSlides = (() => {
    const custom = (data?.hero_slides || []).filter((s) => s.is_active !== false && isSafeImageUrl(s.image_url));
    return custom.length > 0 ? custom : DEFAULT_HERO_SLIDES;
  })();

  useEffect(() => {
    if (slideIndex >= activeSlides.length) setSlideIndex(0);
  }, [activeSlides.length, slideIndex]);

  useEffect(() => {
    if (activeSlides.length <= 1) return;
    const timer = setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % activeSlides.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [activeSlides.length]);

  useEffect(() => {
    lbcApi
      .getHomepageData()
      .then((res) => setData(res))
      .finally(() => setLoading(false));
  }, []);

  const hero = data?.site_settings?.hero;
  const about = data?.site_settings?.about;
  const contact = data?.site_settings?.contact;
  const stats = data?.stats;
  const requestSummary = data?.blood_request_summary;
  const pendingRequests = requestSummary?.open_pending ?? stats?.blood_requests_pending ?? 0;
  const fulfilledRequests = requestSummary?.fulfilled ?? stats?.blood_requests_fulfilled ?? 0;
  const totalRequestsHandled = requestSummary?.total_handled ?? stats?.blood_requests_total ?? 0;
  const partners = data?.partners || [];
  const basePartners = partners.length > 0 && partners.length < 6 ? [...partners, ...partners, ...partners] : partners;
  const marqueePartners = [...basePartners, ...basePartners];

  const portalSections = [
    {
      to: '/donors',
      title: t('hub.donors.title'),
      description: t('hub.donors.desc'),
      icon: Droplet,
      accent: 'bg-red-50 text-[#D62828] group-hover:bg-[#D62828] group-hover:text-white',
    },
    {
      to: '/donor-register',
      title: t('hub.register.title'),
      description: t('hub.register.desc'),
      icon: UserPlus,
      accent: 'bg-rose-50 text-[#A4161A] group-hover:bg-[#A4161A] group-hover:text-white',
    },
    {
      to: '/hospitals',
      title: t('hub.hospitals.title'),
      description: t('hub.hospitals.desc'),
      icon: Building2,
      accent: 'bg-sky-50 text-[#026AA7] group-hover:bg-[#026AA7] group-hover:text-white',
    },
    {
      to: '/ambulances',
      title: t('hub.ambulances.title'),
      description: t('hub.ambulances.desc'),
      icon: Ambulance,
      accent: 'bg-amber-50 text-amber-700 group-hover:bg-amber-600 group-hover:text-white',
    },
    {
      to: '/campaigns',
      title: t('hub.campaigns.title'),
      description: t('hub.campaigns.desc'),
      icon: Calendar,
      accent: 'bg-emerald-50 text-emerald-700 group-hover:bg-emerald-600 group-hover:text-white',
    },
    {
      to: '/gallery',
      title: t('hub.gallery.title'),
      description: t('hub.gallery.desc'),
      icon: Images,
      accent: 'bg-purple-50 text-purple-700 group-hover:bg-purple-600 group-hover:text-white',
    },
    {
      to: '/fundraising',
      title: t('hub.fundraising.title'),
      description: t('hub.fundraising.desc'),
      icon: HandHeart,
      accent: 'bg-red-50 text-[#B71C1C] group-hover:bg-[#B71C1C] group-hover:text-white',
    },
    {
      to: '/blogs',
      title: t('hub.blogs.title'),
      description: t('hub.blogs.desc'),
      icon: BookOpen,
      accent: 'bg-indigo-50 text-indigo-700 group-hover:bg-indigo-600 group-hover:text-white',
    },
    {
      to: '/terms',
      title: t('hub.terms.title'),
      description: t('hub.terms.desc'),
      icon: FileText,
      accent: 'bg-slate-100 text-slate-700 group-hover:bg-slate-800 group-hover:text-white',
    },
    {
      to: '/feedback',
      title: t('hub.feedback.title'),
      description: t('hub.feedback.desc'),
      icon: MessageSquareHeart,
      accent: 'bg-teal-50 text-teal-700 group-hover:bg-teal-600 group-hover:text-white',
    },
  ];

  const headlineText =
    lang === 'ne' ? t('hero.defaultHeadline') : hero?.headline || t('hero.defaultHeadline');
  const subheadlineText =
    lang === 'ne' ? t('hero.defaultSubheadline') : hero?.subheadline || t('hero.defaultSubheadline');

  return (
    <div className="bg-[#F8F9FA]">
      {/* 1. Full-Width Admin-Managed Hero Photo Slideshow */}
      <section
        aria-label="Laxmi Blood Connect photo slideshow"
        className="group relative w-full h-[calc(100vh-8rem)] min-h-[400px] max-h-[720px] overflow-hidden bg-neutral-900"
      >
        {activeSlides.map((slide, idx) => (
          <img
            key={slide.id}
            src={slide.image_url}
            alt={slide.alt_text || 'Laxmi Blood Connect slideshow photo'}
            loading={idx === 0 ? 'eager' : 'lazy'}
            referrerPolicy="no-referrer"
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${
              idx === slideIndex ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
          />
        ))}
        {activeSlides.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous slide"
              onClick={() => setSlideIndex((prev) => (prev - 1 + activeSlides.length) % activeSlides.length)}
              className="absolute left-4 top-1/2 -translate-y-1/2 rounded-full bg-black/45 p-2.5 text-white opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-black/70 transition-opacity cursor-pointer"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
            <button
              type="button"
              aria-label="Next slide"
              onClick={() => setSlideIndex((prev) => (prev + 1) % activeSlides.length)}
              className="absolute right-4 top-1/2 -translate-y-1/2 rounded-full bg-black/45 p-2.5 text-white opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-black/70 transition-opacity cursor-pointer"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
            <div className="absolute bottom-5 left-1/2 -translate-x-1/2 flex items-center gap-2">
              {activeSlides.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  aria-label={`Show slide ${idx + 1}`}
                  onClick={() => setSlideIndex(idx)}
                  className={`h-2.5 rounded-full transition-all cursor-pointer ${
                    idx === slideIndex ? 'w-8 bg-white' : 'w-2.5 bg-white/55 hover:bg-white/80'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </section>

      {/* 2. Clean Headline, Primary Actions & Live Status Strip */}
      <section className="bg-white border-b border-gray-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 sm:py-20 flex flex-col lg:flex-row lg:items-center justify-between gap-10">
          <div className="space-y-5 max-w-2xl">
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[52px] font-extrabold tracking-tight text-[#1F242D] leading-[1.12] text-balance">
              {headlineText}
            </h1>
            <p className="text-lg sm:text-[19px] text-gray-600 leading-relaxed">
              {subheadlineText}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 shrink-0">
            <Button asChild size="lg" className="h-14 px-8 text-base sm:text-lg font-bold shadow-sm">
              <Link to="/donors">
                <Droplet className="h-5 w-5" />
                {t('hero.findBloodCta')}
                <ArrowRight className="h-5 w-5" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-14 px-8 text-base sm:text-lg font-bold border-2">
              <Link to="/donor-register">{t('hero.becomeDonorCta')}</Link>
            </Button>
          </div>
        </div>

        {/* Spacious Live Blood Request Status Strip */}
        <div className="border-t border-gray-200 bg-[#F8F9FA]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 sm:py-14 space-y-7">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1F242D]">
                  {t('status.title')}
                </h2>
                <p className="text-base text-gray-600 mt-1">{t('status.subtitle')}</p>
              </div>
              <Link
                to="/donors#request-blood"
                className="inline-flex items-center gap-1.5 text-base font-bold text-[#D62828] hover:underline whitespace-nowrap"
              >
                {t('status.submitOrTrack')}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
              <div className="rounded-2xl border border-gray-200 bg-white p-6 sm:p-7 shadow-xs">
                <p className="text-sm sm:text-base font-semibold text-gray-600">{t('status.pending')}</p>
                <p className="font-mono-num text-4xl sm:text-5xl font-extrabold text-[#D62828] mt-2">
                  {loading ? '—' : pendingRequests}
                </p>
                <p className="text-xs sm:text-sm text-gray-500 mt-2">{t('status.pendingNote')}</p>
              </div>

              <div className="rounded-2xl border border-gray-200 bg-white p-6 sm:p-7 shadow-xs">
                <p className="text-sm sm:text-base font-semibold text-gray-600">{t('status.fulfilled')}</p>
                <p className="font-mono-num text-4xl sm:text-5xl font-extrabold text-emerald-700 mt-2">
                  {loading ? '—' : fulfilledRequests}
                </p>
                <p className="text-xs sm:text-sm text-gray-500 mt-2">{t('status.fulfilledNote')}</p>
              </div>

              <div className="rounded-2xl border border-gray-200 bg-white p-6 sm:p-7 shadow-xs">
                <p className="text-sm sm:text-base font-semibold text-gray-600">{t('status.total')}</p>
                <p className="font-mono-num text-4xl sm:text-5xl font-extrabold text-[#1F242D] mt-2">
                  {loading ? '—' : totalRequestsHandled}
                </p>
                <p className="text-xs sm:text-sm text-gray-500 mt-2">{t('status.totalNote')}</p>
              </div>

              <div className="rounded-2xl border border-gray-200 bg-white p-6 sm:p-7 shadow-xs">
                <p className="text-sm sm:text-base font-semibold text-gray-600">{t('status.donors')}</p>
                <p className="font-mono-num text-4xl sm:text-5xl font-extrabold text-[#1F242D] mt-2">
                  {loading ? '—' : (stats?.verified_donors ?? 0)}
                </p>
                <p className="text-xs sm:text-sm text-gray-500 mt-2">{t('status.donorsNote')}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. De-Congested Button-Driven Portal Hub (Each Button Opens Its Dedicated Page) */}
      <section className="py-16 sm:py-24 px-4 sm:px-6 lg:px-8 mx-auto max-w-7xl">
        <div className="mb-12 max-w-3xl space-y-3">
          <p className="text-sm font-bold uppercase tracking-wider text-[#D62828]">
            {t('hub.eyebrow')}
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F242D] leading-tight">
            {t('hub.title')}
          </h2>
          <p className="text-base sm:text-lg text-gray-600 leading-relaxed">
            {t('hub.subtitle')}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7">
          {portalSections.map((sec) => {
            const Icon = sec.icon;
            return (
              <Link
                key={sec.to}
                to={sec.to}
                className="group rounded-2xl border border-gray-200 bg-white p-7 sm:p-8 flex flex-col justify-between gap-6 shadow-xs hover:shadow-md hover:border-[#D62828]/50 hover:-translate-y-0.5 transition-all"
              >
                <div className="space-y-5">
                  <div className={`inline-flex h-14 w-14 items-center justify-center rounded-2xl transition-colors ${sec.accent}`}>
                    <Icon className="h-7 w-7" />
                  </div>
                  <div className="space-y-2.5">
                    <h3 className="font-display text-xl sm:text-[22px] font-bold text-[#1F242D] group-hover:text-[#D62828] transition-colors">
                      {sec.title}
                    </h3>
                    <p className="text-base text-gray-600 leading-relaxed">
                      {sec.description}
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-2 text-base font-bold text-[#D62828]">
                  {t('common.openSection')}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 4. Streamlined About LBC + Mission & Vision */}
      <section id="about" className="scroll-mt-28 bg-white border-y border-gray-200 py-16 sm:py-24 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5 space-y-5">
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F242D] leading-tight text-balance">
              {lang === 'ne' ? t('about.defaultTitle') : about?.title || t('about.defaultTitle')}
            </h2>
            <p className="text-base sm:text-lg text-gray-600 leading-relaxed">
              {lang === 'ne' ? t('about.defaultSummary') : about?.summary || t('about.defaultSummary')}
            </p>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-8 lg:pl-10 lg:border-l lg:border-gray-200">
            <div className="rounded-2xl border border-gray-100 bg-[#F8F9FA] p-7 space-y-3">
              <p className="text-sm font-bold text-[#D62828]">{t('about.missionLabel')}</p>
              <h3 className="font-display text-xl sm:text-2xl font-bold text-[#1F242D]">
                {t('about.missionTitle')}
              </h3>
              <p className="text-base text-gray-600 leading-relaxed">
                {lang === 'ne' ? t('about.missionText') : about?.mission || t('about.missionText')}
              </p>
            </div>
            <div className="rounded-2xl border border-gray-100 bg-[#F8F9FA] p-7 space-y-3">
              <p className="text-sm font-bold text-[#D62828]">{t('about.visionLabel')}</p>
              <h3 className="font-display text-xl sm:text-2xl font-bold text-[#1F242D]">
                {t('about.visionTitle')}
              </h3>
              <p className="text-base text-gray-600 leading-relaxed">
                {lang === 'ne' ? t('about.visionText') : about?.vision || t('about.visionText')}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Supporting Partners Marquee & Direct Contact Desk */}
      <section id="partners" className="scroll-mt-28 py-16 sm:py-20 px-4 sm:px-6 lg:px-8 mx-auto max-w-7xl space-y-16">
        {marqueePartners.length > 0 && (
          <div>
            <div className="mb-8 space-y-2">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1F242D]">
                {t('partners.title')}
              </h2>
              <p className="text-base text-gray-600">{t('partners.subtitle')}</p>
            </div>

            <div className="relative overflow-hidden rounded-2xl border border-gray-200 bg-white py-10">
              <div className="animate-lbc-marquee-ltr flex items-center gap-12 px-6">
                {marqueePartners.map((partner, idx) => {
                  const cardInner = (
                    <div className="flex flex-col items-center text-center w-48 shrink-0 group">
                      <div className="h-24 w-24 rounded-full border-2 border-[#D62828]/25 bg-white shadow-sm overflow-hidden flex items-center justify-center p-2 transition-transform group-hover:scale-105">
                        {partner.logo_url ? (
                          <img
                            src={partner.logo_url}
                            alt={partner.name}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="h-full w-full rounded-full object-cover"
                          />
                        ) : (
                          <span className="font-display text-xl font-extrabold text-[#A4161A]">
                            {partner.name
                              .split(/\s+/)
                              .slice(0, 2)
                              .map((w) => w[0])
                              .join('')
                              .toUpperCase()}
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

                  return isSafeHttpUrl(partner.website) ? (
                    <a
                      key={`${partner.id}-${idx}`}
                      href={partner.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={partner.description}
                    >
                      {cardInner}
                    </a>
                  ) : (
                    <div key={`${partner.id}-${idx}`} title={partner.description}>
                      {cardInner}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Direct Contact Desk Card */}
        <div
          id="contact"
          className="scroll-mt-28 rounded-2xl border border-gray-200 bg-white shadow-xs p-8 sm:p-10 grid grid-cols-1 md:grid-cols-3 gap-8"
        >
          <div className="flex items-start gap-4">
            <Phone className="h-6 w-6 text-[#D62828] mt-1 shrink-0" />
            <div className="space-y-3">
              <div>
                <p className="text-sm font-semibold text-gray-500">{t('contact.emergencySupport')}</p>
                <p className="font-mono-num text-xl font-bold text-[#1F242D] mt-0.5">
                  {sanitizeDisplayPhone(contact?.phone, '+977 970-9030500')}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <a
                  href={getTelHref(sanitizeDisplayPhone(contact?.phone, '+977 970-9030500'))}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#D62828] px-4 py-2 text-sm font-bold text-white hover:bg-[#A4161A] transition-colors"
                >
                  <Phone className="h-4 w-4" />
                  {t('common.callNow')}
                </a>
                <a
                  href={getWhatsAppUrl(
                    sanitizeDisplayPhone(contact?.phone, '+977 970-9030500'),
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
      </section>
    </div>
  );
}
