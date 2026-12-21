import { useEffect, useState } from 'react';
import { ExternalLink, MapPin, Plus, Search, Trash2, Edit2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/src/components/ui/card';
import { Input, SelectField, Textarea } from '@/src/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/src/components/ui/dialog';
import { LocationSelector } from '@/src/components/common/LocationSelector';
import { StatusTag } from '@/src/components/common/StatusTag';
import { ConfirmDialog } from '@/src/components/common/ConfirmDialog';
import { useAuth } from '@/src/context/AuthContext';
import { lbcApi } from '@/src/services/api';
import { formatDate, getGoogleMapsDirectionUrl, parseGoogleMapsCoordinates } from '@/src/lib/utils';
import type { AmbulanceService, BloodRequest, BloodRequestSummary, Donor, DonorApplication, MedicalFacility, Profile } from '@/src/types/lbc';

// ============================================================================
// 2. USER MANAGEMENT
// ============================================================================
export function AdminUsersPage() {
  const { isSuperAdmin } = useAuth();
  const [users, setUsers] = useState<Profile[]>([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);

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

  const filtered = users.filter(
    (u) =>
      (u.full_name || '').toLowerCase().includes(q.toLowerCase()) ||
      (u.email || '').toLowerCase().includes(q.toLowerCase()) ||
      (u.phone || '').toLowerCase().includes(q.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#252525]">User Management</h1>
          <p className="text-sm text-gray-600">View and manage registered user accounts.</p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="h-4 w-4 text-gray-400 absolute left-3 top-3" />
          <Input className="pl-9" placeholder="Search users..." value={q} onChange={(e) => setQ(e.target.value)} />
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
                  <th className="py-2 pr-4">Nagrita No.</th>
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
                  filtered.map((u) => (
                    <tr key={u.id}>
                      <td className="py-3 pr-4 font-semibold">{u.full_name}</td>
                      <td className="py-3 pr-4 text-gray-600">{u.email}</td>
                      <td className="py-3 pr-4 font-mono-num text-gray-700">{u.phone || '—'}</td>
                      <td className="py-3 pr-4 text-gray-700">
                        {u.blood_group || '—'}
                        {typeof u.age === 'number' ? ` · ${u.age}y` : ''}
                      </td>
                      <td className="py-3 pr-4 font-mono-num text-gray-700">{u.nagrita_number || '—'}</td>
                      <td className="py-3 pr-4">
                        <span className={u.is_active ? 'text-emerald-700 font-semibold' : 'text-gray-500'}>
                          {u.is_active ? 'Active' : 'Suspended'}
                        </span>
                      </td>
                      <td className="py-3 pr-4 font-mono-num text-gray-600">
                        {u.created_at ? formatDate(u.created_at) : '—'}
                      </td>
                      <td className="py-3">
                        {isSuperAdmin && (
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
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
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
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleteAppId, setDeleteAppId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const pageSize = 8;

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

  const filteredDonors = donors.filter(
    (d) =>
      d.full_name.toLowerCase().includes(q.toLowerCase()) ||
      d.blood_group.toLowerCase().includes(q.toLowerCase())
  );
  const totalPages = Math.max(1, Math.ceil(filteredDonors.length / pageSize));
  const pagedDonors = filteredDonors.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#252525]">Donor Management</h1>
        <p className="text-sm text-gray-600">Review pending donor applications and manage approved directory profiles.</p>
      </div>

      {/* Pending Applications */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Pending & Recent Donor Applications ({applications.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {applications.length === 0 ? (
            <p className="text-sm text-gray-500">No donor applications in queue.</p>
          ) : (
            applications.map((app) => (
              <div key={app.id} className="rounded-lg border border-gray-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-3">
                    <span className="font-semibold text-[#252525]">{app.full_name}</span>
                    <span className="font-mono-num font-bold text-[#D62828]">{app.blood_group}</span>
                    <StatusTag status={app.status} />
                  </div>
                  <p className="text-xs text-gray-600">
                    {app.age ? `Age: ${app.age} · ` : ''}Tel: {app.phone} · Permanent: {app.address}
                    {app.temporary_same_as_permanent === false && app.temporary_address
                      ? ` · Temp: ${app.temporary_address}`
                      : ''}
                    {` · Consent: ${app.public_display_consent ? 'Yes' : 'No'}`}
                    {app.nagrita_number ? ` · Nagrita: ${app.nagrita_number}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    onClick={async () => {
                      await lbcApi.reviewDonorApplication(app.id, 'approved');
                      toast.success('Donor approved');
                      load();
                    }}
                    disabled={app.status === 'approved'}
                  >
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      await lbcApi.reviewDonorApplication(app.id, 'rejected', 'Verification incomplete');
                      toast.success('Application rejected');
                      load();
                    }}
                    disabled={app.status === 'rejected'}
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
          <Input
            className="w-full sm:w-64"
            placeholder="Filter by name or blood group..."
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
        </CardHeader>
        <CardContent className="overflow-x-auto space-y-4">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-gray-200 text-gray-500">
                <th className="py-2 pr-4">Donor</th>
                <th className="py-2 pr-4">Blood Group</th>
                <th className="py-2 pr-4">Location</th>
                <th className="py-2 pr-4">Availability</th>
                <th className="py-2 pr-4">Featured</th>
                <th className="py-2">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {pagedDonors.map((d) => (
                <tr key={d.id}>
                  <td className="py-3 pr-4 font-semibold">{d.full_name}</td>
                  <td className="py-3 pr-4 font-mono-num font-bold text-[#D62828]">{d.blood_group}</td>
                  <td className="py-3 pr-4 text-gray-600">{d.municipality_name || d.address}</td>
                  <td className="py-3 pr-4">
                    <SelectField
                      className="h-8 text-xs w-36"
                      value={d.availability}
                      onChange={async (e) => {
                        await lbcApi.updateAdminDonor(d.id, { availability: e.target.value as any });
                        toast.success('Updated availability');
                        load();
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
                      variant={d.is_featured ? 'secondary' : 'outline'}
                      onClick={async () => {
                        await lbcApi.updateAdminDonor(d.id, { is_featured: !d.is_featured });
                        load();
                      }}
                    >
                      {d.is_featured ? 'Featured' : 'Standard'}
                    </Button>
                  </td>
                  <td className="py-3">
                    <Button size="sm" variant="ghost" onClick={() => setDeleteId(d.id)}>
                      <Trash2 className="h-4 w-4 text-[#A4161A]" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex items-center justify-between text-xs text-gray-600 pt-2">
            <span>Page {page} of {totalPages}</span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Prev</Button>
              <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(o) => !o && setDeleteId(null)}
        title="Delete Donor Record"
        description="This permanently removes the donor profile from the public directory."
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
  const [summary, setSummary] = useState<BloodRequestSummary>({
    pending: 0,
    verified: 0,
    open_pending: 0,
    fulfilled: 0,
    cancelled: 0,
    total_handled: 0,
  });
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const load = async () => {
    try {
      const res = await lbcApi.getAdminBloodRequests();
      setRequests(res.requests);
      if (res.summary) setSummary(res.summary);
    } catch (err: any) {
      toast.error(err.message || 'Failed to load blood requests');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const updateStatus = async (id: string, status: BloodRequest['status']) => {
    try {
      await lbcApi.updateAdminBloodRequest(id, { status });
      toast.success(
        status === 'fulfilled'
          ? 'Marked fulfilled — removed from SOS Help, public pending count decreased and fulfilled count increased.'
          : status === 'verified'
          ? 'Marked verified — patient details and contact number are now live on the public SOS Help page.'
          : `Blood request marked as ${status}.`
      );
      load();
    } catch (err: any) {
      toast.error(err.message || 'Failed to update blood request status');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#252525]">Blood Request Management</h1>
        <p className="text-sm text-gray-600 mt-1">
          Changes here instantly update the public counters. Requests marked <strong>Verified</strong> appear with full details and contact numbers on the public <strong>SOS Help</strong> page until fulfilled or cancelled.
        </p>
      </div>

      {/* Live Public Counter Preview */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
      </div>

      <Card>
        <CardContent className="pt-6 overflow-x-auto">
          {requests.length === 0 ? (
            <p className="text-sm text-gray-500">No blood requests submitted.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-gray-500 text-xs uppercase">
                  <th className="py-2.5 pr-4">Patient</th>
                  <th className="py-2.5 pr-4">Group &amp; Units</th>
                  <th className="py-2.5 pr-4">Hospital / Dept &amp; Bed</th>
                  <th className="py-2.5 pr-4">Request Form</th>
                  <th className="py-2.5 pr-4">Needed</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5">Quick Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {requests.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3.5 pr-4">
                      <div className="font-semibold">{r.patient_name}</div>
                      <div className="text-xs text-gray-500">{r.location}</div>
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
                    <td className="py-3.5 pr-4 text-xs">
                      {r.requisition_photo_url ? (
                        r.requisition_photo_url.startsWith('http') ? (
                          <a
                            href={r.requisition_photo_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-[#026AA7] hover:underline"
                          >
                            View Form
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : (
                          <span className="font-medium text-emerald-700">Attached (Private)</span>
                        )
                      ) : (
                        <span className="text-gray-400">—</span>
                      )}
                    </td>
                    <td className="py-3.5 pr-4 font-mono-num text-xs">{formatDate(r.required_date)}</td>
                    <td className="py-3.5 pr-4">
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
                    <td className="py-3.5">
                      <div className="flex items-center gap-2">
                        {r.status !== 'fulfilled' ? (
                          <Button size="sm" onClick={() => updateStatus(r.id, 'fulfilled')}>
                            Mark Fulfilled
                          </Button>
                        ) : (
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

      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(o) => !o && setDeleteId(null)}
        title="Delete Blood Request"
        description="Remove this blood request permanently?"
        onConfirm={async () => {
          if (deleteId) {
            await lbcApi.deleteAdminBloodRequest(deleteId);
            load();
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
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AmbulanceService | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [form, setForm] = useState({
    service_name: '',
    provider_name: '',
    contact_number: '',
    province_id: '',
    district_id: '',
    municipality_id: '',
    address: '',
    service_details: '',
    availability_status: 'available',
    google_maps_url: '',
    latitude: '',
    longitude: '',
    is_published: true,
  });

  const emptyForm = {
    service_name: '',
    provider_name: '',
    contact_number: '',
    province_id: '',
    district_id: '',
    municipality_id: '',
    address: '',
    service_details: '',
    availability_status: 'available',
    google_maps_url: '',
    latitude: '',
    longitude: '',
    is_published: true,
  };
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

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        latitude: form.latitude ? Number(form.latitude) : null,
        longitude: form.longitude ? Number(form.longitude) : null,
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

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold text-[#252525]">Ambulance Management</h1>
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

      <Card>
        <CardContent className="pt-6 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-gray-200 text-gray-500">
                <th className="py-2 pr-4">Service Name</th>
                <th className="py-2 pr-4">Provider</th>
                <th className="py-2 pr-4">Contact</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {items.map((a) => (
                <tr key={a.id}>
                  <td className="py-3 pr-4 font-semibold">{a.service_name}</td>
                  <td className="py-3 pr-4">{a.provider_name}</td>
                  <td className="py-3 pr-4 font-mono-num">{a.contact_number}</td>
                  <td className="py-3 pr-4"><StatusTag status={a.availability_status} /></td>
                  <td className="py-3 flex gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setEditing(a);
                        setForm({
                          service_name: a.service_name,
                          provider_name: a.provider_name,
                          contact_number: a.contact_number,
                          province_id: a.province_id || '',
                          district_id: a.district_id || '',
                          municipality_id: a.municipality_id || '',
                          address: a.address,
                          service_details: a.service_details || '',
                          availability_status: a.availability_status,
                          google_maps_url: a.google_maps_url || '',
                          latitude: a.latitude != null ? String(a.latitude) : '',
                          longitude: a.longitude != null ? String(a.longitude) : '',
                          is_published: a.is_published,
                        });
                        setModalOpen(true);
                      }}
                    >
                      <Edit2 className="h-4 w-4" />
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setDeleteId(a.id)}>
                      <Trash2 className="h-4 w-4 text-[#A4161A]" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Ambulance Service' : 'Add Ambulance Service'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input required placeholder="Ambulance Service Name" value={form.service_name} onChange={(e) => setForm((f) => ({ ...f, service_name: e.target.value }))} />
              <Input required placeholder="Provider Organization" value={form.provider_name} onChange={(e) => setForm((f) => ({ ...f, provider_name: e.target.value }))} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input required placeholder="Emergency Contact Number" value={form.contact_number} onChange={(e) => setForm((f) => ({ ...f, contact_number: e.target.value }))} />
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
            <Input required placeholder="Dispatch Address" value={form.address} onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))} />
            <Textarea rows={2} placeholder="Vehicle capabilities (ALS, oxygen, blood cooler)..." value={form.service_details} onChange={(e) => setForm((f) => ({ ...f, service_details: e.target.value }))} />
            <div className="rounded-lg border border-blue-100 bg-blue-50/50 p-3 space-y-2.5">
              <p className="text-xs font-semibold text-[#026AA7] flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5" />
                Google Maps Dispatch Location &amp; GPS (Optional)
              </p>
              <Input
                placeholder="Paste Google Maps link for this ambulance base"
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
              <div className="grid grid-cols-2 gap-3">
                <Input placeholder="GPS Latitude" value={form.latitude} onChange={(e) => setForm((f) => ({ ...f, latitude: e.target.value }))} />
                <Input placeholder="GPS Longitude" value={form.longitude} onChange={(e) => setForm((f) => ({ ...f, longitude: e.target.value }))} />
              </div>
            </div>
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
