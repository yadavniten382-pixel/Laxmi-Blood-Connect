import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  Droplet,
  ExternalLink,
  Images,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent } from '@/src/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/src/components/ui/dialog';
import { StatusTag } from '@/src/components/common/StatusTag';
import { Reveal, useCountUp } from '@/src/components/common/Reveal';
import { PartnerMarquee } from '@/src/components/common/PartnerMarquee';
import { AutoHorizontalSlider } from '@/src/components/common/AutoHorizontalSlider';
import { useLanguage } from '@/src/context/LanguageContext';
import { getCachedHomepageSnapshot, lbcApi } from '@/src/services/api';
import {
  formatDate,
  getTelHref,
  getWhatsAppUrl,
  isSafeHttpUrl,
  isSafeImageUrl,
  PRIMARY_PHONE,
  SECONDARY_PHONE,
} from '@/src/lib/utils';
import type {
  Campaign,
  GalleryPhoto,
  PartnerOrganization,
  SiteSettings,
  TeamMember,
} from '@/src/types/lbc';

interface AboutPayload {
  site_settings: SiteSettings;
  stats: {
    verified_donors: number;
    blood_requests_pending: number;
    blood_requests_fulfilled: number;
    blood_requests_total: number;
    total_campaigns: number;
  };
  partners: PartnerOrganization[];
  team_members?: TeamMember[];
  campaigns: Campaign[];
}

