/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AuthProvider, useAuth } from '@/src/context/AuthContext';
import { LanguageProvider } from '@/src/context/LanguageContext';
import { ProtectedRoute } from '@/src/components/auth/ProtectedRoute';
import { PublicLayout } from '@/src/components/layout/PublicLayout';
import { OfflineIndicator } from '@/src/components/common/OfflineIndicator';
import { AccessBlockedPage } from '@/src/components/common/AccessBlockedPage';
import { HomePage } from '@/src/pages/public/HomePage';

const AdminLayout = lazy(() =>
  import('@/src/components/layout/AdminLayout').then((m) => ({ default: m.AdminLayout }))
);
const AboutPage = lazy(() =>
  import('@/src/pages/public/AboutPage').then((m) => ({ default: m.AboutPage }))
);
const DonorDirectoryPage = lazy(() =>
  import('@/src/pages/public/DonorDirectoryPage').then((m) => ({ default: m.DonorDirectoryPage }))
);
const SosHelpPage = lazy(() =>
  import('@/src/pages/public/SosHelpPage').then((m) => ({ default: m.SosHelpPage }))
);
const DonorRegisterPage = lazy(() =>
  import('@/src/pages/public/DonorRegisterPage').then((m) => ({ default: m.DonorRegisterPage }))
);
const HospitalsPage = lazy(() =>
  import('@/src/pages/public/HospitalsPage').then((m) => ({ default: m.HospitalsPage }))
);
const AmbulancesPage = lazy(() =>
  import('@/src/pages/public/AmbulancesPage').then((m) => ({ default: m.AmbulancesPage }))
);
const CampaignsPage = lazy(() =>
  import('@/src/pages/public/CampaignsPage').then((m) => ({ default: m.CampaignsPage }))
);
const CampaignDetailPage = lazy(() =>
  import('@/src/pages/public/CampaignsPage').then((m) => ({ default: m.CampaignDetailPage }))
);
const BlogsPage = lazy(() =>
  import('@/src/pages/public/BlogsPage').then((m) => ({ default: m.BlogsPage }))
);
const BlogDetailPage = lazy(() =>
  import('@/src/pages/public/BlogsPage').then((m) => ({ default: m.BlogDetailPage }))
);
const FundraisingPage = lazy(() =>
  import('@/src/pages/public/FundraisingPage').then((m) => ({ default: m.FundraisingPage }))
);
const GalleryPage = lazy(() =>
  import('@/src/pages/public/GalleryPage').then((m) => ({ default: m.GalleryPage }))
);
const TermsPage = lazy(() =>
  import('@/src/pages/public/TermsPage').then((m) => ({ default: m.TermsPage }))
);
const FeedbackPage = lazy(() =>
  import('@/src/pages/public/FeedbackPage').then((m) => ({ default: m.FeedbackPage }))
);
const LoginPage = lazy(() =>
  import('@/src/pages/auth/AuthPages').then((m) => ({ default: m.LoginPage }))
);
const RegisterPage = lazy(() =>
  import('@/src/pages/auth/AuthPages').then((m) => ({ default: m.RegisterPage }))
);
const ForgotPasswordPage = lazy(() =>
  import('@/src/pages/auth/AuthPages').then((m) => ({ default: m.ForgotPasswordPage }))
);
const ResetPasswordPage = lazy(() =>
  import('@/src/pages/auth/AuthPages').then((m) => ({ default: m.ResetPasswordPage }))
);
const DeveloperLoginPage = lazy(() =>
  import('@/src/pages/auth/AuthPages').then((m) => ({ default: m.DeveloperLoginPage }))
);
const UserDashboardPage = lazy(() =>
  import('@/src/pages/dashboard/UserDashboardPage').then((m) => ({ default: m.UserDashboardPage }))
);
const AdminOverviewPage = lazy(() =>
  import('@/src/pages/admin/AdminOverviewPage').then((m) => ({ default: m.AdminOverviewPage }))
);
const AdminUsersPage = lazy(() =>
  import('@/src/pages/admin/AdminCoreModules').then((m) => ({ default: m.AdminUsersPage }))
);
const AdminDonorsPage = lazy(() =>
  import('@/src/pages/admin/AdminCoreModules').then((m) => ({ default: m.AdminDonorsPage }))
);
const AdminBloodRequestsPage = lazy(() =>
  import('@/src/pages/admin/AdminCoreModules').then((m) => ({ default: m.AdminBloodRequestsPage }))
);
const AdminFacilitiesPage = lazy(() =>
  import('@/src/pages/admin/AdminCoreModules').then((m) => ({ default: m.AdminFacilitiesPage }))
);
const AdminAmbulancesPage = lazy(() =>
  import('@/src/pages/admin/AdminCoreModules').then((m) => ({ default: m.AdminAmbulancesPage }))
);
const AdminCampaignsPage = lazy(() =>
  import('@/src/pages/admin/AdminContentModules').then((m) => ({ default: m.AdminCampaignsPage }))
);
const AdminBlogsPage = lazy(() =>
  import('@/src/pages/admin/AdminContentModules').then((m) => ({ default: m.AdminBlogsPage }))
);
const AdminDonationsPage = lazy(() =>
  import('@/src/pages/admin/AdminContentModules').then((m) => ({ default: m.AdminDonationsPage }))
);
const AdminBeneficiariesPage = lazy(() =>
  import('@/src/pages/admin/AdminContentModules').then((m) => ({ default: m.AdminBeneficiariesPage }))
);
const AdminPartnersPage = lazy(() =>
  import('@/src/pages/admin/AdminOrgModules').then((m) => ({ default: m.AdminPartnersPage }))
);
const AdminTeamPage = lazy(() =>
  import('@/src/pages/admin/AdminOrgModules').then((m) => ({ default: m.AdminTeamPage }))
);
const AdminFeedbackPage = lazy(() =>
  import('@/src/pages/admin/AdminOrgModules').then((m) => ({ default: m.AdminFeedbackPage }))
);
const AdminContentSettingsPage = lazy(() =>
  import('@/src/pages/admin/AdminOrgModules').then((m) => ({ default: m.AdminContentSettingsPage }))
);
const AdminQrSettingsPage = lazy(() =>
  import('@/src/pages/admin/AdminOrgModules').then((m) => ({ default: m.AdminQrSettingsPage }))
);
const AdminReportsPage = lazy(() =>
  import('@/src/pages/admin/AdminOrgModules').then((m) => ({ default: m.AdminReportsPage }))
);
const AdminSettingsPage = lazy(() =>
  import('@/src/pages/admin/AdminOrgModules').then((m) => ({ default: m.AdminSettingsPage }))
);
const AdminEmailNotificationsPage = lazy(() =>
  import('@/src/pages/admin/AdminOrgModules').then((m) => ({ default: m.AdminEmailNotificationsPage }))
);
const AdminHeroSlidesPage = lazy(() =>
  import('@/src/pages/admin/AdminMediaModules').then((m) => ({ default: m.AdminHeroSlidesPage }))
);
const AdminGalleryPage = lazy(() =>
  import('@/src/pages/admin/AdminMediaModules').then((m) => ({ default: m.AdminGalleryPage }))
);
const AdminPortalImagesPage = lazy(() =>
  import('@/src/pages/admin/AdminMediaModules').then((m) => ({ default: m.AdminPortalImagesPage }))
);
const AdminTermsPage = lazy(() =>
  import('@/src/pages/admin/AdminTermsPage').then((m) => ({ default: m.AdminTermsPage }))
);

