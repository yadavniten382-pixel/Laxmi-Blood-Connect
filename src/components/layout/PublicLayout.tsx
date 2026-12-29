import { useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import {
  AlertTriangle,
  Building2,
  ChevronDown,
  Eye,
  Facebook,
  FileText,
  Globe,
  Instagram,
  Mail,
  Menu,
  MessageCircle,
  MessageSquareHeart,
  Phone,
  X,
  Youtube,
} from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import { useAuth } from '@/src/context/AuthContext';
import { useLanguage } from '@/src/context/LanguageContext';
import { LbcChatbot } from '@/src/components/common/LbcChatbot';
import { AmbientBackground } from '@/src/components/common/AmbientBackground';
import { PWAInstallButton } from '@/src/components/common/PWAInstallButton';
import { lbcApi } from '@/src/services/api';
import { getTelHref, getWhatsAppUrl, PRIMARY_PHONE, SECONDARY_PHONE } from '@/src/lib/utils';
import type { SiteSettings } from '@/src/types/lbc';

const WHATSAPP_CHANNEL_URL = 'https://whatsapp.com/channel/0029VbCfZl5IyPtcAfwCig2f';

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.79 14.01c-.24.68-1.42 1.3-1.95 1.38-.5.07-1.13.1-1.82-.11-.42-.13-.96-.31-1.65-.61-2.91-1.25-4.81-4.18-4.96-4.38-.15-.2-1.18-1.57-1.18-3s.75-2.13 1.02-2.42c.27-.29.59-.36.79-.36.2 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.83 2.02.9 2.17.07.15.12.32.02.52-.1.2-.15.32-.29.49-.15.17-.31.38-.44.51-.15.15-.3.31-.13.6.17.29.76 1.25 1.63 2.03 1.12 1 2.07 1.31 2.36 1.46.29.15.46.12.63-.07.17-.2.73-.85.92-1.14.2-.29.39-.24.66-.15.27.1 1.71.81 2 .95.29.15.49.22.56.34.07.12.07.7-.17 1.38z" />
    </svg>
  );
}

let visitTrackedThisLoad = false;

