import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Ambulance,
  ArrowRight,
  Building2,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Droplet,
  HandHeart,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent } from '@/src/components/ui/card';
import { StatusTag } from '@/src/components/common/StatusTag';
import { lbcApi } from '@/src/services/api';
import { formatDate, getDonorEligibilityInfo, getTelHref, getWhatsAppUrl, isSafeHttpUrl, isSafeImageUrl, MEDICAL_ELIGIBILITY_NOTE, sanitizeDisplayPhone } from '@/src/lib/utils';
import type {
  BeneficiaryApplication,
  BlogPost,
  BloodRequestSummary,
  Campaign,
  Donor,
  GalleryPhoto,
  HeroSlide,
  OrganizationPaymentSettings,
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
    blood_units_collected: number;
    active_campaigns: number;
    completed_campaigns: number;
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

const QUICK_SERVICES = [
  {
    to: '/donors',
    title: 'Find Blood Donors',
    description: 'Filter verified donors by blood group, district, and municipality and call directly.',
    icon: Droplet,
  },
  {
    to: '/hospitals',
    title: 'Hospitals & Blood Banks',
    description: 'Locate partner hospitals and regional blood storage centers on the interactive map.',
    icon: Building2,
  },
  {
    to: '/ambulances',
    title: 'Emergency Ambulances',
    description: 'Reach 24/7 ambulance services with direct call, WhatsApp, and Google Maps directions.',
    icon: Ambulance,
  },
  {
    to: '/fundraising',
    title: 'Support & Relief',
    description: 'Contribute via QR transfer or apply for verified patient financial assistance.',
    icon: HandHeart,
  },
];

export function HomePage() {
  const [data, setData] = useState<HomepagePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [slideIndex, setSlideIndex] = useState(0);

  const activeSlides = (() => {
    const custom = (data?.hero_slides || []).filter((s) => s.is_active !== false && isSafeImageUrl(s.image_url));
    return custom.length > 0 ? custom : DEFAULT_HERO_SLIDES;
  })();

  const galleryPreview = (data?.gallery_preview || []).filter((g) => isSafeImageUrl(g.image_url));

  useEffect(() => {
    if (slideIndex >= activeSlides.length) {
      setSlideIndex(0);
    }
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

  return (
    <div className="bg-[#F8F9FA]">
      {/* 1. First Full-Screen Pure Photo Slideshow (Admin-Managed Image URLs) */}
      <section
        aria-label="Laxmi Blood Connect photo slideshow"
        className="group relative w-full h-[calc(100vh-7.25rem)] min-h-[440px] max-h-[820px] overflow-hidden bg-neutral-900"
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
              className="absolute left-4 top-1/2 -translate-y-1/2 rounded-full bg-black/40 p-2 text-white opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-black/60 transition-opacity cursor-pointer"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label="Next slide"
              onClick={() => setSlideIndex((prev) => (prev + 1) % activeSlides.length)}
              className="absolute right-4 top-1/2 -translate-y-1/2 rounded-full bg-black/40 p-2 text-white opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-black/60 transition-opacity cursor-pointer"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2">
              {activeSlides.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  aria-label={`Show slide ${idx + 1}`}
                  onClick={() => setSlideIndex(idx)}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    idx === slideIndex ? 'w-7 bg-white' : 'w-2 bg-white/55 hover:bg-white/80'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </section>

      {/* 2. Headline & Live Blood Request Status Tracker */}
      <section className="bg-white border-b border-gray-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 sm:py-16 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="space-y-4 max-w-2xl">
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight text-[#252525] leading-tight text-balance">
              {hero?.headline || 'Every Drop Connects a Life Across Nepal.'}
            </h1>
            <p className="text-base sm:text-lg text-gray-600 leading-relaxed">
              {hero?.subheadline ||
                'Laxmi Blood Connect unites voluntary blood donors, emergency requests, ambulances, and community relief in one clear, easy-to-use platform.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Button asChild size="lg" className="h-12 px-7 text-base">
              <Link to="/donors">
                {hero?.primary_cta || 'Find Blood Now'}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-12 px-7 text-base">
              <Link to="/donor-register">{hero?.secondary_cta || 'Become a Donor'}</Link>
            </Button>
          </div>
        </div>

        {/* Live Admin-Controlled Blood Request Status Strip */}
        <div className="border-t border-gray-200 bg-[#F8F9FA]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#252525]">
                  Live Blood Request Status
                </h2>
                <p className="text-sm sm:text-base text-gray-600 mt-0.5">
                  Updated directly by administrators as requests are received and fulfilled.
                </p>
              </div>
              <Link
                to="/donors#request-blood"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#D62828] hover:underline whitespace-nowrap"
              >
                Submit or Track Request
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
              <div className="rounded-xl border border-gray-200 bg-white p-6">
                <p className="text-sm font-medium text-gray-600">Pending Requests</p>
                <p className="font-mono-num text-4xl font-extrabold text-[#D62828] mt-2">
                  {loading ? '—' : pendingRequests}
                </p>
                <p className="text-xs text-gray-500 mt-1">Open cases waiting for blood</p>
              </div>

              <div className="rounded-xl border border-gray-200 bg-white p-6">
                <p className="text-sm font-medium text-gray-600">Fulfilled Requests</p>
                <p className="font-mono-num text-4xl font-extrabold text-emerald-700 mt-2">
                  {loading ? '—' : fulfilledRequests}
                </p>
                <p className="text-xs text-gray-500 mt-1">Cases solved by our team</p>
              </div>

              <div className="rounded-xl border border-gray-200 bg-white p-6">
                <p className="text-sm font-medium text-gray-600">Total Requests Solved &amp; Open</p>
                <p className="font-mono-num text-4xl font-extrabold text-[#252525] mt-2">
                  {loading ? '—' : totalRequestsHandled}
                </p>
                <p className="text-xs text-gray-500 mt-1">Total blood requests tracked</p>
              </div>

              <div className="rounded-xl border border-gray-200 bg-white p-6">
                <p className="text-sm font-medium text-gray-600">Approved Voluntary Donors</p>
                <p className="font-mono-num text-4xl font-extrabold text-[#252525] mt-2">
                  {loading ? '—' : (stats?.verified_donors ?? 0)}
                </p>
                <p className="text-xs text-gray-500 mt-1">Verified donors ready to help</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Quick Access Directory (Clear Navigation for Every Visitor) */}
      <section className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 mx-auto max-w-7xl">
        <div className="mb-10 max-w-2xl">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#252525]">
            How Can We Help You Today?
          </h2>
          <p className="text-base text-gray-600 mt-2">
            Go directly to the service you need with one click.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {QUICK_SERVICES.map((svc) => {
            const Icon = svc.icon;
            return (
              <Link
                key={svc.to}
                to={svc.to}
                className="group rounded-2xl border border-gray-200 bg-white p-6 sm:p-7 flex flex-col justify-between gap-5 hover:border-[#D62828]/50 transition-colors"
              >
                <div className="space-y-4">
                  <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-[#D62828]">
                    <Icon className="h-6 w-6" />
                  </div>
                  <div className="space-y-2">
                    <h3 className="font-display text-lg font-bold text-[#252525] group-hover:text-[#D62828] transition-colors">
                      {svc.title}
                    </h3>
                    <p className="text-sm text-gray-600 leading-relaxed">
                      {svc.description}
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#D62828]">
                  Open Section
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 4. About LBC + Mission & Vision */}
      <section id="about" className="scroll-mt-28 bg-white border-y border-gray-200 py-16 sm:py-20 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          <div className="lg:col-span-5 space-y-4">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#252525] text-balance">
              {about?.title || 'About Laxmi Blood Connect (LBC)'}
            </h2>
            <p className="text-base text-gray-600 leading-relaxed">
              {about?.summary}
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <Button asChild size="default">
                <Link to="/donors#request-blood">Submit Blood Request</Link>
              </Button>
              <Button asChild variant="outline" size="default">
                <Link to="/hospitals">Explore Medical Map</Link>
              </Button>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-8 lg:pl-6 lg:border-l lg:border-gray-200">
            <div className="space-y-3">
              <p className="text-sm font-semibold text-[#D62828]">01. Our Mission</p>
              <h3 className="font-display text-xl font-bold text-[#252525]">Rapid &amp; Safe Blood Access</h3>
              <p className="text-base text-gray-600 leading-relaxed">{about?.mission}</p>
            </div>
            <div className="space-y-3">
              <p className="text-sm font-semibold text-[#D62828]">02. Our Vision</p>
              <h3 className="font-display text-xl font-bold text-[#252525]">Zero Preventable Delays</h3>
              <p className="text-base text-gray-600 leading-relaxed">{about?.vision}</p>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Featured Voluntary Donors */}
      <section className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 mx-auto max-w-7xl">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#252525]">
              Featured Voluntary Donors
            </h2>
            <p className="text-base text-gray-600 mt-1.5">
              Verified community donors available for emergency blood calls.
            </p>
          </div>
          <Button asChild variant="outline">
            <Link to="/donors">View All Donors</Link>
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
          {(data?.featured_donors || []).map((donor) => {
            const eligibility = getDonorEligibilityInfo(donor.last_donation_date, donor.availability);
            return (
              <Card key={donor.id}>
                <CardContent className="p-6 space-y-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      {donor.profile_image ? (
                        <img
                          src={donor.profile_image}
                          alt={donor.full_name}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="h-14 w-14 rounded-full object-cover border border-gray-200"
                        />
                      ) : (
                        <div className="h-14 w-14 rounded-full bg-gray-100 border border-gray-200 flex items-center justify-center font-bold text-lg text-[#252525]">
                          {donor.full_name.slice(0, 1)}
                        </div>
                      )}
                      <div>
                        <h3 className="font-semibold text-base text-[#252525]">{donor.full_name}</h3>
                        <p className="text-sm text-gray-500">
                          {donor.municipality_name || donor.address}
                          {donor.district_name ? ` · ${donor.district_name}` : ''}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono-num text-xl font-extrabold text-[#D62828]">
                      {donor.blood_group}
                    </span>
                  </div>

                  <div className="text-sm text-gray-600 space-y-1.5">
                    <p>Last donation: <span className="text-gray-800">{formatDate(donor.last_donation_date)}</span></p>
                    {eligibility.inRecoveryWindow && eligibility.nextEligibleDateFormatted && (
                      <p className="text-amber-700 font-medium">
                        Available again on {eligibility.nextEligibleDateFormatted} (3-month recovery)
                      </p>
                    )}
                    {donor.phone && (
                      <p className="font-mono-num text-gray-900 font-semibold">Mobile: {donor.phone}</p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-gray-100">
                    <StatusTag status={eligibility.effectiveAvailability} />
                    <div className="flex items-center gap-3">
                      {donor.phone && (
                        <Button asChild size="sm">
                          <a href={`tel:${donor.phone.replace(/[^\d+]/g, '')}`}>
                            <Phone className="h-3.5 w-3.5" />
                            Call
                          </a>
                        </Button>
                      )}
                      <Link
                        to={`/donors?donor=${donor.id}`}
                        className="text-sm font-semibold text-[#D62828] hover:underline"
                      >
                        Request
                      </Link>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <p className="mt-8 text-sm text-gray-500 leading-relaxed max-w-4xl">
          {MEDICAL_ELIGIBILITY_NOTE}
        </p>
      </section>

      {/* 6. Campaign Highlights */}
      <section className="bg-white border-y border-gray-200 py-16 sm:py-20 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#252525]">
                Blood Donation Campaigns
              </h2>
              <p className="text-base text-gray-600 mt-1.5">
                Ongoing, upcoming, and completed community blood drives.
              </p>
            </div>
            <Button asChild variant="outline">
              <Link to="/campaigns">All Campaigns</Link>
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
            {(data?.campaigns || []).slice(0, 3).map((camp) => (
              <Card key={camp.id} className="overflow-hidden flex flex-col">
                <div className="h-48 bg-gray-100 border-b border-gray-200 overflow-hidden">
                  {camp.cover_image ? (
                    <img
                      src={camp.cover_image}
                      alt={camp.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center text-gray-400">
                      <Calendar className="h-9 w-9" />
                    </div>
                  )}
                </div>
                <CardContent className="p-6 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-sm text-gray-500">
                      <StatusTag status={camp.status} />
                      <span className="font-mono-num">{formatDate(camp.event_date)}</span>
                    </div>
                    <h3 className="font-display text-lg font-bold text-[#252525] leading-snug">{camp.title}</h3>
                    <p className="text-sm text-gray-600 flex items-center gap-1.5">
                      <MapPin className="h-4 w-4 shrink-0 text-[#D62828]" />
                      <span className="truncate">{camp.venue}</span>
                    </p>
                  </div>

                  <div className="pt-3 border-t border-gray-100 flex items-center justify-between text-sm">
                    <span className="font-mono-num text-gray-700">
                      {camp.units_verified ? `${camp.blood_units_collected} units verified` : `${camp.total_participants} participants`}
                    </span>
                    <Link to={`/campaigns/${camp.id}`} className="font-semibold text-[#D62828] hover:underline">
                      View Details
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* 6b. Photo Gallery Preview (Shown when Admin publishes photos) */}
      {galleryPreview.length > 0 && (
        <section className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 mx-auto max-w-7xl">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#252525]">
                Photo Gallery
              </h2>
              <p className="text-base text-gray-600 mt-1.5">
                Highlights from our blood donation camps and community outreach.
              </p>
            </div>
            <Button asChild variant="outline">
              <Link to="/gallery">View Full Gallery</Link>
            </Button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {galleryPreview.map((photo) => (
              <Link
                key={photo.id}
                to="/gallery"
                className="group rounded-xl border border-gray-200 bg-white overflow-hidden hover:border-[#D62828]/50 transition-colors"
              >
                <div className="aspect-[4/3] bg-gray-100 overflow-hidden">
                  <img
                    src={photo.image_url}
                    alt={photo.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="p-4">
                  <p className="text-xs font-semibold text-[#D62828]">{photo.category}</p>
                  <p className="font-display text-base font-bold text-[#252525] line-clamp-1 mt-0.5">
                    {photo.title}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 7. Fundraising & Health Stories */}
      <section className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 mx-auto max-w-7xl space-y-16">
        {/* Humanitarian Relief */}
        <div>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#252525]">
                Humanitarian Relief &amp; Patient Support
              </h2>
              <p className="text-base text-gray-600 mt-1.5">
                Support LBC operations or assist verified medical patients directly.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button asChild>
                <Link to="/fundraising">Donate to LBC</Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/fundraising#beneficiary">Apply for Assistance</Link>
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-7">
            {(data?.beneficiaries || []).map((ben) => (
              <Card key={ben.id}>
                <CardContent className="p-6 space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-sm text-gray-500">
                        {ben.public_display_name || ben.full_name} · {ben.district_name || 'Nepal'}
                      </p>
                      <h3 className="font-display text-xl font-bold text-[#252525] mt-1">
                        {ben.case_title}
                      </h3>
                    </div>
                    <StatusTag status={ben.status} />
                  </div>

                  <p className="text-base text-gray-600 line-clamp-3 leading-relaxed">{ben.detailed_description}</p>

                  <div className="pt-3 flex justify-end border-t border-gray-100">
                    <Button asChild variant="outline">
                      <Link to={`/fundraising?support=${ben.id}`}>Support Case</Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        {/* Red Volunteer Banner */}
        <div className="rounded-2xl bg-[#A4161A] text-white p-8 sm:p-12 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
          <div className="space-y-3 max-w-2xl">
            <p className="text-sm font-semibold text-red-100">Volunteer &amp; Donor Mobilization</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight">
              Join Our Volunteer Corps &amp; Voluntary Donor Network
            </h2>
            <p className="text-base text-red-50 leading-relaxed">
              Create your account once to save your blood group, address, and donation history — then apply to donate blood in seconds whenever needed.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Button asChild size="lg" className="bg-white text-[#A4161A] hover:bg-red-50 h-12 px-6 text-base">
              <Link to="/donor-register">Register as Donor</Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="border-white/60 bg-transparent text-white hover:bg-white/15 h-12 px-6 text-base">
              <Link to="/register">Create Account</Link>
            </Button>
          </div>
        </div>

        {/* Health & Community Stories */}
        <div>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#252525]">
                Health &amp; Community Stories
              </h2>
              <p className="text-base text-gray-600 mt-1.5">
                Helpful guides for blood donors and community updates.
              </p>
            </div>
            <Button asChild variant="outline">
              <Link to="/blogs">Read All Articles</Link>
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
            {(data?.blogs || []).map((blog) => (
              <Card key={blog.id} className="overflow-hidden flex flex-col">
                <div className="h-44 bg-gray-100 border-b border-gray-200 overflow-hidden">
                  {blog.cover_image ? (
                    <img
                      src={blog.cover_image}
                      alt={blog.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center text-gray-400">
                      <Building2 className="h-8 w-8" />
                    </div>
                  )}
                </div>
                <CardContent className="p-6 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <p className="text-sm text-gray-500">
                      {blog.category_name || 'Guide'} · {formatDate(blog.published_at || blog.created_at)}
                    </p>
                    <h3 className="font-display text-lg font-bold text-[#252525] leading-snug">{blog.title}</h3>
                    <p className="text-sm text-gray-600 line-clamp-2 leading-relaxed">{blog.excerpt}</p>
                  </div>
                  <Link to={`/blogs/${blog.slug}`} className="text-sm font-semibold text-[#D62828] hover:underline">
                    Read Article
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* 8. Team Members, Supporting Partners & Contact */}
      <section id="team" className="scroll-mt-28 bg-white border-t border-gray-200 py-16 sm:py-20 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl space-y-16">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#252525] mb-2">
              Leadership &amp; Coordination Team
            </h2>
            <p className="text-base text-gray-600 mb-10">
              Medical advisors, dispatch coordinators, and community stewards.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {(data?.team_members || []).map((member) => (
                <Card key={member.id}>
                  <CardContent className="p-6 space-y-4">
                    <div className="flex items-center gap-3.5">
                      {member.profile_image ? (
                        <img
                          src={member.profile_image}
                          alt={member.full_name}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="h-14 w-14 rounded-full object-cover border border-gray-200"
                        />
                      ) : (
                        <div className="h-14 w-14 rounded-full bg-gray-100 border border-gray-200 flex items-center justify-center font-bold text-gray-700">
                          <Users className="h-5 w-5" />
                        </div>
                      )}
                      <div>
                        <h3 className="font-semibold text-base text-[#252525]">{member.full_name}</h3>
                        <p className="text-sm text-[#D62828] font-medium">{member.designation}</p>
                      </div>
                    </div>
                    <p className="text-sm text-gray-600 leading-relaxed">{member.description}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>

          <div id="partners" className="scroll-mt-28">
            <div className="mb-8">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#252525]">
                Supporting Organizations &amp; Partners
              </h2>
              <p className="text-base text-gray-600 mt-1.5">
                Partner hospitals, youth organizations, and logistics collectives supporting our mission.
              </p>
            </div>

            {marqueePartners.length > 0 && (
              <div className="relative overflow-hidden rounded-2xl border border-gray-200 bg-[#F8F9FA] py-10">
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
                        <p className="mt-3 font-display text-base font-bold text-[#252525] line-clamp-2">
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
            )}
          </div>

          {/* Direct Contact Summary */}
          <div id="contact" className="scroll-mt-28 rounded-2xl border border-gray-200 bg-[#F8F9FA] p-8 grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="flex items-start gap-3.5">
              <Phone className="h-6 w-6 text-[#D62828] mt-0.5 shrink-0" />
              <div className="space-y-2.5">
                <div>
                  <p className="text-sm font-medium text-gray-500">Contact &amp; Emergency Support</p>
                  <p className="font-mono-num text-lg font-bold text-[#252525] mt-0.5">
                    {sanitizeDisplayPhone(contact?.phone, '+977 970-9030500')}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={getTelHref(sanitizeDisplayPhone(contact?.phone, '+977 970-9030500'))}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#D62828] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#A4161A] transition-colors"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    Call Now
                  </a>
                  <a
                    href={getWhatsAppUrl(
                      sanitizeDisplayPhone(contact?.phone, '+977 970-9030500'),
                      'Hello Laxmi Blood Connects, I need assistance.'
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition-colors"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    WhatsApp
                  </a>
                </div>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <MapPin className="h-6 w-6 text-[#D62828] mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-medium text-gray-500">Coordination Center</p>
                <p className="text-base font-medium text-[#252525] mt-0.5">
                  {contact?.address || 'Malangwa, Sarlahi, Nepal, 45800'}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <ShieldCheck className="h-6 w-6 text-[#D62828] mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-medium text-gray-500">Verification &amp; Inquiries</p>
                <p className="text-base font-medium text-[#252525] mt-0.5 break-all">
                  {contact?.email || 'contact@laxmibloodconnect.org'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
