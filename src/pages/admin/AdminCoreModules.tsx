import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Edit2,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Globe,
  ImageIcon,
  Lock,
  MapPin,
  Maximize2,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/src/components/ui/card';
import { Input, SelectField, Textarea } from '@/src/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/src/components/ui/dialog';
import { LocationSelector } from '@/src/components/common/LocationSelector';
import { StatusTag } from '@/src/components/common/StatusTag';
import { ConfirmDialog } from '@/src/components/common/ConfirmDialog';
import { useAuth } from '@/src/context/AuthContext';
import {
  invalidatePrivateDocumentUrlCache,
  lbcApi,
  resolvePrivateDocumentUrl,
  uploadBloodRequestDocument,
} from '@/src/services/api';
import {
  BLOOD_COMPONENTS,
  BLOOD_GROUPS,
  formatDate,
  getGoogleMapsDirectionUrl,
  HOSPITAL_DEPARTMENTS,
  parseGoogleMapsCoordinates,
} from '@/src/lib/utils';
import type {
  AmbulanceService,
  BloodGroup,
  BloodRequest,
  BloodRequestSummary,
  Donor,
  DonorApplication,
  DonorAvailability,
  MedicalFacility,
  Profile,
} from '@/src/types/lbc';

function isPdfDocument(url?: string | null): boolean {
  return Boolean(url && (/\.pdf(\?|#|$)/i.test(url) || /^data:application\/pdf/i.test(url)));
}

// Small helper component that resolves public or private Supabase/Express storage paths into image thumbnails
function RequestPhotoThumbnail({
  rawUrl,
  alt,
  isPublic,
  onClick,
}: {
  rawUrl?: string;
  alt: string;
  isPublic?: boolean;
  onClick: () => void;
}) {
  const [resolved, setResolved] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setResolved(null);
    setFailed(false);
    if (!rawUrl) return;
    resolvePrivateDocumentUrl(rawUrl)
      .then((url) => {
        if (active) setResolved(url);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [rawUrl]);

  if (!rawUrl) {
    return <span className="text-gray-400 text-xs">—</span>;
  }

  const isPdf = isPdfDocument(rawUrl);

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
        className="group inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-gray-50 p-1 pr-2.5 text-xs font-semibold text-[#026AA7] hover:border-[#D62828]/50 hover:bg-red-50/40 cursor-pointer transition-colors"
        title="View uploaded form / photo"
      >
        {isPdf ? (
          <span className="flex h-9 w-9 items-center justify-center rounded bg-red-100 text-[#A4161A] shrink-0">
            <FileText className="h-4 w-4" />
          </span>
        ) : resolved && !failed ? (
          <img
            src={resolved}
            alt={alt}
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="h-9 w-9 rounded object-cover bg-white shrink-0 border border-gray-200"
          />
        ) : (
          <span className="flex h-9 w-9 items-center justify-center rounded bg-gray-200 text-gray-500 shrink-0">
            <ImageIcon className="h-4 w-4" />
          </span>
        )}
        <span className="whitespace-nowrap">{isPdf ? 'View PDF' : 'View Photo'}</span>
      </button>
      {isPublic ? (
        <span className="inline-flex items-center gap-1 rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
          <Globe className="h-2.5 w-2.5" />
          Public on SOS
        </span>
      ) : (
        <span className="inline-flex items-center gap-1 rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-500">
          <Lock className="h-2.5 w-2.5" />
          Admin only
        </span>
      )}
    </div>
  );
}

// ============================================================================
// 2. USER MANAGEMENT
// ============================================================================
export function AdminUsersPage() {
  const { user: currentUser, isSuperAdmin } = useAuth();
  const [users, setUsers] = useState<Profile[]>([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [deleteUserTarget, setDeleteUserTarget] = useState<Profile | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await lbcApi.getAdminUsers();
      setUsers(res.users);
    } catch (err: any) {
      toast.error(err.message || 'Failed to load registered users');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const needle = q.trim().toLowerCase();
  const filtered = users.filter((u) => {
    if (!needle) return true;
    return [
      u.full_name,
      u.email,
      u.phone,
      u.nagrita_number,
      u.blood_group,
      u.role,
      u.role === 'super_admin' ? 'super admin' : u.role === 'registered_user' ? 'user' : 'admin',
      u.permanent_address,
      u.temporary_address,
      u.address,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(needle);
  });

  const roleBadgeLabel = (role: Profile['role']) => {
    if (role === 'super_admin') return 'Super Admin';
    if (role === 'admin') return 'Admin';
    return 'User';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#252525]">Users &amp; Role Management</h1>
          <p className="text-sm text-gray-600">
            Assign each account&apos;s role (User, Admin with limited access, or Super Admin with full control). Admins sign in only at <strong>/lbc/admin</strong> and Super Admins sign in only at <strong>/lbc/superadmin</strong>.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="h-4 w-4 text-gray-400 absolute left-3 top-3" />
          <Input
            className="pl-9"
            placeholder="Search name, email, role, phone, blood..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        <div className="rounded-lg border border-gray-200 bg-white p-3">
          <p className="font-bold text-gray-800">User</p>
          <p className="text-gray-600 mt-0.5">Standard public account with personal dashboard access only.</p>
        </div>
        <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3">
          <p className="font-bold text-amber-900">Admin (Limited Access)</p>
          <p className="text-amber-800 mt-0.5">Opens /admin for donors, blood requests, hospitals, ambulances, campaigns, blogs, beneficiaries &amp; feedback only.</p>
        </div>
        <div className="rounded-lg border border-red-200 bg-red-50/70 p-3">
          <p className="font-bold text-[#A4161A]">Super Admin (Full Control)</p>
          <p className="text-[#7F1D1D] mt-0.5">Full control over all modules, user roles, fundraising, team, partners, media, settings, logs &amp; terms.</p>
        </div>
      </div>

      <Card>
        <CardContent className="pt-6 overflow-x-auto">
          {loading ? (
            <div className="h-40 bg-gray-100 rounded animate-pulse" />
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-gray-200 text-gray-500">
                  <th className="py-2 pr-4">Name</th>
                  <th className="py-2 pr-4">Email</th>
                  <th className="py-2 pr-4">Phone</th>
                  <th className="py-2 pr-4">Blood / Age</th>
                  <th className="py-2 pr-4">Role</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">Joined</th>
                  <th className="py-2">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-gray-500">
                      No registered users found.
                    </td>
                  </tr>
                ) : (
                  filtered.map((u) => {
                    const isSelf = currentUser?.id === u.id;
                    const isSuper = u.role === 'super_admin';
                    return (
                      <tr key={u.id}>
                        <td className="py-3 pr-4 font-semibold">{u.full_name}</td>
                        <td className="py-3 pr-4 text-gray-600">{u.email}</td>
                        <td className="py-3 pr-4 font-mono-num text-gray-700">{u.phone || '—'}</td>
                        <td className="py-3 pr-4 text-gray-700">
                          {u.blood_group || '—'}
                          {typeof u.age === 'number' ? ` · ${u.age}y` : ''}
                        </td>
                        <td className="py-3 pr-4 min-w-[155px]">
                          {isSuperAdmin && !isSelf ? (
                            <SelectField
                              aria-label={`Role for ${u.full_name}`}
                              value={u.role}
                              className="h-8 text-xs font-semibold"
                              onChange={async (e) => {
                                const nextRole = e.target.value as Profile['role'];
                                try {
                                  await lbcApi.updateAdminUserRole(u.id, { role: nextRole });
                                  toast.success(`${u.full_name} is now ${roleBadgeLabel(nextRole)}`);
                                  load();
                                } catch (err: any) {
                                  toast.error(err.message || 'Failed to update role');
                                }
                              }}
                            >
                              <option value="registered_user">User</option>
                              <option value="admin">Admin (Limited)</option>
                              <option value="super_admin">Super Admin</option>
                            </SelectField>
                          ) : (
                            <span
                              className={`inline-flex items-center rounded px-2 py-1 text-[11px] font-bold ${
                                isSuper
                                  ? 'bg-red-100 text-[#A4161A]'
                                  : u.role === 'admin'
                                    ? 'bg-amber-100 text-amber-900'
                                    : 'bg-gray-100 text-gray-700'
                              }`}
                            >
                              {roleBadgeLabel(u.role)}
                              {isSelf ? ' (You)' : ''}
                            </span>
                          )}
                        </td>
                        <td className="py-3 pr-4">
                          <span className={u.is_active ? 'text-emerald-700 font-semibold' : 'text-gray-500'}>
                            {u.is_active ? 'Active' : 'Suspended'}
                          </span>
                        </td>
                        <td className="py-3 pr-4 font-mono-num text-gray-600">
                          {u.created_at ? formatDate(u.created_at) : '—'}
                        </td>
                        <td className="py-3">
                          <div className="flex items-center gap-1.5">
                            {isSuperAdmin && !isSelf && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={async () => {
                                  try {
                                    await lbcApi.updateAdminUserRole(u.id, { is_active: !u.is_active });
                                    toast.success(u.is_active ? 'User deactivated' : 'User activated');
                                    load();
                                  } catch (err: any) {
                                    toast.error(err.message || 'Failed to update user status');
                                  }
                                }}
                              >
                                {u.is_active ? 'Deactivate' : 'Activate'}
                              </Button>
                            )}
                            {isSuperAdmin && !isSelf && !isSuper && (
                              <Button
                                size="sm"
                                variant="ghost"
                                aria-label={`Delete user ${u.full_name}`}
                                onClick={() => setDeleteUserTarget(u)}
                              >
                                <Trash2 className="h-4 w-4 text-[#A4161A]" />
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(deleteUserTarget)}
        onOpenChange={(o) => !o && setDeleteUserTarget(null)}
        title="Delete User Data"
        description={`Permanently delete ${deleteUserTarget?.full_name || 'this user'} (${deleteUserTarget?.email || ''}) from the database? This cannot be undone.`}
        confirmLabel="Delete User"
        onConfirm={async () => {
          if (!deleteUserTarget) return;
          try {
            await lbcApi.deleteAdminUser(deleteUserTarget.id);
            toast.success('User deleted from database');
            load();
          } catch (err: any) {
            toast.error(err.message || 'Failed to delete user');
          }
        }}
      />
    </div>
  );
}

// ============================================================================
// 3. DONOR MANAGEMENT
// ============================================================================
export function AdminDonorsPage() {
  const [applications, setApplications] = useState<DonorApplication[]>([]);
  const [donors, setDonors] = useState<Donor[]>([]);
  const [q, setQ] = useState('');
  const [appQ, setAppQ] = useState('');
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleteAppId, setDeleteAppId] = useState<string | null>(null);
  const [editingDonor, setEditingDonor] = useState<Donor | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [donorForm, setDonorForm] = useState({
    full_name: '',
    blood_group: 'O+' as BloodGroup,
    age: '',
    phone: '',
    email: '',
    province_id: '',
    district_id: '',
    municipality_id: '',
    ward_id: '',
    address: '',
    temporary_same_as_permanent: true,
    temporary_province_id: '',
    temporary_district_id: '',
    temporary_municipality_id: '',
    temporary_ward_id: '',
    temporary_address: '',
    last_donation_date: '',
    availability: 'available' as DonorAvailability,
    total_donations: '1',
    description: '',
    public_display_consent: true,
    show_phone_publicly: true,
    show_email_publicly: false,
    is_verified: true,
    is_featured: false,
  });
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const load = async () => {
    try {
      const res = await lbcApi.getAdminDonors();
      setApplications(res.applications);
      setDonors(res.donors);
    } catch (err: any) {
      toast.error(err.message || 'Failed to load donors and applications');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openEditDonor = (d: Donor) => {
    setEditingDonor(d);
    setDonorForm({
      full_name: d.full_name || '',
      blood_group: d.blood_group || 'O+',
      age: d.age ? String(d.age) : '',
      phone: d.phone || '',
      email: d.email || '',
      province_id: d.province_id || '',
      district_id: d.district_id || '',
      municipality_id: d.municipality_id || '',
      ward_id: d.ward_id || '',
      address: d.address || '',
      temporary_same_as_permanent: d.temporary_same_as_permanent !== false,
      temporary_province_id: d.temporary_province_id || '',
      temporary_district_id: d.temporary_district_id || '',
      temporary_municipality_id: d.temporary_municipality_id || '',
      temporary_ward_id: d.temporary_ward_id || '',
      temporary_address: d.temporary_address || '',
      last_donation_date: d.last_donation_date ? String(d.last_donation_date).slice(0, 10) : '',
      availability: d.availability || 'available',
      total_donations: String(d.total_donations ?? 1),
      description: d.description || '',
      public_display_consent: Boolean(d.public_display_consent),
      show_phone_publicly: Boolean(d.show_phone_publicly),
      show_email_publicly: Boolean(d.show_email_publicly),
      is_verified: Boolean(d.is_verified),
      is_featured: Boolean(d.is_featured),
    });
  };

  const handleSaveDonor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDonor) return;
    if (!donorForm.full_name.trim()) {
      toast.error('Donor name is required.');
      return;
    }
    setSavingEdit(true);
    try {
      await lbcApi.updateAdminDonor(editingDonor.id, {
        full_name: donorForm.full_name.trim(),
        blood_group: donorForm.blood_group,
        age: donorForm.age ? Number(donorForm.age) : undefined,
        phone: donorForm.phone.trim(),
        email: donorForm.email.trim(),
        province_id: donorForm.province_id,
        district_id: donorForm.district_id,
        municipality_id: donorForm.municipality_id,
        ward_id: donorForm.ward_id,
        address: donorForm.address.trim(),
        temporary_same_as_permanent: donorForm.temporary_same_as_permanent,
        temporary_province_id: donorForm.temporary_same_as_permanent ? '' : donorForm.temporary_province_id,
        temporary_district_id: donorForm.temporary_same_as_permanent ? '' : donorForm.temporary_district_id,
        temporary_municipality_id: donorForm.temporary_same_as_permanent ? '' : donorForm.temporary_municipality_id,
        temporary_ward_id: donorForm.temporary_same_as_permanent ? '' : donorForm.temporary_ward_id,
        temporary_address: donorForm.temporary_same_as_permanent ? '' : donorForm.temporary_address.trim(),
        last_donation_date: donorForm.last_donation_date || undefined,
        availability: donorForm.availability,
        total_donations: Number(donorForm.total_donations || 0),
        description: donorForm.description.trim(),
        public_display_consent: donorForm.public_display_consent,
        show_phone_publicly: donorForm.show_phone_publicly,
        show_email_publicly: donorForm.show_email_publicly,
        is_verified: donorForm.is_verified,
        is_featured: donorForm.is_featured,
      });
      toast.success('Donor details updated successfully');
      setEditingDonor(null);
      load();
    } catch (err: any) {
      toast.error(err.message || 'Failed to update donor');
    } finally {
      setSavingEdit(false);
    }
  };

  const approvedAppIds = new Set(donors.map((d) => d.application_id).filter(Boolean));
  const pendingApplications = applications.filter(
    (a) =>
      a.status === 'pending' &&
      !a.public_display_consent &&
      !approvedAppIds.has(a.id)
  );

  const appNeedle = appQ.trim().toLowerCase();
  const filteredApps = pendingApplications.filter((a) => {
    if (!appNeedle) return true;
    const terms = appNeedle.split(/\s+/).filter(Boolean);
    const haystack = [
      a.full_name,
      a.blood_group,
      a.phone,
      a.email,
      a.address,
      a.temporary_address,
      a.nagrita_number,
      a.description,
      a.availability,
      a.age ? `${a.age}` : '',
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return terms.every((term) => haystack.includes(term));
  });

  const donorNeedle = q.trim().toLowerCase();
  const filteredDonors = donors.filter((d) => {
    if (!donorNeedle) return true;
    const terms = donorNeedle.split(/\s+/).filter(Boolean);
    const haystack = [
      d.full_name,
      d.blood_group,
      d.phone,
      d.email,
      d.province_name,
      d.district_name,
      d.municipality_name,
      d.address,
      d.permanent_address,
      d.temporary_province_name,
      d.temporary_district_name,
      d.temporary_municipality_name,
      d.temporary_address,
      d.description,
      d.availability,
      d.availability?.replace(/_/g, ' '),
      d.age ? `${d.age}` : '',
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return terms.every((term) => haystack.includes(term));
  });
  const totalPages = Math.max(1, Math.ceil(filteredDonors.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedDonors = filteredDonors.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#252525]">Donor Management</h1>
        <p className="text-sm text-gray-600">
          Donors who tick public display consent are automatically approved, published to the public portal, and moved straight into <strong>Approved Donors</strong>. Only non-consented requests appear in Pending Donor Applications below.
        </p>
      </div>

      {/* Pending Applications (Non-Consented Only) */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base">
              Pending Donor Applications ({filteredApps.length})
            </CardTitle>
            <p className="text-xs text-gray-500 mt-1">
              Applications without public display consent awaiting admin review.
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="h-4 w-4 text-gray-400 absolute left-3 top-3" />
            <Input
              className="pl-9"
              placeholder="Search pending applications..."
              value={appQ}
              onChange={(e) => setAppQ(e.target.value)}
            />
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {filteredApps.length === 0 ? (
            <p className="text-sm text-gray-500">
              {appNeedle
                ? 'No pending donor applications match your search.'
                : 'No pending donor applications awaiting approval. Consented donors are listed automatically in Approved Donors below.'}
            </p>
          ) : (
            filteredApps.map((app) => (
              <div
                key={app.id}
                className="rounded-lg border border-gray-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-semibold text-[#252525]">{app.full_name}</span>
                    <span className="font-mono-num font-bold text-[#D62828]">{app.blood_group}</span>
                    <StatusTag status={app.status} />
                    <span className="text-[11px] font-semibold text-amber-700">
                      No user consent (admin can allow)
                    </span>
                  </div>
                  <p className="text-xs text-gray-600">
                    {app.age ? `Age: ${app.age} · ` : ''}Tel: {app.phone} · Permanent: {app.address}
                    {app.temporary_same_as_permanent === false && app.temporary_address
                      ? ` · Temp: ${app.temporary_address}`
                      : ''}
                    {app.nagrita_number ? ` · Nagrita: ${app.nagrita_number}` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    onClick={async () => {
                      try {
                        await lbcApi.reviewDonorApplication(
                          app.id,
                          'approved',
                          'Approved & allowed publicly by admin',
                          true
                        );
                        toast.success('Donor approved, moved to Approved Donors & published publicly');
                        load();
                      } catch (err: any) {
                        toast.error(err.message || 'Failed to approve donor');
                      }
                    }}
                  >
                    Approve &amp; Show Public
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      try {
                        await lbcApi.reviewDonorApplication(app.id, 'approved');
                        toast.success('Donor approved & moved to Approved Donors (hidden from public until enabled)');
                        load();
                      } catch (err: any) {
                        toast.error(err.message || 'Failed to approve donor');
                      }
                    }}
                  >
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      try {
                        await lbcApi.reviewDonorApplication(app.id, 'rejected', 'Verification incomplete');
                        toast.success('Application rejected');
                        load();
                      } catch (err: any) {
                        toast.error(err.message || 'Failed to reject application');
                      }
                    }}
                  >
                    Reject
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Delete application for ${app.full_name}`}
                    onClick={() => setDeleteAppId(app.id)}
                  >
                    <Trash2 className="h-4 w-4 text-[#A4161A]" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Approved Donors Table */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <CardTitle className="text-base">Approved Donors ({filteredDonors.length})</CardTitle>
          <div className="relative w-full sm:w-80">
            <Search className="h-4 w-4 text-gray-400 absolute left-3 top-3" />
            <Input
              className="pl-9"
              placeholder="Search name, phone, blood group, district..."
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
            />
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto space-y-4">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-gray-200 text-gray-500">
                <th className="py-2 pr-4">Donor</th>
                <th className="py-2 pr-4">Blood Group</th>
                <th className="py-2 pr-4">Contact</th>
                <th className="py-2 pr-4">Location</th>
                <th className="py-2 pr-4">Availability</th>
                <th className="py-2 pr-4">Public Portal</th>
                <th className="py-2 pr-4">Featured</th>
                <th className="py-2">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {pagedDonors.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-gray-500">
                    No donors match your search.
                  </td>
                </tr>
              ) : (
                pagedDonors.map((d) => (
                  <tr key={d.id}>
                    <td className="py-3 pr-4">
                      <div className="font-semibold text-[#252525]">{d.full_name}</div>
                      {d.age ? <div className="text-[11px] text-gray-500">Age: {d.age}</div> : null}
                    </td>
                    <td className="py-3 pr-4 font-mono-num font-bold text-[#D62828]">{d.blood_group}</td>
                    <td className="py-3 pr-4 font-mono-num text-gray-700">
                      <div>{d.phone || '—'}</div>
                      {d.email ? <div className="text-[11px] text-gray-500 truncate max-w-[160px]">{d.email}</div> : null}
                    </td>
                    <td className="py-3 pr-4 text-gray-600">
                      {d.municipality_name || d.district_name || d.address || '—'}
                    </td>
                    <td className="py-3 pr-4">
                      <SelectField
                        className="h-8 text-xs w-36"
                        value={d.availability}
                        onChange={async (e) => {
                          const nextAvail = e.target.value as DonorAvailability;
                          try {
                            const patch: Partial<Donor> =
                              nextAvail === 'available'
                                ? { availability: nextAvail, public_display_consent: true }
                                : { availability: nextAvail };
                            await lbcApi.updateAdminDonor(d.id, patch);
                            toast.success(
                              nextAvail === 'available'
                                ? 'Marked Available & published to public donor portal'
                                : 'Updated donor availability'
                            );
                            load();
                          } catch (err: any) {
                            toast.error(err.message || 'Failed to update availability');
                          }
                        }}
                      >
                        <option value="available">Available</option>
                        <option value="recently_donated">Recently Donated</option>
                        <option value="unavailable">Unavailable</option>
                      </SelectField>
                    </td>
                    <td className="py-3 pr-4">
                      <Button
                        size="sm"
                        variant={d.public_display_consent ? 'default' : 'outline'}
                        className="h-8 text-xs"
                        onClick={async () => {
                          try {
                            const nextVisible = !d.public_display_consent;
                            await lbcApi.updateAdminDonor(d.id, {
                              public_display_consent: nextVisible,
                            });
                            toast.success(
                              nextVisible
                                ? 'Donor is now visible in the public Donor Directory'
                                : 'Donor hidden from public Donor Directory'
                            );
                            load();
                          } catch (err: any) {
                            toast.error(err.message || 'Failed to update public visibility');
                          }
                        }}
                      >
                        {d.public_display_consent ? (
                          <>
                            <Eye className="h-3.5 w-3.5" />
                            Shown
                          </>
                        ) : (
                          <>
                            <EyeOff className="h-3.5 w-3.5" />
                            Hidden
                          </>
                        )}
                      </Button>
                    </td>
                    <td className="py-3 pr-4">
                      <Button
                        size="sm"
                        variant={d.is_featured ? 'secondary' : 'outline'}
                        className="h-8 text-xs"
                        onClick={async () => {
                          try {
                            await lbcApi.updateAdminDonor(d.id, { is_featured: !d.is_featured });
                            load();
                          } catch (err: any) {
                            toast.error(err.message || 'Failed to update featured status');
                          }
                        }}
                      >
                        {d.is_featured ? 'Featured' : 'Standard'}
                      </Button>
                    </td>
                    <td className="py-3">
                      <div className="flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8"
                          aria-label={`Edit donor ${d.full_name}`}
                          onClick={() => openEditDonor(d)}
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={`Delete donor ${d.full_name}`}
                          onClick={() => setDeleteId(d.id)}
                        >
                          <Trash2 className="h-4 w-4 text-[#A4161A]" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>

          <div className="flex items-center justify-between text-xs text-gray-600 pt-2">
            <span>Page {safePage} of {totalPages}</span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" disabled={safePage <= 1} onClick={() => setPage((p) => p - 1)}>Prev</Button>
              <Button size="sm" variant="outline" disabled={safePage >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Edit Donor Dialog */}
      <Dialog open={Boolean(editingDonor)} onOpenChange={(o) => !o && setEditingDonor(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">
              Edit Donor — {editingDonor?.full_name}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveDonor} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-xs font-medium">Full Name *</label>
                <Input
                  required
                  value={donorForm.full_name}
                  onChange={(e) => setDonorForm((f) => ({ ...f, full_name: e.target.value }))}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium">Blood Group *</label>
                  <SelectField
                    value={donorForm.blood_group}
                    onChange={(e) => setDonorForm((f) => ({ ...f, blood_group: e.target.value as BloodGroup }))}
                  >
                    {BLOOD_GROUPS.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </SelectField>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Age</label>
                  <Input
                    type="number"
                    min={18}
                    max={65}
                    value={donorForm.age}
                    onChange={(e) => setDonorForm((f) => ({ ...f, age: e.target.value }))}
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Phone Number</label>
                <Input
                  value={donorForm.phone}
                  onChange={(e) => setDonorForm((f) => ({ ...f, phone: e.target.value }))}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Email Address</label>
                <Input
                  type="email"
                  value={donorForm.email}
                  onChange={(e) => setDonorForm((f) => ({ ...f, email: e.target.value }))}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Availability</label>
                <SelectField
                  value={donorForm.availability}
                  onChange={(e) => {
                    const avail = e.target.value as DonorAvailability;
                    setDonorForm((f) => ({
                      ...f,
                      availability: avail,
                      public_display_consent: avail === 'available' ? true : f.public_display_consent,
                    }));
                  }}
                >
                  <option value="available">Available</option>
                  <option value="recently_donated">Recently Donated</option>
                  <option value="unavailable">Unavailable</option>
                </SelectField>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium">Last Donation</label>
                  <Input
                    type="date"
                    value={donorForm.last_donation_date}
                    onChange={(e) => setDonorForm((f) => ({ ...f, last_donation_date: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Total Donations</label>
                  <Input
                    type="number"
                    min={0}
                    value={donorForm.total_donations}
                    onChange={(e) => setDonorForm((f) => ({ ...f, total_donations: e.target.value }))}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2 border-t border-gray-100 pt-3">
              <p className="text-xs font-semibold text-gray-700">Permanent Location</p>
              <LocationSelector
                provinceId={donorForm.province_id}
                districtId={donorForm.district_id}
                municipalityId={donorForm.municipality_id}
                wardId={donorForm.ward_id}
                includeWard
                onChange={(loc) =>
                  setDonorForm((f) => ({
                    ...f,
                    province_id: loc.provinceId,
                    district_id: loc.districtId,
                    municipality_id: loc.municipalityId,
                    ward_id: loc.wardId || '',
                  }))
                }
              />
              <div>
                <label className="mb-1 block text-xs font-medium">Permanent Street / Tole Address</label>
                <Input
                  value={donorForm.address}
                  onChange={(e) => setDonorForm((f) => ({ ...f, address: e.target.value }))}
                />
              </div>
            </div>

            <div className="space-y-2 border-t border-gray-100 pt-3">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-gray-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={donorForm.temporary_same_as_permanent}
                  onChange={(e) => setDonorForm((f) => ({ ...f, temporary_same_as_permanent: e.target.checked }))}
                />
                Temporary address same as permanent address
              </label>
              {!donorForm.temporary_same_as_permanent && (
                <>
                  <LocationSelector
                    provinceId={donorForm.temporary_province_id}
                    districtId={donorForm.temporary_district_id}
                    municipalityId={donorForm.temporary_municipality_id}
                    wardId={donorForm.temporary_ward_id}
                    includeWard
                    onChange={(loc) =>
                      setDonorForm((f) => ({
                        ...f,
                        temporary_province_id: loc.provinceId,
                        temporary_district_id: loc.districtId,
                        temporary_municipality_id: loc.municipalityId,
                        temporary_ward_id: loc.wardId || '',
                      }))
                    }
                  />
                  <Input
                    placeholder="Temporary street / tole address"
                    value={donorForm.temporary_address}
                    onChange={(e) => setDonorForm((f) => ({ ...f, temporary_address: e.target.value }))}
                  />
                </>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Notes / Description</label>
              <Textarea
                rows={2}
                value={donorForm.description}
                onChange={(e) => setDonorForm((f) => ({ ...f, description: e.target.value }))}
              />
            </div>

            <div className="rounded-lg border border-gray-200 bg-gray-50 p-3.5 space-y-2">
              <p className="text-xs font-semibold text-gray-800">Public Portal &amp; Privacy Controls</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={donorForm.public_display_consent}
                    onChange={(e) => setDonorForm((f) => ({ ...f, public_display_consent: e.target.checked }))}
                  />
                  Show in Public Donor Portal (admin override allowed)
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={donorForm.show_phone_publicly}
                    onChange={(e) => setDonorForm((f) => ({ ...f, show_phone_publicly: e.target.checked }))}
                  />
                  Show phone number publicly
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={donorForm.show_email_publicly}
                    onChange={(e) => setDonorForm((f) => ({ ...f, show_email_publicly: e.target.checked }))}
                  />
                  Show email address publicly
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={donorForm.is_verified}
                    onChange={(e) => setDonorForm((f) => ({ ...f, is_verified: e.target.checked }))}
                  />
                  Verified Donor badge
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={donorForm.is_featured}
                    onChange={(e) => setDonorForm((f) => ({ ...f, is_featured: e.target.checked }))}
                  />
                  Feature on homepage
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setEditingDonor(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingEdit}>
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(o) => !o && setDeleteId(null)}
        title="Delete Donor Record"
        description="This permanently removes the donor profile from the public directory and database."
        confirmLabel="Delete Donor"
        onConfirm={async () => {
          if (deleteId) {
            try {
              await lbcApi.deleteAdminDonor(deleteId);
              toast.success('Donor removed');
              load();
            } catch (err: any) {
              toast.error(err.message || 'Failed to delete donor');
            }
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteAppId)}
        onOpenChange={(o) => !o && setDeleteAppId(null)}
        title="Delete Donor Application"
        description="This permanently removes this donor application record from the admin queue."
        confirmLabel="Delete Application"
        onConfirm={async () => {
          if (deleteAppId) {
            try {
              await lbcApi.deleteAdminDonorApplication(deleteAppId);
              toast.success('Donor application deleted');
              load();
            } catch (err: any) {
              toast.error(err.message || 'Failed to delete donor application');
            }
          }
        }}
      />
    </div>
  );
}

// ============================================================================
// 4. BLOOD REQUEST MANAGEMENT
// ============================================================================
export function AdminBloodRequestsPage() {
  const [requests, setRequests] = useState<BloodRequest[]>([]);
  const [q, setQ] = useState('');
  const [summary, setSummary] = useState<BloodRequestSummary>({
    pending: 0,
    verified: 0,
    open_pending: 0,
    fulfilled: 0,
    cancelled: 0,
    total_handled: 0,
  });
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [selectedRequest, setSelectedRequest] = useState<BloodRequest | null>(null);
  const [selectedPhotoUrl, setSelectedPhotoUrl] = useState<string | null>(null);
  const [selectedPhotoLoading, setSelectedPhotoLoading] = useState(false);
  const [selectedPhotoError, setSelectedPhotoError] = useState<string | null>(null);
  const [selectedPhotoImgFailed, setSelectedPhotoImgFailed] = useState(false);
  const [selectedPhotoRetryTick, setSelectedPhotoRetryTick] = useState(0);
  const [paperPreviewOpen, setPaperPreviewOpen] = useState(false);
  const [togglingPublicPaper, setTogglingPublicPaper] = useState(false);
  const [adminNotesDraft, setAdminNotesDraft] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);
  const [editingRequest, setEditingRequest] = useState<BloodRequest | null>(null);
  const [editForm, setEditForm] = useState<{
    patient_name: string;
    nagrita_number: string;
    required_blood_group: BloodGroup;
    blood_component: string;
    units_needed: number;
    urgency: BloodRequest['urgency'];
    required_date: string;
    hospital_name: string;
    department: string;
    bed_number: string;
    contact_details: string;
    location: string;
    additional_info: string;
    status: BloodRequest['status'];
    admin_notes: string;
    requisition_photo_url: string;
  } | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [uploadingEditPhoto, setUploadingEditPhoto] = useState(false);
  const [mobilizedCount, setMobilizedCount] = useState<string>('0');
  const [mobilizedDraft, setMobilizedDraft] = useState<string>('0');
  const [savingMobilized, setSavingMobilized] = useState(false);

  const openEditRequest = (r: BloodRequest) => {
    setEditingRequest(r);
    setEditForm({
      patient_name: r.patient_name || '',
      nagrita_number: r.nagrita_number || '',
      required_blood_group: r.required_blood_group,
      blood_component: r.blood_component || '',
      units_needed: Number(r.units_needed || 1),
      urgency: r.urgency || 'urgent',
      required_date: r.required_date ? String(r.required_date).slice(0, 10) : '',
      hospital_name: r.hospital_name || '',
      department: r.department || '',
      bed_number: r.bed_number || '',
      contact_details: r.contact_details || '',
      location: r.location || '',
      additional_info: r.additional_info || '',
      status: r.status,
      admin_notes: r.admin_notes || '',
      requisition_photo_url: r.requisition_photo_url || '',
    });
  };

  const handleEditPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !editForm) return;
    setUploadingEditPhoto(true);
    try {
      const url = await uploadBloodRequestDocument(file);
      setEditForm((prev) => (prev ? { ...prev, requisition_photo_url: url } : prev));
      toast.success('Uploaded new requisition / prescription file');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to upload file');
    } finally {
      setUploadingEditPhoto(false);
    }
  };

  const handleSaveEditRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRequest || !editForm) return;
    if (!editForm.patient_name.trim() || !editForm.hospital_name.trim() || !editForm.location.trim() || !editForm.contact_details.trim() || !editForm.required_date) {
      toast.error('Please fill all required fields (patient name, hospital, location, contact, required date).');
      return;
    }
    setSavingEdit(true);
    try {
      const payload: Partial<BloodRequest> = {
        patient_name: editForm.patient_name.trim(),
        nagrita_number: editForm.nagrita_number.trim() || '',
        required_blood_group: editForm.required_blood_group,
        blood_component: editForm.blood_component.trim() || '',
        units_needed: Math.max(1, Number(editForm.units_needed || 1)),
        urgency: editForm.urgency,
        required_date: editForm.required_date,
        hospital_name: editForm.hospital_name.trim(),
        department: editForm.department.trim() || '',
        bed_number: editForm.bed_number.trim() || '',
        contact_details: editForm.contact_details.trim(),
        location: editForm.location.trim(),
        additional_info: editForm.additional_info.trim() || '',
        status: editForm.status,
        admin_notes: editForm.admin_notes.trim() || '',
        requisition_photo_url: editForm.requisition_photo_url.trim() || editingRequest.requisition_photo_url,
      };
      const res = (await lbcApi.updateAdminBloodRequest(editingRequest.id, payload)) as { request?: BloodRequest } | undefined;
      const updated = res?.request || { ...editingRequest, ...payload };
      setRequests((prev) => prev.map((x) => (x.id === updated.id ? { ...x, ...updated } : x)));
      setSelectedRequest((prev) => (prev && prev.id === updated.id ? { ...prev, ...updated } : prev));
      setEditingRequest(null);
      setEditForm(null);
      toast.success('Blood request updated successfully');
      load();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update blood request');
    } finally {
      setSavingEdit(false);
    }
  };

  const load = async () => {
    try {
      const [res, mobRes] = await Promise.all([
        lbcApi.getAdminBloodRequests(),
        lbcApi.getTotalMobilized().catch(() => ({ value: '0', count: '0' })),
      ]);
      setRequests(res.requests);
      if (res.summary) setSummary(res.summary);
      const val = String(mobRes.value ?? mobRes.count ?? '0');
      setMobilizedCount(val);
      setMobilizedDraft(val);
      setSelectedRequest((prev) => {
        if (!prev) return null;
        return res.requests.find((x) => x.id === prev.id) || null;
      });
    } catch (err: any) {
      toast.error(err.message || 'Failed to load blood requests');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSaveMobilized = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = mobilizedDraft.trim();
    if (!trimmed) {
      toast.error('Please enter a value (numbers, text, or symbols allowed).');
      return;
    }
    setSavingMobilized(true);
    try {
      const res = await lbcApi.updateTotalMobilized(trimmed);
      const val = String(res.value ?? res.count ?? trimmed);
      setMobilizedCount(val);
      setMobilizedDraft(val);
      toast.success(`Total Donors Mobilized updated to "${val}" on the public portal.`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update Total Donors Mobilized');
    } finally {
      setSavingMobilized(false);
    }
  };

  useEffect(() => {
    let active = true;
    setSelectedPhotoImgFailed(false);
    if (!selectedRequest) {
      setSelectedPhotoUrl(null);
      setSelectedPhotoError(null);
      setSelectedPhotoLoading(false);
      setPaperPreviewOpen(false);
      return;
    }
    setAdminNotesDraft(selectedRequest.admin_notes || '');
    const raw = selectedRequest.requisition_photo_url;
    if (!raw) {
      setSelectedPhotoUrl(null);
      setSelectedPhotoError(null);
      setSelectedPhotoLoading(false);
      return;
    }
    setSelectedPhotoLoading(true);
    setSelectedPhotoError(null);
    resolvePrivateDocumentUrl(raw)
      .then((url) => {
        if (active) setSelectedPhotoUrl(url);
      })
      .catch((err: any) => {
        if (active) setSelectedPhotoError(err?.message || 'Unable to load uploaded photo.');
      })
      .finally(() => {
        if (active) setSelectedPhotoLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedRequest?.id, selectedRequest?.requisition_photo_url, selectedPhotoRetryTick]);

  const handleRetryPhoto = () => {
    if (!selectedRequest?.requisition_photo_url) return;
    invalidatePrivateDocumentUrlCache(selectedRequest.requisition_photo_url);
    setSelectedPhotoImgFailed(false);
    setSelectedPhotoError(null);
    setSelectedPhotoRetryTick((t) => t + 1);
  };

  const handleTogglePublicPaper = async (showPublicly: boolean) => {
    if (!selectedRequest) return;
    setTogglingPublicPaper(true);
    try {
      const res = await lbcApi.setBloodRequestPublicRequisition(selectedRequest, showPublicly);
      const updated = res.request || {
        ...selectedRequest,
        show_requisition_publicly: showPublicly,
      };
      setSelectedRequest(updated);
      setRequests((prev) => prev.map((x) => (x.id === updated.id ? { ...x, ...updated } : x)));
      toast.success(
        showPublicly
          ? 'Prescription / requisition form is now visible in a pop-up on the public SOS Help page.'
          : 'Prescription / requisition form is now hidden from the public portal (admin only).'
      );
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update public visibility setting');
    } finally {
      setTogglingPublicPaper(false);
    }
  };

  const updateStatus = async (id: string, status: BloodRequest['status']) => {
    try {
      await lbcApi.updateAdminBloodRequest(id, { status });
      toast.success(
        status === 'fulfilled'
          ? 'Marked fulfilled — removed from SOS Help, public pending count decreased and fulfilled count increased.'
          : status === 'verified'
          ? 'Approved — this blood request is now live on the public SOS Help page.'
          : status === 'pending'
          ? 'Moved to Pending — hidden from the public SOS Help page until approved.'
          : `Blood request marked as ${status} and hidden from public SOS Help.`
      );
      load();
    } catch (err: any) {
      toast.error(err.message || 'Failed to update blood request status');
    }
  };

  const handleSaveNotes = async () => {
    if (!selectedRequest) return;
    setSavingNotes(true);
    try {
      await lbcApi.updateAdminBloodRequest(selectedRequest.id, { admin_notes: adminNotesDraft.trim() });
      toast.success('Admin notes saved');
      load();
    } catch (err: any) {
      toast.error(err.message || 'Failed to save admin notes');
    } finally {
      setSavingNotes(false);
    }
  };

  const needle = q.trim().toLowerCase();
  const filteredRequests = requests.filter((r) => {
    if (!needle) return true;
    return (
      (r.patient_name || '').toLowerCase().includes(needle) ||
      (r.hospital_name || '').toLowerCase().includes(needle) ||
      (r.required_blood_group || '').toLowerCase().includes(needle) ||
      (r.blood_component || '').toLowerCase().includes(needle) ||
      (r.location || '').toLowerCase().includes(needle) ||
      (r.contact_details || '').toLowerCase().includes(needle) ||
      (r.nagrita_number || '').toLowerCase().includes(needle) ||
      (r.status || '').toLowerCase().includes(needle) ||
      (r.urgency || '').toLowerCase().includes(needle)
    );
  });

  const isSelectedPdf = isPdfDocument(selectedRequest?.requisition_photo_url);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#252525]">Blood Request Management</h1>
          <p className="text-sm text-gray-600 mt-1">
            Click any requester row or photo to open the full details pop-up with all submitted fields and uploaded photos. Requests marked <strong>Verified</strong> appear live on the public <strong>SOS Help</strong> page.
          </p>
        </div>
        <div className="relative w-full sm:w-72 shrink-0">
          <Search className="h-4 w-4 text-gray-400 absolute left-3 top-3" />
          <Input
            className="pl-9"
            placeholder="Search patient, hospital, phone, group..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
      </div>

      {/* Live Public Counter Preview + Manual Total Donors Mobilized Control */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-gray-500">Pending Requests (Open)</p>
            <p className="font-mono-num text-3xl font-bold text-[#D62828] mt-1">{summary.open_pending}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-gray-500">Fulfilled Requests (Solved)</p>
            <p className="font-mono-num text-3xl font-bold text-emerald-700 mt-1">{summary.fulfilled}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-gray-500">Total Requests Handled</p>
            <p className="font-mono-num text-3xl font-bold text-[#252525] mt-1">{summary.total_handled}</p>
          </CardContent>
        </Card>
        <Card className="border-2 border-[#D97706]/50 bg-gradient-to-br from-[#FFFBEB] to-[#FEF3C7]/60">
          <CardContent className="pt-5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#78350F] flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-[#B45309]" />
                Total Donors Mobilized
              </p>
              <span className="font-mono-num text-xs font-bold text-[#92400E] truncate max-w-[110px]" title={mobilizedCount}>
                Live: {mobilizedCount}
              </span>
            </div>
            <form onSubmit={handleSaveMobilized} className="flex items-center gap-2">
              <Input
                type="text"
                maxLength={60}
                placeholder="e.g. 1,250+ or 500+ Donors"
                aria-label="Total Donors Mobilized"
                className="h-9 bg-white font-bold text-[#78350F]"
                value={mobilizedDraft}
                onChange={(e) => setMobilizedDraft(e.target.value)}
              />
              <Button type="submit" size="sm" disabled={savingMobilized} className="shrink-0 bg-[#B45309] hover:bg-[#92400E] text-white">
                <Save className="h-3.5 w-3.5" />
                {savingMobilized ? '...' : 'Save'}
              </Button>
            </form>
            <p className="text-[11px] text-[#92400E]/90 leading-snug">
              Numbers, text, and symbols allowed (e.g., 1,250+, ~2.5K, 500+ Donors). Updates live on the public portal.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="pt-6 overflow-x-auto">
          {filteredRequests.length === 0 ? (
            <p className="text-sm text-gray-500">No blood requests found.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-gray-500 text-xs uppercase">
                  <th className="py-2.5 pr-4">Patient</th>
                  <th className="py-2.5 pr-4">Group &amp; Units</th>
                  <th className="py-2.5 pr-4">Hospital / Dept &amp; Bed</th>
                  <th className="py-2.5 pr-4">Uploaded Photo</th>
                  <th className="py-2.5 pr-4">Needed</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5">Quick Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredRequests.map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => setSelectedRequest(r)}
                    className="hover:bg-red-50/35 transition-colors cursor-pointer"
                  >
                    <td className="py-3.5 pr-4">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedRequest(r);
                        }}
                        className="text-left group cursor-pointer"
                      >
                        <div className="font-semibold text-[#1F242D] group-hover:text-[#D62828] group-hover:underline">
                          {r.patient_name}
                        </div>
                        <div className="text-xs text-gray-500">{r.location}</div>
                      </button>
                    </td>
                    <td className="py-3.5 pr-4">
                      <div className="font-mono-num font-bold text-[#D62828]">
                        {r.required_blood_group} ({r.units_needed}u)
                      </div>
                      {r.blood_component && (
                        <div className="text-xs font-medium text-gray-700 mt-0.5">
                          {r.blood_component}
                        </div>
                      )}
                      <div className="text-[11px] uppercase font-semibold text-gray-500 mt-0.5">
                        {r.urgency}
                      </div>
                    </td>
                    <td className="py-3.5 pr-4">
                      <div className="font-medium">{r.hospital_name}</div>
                      {(r.department || r.bed_number) && (
                        <div className="text-xs text-gray-700">
                          {r.department || '—'}
                          {r.bed_number ? ` · Bed: ${r.bed_number}` : ''}
                        </div>
                      )}
                      <div className="text-xs text-gray-500">{r.contact_details}</div>
                    </td>
                    <td className="py-3.5 pr-4">
                      <RequestPhotoThumbnail
                        rawUrl={r.requisition_photo_url}
                        alt={`Blood request photo for ${r.patient_name}`}
                        isPublic={r.show_requisition_publicly !== false}
                        onClick={() => setSelectedRequest(r)}
                      />
                    </td>
                    <td className="py-3.5 pr-4 font-mono-num text-xs">{formatDate(r.required_date)}</td>
                    <td className="py-3.5 pr-4" onClick={(e) => e.stopPropagation()}>
                      <SelectField
                        className="h-9 text-xs w-32"
                        value={r.status}
                        onChange={(e) => updateStatus(r.id, e.target.value as BloodRequest['status'])}
                      >
                        <option value="pending">Pending</option>
                        <option value="verified">Verified (Open)</option>
                        <option value="fulfilled">Fulfilled</option>
                        <option value="cancelled">Cancelled</option>
                      </SelectField>
                    </td>
                    <td className="py-3.5" onClick={(e) => e.stopPropagation()}>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Button size="sm" variant="outline" onClick={() => setSelectedRequest(r)}>
                          <Eye className="h-3.5 w-3.5" />
                          Details
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => openEditRequest(r)}>
                          <Edit2 className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                        {r.status === 'pending' && (
                          <Button
                            size="sm"
                            className="bg-emerald-600 hover:bg-emerald-700 text-white"
                            onClick={() => updateStatus(r.id, 'verified')}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Approve
                          </Button>
                        )}
                        {r.status === 'verified' && (
                          <Button size="sm" onClick={() => updateStatus(r.id, 'fulfilled')}>
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Fulfilled
                          </Button>
                        )}
                        {r.status === 'fulfilled' && (
                          <Button size="sm" variant="outline" onClick={() => updateStatus(r.id, 'pending')}>
                            Re-open
                          </Button>
                        )}
                        <Button size="sm" variant="ghost" onClick={() => setDeleteId(r.id)}>
                          <Trash2 className="h-4 w-4 text-[#A4161A]" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {/* Individual Blood Request Full Detail Pop-Up Modal */}
      <Dialog open={Boolean(selectedRequest)} onOpenChange={(o) => !o && setSelectedRequest(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          {selectedRequest && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center gap-2.5 pr-6">
                  <DialogTitle className="font-display text-2xl text-[#1F242D]">
                    {selectedRequest.patient_name}
                  </DialogTitle>
                  <span className="font-mono-num rounded-md bg-red-50 border border-red-200 px-2.5 py-0.5 text-sm font-bold text-[#D62828]">
                    {selectedRequest.required_blood_group} · {selectedRequest.units_needed} unit{selectedRequest.units_needed === 1 ? '' : 's'}
                  </span>
                  <StatusTag status={selectedRequest.status} />
                </div>
                <p className="text-xs text-gray-500">
                  Submitted {selectedRequest.created_at ? formatDate(selectedRequest.created_at) : '—'} · Urgency: <strong className="uppercase">{selectedRequest.urgency}</strong>
                </p>
              </DialogHeader>

              <div className="space-y-5 pt-2">
                {/* Full Field Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div className="rounded-lg border border-gray-200 bg-gray-50/70 p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Patient Name</p>
                    <p className="font-semibold text-[#1F242D] mt-0.5">{selectedRequest.patient_name || '—'}</p>
                  </div>
                  <div className="rounded-lg border border-gray-200 bg-gray-50/70 p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Blood Group &amp; Component</p>
                    <p className="font-semibold text-[#D62828] mt-0.5">
                      {selectedRequest.required_blood_group}
                      {selectedRequest.blood_component ? ` · ${selectedRequest.blood_component}` : ' · Whole Blood / Not specified'}
                    </p>
                  </div>
                  <div className="rounded-lg border border-gray-200 bg-gray-50/70 p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Units Needed &amp; Urgency</p>
                    <p className="font-semibold text-[#1F242D] mt-0.5">
                      {selectedRequest.units_needed} unit(s) · <span className="capitalize">{selectedRequest.urgency}</span>
                    </p>
                  </div>
                  <div className="rounded-lg border border-gray-200 bg-gray-50/70 p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Required Date</p>
                    <p className="font-mono-num font-semibold text-[#1F242D] mt-0.5">{formatDate(selectedRequest.required_date)}</p>
                  </div>
                  <div className="rounded-lg border border-gray-200 bg-gray-50/70 p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Hospital Name</p>
                    <p className="font-semibold text-[#1F242D] mt-0.5">{selectedRequest.hospital_name || '—'}</p>
                  </div>
                  <div className="rounded-lg border border-gray-200 bg-gray-50/70 p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Department / Bed Number</p>
                    <p className="font-semibold text-[#1F242D] mt-0.5">
                      {selectedRequest.department || '—'}
                      {selectedRequest.bed_number ? ` · Bed: ${selectedRequest.bed_number}` : ''}
                    </p>
                  </div>
                  <div className="rounded-lg border border-gray-200 bg-gray-50/70 p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Contact Details</p>
                    <p className="font-mono-num font-semibold text-[#1F242D] mt-0.5">{selectedRequest.contact_details || '—'}</p>
                  </div>
                  <div className="rounded-lg border border-gray-200 bg-gray-50/70 p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Location / Address</p>
                    <p className="font-semibold text-[#1F242D] mt-0.5">{selectedRequest.location || '—'}</p>
                  </div>
                  <div className="rounded-lg border border-gray-200 bg-gray-50/70 p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Nagrita Number</p>
                    <p className="font-mono-num font-semibold text-[#1F242D] mt-0.5">{selectedRequest.nagrita_number || '—'}</p>
                  </div>
                  <div className="rounded-lg border border-gray-200 bg-gray-50/70 p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Status</p>
                    <div className="mt-1">
                      <SelectField
                        className="h-9 text-xs"
                        value={selectedRequest.status}
                        onChange={(e) => updateStatus(selectedRequest.id, e.target.value as BloodRequest['status'])}
                      >
                        <option value="pending">Pending</option>
                        <option value="verified">Verified (Open on SOS Help)</option>
                        <option value="fulfilled">Fulfilled</option>
                        <option value="cancelled">Cancelled</option>
                      </SelectField>
                    </div>
                  </div>
                </div>

                {selectedRequest.additional_info && (
                  <div className="rounded-lg border border-gray-200 bg-white p-3.5 text-sm">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 mb-1">Additional Information</p>
                    <p className="text-gray-800 whitespace-pre-wrap">{selectedRequest.additional_info}</p>
                  </div>
                )}

                {/* Uploaded Photo / Hospital Request Form */}
                <div className="rounded-xl border border-gray-200 bg-white p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-[#1F242D]">
                        Uploaded Requisition / Prescription Form
                      </p>
                      {selectedRequest.requisition_photo_url &&
                        (selectedRequest.show_requisition_publicly !== false ? (
                          <span className="inline-flex items-center gap-1 rounded bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                            <Globe className="h-3 w-3" />
                            Public on SOS Portal
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded bg-gray-100 px-2 py-0.5 text-[11px] font-semibold text-gray-600">
                            <Lock className="h-3 w-3" />
                            Admin Only
                          </span>
                        ))}
                    </div>
                    {selectedPhotoUrl && !selectedPhotoImgFailed && (
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setPaperPreviewOpen(true)}
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#D62828] hover:underline cursor-pointer"
                        >
                          <Maximize2 className="h-3.5 w-3.5" />
                          Open Pop-up
                        </button>
                        <a
                          href={selectedPhotoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#026AA7] hover:underline"
                        >
                          Full Size
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </div>
                    )}
                  </div>

                  {!selectedRequest.requisition_photo_url ? (
                    <p className="text-xs text-gray-500">No photo or requisition form was uploaded for this request.</p>
                  ) : selectedPhotoLoading ? (
                    <div className="flex items-center justify-center py-10 text-xs text-gray-600 gap-2">
                      <div className="h-5 w-5 rounded-full border-2 border-[#D62828]/25 border-t-[#D62828] animate-spin" />
                      Loading uploaded photo securely...
                    </div>
                  ) : selectedPhotoError || selectedPhotoImgFailed ? (
                    <div className="rounded-lg border border-red-200 bg-red-50 p-3.5 space-y-2 text-xs text-[#A4161A]">
                      <p className="font-semibold">
                        {selectedPhotoError || 'The uploaded image could not be displayed right now.'}
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button type="button" size="sm" variant="outline" onClick={handleRetryPhoto}>
                          <RefreshCw className="h-3.5 w-3.5" />
                          Retry Loading
                        </Button>
                        {selectedPhotoUrl && (
                          <a
                            href={selectedPhotoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-bold text-[#026AA7] hover:underline"
                          >
                            Open Direct Link
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  ) : selectedPhotoUrl ? (
                    isSelectedPdf ? (
                      <div className="space-y-3">
                        <iframe
                          src={selectedPhotoUrl}
                          title="Uploaded hospital blood request PDF"
                          className="h-80 w-full rounded-lg border border-gray-200 bg-gray-50"
                        />
                        <div className="flex flex-wrap gap-2">
                          <Button type="button" size="sm" variant="outline" onClick={() => setPaperPreviewOpen(true)}>
                            <Maximize2 className="h-4 w-4" />
                            Open in Pop-up Viewer
                          </Button>
                          <Button asChild size="sm" variant="outline">
                            <a href={selectedPhotoUrl} target="_blank" rel="noopener noreferrer">
                              <ExternalLink className="h-4 w-4" />
                              Open PDF in New Tab
                            </a>
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setPaperPreviewOpen(true)}
                        className="group relative block w-full overflow-hidden rounded-lg border border-gray-200 bg-gray-50 hover:border-[#D62828]/50 transition-colors cursor-zoom-in"
                        title="Click to enlarge in a pop-up window"
                      >
                        <img
                          src={selectedPhotoUrl}
                          alt={`Uploaded blood request form for ${selectedRequest.patient_name}`}
                          referrerPolicy="no-referrer"
                          onError={() => setSelectedPhotoImgFailed(true)}
                          className="max-h-[420px] w-full object-contain mx-auto bg-white"
                        />
                        <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-md bg-black/70 px-2.5 py-1 text-[11px] font-semibold text-white opacity-90 group-hover:opacity-100">
                          <Maximize2 className="h-3 w-3" />
                          Click to enlarge
                        </span>
                      </button>
                    )
                  ) : null}

                  {/* Public Portal Visibility Toggle */}
                  {selectedRequest.requisition_photo_url && (
                    <div className="rounded-lg border border-gray-200 bg-gray-50/80 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <p className="text-xs font-bold text-[#1F242D] flex items-center gap-1.5">
                          <Globe className="h-3.5 w-3.5 text-[#026AA7]" />
                          Show on Public SOS Portal
                        </p>
                        <p className="text-[11px] text-gray-600 leading-snug">
                          {selectedRequest.show_requisition_publicly !== false
                            ? 'Visible publicly: visitors can view this blood request and open its prescription/form in a pop-up on the SOS Help page.'
                            : 'Hidden from public: only admins can view this uploaded paper.'}
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        disabled={togglingPublicPaper}
                        variant={selectedRequest.show_requisition_publicly !== false ? 'outline' : 'default'}
                        className={
                          selectedRequest.show_requisition_publicly !== false
                            ? 'shrink-0 border-emerald-600 text-emerald-700 hover:bg-emerald-50'
                            : 'shrink-0 bg-[#026AA7] hover:bg-[#025587] text-white'
                        }
                        onClick={() => handleTogglePublicPaper(selectedRequest.show_requisition_publicly === false)}
                      >
                        {togglingPublicPaper ? (
                          'Updating...'
                        ) : selectedRequest.show_requisition_publicly !== false ? (
                          <>
                            <EyeOff className="h-3.5 w-3.5" />
                            Hide from Public
                          </>
                        ) : (
                          <>
                            <Eye className="h-3.5 w-3.5" />
                            Show on Public
                          </>
                        )}
                      </Button>
                    </div>
                  )}
                </div>

                {/* Admin Notes */}
                <div className="space-y-2 border-t border-gray-100 pt-3">
                  <label className="block text-xs font-semibold text-gray-700">Admin Notes</label>
                  <Textarea
                    rows={2}
                    placeholder="Add internal verification or follow-up notes..."
                    value={adminNotesDraft}
                    onChange={(e) => setAdminNotesDraft(e.target.value)}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <Button
                      type="button"
                      variant="ghost"
                      className="text-[#A4161A]"
                      onClick={() => {
                        const id = selectedRequest.id;
                        setSelectedRequest(null);
                        setDeleteId(id);
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                      Delete Request
                    </Button>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => openEditRequest(selectedRequest)}
                      >
                        <Edit2 className="h-4 w-4" />
                        Edit Form
                      </Button>
                      {selectedRequest.status === 'pending' && (
                        <Button
                          type="button"
                          className="bg-emerald-600 hover:bg-emerald-700 text-white"
                          onClick={() => updateStatus(selectedRequest.id, 'verified')}
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          Approve for SOS
                        </Button>
                      )}
                      <Button type="button" variant="outline" onClick={() => setSelectedRequest(null)}>
                        Close
                      </Button>
                      <Button type="button" onClick={handleSaveNotes} disabled={savingNotes}>
                        {savingNotes ? 'Saving...' : 'Save Notes'}
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Blood Request Full Form Modal */}
      <Dialog
        open={Boolean(editingRequest && editForm)}
        onOpenChange={(o) => {
          if (!o) {
            setEditingRequest(null);
            setEditForm(null);
          }
        }}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          {editingRequest && editForm && (
            <form onSubmit={handleSaveEditRequest} className="space-y-4">
              <DialogHeader>
                <DialogTitle className="font-display text-xl text-[#1F242D]">
                  Edit Blood Request — {editingRequest.patient_name}
                </DialogTitle>
                <p className="text-xs text-gray-500">
                  Update any details of this blood request. Only requests with status <strong>Verified (Approved)</strong> appear on the public SOS Help page.
                </p>
              </DialogHeader>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Patient Name *</label>
                  <Input
                    required
                    value={editForm.patient_name}
                    onChange={(e) => setEditForm({ ...editForm, patient_name: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Nagrita Number (Admin only)</label>
                  <Input
                    value={editForm.nagrita_number}
                    onChange={(e) => setEditForm({ ...editForm, nagrita_number: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Required Blood Group *</label>
                  <SelectField
                    value={editForm.required_blood_group}
                    onChange={(e) => setEditForm({ ...editForm, required_blood_group: e.target.value as BloodGroup })}
                  >
                    {BLOOD_GROUPS.map((bg) => (
                      <option key={bg} value={bg}>{bg}</option>
                    ))}
                  </SelectField>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Blood Component</label>
                  <SelectField
                    value={editForm.blood_component}
                    onChange={(e) => setEditForm({ ...editForm, blood_component: e.target.value })}
                  >
                    <option value="">Not specified</option>
                    {BLOOD_COMPONENTS.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </SelectField>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Units Needed *</label>
                  <Input
                    type="number"
                    min={1}
                    max={50}
                    required
                    value={editForm.units_needed}
                    onChange={(e) => setEditForm({ ...editForm, units_needed: Math.max(1, Number(e.target.value || 1)) })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Urgency *</label>
                  <SelectField
                    value={editForm.urgency}
                    onChange={(e) => setEditForm({ ...editForm, urgency: e.target.value as BloodRequest['urgency'] })}
                  >
                    <option value="critical">Critical</option>
                    <option value="urgent">Urgent</option>
                    <option value="standard">Standard</option>
                  </SelectField>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Required Date *</label>
                  <Input
                    type="date"
                    required
                    value={editForm.required_date}
                    onChange={(e) => setEditForm({ ...editForm, required_date: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Approval Status *</label>
                  <SelectField
                    value={editForm.status}
                    onChange={(e) => setEditForm({ ...editForm, status: e.target.value as BloodRequest['status'] })}
                  >
                    <option value="pending">Pending (Hidden from public)</option>
                    <option value="verified">Verified / Approved (Live on SOS)</option>
                    <option value="fulfilled">Fulfilled (Closed)</option>
                    <option value="cancelled">Cancelled (Hidden)</option>
                  </SelectField>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Hospital Name *</label>
                  <Input
                    required
                    value={editForm.hospital_name}
                    onChange={(e) => setEditForm({ ...editForm, hospital_name: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Department / Ward</label>
                  <Input
                    list="admin-edit-departments"
                    placeholder="e.g. Emergency, ICU, Maternity"
                    value={editForm.department}
                    onChange={(e) => setEditForm({ ...editForm, department: e.target.value })}
                  />
                  <datalist id="admin-edit-departments">
                    {HOSPITAL_DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Bed Number</label>
                  <Input
                    value={editForm.bed_number}
                    onChange={(e) => setEditForm({ ...editForm, bed_number: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Contact Number (Private) *</label>
                  <Input
                    required
                    value={editForm.contact_details}
                    onChange={(e) => setEditForm({ ...editForm, contact_details: e.target.value })}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Location / Address *</label>
                  <Input
                    required
                    value={editForm.location}
                    onChange={(e) => setEditForm({ ...editForm, location: e.target.value })}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Additional Information</label>
                  <Textarea
                    rows={3}
                    value={editForm.additional_info}
                    onChange={(e) => setEditForm({ ...editForm, additional_info: e.target.value })}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Admin Notes (Internal only)</label>
                  <Textarea
                    rows={2}
                    value={editForm.admin_notes}
                    onChange={(e) => setEditForm({ ...editForm, admin_notes: e.target.value })}
                  />
                </div>
                <div className="sm:col-span-2 rounded-lg border border-gray-200 bg-gray-50 p-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs text-gray-700 min-w-0">
                    <p className="font-semibold">Requisition / Prescription File</p>
                    <p className="text-[11px] text-gray-500 truncate max-w-md">
                      {editForm.requisition_photo_url ? 'Attached (upload a new file to replace)' : 'No file attached yet'}
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-bold text-[#026AA7] hover:bg-gray-50 cursor-pointer shrink-0">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingEditPhoto ? 'Uploading...' : 'Replace Photo / PDF'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      className="hidden"
                      disabled={uploadingEditPhoto}
                      onChange={handleEditPhotoUpload}
                    />
                  </label>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-gray-100">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setEditingRequest(null);
                    setEditForm(null);
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={savingEdit || uploadingEditPhoto}>
                  <Save className="h-4 w-4" />
                  {savingEdit ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Admin Full-Size Prescription / Requisition Paper Pop-up Viewer */}
      <Dialog open={paperPreviewOpen && Boolean(selectedPhotoUrl)} onOpenChange={setPaperPreviewOpen}>
        <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto">
          {selectedRequest && selectedPhotoUrl && (
            <div className="space-y-4">
              <DialogHeader>
                <DialogTitle className="font-display text-lg text-[#1F242D] pr-6">
                  Requisition / Prescription Form — {selectedRequest.patient_name} ({selectedRequest.required_blood_group})
                </DialogTitle>
                <p className="text-xs text-gray-500">
                  {selectedRequest.hospital_name} ·{' '}
                  {selectedRequest.show_requisition_publicly !== false
                    ? 'Visible on Public SOS Portal'
                    : 'Private (Admin Only)'}
                </p>
              </DialogHeader>
              {isSelectedPdf ? (
                <iframe
                  src={selectedPhotoUrl}
                  title={`Hospital request PDF for ${selectedRequest.patient_name}`}
                  className="h-[72vh] w-full rounded-lg border border-gray-200 bg-gray-50"
                />
              ) : (
                <div className="rounded-lg border border-gray-200 bg-gray-900/5 p-2">
                  <img
                    src={selectedPhotoUrl}
                    alt={`Full requisition form for ${selectedRequest.patient_name}`}
                    referrerPolicy="no-referrer"
                    className="max-h-[72vh] w-full object-contain mx-auto rounded bg-white"
                  />
                </div>
              )}
              <div className="flex flex-wrap items-center justify-end gap-2">
                <a
                  href={selectedPhotoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-xs font-bold text-[#026AA7] hover:bg-gray-50"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open in New Tab
                </a>
                <Button type="button" size="sm" onClick={() => setPaperPreviewOpen(false)}>
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(o) => !o && setDeleteId(null)}
        title="Delete Blood Request"
        description="Remove this blood request permanently?"
        onConfirm={async () => {
          if (deleteId) {
            try {
              await lbcApi.deleteAdminBloodRequest(deleteId);
              toast.success('Blood request deleted');
              load();
            } catch (err: any) {
              toast.error(err.message || 'Failed to delete blood request');
            }
          }
        }}
      />
    </div>
  );
}

// ============================================================================
// 5. UNIFIED HOSPITALS, BLOOD BANKS & RED CROSS MANAGEMENT
// ============================================================================
export function AdminFacilitiesPage() {
  const [hospitals, setHospitals] = useState<MedicalFacility[]>([]);
  const [bloodBanks, setBloodBanks] = useState<MedicalFacility[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'hospital' | 'blood_bank'>('all');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MedicalFacility | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MedicalFacility | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    kind: 'hospital' as 'hospital' | 'blood_bank',
    name: '',
    facility_type: 'General Hospital',
    province_id: '',
    district_id: '',
    municipality_id: '',
    full_address: '',
    contact_number: '',
    services: '24/7 Emergency, Cross-Matching',
    opening_hours: '24 Hours Daily',
    google_maps_url: '',
    latitude: '',
    longitude: '',
    website: '',
    is_published: true,
  });

  const load = async () => {
    setLoading(true);
    try {
      const res = await lbcApi.getAdminFacilities();
      setHospitals(res.hospitals.map((h) => ({ ...h, kind: 'hospital' as const })));
      setBloodBanks(res.blood_banks.map((b) => ({ ...b, kind: 'blood_bank' as const })));
    } catch (err: any) {
      toast.error(err.message || 'Failed to load hospitals and blood banks');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const allItems = [...hospitals, ...bloodBanks];
  const filteredItems = allItems
    .filter((fac) => {
      if (categoryFilter === 'hospital' && fac.kind !== 'hospital') return false;
      if (categoryFilter === 'blood_bank' && fac.kind !== 'blood_bank') return false;
      const needle = q.trim().toLowerCase();
      if (!needle) return true;
      return (
        String(fac.name || '').toLowerCase().includes(needle) ||
        String(fac.facility_type || '').toLowerCase().includes(needle) ||
        String(fac.full_address || '').toLowerCase().includes(needle) ||
        String(fac.district_name || '').toLowerCase().includes(needle) ||
        String(fac.municipality_name || '').toLowerCase().includes(needle) ||
        String(fac.province_name || '').toLowerCase().includes(needle) ||
        String(fac.contact_number || '').toLowerCase().includes(needle)
      );
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedItems = filteredItems.slice((safePage - 1) * pageSize, safePage * pageSize);

  const openCreate = () => {
    setEditing(null);
    setForm({
      kind: categoryFilter === 'blood_bank' ? 'blood_bank' : 'hospital',
      name: '',
      facility_type: categoryFilter === 'blood_bank' ? 'Red Cross Blood Bank (BTSC)' : 'General Hospital',
      province_id: '',
      district_id: '',
      municipality_id: '',
      full_address: '',
      contact_number: '',
      services: '24/7 Emergency, Cross-Matching',
      opening_hours: '24 Hours Daily',
      google_maps_url: '',
      latitude: '',
      longitude: '',
      website: '',
      is_published: true,
    });
    setModalOpen(true);
  };

  const openEdit = (fac: MedicalFacility) => {
    setEditing(fac);
    setForm({
      kind: fac.kind === 'blood_bank' ? 'blood_bank' : 'hospital',
      name: fac.name,
      facility_type: fac.facility_type,
      province_id: fac.province_id || '',
      district_id: fac.district_id || '',
      municipality_id: fac.municipality_id || '',
      full_address: fac.full_address,
      contact_number: fac.contact_number,
      services: (fac.services || []).join(', '),
      opening_hours: fac.opening_hours,
      google_maps_url: fac.google_maps_url || '',
      latitude: fac.latitude != null ? String(fac.latitude) : '',
      longitude: fac.longitude != null ? String(fac.longitude) : '',
      website: fac.website || '',
      is_published: fac.is_published,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { kind, ...rest } = form;
      const payload = {
        ...rest,
        latitude: rest.latitude ? Number(rest.latitude) : null,
        longitude: rest.longitude ? Number(rest.longitude) : null,
      };
      if (editing) {
        if (editing.kind !== kind) {
          await lbcApi.createAdminFacility(kind, payload);
          await lbcApi.deleteAdminFacility(editing.kind, editing.id);
        } else {
          await lbcApi.updateAdminFacility(kind, editing.id, payload);
        }
        toast.success('Facility updated successfully');
      } else {
        await lbcApi.createAdminFacility(kind, payload);
        toast.success(`${kind === 'blood_bank' ? 'Blood bank / Red Cross' : 'Hospital'} added successfully`);
      }
      setModalOpen(false);
      await load();
    } catch (err: any) {
      toast.error(err.message || 'Failed to save facility');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#252525]">
            Hospitals, Blood Banks &amp; Red Cross
          </h1>
          <p className="text-sm text-gray-600 mt-0.5">
            All {allItems.length} verified &amp; added records shown below ({hospitals.length} hospitals, {bloodBanks.length} blood banks &amp; Red Cross centers).
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Add Hospital / Blood Bank
        </Button>
      </div>

      {/* Category Filter + Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setCategoryFilter('all');
              setPage(1);
            }}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold border transition-colors cursor-pointer ${
              categoryFilter === 'all'
                ? 'bg-[#D62828] border-[#D62828] text-white'
                : 'bg-white border-gray-200 text-gray-700 hover:border-gray-300'
            }`}
          >
            All ({allItems.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setCategoryFilter('hospital');
              setPage(1);
            }}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold border transition-colors cursor-pointer ${
              categoryFilter === 'hospital'
                ? 'bg-[#026AA7] border-[#026AA7] text-white'
                : 'bg-white border-gray-200 text-gray-700 hover:border-gray-300'
            }`}
          >
            Hospitals ({hospitals.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setCategoryFilter('blood_bank');
              setPage(1);
            }}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold border transition-colors cursor-pointer ${
              categoryFilter === 'blood_bank'
                ? 'bg-[#A4161A] border-[#A4161A] text-white'
                : 'bg-white border-gray-200 text-gray-700 hover:border-gray-300'
            }`}
          >
            Blood Banks &amp; Red Cross ({bloodBanks.length})
          </button>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="h-4 w-4 text-gray-400 absolute left-3 top-3" />
          <Input
            className="pl-9"
            placeholder="Search name, district, phone..."
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </div>

      <Card>
        <CardContent className="pt-6 overflow-x-auto space-y-4">
          {loading ? (
            <div className="h-48 bg-gray-100 rounded animate-pulse" />
          ) : (
            <>
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-gray-200 text-gray-500">
                    <th className="py-2 pr-4">Category</th>
                    <th className="py-2 pr-4">Name</th>
                    <th className="py-2 pr-4">Type</th>
                    <th className="py-2 pr-4">Address</th>
                    <th className="py-2 pr-4">Contact</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {pagedItems.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-gray-500">
                        No hospitals, blood banks, or Red Cross centers match your filter.
                      </td>
                    </tr>
                  ) : (
                    pagedItems.map((fac) => (
                      <tr key={`${fac.kind}-${fac.id}`}>
                        <td className="py-3 pr-4 whitespace-nowrap">
                          <span
                            className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                              fac.kind === 'blood_bank'
                                ? 'bg-red-50 text-[#A4161A] border border-red-200'
                                : 'bg-blue-50 text-[#026AA7] border border-blue-200'
                            }`}
                          >
                            {fac.kind === 'blood_bank' ? 'Blood Bank / Red Cross' : 'Hospital'}
                          </span>
                        </td>
                        <td className="py-3 pr-4 font-semibold text-[#252525]">{fac.name}</td>
                        <td className="py-3 pr-4 text-gray-600">{fac.facility_type}</td>
                        <td className="py-3 pr-4 text-gray-600">
                          {fac.full_address}
                          {fac.district_name ? (
                            <span className="block text-[11px] text-gray-400">
                              {[fac.municipality_name, fac.district_name, fac.province_name].filter(Boolean).join(', ')}
                            </span>
                          ) : null}
                        </td>
                        <td className="py-3 pr-4 font-mono-num whitespace-nowrap">{fac.contact_number}</td>
                        <td className="py-3 pr-4">{fac.is_published ? 'Published' : 'Draft'}</td>
                        <td className="py-3 flex gap-1">
                          <Button size="sm" variant="ghost" onClick={() => openEdit(fac)}>
                            <Edit2 className="h-4 w-4" />
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setDeleteTarget(fac)}>
                            <Trash2 className="h-4 w-4 text-[#A4161A]" />
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>

              <div className="flex items-center justify-between text-xs text-gray-600 pt-2 border-t border-gray-100">
                <span>
                  Showing {filteredItems.length === 0 ? 0 : (safePage - 1) * pageSize + 1}–
                  {Math.min(safePage * pageSize, filteredItems.length)} of {filteredItems.length} records (Page {safePage} of {totalPages})
                </span>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" disabled={safePage <= 1} onClick={() => setPage((p) => p - 1)}>
                    Prev
                  </Button>
                  <Button size="sm" variant="outline" disabled={safePage >= totalPages} onClick={() => setPage((p) => p + 1)}>
                    Next
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Facility' : 'Add Hospital / Blood Bank / Red Cross'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Category *</label>
                <SelectField
                  value={form.kind}
                  onChange={(e) => {
                    const nextKind = e.target.value as 'hospital' | 'blood_bank';
                    setForm((f) => ({
                      ...f,
                      kind: nextKind,
                      facility_type:
                        !editing && (f.facility_type === 'General Hospital' || f.facility_type === 'Red Cross Blood Bank (BTSC)')
                          ? nextKind === 'blood_bank'
                            ? 'Red Cross Blood Bank (BTSC)'
                            : 'General Hospital'
                          : f.facility_type,
                    }));
                  }}
                >
                  <option value="hospital">Hospital</option>
                  <option value="blood_bank">Blood Bank / Nepal Red Cross</option>
                </SelectField>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Facility Type *</label>
                <Input
                  required
                  placeholder={form.kind === 'blood_bank' ? 'e.g., Red Cross Blood Bank (BTSC)' : 'e.g., Government / Private Hospital'}
                  value={form.facility_type}
                  onChange={(e) => setForm((f) => ({ ...f, facility_type: e.target.value }))}
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Name *</label>
              <Input
                required
                placeholder={form.kind === 'blood_bank' ? 'Blood Bank / NRCS Center Name' : 'Hospital Name'}
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>
            <LocationSelector
              provinceId={form.province_id}
              districtId={form.district_id}
              municipalityId={form.municipality_id}
              onChange={(next) => setForm((f) => ({ ...f, province_id: next.provinceId, district_id: next.districtId, municipality_id: next.municipalityId }))}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input required placeholder="Full Street Address" value={form.full_address} onChange={(e) => setForm((f) => ({ ...f, full_address: e.target.value }))} />
              <Input required placeholder="Contact Phone" value={form.contact_number} onChange={(e) => setForm((f) => ({ ...f, contact_number: e.target.value }))} />
            </div>
            <Input placeholder="Services (comma separated)" value={form.services} onChange={(e) => setForm((f) => ({ ...f, services: e.target.value }))} />
            <div className="rounded-lg border border-blue-100 bg-blue-50/50 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#026AA7] flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5" />
                  Google Maps Exact Location &amp; GPS Coordinates
                </p>
                {(form.google_maps_url || (form.latitude && form.longitude)) && (
                  <a
                    href={getGoogleMapsDirectionUrl({
                      google_maps_url: form.google_maps_url,
                      latitude: form.latitude ? Number(form.latitude) : null,
                      longitude: form.longitude ? Number(form.longitude) : null,
                      name: form.name,
                      address: form.full_address,
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#026AA7] hover:underline"
                  >
                    Test Link <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
              <Input
                placeholder="Paste Google Maps share link (e.g., https://maps.google.com/...)"
                value={form.google_maps_url}
                onChange={(e) => {
                  const url = e.target.value;
                  const coords = parseGoogleMapsCoordinates(url);
                  setForm((f) => ({
                    ...f,
                    google_maps_url: url,
                    ...(coords ? { latitude: String(coords.lat), longitude: String(coords.lng) } : {}),
                  }));
                }}
              />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Input placeholder="Opening Hours" value={form.opening_hours} onChange={(e) => setForm((f) => ({ ...f, opening_hours: e.target.value }))} />
                <Input placeholder="GPS Latitude (e.g., 26.86)" value={form.latitude} onChange={(e) => setForm((f) => ({ ...f, latitude: e.target.value }))} />
                <Input placeholder="GPS Longitude (e.g., 85.56)" value={form.longitude} onChange={(e) => setForm((f) => ({ ...f, longitude: e.target.value }))} />
              </div>
              <p className="text-[11px] text-gray-600">
                Tip: Copy the location link from Google Maps and paste it above — GPS coordinates fill in automatically when detected. Users will see a direct &ldquo;Get Direction (Google Maps)&rdquo; button.
              </p>
            </div>
            <div className="flex items-center justify-between pt-2">
              <label className="flex items-center gap-2 text-xs">
                <input type="checkbox" checked={form.is_published} onChange={(e) => setForm((f) => ({ ...f, is_published: e.target.checked }))} />
                Published in public directory
              </label>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : 'Save Facility'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title={`Delete ${deleteTarget?.kind === 'blood_bank' ? 'Blood Bank / Red Cross' : 'Hospital'}`}
        description={`This permanently removes "${deleteTarget?.name || ''}" from the directory and map.`}
        onConfirm={async () => {
          if (deleteTarget) {
            try {
              await lbcApi.deleteAdminFacility(deleteTarget.kind, deleteTarget.id);
              toast.success('Facility deleted');
              await load();
            } catch (err: any) {
              toast.error(err.message || 'Failed to delete facility');
            }
          }
        }}
      />
    </div>
  );
}

// ============================================================================
// 7. AMBULANCE MANAGEMENT
// ============================================================================
export function AdminAmbulancesPage() {
  const [items, setItems] = useState<AmbulanceService[]>([]);
  const [q, setQ] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AmbulanceService | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const emptyForm = {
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
    verification_status: 'approved' as 'pending' | 'approved' | 'rejected',
    admin_notes: '',
    is_published: true,
  };
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const res = await lbcApi.getAdminAmbulances();
      setItems(res.ambulances);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load ambulances');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const matchesSearch = (a: AmbulanceService) => {
    const needle = q.trim().toLowerCase();
    if (!needle) return true;
    return [
      a.service_name,
      a.provider_name,
      a.authorized_person,
      a.vehicle_number,
      a.contact_number,
      a.address,
      a.availability_status,
      a.verification_status,
      a.service_details,
      a.province_name,
      a.district_name,
      a.municipality_name,
      a.submitted_by_name,
      a.submitted_by_email,
    ]
      .filter(Boolean)
      .some((v) => String(v).toLowerCase().includes(needle));
  };

  const pendingItems = items.filter((a) => a.verification_status === 'pending' && matchesSearch(a));
  const verifiedItems = items.filter((a) => a.verification_status !== 'pending' && matchesSearch(a));

  const openEdit = (a: AmbulanceService) => {
    setEditing(a);
    setForm({
      service_name: a.service_name,
      provider_name: a.provider_name,
      authorized_person: a.authorized_person || '',
      vehicle_number: a.vehicle_number || '',
      contact_number: a.contact_number,
      province_id: a.province_id || '',
      district_id: a.district_id || '',
      municipality_id: a.municipality_id || '',
      address: a.address || '',
      service_details: a.service_details || '',
      availability_status: a.availability_status,
      verification_status: a.verification_status || (a.is_published ? 'approved' : 'pending'),
      admin_notes: a.admin_notes || '',
      is_published: a.is_published,
    });
    setModalOpen(true);
  };

  const handleModerate = async (a: AmbulanceService, nextStatus: 'approved' | 'rejected') => {
    try {
      await lbcApi.updateAdminAmbulance(a.id, {
        verification_status: nextStatus,
        is_published: nextStatus === 'approved',
      });
      toast.success(
        nextStatus === 'approved'
          ? 'Ambulance approved and published to the public directory.'
          : 'Ambulance submission rejected.'
      );
      await load();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update verification status');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.vehicle_number.trim()) {
      toast.error('Vehicle number is required.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        google_maps_url: '',
        latitude: null,
        longitude: null,
      };
      if (editing) {
        await lbcApi.updateAdminAmbulance(editing.id, payload);
      } else {
        await lbcApi.createAdminAmbulance(payload);
      }
      toast.success('Ambulance record saved');
      setModalOpen(false);
      await load();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save ambulance record');
    } finally {
      setSaving(false);
    }
  };

  const renderLocation = (a: AmbulanceService) =>
    [a.address, a.municipality_name, a.district_name, a.province_name].filter(Boolean).join(', ') || '—';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold text-[#252525]">Ambulance Management</h1>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="h-4 w-4 text-gray-400 absolute left-3 top-2.5" />
            <Input
              className="pl-9 h-9 w-64"
              placeholder="Search service, authorized person, location..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <Button
            onClick={() => {
              setEditing(null);
              setForm(emptyForm);
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Add Ambulance
          </Button>
        </div>
      </div>

      {/* Pending User-Submitted Ambulances Queue */}
      {pendingItems.length > 0 && (
        <Card className="border-amber-300 bg-amber-50/40">
          <CardContent className="pt-5 space-y-3 overflow-x-auto">
            <h2 className="font-display text-base font-bold text-amber-900">
              Pending User Submissions ({pendingItems.length}) — Awaiting Verification
            </h2>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-amber-200 text-amber-900/80">
                  <th className="py-2 pr-4">Service / Provider</th>
                  <th className="py-2 pr-4">Authorized Person</th>
                  <th className="py-2 pr-4">Vehicle No. (Admin Only)</th>
                  <th className="py-2 pr-4">Added By</th>
                  <th className="py-2 pr-4">Location (Full)</th>
                  <th className="py-2 pr-4">Contact</th>
                  <th className="py-2">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-amber-200/70">
                {pendingItems.map((a) => (
                  <tr key={a.id}>
                    <td className="py-3 pr-4">
                      <p className="font-semibold text-[#252525]">{a.service_name}</p>
                      <p className="text-[11px] text-gray-600">{a.provider_name}</p>
                    </td>
                    <td className="py-3 pr-4">{a.authorized_person || '—'}</td>
                    <td className="py-3 pr-4 font-mono-num font-semibold text-[#7F1D1D]">{a.vehicle_number || '—'}</td>
                    <td className="py-3 pr-4">
                      {a.submitted_by_name ? (
                        <div>
                          <p className="font-semibold text-[#252525]">{a.submitted_by_name}</p>
                          {a.submitted_by_email && <p className="text-[11px] text-gray-600">{a.submitted_by_email}</p>}
                          {a.submitted_by_phone && <p className="text-[11px] text-gray-500 font-mono-num">{a.submitted_by_phone}</p>}
                        </div>
                      ) : (
                        <span className="text-gray-400">Admin / Direct</span>
                      )}
                    </td>
                    <td className="py-3 pr-4 max-w-[240px]">{renderLocation(a)}</td>
                    <td className="py-3 pr-4 font-mono-num">{a.contact_number}</td>
                    <td className="py-3 flex flex-wrap gap-1.5">
                      <Button size="sm" onClick={() => handleModerate(a, 'approved')}>
                        Approve &amp; Publish
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => handleModerate(a, 'rejected')}>
                        Reject
                      </Button>
                      <Button size="sm" variant="ghost" aria-label="Edit ambulance" onClick={() => openEdit(a)}>
                        <Edit2 className="h-4 w-4" />
                      </Button>
                      <Button size="sm" variant="ghost" aria-label="Delete ambulance" onClick={() => setDeleteId(a.id)}>
                        <Trash2 className="h-4 w-4 text-[#A4161A]" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="pt-6 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-gray-200 text-gray-500">
                <th className="py-2 pr-4">Service / Provider</th>
                <th className="py-2 pr-4">Authorized Person</th>
                <th className="py-2 pr-4">Vehicle No. (Admin Only)</th>
                <th className="py-2 pr-4">Added By</th>
                <th className="py-2 pr-4">Location (Full)</th>
                <th className="py-2 pr-4">Contact</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {verifiedItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-6 text-center text-gray-500">
                    No ambulance records match your search.
                  </td>
                </tr>
              ) : (
                verifiedItems.map((a) => (
                  <tr key={a.id}>
                    <td className="py-3 pr-4">
                      <p className="font-semibold">{a.service_name}</p>
                      <p className="text-[11px] text-gray-500">{a.provider_name}</p>
                    </td>
                    <td className="py-3 pr-4">{a.authorized_person || '—'}</td>
                    <td className="py-3 pr-4 font-mono-num font-semibold text-[#7F1D1D]">{a.vehicle_number || '—'}</td>
                    <td className="py-3 pr-4">
                      {a.submitted_by_name ? (
                        <div>
                          <p className="font-semibold text-[#252525]">{a.submitted_by_name}</p>
                          {a.submitted_by_email && <p className="text-[11px] text-gray-500">{a.submitted_by_email}</p>}
                        </div>
                      ) : (
                        <span className="text-gray-400">Admin / Direct</span>
                      )}
                    </td>
                    <td className="py-3 pr-4 max-w-[240px]">{renderLocation(a)}</td>
                    <td className="py-3 pr-4 font-mono-num">{a.contact_number}</td>
                    <td className="py-3 pr-4 space-y-1">
                      <StatusTag status={a.availability_status} />
                      {a.verification_status === 'rejected' && (
                        <div><StatusTag status="rejected" /></div>
                      )}
                    </td>
                    <td className="py-3 flex gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label="Edit ambulance"
                        onClick={() => openEdit(a)}
                      >
                        <Edit2 className="h-4 w-4" />
                      </Button>
                      <Button size="sm" variant="ghost" aria-label="Delete ambulance" onClick={() => setDeleteId(a.id)}>
                        <Trash2 className="h-4 w-4 text-[#A4161A]" />
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Ambulance Service' : 'Add Ambulance Service'}</DialogTitle>
          </DialogHeader>
          {editing?.submitted_by_name && (
            <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-900">
              Added by: <strong>{editing.submitted_by_name}</strong>
              {editing.submitted_by_email ? ` (${editing.submitted_by_email})` : ''}
              {editing.submitted_by_phone ? ` · ${editing.submitted_by_phone}` : ''}
            </div>
          )}
          <form onSubmit={handleSave} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input required placeholder="Ambulance Service Name *" value={form.service_name} onChange={(e) => setForm((f) => ({ ...f, service_name: e.target.value }))} />
              <Input required placeholder="Provider Organization *" value={form.provider_name} onChange={(e) => setForm((f) => ({ ...f, provider_name: e.target.value }))} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input placeholder="Authorized Person / Driver Name" value={form.authorized_person} onChange={(e) => setForm((f) => ({ ...f, authorized_person: e.target.value }))} />
              <Input required placeholder="Vehicle / Registration Number * (Admin only)" value={form.vehicle_number} onChange={(e) => setForm((f) => ({ ...f, vehicle_number: e.target.value }))} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input required placeholder="Emergency Contact Number *" value={form.contact_number} onChange={(e) => setForm((f) => ({ ...f, contact_number: e.target.value }))} />
              <SelectField value={form.availability_status} onChange={(e) => setForm((f) => ({ ...f, availability_status: e.target.value }))}>
                <option value="available">Available</option>
                <option value="on_call">On Call</option>
                <option value="unavailable">Unavailable</option>
              </SelectField>
            </div>
            <LocationSelector
              provinceId={form.province_id}
              districtId={form.district_id}
              municipalityId={form.municipality_id}
              onChange={(next) => setForm((f) => ({ ...f, province_id: next.provinceId, district_id: next.districtId, municipality_id: next.municipalityId }))}
            />
            <Input placeholder="Place / Station Area (Ward, Tole, Town)" value={form.address} onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))} />
            <Textarea rows={2} placeholder="Vehicle capabilities (ALS, oxygen, blood cooler)..." value={form.service_details} onChange={(e) => setForm((f) => ({ ...f, service_details: e.target.value }))} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <SelectField
                value={form.verification_status}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    verification_status: e.target.value as 'pending' | 'approved' | 'rejected',
                  }))
                }
              >
                <option value="approved">Approved</option>
                <option value="pending">Pending Review</option>
                <option value="rejected">Rejected</option>
              </SelectField>
              <Input
                placeholder="Admin note (optional, visible to submitter)"
                value={form.admin_notes}
                onChange={(e) => setForm((f) => ({ ...f, admin_notes: e.target.value }))}
              />
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.is_published}
                onChange={(e) => setForm((f) => ({ ...f, is_published: e.target.checked }))}
              />
              Show in public ambulance directory (requires Approved status)
            </label>
            <div className="flex justify-end">
              <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Ambulance'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(o) => !o && setDeleteId(null)}
        title="Delete Ambulance Service"
        description="Remove this ambulance provider from the public directory?"
        onConfirm={async () => {
          if (deleteId) {
            try {
              await lbcApi.deleteAdminAmbulance(deleteId);
              toast.success('Ambulance service deleted');
              await load();
            } catch (err: any) {
              toast.error(err?.message || 'Failed to delete ambulance service');
            }
          }
        }}
      />
    </div>
  );
}