export function PublicLayout() {
  const { user, logout } = useAuth();
  const { lang, setLang, t, applyTextOverrides } = useLanguage();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const [siteSettings, setSiteSettings] = useState<SiteSettings | null>(null);
  const [visitorsCount, setVisitorsCount] = useState<number | null>(null);
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
    setMoreOpen(false);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    if (!moreOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(event.target as Node)) {
        setMoreOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMoreOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [moreOpen]);

  useEffect(() => {
    if (location.hash) {
      const targetId = location.hash.slice(1);
      const timer = window.setTimeout(() => {
        const el = document.getElementById(targetId);
        if (el) {
          const top = el.getBoundingClientRect().top + window.scrollY - 120;
          window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
        }
      }, 90);
      return () => window.clearTimeout(timer);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [location.pathname, location.hash]);

  useEffect(() => {
    lbcApi
      .getHomepageData()
      .then((res) => {
        setSiteSettings(res.site_settings);
        if (res.site_settings?.text_overrides && typeof res.site_settings.text_overrides === 'object') {
          applyTextOverrides(res.site_settings.text_overrides);
        }
        if (typeof res.visitors_count === 'number' && res.visitors_count >= 0) {
          setVisitorsCount((prev) => (prev === null || res.visitors_count! > prev ? res.visitors_count! : prev));
        }
      })
      .catch(() => {});

    if (!visitTrackedThisLoad) {
      visitTrackedThisLoad = true;
      lbcApi
        .trackVisit()
        .then((res) => {
          if (typeof res.visitors_count === 'number' && res.visitors_count >= 0) {
            setVisitorsCount(res.visitors_count);
          }
        })
        .catch(() => {
          visitTrackedThisLoad = false;
        });
    }
  }, []);

  const contact = siteSettings?.contact;
  const displayAddress = contact?.address || 'Malangwa, Sarlahi, Nepal, 45800';
  const primaryPhone = PRIMARY_PHONE;
  const secondaryPhone = SECONDARY_PHONE;
  const displayEmail = contact?.email || 'laxmibloodconnects@gmail.com';

  const primaryNav = [
    { to: '/', label: t('nav.home') },
    { to: '/about', label: t('nav.about') },
    { to: '/donors', label: t('nav.findBlood') },
    { to: '/campaigns', label: t('nav.campaigns') },
    { to: '/fundraising', label: t('nav.fundraiser') },
    { to: '/#contact', label: t('nav.contact') },
  ];

  const moreNav = [
    { to: '/gallery', label: t('nav.gallery') },
    { to: '/hospitals', label: t('nav.hospitals') },
    { to: '/ambulances', label: t('nav.ambulances') },
    { to: '/blogs', label: t('nav.blogs') },
    { to: '/terms', label: t('nav.terms') },
    { to: '/feedback', label: t('nav.feedback') },
  ];

  const allMobileNav = [...primaryNav, ...moreNav];

  return (
    <div className="relative min-h-screen flex flex-col text-[#1F242D]">
      <AmbientBackground />
      {/* Two-Tier Header Matching Approved LBC Brand */}
      <header className="sticky top-0 z-40 shadow-sm">
        {/* Top Deep-Red Contact, Visitor & EN/नेपाली Switcher Bar */}
        <div className="bg-[#A4161A] text-white">
          <div className="mx-auto max-w-[1440px] flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-2 text-xs sm:text-[13px]">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5 shrink-0" />
                <span>
                  <strong className="font-semibold">{t('common.contactLabel')}</strong> {displayAddress}
                </span>
              </span>

              <a
                href={getTelHref(primaryPhone)}
                className="inline-flex items-center gap-1.5 hover:text-red-100 transition-colors"
              >
                <Phone className="h-3.5 w-3.5 shrink-0" />
                <span>
                  <strong className="font-semibold">{t('common.callUs')}</strong> {primaryPhone}
                </span>
              </a>

              <span className="hidden md:inline-flex items-center gap-1 text-red-100/90">
                <span className="text-white/40">|</span>
                <span className="font-medium">Secondary:</span> {secondaryPhone}
              </span>

              <span
                className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-0.5 text-xs font-medium"
                aria-label="Total website visitors"
              >
                <Eye className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {t('common.visitors')}
                  <strong className="ml-1 font-bold font-mono-num tabular-nums">
                    {visitorsCount !== null ? visitorsCount.toLocaleString() : '—'}
                  </strong>
                </span>
              </span>
            </div>

            <div className="flex w-full sm:w-auto items-center justify-between sm:justify-end gap-2 sm:gap-2.5 sm:ml-auto pt-1 sm:pt-0">
              {/* Social icons visible on mobile, tablet, and desktop */}
              <div className="flex items-center gap-1.5">
                <a
                  href="https://www.facebook.com/LBC.nepal"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Laxmi Blood Connects on Facebook"
                  title="Facebook"
                  className="flex h-6 w-6 items-center justify-center rounded-[3px] bg-white text-[#555555] hover:text-[#1877F2] transition-colors"
                >
                  <Facebook className="h-3.5 w-3.5" />
                </a>
                <a
                  href={WHATSAPP_CHANNEL_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Join Laxmi Blood Connects WhatsApp Community Channel"
                  title="WhatsApp Channel"
                  className="flex h-6 w-6 items-center justify-center rounded-[3px] bg-white text-[#555555] hover:text-[#16A34A] transition-colors"
                >
                  <WhatsAppIcon className="h-3.5 w-3.5" />
                </a>
                <a
                  href="mailto:laxmibloodconnects@gmail.com"
                  aria-label="Email Laxmi Blood Connects at laxmibloodconnects@gmail.com"
                  title="Email"
                  className="flex h-6 w-6 items-center justify-center rounded-[3px] bg-white text-[#555555] hover:text-[#A4161A] transition-colors"
                >
                  <Mail className="h-3.5 w-3.5" />
                </a>
                <a
                  href="https://www.instagram.com/lbc.nepal?dmpr=eHk3MmRhNHpidWl3"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Laxmi Blood Connects on Instagram"
                  title="Instagram"
                  className="flex h-6 w-6 items-center justify-center rounded-[3px] bg-white text-[#555555] hover:text-[#E1306C] transition-colors"
                >
                  <Instagram className="h-3.5 w-3.5" />
                </a>
                <a
                  href="https://youtube.com/@lbcnepal"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Laxmi Blood Connects on YouTube"
                  title="YouTube"
                  className="flex h-6 w-6 items-center justify-center rounded-[3px] bg-white text-[#555555] hover:text-[#FF0000] transition-colors"
                >
                  <Youtube className="h-3.5 w-3.5" />
                </a>
              </div>

              <div className="flex items-center gap-2 shrink-0">
              {/* Prominent EN / नेपाली Translation Toggle Button */}
              <PWAInstallButton
                variant="header"
                className="border-white/40 bg-white/15 text-white hover:bg-white hover:text-[#A4161A] px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs"
              />
              <div
                role="group"
                aria-label="Language switcher"
                data-no-translate
                className="inline-flex items-center rounded-md bg-white/15 p-0.5 border border-white/30"
              >
                <Globe className="h-3.5 w-3.5 ml-1.5 mr-1 text-red-100 shrink-0" />
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  aria-pressed={lang === 'en'}
                  className={`rounded-[4px] px-2 py-0.5 text-[11px] sm:text-xs font-bold transition-colors cursor-pointer ${
                    lang === 'en' ? 'bg-white text-[#A4161A] shadow-xs' : 'text-white hover:bg-white/15'
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => setLang('ne')}
                  aria-pressed={lang === 'ne'}
                  className={`rounded-[4px] px-2 py-0.5 text-[11px] sm:text-xs font-bold transition-colors cursor-pointer ${
                    lang === 'ne' ? 'bg-white text-[#A4161A] shadow-xs' : 'text-white hover:bg-white/15'
                  }`}
                >
                  नेपाली
                </button>
              </div>
              </div>
            </div>
          </div>
        </div>

        {/* Main White Navigation Bar */}
        <div className="border-b border-gray-200/90 bg-white/97">
          <div className="mx-auto max-w-[1440px] flex items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6 py-2.5 sm:py-3">
            {/* Logo + Stacked Action Buttons */}
            <div className="flex items-center gap-3 sm:gap-4 shrink-0">
              <Link to="/" className="flex items-center shrink-0">
                <img
                  src="/assets/lbc-logo-full.png?v=2"
                  alt="Laxmi Blood Connects"
                  className="h-10 sm:h-12 w-auto object-contain"
                />
              </Link>

              <div className="hidden sm:flex flex-col gap-1 shrink-0">
                <Link
                  to="/donor-register"
                  className="btn-liquid btn-liquid-primary rounded-[5px] bg-[#B71C1C] px-4 py-1 text-center text-xs font-bold uppercase tracking-wide text-white leading-tight whitespace-nowrap"
                >
                  {t('nav.donateBlood')}
                </Link>
                <Link
                  to="/donors#request-blood"
                  className="btn-liquid btn-liquid-blue rounded-[5px] bg-[#026AA7] px-4 py-1 text-center text-xs font-bold uppercase tracking-wide text-white leading-tight whitespace-nowrap"
                >
                  {t('nav.requestBlood')}
                </Link>
              </div>
            </div>

            {/* Clean, Spacious Primary Navigation */}
            <nav
              aria-label="Primary navigation"
              className="hidden lg:flex items-center gap-4 xl:gap-6 text-sm xl:text-[15px] font-semibold text-[#B71C1C]"
            >
              {primaryNav.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="hover:text-[#1F242D] transition-colors whitespace-nowrap shrink-0"
                >
                  {item.label}
                </Link>
              ))}

              <div className="relative" ref={moreMenuRef}>
                <button
                  type="button"
                  onClick={() => setMoreOpen((v) => !v)}
                  className="inline-flex items-center gap-1 hover:text-[#1F242D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  aria-expanded={moreOpen}
                  aria-haspopup="menu"
                >
                  <span>{t('nav.services')}</span>
                  <ChevronDown className={`h-4 w-4 transition-transform ${moreOpen ? 'rotate-180' : ''}`} />
                </button>
                {moreOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-60 rounded-xl border border-gray-200 bg-white py-2 shadow-lg z-50"
                  >
                    {moreNav.map((item) => (
                      <Link
                        key={item.to}
                        to={item.to}
                        role="menuitem"
                        onClick={() => setMoreOpen(false)}
                        className="block w-full px-4 py-2.5 text-sm font-medium text-gray-800 hover:bg-red-50 hover:text-[#B71C1C] transition-colors cursor-pointer"
                      >
                        {item.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </nav>

            {/* Primary Account Action, 3D SOS Help & Mobile Toggle */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              <Link
                to="/sos"
                aria-label="SOS - Verified Emergency Blood Requests"
                className="animate-sos-blink inline-flex items-center gap-1.5 rounded-lg border-2 border-[#991B1B] bg-gradient-to-b from-white via-[#FFFDFD] to-[#FEE2E2]/60 px-3 py-1.5 text-xs font-black uppercase tracking-wider text-[#B91C1C] whitespace-nowrap shrink-0 hover:text-[#7F1D1D] hover:border-[#7F1D1D]"
              >
                <span className="h-2 w-2 rounded-full bg-[#B91C1C] animate-pulse shrink-0 shadow-[0_0_8px_rgba(185,28,28,0.85)]" aria-hidden="true" />
                <AlertTriangle className="h-3.5 w-3.5 text-[#B91C1C] stroke-[2.5] shrink-0" />
                <span className="text-[#B91C1C]">SOS</span>
              </Link>

              {user ? (
                <div className="hidden sm:flex items-center gap-2">
                  <Button asChild size="sm" variant="default">
                    <Link to="/dashboard">
                      {t('nav.myAccount')}
                    </Link>
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => logout()}>
                    {t('nav.signOut')}
                  </Button>
                </div>
              ) : (
                <div className="hidden sm:flex items-center gap-2">
                  <Link
                    to="/login"
                    className="btn-liquid btn-liquid-outline rounded-lg border-2 border-[#B71C1C] px-4 py-1.5 text-xs font-bold uppercase tracking-wide text-[#B71C1C] whitespace-nowrap"
                  >
                    {t('nav.signIn')}
                  </Link>
                </div>
              )}

              <button
                type="button"
                aria-label="Toggle navigation menu"
                onClick={() => setMobileOpen((v) => !v)}
                className="lg:hidden rounded-lg p-1.5 sm:p-2 text-[#B71C1C] hover:bg-red-50 cursor-pointer"
              >
                {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
              </button>
            </div>
          </div>

          {/* Mobile / Tablet Drawer */}
          {mobileOpen && (
            <div className="lg:hidden border-t border-gray-200 bg-white px-4 py-4 space-y-4">
              <div className="sm:hidden grid grid-cols-2 gap-2">
                <Link
                  to="/donor-register"
                  className="btn-liquid btn-liquid-primary rounded-lg bg-[#B71C1C] px-3 py-2.5 text-center text-sm font-bold text-white"
                >
                  {t('nav.donateBlood')}
                </Link>
                <Link
                  to="/donors#request-blood"
                  className="btn-liquid btn-liquid-blue rounded-lg bg-[#026AA7] px-3 py-2.5 text-center text-sm font-bold text-white"
                >
                  {t('nav.requestBlood')}
                </Link>
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-sm font-semibold text-[#B71C1C]">
                {allMobileNav.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="rounded-lg px-3 py-2.5 hover:bg-red-50"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
              <div className="pt-3 border-t border-gray-100 flex flex-wrap gap-2">
                {user ? (
                  <>
                    <Button asChild size="sm" className="flex-1">
                      <Link to="/dashboard">
                        {t('nav.myAccount')}
                      </Link>
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => logout()}>
                      {t('nav.signOut')}
                    </Button>
                  </>
                ) : (
                  <>
                    <Button asChild size="sm" variant="outline" className="flex-1">
                      <Link to="/login">{t('nav.signIn')}</Link>
                    </Button>
                    <Button asChild size="sm" className="flex-1">
                      <Link to="/register">{t('nav.createAccount')}</Link>
                    </Button>
                  </>
                )}
              </div>
              <PWAInstallButton variant="drawer" />
            </div>
          )}
        </div>
      </header>

      <main className="relative z-10 flex-1">
        <Outlet />
      </main>

      {/* Organization Footer (Open feedback form removed; Feedback & Terms buttons inside red box) */}
      <footer className="relative z-10 border-t border-red-900/30 bg-[#A4161A] text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-14 grid grid-cols-1 md:grid-cols-4 gap-10">
          <div className="space-y-4">
            <div className="flex items-center gap-2.5 text-lg font-bold text-white">
              <img
                src="/assets/lbc-logo-mark.png?v=2"
                alt="Laxmi Blood Connects logo"
                className="h-9 w-9 rounded-md bg-white p-1 object-contain"
              />
              <a
                href="https://www.facebook.com/LBC.nepal"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Open Laxmi Blood Connects on Facebook"
                className="font-display underline-offset-4 hover:underline hover:text-red-100 transition-colors"
              >
                {t('brand.name')}
              </a>
            </div>
            <p className="text-sm text-red-100 leading-relaxed">
              {t('footer.tagline')}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Link
                to="/feedback"
                className="btn-liquid btn-liquid-white inline-flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-xs font-bold text-[#A4161A] shadow-xs"
              >
                <MessageSquareHeart className="h-4 w-4" />
                {t('footer.feedbackBtn')}
              </Link>
              <Link
                to="/terms"
                className="btn-liquid btn-liquid-primary inline-flex items-center gap-1.5 rounded-lg border border-white/45 bg-white/10 px-3.5 py-2 text-xs font-bold text-white"
              >
                <FileText className="h-4 w-4" />
                {t('footer.termsBtn')}
              </Link>
              <PWAInstallButton variant="footer" />
            </div>
            {/* Social Media Buttons */}
            <div className="pt-2">
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href="https://www.facebook.com/LBC.nepal"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Laxmi Blood Connects on Facebook"
                  title="Facebook"
                  className="flex h-8 w-8 items-center justify-center rounded-md bg-white text-[#555555] hover:text-[#1877F2] shadow-xs transition-colors"
                >
                  <Facebook className="h-4 w-4" />
                </a>
                <a
                  href={WHATSAPP_CHANNEL_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Join Laxmi Blood Connects WhatsApp Community Channel"
                  title="WhatsApp Channel"
                  className="flex h-8 w-8 items-center justify-center rounded-md bg-white text-[#555555] hover:text-[#16A34A] shadow-xs transition-colors"
                >
                  <WhatsAppIcon className="h-4 w-4" />
                </a>
                <a
                  href="mailto:laxmibloodconnects@gmail.com"
                  aria-label="Email Laxmi Blood Connects at laxmibloodconnects@gmail.com"
                  title="Email"
                  className="flex h-8 w-8 items-center justify-center rounded-md bg-white text-[#555555] hover:text-[#A4161A] shadow-xs transition-colors"
                >
                  <Mail className="h-4 w-4" />
                </a>
                <a
                  href="https://www.instagram.com/lbc.nepal?dmpr=eHk3MmRhNHpidWl3"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Laxmi Blood Connects on Instagram"
                  title="Instagram"
                  className="flex h-8 w-8 items-center justify-center rounded-md bg-white text-[#555555] hover:text-[#E1306C] shadow-xs transition-colors"
                >
                  <Instagram className="h-4 w-4" />
                </a>
                <a
                  href="https://youtube.com/@lbcnepal"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Laxmi Blood Connects on YouTube"
                  title="YouTube"
                  className="flex h-8 w-8 items-center justify-center rounded-md bg-white text-[#555555] hover:text-[#FF0000] shadow-xs transition-colors"
                >
                  <Youtube className="h-4 w-4" />
                </a>
              </div>
            </div>
          </div>

          <div>
            <h4 className="text-base font-bold text-white mb-3.5">{t('footer.bloodEmergency')}</h4>
            <ul className="space-y-2.5 text-sm text-red-100">
              <li><Link to="/donors" className="hover:text-white">{t('footer.searchDonors')}</Link></li>
              <li><Link to="/donor-register" className="hover:text-white">{t('footer.donorReg')}</Link></li>
              <li><Link to="/hospitals" className="hover:text-white">{t('footer.hospitals')}</Link></li>
              <li><Link to="/ambulances" className="hover:text-white">{t('footer.ambulances')}</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-base font-bold text-white mb-3.5">{t('footer.communityRelief')}</h4>
            <ul className="space-y-2.5 text-sm text-red-100">
              <li><Link to="/about" className="hover:text-white">{t('nav.about')}</Link></li>
              <li><Link to="/gallery" className="hover:text-white">{t('footer.gallery')}</Link></li>
              <li><Link to="/campaigns" className="hover:text-white">{t('footer.campaigns')}</Link></li>
              <li><Link to="/blogs" className="hover:text-white">{t('footer.blogs')}</Link></li>
              <li><Link to="/fundraising?tab=donate" className="hover:text-white">{t('footer.donateLbc')}</Link></li>
              <li><Link to="/fundraising?tab=apply#beneficiary" className="hover:text-white">{t('footer.applyAssistance')}</Link></li>
            </ul>
          </div>

          <div className="space-y-3 text-sm text-red-100">
            <h4 className="text-base font-bold text-white mb-3.5">{t('footer.contactDesk')}</h4>
            <p>{displayAddress}</p>
            <div>
              <p className="font-mono-num text-base font-bold text-white">{primaryPhone}</p>
              <p className="font-mono-num text-xs text-red-100/90 mt-0.5">
                Secondary: {secondaryPhone}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <a
                href={getTelHref(primaryPhone)}
                className="btn-liquid btn-liquid-white inline-flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-xs font-bold text-[#A4161A]"
              >
                <Phone className="h-3.5 w-3.5" />
                {t('common.call')}
              </a>
              <a
                href={getWhatsAppUrl(primaryPhone, 'Hello Laxmi Blood Connects, I need assistance.')}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition-colors"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                {t('common.whatsapp')}
              </a>
            </div>
            <p className="pt-1 break-all">Email: {displayEmail}</p>
          </div>
        </div>

        <div className="border-t border-white/20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-red-100">
            <div className="flex flex-col sm:flex-row items-center gap-1 sm:gap-3 text-center sm:text-left">
              <p>
                &copy; {new Date().getFullYear()}{' '}
                <a
                  href="https://www.facebook.com/LBC.nepal"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-white underline-offset-2 hover:underline"
                  title="Visit Laxmi Blood Connects on Facebook"
                >
                  {t('footer.copyright')}
                </a>
              </p>
              <span className="hidden sm:inline text-white/40">|</span>
              <p>
                Developed by{' '}
                <a
                  href={getWhatsAppUrl('+977-9801972382', 'Hello Niten, I want to work with you.')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-white underline-offset-2 hover:underline"
                  title="Message Niten Yadav on WhatsApp"
                >
                  Niten Yadav
                </a>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-5">
              <Link to="/terms" className="hover:text-white">{t('footer.termsBtn')}</Link>
              <Link to="/feedback" className="hover:text-white">{t('footer.feedbackBtn')}</Link>
              <Link to="/dashboard" className="hover:text-white">{t('nav.myAccount')}</Link>
              <Link to="/donor-register" className="hover:text-white">{t('nav.donateBlood')}</Link>
            </div>
          </div>
        </div>
      </footer>
      <LbcChatbot />
    </div>
  );
}
