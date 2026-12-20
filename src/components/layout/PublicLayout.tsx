import React, { useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Building2,
  CheckCircle2,
  ChevronDown,
  Eye,
  Facebook,
  Instagram,
  Mail,
  Menu,
  MessageCircle,
  Phone,
  Star,
  Twitter,
  X,
  Youtube,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/src/components/ui/button';
import { Input, SelectField, Textarea } from '@/src/components/ui/input';
import { useAuth } from '@/src/context/AuthContext';
import { lbcApi } from '@/src/services/api';
import { feedbackSchema } from '@/src/lib/validation';
import { getTelHref, getWhatsAppUrl, sanitizeDisplayPhone } from '@/src/lib/utils';
import type { SiteSettings } from '@/src/types/lbc';

export function PublicLayout() {
  const { user, isAdmin, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [siteSettings, setSiteSettings] = useState<SiteSettings | null>(null);
  const [visitorsCount, setVisitorsCount] = useState<number | null>(null);
  const [feedbackSent, setFeedbackSent] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
    setMoreOpen(false);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    if (location.hash) {
      const targetId = location.hash.slice(1);
      const timer = window.setTimeout(() => {
        const el = document.getElementById(targetId);
        if (el) {
          const top = el.getBoundingClientRect().top + window.scrollY - 116;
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
        if (typeof res.visitors_count === 'number' && res.visitors_count > 0) {
          setVisitorsCount(res.visitors_count);
        }
      })
      .catch(() => {});
  }, []);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(feedbackSchema),
    defaultValues: {
      name: '',
      email: '',
      category: 'General Experience',
      rating: 5,
      message: '',
    },
  });

  const currentRating = Number(watch('rating') || 5);

  const onFeedbackSubmit = async (values: any) => {
    try {
      await lbcApi.submitFeedback(values);
      setFeedbackSent(true);
      reset();
      toast.success('Thank you. Your feedback has been recorded.');
    } catch (err: any) {
      toast.error(err.message || 'Unable to submit feedback');
    }
  };

  const contact = siteSettings?.contact;
  const displayAddress = contact?.address || 'Malangwa, Sarlahi, Nepal, 45800';
  const displayPhone = sanitizeDisplayPhone(contact?.phone, '+977 970-9030500');
  const displayEmail = contact?.email || 'contact@laxmibloodconnect.org';

  const primaryNav = [
    { to: '/', label: 'Home' },
    { to: '/#about', label: 'About' },
    { to: '/donors', label: 'Find Blood' },
    { to: '/campaigns', label: 'Campaigns' },
    { to: '/fundraising', label: 'Fundraiser' },
    { to: '/#contact', label: 'Contact' },
  ];

  const moreNav = [
    { to: '/gallery', label: 'Photo Gallery' },
    { to: '/hospitals', label: 'Hospitals & Blood Banks' },
    { to: '/ambulances', label: 'Emergency Ambulances' },
    { to: '/blogs', label: 'Health Blog & Guides' },
    { to: '/#team', label: 'Team & Partners' },
  ];

  const allMobileNav = [...primaryNav, ...moreNav];

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA] text-[#252525]">
      {/* Two-Tier Header Matching Approved LBC Brand */}
      <header className="sticky top-0 z-40 shadow-xs">
        {/* Top Deep-Red Contact & Visitor Utility Bar */}
        <div className="bg-[#A4161A] text-white">
          <div className="mx-auto max-w-[1440px] flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-1.5 text-xs sm:text-[13px]">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5 shrink-0" />
                <span>
                  <strong className="font-semibold">Contact:</strong> {displayAddress}
                </span>
              </span>

              <a
                href={`tel:${displayPhone.replace(/[^\d+]/g, '')}`}
                className="inline-flex items-center gap-1.5 hover:text-red-100 transition-colors"
              >
                <Phone className="h-3.5 w-3.5 shrink-0" />
                <span>
                  <strong className="font-semibold">Call Us:</strong> {displayPhone}
                </span>
              </a>

              <span className="hidden md:inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-0.5 text-xs font-medium">
                <Eye className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Visitors:{visitorsCount && visitorsCount > 0 ? <strong className="ml-1 font-bold">{visitorsCount}</strong> : null}
                </span>
              </span>
            </div>

            <div className="hidden sm:flex items-center gap-1.5">
              <Link
                to="/#contact"
                aria-label="Laxmi Blood Connects Facebook updates"
                className="flex h-6 w-6 items-center justify-center rounded-[2px] bg-white text-[#555555] hover:text-[#A4161A] transition-colors"
              >
                <Facebook className="h-3.5 w-3.5" />
              </Link>
              <Link
                to="/#contact"
                aria-label="Laxmi Blood Connects Twitter updates"
                className="flex h-6 w-6 items-center justify-center rounded-[2px] bg-white text-[#555555] hover:text-[#A4161A] transition-colors"
              >
                <Twitter className="h-3.5 w-3.5" />
              </Link>
              <a
                href={`mailto:${displayEmail}`}
                aria-label="Email Laxmi Blood Connects"
                className="flex h-6 w-6 items-center justify-center rounded-[2px] bg-white text-[#555555] hover:text-[#A4161A] transition-colors"
              >
                <Mail className="h-3.5 w-3.5" />
              </a>
              <Link
                to="/gallery"
                aria-label="Laxmi Blood Connects photo gallery"
                className="flex h-6 w-6 items-center justify-center rounded-[2px] bg-white text-[#555555] hover:text-[#A4161A] transition-colors"
              >
                <Instagram className="h-3.5 w-3.5" />
              </Link>
              <Link
                to="/blogs"
                aria-label="Laxmi Blood Connects community stories"
                className="flex h-6 w-6 items-center justify-center rounded-[2px] bg-white text-[#555555] hover:text-[#A4161A] transition-colors"
              >
                <Youtube className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>

        {/* Main White Navigation Bar */}
        <div className="border-b border-gray-200 bg-white">
          <div className="mx-auto max-w-7xl flex items-center justify-between gap-4 px-4 sm:px-6 py-2.5">
            {/* Logo + Stacked Action Buttons */}
            <div className="flex items-center gap-4 shrink-0">
              <Link to="/" className="flex items-center shrink-0">
                <img
                  src="/assets/lbc-logo-full.png"
                  alt="Laxmi Blood Connects"
                  className="h-11 sm:h-12 w-auto object-contain"
                />
              </Link>

              <div className="hidden sm:flex flex-col gap-1 shrink-0">
                <Link
                  to="/donor-register"
                  className="rounded-[4px] bg-[#B71C1C] hover:bg-[#991515] px-3.5 py-1 text-center text-xs font-bold uppercase tracking-wide text-white leading-tight transition-colors whitespace-nowrap"
                >
                  Donate Blood
                </Link>
                <Link
                  to="/donors#request-blood"
                  className="rounded-[4px] bg-[#026AA7] hover:bg-[#005587] px-3.5 py-1 text-center text-xs font-bold uppercase tracking-wide text-white leading-tight transition-colors whitespace-nowrap"
                >
                  Request Blood
                </Link>
              </div>
            </div>

            {/* Clean, Spacious Primary Navigation */}
            <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-6 text-sm font-semibold text-[#B71C1C]">
              {primaryNav.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="hover:text-[#252525] transition-colors whitespace-nowrap shrink-0"
                >
                  {item.label}
                </Link>
              ))}

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMoreOpen((v) => !v)}
                  onBlur={() => window.setTimeout(() => setMoreOpen(false), 180)}
                  className="inline-flex items-center gap-1 hover:text-[#252525] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  aria-expanded={moreOpen}
                >
                  <span>Services</span>
                  <ChevronDown className={`h-4 w-4 transition-transform ${moreOpen ? 'rotate-180' : ''}`} />
                </button>
                {moreOpen && (
                  <div className="absolute right-0 mt-2 w-56 rounded-xl border border-gray-200 bg-white py-2 shadow-lg z-50">
                    {moreNav.map((item) => (
                      <Link
                        key={item.to}
                        to={item.to}
                        onClick={() => setMoreOpen(false)}
                        className="block px-4 py-2.5 text-sm font-medium text-gray-800 hover:bg-red-50 hover:text-[#B71C1C] transition-colors"
                      >
                        {item.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </nav>

            {/* Primary Account Action & Mobile Toggle */}
            <div className="flex items-center gap-2 shrink-0">
              {user ? (
                <div className="hidden sm:flex items-center gap-2">
                  <Button asChild size="sm" variant={isAdmin ? 'secondary' : 'default'}>
                    <Link to={isAdmin ? '/lbc/developer' : '/dashboard'}>
                      {isAdmin ? 'Developer Console' : 'My Account'}
                    </Link>
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => logout()}>
                    Sign Out
                  </Button>
                </div>
              ) : (
                <div className="hidden sm:flex items-center gap-2">
                  <Link
                    to="/login"
                    className="rounded-lg border border-[#B71C1C] px-4 py-2 text-xs font-bold uppercase tracking-wide text-[#B71C1C] hover:bg-[#B71C1C] hover:text-white transition-colors whitespace-nowrap"
                  >
                    Sign In
                  </Link>
                </div>
              )}

              <button
                type="button"
                aria-label="Toggle navigation menu"
                onClick={() => setMobileOpen((v) => !v)}
                className="lg:hidden rounded-lg p-2 text-[#B71C1C] hover:bg-red-50 cursor-pointer"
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
                  className="rounded-lg bg-[#B71C1C] px-3 py-2.5 text-center text-sm font-bold text-white"
                >
                  Donate Blood
                </Link>
                <Link
                  to="/donors#request-blood"
                  className="rounded-lg bg-[#026AA7] px-3 py-2.5 text-center text-sm font-bold text-white"
                >
                  Request Blood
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
                      <Link to={isAdmin ? '/lbc/developer' : '/dashboard'}>
                        {isAdmin ? 'Developer Console' : 'My Account'}
                      </Link>
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => logout()}>
                      Sign Out
                    </Button>
                  </>
                ) : (
                  <>
                    <Button asChild size="sm" variant="outline" className="flex-1">
                      <Link to="/login">Sign In</Link>
                    </Button>
                    <Button asChild size="sm" className="flex-1">
                      <Link to="/register">Create Account</Link>
                    </Button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      {/* Organization Footer */}
      <footer className="border-t border-red-900/30 bg-[#A4161A] text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5 text-lg font-bold">
              <img
                src="/assets/lbc-logo-mark.png"
                alt="Laxmi Blood Connects logo"
                className="h-8 w-8 rounded-md bg-white p-1 object-contain"
              />
              <span className="font-display">Laxmi Blood Connects</span>
            </div>
            <p className="text-sm text-red-100 leading-relaxed">
              Coordinating voluntary blood donations, verified hospitals, emergency transport, and humanitarian patient relief across Nepal.
            </p>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-white mb-3">Blood & Emergency</h4>
            <ul className="space-y-2 text-sm text-red-100">
              <li><Link to="/donors" className="hover:text-white">Search Blood Donors</Link></li>
              <li><Link to="/donor-register" className="hover:text-white">Donor Registration</Link></li>
              <li><Link to="/hospitals" className="hover:text-white">Hospitals & Blood Banks</Link></li>
              <li><Link to="/ambulances" className="hover:text-white">Ambulance Directory</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-white mb-3">Community & Relief</h4>
            <ul className="space-y-2 text-sm text-red-100">
              <li><Link to="/gallery" className="hover:text-white">Photo Gallery</Link></li>
              <li><Link to="/campaigns" className="hover:text-white">Blood Donation Campaigns</Link></li>
              <li><Link to="/blogs" className="hover:text-white">Medical & Community Blogs</Link></li>
              <li><Link to="/fundraising" className="hover:text-white">Donate to LBC</Link></li>
              <li><Link to="/fundraising#beneficiary" className="hover:text-white">Apply for Assistance</Link></li>
            </ul>
          </div>

          <div className="space-y-2.5 text-sm text-red-100">
            <h4 className="text-sm font-semibold text-white mb-3">Contact Desk</h4>
            <p>{displayAddress}</p>
            <p className="font-mono-num font-semibold text-white">{displayPhone}</p>
            <div className="flex flex-wrap gap-2 pt-1">
              <a
                href={getTelHref(displayPhone)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-[#A4161A] hover:bg-red-50 transition-colors"
              >
                <Phone className="h-3.5 w-3.5" />
                Call
              </a>
              <a
                href={getWhatsAppUrl(displayPhone, 'Hello Laxmi Blood Connects, I need assistance.')}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 transition-colors"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                WhatsApp
              </a>
            </div>
            <p className="pt-1 break-all">Email: {displayEmail}</p>
          </div>
        </div>

        <div className="border-t border-white/20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-red-100">
            <p>&copy; {new Date().getFullYear()} Laxmi Blood Connects (LBC). Non-profit Humanitarian Blood Network.</p>
            <div className="flex items-center gap-4">
              <Link to="/dashboard" className="hover:text-white">My Account</Link>
              <Link to="/donor-register" className="hover:text-white">Donate Blood</Link>
            </div>
          </div>
        </div>
      </footer>

      {/* Feedback Section Below Footer (Per Approved Layout Specification) */}
      <section aria-labelledby="footer-feedback-heading" className="bg-white border-t border-gray-200 py-10 px-4 sm:px-6">
        <div className="mx-auto max-w-3xl">
          <div className="mb-6">
            <h2 id="footer-feedback-heading" className="text-xl font-bold text-[#252525]">
              Share Your Feedback With LBC
            </h2>
            <p className="text-sm text-gray-600 mt-1">
              Help us improve blood donor response times, hospital listings, and emergency dispatch coordination.
            </p>
          </div>

          {feedbackSent ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 text-emerald-800">
                <CheckCircle2 className="h-5 w-5 shrink-0" />
                <p className="text-sm font-medium">Thank you for your feedback. Our team reviews every submission.</p>
              </div>
              <Button size="sm" variant="outline" onClick={() => setFeedbackSent(false)}>
                Send Another
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onFeedbackSubmit)} className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl border border-gray-200 bg-[#F8F9FA] p-6">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Your Name *</label>
                <Input placeholder="Full name" {...register('name')} />
                {errors.name && <p className="mt-1 text-xs text-[#A4161A]">{String(errors.name.message)}</p>}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Email (Optional)</label>
                <Input type="email" placeholder="you@example.com" {...register('email')} />
                {errors.email && <p className="mt-1 text-xs text-[#A4161A]">{String(errors.email.message)}</p>}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Category</label>
                <SelectField {...register('category')}>
                  <option value="General Experience">General Experience</option>
                  <option value="Donor Directory">Donor Directory</option>
                  <option value="Hospital & Blood Bank Info">Hospital & Blood Bank Info</option>
                  <option value="Ambulance Service">Ambulance Service</option>
                  <option value="Donations & Relief">Donations & Relief</option>
                </SelectField>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Rating (1 to 5)</label>
                <div className="flex items-center gap-1.5 h-10">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setValue('rating', star)}
                      className="p-1 cursor-pointer"
                      aria-label={`Rate ${star} out of 5`}
                    >
                      <Star
                        className={`h-5 w-5 ${
                          star <= currentRating ? 'fill-[#D62828] text-[#D62828]' : 'text-gray-300'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-gray-700">Message *</label>
                <Textarea placeholder="Tell us about your experience or suggest an update..." {...register('message')} />
                {errors.message && <p className="mt-1 text-xs text-[#A4161A]">{String(errors.message.message)}</p>}
              </div>

              <div className="sm:col-span-2 flex justify-end">
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? 'Submitting...' : 'Submit Feedback'}
                </Button>
              </div>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
