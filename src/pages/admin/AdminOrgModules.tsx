import { useEffect, useState } from 'react';
import { Download, Mail, Plus, RefreshCw, Trash2, Upload } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { toast } from 'sonner';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/src/components/ui/card';
import { Input, SelectField, Textarea } from '@/src/components/ui/input';
import { StatusTag } from '@/src/components/common/StatusTag';
import { useLocations } from '@/src/hooks/useLocations';
import { lbcApi, uploadFileToStorage } from '@/src/services/api';
import { formatCurrencyNPR, formatDate } from '@/src/lib/utils';
import type {
  AdminActivityLog,
  AdminOverviewStats,
  EmailNotificationLog,
  FeedbackItem,
  OrganizationPaymentSettings,
  PartnerOrganization,
  SiteSettings,
  TeamMember,
} from '@/src/types/lbc';

// ============================================================================
// 12. PARTNER ORGANIZATIONS
// ============================================================================
export function AdminPartnersPage() {
  const [partners, setPartners] = useState<PartnerOrganization[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    name: '',
    partnership_category: 'Medical & Diagnostic',
    description: '',
    website: '',
    logo_url: '',
  });
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await lbcApi.getAdminPartners();
      setPartners(res.partners);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load supporting organizations');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error('Please enter the organization name');
      return;
    }
    if (!form.description.trim()) {
      toast.error('Please enter a short description');
      return;
    }
    setSubmitting(true);
    try {
      await lbcApi.createAdminPartner({
        name: form.name.trim(),
        partnership_category: form.partnership_category.trim() || 'Partner Organization',
        description: form.description.trim(),
        website: form.website.trim() || undefined,
        logo_url: form.logo_url.trim() || undefined,
        display_order: partners.length + 1,
        is_published: true,
      });
      toast.success('Supporting organization added');
      setForm({
        name: '',
        partnership_category: 'Medical & Diagnostic',
        description: '',
        website: '',
        logo_url: '',
      });
      await load();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to add supporting organization');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#252525]">Supporting Organizations & Partners</h1>
        <p className="text-sm text-gray-600 mt-1">
          Published organizations appear in the circular right-to-left slideshow on the public homepage.
        </p>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Add Supporting Organization</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              required
              placeholder="Organization Name"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
            <Input
              required
              placeholder="Category"
              value={form.partnership_category}
              onChange={(e) => setForm((f) => ({ ...f, partnership_category: e.target.value }))}
            />
            <Input
              placeholder="Website URL (optional)"
              value={form.website}
              onChange={(e) => setForm((f) => ({ ...f, website: e.target.value }))}
            />
            <Input
              required
              placeholder="Short Description"
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
            <Input
              className="sm:col-span-2"
              placeholder="Logo Image URL (optional — or upload a file below)"
              value={form.logo_url}
              onChange={(e) => setForm((f) => ({ ...f, logo_url: e.target.value }))}
            />

            <div className="sm:col-span-2 flex flex-wrap items-center gap-4 pt-1">
              <div className="h-14 w-14 rounded-full border border-gray-200 bg-[#F8F9FA] overflow-hidden flex items-center justify-center shrink-0">
                {form.logo_url ? (
                  <img
                    src={form.logo_url}
                    alt="Partner logo preview"
                    referrerPolicy="no-referrer"
                    className="h-full w-full rounded-full object-cover"
                  />
                ) : (
                  <span className="text-[10px] font-semibold text-gray-400">LOGO</span>
                )}
              </div>

              <label className="flex h-10 flex-1 min-w-[200px] cursor-pointer items-center gap-2 rounded-lg border border-dashed border-gray-300 px-3 text-xs text-gray-700 hover:bg-gray-50">
                <Upload className="h-4 w-4 text-[#D62828] shrink-0" />
                <span>
                  {uploadingLogo
                    ? 'Uploading Logo...'
                    : form.logo_url
                      ? 'Change Partner Circle Logo'
                      : 'Upload Partner Company Logo (JPG/PNG/WebP)'}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/svg+xml"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    setUploadingLogo(true);
                    try {
                      const url = await uploadFileToStorage('organization-logos', file);
                      setForm((f) => ({ ...f, logo_url: url }));
                      toast.success('Partner logo uploaded');
                    } catch (err: any) {
                      toast.error(err?.message || 'Logo upload failed');
                    } finally {
                      setUploadingLogo(false);
                    }
                  }}
                />
              </label>

              <Button type="submit" disabled={uploadingLogo || submitting}>
                <Plus className="h-4 w-4" />
                {submitting ? 'Saving...' : 'Add Supporting Organization'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">All Supporting Organizations ({partners.length})</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {loading ? (
            <div className="h-24 bg-gray-100 rounded-lg animate-pulse" />
          ) : partners.length === 0 ? (
            <p className="text-sm text-gray-500">No supporting organizations added yet.</p>
          ) : (
            partners.map((p) => (
              <div key={p.id} className="rounded-lg border border-gray-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="h-12 w-12 rounded-full border border-gray-200 bg-white overflow-hidden flex items-center justify-center shrink-0">
                    {p.logo_url ? (
                      <img
                        src={p.logo_url}
                        alt={p.name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full rounded-full object-cover"
                      />
                    ) : (
                      <span className="font-display text-xs font-bold text-[#A4161A]">
                        {p.name.slice(0, 2).toUpperCase()}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-sm flex flex-wrap items-center gap-2">
                      <span>{p.name}</span>
                      <span className="text-xs font-normal text-gray-500">· {p.partnership_category}</span>
                      {p.is_published === false && (
                        <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[11px] font-medium text-gray-600">Hidden</span>
                      )}
                    </p>
                    <p className="text-xs text-gray-600">{p.description}</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    variant="outline"
                    type="button"
                    onClick={async () => {
                      try {
                        await lbcApi.updateAdminPartner(p.id, { is_published: !p.is_published });
                        toast.success(p.is_published ? 'Hidden from public portal' : 'Published to public portal');
                        await load();
                      } catch (err: any) {
                        toast.error(err?.message || 'Failed to update status');
                      }
                    }}
                  >
                    {p.is_published === false ? 'Show' : 'Hide'}
                  </Button>
                  <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-gray-200 px-2.5 text-xs font-medium text-gray-700 hover:bg-gray-50">
                    <Upload className="h-3.5 w-3.5 text-[#D62828]" />
                    <span>{p.logo_url ? 'Replace Logo' : 'Upload Logo'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/svg+xml"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        try {
                          const url = await uploadFileToStorage('organization-logos', file);
                          await lbcApi.updateAdminPartner(p.id, { logo_url: url });
                          toast.success('Partner logo updated');
                          await load();
                        } catch (err: any) {
                          toast.error(err?.message || 'Logo upload failed');
                        }
                      }}
                    />
                  </label>
                  <Button
                    size="sm"
                    variant="ghost"
                    type="button"
                    onClick={async () => {
                      try {
                        await lbcApi.deleteAdminPartner(p.id);
                        toast.success('Supporting organization deleted');
                        await load();
                      } catch (err: any) {
                        toast.error(err?.message || 'Failed to delete organization');
                      }
                    }}
                  >
                    <Trash2 className="h-4 w-4 text-[#A4161A]" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ============================================================================
// 13. TEAM MANAGEMENT
// ============================================================================
export function AdminTeamPage() {
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [form, setForm] = useState({
    full_name: '',
    designation: '',
    team_category: 'core',
    description: '',
    profile_image: '',
  });

  const load = async () => {
    setLoading(true);
    try {
      const res = await lbcApi.getAdminTeam();
      setTeam(res.team);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load team members');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.full_name.trim() || !form.designation.trim()) {
      toast.error('Please enter both full name and designation');
      return;
    }
    setSubmitting(true);
    try {
      await lbcApi.createAdminTeamMember({
        full_name: form.full_name.trim(),
        designation: form.designation.trim(),
        team_category: form.team_category as TeamMember['team_category'],
        description: form.description.trim() || undefined,
        profile_image: form.profile_image.trim() || undefined,
        social_links: {},
        display_order: team.length + 1,
        is_active: true,
      });
      toast.success('Team member added');
      setForm({
        full_name: '',
        designation: '',
        team_category: 'core',
        description: '',
        profile_image: '',
      });
      await load();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to add team member');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#252525]">Team Management</h1>
        <p className="text-sm text-gray-600 mt-1">
          Active team members appear in the team slideshow on the public homepage.
        </p>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Add Team Member or Volunteer</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              required
              placeholder="Full Name"
              value={form.full_name}
              onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))}
            />
            <Input
              required
              placeholder="Designation"
              value={form.designation}
              onChange={(e) => setForm((f) => ({ ...f, designation: e.target.value }))}
            />
            <SelectField
              value={form.team_category}
              onChange={(e) => setForm((f) => ({ ...f, team_category: e.target.value }))}
            >
              <option value="core">Core Team</option>
              <option value="executive">Executive Member</option>
              <option value="general">General Team</option>
              <option value="volunteer">Volunteer</option>
            </SelectField>
            <Input
              placeholder="Photo URL (optional — or upload below)"
              value={form.profile_image}
              onChange={(e) => setForm((f) => ({ ...f, profile_image: e.target.value }))}
            />
            <Textarea
              className="sm:col-span-2"
              rows={2}
              placeholder="Role description"
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
            <div className="sm:col-span-2 flex flex-wrap items-center gap-4 pt-1">
              <div className="h-14 w-14 rounded-full border border-gray-200 bg-[#F8F9FA] overflow-hidden flex items-center justify-center shrink-0">
                {form.profile_image ? (
                  <img
                    src={form.profile_image}
                    alt="Member preview"
                    referrerPolicy="no-referrer"
                    className="h-full w-full rounded-full object-cover object-top"
                  />
                ) : (
                  <span className="text-[10px] font-semibold text-gray-400">PHOTO</span>
                )}
              </div>

              <label className="flex h-10 flex-1 min-w-[200px] cursor-pointer items-center gap-2 rounded-lg border border-dashed border-gray-300 px-3 text-xs text-gray-700 hover:bg-gray-50">
                <Upload className="h-4 w-4 text-[#D62828] shrink-0" />
                <span>
                  {uploadingPhoto
                    ? 'Uploading Photo...'
                    : form.profile_image
                      ? 'Change Member Photo'
                      : 'Upload Member Photo (JPG/PNG/WebP)'}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    setUploadingPhoto(true);
                    try {
                      const url = await uploadFileToStorage('team-images', file);
                      setForm((f) => ({ ...f, profile_image: url }));
                      toast.success('Photo uploaded');
                    } catch (err: any) {
                      toast.error(err?.message || 'Photo upload failed');
                    } finally {
                      setUploadingPhoto(false);
                    }
                  }}
                />
              </label>

              <Button type="submit" disabled={uploadingPhoto || submitting}>
                <Plus className="h-4 w-4" />
                {submitting ? 'Saving...' : 'Add Member'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">All Team Members ({team.length})</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {loading ? (
            <div className="h-24 bg-gray-100 rounded-lg animate-pulse" />
          ) : team.length === 0 ? (
            <p className="text-sm text-gray-500">No team members added yet.</p>
          ) : (
            team.map((m) => (
              <div key={m.id} className="rounded-lg border border-gray-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="h-12 w-12 rounded-full border border-gray-200 bg-white overflow-hidden flex items-center justify-center shrink-0">
                    {m.profile_image ? (
                      <img
                        src={m.profile_image}
                        alt={m.full_name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full rounded-full object-cover object-top"
                      />
                    ) : (
                      <span className="font-display text-xs font-bold text-[#A4161A]">
                        {m.full_name
                          .split(/\s+/)
                          .slice(0, 2)
                          .map((w) => w[0])
                          .join('')
                          .toUpperCase()}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-sm flex flex-wrap items-center gap-2">
                      <span>{m.full_name}</span>
                      <span className="text-xs font-medium text-[#D62828]">· {m.designation}</span>
                      {m.is_active === false && (
                        <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[11px] font-medium text-gray-600">Hidden</span>
                      )}
                    </p>
                    <p className="text-xs text-gray-500 capitalize">
                      {m.team_category}{m.description ? ` · ${m.description}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    variant="outline"
                    type="button"
                    onClick={async () => {
                      try {
                        await lbcApi.updateAdminTeamMember(m.id, { is_active: !m.is_active });
                        toast.success(m.is_active ? 'Hidden from public portal' : 'Visible on public portal');
                        await load();
                      } catch (err: any) {
                        toast.error(err?.message || 'Failed to update status');
                      }
                    }}
                  >
                    {m.is_active === false ? 'Show' : 'Hide'}
                  </Button>
                  <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-gray-200 px-2.5 text-xs font-medium text-gray-700 hover:bg-gray-50">
                    <Upload className="h-3.5 w-3.5 text-[#D62828]" />
                    <span>{m.profile_image ? 'Replace Photo' : 'Upload Photo'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        try {
                          const url = await uploadFileToStorage('team-images', file);
                          await lbcApi.updateAdminTeamMember(m.id, { profile_image: url });
                          toast.success('Member photo updated');
                          await load();
                        } catch (err: any) {
                          toast.error(err?.message || 'Photo upload failed');
                        }
                      }}
                    />
                  </label>
                  <Button
                    size="sm"
                    variant="ghost"
                    type="button"
                    onClick={async () => {
                      try {
                        await lbcApi.deleteAdminTeamMember(m.id);
                        toast.success('Team member deleted');
                        await load();
                      } catch (err: any) {
                        toast.error(err?.message || 'Failed to delete member');
                      }
                    }}
                  >
                    <Trash2 className="h-4 w-4 text-[#A4161A]" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ============================================================================
// 14. FEEDBACK MANAGEMENT
// ============================================================================
export function AdminFeedbackPage() {
  const [items, setItems] = useState<FeedbackItem[]>([]);

  const load = async () => {
    const res = await lbcApi.getAdminFeedback();
    setItems(res.feedback);
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-bold text-[#252525]">Feedback Management</h1>
      <Card>
        <CardContent className="pt-6 space-y-3">
          {items.map((f) => (
            <div key={f.id} className="rounded-lg border border-gray-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="font-semibold text-sm">{f.name} · <span className="text-xs text-gray-500">{f.category} · Rating {f.rating}/5</span></p>
                <p className="text-sm text-gray-700">{f.message}</p>
                <p className="text-xs text-gray-400">{formatDate(f.created_at)}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <SelectField
                  className="h-8 text-xs w-28"
                  value={f.status}
                  onChange={async (e) => {
                    await lbcApi.updateAdminFeedback(f.id, { status: e.target.value as any });
                    load();
                  }}
                >
                  <option value="new">New</option>
                  <option value="reviewed">Reviewed</option>
                  <option value="archived">Archived</option>
                </SelectField>
                <Button size="sm" variant="ghost" onClick={async () => { await lbcApi.deleteAdminFeedback(f.id); load(); }}>
                  <Trash2 className="h-4 w-4 text-[#A4161A]" />
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

// ============================================================================
// 15. WEBSITE CONTENT MANAGEMENT
// ============================================================================
export function AdminContentSettingsPage() {
  const [settings, setSettings] = useState<SiteSettings | null>(null);

  useEffect(() => {
    lbcApi.getHomepageData().then((res) => setSettings(res.site_settings));
  }, []);

  if (!settings) return <div className="h-48 bg-gray-200 rounded-xl animate-pulse" />;

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#252525]">Website Content Management</h1>
        <p className="text-sm text-gray-600">Update homepage announcements, hero copy, mission/vision, and contact info dynamically.</p>
      </div>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          await lbcApi.updateSiteSettings(settings);
          toast.success('Homepage content saved');
        }}
        className="space-y-6"
      >
        <Card>
          <CardHeader><CardTitle className="text-base">Emergency Announcement Bar</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <label className="flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={settings.emergency_banner.enabled}
                onChange={(e) => setSettings({ ...settings, emergency_banner: { ...settings.emergency_banner, enabled: e.target.checked } })}
              />
              Show Emergency Announcement Bar
            </label>
            <Input
              value={settings.emergency_banner.message}
              onChange={(e) => setSettings({ ...settings, emergency_banner: { ...settings.emergency_banner, message: e.target.value } })}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Hero Section</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <Input
              placeholder="Headline"
              value={settings.hero.headline}
              onChange={(e) => setSettings({ ...settings, hero: { ...settings.hero, headline: e.target.value } })}
            />
            <Textarea
              rows={2}
              placeholder="Subheadline"
              value={settings.hero.subheadline}
              onChange={(e) => setSettings({ ...settings, hero: { ...settings.hero, subheadline: e.target.value } })}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">About, Mission & Vision</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <Textarea
              rows={2}
              value={settings.about.summary}
              onChange={(e) => setSettings({ ...settings, about: { ...settings.about, summary: e.target.value } })}
            />
            <Textarea
              rows={2}
              value={settings.about.mission}
              onChange={(e) => setSettings({ ...settings, about: { ...settings.about, mission: e.target.value } })}
            />
            <Textarea
              rows={2}
              value={settings.about.vision}
              onChange={(e) => setSettings({ ...settings, about: { ...settings.about, vision: e.target.value } })}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Contact Information</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600">Notification &amp; Contact Email</label>
              <Input type="email" value={settings.contact.email} onChange={(e) => setSettings({ ...settings, contact: { ...settings.contact, email: e.target.value } })} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600">Contact &amp; WhatsApp Mobile Number</label>
              <Input
                value={settings.contact.phone}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    contact: { ...settings.contact, phone: e.target.value, emergency_hotline: e.target.value },
                  })
                }
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-gray-600">Office Address</label>
              <Input value={settings.contact.address} onChange={(e) => setSettings({ ...settings, contact: { ...settings.contact, address: e.target.value } })} />
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button type="submit">Save Website Content</Button>
        </div>
      </form>
    </div>
  );
}

// ============================================================================
// 16. ORGANIZATION QR MANAGEMENT
// ============================================================================
export function AdminQrSettingsPage() {
  const [settings, setSettings] = useState<OrganizationPaymentSettings | null>(null);

  useEffect(() => {
    lbcApi.getAdminFundraising().then((res) => setSettings(res.payment_settings));
  }, []);

  if (!settings) return <div className="h-48 bg-gray-200 rounded-xl animate-pulse" />;

  return (
    <div className="space-y-6 max-w-3xl">
      <h1 className="font-display text-2xl font-bold text-[#252525]">Organization QR & Bank Settings</h1>

      <Card>
        <CardContent className="pt-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await lbcApi.updatePaymentSettings(settings);
              toast.success('Organization payment settings updated');
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-xs font-medium">Bank Name</label>
                <Input value={settings.bank_name} onChange={(e) => setSettings({ ...settings, bank_name: e.target.value })} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Account Name</label>
                <Input value={settings.account_name} onChange={(e) => setSettings({ ...settings, account_name: e.target.value })} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Account Number</label>
                <Input value={settings.account_number} onChange={(e) => setSettings({ ...settings, account_number: e.target.value })} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Branch</label>
                <Input value={settings.branch || ''} onChange={(e) => setSettings({ ...settings, branch: e.target.value })} />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Upload Official QR Code</label>
              <label className="flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-gray-300 px-3 text-xs text-gray-600">
                <Upload className="h-4 w-4 text-[#D62828]" />
                <span>{settings.qr_code_url ? 'QR Code Active (Click to Replace)' : 'Upload QR Image'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const url = await uploadFileToStorage('organization-qr', file);
                      setSettings({ ...settings, qr_code_url: url });
                      toast.success('QR code uploaded');
                    }
                  }}
                />
              </label>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Payment Instructions</label>
              <Textarea rows={3} value={settings.payment_instructions} onChange={(e) => setSettings({ ...settings, payment_instructions: e.target.value })} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Donation Purpose</label>
              <Textarea rows={2} value={settings.donation_purpose} onChange={(e) => setSettings({ ...settings, donation_purpose: e.target.value })} />
            </div>

            <div className="flex justify-end">
              <Button type="submit">Save QR & Bank Settings</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

// ============================================================================
// 17. REPORTS & ANALYTICS
// ============================================================================
export function AdminReportsPage() {
  const [stats, setStats] = useState<AdminOverviewStats | null>(null);
  const [bloodData, setBloodData] = useState<Array<{ blood_group: string; donors: number; requests: number }>>([]);

  useEffect(() => {
    lbcApi.getAdminOverview().then((res) => {
      setStats(res.stats);
      setBloodData(res.charts.bloodGroupCounts);
    });
  }, []);

  const exportCsv = () => {
    if (!bloodData.length) return;
    const rows = ['BloodGroup,ApprovedDonors,BloodRequests', ...bloodData.map((r) => `${r.blood_group},${r.donors},${r.requests}`)];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lbc-blood-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold text-[#252525]">Reports & Analytics</h1>
        <Button variant="outline" onClick={exportCsv}>
          <Download className="h-4 w-4" />
          Export Blood Group CSV
        </Button>
      </div>

      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card><CardContent className="pt-5"><p className="text-xs text-gray-500">Hospitals & Blood Banks</p><p className="font-mono-num text-2xl font-bold mt-1">{stats.totalHospitals + stats.totalBloodBanks}</p></CardContent></Card>
          <Card><CardContent className="pt-5"><p className="text-xs text-gray-500">Registered Ambulances</p><p className="font-mono-num text-2xl font-bold mt-1">{stats.totalAmbulances}</p></CardContent></Card>
          <Card><CardContent className="pt-5"><p className="text-xs text-gray-500">Verified Donations Total</p><p className="font-mono-num text-2xl font-bold text-[#D62828] mt-1">{formatCurrencyNPR(stats.totalVerifiedDonationsAmount)}</p></CardContent></Card>
        </div>
      )}

      <Card>
        <CardHeader><CardTitle className="text-base">Blood Group Supply vs Demand</CardTitle></CardHeader>
        <CardContent className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={bloodData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
              <XAxis dataKey="blood_group" />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="donors" name="Donors" fill="#252525" />
              <Bar dataKey="requests" name="Requests" fill="#D62828" />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}

// ============================================================================
// 18. SETTINGS (LOCATION HIERARCHY & SYSTEM AUDIT LOGS)
// ============================================================================
export function AdminSettingsPage() {
  const { provinces, districts, municipalities, wards, reload } = useLocations();
  const [logs, setLogs] = useState<AdminActivityLog[]>([]);
  const [newProv, setNewProv] = useState({ name: '', code: '' });
  const [newDist, setNewDist] = useState({ province_id: '', name: '' });
  const [newMun, setNewMun] = useState({ district_id: '', name: '', municipality_type: 'Municipality' });
  const [newWard, setNewWard] = useState({ municipality_id: '', ward_number: 1 });

  useEffect(() => {
    lbcApi.getAdminOverview().then((res) => setLogs(res.activity_logs));
  }, []);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#252525]">Location Directory & System Settings</h1>
        <p className="text-sm text-gray-600">Maintain Nepal's Province → District → Municipality → Ward directory and review security audit logs.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle className="text-base">Add Province ({provinces.length})</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await lbcApi.createLocation('provinces', newProv);
                setNewProv({ name: '', code: '' });
                reload();
                toast.success('Province added');
              }}
              className="flex gap-2"
            >
              <Input required placeholder="Province Name" value={newProv.name} onChange={(e) => setNewProv((p) => ({ ...p, name: e.target.value }))} />
              <Input required className="w-24" placeholder="Code" value={newProv.code} onChange={(e) => setNewProv((p) => ({ ...p, code: e.target.value }))} />
              <Button type="submit">Add</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Add District ({districts.length})</CardTitle></CardHeader>
          <CardContent>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await lbcApi.createLocation('districts', newDist);
                setNewDist({ province_id: '', name: '' });
                reload();
                toast.success('District added');
              }}
              className="flex gap-2"
            >
              <SelectField required value={newDist.province_id} onChange={(e) => setNewDist((d) => ({ ...d, province_id: e.target.value }))}>
                <option value="">Select Province</option>
                {provinces.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </SelectField>
              <Input required placeholder="District Name" value={newDist.name} onChange={(e) => setNewDist((d) => ({ ...d, name: e.target.value }))} />
              <Button type="submit">Add</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Add Municipality ({municipalities.length})</CardTitle></CardHeader>
          <CardContent>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await lbcApi.createLocation('municipalities', newMun);
                setNewMun({ district_id: '', name: '', municipality_type: 'Municipality' });
                reload();
                toast.success('Municipality added');
              }}
              className="flex gap-2"
            >
              <SelectField required value={newMun.district_id} onChange={(e) => setNewMun((m) => ({ ...m, district_id: e.target.value }))}>
                <option value="">Select District</option>
                {districts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </SelectField>
              <Input required placeholder="Municipality Name" value={newMun.name} onChange={(e) => setNewMun((m) => ({ ...m, name: e.target.value }))} />
              <Button type="submit">Add</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Add Ward ({wards.length})</CardTitle></CardHeader>
          <CardContent>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await lbcApi.createLocation('wards', newWard);
                reload();
                toast.success('Ward added');
              }}
              className="flex gap-2"
            >
              <SelectField required value={newWard.municipality_id} onChange={(e) => setNewWard((w) => ({ ...w, municipality_id: e.target.value }))}>
                <option value="">Select Municipality</option>
                {municipalities.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </SelectField>
              <Input type="number" min={1} className="w-28" value={newWard.ward_number} onChange={(e) => setNewWard((w) => ({ ...w, ward_number: Number(e.target.value) }))} />
              <Button type="submit">Add</Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Admin Security Audit Trail</CardTitle></CardHeader>
        <CardContent>
          {logs.length === 0 ? (
            <p className="text-sm text-gray-500">No activity logs recorded yet.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {logs.map((l) => (
                <div key={l.id} className="flex items-center justify-between border-b border-gray-100 pb-2">
                  <span><strong>{l.admin_name}</strong> — {l.action} ({l.entity_type})</span>
                  <span className="font-mono-num text-gray-500">{formatDate(l.created_at)}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ============================================================================
// 19. EMAIL NOTIFICATION LOGS
// ============================================================================
export function AdminEmailNotificationsPage() {
  const [smtpConfigured, setSmtpConfigured] = useState(false);
  const [notificationEmail, setNotificationEmail] = useState('');
  const [logs, setLogs] = useState<EmailNotificationLog[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await lbcApi.getAdminEmailNotifications();
      setSmtpConfigured(res.smtp_configured);
      setNotificationEmail(res.notification_email);
      setLogs(res.logs);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const eventLabel = (eventType: string) => {
    switch (eventType) {
      case 'blood_request': return 'Blood Request';
      case 'donor_application': return 'Donate Blood';
      case 'donation': return 'Fundraising Donation';
      case 'beneficiary_application': return 'Beneficiary Case';
      case 'beneficiary_donation': return 'Beneficiary Support';
      default: return eventType;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#252525]">Email Notification Alerts</h1>
          <p className="text-sm text-gray-600 mt-1">
            Automated alerts generated for blood requests, donor applications, and fundraising donations.
          </p>
        </div>
        <Button variant="outline" onClick={load}>
          <RefreshCw className="h-4 w-4" />
          Refresh Log
        </Button>
      </div>

      <Card>
        <CardContent className="pt-6 space-y-2 text-sm">
          <div className="flex flex-wrap items-center gap-3">
            <Mail className="h-5 w-5 text-[#D62828]" />
            <span>
              Primary recipient email: <strong>{notificationEmail || 'Not configured'}</strong>
            </span>
            <span
              className={`rounded-md px-2.5 py-0.5 text-xs font-semibold ${
                smtpConfigured ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'
              }`}
            >
              {smtpConfigured ? 'SMTP Active (Emails Delivering)' : 'SMTP Not Configured (Alerts Logged)'}
            </span>
          </div>
          {!smtpConfigured && (
            <p className="text-xs text-gray-600 leading-relaxed">
              To send real emails automatically using a free Gmail account or any SMTP server, set{' '}
              <code className="bg-gray-100 px-1 rounded">SMTP_HOST</code>,{' '}
              <code className="bg-gray-100 px-1 rounded">SMTP_USER</code>, and{' '}
              <code className="bg-gray-100 px-1 rounded">SMTP_PASS</code> in your server environment variables. Until then, every alert is safely recorded below.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Recent Email Alerts ({logs.length})</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <div className="h-32 bg-gray-100 rounded animate-pulse" />
          ) : logs.length === 0 ? (
            <p className="text-sm text-gray-500">
              No email notifications logged yet. Alerts appear here automatically whenever someone submits a blood request, donor application, or fundraising donation.
            </p>
          ) : (
            <div className="space-y-3">
              {logs.map((entry) => (
                <div key={entry.id} className="rounded-lg border border-gray-200 p-4 space-y-1.5 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-red-50 px-2 py-0.5 text-xs font-semibold text-[#A4161A]">
                        {eventLabel(entry.event_type)}
                      </span>
                      <span className="font-semibold text-[#252525]">{entry.subject}</span>
                    </div>
                    <span
                      className={`rounded px-2 py-0.5 text-xs font-semibold ${
                        entry.status === 'sent'
                          ? 'bg-emerald-50 text-emerald-700'
                          : entry.status === 'failed'
                            ? 'bg-red-50 text-[#A4161A]'
                            : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      {entry.status === 'sent'
                        ? 'Sent'
                        : entry.status === 'failed'
                          ? 'Failed'
                          : 'Logged (Set SMTP)'}
                    </span>
                  </div>
                  <p className="text-xs text-gray-600">
                    To: <strong>{entry.recipients.join(', ')}</strong> · {formatDate(entry.created_at)}
                  </p>
                  <p className="text-xs text-gray-500">{entry.body_preview}</p>
                  {entry.error && <p className="text-xs text-[#A4161A]">Error: {entry.error}</p>}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
