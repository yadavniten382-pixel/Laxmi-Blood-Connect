import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Ambulance, ArrowUpRight, Bell, Check, FileText, HeartHandshake, Lock, LogOut, MessageCircle, MessageSquare, Phone, Shield, ShieldCheck, User, Users, Droplet, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/src/components/ui/card';
import { Input, SelectField, Textarea } from '@/src/components/ui/input';
import { LocationSelector } from '@/src/components/common/LocationSelector';
import { StatusTag } from '@/src/components/common/StatusTag';
import { FormSectionSkeleton } from '@/src/components/common/SkeletonLoaders';
import { useAuth } from '@/src/context/AuthContext';
import { getMemoryAuthToken, lbcApi, uploadFileToStorage } from '@/src/services/api';
import { BLOOD_GROUPS, formatCurrencyNPR, formatDate, getDonorEligibilityInfo, getTelHref, getWhatsAppUrl, PRIMARY_PHONE, SECONDARY_PHONE } from '@/src/lib/utils';
import type {
  AmbulanceService,
  AppNotification,
  BeneficiaryApplication,
  BlogPost,
  BloodRequest,
  DonorApplication,
  FeedbackItem,
  OrganizationDonation,
  Profile,
} from '@/src/types/lbc';

type UserTab =
  | 'profile'
  | 'donor'
  | 'requests'
  | 'ambulances'
  | 'blogs'
  | 'donations'
  | 'beneficiaries'
  | 'feedback'
  | 'notifications'
  | 'settings';