export function AboutPage() {
  const { lang, t } = useLanguage();
  const [data, setData] = useState<AboutPayload | null>(() => getCachedHomepageSnapshot());
  const [gallery, setGallery] = useState<GalleryPhoto[]>([]);
  const [allCampaigns, setAllCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(() => !getCachedHomepageSnapshot());
  const [pendingPartner, setPendingPartner] = useState<PartnerOrganization | null>(null);
  const [pendingTeamMember, setPendingTeamMember] = useState<{
    name: string;
    designation: string;
    profileUrl: string;
  } | null>(null);
  const [activeGalleryCategory, setActiveGalleryCategory] = useState('All');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [selectedPillar, setSelectedPillar] = useState<{
    label: string;
    title: string;
    text: string;
  } | null>(null);

  useEffect(() => {
    Promise.all([
      lbcApi.getHomepageData(),
      lbcApi.getGalleryPhotos().catch(() => ({ photos: [] })),
      lbcApi.getCampaigns('').catch(() => ({ campaigns: [] })),
    ])
      .then(([homeRes, galRes, campRes]) => {
        setData(homeRes as AboutPayload);
        setGallery((galRes.photos || []).filter((p) => isSafeImageUrl(p.image_url)));
        setAllCampaigns(campRes.campaigns || homeRes.campaigns || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const about = data?.site_settings?.about;
  const contact = data?.site_settings?.contact;
  const partners = data?.partners || [];
  const teamMembers = (data?.team_members || [])
    .filter((m) => m.is_active !== false)
    .slice()
    .sort((a, b) => (Number(a.display_order) || 9999) - (Number(b.display_order) || 9999));

  const totalCampaignsValue = data?.stats?.total_campaigns ?? allCampaigns.length;
  const fulfilledValue = data?.stats?.blood_requests_fulfilled ?? 0;
  const verifiedDonorsValue = data?.stats?.verified_donors ?? 0;

  const campaignsCount = useCountUp(totalCampaignsValue, !loading, 850);
  const donationsCount = useCountUp(fulfilledValue, !loading, 900);
  const donorsCount = useCountUp(verifiedDonorsValue, !loading, 950);

  const galleryCategories = useMemo(() => {
    const set = new Set<string>();
    for (const p of gallery) {
      if (p.category) set.add(p.category);
    }
    return ['All', ...Array.from(set)];
  }, [gallery]);

  const filteredGallery = useMemo(() => {
    const list =
      activeGalleryCategory === 'All'
        ? gallery
        : gallery.filter((p) => p.category === activeGalleryCategory);
    return list.slice(0, 12);
  }, [gallery, activeGalleryCategory]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      if (e.key === 'ArrowRight') {
        setLightboxIndex((prev) => (prev === null ? null : (prev + 1) % filteredGallery.length));
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev - 1 + filteredGallery.length) % filteredGallery.length
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIndex, filteredGallery.length]);

  const getInitials = (name: string) =>
    String(name || '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase();

  const activePhoto = lightboxIndex !== null ? filteredGallery[lightboxIndex] : null;
  const campaignsToShow = (allCampaigns.length > 0 ? allCampaigns : data?.campaigns || []).slice(0, 6);

  return (
    <div className="min-h-screen">
      {/* 1. Organization Overview & Impact Hero */}
      <section className="relative bg-white/90 border-b border-gray-200/80 py-14 sm:py-20 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <Reveal className="lg:col-span-7 space-y-4">
              <p className="text-xs sm:text-sm font-bold uppercase tracking-wider text-[#B91C1C]">
                About Our Organization
              </p>
              <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#1F242D] leading-tight text-balance">
                {lang === 'ne' ? t('about.defaultTitle') : about?.title || t('about.defaultTitle')}
              </h1>
              <p className="text-base sm:text-lg text-gray-600 leading-relaxed max-w-[65ch] whitespace-pre-line">
                {lang === 'ne'
                  ? t('about.defaultSummary')
                  : about?.summary || t('about.defaultSummary')}
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <Button asChild size="lg">
                  <Link to="/donors">
                    <Droplet className="h-4 w-4" />
                    Find Blood Donors
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <Link to="/donor-register">Become a Voluntary Donor</Link>
                </Button>
              </div>
            </Reveal>

            <Reveal delay={100} className="lg:col-span-5">
              <div className="rounded-2xl border border-[#D62828]/20 bg-gradient-to-br from-[#FFF5F5] via-white to-[#F8F9FA] p-6 sm:p-7 shadow-xs space-y-5">
                <h2 className="font-display text-lg font-bold text-[#1F242D]">
                  Our Impact Till Now
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-3.5">
                  <div className="flex items-center justify-between rounded-xl border border-[#D62828]/20 bg-white px-4 py-3.5">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#FEF2F2] text-[#D62828]">
                        <Calendar className="h-5 w-5" />
                      </span>
                      <div>
                        <p className="text-xs font-semibold text-gray-600">Total Campaigns Done</p>
                        <p className="text-[11px] text-gray-400">Cumulative community camps</p>
                      </div>
                    </div>
                    <span className="font-mono-num text-2xl sm:text-3xl font-extrabold text-[#D62828]">
                      {loading ? '—' : campaignsCount}
                    </span>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-emerald-600/20 bg-white px-4 py-3.5">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                        <ShieldCheck className="h-5 w-5" />
                      </span>
                      <div>
                        <p className="text-xs font-semibold text-gray-600">Blood Cases Solved</p>
                        <p className="text-[11px] text-gray-400">Verified fulfilled requests</p>
                      </div>
                    </div>
                    <span className="font-mono-num text-2xl sm:text-3xl font-extrabold text-emerald-700">
                      {loading ? '—' : donationsCount}
                    </span>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-gray-200 bg-white px-4 py-3.5">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#FFF5F5] text-[#A4161A]">
                        <Droplet className="h-5 w-5" />
                      </span>
                      <div>
                        <p className="text-xs font-semibold text-gray-600">Verified Donors</p>
                        <p className="text-[11px] text-gray-400">Active voluntary directory</p>
                      </div>
                    </div>
                    <span className="font-mono-num text-2xl sm:text-3xl font-extrabold text-[#1F242D]">
                      {loading ? '—' : donorsCount}
                    </span>
                  </div>
                </div>
              </div>
            </Reveal>
          </div>

          {/* Mission & Vision — Parallel horizontal slider on mobile with See more */}
          {(() => {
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
              <div className="space-y-2.5 pt-2">
                <div
                  className="flex flex-nowrap overflow-x-auto snap-x snap-mandatory gap-3.5 pb-2 md:pb-0 md:grid md:grid-cols-2 md:gap-6 md:overflow-visible scroll-smooth"
                  style={{ scrollbarWidth: 'thin' }}
                >
                  {pillars.map((pillar, idx) => {
                    const needsSeeMore = pillar.text.length > 95 || pillar.text.includes('\n');
                    return (
                      <Reveal
                        key={pillar.label}
                        delay={idx === 0 ? 60 : 120}
                        className="snap-start shrink-0 w-[70vw] min-w-[240px] max-w-[320px] md:w-auto md:min-w-0 md:max-w-none"
                      >
                        <div className="h-full rounded-2xl border border-gray-200/90 bg-[#FAF8F8] p-5 sm:p-7 flex flex-col justify-between gap-3">
                          <div className="space-y-2 sm:space-y-3">
                            <p className="text-xs sm:text-sm font-bold text-[#D62828]">{pillar.label}</p>
                            <h2 className="font-display text-lg sm:text-2xl font-bold text-[#1F242D] leading-snug">
                              {pillar.title}
                            </h2>
                            <p className="text-sm sm:text-base text-gray-600 leading-relaxed whitespace-pre-line line-clamp-3 md:line-clamp-none">
                              {pillar.text}
                            </p>
                          </div>
                          {needsSeeMore && (
                            <button
                              type="button"
                              onClick={() => setSelectedPillar(pillar)}
                              className="inline-flex items-center gap-1 self-start text-xs font-bold text-[#B91C1C] hover:underline cursor-pointer md:hidden"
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
                <p className="md:hidden text-center text-[11px] text-gray-400">
                  {lang === 'ne' ? 'अर्को हेर्न दायाँ/बायाँ स्लाइड गर्नुहोस्' : 'Swipe left or right to view both'}
                </p>
              </div>
            );
          })()}
        </div>
      </section>

      {/* 2. Team Members (Single-Line Horizontal Slider; Swipeable on Mobile) */}
      {teamMembers.length > 0 && (
        <section id="team" className="scroll-mt-28 py-14 sm:py-20 px-4 sm:px-6 lg:px-8 mx-auto max-w-7xl">
          <div className="mb-8 sm:mb-10 flex items-center justify-center">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1F242D] text-center">
              {t('team.title')}
            </h2>
          </div>

          <div
            id="about-team-slider"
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
                      {member.profile_image && isSafeImageUrl(member.profile_image) ? (
                        <img
                          src={member.profile_image}
                          alt={member.full_name}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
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
                      {member.profile_image && isSafeImageUrl(member.profile_image) ? (
                        <img
                          src={member.profile_image}
                          alt={member.full_name}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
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
        </section>
      )}

      {/* 3. Partner & Supporting Organizations */}
      {partners.length > 0 && (
        <section id="partners" className="scroll-mt-28 bg-white/85 border-y border-gray-200/80 py-14 sm:py-18 px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-7xl space-y-8">
            <div className="space-y-2">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1F242D]">
                {t('partners.title')}
              </h2>
              <p className="text-base text-gray-600">{t('partners.subtitle')}</p>
            </div>

            <PartnerMarquee
              partners={partners}
              onSelectPartner={setPendingPartner}
              containerClassName="bg-white"
            />
          </div>
        </section>
      )}

      {/* 4. Campaigns Section (with Total Campaigns Counter) */}
      <section id="campaigns" className="scroll-mt-28 py-14 sm:py-18 px-4 sm:px-6 lg:px-8 mx-auto max-w-7xl space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-lg border border-[#D62828]/25 bg-[#FEF2F2] px-3 py-1 text-xs font-bold text-[#B91C1C]">
              <Calendar className="h-3.5 w-3.5" />
              <span className="font-mono-num">
                {loading ? '—' : totalCampaignsValue} Total Campaigns Done Till Now
              </span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1F242D]">
              Blood Donation Campaigns
            </h2>
            <p className="text-sm sm:text-base text-gray-600 max-w-2xl">
              Explore our community mobilization camps across Nepal. The cumulative counter updates automatically whenever administrators publish new campaigns.
            </p>
          </div>
          <Button asChild variant="outline">
            <Link to="/campaigns">
              <span>View All Campaigns</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>

        {campaignsToShow.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-gray-500">
              No published campaigns yet. Check back soon for upcoming blood donation drives.
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {campaignsToShow.map((camp) => (
              <Card key={camp.id} className="overflow-hidden flex flex-col">
                <div className="h-44 bg-gray-100 border-b border-gray-200 overflow-hidden">
                  {camp.cover_image && isSafeImageUrl(camp.cover_image) ? (
                    <img
                      src={camp.cover_image}
                      alt={camp.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center text-gray-400">
                      <Calendar className="h-8 w-8" />
                    </div>
                  )}
                </div>
                <CardContent className="pt-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <StatusTag status={camp.status} />
                      <span className="text-xs text-gray-500 font-mono-num">
                        {formatDate(camp.event_date)}
                      </span>
                    </div>
                    <h3 className="font-display text-base font-bold text-[#1F242D] line-clamp-2">
                      {camp.title}
                    </h3>
                    <p className="text-xs text-gray-600 line-clamp-2 flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-[#D62828] shrink-0" />
                      <span>
                        {camp.venue}
                        {camp.district_name ? `, ${camp.district_name}` : ''}
                      </span>
                    </p>
                  </div>
                  <Link
                    to={`/campaigns/${camp.id}`}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#B91C1C] hover:underline"
                  >
                    <span>Campaign Details</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* 5. Photo Gallery Section */}
      <section id="gallery" className="scroll-mt-28 bg-white/85 border-y border-gray-200/80 py-14 sm:py-18 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1F242D]">
                {t('gallery.title')}
              </h2>
              <p className="text-sm sm:text-base text-gray-600">
                {t('gallery.subtitle')}
              </p>
            </div>
            <Button asChild variant="outline">
              <Link to="/gallery">
                <Images className="h-4 w-4" />
                <span>Open Full Gallery</span>
              </Link>
            </Button>
          </div>

          {galleryCategories.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {galleryCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setActiveGalleryCategory(cat);
                    setLightboxIndex(null);
                  }}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    activeGalleryCategory === cat
                      ? 'bg-[#D62828] text-white'
                      : 'bg-white border border-gray-200 text-gray-700 hover:border-[#D62828]/50 hover:text-[#D62828]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}

          {filteredGallery.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-gray-500">
                No gallery photos published yet.
              </CardContent>
            </Card>
          ) : (
            <AutoHorizontalSlider
              ariaLabel="About page photo gallery slideshow"
              speedPxPerSec={30}
              resumeDelayMs={2000}
              paused={lightboxIndex !== null}
              gapClassName="gap-4"
              hintText="Drag or swipe left/right to browse photos • Click any photo to enlarge"
            >
              {filteredGallery.map((photo, idx) => (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => setLightboxIndex(idx)}
                  className="group relative aspect-[4/3] w-[240px] sm:w-[280px] shrink-0 overflow-hidden rounded-xl border border-gray-200 bg-gray-100 text-left cursor-pointer"
                >
                  <img
                    src={photo.image_url}
                    alt={photo.title}
                    loading="lazy"
                    draggable={false}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 pointer-events-none"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent p-3">
                    <p className="text-xs font-bold text-white line-clamp-1">{photo.title}</p>
                    {photo.category && (
                      <p className="text-[10px] text-white/80 line-clamp-1">{photo.category}</p>
                    )}
                  </div>
                </button>
              ))}
            </AutoHorizontalSlider>
          )}
        </div>
      </section>

      {/* 6. Direct Contact Card */}
      <section className="py-14 px-4 sm:px-6 lg:px-8 mx-auto max-w-7xl">
        <div className="rounded-2xl border border-gray-200/90 bg-white shadow-xs p-6 sm:p-10 grid grid-cols-1 md:grid-cols-3 gap-7">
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

      {/* Gallery Lightbox */}
      {activePhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
          onClick={() => setLightboxIndex(null)}
        >
          <button
            type="button"
            aria-label="Close lightbox"
            onClick={() => setLightboxIndex(null)}
            className="absolute right-4 top-4 rounded-full bg-white/15 p-2 text-white hover:bg-white/25 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
          <div
            className="max-w-4xl w-full space-y-3 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={activePhoto.image_url}
              alt={activePhoto.title}
              referrerPolicy="no-referrer"
              className="mx-auto max-h-[75vh] w-auto rounded-lg object-contain bg-black"
            />
            <div className="text-white space-y-0.5">
              <p className="font-display text-lg font-bold">{activePhoto.title}</p>
              {activePhoto.caption && (
                <p className="text-xs text-white/80 max-w-2xl mx-auto">{activePhoto.caption}</p>
              )}
            </div>
          </div>
        </div>
      )}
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

      {/* Mission / Vision Full Detail Dialog */}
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
    </div>
  );
}
