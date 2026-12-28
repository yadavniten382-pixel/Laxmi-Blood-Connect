import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Download, Edit2, Eye, EyeOff, FileText, Globe, Mail, Plus, RefreshCw, RotateCcw, Save, Search, Trash2, Upload } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { toast } from 'sonner';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/src/components/ui/card';
import { Input, SelectField, Textarea } from '@/src/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/src/components/ui/dialog';
import { StatusTag } from '@/src/components/common/StatusTag';
import { ConfirmDialog } from '@/src/components/common/ConfirmDialog';
import { DEFAULT_TRANSLATIONS, useLanguage, type TextOverridesMap } from '@/src/context/LanguageContext';
import { useLocations } from '@/src/hooks/useLocations';
import { lbcApi, uploadFileToStorage, uploadImageWithFallback } from '@/src/services/api';
import { formatCurrencyNPR, formatDate, isSafeImageUrl, PRIMARY_PHONE, SECONDARY_PHONE } from '@/src/lib/utils';
import type {
  AdminActivityLog,
  AdminOverviewStats,
  EmailNotificationLog,
  ExploreCardConfig,
  FeedbackItem,
  OrganizationPaymentSettings,
  OrganizationQrItem,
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
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<PartnerOrganization | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [uploadingEditLogo, setUploadingEditLogo] = useState(false);
  const [editForm, setEditForm] = useState({
    name: '',
    partnership_category: 'Medical & Diagnostic',
    description: '',
    website: '',
    logo_url: '',
    is_published: true,
  });

  const filteredPartners = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return partners;
    return partners.filter((p) =>
      [p.name, p.partnership_category, p.description, p.website]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q)),
    );
  }, [partners, search]);

  const openEditPartner = (p: PartnerOrganization) => {
    setEditing(p);
    setEditForm({
      name: p.name || '',
      partnership_category: p.partnership_category || 'Partner Organization',
      description: p.description || '',
      website: p.website || '',
      logo_url: p.logo_url || '',
      is_published: p.is_published !== false,
    });
  };

  const handleSaveEditPartner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (!editForm.name.trim()) {
      toast.error('Please enter the organization name');
      return;
    }
    setSavingEdit(true);
    try {
      await lbcApi.updateAdminPartner(editing.id, {
        name: editForm.name.trim(),
        partnership_category: editForm.partnership_category.trim() || 'Partner Organization',
        description: editForm.description.trim(),
        website: editForm.website.trim() || undefined,
        logo_url: editForm.logo_url.trim() || undefined,
        is_published: editForm.is_published,
      });
      toast.success('Supporting organization updated');
      setEditing(null);
      await load();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update organization');
    } finally {
      setSavingEdit(false);
    }
  };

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
              placeholder="Organization Website URL (opens when logo is clicked)"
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
              placeholder="Logo URL (optional — PNG, JPG, WebP, SVG, PDF, or upload below)"
              value={form.logo_url}
              onChange={(e) => setForm((f) => ({ ...f, logo_url: e.target.value }))}
            />

            <div className="sm:col-span-2 flex flex-wrap items-center gap-4 pt-1">
              <div className="h-14 w-14 rounded-full border-2 border-[#D62828]/25 bg-white p-1.5 overflow-hidden flex items-center justify-center shrink-0">
                {form.logo_url && /\.pdf(\?|$)/i.test(form.logo_url) ? (
                  <FileText className="h-6 w-6 text-[#A4161A]" />
                ) : form.logo_url ? (
                  <img
                    src={form.logo_url}
                    alt="Partner logo preview"
                    referrerPolicy="no-referrer"
                    className="max-h-full max-w-full h-auto w-auto object-contain"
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
                      : 'Upload Logo (PNG, JPG, WebP, SVG, PDF — auto-fits circle)'}
                </span>
                <input
                  type="file"
                  accept="image/*,.svg,.pdf,application/pdf"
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
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <CardTitle className="text-base">All Supporting Organizations ({filteredPartners.length})</CardTitle>
          <div className="relative w-full sm:w-72">
            <Search className="h-4 w-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              className="pl-9 h-9 text-xs"
              placeholder="Search organizations..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {loading ? (
            <div className="h-24 bg-gray-100 rounded-lg animate-pulse" />
          ) : filteredPartners.length === 0 ? (
            <p className="text-sm text-gray-500">
              {search.trim() ? 'No organizations match your search.' : 'No supporting organizations added yet.'}
            </p>
          ) : (
            filteredPartners.map((p) => (
              <div key={p.id} className="rounded-lg border border-gray-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="h-12 w-12 rounded-full border border-gray-200 bg-white p-1.5 overflow-hidden flex items-center justify-center shrink-0">
                    {p.logo_url && /\.pdf(\?|$)/i.test(p.logo_url) ? (
                      <FileText className="h-5 w-5 text-[#A4161A]" />
                    ) : p.logo_url ? (
                      <img
                        src={p.logo_url}
                        alt={p.name}
                        referrerPolicy="no-referrer"
                        className="max-h-full max-w-full h-auto w-auto object-contain"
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
                    {p.website && (
                      <p className="text-[11px] text-[#026AA7] flex items-center gap-1 mt-0.5 truncate">
                        <Globe className="h-3 w-3 shrink-0" />
                        <span className="truncate">{p.website}</span>
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    variant="outline"
                    type="button"
                    onClick={() => openEditPartner(p)}
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                    Edit
                  </Button>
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
                      accept="image/*,.svg,.pdf,application/pdf"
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

      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Edit Supporting Organization</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveEditPartner} className="space-y-3 pt-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600">Organization Name *</label>
                <Input
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600">Category *</label>
                <Input
                  required
                  value={editForm.partnership_category}
                  onChange={(e) => setEditForm((f) => ({ ...f, partnership_category: e.target.value }))}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-gray-600">Website URL</label>
                <Input
                  value={editForm.website}
                  onChange={(e) => setEditForm((f) => ({ ...f, website: e.target.value }))}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-gray-600">Short Description</label>
                <Textarea
                  rows={2}
                  value={editForm.description}
                  onChange={(e) => setEditForm((f) => ({ ...f, description: e.target.value }))}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-gray-600">Logo Image URL</label>
                <Input
                  value={editForm.logo_url}
                  onChange={(e) => setEditForm((f) => ({ ...f, logo_url: e.target.value }))}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <div className="h-12 w-12 rounded-full border-2 border-[#D62828]/25 bg-white p-1.5 overflow-hidden flex items-center justify-center shrink-0">
                {editForm.logo_url && /\.pdf(\?|$)/i.test(editForm.logo_url) ? (
                  <FileText className="h-5 w-5 text-[#A4161A]" />
                ) : editForm.logo_url ? (
                  <img
                    src={editForm.logo_url}
                    alt="Partner logo preview"
                    referrerPolicy="no-referrer"
                    className="max-h-full max-w-full h-auto w-auto object-contain"
                  />
                ) : (
                  <span className="text-[10px] font-semibold text-gray-400">LOGO</span>
                )}
              </div>
              <label className="flex h-9 flex-1 min-w-[180px] cursor-pointer items-center gap-2 rounded-lg border border-dashed border-gray-300 px-3 text-xs text-gray-700 hover:bg-gray-50">
                <Upload className="h-4 w-4 text-[#D62828] shrink-0" />
                <span>{uploadingEditLogo ? 'Uploading Logo...' : 'Upload New Logo (Image / SVG / PDF)'}</span>
                <input
                  type="file"
                  accept="image/*,.svg,.pdf,application/pdf"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    setUploadingEditLogo(true);
                    try {
                      const url = await uploadFileToStorage('organization-logos', file);
                      setEditForm((f) => ({ ...f, logo_url: url }));
                      toast.success('Partner logo uploaded');
                    } catch (err: any) {
                      toast.error(err?.message || 'Logo upload failed');
                    } finally {
                      setUploadingEditLogo(false);
                    }
                  }}
                />
              </label>
            </div>

            <label className="flex items-center gap-2 text-xs font-medium text-gray-700 cursor-pointer pt-1">
              <input
                type="checkbox"
                className="accent-[#D62828]"
                checked={editForm.is_published}
                onChange={(e) => setEditForm((f) => ({ ...f, is_published: e.target.checked }))}
              />
              Published on public homepage
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingEdit || uploadingEditLogo}>
                <Save className="h-4 w-4" />
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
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
  const [reordering, setReordering] = useState(false);
  const [form, setForm] = useState({
    full_name: '',
    designation: '',
    team_category: 'core',
    description: '',
    profile_image: '',
    linkedin: '',
    email: '',
    position: '',
  });
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<TeamMember | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [uploadingEditPhoto, setUploadingEditPhoto] = useState(false);
  const [editForm, setEditForm] = useState({
    full_name: '',
    designation: '',
    team_category: 'core',
    description: '',
    profile_image: '',
    linkedin: '',
    email: '',
    position: 1,
    is_active: true,
  });

  const sortTeam = (list: TeamMember[]) =>
    [...list].sort((a, b) => {
      const ao = Number.isFinite(Number(a.display_order)) ? Number(a.display_order) : 9999;
      const bo = Number.isFinite(Number(b.display_order)) ? Number(b.display_order) : 9999;
      if (ao !== bo) return ao - bo;
      const aDate = String((a as TeamMember & { created_at?: string }).created_at || '');
      const bDate = String((b as TeamMember & { created_at?: string }).created_at || '');
      return aDate.localeCompare(bDate);
    });

  const persistTeamOrder = async (ordered: TeamMember[]) => {
    const normalized = ordered.map((item, idx) => ({ ...item, display_order: idx + 1 }));
    const updates = normalized.filter((item) => {
      const prev = team.find((t) => t.id === item.id);
      return !prev || Number(prev.display_order) !== item.display_order;
    });
    setTeam(normalized);
    if (updates.length === 0) return;
    await Promise.all(
      updates.map((item) =>
        lbcApi.updateAdminTeamMember(item.id, { display_order: item.display_order })
      )
    );
  };

  const reorderTeamMember = async (memberId: string, targetPosition1Based: number) => {
    if (reordering || team.length <= 1) return;
    const fromIdx = team.findIndex((m) => m.id === memberId);
    if (fromIdx < 0) return;
    const clampedPos = Math.max(1, Math.min(team.length, Math.round(targetPosition1Based)));
    const toIdx = clampedPos - 1;
    if (fromIdx === toIdx) return;

    const nextList = [...team];
    const [moved] = nextList.splice(fromIdx, 1);
    nextList.splice(toIdx, 0, moved);

    setReordering(true);
    try {
      await persistTeamOrder(nextList);
      toast.success(`Moved ${moved.full_name} to position #${clampedPos}`);
      await load();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update team member position');
      await load();
    } finally {
      setReordering(false);
    }
  };

  const filteredTeam = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return team;
    return team.filter((m) =>
      [m.full_name, m.designation, m.team_category, m.description, m.social_links?.linkedin, m.social_links?.email]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q)),
    );
  }, [team, search]);

  const openEditMember = (m: TeamMember) => {
    const currentPos = team.findIndex((t) => t.id === m.id);
    setEditing(m);
    setEditForm({
      full_name: m.full_name || '',
      designation: m.designation || '',
      team_category: m.team_category || 'core',
      description: m.description || '',
      profile_image: m.profile_image || '',
      linkedin:
        m.social_links?.profile_url ||
        m.social_links?.linkedin ||
        m.social_links?.facebook ||
        m.social_links?.instagram ||
        '',
      email: m.social_links?.email || '',
      position: currentPos >= 0 ? currentPos + 1 : Math.max(1, Number(m.display_order) || 1),
      is_active: m.is_active !== false,
    });
  };

  const handleSaveEditMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (!editForm.full_name.trim() || !editForm.designation.trim()) {
      toast.error('Please enter both full name and designation');
      return;
    }
    const rawSocial = editForm.linkedin.trim();
    const normalizedSocial = rawSocial
      ? /^https?:\/\//i.test(rawSocial)
        ? rawSocial
        : `https://${rawSocial}`
      : undefined;
    setSavingEdit(true);
    try {
      await lbcApi.updateAdminTeamMember(editing.id, {
        full_name: editForm.full_name.trim(),
        designation: editForm.designation.trim(),
        team_category: editForm.team_category as TeamMember['team_category'],
        description: editForm.description.trim() || undefined,
        profile_image: editForm.profile_image.trim() || undefined,
        social_links: {
          ...(editing.social_links || {}),
          profile_url: normalizedSocial,
          linkedin: normalizedSocial && /linkedin\.com/i.test(normalizedSocial) ? normalizedSocial : undefined,
          facebook: normalizedSocial && /facebook\.com|fb\.com/i.test(normalizedSocial) ? normalizedSocial : undefined,
          instagram: normalizedSocial && /instagram\.com/i.test(normalizedSocial) ? normalizedSocial : undefined,
          email: editForm.email.trim() || undefined,
        },
        is_active: editForm.is_active,
      });

      const fromIdx = team.findIndex((t) => t.id === editing.id);
      const desiredPos = Math.max(1, Math.min(team.length || 1, Math.round(Number(editForm.position) || 1)));
      if (fromIdx >= 0 && fromIdx !== desiredPos - 1 && team.length > 1) {
        const nextList = [...team];
        const [moved] = nextList.splice(fromIdx, 1);
        nextList.splice(desiredPos - 1, 0, moved);
        await persistTeamOrder(nextList);
      }

      toast.success('Team member updated');
      setEditing(null);
      await load();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update team member');
    } finally {
      setSavingEdit(false);
    }
  };

  const load = async () => {
    setLoading(true);
    try {
      const res = await lbcApi.getAdminTeam();
      setTeam(sortTeam(res.team || []));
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
    const rawSocial = form.linkedin.trim();
    const normalizedSocial = rawSocial
      ? /^https?:\/\//i.test(rawSocial)
        ? rawSocial
        : `https://${rawSocial}`
      : undefined;
    setSubmitting(true);
    try {
      const requestedPos = form.position.trim() ? Number(form.position) : team.length + 1;
      const clampedPos = Math.max(1, Math.min(team.length + 1, Math.round(Number.isFinite(requestedPos) ? requestedPos : team.length + 1)));
      const created = (await lbcApi.createAdminTeamMember({
        full_name: form.full_name.trim(),
        designation: form.designation.trim(),
        team_category: form.team_category as TeamMember['team_category'],
        description: form.description.trim() || undefined,
        profile_image: form.profile_image.trim() || undefined,
        social_links: {
          ...(normalizedSocial ? { profile_url: normalizedSocial } : {}),
          ...(normalizedSocial && /linkedin\.com/i.test(normalizedSocial) ? { linkedin: normalizedSocial } : {}),
          ...(normalizedSocial && /facebook\.com|fb\.com/i.test(normalizedSocial) ? { facebook: normalizedSocial } : {}),
          ...(normalizedSocial && /instagram\.com/i.test(normalizedSocial) ? { instagram: normalizedSocial } : {}),
          ...(form.email.trim() ? { email: form.email.trim() } : {}),
        },
        display_order: team.length + 1,
        is_active: true,
      })) as { member?: TeamMember } | undefined;

      if (created?.member && clampedPos <= team.length) {
        const nextList = [...team];
        nextList.splice(clampedPos - 1, 0, created.member);
        await persistTeamOrder(nextList);
      }

      toast.success('Team member added');
      setForm({
        full_name: '',
        designation: '',
        team_category: 'core',
        description: '',
        profile_image: '',
        linkedin: '',
        email: '',
        position: '',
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
            <Input
              placeholder="Social Media Profile URL (Facebook, LinkedIn, Instagram...)"
              value={form.linkedin}
              onChange={(e) => setForm((f) => ({ ...f, linkedin: e.target.value }))}
            />
            <Input
              type="email"
              placeholder="Email Address (optional)"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            />
            <Input
              type="number"
              min={1}
              max={team.length + 1}
              placeholder={`Position # (1–${team.length + 1}, optional)`}
              value={form.position}
              onChange={(e) => setForm((f) => ({ ...f, position: e.target.value }))}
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
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <CardTitle className="text-base">All Team Members ({filteredTeam.length})</CardTitle>
          <div className="relative w-full sm:w-72">
            <Search className="h-4 w-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              className="pl-9 h-9 text-xs"
              placeholder="Search team members..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {loading ? (
            <div className="h-24 bg-gray-100 rounded-lg animate-pulse" />
          ) : filteredTeam.length === 0 ? (
            <p className="text-sm text-gray-500">
              {search.trim() ? 'No team members match your search.' : 'No team members added yet.'}
            </p>
          ) : (
            filteredTeam.map((m) => {
              const realIdx = team.findIndex((t) => t.id === m.id);
              const positionNum = realIdx >= 0 ? realIdx + 1 : Number(m.display_order) || 1;
              return (
              <div key={m.id} className="rounded-lg border border-gray-200 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex flex-col items-center justify-center shrink-0 gap-1">
                    <span
                      title={`Display position #${positionNum}`}
                      className="inline-flex h-6 min-w-[26px] items-center justify-center rounded-md bg-[#FDF2F2] border border-[#FECACA] px-1.5 text-[11px] font-bold font-mono-num text-[#B91C1C]"
                    >
                      #{positionNum}
                    </span>
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        disabled={reordering || realIdx <= 0}
                        aria-label={`Move ${m.full_name} up`}
                        title="Move up"
                        onClick={() => void reorderTeamMember(m.id, positionNum - 1)}
                        className="inline-flex h-6 w-6 items-center justify-center rounded border border-gray-200 bg-white text-gray-600 hover:border-[#D62828] hover:text-[#D62828] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={reordering || realIdx < 0 || realIdx >= team.length - 1}
                        aria-label={`Move ${m.full_name} down`}
                        title="Move down"
                        onClick={() => void reorderTeamMember(m.id, positionNum + 1)}
                        className="inline-flex h-6 w-6 items-center justify-center rounded border border-gray-200 bg-white text-gray-600 hover:border-[#D62828] hover:text-[#D62828] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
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
                    <p className="font-semibold text-sm flex flex-wrap items-center gap-x-2 gap-y-0.5">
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
                  <label className="inline-flex h-8 items-center gap-1.5 rounded-md border border-gray-200 bg-gray-50 px-2 text-[11px] font-semibold text-gray-700">
                    <span>Pos</span>
                    <select
                      aria-label={`Change position of ${m.full_name}`}
                      value={positionNum}
                      disabled={reordering || team.length <= 1}
                      onChange={(e) => void reorderTeamMember(m.id, Number(e.target.value))}
                      className="bg-transparent font-mono-num text-xs font-bold text-[#B91C1C] focus:outline-none cursor-pointer disabled:cursor-not-allowed"
                    >
                      {team.map((_, idx) => (
                        <option key={idx + 1} value={idx + 1}>
                          #{idx + 1}
                        </option>
                      ))}
                    </select>
                  </label>
                  <Button
                    size="sm"
                    variant="outline"
                    type="button"
                    onClick={() => openEditMember(m)}
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                    Edit
                  </Button>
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
              );
            })
          )}
        </CardContent>
      </Card>

      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Edit Team Member</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveEditMember} className="space-y-3 pt-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600">Full Name *</label>
                <Input
                  required
                  value={editForm.full_name}
                  onChange={(e) => setEditForm((f) => ({ ...f, full_name: e.target.value }))}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600">Designation *</label>
                <Input
                  required
                  value={editForm.designation}
                  onChange={(e) => setEditForm((f) => ({ ...f, designation: e.target.value }))}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600">Category</label>
                <SelectField
                  value={editForm.team_category}
                  onChange={(e) => setEditForm((f) => ({ ...f, team_category: e.target.value }))}
                >
                  <option value="core">Core Team</option>
                  <option value="executive">Executive Member</option>
                  <option value="general">General Team</option>
                  <option value="volunteer">Volunteer</option>
                </SelectField>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600">Photo URL</label>
                <Input
                  value={editForm.profile_image}
                  onChange={(e) => setEditForm((f) => ({ ...f, profile_image: e.target.value }))}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600">Social Media Profile URL</label>
                <Input
                  placeholder="https://facebook.com/... or https://linkedin.com/in/..."
                  value={editForm.linkedin}
                  onChange={(e) => setEditForm((f) => ({ ...f, linkedin: e.target.value }))}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600">Email Address</label>
                <Input
                  type="email"
                  placeholder="member@example.com"
                  value={editForm.email}
                  onChange={(e) => setEditForm((f) => ({ ...f, email: e.target.value }))}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600">
                  Display Position (1–{Math.max(1, team.length)})
                </label>
                <Input
                  type="number"
                  min={1}
                  max={Math.max(1, team.length)}
                  value={editForm.position}
                  onChange={(e) => setEditForm((f) => ({ ...f, position: Number(e.target.value || 1) }))}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-gray-600">Role Description</label>
                <Textarea
                  rows={2}
                  value={editForm.description}
                  onChange={(e) => setEditForm((f) => ({ ...f, description: e.target.value }))}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <div className="h-12 w-12 rounded-full border border-gray-200 bg-[#F8F9FA] overflow-hidden flex items-center justify-center shrink-0">
                {editForm.profile_image ? (
                  <img
                    src={editForm.profile_image}
                    alt="Member preview"
                    referrerPolicy="no-referrer"
                    className="h-full w-full rounded-full object-cover object-top"
                  />
                ) : (
                  <span className="text-[10px] font-semibold text-gray-400">PHOTO</span>
                )}
              </div>
              <label className="flex h-9 flex-1 min-w-[180px] cursor-pointer items-center gap-2 rounded-lg border border-dashed border-gray-300 px-3 text-xs text-gray-700 hover:bg-gray-50">
                <Upload className="h-4 w-4 text-[#D62828] shrink-0" />
                <span>{uploadingEditPhoto ? 'Uploading Photo...' : 'Upload New Photo'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    setUploadingEditPhoto(true);
                    try {
                      const url = await uploadFileToStorage('team-images', file);
                      setEditForm((f) => ({ ...f, profile_image: url }));
                      toast.success('Photo uploaded');
                    } catch (err: any) {
                      toast.error(err?.message || 'Photo upload failed');
                    } finally {
                      setUploadingEditPhoto(false);
                    }
                  }}
                />
              </label>
            </div>

            <label className="flex items-center gap-2 text-xs font-medium text-gray-700 cursor-pointer pt-1">
              <input
                type="checkbox"
                className="accent-[#D62828]"
                checked={editForm.is_active}
                onChange={(e) => setEditForm((f) => ({ ...f, is_active: e.target.checked }))}
              />
              Visible on public homepage
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingEdit || uploadingEditPhoto}>
                <Save className="h-4 w-4" />
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ============================================================================
// 14. FEEDBACK MANAGEMENT
// ============================================================================
export function AdminFeedbackPage() {
  const [items, setItems] = useState<FeedbackItem[]>([]);
  const [search, setSearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<FeedbackItem | null>(null);

  const load = async () => {
    try {
      const res = await lbcApi.getAdminFeedback();
      setItems(res.feedback);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load feedback');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter((f) =>
      [f.name, f.email, f.category, f.message, f.status]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q)),
    );
  }, [items, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#252525]">Feedback Management</h1>
          <p className="text-xs text-gray-500 mt-1">
            Private to administrators only (never displayed on the public portal). Deleting permanently removes the record from Supabase.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="h-4 w-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            className="pl-9 h-9 text-xs"
            placeholder="Search feedback..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>
      <Card>
        <CardContent className="pt-6 space-y-3">
          {filteredItems.length === 0 ? (
            <p className="text-sm text-gray-500">
              {search.trim() ? 'No feedback matches your search.' : 'No feedback submissions yet.'}
            </p>
          ) : (
            filteredItems.map((f) => (
              <div key={f.id} className="rounded-lg border border-gray-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="font-semibold text-sm">{f.name} · <span className="text-xs text-gray-500">{f.category} · Rating {f.rating}/5</span></p>
                  {f.email && <p className="text-xs text-gray-500">{f.email}</p>}
                  <p className="text-sm text-gray-700">{f.message}</p>
                  <p className="text-xs text-gray-400">{formatDate(f.created_at)}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <SelectField
                    className="h-8 text-xs w-28"
                    value={f.status}
                    onChange={async (e) => {
                      try {
                        await lbcApi.updateAdminFeedback(f.id, { status: e.target.value as any });
                        toast.success('Feedback status updated');
                        await load();
                      } catch (err: any) {
                        toast.error(err?.message || 'Failed to update feedback');
                      }
                    }}
                  >
                    <option value="new">New</option>
                    <option value="reviewed">Reviewed</option>
                    <option value="archived">Archived</option>
                  </SelectField>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Delete feedback from ${f.name}`}
                    onClick={() => setDeleteTarget(f)}
                  >
                    <Trash2 className="h-4 w-4 text-[#A4161A]" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete Feedback Permanently?"
        description={`This will permanently delete the feedback from ${deleteTarget?.name || 'this user'} from the database so it cannot be recovered.`}
        confirmLabel="Delete Permanently"
        onConfirm={async () => {
          if (!deleteTarget) return;
          try {
            await lbcApi.deleteAdminFeedback(deleteTarget.id);
            toast.success('Feedback permanently deleted from database');
            setDeleteTarget(null);
            await load();
          } catch (err: any) {
            toast.error(err?.message || 'Failed to delete feedback');
          }
        }}
      />
    </div>
  );
}

const EXPLORE_CUSTOMIZER_DEFS: Array<{
  route: string;
  label: string;
  titleKey: string;
  descKey: string;
}> = [
  { route: '/donors', label: 'Find Blood Donors', titleKey: 'hub.donors.title', descKey: 'hub.donors.desc' },
  { route: '/donor-register', label: 'Become a Donor', titleKey: 'hub.register.title', descKey: 'hub.register.desc' },
  { route: '/hospitals', label: 'Hospitals & Blood Banks', titleKey: 'hub.hospitals.title', descKey: 'hub.hospitals.desc' },
  { route: '/ambulances', label: 'Emergency Ambulances', titleKey: 'hub.ambulances.title', descKey: 'hub.ambulances.desc' },
  { route: '/campaigns', label: 'Blood Campaigns', titleKey: 'hub.campaigns.title', descKey: 'hub.campaigns.desc' },
  { route: '/gallery', label: 'Photo Gallery', titleKey: 'hub.gallery.title', descKey: 'hub.gallery.desc' },
  { route: '/fundraising', label: 'Fundraising & Relief', titleKey: 'hub.fundraising.title', descKey: 'hub.fundraising.desc' },
  { route: '/blogs', label: 'Health Blog & Guides', titleKey: 'hub.blogs.title', descKey: 'hub.blogs.desc' },
];

const TEXT_GROUP_LABELS: Record<string, string> = {
  brand: 'Brand Name',
  common: 'Common Buttons & Labels',
  nav: 'Header Navigation',
  hero: 'Hero Section & CTAs',
  status: 'Live Blood Request Counters',
  hub: 'Explore Portal Headings & Topics',
  about: 'About, Mission & Vision',
  team: 'Team Members Section',
  partners: 'Supporting Organizations',
  contact: 'Contact Desk',
  footer: 'Footer & Links',
  feedback: 'Feedback Page',
  terms: 'Terms & Conditions Page',
  gallery: 'Photo Gallery Page',
};

export function AdminContentSettingsPage() {
  const { applyTextOverrides } = useLanguage();
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [exploreCards, setExploreCards] = useState<Record<string, ExploreCardConfig>>({});
  const [textOverrides, setTextOverrides] = useState<TextOverridesMap>({});
  const [activeTab, setActiveTab] = useState<'general' | 'explore' | 'all-text'>('general');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGroup, setSelectedGroup] = useState('all');
  const [saving, setSaving] = useState(false);
  const [uploadingRoute, setUploadingRoute] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [liveCounts, setLiveCounts] = useState({ rawCampaigns: 0, rawFulfilled: 0 });
  const [totalMobilizedInput, setTotalMobilizedInput] = useState<string>('0');

  useEffect(() => {
    lbcApi
      .getHomepageData()
      .then((res) => {
        const s = res.site_settings || ({} as SiteSettings);
        const normalized: SiteSettings = {
          emergency_banner: s.emergency_banner || { enabled: false, message: '', cta_text: 'Learn More', cta_link: '/donors' },
          hero: s.hero || { headline: '', subheadline: '', primary_cta: 'Find Blood Now', secondary_cta: 'Become a Donor' },
          about: s.about || { title: '', summary: '', mission: '', vision: '' },
          contact: {
            email: s.contact?.email || 'laxmibloodconnects@gmail.com',
            phone: s.contact?.phone || PRIMARY_PHONE,
            secondary_phone: s.contact?.secondary_phone || SECONDARY_PHONE,
            emergency_hotline: s.contact?.emergency_hotline || PRIMARY_PHONE,
            address: s.contact?.address || 'Malangwa, Sarlahi, Nepal, 45800',
            hours: s.contact?.hours || '24/7 Emergency Coordination',
          },
          portal_card_images: s.portal_card_images || {},
          explore_cards: s.explore_cards || {},
          text_overrides: s.text_overrides || {},
          impact_counters: {
            base_campaigns: Math.max(0, Number(s.impact_counters?.base_campaigns || 0) || 0),
            base_cases_solved: Math.max(0, Number(s.impact_counters?.base_cases_solved || 0) || 0),
          },
        };
        setSettings(normalized);
        setExploreCards(normalized.explore_cards || {});
        setTextOverrides(normalized.text_overrides || {});
        setLiveCounts({
          rawCampaigns: Number(res.stats?.raw_campaigns ?? (res.campaigns || []).length),
          rawFulfilled: Number(res.blood_request_summary?.raw_fulfilled ?? 0),
        });
        const rawMob = s.total_mobilized;
        const mobVal = (() => {
          const candidate =
            typeof rawMob === 'object' && rawMob !== null
              ? (rawMob as any).value ?? (rawMob as any).count
              : rawMob ?? res.blood_request_summary?.total_mobilized;
          return String(candidate ?? '0').trim() || '0';
        })();
        setTotalMobilizedInput(mobVal);
      })
      .catch((err: any) => {
        setLoadError(err?.message || 'Failed to load website settings');
        toast.error(err?.message || 'Failed to load website settings');
      });
  }, []);

  const translationGroups = useMemo(() => {
    const keys = Object.keys(DEFAULT_TRANSLATIONS);
    const groupSet = Array.from(new Set(keys.map((k) => k.split('.')[0])));
    return groupSet;
  }, []);

  const filteredTranslationKeys = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return Object.keys(DEFAULT_TRANSLATIONS).filter((key) => {
      const group = key.split('.')[0];
      if (selectedGroup !== 'all' && group !== selectedGroup) return false;
      if (!q) return true;
      const def = DEFAULT_TRANSLATIONS[key];
      const ov = textOverrides[key];
      return (
        key.toLowerCase().includes(q) ||
        def.en.toLowerCase().includes(q) ||
        def.ne.toLowerCase().includes(q) ||
        String(ov?.en || '').toLowerCase().includes(q) ||
        String(ov?.ne || '').toLowerCase().includes(q)
      );
    });
  }, [searchQuery, selectedGroup, textOverrides]);

  const modifiedTextCount = useMemo(() => {
    return Object.values(textOverrides).filter((v) => Boolean(v?.en?.trim() || v?.ne?.trim())).length;
  }, [textOverrides]);

  const handleSaveAll = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!settings) return;
    setSaving(true);
    try {
      // Clean empty overrides so defaults apply automatically when blank
      const cleanedOverrides: TextOverridesMap = {};
      for (const [k, val] of Object.entries(textOverrides)) {
        const en = val?.en?.trim();
        const ne = val?.ne?.trim();
        if (en || ne) {
          cleanedOverrides[k] = {
            ...(en ? { en } : {}),
            ...(ne ? { ne } : {}),
          };
        }
      }

      // Sync explore_cards image URLs with portal_card_images for full compatibility
      const syncedPortalImages: Record<string, string> = { ...(settings.portal_card_images || {}) };
      const cleanedExplore: Record<string, ExploreCardConfig> = {};
      for (const def of EXPLORE_CUSTOMIZER_DEFS) {
        const card = exploreCards[def.route];
        if (!card) continue;
        const img = String(card.image_url || '').trim();
        if (img && !isSafeImageUrl(img)) {
          toast.error(`Invalid image URL for "${def.label}". Use https://, http://, or a /path.`);
          setSaving(false);
          return;
        }
        cleanedExplore[def.route] = {
          ...(card.title?.trim() ? { title: card.title.trim() } : {}),
          ...(card.description?.trim() ? { description: card.description.trim() } : {}),
          ...(card.button_label?.trim() ? { button_label: card.button_label.trim() } : {}),
          ...(img ? { image_url: img } : {}),
          visible: card.visible !== false,
        };
        if (img) syncedPortalImages[def.route] = img;
      }

      const payload: Partial<SiteSettings> = {
        ...settings,
        portal_card_images: syncedPortalImages,
        explore_cards: cleanedExplore,
        text_overrides: cleanedOverrides,
        impact_counters: {
          base_campaigns: Math.max(0, Math.floor(Number(settings.impact_counters?.base_campaigns || 0) || 0)),
          base_cases_solved: Math.max(0, Math.floor(Number(settings.impact_counters?.base_cases_solved || 0) || 0)),
        },
      };
      await lbcApi.updateSiteSettings(payload);
      await lbcApi.updateTotalMobilized(String(totalMobilizedInput || '').trim() || '0');
      setTextOverrides(cleanedOverrides);
      setExploreCards(cleanedExplore);
      applyTextOverrides(cleanedOverrides);
      toast.success('All website content saved and published live!');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save website content');
    } finally {
      setSaving(false);
    }
  };

  if (loadError) {
    return (
      <Card>
        <CardContent className="p-6 text-sm text-[#A4161A]">
          Could not load website content settings: {loadError}
        </CardContent>
      </Card>
    );
  }

  if (!settings) return <div className="h-48 bg-gray-200 rounded-xl animate-pulse" />;

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#252525]">Full Website Content Customizer</h1>
          <p className="text-sm text-gray-600 mt-1">
            Edit every section, every Explore Portal topic, and every single word on the public website live.
          </p>
        </div>
        <Button onClick={() => handleSaveAll()} disabled={saving}>
          <Save className="h-4 w-4" />
          {saving ? 'Publishing...' : 'Save & Publish Live'}
        </Button>
      </div>

      {/* Mode Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-3">
        {[
          { id: 'general' as const, label: 'Hero, About & Contact' },
          { id: 'explore' as const, label: 'Explore Portal Topics (8)' },
          { id: 'all-text' as const, label: `Every Website Word (${modifiedTextCount} custom)` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === tab.id
                ? 'bg-[#D62828] text-white shadow-xs'
                : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'general' && (
        <form onSubmit={handleSaveAll} className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Initial / Baseline Counters (Historical Totals)</CardTitle>
              <p className="text-xs text-gray-500">
                Set the starting numbers for campaigns completed and blood donations / cases solved before launching this portal. New campaigns and fulfilled requests added here will count upward automatically from these totals.
              </p>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-gray-700">
                  Initial Campaigns Done Before Portal
                </label>
                <Input
                  type="number"
                  min={0}
                  step={1}
                  value={settings.impact_counters?.base_campaigns ?? 0}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      impact_counters: {
                        base_campaigns: Math.max(0, Number(e.target.value || 0) || 0),
                        base_cases_solved: settings.impact_counters?.base_cases_solved ?? 0,
                      },
                    })
                  }
                />
                <p className="text-[11px] text-gray-500">
                  Preview: <strong>{settings.impact_counters?.base_campaigns ?? 0}</strong> base +{' '}
                  <strong>{liveCounts.rawCampaigns}</strong> published ={' '}
                  <strong className="text-[#B91C1C]">
                    {(settings.impact_counters?.base_campaigns ?? 0) + liveCounts.rawCampaigns} total campaigns
                  </strong>{' '}
                  shown on Home, About &amp; Campaigns pages.
                </p>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-gray-700">
                  Initial Blood Donations / Cases Solved Before Portal
                </label>
                <Input
                  type="number"
                  min={0}
                  step={1}
                  value={settings.impact_counters?.base_cases_solved ?? 0}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      impact_counters: {
                        base_campaigns: settings.impact_counters?.base_campaigns ?? 0,
                        base_cases_solved: Math.max(0, Number(e.target.value || 0) || 0),
                      },
                    })
                  }
                />
                <p className="text-[11px] text-gray-500">
                  Preview: <strong>{settings.impact_counters?.base_cases_solved ?? 0}</strong> base +{' '}
                  <strong>{liveCounts.rawFulfilled}</strong> fulfilled ={' '}
                  <strong className="text-emerald-700">
                    {(settings.impact_counters?.base_cases_solved ?? 0) + liveCounts.rawFulfilled} total cases solved
                  </strong>{' '}
                  shown in the Live Request Tracker.
                </p>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#78350F]">
                  Total Donors Mobilized (Text, Numbers &amp; Symbols)
                </label>
                <Input
                  type="text"
                  maxLength={60}
                  placeholder="e.g. 1,250+ or 500+ Donors"
                  className="border-[#D97706]/50 bg-[#FFFBEB] font-bold text-[#78350F]"
                  value={totalMobilizedInput}
                  onChange={(e) => setTotalMobilizedInput(e.target.value)}
                />
                <p className="text-[11px] text-[#92400E]">
                  Enter numbers, text, or symbols (e.g., 1,250+, ~2.5K, 500+ Donors). Shown on the Live Request Tracker (also editable from Blood Requests).
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Emergency Announcement Bar</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  className="accent-[#D62828]"
                  checked={settings.emergency_banner.enabled}
                  onChange={(e) => setSettings({ ...settings, emergency_banner: { ...settings.emergency_banner, enabled: e.target.checked } })}
                />
                Show Emergency Announcement Bar
              </label>
              <Input
                placeholder="Announcement message..."
                value={settings.emergency_banner.message}
                onChange={(e) => setSettings({ ...settings, emergency_banner: { ...settings.emergency_banner, message: e.target.value } })}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Hero Headline, Subheadline &amp; Buttons</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600">Main Headline</label>
                <Input
                  placeholder="Every Drop Connects a Life Across Nepal."
                  value={settings.hero.headline}
                  onChange={(e) => setSettings({ ...settings, hero: { ...settings.hero, headline: e.target.value } })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600">Subheadline</label>
                <Textarea
                  rows={2}
                  placeholder="Short description under the headline..."
                  value={settings.hero.subheadline}
                  onChange={(e) => setSettings({ ...settings, hero: { ...settings.hero, subheadline: e.target.value } })}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600">Primary Button Text</label>
                  <Input
                    placeholder="Find Blood Now"
                    value={settings.hero.primary_cta}
                    onChange={(e) => setSettings({ ...settings, hero: { ...settings.hero, primary_cta: e.target.value } })}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600">Secondary Button Text</label>
                  <Input
                    placeholder="Become a Donor"
                    value={settings.hero.secondary_cta}
                    onChange={(e) => setSettings({ ...settings, hero: { ...settings.hero, secondary_cta: e.target.value } })}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">About, Mission &amp; Vision</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600">About Section Title</label>
                <Input
                  placeholder="About Laxmi Blood Connects (LBC Nepal)"
                  value={settings.about.title}
                  onChange={(e) => setSettings({ ...settings, about: { ...settings.about, title: e.target.value } })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600">About Summary</label>
                <Textarea
                  rows={3}
                  value={settings.about.summary}
                  onChange={(e) => setSettings({ ...settings, about: { ...settings.about, summary: e.target.value } })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600">Our Mission</label>
                <Textarea
                  rows={2}
                  value={settings.about.mission}
                  onChange={(e) => setSettings({ ...settings, about: { ...settings.about, mission: e.target.value } })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600">Our Vision</label>
                <Textarea
                  rows={2}
                  value={settings.about.vision}
                  onChange={(e) => setSettings({ ...settings, about: { ...settings.about, vision: e.target.value } })}
                />
              </div>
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
                <label className="mb-1 block text-xs font-medium text-gray-600">Primary Phone (All Call Buttons)</label>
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
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600">Secondary Phone (Display Only)</label>
                <Input
                  value={settings.contact.secondary_phone || ''}
                  onChange={(e) => setSettings({ ...settings, contact: { ...settings.contact, secondary_phone: e.target.value } })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600">Office Hours</label>
                <Input
                  value={settings.contact.hours || ''}
                  onChange={(e) => setSettings({ ...settings, contact: { ...settings.contact, hours: e.target.value } })}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-gray-600">Office Address</label>
                <Input value={settings.contact.address} onChange={(e) => setSettings({ ...settings, contact: { ...settings.contact, address: e.target.value } })} />
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end">
            <Button type="submit" disabled={saving}>
              <Save className="h-4 w-4" />
              {saving ? 'Publishing...' : 'Save & Publish Live'}
            </Button>
          </div>
        </form>
      )}

      {activeTab === 'explore' && (
        <div className="space-y-4">
          <p className="text-xs text-gray-600">
            Customize the title, short description, button label, image, and visibility of every single card in the homepage Explore Portal. Click <strong>Save &amp; Publish Live</strong> to update immediately.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {EXPLORE_CUSTOMIZER_DEFS.map((def) => {
              const card = exploreCards[def.route] || {};
              const isVisible = card.visible !== false;
              const fallbackImg = settings.portal_card_images?.[def.route] || '';
              const previewUrl = card.image_url?.trim() && isSafeImageUrl(card.image_url) ? card.image_url.trim() : fallbackImg;
              const isUploading = uploadingRoute === def.route;

              return (
                <Card key={def.route} className={isVisible ? '' : 'opacity-65 border-dashed'}>
                  <CardHeader className="pb-3 flex flex-row items-center justify-between space-y-0">
                    <div>
                      <CardTitle className="text-sm font-bold">{def.label}</CardTitle>
                      <p className="text-[11px] font-mono text-gray-500">{def.route}</p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setExploreCards((prev) => ({
                          ...prev,
                          [def.route]: { ...prev[def.route], visible: !isVisible },
                        }))
                      }
                    >
                      {isVisible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                      {isVisible ? 'Visible' : 'Hidden'}
                    </Button>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="aspect-[16/9] w-full overflow-hidden rounded-lg border border-gray-200 bg-gray-50 flex items-center justify-center">
                      {previewUrl ? (
                        <img src={previewUrl} alt={def.label} loading="lazy" decoding="async" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                      ) : (
                        <span className="text-xs text-gray-400">No custom image uploaded yet</span>
                      )}
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-gray-700">Card Title</label>
                      <Input
                        placeholder={DEFAULT_TRANSLATIONS[def.titleKey]?.en || def.label}
                        value={card.title || ''}
                        onChange={(e) =>
                          setExploreCards((prev) => ({
                            ...prev,
                            [def.route]: { ...prev[def.route], title: e.target.value },
                          }))
                        }
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-gray-700">Short Description</label>
                      <Textarea
                        rows={2}
                        placeholder={DEFAULT_TRANSLATIONS[def.descKey]?.en || ''}
                        value={card.description || ''}
                        onChange={(e) =>
                          setExploreCards((prev) => ({
                            ...prev,
                            [def.route]: { ...prev[def.route], description: e.target.value },
                          }))
                        }
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-gray-700">Action Link Text</label>
                      <Input
                        placeholder="Open Section"
                        value={card.button_label || ''}
                        onChange={(e) =>
                          setExploreCards((prev) => ({
                            ...prev,
                            [def.route]: { ...prev[def.route], button_label: e.target.value },
                          }))
                        }
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-gray-700">Image URL (or upload below)</label>
                      <Input
                        placeholder="https://example.com/photo.jpg"
                        value={card.image_url || ''}
                        onChange={(e) =>
                          setExploreCards((prev) => ({
                            ...prev,
                            [def.route]: { ...prev[def.route], image_url: e.target.value },
                          }))
                        }
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 text-xs font-semibold text-gray-700 hover:bg-gray-50">
                        <Upload className="h-3.5 w-3.5 text-[#D62828]" />
                        <span>{isUploading ? 'Uploading...' : 'Upload Image'}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="sr-only"
                          disabled={isUploading}
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (!file) return;
                            setUploadingRoute(def.route);
                            try {
                              const url = await uploadImageWithFallback('public-media', file);
                              setExploreCards((prev) => ({
                                ...prev,
                                [def.route]: { ...prev[def.route], image_url: url },
                              }));
                              toast.success('Image uploaded — click Save & Publish Live.');
                            } catch (err: any) {
                              toast.error(err?.message || 'Image upload failed. You can paste a direct URL above.');
                            } finally {
                              setUploadingRoute(null);
                            }
                          }}
                        />
                      </label>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          setExploreCards((prev) => {
                            const next = { ...prev };
                            delete next[def.route];
                            return next;
                          })
                        }
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Reset Card
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
          <div className="flex justify-end">
            <Button onClick={() => handleSaveAll()} disabled={saving}>
              <Save className="h-4 w-4" />
              {saving ? 'Publishing...' : 'Save & Publish Live'}
            </Button>
          </div>
        </div>
      )}

      {activeTab === 'all-text' && (
        <div className="space-y-4">
          <Card>
            <CardContent className="pt-5 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
              <div className="relative flex-1">
                <Search className="h-4 w-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  className="pl-9"
                  placeholder="Search any word, label, or section..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <SelectField
                className="sm:w-64"
                value={selectedGroup}
                onChange={(e) => setSelectedGroup(e.target.value)}
              >
                <option value="all">All Sections ({Object.keys(DEFAULT_TRANSLATIONS).length} phrases)</option>
                {translationGroups.map((g) => (
                  <option key={g} value={g}>
                    {TEXT_GROUP_LABELS[g] || g}
                  </option>
                ))}
              </SelectField>
              {modifiedTextCount > 0 && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setTextOverrides({});
                    toast.info('Cleared custom text edits in form — click Save & Publish Live to restore all defaults.');
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset All
                </Button>
              )}
            </CardContent>
          </Card>

          <div className="space-y-3">
            {filteredTranslationKeys.map((key) => {
              const def = DEFAULT_TRANSLATIONS[key];
              const ov = textOverrides[key] || {};
              const isCustomized = Boolean(ov.en?.trim() || ov.ne?.trim());
              const group = key.split('.')[0];
              return (
                <Card key={key} className={isCustomized ? 'border-[#D62828]/40 bg-[#FFFBFB]' : ''}>
                  <CardContent className="pt-4 pb-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs">
                        <Globe className="h-3.5 w-3.5 text-[#D62828]" />
                        <span className="font-semibold text-[#1F242D]">{TEXT_GROUP_LABELS[group] || group}</span>
                        <code className="rounded bg-gray-100 px-1.5 py-0.5 text-[11px] text-gray-600">{key}</code>
                        {isCustomized && (
                          <span className="rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-[#B91C1C]">Custom</span>
                        )}
                      </div>
                      {isCustomized && (
                        <button
                          type="button"
                          className="text-xs font-medium text-gray-600 hover:text-[#B91C1C] cursor-pointer"
                          onClick={() =>
                            setTextOverrides((prev) => {
                              const next = { ...prev };
                              delete next[key];
                              return next;
                            })
                          }
                        >
                          Reset to default
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-gray-500">English</label>
                        <Input
                          placeholder={def.en}
                          value={ov.en || ''}
                          onChange={(e) =>
                            setTextOverrides((prev) => ({
                              ...prev,
                              [key]: { ...prev[key], en: e.target.value },
                            }))
                          }
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-gray-500">Nepali (नेपाली)</label>
                        <Input
                          placeholder={def.ne}
                          value={ov.ne || ''}
                          onChange={(e) =>
                            setTextOverrides((prev) => ({
                              ...prev,
                              [key]: { ...prev[key], ne: e.target.value },
                            }))
                          }
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
            {filteredTranslationKeys.length === 0 && (
              <p className="text-sm text-gray-500 text-center py-8">No matching text phrases found.</p>
            )}
          </div>

          <div className="flex justify-end sticky bottom-4">
            <Button onClick={() => handleSaveAll()} disabled={saving} className="shadow-lg">
              <Save className="h-4 w-4" />
              {saving ? 'Publishing...' : 'Save & Publish Live'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 16. ORGANIZATION QR MANAGEMENT
// ============================================================================
export function AdminQrSettingsPage() {
  const [settings, setSettings] = useState<OrganizationPaymentSettings | null>(null);
  const [qrItems, setQrItems] = useState<OrganizationQrItem[]>([]);
  const [uploadingIdx, setUploadingIdx] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = async () => {
    setLoadError(null);
    try {
      const res = await lbcApi.getAdminFundraising();
      const s = res.payment_settings;
      setSettings(s);
      if (Array.isArray(s.qr_items) && s.qr_items.length > 0) {
        setQrItems(s.qr_items);
      } else {
        setQrItems([
          {
            id: 'qr-1',
            label: s.bank_name || 'Official QR 1',
            qr_code_url: s.qr_code_url || '',
            bank_name: s.bank_name || '',
            account_name: s.account_name || '',
            account_number: s.account_number || '',
            payment_instructions: s.payment_instructions || '',
          },
        ]);
      }
    } catch (err: any) {
      setLoadError(err?.message || 'Failed to load payment settings');
      toast.error(err?.message || 'Failed to load payment settings');
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loadError) {
    return (
      <Card className="max-w-4xl">
        <CardContent className="p-6 space-y-3 text-sm text-[#A4161A]">
          <p>Could not load Organization QR settings: {loadError}</p>
          <Button size="sm" variant="outline" onClick={load}>Retry</Button>
        </CardContent>
      </Card>
    );
  }

  if (!settings) return <div className="h-48 bg-gray-200 rounded-xl animate-pulse" />;

  const updateItem = (idx: number, patch: Partial<OrganizationQrItem>) => {
    setQrItems((prev) => prev.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
  };

  const addQrItem = () => {
    setQrItems((prev) => [
      ...prev,
      {
        id: `qr-${Date.now()}-${prev.length + 1}`,
        label: `Official QR ${prev.length + 1}`,
        qr_code_url: '',
        bank_name: '',
        account_name: settings.account_name || 'Laxmi Blood Connects',
        account_number: '',
        payment_instructions: '',
      },
    ]);
  };

  const removeQrItem = (idx: number) => {
    if (qrItems.length <= 1) {
      toast.error('At least one QR entry is required.');
      return;
    }
    setQrItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const moveQrItem = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= qrItems.length) return;
    setQrItems((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, moved);
      return copy;
    });
  };

  const handleQrFile = async (idx: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast.error('Please upload a JPG, PNG, or WebP QR code image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('QR code image must be under 5 MB.');
      return;
    }
    setUploadingIdx(idx);
    try {
      const url = await uploadImageWithFallback('organization-qr', file, [
        'public-media',
        'campaign-images',
        'organization-logos',
      ]);
      updateItem(idx, { qr_code_url: url });
      toast.success('QR code uploaded! Click "Save All QRs & Settings" to publish live.');
    } catch (err: any) {
      toast.error(
        err?.message ||
          'QR upload failed. Run migration 023 in Supabase SQL Editor or paste a direct QR image URL below.'
      );
    } finally {
      setUploadingIdx(null);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    for (let i = 0; i < qrItems.length; i++) {
      const url = qrItems[i].qr_code_url?.trim();
      if (url && !isSafeImageUrl(url)) {
        toast.error(`QR #${i + 1} image URL must start with https://, http://, or a local /path.`);
        return;
      }
    }
    setSaving(true);
    try {
      const primary = qrItems[0];
      const payload: OrganizationPaymentSettings = {
        ...settings,
        qr_code_url: primary?.qr_code_url || '',
        bank_name: primary?.bank_name || '',
        account_name: primary?.account_name || '',
        account_number: primary?.account_number || '',
        branch: '',
        payment_instructions: primary?.payment_instructions || settings.payment_instructions || '',
        qr_items: qrItems,
      };
      const res = await lbcApi.updatePaymentSettings(payload);
      if (res?.payment_settings) {
        setSettings(res.payment_settings);
        if (Array.isArray(res.payment_settings.qr_items)) {
          setQrItems(res.payment_settings.qr_items);
        }
      }
      toast.success('All Organization QRs & bank details saved and published live!');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save QR & bank settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#252525]">
            Official Nepal&apos;s QR Codes &amp; Bank Settings
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            Add one or more bank / eSewa / Khalti / Fonepay QR codes. Visitors can slide between them on the Fundraising page, and each slide shows its own Account Name, Bank &amp; Account Number.
          </p>
        </div>
        <Button type="button" variant="outline" onClick={addQrItem} className="shrink-0">
          <Plus className="h-4 w-4" />
          Add Another QR
        </Button>
      </div>

      <div className="space-y-5">
        {qrItems.map((item, idx) => (
          <Card key={item.id || idx} className="border-gray-200">
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base">
                  QR Slide #{idx + 1} {item.label ? `— ${item.label}` : ''}
                </CardTitle>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={idx === 0}
                    onClick={() => moveQrItem(idx, -1)}
                    aria-label="Move QR up"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={idx === qrItems.length - 1}
                    onClick={() => moveQrItem(idx, 1)}
                    aria-label="Move QR down"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </Button>
                  {qrItems.length > 1 && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => removeQrItem(idx)}
                      aria-label="Delete QR"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-[#A4161A]" />
                    </Button>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-xs font-medium">QR Slide Label (e.g. eSewa, Global IME Bank, Fonepay)</label>
                  <Input
                    value={item.label || ''}
                    placeholder="e.g. Official Bank QR / eSewa"
                    onChange={(e) => updateItem(idx, { label: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Account Name *</label>
                  <Input
                    value={item.account_name}
                    placeholder="e.g. Laxmi Blood Connects"
                    onChange={(e) => updateItem(idx, { account_name: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Bank / Wallet Name</label>
                  <Input
                    value={item.bank_name}
                    placeholder="e.g. Global IME Bank / eSewa"
                    onChange={(e) => updateItem(idx, { bank_name: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Account Number / Wallet ID</label>
                  <Input
                    value={item.account_number}
                    placeholder="e.g. 0123456789012345"
                    onChange={(e) => updateItem(idx, { account_number: e.target.value })}
                  />
                </div>
              </div>

              <div className="rounded-xl border border-gray-200 bg-[#F8F9FA] p-4 flex flex-col sm:flex-row gap-4 items-start sm:items-center">
                <div className="h-44 w-36 rounded-xl border border-gray-200 bg-white overflow-hidden flex items-center justify-center shrink-0 p-2">
                  {item.qr_code_url && isSafeImageUrl(item.qr_code_url) ? (
                    <img
                      src={item.qr_code_url}
                      alt={`QR ${idx + 1} preview`}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <span className="text-[11px] text-gray-400 text-center">No QR Uploaded</span>
                  )}
                </div>

                <div className="flex-1 space-y-2.5 w-full">
                  <label className="block text-xs font-semibold text-gray-700">
                    QR Code Image (Displayed Tall &amp; Clear)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-[#D62828]/50 bg-white px-4 text-xs font-semibold text-[#B91C1C] hover:bg-red-50 transition-colors">
                      <Upload className="h-4 w-4 shrink-0" />
                      <span>
                        {uploadingIdx === idx
                          ? 'Uploading QR...'
                          : item.qr_code_url
                            ? 'Replace QR Image'
                            : 'Upload QR Image (JPG/PNG/WebP)'}
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        disabled={uploadingIdx !== null}
                        onChange={(e) => handleQrFile(idx, e)}
                      />
                    </label>
                    {item.qr_code_url && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => updateItem(idx, { qr_code_url: '' })}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-[#A4161A]" />
                        Remove Image
                      </Button>
                    )}
                  </div>
                  <Input
                    placeholder="Or paste direct QR image URL (https://...)"
                    value={item.qr_code_url || ''}
                    onChange={(e) => updateItem(idx, { qr_code_url: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">Payment Instructions (For This QR)</label>
                <Textarea
                  rows={2}
                  value={item.payment_instructions || ''}
                  placeholder="Optional instructions shown beneath this QR code..."
                  onChange={(e) => updateItem(idx, { payment_instructions: e.target.value })}
                />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardContent className="pt-6 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium">General Donation Purpose</label>
            <Textarea
              rows={2}
              value={settings.donation_purpose}
              onChange={(e) => setSettings({ ...settings, donation_purpose: e.target.value })}
            />
          </div>

          <div className="flex flex-wrap justify-between items-center gap-3">
            <Button type="button" variant="outline" onClick={addQrItem}>
              <Plus className="h-4 w-4" />
              Add Another QR
            </Button>
            <Button type="submit" disabled={saving || uploadingIdx !== null}>
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save All QRs & Settings'}
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}

// ============================================================================
// 17. REPORTS & ANALYTICS
// ============================================================================
export function AdminReportsPage() {
  const [stats, setStats] = useState<AdminOverviewStats | null>(null);
  const [bloodData, setBloodData] = useState<Array<{ blood_group: string; donors: number; requests: number }>>([]);

  useEffect(() => {
    lbcApi
      .getAdminOverview()
      .then((res) => {
        setStats(res.stats);
        setBloodData(res.charts.bloodGroupCounts);
      })
      .catch((err: any) => toast.error(err?.message || 'Failed to load reports'));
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
  const [logsLoading, setLogsLoading] = useState(true);
  const [logRoleFilter, setLogRoleFilter] = useState<'all' | 'super_admin' | 'admin'>('all');
  const [logSearch, setLogSearch] = useState('');
  const [newProv, setNewProv] = useState({ name: '', code: '' });
  const [newDist, setNewDist] = useState({ province_id: '', name: '' });
  const [newMun, setNewMun] = useState({ district_id: '', name: '', municipality_type: 'Municipality' });
  const [newWard, setNewWard] = useState({ municipality_id: '', ward_number: 1 });

  const loadLogs = async () => {
    setLogsLoading(true);
    try {
      const res = await lbcApi.getAdminActivityLogs();
      setLogs(res.logs || []);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load activity logs');
    } finally {
      setLogsLoading(false);
    }
  };

  useEffect(() => {
    void loadLogs();
  }, []);

  const filteredLogs = useMemo(() => {
    const needle = logSearch.trim().toLowerCase();
    return logs.filter((l) => {
      const role = l.admin_role === 'super_admin' ? 'super_admin' : 'admin';
      if (logRoleFilter !== 'all' && role !== logRoleFilter) return false;
      if (!needle) return true;
      return [l.admin_name, l.admin_email, l.admin_role, l.action, l.entity_type, l.entity_id, l.details]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(needle));
    });
  }, [logs, logRoleFilter, logSearch]);

  const formatLogTimestamp = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#252525]">Location Directory & System Settings</h1>
        <p className="text-sm text-gray-600">Maintain Nepal's Province → District → Municipality → Ward directory and review 1-month Admin & Super Admin activity logs.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle className="text-base">Add Province ({provinces.length})</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await lbcApi.createLocation('provinces', newProv);
                  setNewProv({ name: '', code: '' });
                  reload();
                  toast.success('Province added');
                } catch (err: any) {
                  toast.error(err?.message || 'Failed to add province');
                }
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
                try {
                  await lbcApi.createLocation('districts', newDist);
                  setNewDist({ province_id: '', name: '' });
                  reload();
                  toast.success('District added');
                } catch (err: any) {
                  toast.error(err?.message || 'Failed to add district');
                }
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
                try {
                  await lbcApi.createLocation('municipalities', newMun);
                  setNewMun({ district_id: '', name: '', municipality_type: 'Municipality' });
                  reload();
                  toast.success('Municipality added');
                } catch (err: any) {
                  toast.error(err?.message || 'Failed to add municipality');
                }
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
                try {
                  await lbcApi.createLocation('wards', newWard);
                  reload();
                  toast.success('Ward added');
                } catch (err: any) {
                  toast.error(err?.message || 'Failed to add ward');
                }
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
        <CardHeader className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base">Admin & Super Admin Activity Log (Last 30 Days)</CardTitle>
              <p className="text-xs text-gray-500 mt-0.5">
                Showing {filteredLogs.length} of {logs.length} recorded actions across all Admin & Super Admin accounts.
              </p>
            </div>
            <Button size="sm" variant="outline" onClick={() => void loadLogs()} disabled={logsLoading}>
              {logsLoading ? 'Refreshing...' : 'Refresh Logs'}
            </Button>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-gray-100 p-1 self-start">
              {([
                { id: 'all', label: 'All Roles' },
                { id: 'super_admin', label: 'Super Admin' },
                { id: 'admin', label: 'Admin' },
              ] as const).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLogRoleFilter(opt.id)}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    logRoleFilter === opt.id ? 'bg-white text-[#252525] shadow-xs' : 'text-gray-600 hover:text-[#252525]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <div className="relative flex-1 sm:max-w-xs sm:ml-auto">
              <Search className="h-4 w-4 text-gray-400 absolute left-3 top-2.5" />
              <Input
                className="pl-9 h-9"
                placeholder="Search name, email, action, ID..."
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {logsLoading ? (
            <p className="py-6 text-center text-sm text-gray-500">Loading 30-day activity logs...</p>
          ) : filteredLogs.length === 0 ? (
            <p className="py-6 text-center text-sm text-gray-500">No Admin or Super Admin activity logs found for the last 30 days.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-gray-200 text-gray-500">
                  <th className="py-2 pr-4">Date &amp; Time</th>
                  <th className="py-2 pr-4">Role</th>
                  <th className="py-2 pr-4">Actor (Name / Email)</th>
                  <th className="py-2 pr-4">Action</th>
                  <th className="py-2">Target</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredLogs.map((l) => {
                  const isSuperActor = l.admin_role === 'super_admin';
                  return (
                    <tr key={l.id} className="align-top">
                      <td className="py-3 pr-4 whitespace-nowrap font-mono-num text-gray-600">
                        {formatLogTimestamp(l.created_at)}
                      </td>
                      <td className="py-3 pr-4 whitespace-nowrap">
                        <span
                          className={`inline-block rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                            isSuperActor
                              ? 'bg-red-100 text-[#7F1D1D] border border-red-200'
                              : 'bg-blue-50 text-blue-800 border border-blue-200'
                          }`}
                        >
                          {isSuperActor ? 'Super Admin' : 'Admin'}
                        </span>
                      </td>
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-[#252525]">{l.admin_name}</p>
                        {l.admin_email && <p className="text-[11px] text-gray-500">{l.admin_email}</p>}
                      </td>
                      <td className="py-3 pr-4">
                        <p className="font-medium text-[#252525]">{l.action}</p>
                        {l.details && <p className="text-[11px] text-gray-500 mt-0.5 break-words">{l.details}</p>}
                      </td>
                      <td className="py-3 whitespace-nowrap text-gray-600">
                        <span className="font-medium">{l.entity_type}</span>
                        {l.entity_id && <span className="block text-[10px] font-mono-num text-gray-400">{l.entity_id}</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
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
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load email notification logs');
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