export function UserDashboardPage() {
  const { user, isAdmin, isSuperAdmin, updateProfile, refreshUser, logout } = useAuth();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);
  const [tab, setTab] = useState<UserTab>('profile');
  const [loading, setLoading] = useState(true);
  const [dashboard, setDashboard] = useState<{
    profile: Profile;
    donor_applications: DonorApplication[];
    blood_requests: BloodRequest[];
    blogs: BlogPost[];
    donations: OrganizationDonation[];
    beneficiary_applications: BeneficiaryApplication[];
    ambulance_submissions: AmbulanceService[];
    feedback: FeedbackItem[];
    notifications: AppNotification[];
  } | null>(null);

  const [profileForm, setProfileForm] = useState<Partial<Profile>>({});
  const [pwdForm, setPwdForm] = useState({ current_password: '', new_password: '' });
  const emptyAmbForm = {
    service_name: '',
    provider_name: '',
    authorized_person: '',
    vehicle_number: '',
    contact_number: '',
    province_id: '',
    district_id: '',
    municipality_id: '',
    address: '',
    service_details: '',
    availability_status: 'available',
  };
  const [ambForm, setAmbForm] = useState(emptyAmbForm);
  const [ambSubmitting, setAmbSubmitting] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await lbcApi.getMyDashboard();
      setDashboard(res);
      setProfileForm(res.profile);
    } catch (err: any) {
      toast.error(err.message || 'Unable to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refreshUser().catch(() => {});
    load();
  }, [refreshUser]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateProfile(profileForm);
      toast.success('Profile updated');
      load();
    } catch (err: any) {
      toast.error(err.message || 'Failed to update profile');
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await uploadFileToStorage('profile-images', file);
      setProfileForm((p) => ({ ...p, avatar_url: url }));
      await updateProfile({ avatar_url: url });
      toast.success('Profile photo updated');
    } catch (err: any) {
      toast.error(err.message || 'Upload failed');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const token = getMemoryAuthToken();
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(pwdForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Password update failed');
      setPwdForm({ current_password: '', new_password: '' });
      toast.success('Password updated successfully');
    } catch (err: any) {
      toast.error(err.message || 'Failed to update password');
    }
  };

  const unreadCount = dashboard?.notifications.filter((n) => !n.is_read).length || 0;

  const handleSubmitAmbulance = async (e: React.FormEvent) => {
    e.preventDefault();
    setAmbSubmitting(true);
    try {
      await lbcApi.submitUserAmbulance(ambForm);
      setAmbForm(emptyAmbForm);
      toast.success('Ambulance details submitted for admin verification. It will appear publicly once approved.');
      await load();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to submit ambulance details');
    } finally {
      setAmbSubmitting(false);
    }
  };

  const navItems: Array<{ id: UserTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'profile', label: 'My Profile', icon: User },
    { id: 'donor', label: 'My Donor Application', icon: Droplet },
    { id: 'requests', label: 'My Blood Requests', icon: HeartHandshake },
    { id: 'ambulances', label: 'My Ambulances', icon: Ambulance },
    { id: 'blogs', label: 'My Blogs', icon: FileText },
    { id: 'donations', label: 'My Donations', icon: HeartHandshake },
    { id: 'beneficiaries', label: 'My Beneficiary Cases', icon: FileText },
    { id: 'feedback', label: 'My Feedback', icon: MessageSquare },
    { id: 'notifications', label: `Notifications (${unreadCount})`, icon: Bell },
    { id: 'settings', label: 'Account Settings', icon: Lock },
  ];

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await logout();
      toast.success('Signed out. You can now sign in with another account.');
      navigate('/login', { replace: true });
    } catch (err: any) {
      toast.error(err?.message || 'Failed to sign out');
      setSigningOut(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10">
      <div className="mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#252525]">
            Welcome, {user?.full_name}
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            Personal LBC Nepal portal · Private records visible only to your account.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isSuperAdmin && (
            <>
              <Button asChild size="sm" className="bg-[#7F1D1D] text-white hover:bg-[#5C1313]">
                <Link to="/admin">
                  <ShieldCheck className="h-4 w-4" />
                  Super Admin
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline" className="border-[#A4161A]/40 text-[#A4161A] hover:bg-red-50">
                <Link to="/admin/donors">
                  <Shield className="h-4 w-4" />
                  Admin Panel
                </Link>
              </Button>
            </>
          )}
          {!isSuperAdmin && isAdmin && (
            <Button asChild size="sm" className="bg-[#1D3557] text-white hover:bg-[#14253D]">
              <Link to="/admin">
                <Shield className="h-4 w-4" />
                Admin Panel
              </Link>
            </Button>
          )}
          <Button asChild size="sm" variant="default">
            <Link to="/donor-register">Donate Blood (Auto-Filled)</Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link to="/blogs">Submit Article</Link>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={signingOut}
            onClick={handleSignOut}
            className="border-red-200 text-[#A4161A] hover:bg-red-50 hover:text-[#7F1D1D]"
          >
            <LogOut className="h-4 w-4" />
            {signingOut ? 'Signing Out...' : 'Sign Out'}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Sidebar Navigation */}
        <aside className="lg:col-span-3 space-y-4">
          <div className="rounded-xl border border-gray-200 bg-white p-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`w-full flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer text-left ${
                    tab === item.id
                      ? 'bg-[#D62828] text-white'
                      : 'text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
            <div className="pt-2 mt-2 border-t border-gray-100">
              <button
                type="button"
                disabled={signingOut}
                onClick={handleSignOut}
                className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-[#A4161A] hover:bg-red-50 transition-colors cursor-pointer text-left disabled:opacity-60"
              >
                <LogOut className="h-4 w-4 shrink-0" />
                <span className="truncate">{signingOut ? 'Signing Out...' : 'Sign Out'}</span>
              </button>
            </div>
          </div>

          {isSuperAdmin && (
            <div className="rounded-xl border border-[#A4161A]/30 bg-gradient-to-br from-[#7F1D1D] via-[#991B1B] to-[#B91C1C] p-4 text-white shadow-sm space-y-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 shrink-0 text-white" />
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-white">Super Admin Access</p>
                  <p className="text-[11px] text-white/80">Full control assigned to your account</p>
                </div>
              </div>
              <div className="space-y-2">
                <Link
                  to="/admin"
                  className="flex w-full items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-xs font-bold text-[#7F1D1D] hover:bg-red-50 transition-colors"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Super Admin Panel
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  to="/admin/users"
                  className="flex w-full items-center justify-between gap-2 rounded-lg border border-white/30 bg-white/15 px-3 py-2 text-xs font-semibold text-white hover:bg-white/25 transition-colors"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5" />
                    Users &amp; Roles
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  to="/admin/donors"
                  className="flex w-full items-center justify-between gap-2 rounded-lg border border-white/30 bg-white/15 px-3 py-2 text-xs font-semibold text-white hover:bg-white/25 transition-colors"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Shield className="h-3.5 w-3.5" />
                    Admin Panel
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          )}

          {!isSuperAdmin && isAdmin && (
            <div className="rounded-xl border border-[#1D3557]/25 bg-gradient-to-br from-[#1D3557] to-[#264673] p-4 text-white shadow-sm space-y-3">
              <div className="flex items-center gap-2">
                <Shield className="h-5 w-5 shrink-0 text-white" />
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-white">Admin Access</p>
                  <p className="text-[11px] text-white/80">Operations panel assigned to your account</p>
                </div>
              </div>
              <Link
                to="/admin"
                className="flex w-full items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-xs font-bold text-[#1D3557] hover:bg-slate-100 transition-colors"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Shield className="h-3.5 w-3.5" />
                  Open Admin Panel
                </span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          )}

          <div className="rounded-xl border border-gray-200 bg-white p-4 space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Direct Support Contact</p>
            <div>
              <p className="font-mono-num text-sm font-bold text-[#252525]">
                {PRIMARY_PHONE}
              </p>
              <p className="font-mono-num text-xs text-gray-600 mt-0.5">
                Secondary: {SECONDARY_PHONE}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href={getTelHref(PRIMARY_PHONE)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#D62828] px-3 py-2 text-xs font-bold text-white hover:bg-[#A4161A] transition-colors"
              >
                <Phone className="h-3.5 w-3.5" />
                Call
              </a>
              <a
                href={getWhatsAppUrl(PRIMARY_PHONE, 'Hello Laxmi Blood Connects, I need help with my account or blood request.')}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition-colors"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                WhatsApp
              </a>
            </div>
          </div>
        </aside>

        {/* Main Content Panel */}
        <div className="lg:col-span-9 space-y-6">
          {!loading && unreadCount > 0 && tab !== 'notifications' && (
            <button
              type="button"
              onClick={() => setTab('notifications')}
              className="w-full rounded-xl border border-red-200 bg-red-50 px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-red-100/70 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Bell className="h-4 w-4 text-[#D62828] shrink-0" />
                <p className="text-xs sm:text-sm font-semibold text-[#7F1D1D] truncate">
                  You have {unreadCount} unread update{unreadCount > 1 ? 's' : ''} / message{unreadCount > 1 ? 's' : ''} from LBC Nepal Admin.
                </p>
              </div>
              <span className="text-xs font-bold text-[#A4161A] shrink-0 underline">View</span>
            </button>
          )}
          {loading ? (
            <FormSectionSkeleton fields={6} />
          ) : (
            <>
              {tab === 'profile' && (
                <Card>
                  <CardHeader>
                    <CardTitle>My Profile</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={handleSaveProfile} className="space-y-4">
                      <div className="flex items-center gap-4 pb-4 border-b border-gray-100">
                        {profileForm.avatar_url ? (
                          <img
                            src={profileForm.avatar_url}
                            alt={profileForm.full_name || 'Profile'}
                            referrerPolicy="no-referrer"
                            className="h-16 w-16 rounded-full object-cover border border-gray-200"
                          />
                        ) : (
                          <div className="h-16 w-16 rounded-full bg-gray-100 border border-gray-200 flex items-center justify-center font-bold text-lg">
                            {(profileForm.full_name || 'U').slice(0, 1)}
                          </div>
                        )}
                        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-gray-300 px-3 py-2 text-xs font-medium hover:bg-gray-50">
                          <Upload className="h-3.5 w-3.5 text-[#D62828]" />
                          <span>Change Profile Photo</span>
                          <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleAvatarUpload} />
                        </label>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        <div className="sm:col-span-2 lg:col-span-2">
                          <label className="mb-1 block text-xs font-medium text-gray-700">Full Name</label>
                          <Input
                            value={profileForm.full_name || ''}
                            onChange={(e) => setProfileForm((p) => ({ ...p, full_name: e.target.value }))}
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium text-gray-700">Blood Group</label>
                          <SelectField
                            value={profileForm.blood_group || ''}
                            onChange={(e) => setProfileForm((p) => ({ ...p, blood_group: e.target.value as any }))}
                          >
                            <option value="">Not specified</option>
                            {BLOOD_GROUPS.map((bg) => (
                              <option key={bg} value={bg}>{bg}</option>
                            ))}
                          </SelectField>
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium text-gray-700">Email</label>
                          <Input value={profileForm.email || ''} disabled />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium text-gray-700">Phone Number</label>
                          <Input
                            value={profileForm.phone || ''}
                            onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))}
                          />
                        </div>
                        <div>
                          <label className="mb-1.5 block text-sm font-medium text-gray-800">Date of Birth</label>
                          <Input
                            type="date"
                            value={profileForm.date_of_birth || ''}
                            onChange={(e) => setProfileForm((p) => ({ ...p, date_of_birth: e.target.value }))}
                          />
                        </div>
                        <div className="sm:col-span-2 lg:col-span-3">
                          <label className="mb-1.5 block text-sm font-medium text-gray-800">
                            Nagrita Number (Citizenship No.)
                          </label>
                          <Input
                            placeholder="e.g., 19-01-75-01234"
                            value={profileForm.nagrita_number || ''}
                            onChange={(e) => setProfileForm((p) => ({ ...p, nagrita_number: e.target.value }))}
                          />
                          <p className="mt-1 text-xs text-gray-500">
                            Kept private for account and donor verification only.
                          </p>
                        </div>
                      </div>

                      {/* Permanent Address */}
                      <div className="space-y-3 pt-4 border-t border-gray-100">
                        <p className="text-xs font-bold uppercase tracking-wide text-[#A4161A]">Permanent Address</p>
                        <LocationSelector
                          includeWard
                          provinceId={profileForm.permanent_province_id || profileForm.province_id || ''}
                          districtId={profileForm.permanent_district_id || profileForm.district_id || ''}
                          municipalityId={profileForm.permanent_municipality_id || profileForm.municipality_id || ''}
                          wardId={profileForm.permanent_ward_id || profileForm.ward_id || ''}
                          onChange={(next) =>
                            setProfileForm((p) => ({
                              ...p,
                              permanent_province_id: next.provinceId,
                              permanent_district_id: next.districtId,
                              permanent_municipality_id: next.municipalityId,
                              permanent_ward_id: next.wardId,
                              province_id: next.provinceId,
                              district_id: next.districtId,
                              municipality_id: next.municipalityId,
                              ward_id: next.wardId,
                            }))
                          }
                        />
                        <div>
                          <label className="mb-1 block text-xs font-medium text-gray-700">Permanent Street / Tole Address</label>
                          <Input
                            value={profileForm.permanent_address || profileForm.address || ''}
                            onChange={(e) =>
                              setProfileForm((p) => ({ ...p, permanent_address: e.target.value, address: e.target.value }))
                            }
                          />
                        </div>
                      </div>

                      {/* Temporary Address */}
                      <div className="space-y-3 pt-4 border-t border-gray-100">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-bold uppercase tracking-wide text-[#A4161A]">Temporary Address</p>
                          <label className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
                            <input
                              type="checkbox"
                              className="accent-[#D62828]"
                              checked={profileForm.temporary_same_as_permanent !== false}
                              onChange={(e) =>
                                setProfileForm((p) => ({
                                  ...p,
                                  temporary_same_as_permanent: e.target.checked,
                                }))
                              }
                            />
                            Same as permanent address
                          </label>
                        </div>

                        {profileForm.temporary_same_as_permanent === false && (
                          <div className="rounded-xl border border-gray-200 bg-[#F8F9FA] p-4 space-y-3">
                            <LocationSelector
                              includeWard
                              provinceId={profileForm.temporary_province_id || ''}
                              districtId={profileForm.temporary_district_id || ''}
                              municipalityId={profileForm.temporary_municipality_id || ''}
                              wardId={profileForm.temporary_ward_id || ''}
                              onChange={(next) =>
                                setProfileForm((p) => ({
                                  ...p,
                                  temporary_province_id: next.provinceId,
                                  temporary_district_id: next.districtId,
                                  temporary_municipality_id: next.municipalityId,
                                  temporary_ward_id: next.wardId,
                                }))
                              }
                            />
                            <div>
                              <label className="mb-1 block text-xs font-medium text-gray-700">Temporary Street / Tole Address</label>
                              <Input
                                value={profileForm.temporary_address || ''}
                                onChange={(e) => setProfileForm((p) => ({ ...p, temporary_address: e.target.value }))}
                              />
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Recent Blood Donation History */}
                      <div className="space-y-3 pt-4 border-t border-gray-100">
                        <p className="text-xs font-bold uppercase tracking-wide text-[#A4161A]">Blood Donation History</p>
                        <div className="rounded-xl border border-gray-200 bg-[#F8F9FA] p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <p className="text-xs font-medium text-gray-700">Have you donated blood before?</p>
                            <div className="flex gap-4">
                              <label className="flex items-center gap-2 text-xs cursor-pointer">
                                <input
                                  type="radio"
                                  className="accent-[#D62828]"
                                  checked={!profileForm.has_donated_before}
                                  onChange={() =>
                                    setProfileForm((p) => ({ ...p, has_donated_before: false, last_donation_date: '' }))
                                  }
                                />
                                No
                              </label>
                              <label className="flex items-center gap-2 text-xs cursor-pointer">
                                <input
                                  type="radio"
                                  className="accent-[#D62828]"
                                  checked={Boolean(profileForm.has_donated_before)}
                                  onChange={() => setProfileForm((p) => ({ ...p, has_donated_before: true }))}
                                />
                                Yes
                              </label>
                            </div>
                          </div>

                          {profileForm.has_donated_before && (() => {
                            const elig = getDonorEligibilityInfo(profileForm.last_donation_date, profileForm.availability);
                            return (
                              <div>
                                <label className="mb-1 block text-xs font-medium text-gray-700">Last Donation Date</label>
                                <Input
                                  type="date"
                                  value={profileForm.last_donation_date || ''}
                                  onChange={(e) => setProfileForm((p) => ({ ...p, last_donation_date: e.target.value }))}
                                />
                                {elig.inRecoveryWindow && elig.nextEligibleDateFormatted ? (
                                  <p className="mt-1 text-xs text-amber-700">
                                    Eligible again on <strong>{elig.nextEligibleDateFormatted}</strong> (3-month recovery).
                                  </p>
                                ) : profileForm.last_donation_date ? (
                                  <p className="mt-1 text-xs text-emerald-700">Eligible to donate blood now!</p>
                                ) : null}
                              </div>
                            );
                          })()}
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-medium text-gray-700">Bio / Notes</label>
                        <Textarea
                          value={profileForm.bio || ''}
                          onChange={(e) => setProfileForm((p) => ({ ...p, bio: e.target.value }))}
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                        <Button asChild type="button" variant="outline">
                          <Link to="/donor-register">Proceed to Donate Blood &rarr;</Link>
                        </Button>
                        <Button type="submit">Save Profile</Button>
                      </div>
                    </form>
                  </CardContent>
                </Card>
              )}

              {tab === 'donor' && (
                <Card>
                  <CardHeader>
                    <CardTitle>My Donor Applications</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {dashboard?.donor_applications.length === 0 ? (
                      <div className="py-8 text-center space-y-3">
                        <p className="text-sm text-gray-600">You have not submitted a donor registration yet.</p>
                        <Button asChild size="sm"><Link to="/donor-register">Apply as Blood Donor</Link></Button>
                      </div>
                    ) : (
                      dashboard?.donor_applications.map((app) => (
                        <div key={app.id} className="rounded-lg border border-gray-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div>
                            <p className="font-semibold text-[#252525]">
                              {app.full_name} · Blood Group <span className="text-[#D62828] font-mono-num">{app.blood_group}</span>
                            </p>
                            <p className="text-xs text-gray-500">
                              Submitted {formatDate(app.created_at)} · Public Consent: {app.public_display_consent ? 'Yes' : 'No'}
                            </p>
                            {app.admin_notes && <p className="text-xs text-gray-700 mt-1">Admin note: {app.admin_notes}</p>}
                          </div>
                          <StatusTag status={app.status} />
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>
              )}

              {tab === 'requests' && (
                <Card>
                  <CardHeader>
                    <CardTitle>My Blood Requests</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {dashboard?.blood_requests.length === 0 ? (
                      <p className="text-sm text-gray-600 py-6 text-center">No blood requests submitted under your account.</p>
                    ) : (
                      dashboard?.blood_requests.map((req) => (
                        <div key={req.id} className="rounded-lg border border-gray-200 p-4 flex items-center justify-between gap-3">
                          <div>
                            <p className="font-semibold text-[#252525]">
                              {req.patient_name} — {req.required_blood_group} ({req.units_needed} unit{req.units_needed > 1 ? 's' : ''})
                              {req.blood_component ? ` · ${req.blood_component}` : ''}
                            </p>
                            <p className="text-xs text-gray-500">{req.hospital_name} · Needed {formatDate(req.required_date)}</p>
                          </div>
                          <StatusTag status={req.status} />
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>
              )}

              {tab === 'ambulances' && (
                <div className="space-y-6">
                  <Card>
                    <CardHeader>
                      <CardTitle>Submit Ambulance Service for Verification</CardTitle>
                      <p className="text-xs text-gray-600 mt-1">
                        Submitted ambulances are reviewed by an administrator first and will only appear in the public Ambulance Directory after approval.
                      </p>
                    </CardHeader>
                    <CardContent>
                      <form onSubmit={handleSubmitAmbulance} className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label className="mb-1 block text-xs font-medium text-gray-700">Ambulance Service Name *</label>
                            <Input
                              required
                              placeholder="e.g., Malangwa Red Cross Ambulance"
                              value={ambForm.service_name}
                              onChange={(e) => setAmbForm((f) => ({ ...f, service_name: e.target.value }))}
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-medium text-gray-700">Provider Organization *</label>
                            <Input
                              required
                              placeholder="Hospital / Club / Red Cross / Private"
                              value={ambForm.provider_name}
                              onChange={(e) => setAmbForm((f) => ({ ...f, provider_name: e.target.value }))}
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-medium text-gray-700">Authorized Person / Driver Name *</label>
                            <Input
                              required
                              placeholder="Full name of responsible person"
                              value={ambForm.authorized_person}
                              onChange={(e) => setAmbForm((f) => ({ ...f, authorized_person: e.target.value }))}
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-medium text-gray-700">Contact Phone Number *</label>
                            <Input
                              required
                              placeholder="+977-98..."
                              value={ambForm.contact_number}
                              onChange={(e) => setAmbForm((f) => ({ ...f, contact_number: e.target.value }))}
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-medium text-gray-700">Vehicle / Registration Number (Optional)</label>
                            <Input
                              placeholder="e.g., Ba 2 Ja 1234"
                              value={ambForm.vehicle_number}
                              onChange={(e) => setAmbForm((f) => ({ ...f, vehicle_number: e.target.value }))}
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-medium text-gray-700">Availability Status</label>
                            <SelectField
                              value={ambForm.availability_status}
                              onChange={(e) => setAmbForm((f) => ({ ...f, availability_status: e.target.value }))}
                            >
                              <option value="available">Available</option>
                              <option value="on_call">On Call</option>
                              <option value="unavailable">Unavailable</option>
                            </SelectField>
                          </div>
                        </div>

                        <LocationSelector
                          provinceId={ambForm.province_id}
                          districtId={ambForm.district_id}
                          municipalityId={ambForm.municipality_id}
                          onChange={(next) =>
                            setAmbForm((f) => ({
                              ...f,
                              province_id: next.provinceId,
                              district_id: next.districtId,
                              municipality_id: next.municipalityId,
                            }))
                          }
                        />

                        <div>
                          <label className="mb-1 block text-xs font-medium text-gray-700">Place / Station Area Address *</label>
                          <Input
                            required
                            placeholder="Ward, Tole, Hospital Gate, or Town name"
                            value={ambForm.address}
                            onChange={(e) => setAmbForm((f) => ({ ...f, address: e.target.value }))}
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-xs font-medium text-gray-700">Service Details / Facilities (Optional)</label>
                          <Textarea
                            rows={2}
                            placeholder="Oxygen support, ALS/BLS equipment, 24/7 availability, service area notes..."
                            value={ambForm.service_details}
                            onChange={(e) => setAmbForm((f) => ({ ...f, service_details: e.target.value }))}
                          />
                        </div>

                        <div className="flex justify-end">
                          <Button type="submit" disabled={ambSubmitting}>
                            {ambSubmitting ? 'Submitting...' : 'Submit Ambulance for Verification'}
                          </Button>
                        </div>
                      </form>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle>My Submitted Ambulances</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {!dashboard?.ambulance_submissions || dashboard.ambulance_submissions.length === 0 ? (
                        <p className="text-sm text-gray-600 py-6 text-center">
                          You have not submitted any ambulance details yet.
                        </p>
                      ) : (
                        dashboard.ambulance_submissions.map((amb) => {
                          const locLabel = [amb.address, amb.municipality_name, amb.district_name, amb.province_name]
                            .filter(Boolean)
                            .join(', ');
                          return (
                            <div
                              key={amb.id}
                              className="rounded-lg border border-gray-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div className="space-y-0.5">
                                <p className="font-semibold text-[#252525]">
                                  {amb.service_name}{' '}
                                  <span className="text-xs font-normal text-gray-500">· {amb.provider_name}</span>
                                </p>
                                <p className="text-xs text-gray-600">
                                  {amb.authorized_person ? `Authorized: ${amb.authorized_person} · ` : ''}
                                  <span className="font-mono-num">{amb.contact_number}</span>
                                  {amb.vehicle_number ? ` · Vehicle: ${amb.vehicle_number}` : ''}
                                </p>
                                {locLabel && <p className="text-xs text-gray-500">{locLabel}</p>}
                                {amb.admin_notes && (
                                  <p className="text-xs text-[#A4161A] mt-1">Admin note: {amb.admin_notes}</p>
                                )}
                              </div>
                              <StatusTag status={amb.verification_status || (amb.is_published ? 'approved' : 'pending')} />
                            </div>
                          );
                        })
                      )}
                    </CardContent>
                  </Card>
                </div>
              )}

              {tab === 'blogs' && (
                <Card>
                  <CardHeader>
                    <CardTitle>My Submitted Articles</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {dashboard?.blogs.length === 0 ? (
                      <div className="py-8 text-center space-y-3">
                        <p className="text-sm text-gray-600">You have not written any articles yet.</p>
                        <Button asChild size="sm"><Link to="/blogs">Write an Article</Link></Button>
                      </div>
                    ) : (
                      dashboard?.blogs.map((blog) => (
                        <div key={blog.id} className="rounded-lg border border-gray-200 p-4 flex items-center justify-between gap-3">
                          <div>
                            <p className="font-semibold text-[#252525]">{blog.title}</p>
                            <p className="text-xs text-gray-500">{blog.category_name} · {formatDate(blog.created_at)}</p>
                          </div>
                          <StatusTag status={blog.status} />
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>
              )}

              {tab === 'donations' && (
                <Card>
                  <CardHeader>
                    <CardTitle>My Donations & Receipt Status</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {dashboard?.donations.length === 0 ? (
                      <div className="py-8 text-center space-y-3">
                        <p className="text-sm text-gray-600">No donations submitted while signed in.</p>
                        <Button asChild size="sm"><Link to="/fundraising">Make a Contribution</Link></Button>
                      </div>
                    ) : (
                      dashboard?.donations.map((don) => (
                        <div key={don.id} className="rounded-lg border border-gray-200 p-4 flex items-center justify-between gap-3">
                          <div>
                            <p className="font-semibold font-mono-num text-[#252525]">{formatCurrencyNPR(don.amount)}</p>
                            <p className="text-xs text-gray-500">Ref: {don.transaction_reference} · {formatDate(don.payment_date)}</p>
                          </div>
                          <StatusTag status={don.status} />
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>
              )}

              {tab === 'beneficiaries' && (
                <Card>
                  <CardHeader>
                    <CardTitle>My Beneficiary Assistance Applications</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {dashboard?.beneficiary_applications.length === 0 ? (
                      <p className="text-sm text-gray-600 py-6 text-center">No beneficiary assistance applications submitted.</p>
                    ) : (
                      dashboard?.beneficiary_applications.map((b) => (
                        <div key={b.id} className="rounded-lg border border-gray-200 p-4 flex items-center justify-between gap-3">
                          <div>
                            <p className="font-semibold text-[#252525]">{b.case_title}</p>
                            <p className="text-xs font-mono-num text-gray-500">
                              Collected {formatCurrencyNPR(b.collected_amount)} / {formatCurrencyNPR(b.required_amount)}
                            </p>
                          </div>
                          <StatusTag status={b.status} />
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>
              )}

              {tab === 'feedback' && (
                <Card>
                  <CardHeader>
                    <CardTitle>My Submitted Feedback</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {dashboard?.feedback.length === 0 ? (
                      <p className="text-sm text-gray-600 py-6 text-center">No feedback submitted from this account.</p>
                    ) : (
                      dashboard?.feedback.map((f) => (
                        <div key={f.id} className="rounded-lg border border-gray-200 p-4 space-y-1">
                          <div className="flex items-center justify-between text-xs text-gray-500">
                            <span>{f.category} · Rating {f.rating}/5</span>
                            <span>{formatDate(f.created_at)}</span>
                          </div>
                          <p className="text-sm text-[#252525]">{f.message}</p>
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>
              )}

              {tab === 'notifications' && (
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between gap-3">
                    <CardTitle>Notifications</CardTitle>
                    {unreadCount > 0 && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          const unread = dashboard?.notifications.filter((n) => !n.is_read) || [];
                          await Promise.all(unread.map((n) => lbcApi.markNotificationRead(n.id)));
                          await load();
                        }}
                      >
                        <Check className="h-3.5 w-3.5" />
                        Mark All Read
                      </Button>
                    )}
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {dashboard?.notifications.length === 0 ? (
                      <p className="text-sm text-gray-600 py-6 text-center">You have no notifications.</p>
                    ) : (
                      dashboard?.notifications.map((n) => (
                        <div
                          key={n.id}
                          className={`rounded-lg border p-4 flex items-start justify-between gap-3 ${
                            n.is_read ? 'border-gray-200 bg-white' : 'border-red-200 bg-red-50/40'
                          }`}
                        >
                          <div>
                            <p className="font-semibold text-sm text-[#252525]">{n.title}</p>
                            <p className="text-xs text-gray-600 mt-0.5">{n.message}</p>
                            <p className="text-[11px] text-gray-400 mt-1">{formatDate(n.created_at)}</p>
                          </div>
                          {!n.is_read && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={async () => {
                                await lbcApi.markNotificationRead(n.id);
                                load();
                              }}
                            >
                              <Check className="h-3.5 w-3.5" />
                              Mark Read
                            </Button>
                          )}
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>
              )}

              {tab === 'settings' && (
                <Card>
                  <CardHeader>
                    <CardTitle>Account Settings & Security</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={handleChangePassword} className="max-w-md space-y-4">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-gray-700">Current Password</label>
                        <Input
                          type="password"
                          required
                          value={pwdForm.current_password}
                          onChange={(e) => setPwdForm((p) => ({ ...p, current_password: e.target.value }))}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-gray-700">New Password (min 8 chars)</label>
                        <Input
                          type="password"
                          required
                          minLength={8}
                          value={pwdForm.new_password}
                          onChange={(e) => setPwdForm((p) => ({ ...p, new_password: e.target.value }))}
                        />
                      </div>
                      <Button type="submit">Update Password</Button>
                    </form>

                    <div className="mt-8 pt-6 border-t border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold text-[#252525]">Switch Account / Sign Out</p>
                        <p className="text-xs text-gray-600 mt-0.5">
                          Sign out from <span className="font-medium">{user?.email}</span> to sign in with another account.
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={signingOut}
                        onClick={handleSignOut}
                        className="border-red-200 text-[#A4161A] hover:bg-red-50 hover:text-[#7F1D1D] shrink-0"
                      >
                        <LogOut className="h-4 w-4" />
                        {signingOut ? 'Signing Out...' : 'Sign Out'}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