function RouteFallback() {
  return (
    <div className="min-h-[40vh] flex items-center justify-center px-4">
      <div className="h-8 w-8 rounded-full border-4 border-[#D62828]/25 border-t-[#D62828] animate-spin" />
    </div>
  );
}

function PasswordRecoveryRedirect() {
  const { isPasswordRecovery } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (location.pathname === '/reset-password') return;
    const hashParams = new URLSearchParams(
      location.hash.startsWith('#') ? location.hash.slice(1) : location.hash
    );
    const searchParams = new URLSearchParams(location.search);
    const hasExpiredOtp =
      location.pathname === '/' &&
      (hashParams.get('error_code') === 'otp_expired' ||
        searchParams.get('error_code') === 'otp_expired');
    if (isPasswordRecovery || hasExpiredOtp) {
      navigate(`/reset-password${location.search}${location.hash}`, { replace: true });
    }
  }, [isPasswordRecovery, location.hash, location.pathname, location.search, navigate]);

  return null;
}

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <BrowserRouter>
          <PasswordRecoveryRedirect />
          <Toaster position="top-right" richColors />
          <OfflineIndicator />
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              {/* Public Portal */}
              <Route element={<PublicLayout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/donors" element={<DonorDirectoryPage />} />
                <Route path="/sos" element={<SosHelpPage />} />
                <Route path="/donor-register" element={<DonorRegisterPage />} />
                <Route path="/hospitals" element={<HospitalsPage />} />
                <Route path="/ambulances" element={<AmbulancesPage />} />
                <Route path="/campaigns" element={<CampaignsPage />} />
                <Route path="/campaigns/:id" element={<CampaignDetailPage />} />
                <Route path="/blogs" element={<BlogsPage />} />
                <Route path="/blogs/:slug" element={<BlogDetailPage />} />
                <Route path="/fundraising" element={<FundraisingPage />} />
                <Route path="/gallery" element={<GalleryPage />} />
                <Route path="/terms" element={<TermsPage />} />
                <Route path="/feedback" element={<FeedbackPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />

                {/* Registered User Dashboard */}
                <Route element={<ProtectedRoute />}>
                  <Route path="/dashboard" element={<UserDashboardPage />} />
                </Route>
              </Route>

              {/* Unified Admin & Super Admin Console */}
              <Route path="/admin/login" element={<DeveloperLoginPage />} />
              <Route element={<ProtectedRoute requireAdmin redirectTo="/admin/login" />}>
                <Route path="/admin" element={<AdminLayout />}>
                  {/* Accessible by both Admin (limited) and Super Admin at /admin */}
                  <Route index element={<AdminOverviewPage />} />
                  <Route path="donors" element={<AdminDonorsPage />} />
                  <Route path="blood-requests" element={<AdminBloodRequestsPage />} />
                  <Route path="hospitals" element={<AdminFacilitiesPage />} />
                  <Route path="ambulances" element={<AdminAmbulancesPage />} />
                  <Route path="campaigns" element={<AdminCampaignsPage />} />
                  <Route path="blogs" element={<AdminBlogsPage />} />
                  <Route path="beneficiaries" element={<AdminBeneficiariesPage />} />
                  <Route path="feedback" element={<AdminFeedbackPage />} />

                  {/* Super Admin ONLY routes */}
                  <Route element={<ProtectedRoute requireSuperAdmin />}>
                    <Route path="users" element={<AdminUsersPage />} />
                    <Route path="donations" element={<AdminDonationsPage />} />
                    <Route path="partners" element={<AdminPartnersPage />} />
                    <Route path="team" element={<AdminTeamPage />} />
                    <Route path="content" element={<AdminContentSettingsPage />} />
                    <Route path="qr-settings" element={<AdminQrSettingsPage />} />
                    <Route path="reports" element={<AdminReportsPage />} />
                    <Route path="settings" element={<AdminSettingsPage />} />
                    <Route path="email-logs" element={<AdminEmailNotificationsPage />} />
                    <Route path="hero-slides" element={<AdminHeroSlidesPage />} />
                    <Route path="gallery" element={<AdminGalleryPage />} />
                    <Route path="portal-images" element={<AdminPortalImagesPage />} />
                    <Route path="terms" element={<AdminTermsPage />} />
                  </Route>

                  {/* Strictly block any other /admin/* subpath */}
                  <Route
                    path="*"
                    element={
                      <AccessBlockedPage
                        title="Admin Route Blocked"
                        message="This path is not an authorized /admin page. Please use the navigation menu inside /admin."
                        backTo="/admin"
                        backLabel="Go to /admin"
                      />
                    }
                  />
                </Route>
              </Route>

              {/* Block all alternate and legacy administrator URLs (never redirect to /admin) */}
              <Route path="/lbc/developer" element={<AccessBlockedPage title="URL Permanently Blocked" />} />
              <Route path="/lbc/developer/*" element={<AccessBlockedPage title="URL Permanently Blocked" />} />
              <Route path="/superadmin" element={<AccessBlockedPage title="URL Permanently Blocked" />} />
              <Route path="/superadmin/*" element={<AccessBlockedPage title="URL Permanently Blocked" />} />
              <Route path="/super-admin" element={<AccessBlockedPage title="URL Permanently Blocked" />} />
              <Route path="/super-admin/*" element={<AccessBlockedPage title="URL Permanently Blocked" />} />
              <Route path="/admin-panel" element={<AccessBlockedPage title="URL Permanently Blocked" />} />
              <Route path="/admin-panel/*" element={<AccessBlockedPage title="URL Permanently Blocked" />} />
              <Route path="/administrator" element={<AccessBlockedPage title="URL Permanently Blocked" />} />
              <Route path="/administrator/*" element={<AccessBlockedPage title="URL Permanently Blocked" />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </LanguageProvider>
  );
}
