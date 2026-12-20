/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AuthProvider } from '@/src/context/AuthContext';
import { LanguageProvider } from '@/src/context/LanguageContext';
import { ProtectedRoute } from '@/src/components/auth/ProtectedRoute';
import { PublicLayout } from '@/src/components/layout/PublicLayout';
import { AdminLayout } from '@/src/components/layout/AdminLayout';
import { HomePage } from '@/src/pages/public/HomePage';
import { DonorDirectoryPage } from '@/src/pages/public/DonorDirectoryPage';
import { DonorRegisterPage } from '@/src/pages/public/DonorRegisterPage';
import { HospitalsPage } from '@/src/pages/public/HospitalsPage';
import { AmbulancesPage } from '@/src/pages/public/AmbulancesPage';
import { CampaignDetailPage, CampaignsPage } from '@/src/pages/public/CampaignsPage';
import { BlogDetailPage, BlogsPage } from '@/src/pages/public/BlogsPage';
import { FundraisingPage } from '@/src/pages/public/FundraisingPage';
import { GalleryPage } from '@/src/pages/public/GalleryPage';
import { TermsPage } from '@/src/pages/public/TermsPage';
import { FeedbackPage } from '@/src/pages/public/FeedbackPage';
import { DeveloperLoginPage, ForgotPasswordPage, LoginPage, RegisterPage } from '@/src/pages/auth/AuthPages';
import { UserDashboardPage } from '@/src/pages/dashboard/UserDashboardPage';
import { AdminOverviewPage } from '@/src/pages/admin/AdminOverviewPage';
import {
  AdminAmbulancesPage,
  AdminBloodRequestsPage,
  AdminDonorsPage,
  AdminFacilitiesPage,
  AdminUsersPage,
} from '@/src/pages/admin/AdminCoreModules';
import {
  AdminBeneficiariesPage,
  AdminBlogsPage,
  AdminCampaignsPage,
  AdminDonationsPage,
} from '@/src/pages/admin/AdminContentModules';
import {
  AdminContentSettingsPage,
  AdminEmailNotificationsPage,
  AdminFeedbackPage,
  AdminPartnersPage,
  AdminQrSettingsPage,
  AdminReportsPage,
  AdminSettingsPage,
  AdminTeamPage,
} from '@/src/pages/admin/AdminOrgModules';
import { AdminGalleryPage, AdminHeroSlidesPage } from '@/src/pages/admin/AdminMediaModules';
import { AdminTermsPage } from '@/src/pages/admin/AdminTermsPage';

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <BrowserRouter>
          <Toaster position="top-right" richColors />
        <Routes>
          {/* Public Portal */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/donors" element={<DonorDirectoryPage />} />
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

            {/* Registered User Dashboard */}
            <Route element={<ProtectedRoute />}>
              <Route path="/dashboard" element={<UserDashboardPage />} />
            </Route>
          </Route>

          {/* Dedicated Admin / Developer Console */}
          <Route path="/lbc/developer/login" element={<DeveloperLoginPage />} />
          <Route element={<ProtectedRoute requireAdmin redirectTo="/lbc/developer/login" />}>
            <Route path="/lbc/developer" element={<AdminLayout />}>
              <Route index element={<AdminOverviewPage />} />
              <Route path="users" element={<AdminUsersPage />} />
              <Route path="donors" element={<AdminDonorsPage />} />
              <Route path="blood-requests" element={<AdminBloodRequestsPage />} />
              <Route path="hospitals" element={<AdminFacilitiesPage kind="hospital" />} />
              <Route path="blood-banks" element={<AdminFacilitiesPage kind="blood_bank" />} />
              <Route path="ambulances" element={<AdminAmbulancesPage />} />
              <Route path="campaigns" element={<AdminCampaignsPage />} />
              <Route path="blogs" element={<AdminBlogsPage />} />
              <Route path="donations" element={<AdminDonationsPage />} />
              <Route path="beneficiaries" element={<AdminBeneficiariesPage />} />
              <Route path="partners" element={<AdminPartnersPage />} />
              <Route path="team" element={<AdminTeamPage />} />
              <Route path="feedback" element={<AdminFeedbackPage />} />
              <Route path="content" element={<AdminContentSettingsPage />} />
              <Route path="qr-settings" element={<AdminQrSettingsPage />} />
              <Route path="reports" element={<AdminReportsPage />} />
              <Route path="settings" element={<AdminSettingsPage />} />
              <Route path="email-logs" element={<AdminEmailNotificationsPage />} />
              <Route path="hero-slides" element={<AdminHeroSlidesPage />} />
              <Route path="gallery" element={<AdminGalleryPage />} />
              <Route path="terms" element={<AdminTermsPage />} />
            </Route>
          </Route>

          <Route path="/admin" element={<Navigate to="/" replace />} />
          <Route path="/admin/*" element={<Navigate to="/" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
    </LanguageProvider>
  );
}
