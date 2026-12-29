import { useEffect, useMemo, useState } from 'react';
import { Edit2, ExternalLink, Eye, FileText, Plus, Search, Trash2, Upload, Video, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/src/components/ui/card';
import { Input, SelectField, Textarea } from '@/src/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/src/components/ui/dialog';
import { StatusTag } from '@/src/components/common/StatusTag';
import { ConfirmDialog } from '@/src/components/common/ConfirmDialog';
import { ImageFrameSkeleton } from '@/src/components/common/SkeletonLoaders';
import { useAuth } from '@/src/context/AuthContext';
import { lbcApi, resolvePrivateDocumentUrl, uploadImageWithFallback, getMemoryAuthToken } from '@/src/services/api';
import { isSupabaseConfigured, supabase } from '@/src/lib/supabase';
import { formatCurrencyNPR, formatDate, getVideoEmbedInfo } from '@/src/lib/utils';
import type { BeneficiaryApplication, BeneficiaryDonation, BeneficiaryMediaItem, BlogCategory, BlogPost, Campaign, CampaignPartner, OrganizationDonation } from '@/src/types/lbc';

const BASIC_BLOG_SLUGS = new Set([
  'blood-donation',
  'health-wellness',
  'emergency-safety',
  'community-stories',
  'awareness-education',
  'campaign-updates',
  'other',
]);

function isOtherBlogCat(cat?: BlogCategory) {
  if (!cat) return false;
  return cat.slug?.toLowerCase() === 'other' || cat.name?.trim().toLowerCase() === 'other';
}

function BeneficiaryMediaCard({
  label,
  rawUrl,
  onZoom,
}: {
  label: string;
  rawUrl?: string;
  onZoom: (img: { url: string; title: string }) => void;
}) {
  const [resolved, setResolved] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(Boolean(rawUrl));

  useEffect(() => {
    let active = true;
    if (!rawUrl) {
      setResolved('');
      setLoading(false);
      return;
    }
    setLoading(true);
    resolvePrivateDocumentUrl(rawUrl)
      .then((u) => {
        if (active) setResolved(u || '');
      })
      .catch(() => {
        if (active) setResolved('');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [rawUrl]);

  if (!rawUrl) return null;
  const isPdf = /\.pdf(\?|$)/i.test(rawUrl) || /\.pdf(\?|$)/i.test(resolved);

  return (
    <div className="rounded-xl border border-gray-200 bg-white overflow-hidden flex flex-col">
      {loading ? (
        <ImageFrameSkeleton className="h-36 rounded-none border-0" />
      ) : !resolved ? (
        <button
          type="button"
          onClick={() => openPrivateDocument(rawUrl)}
          className="h-36 flex flex-col items-center justify-center gap-2 bg-gray-50 text-xs font-medium text-[#026AA7] hover:bg-gray-100 cursor-pointer"
        >
          <FileText className="h-7 w-7 text-gray-400" />
          <span>Open File</span>
        </button>
      ) : isPdf ? (
        <a
          href={resolved}
          target="_blank"
          rel="noopener noreferrer"
          className="h-36 flex flex-col items-center justify-center gap-2 bg-gray-50 text-xs font-semibold text-[#026AA7] hover:bg-gray-100"
        >
          <FileText className="h-8 w-8 text-[#D62828]" />
          <span>Open PDF Report</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      ) : (
        <button
          type="button"
          onClick={() => onZoom({ url: resolved, title: label })}
          className="h-36 w-full bg-gray-50 overflow-hidden cursor-zoom-in"
        >
          <img
            src={resolved}
            alt={label}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover hover:scale-105 transition-transform"
          />
        </button>
      )}
      <div className="px-2.5 py-2 flex items-center justify-between gap-2 border-t border-gray-100">
        <span className="text-[11px] font-medium text-gray-700 truncate">{label}</span>
        <button
          type="button"
          onClick={() => {
            if (resolved && !isPdf) {
              onZoom({ url: resolved, title: label });
            } else {
              openPrivateDocument(rawUrl);
            }
          }}
          className="text-[11px] font-semibold text-[#026AA7] hover:underline shrink-0 cursor-pointer"
        >
          Open
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// 8. CAMPAIGN MANAGEMENT
// ============================================================================
export function AdminCampaignsPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [q, setQ] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Campaign | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const makeEmptyForm = () => ({
    title: '',
    description: '',
    cover_image: '',
    event_date: new Date().toISOString().slice(0, 10),
    event_time: '09:00 AM - 03:00 PM',
    venue: '',
    organizer: 'Laxmi Blood Connects (LBC Nepal)',
    supporting_partners: '',
    collaborating_partners: [] as CampaignPartner[],
    campaign_results: '',
    total_participants: 0,
    blood_units_collected: 0,
    status: 'upcoming',
    is_published: true,
  });

  const [form, setForm] = useState(makeEmptyForm);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingPartnerIdx, setUploadingPartnerIdx] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const res = await lbcApi.getAdminCampaigns();
      setCampaigns(res.campaigns);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load campaigns');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const addPartnerRow = () => {
    setForm((f) => ({
      ...f,
      collaborating_partners: [...f.collaborating_partners, { name: '', logo_url: '' }],
    }));
  };

  const updatePartnerRow = (idx: number, patch: Partial<CampaignPartner>) => {
    setForm((f) => ({
      ...f,
      collaborating_partners: f.collaborating_partners.map((p, i) => (i === idx ? { ...p, ...patch } : p)),
    }));
  };

  const removePartnerRow = (idx: number) => {
    setForm((f) => ({
      ...f,
      collaborating_partners: f.collaborating_partners.filter((_, i) => i !== idx),
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const cleanedPartners = form.collaborating_partners
        .map((p) => ({
          name: p.name.trim(),
          ...(p.logo_url?.trim() ? { logo_url: p.logo_url.trim() } : {}),
        }))
        .filter((p) => p.name.length > 0);
      const packets = Math.max(0, Math.floor(Number(form.blood_units_collected || 0)));
      const payload = {
        ...form,
        collaborating_partners: cleanedPartners,
        supporting_partners: cleanedPartners.length > 0 ? cleanedPartners.map((p) => p.name).join(', ') : form.supporting_partners,
        blood_units_collected: Number.isFinite(packets) ? packets : 0,
        units_verified: packets > 0,
      };
      if (editing) {
        await lbcApi.updateAdminCampaign(editing.id, payload);
      } else {
        await lbcApi.createAdminCampaign(payload);
      }
      toast.success('Campaign saved');
      setModalOpen(false);
      await load();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save campaign');
    } finally {
      setSaving(false);
    }
  };

  const filteredCampaigns = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return campaigns;
    return campaigns.filter((c) => {
      const partnerNames = Array.isArray(c.collaborating_partners)
        ? c.collaborating_partners.map((p) => p.name).join(' ')
        : '';
      return [c.title, c.venue, c.event_date, c.organizer, c.status, c.supporting_partners, partnerNames]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(needle));
    });
  }, [campaigns, q]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold text-[#252525]">Campaign Management</h1>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="h-4 w-4 text-gray-400 absolute left-3 top-2.5" />
            <Input
              className="pl-9 h-9 w-64"
              placeholder="Search campaign, venue, partner..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <Button onClick={() => { setEditing(null); setForm(makeEmptyForm()); setModalOpen(true); }}>
            <Plus className="h-4 w-4" />
            New Campaign
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="pt-6 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-gray-200 text-gray-500">
                <th className="py-2 pr-4">Title</th>
                <th className="py-2 pr-4">Date & Venue</th>
                <th className="py-2 pr-4">Collaborating Partners</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 pr-4">Blood Packets Collected (Admin)</th>
                <th className="py-2">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredCampaigns.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-gray-500">
                    No campaigns match your search.
                  </td>
                </tr>
              ) : filteredCampaigns.map((c) => {
                const partners = Array.isArray(c.collaborating_partners) ? c.collaborating_partners : [];
                return (
                  <tr key={c.id}>
                    <td className="py-3 pr-4 font-semibold">{c.title}</td>
                    <td className="py-3 pr-4 text-gray-600">{formatDate(c.event_date)} · {c.venue}</td>
                    <td className="py-3 pr-4 text-gray-600">
                      {partners.length > 0 ? (
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {partners.slice(0, 3).map((p, idx) => (
                            <span
                              key={`${c.id}-p-${idx}`}
                              className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-700"
                            >
                              {p.logo_url && (
                                <img
                                  src={p.logo_url}
                                  alt={p.name}
                                  className="h-3.5 w-3.5 rounded-full object-cover"
                                />
                              )}
                              {p.name}
                            </span>
                          ))}
                          {partners.length > 3 && (
                            <span className="text-[11px] text-gray-500">+{partners.length - 3} more</span>
                          )}
                        </div>
                      ) : c.supporting_partners ? (
                        <span className="line-clamp-1">{c.supporting_partners}</span>
                      ) : (
                        <span className="text-gray-400">None</span>
                      )}
                    </td>
                    <td className="py-3 pr-4"><StatusTag status={c.status} /></td>
                    <td className="py-3 pr-4 font-mono-num font-semibold text-[#A4161A]">
                      {Number(c.blood_units_collected || 0)} packets
                    </td>
                    <td className="py-3 flex gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setEditing(c);
                          setForm({
                            title: c.title,
                            description: c.description,
                            cover_image: c.cover_image || '',
                            event_date: c.event_date,
                            event_time: c.event_time,
                            venue: c.venue,
                            organizer: c.organizer,
                            supporting_partners: c.supporting_partners || '',
                            collaborating_partners: Array.isArray(c.collaborating_partners)
                              ? c.collaborating_partners.map((p) => ({ name: p.name || '', logo_url: p.logo_url || '' }))
                              : [],
                            campaign_results: c.campaign_results || '',
                            total_participants: c.total_participants,
                            blood_units_collected: Number(c.blood_units_collected || 0),
                            status: c.status,
                            is_published: c.is_published,
                          });
                          setModalOpen(true);
                        }}
                      >
                        <Edit2 className="h-4 w-4" />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setDeleteId(c.id)}>
                        <Trash2 className="h-4 w-4 text-[#A4161A]" />
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Campaign' : 'Create Campaign'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <Input required placeholder="Campaign Title" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
            <Textarea required rows={3} placeholder="Description" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Input type="date" required value={form.event_date} onChange={(e) => setForm((f) => ({ ...f, event_date: e.target.value }))} />
              <Input required placeholder="Time" value={form.event_time} onChange={(e) => setForm((f) => ({ ...f, event_time: e.target.value }))} />
              <SelectField value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}>
                <option value="upcoming">Upcoming</option>
                <option value="ongoing">Ongoing</option>
                <option value="completed">Completed</option>
              </SelectField>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input required placeholder="Venue" value={form.venue} onChange={(e) => setForm((f) => ({ ...f, venue: e.target.value }))} />
              <Input required placeholder="Organizer" value={form.organizer} onChange={(e) => setForm((f) => ({ ...f, organizer: e.target.value }))} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Total Participants</label>
                <Input
                  type="number"
                  min={0}
                  placeholder="Participants"
                  value={form.total_participants}
                  onChange={(e) => setForm((f) => ({ ...f, total_participants: Number(e.target.value) }))}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">
                  Blood Packets Collected <span className="text-[11px] font-normal text-[#A4161A]">(Admin only — hidden from public)</span>
                </label>
                <Input
                  type="number"
                  min={0}
                  placeholder="e.g. 45"
                  value={form.blood_units_collected}
                  onChange={(e) => setForm((f) => ({ ...f, blood_units_collected: Number(e.target.value) }))}
                />
              </div>
            </div>

            {/* Optional Collaborating / Supporting Partners Table */}
            <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold text-[#252525]">
                    Collaborating / Supporting Partners <span className="font-normal text-gray-500">(Optional)</span>
                  </h3>
                  <p className="text-[11px] text-gray-500">
                    Add partner organization name and logo for this campaign. Leave blank if none.
                  </p>
                </div>
                <Button type="button" size="sm" variant="outline" onClick={addPartnerRow} className="shrink-0">
                  <Plus className="h-4 w-4" />
                  Add Partner
                </Button>
              </div>

              {form.collaborating_partners.length === 0 ? (
                <p className="rounded-lg border border-dashed border-gray-300 bg-white px-3 py-3 text-center text-[11px] text-gray-500">
                  No collaborating partners added yet. Click <strong>+ Add Partner</strong> to add one.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-gray-200 bg-gray-50 text-[11px] text-gray-500">
                        <th className="py-2 px-2.5">Organization Name</th>
                        <th className="py-2 px-2.5">Partner Logo</th>
                        <th className="py-2 px-2 text-right w-10"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {form.collaborating_partners.map((partner, idx) => (
                        <tr key={`partner-row-${idx}`}>
                          <td className="py-2 px-2.5 align-middle">
                            <Input
                              placeholder="e.g. Red Cross Nepal"
                              value={partner.name}
                              onChange={(e) => updatePartnerRow(idx, { name: e.target.value })}
                            />
                          </td>
                          <td className="py-2 px-2.5 align-middle">
                            <div className="flex items-center gap-2">
                              {partner.logo_url ? (
                                <img
                                  src={partner.logo_url}
                                  alt={partner.name || 'Partner logo'}
                                  className="h-8 w-8 rounded-full border border-gray-200 object-cover shrink-0"
                                />
                              ) : (
                                <div className="h-8 w-8 rounded-full border border-dashed border-gray-300 bg-gray-50 shrink-0" />
                              )}
                              <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-dashed border-gray-300 px-2.5 text-[11px] font-medium text-gray-700 hover:bg-gray-50 whitespace-nowrap">
                                <Upload className="h-3.5 w-3.5 text-[#D62828]" />
                                <span>
                                  {uploadingPartnerIdx === idx
                                    ? 'Uploading...'
                                    : partner.logo_url
                                      ? 'Change Logo'
                                      : 'Upload Logo'}
                                </span>
                                <input
                                  type="file"
                                  accept="image/jpeg,image/png,image/webp,image/svg+xml"
                                  className="hidden"
                                  disabled={uploadingPartnerIdx !== null}
                                  onChange={async (e) => {
                                    const file = e.target.files?.[0];
                                    e.target.value = '';
                                    if (!file) return;
                                    setUploadingPartnerIdx(idx);
                                    try {
                                      const url = await uploadImageWithFallback('organization-logos', file);
                                      updatePartnerRow(idx, { logo_url: url });
                                      toast.success('Partner logo uploaded');
                                    } catch (err: any) {
                                      toast.error(err?.message || 'Partner logo upload failed');
                                    } finally {
                                      setUploadingPartnerIdx(null);
                                    }
                                  }}
                                />
                              </label>
                            </div>
                          </td>
                          <td className="py-2 px-2 text-right align-middle">
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              aria-label="Remove collaborating partner"
                              onClick={() => removePartnerRow(idx)}
                            >
                              <Trash2 className="h-4 w-4 text-[#A4161A]" />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <label className="flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-gray-300 px-3 text-xs text-gray-600 hover:bg-gray-50">
              <Upload className="h-4 w-4 text-[#D62828]" />
              <span>{uploadingCover ? 'Uploading Cover...' : form.cover_image ? 'Cover Uploaded (Click to Replace)' : 'Upload Cover Photo'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                disabled={uploadingCover}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  setUploadingCover(true);
                  try {
                    const url = await uploadImageWithFallback('campaign-images', file);
                    setForm((f) => ({ ...f, cover_image: url }));
                    toast.success('Cover photo uploaded');
                  } catch (err: any) {
                    toast.error(err?.message || 'Cover photo upload failed');
                  } finally {
                    setUploadingCover(false);
                  }
                }}
              />
            </label>
            <div className="flex justify-end">
              <Button type="submit" disabled={saving || uploadingCover || uploadingPartnerIdx !== null}>
                {saving ? 'Saving...' : 'Save Campaign'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(o) => !o && setDeleteId(null)}
        title="Delete Campaign"
        description="Permanently delete this blood donation campaign?"
        onConfirm={async () => {
          if (deleteId) {
            try {
              await lbcApi.deleteAdminCampaign(deleteId);
              toast.success('Campaign deleted');
              await load();
            } catch (err: any) {
              toast.error(err?.message || 'Failed to delete campaign');
            }
          }
        }}
      />
    </div>
  );
}

// ============================================================================
// 9. BLOG MANAGEMENT
// ============================================================================
export function AdminBlogsPage() {
  const [blogs, setBlogs] = useState<BlogPost[]>([]);
  const [categories, setCategories] = useState<BlogCategory[]>([]);
  const [q, setQ] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BlogPost | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: '',
    author_name: '',
    category_id: '',
    custom_category: '',
    cover_image: '',
    excerpt: '',
    content_html: '<p></p>',
    status: 'approved' as BlogPost['status'],
    admin_notes: '',
  });

  const load = async () => {
    try {
      const res = await lbcApi.getAdminBlogs();
      setBlogs(res.blogs);
      setCategories(res.categories);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load blogs');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const dropdownCategories = useMemo(() => {
    const basic = categories.filter(
      (c) => BASIC_BLOG_SLUGS.has((c.slug || '').toLowerCase()) || isOtherBlogCat(c)
    );
    const list = basic.length > 0 ? basic : categories;
    const withoutOther = list.filter((c) => !isOtherBlogCat(c));
    const other = list.find((c) => isOtherBlogCat(c));
    if (other) return [...withoutOther, other];
    return [...withoutOther, { id: '__other__', name: 'Other', slug: 'other' }];
  }, [categories]);

  const pickedCat = dropdownCategories.find((c) => c.id === form.category_id);
  const showCustomCategory = isOtherBlogCat(pickedCat) || form.category_id === '__other__';

  const filteredBlogs = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return blogs;
    return blogs.filter((b) =>
      [b.title, b.author_name, b.category_name, b.custom_category, b.excerpt, b.status]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(needle))
    );
  }, [blogs, q]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      title: '',
      author_name: '',
      category_id: '',
      custom_category: '',
      cover_image: '',
      excerpt: '',
      content_html: '<p></p>',
      status: 'approved',
      admin_notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (b: BlogPost) => {
    setEditing(b);
    const otherCatId = dropdownCategories.find((c) => isOtherBlogCat(c))?.id || '__other__';
    setForm({
      title: b.title || '',
      author_name: b.author_name || '',
      category_id: b.custom_category ? otherCatId : b.category_id || '',
      custom_category: b.custom_category || '',
      cover_image: b.cover_image || '',
      excerpt: b.excerpt || '',
      content_html: b.content_html || '<p></p>',
      status: b.status,
      admin_notes: b.admin_notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const customCat = showCustomCategory ? form.custom_category.trim() : '';
    if (showCustomCategory && !customCat) {
      toast.error('Please enter a custom category / topic name.');
      return;
    }
    setSaving(true);
    try {
      const resolvedCatId =
        form.category_id === '__other__'
          ? categories.find((c) => isOtherBlogCat(c))?.id || categories[0]?.id || ''
          : form.category_id;
      const payload = {
        title: form.title.trim(),
        ...(form.author_name.trim() ? { author_name: form.author_name.trim() } : {}),
        category_id: resolvedCatId,
        custom_category: customCat || '',
        cover_image: form.cover_image.trim() || '',
        excerpt: form.excerpt.trim(),
        content_html: form.content_html,
        status: form.status,
        admin_notes: form.admin_notes.trim(),
      };
      if (editing) {
        await lbcApi.updateAdminBlog(editing.id, payload);
        toast.success('Article updated');
      } else {
        await lbcApi.submitBlog(payload);
        toast.success('Article published');
      }
      setModalOpen(false);
      await load();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save article');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold text-[#252525]">Blog Management</h1>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="h-4 w-4 text-gray-400 absolute left-3 top-2.5" />
            <Input
              className="pl-9 h-9 w-64"
              placeholder="Search title, author, topic..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Publish Official Blog
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="pt-6 space-y-3">
          {filteredBlogs.length === 0 ? (
            <p className="py-6 text-center text-sm text-gray-500">No blogs match your search.</p>
          ) : (
            filteredBlogs.map((b) => (
              <div key={b.id} className="rounded-lg border border-gray-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-semibold text-[#252525]">{b.title}</p>
                  <p className="text-xs text-gray-500">
                    By {b.author_name} · {b.custom_category || b.category_name} · {formatDate(b.created_at)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <StatusTag status={b.status} />
                  <SelectField
                    className="h-8 text-xs w-32"
                    value={b.status}
                    onChange={async (e) => {
                      try {
                        await lbcApi.updateAdminBlog(b.id, { status: e.target.value as any });
                        toast.success('Blog status updated');
                        await load();
                      } catch (err: any) {
                        toast.error(err?.message || 'Failed to update blog status');
                      }
                    }}
                  >
                    <option value="pending">Pending</option>
                    <option value="approved">Approved</option>
                    <option value="rejected">Rejected</option>
                    <option value="draft">Draft</option>
                  </SelectField>
                  <Button size="sm" variant="outline" aria-label="Edit blog" onClick={() => openEdit(b)}>
                    <Edit2 className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                  <Button size="sm" variant="ghost" aria-label="Delete blog" onClick={() => setDeleteId(b.id)}>
                    <Trash2 className="h-4 w-4 text-[#A4161A]" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Article' : 'Publish Official Article'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Headline *</label>
              <Input required placeholder="Headline" value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Category *</label>
                <SelectField required value={form.category_id} onChange={(e) => setForm((p) => ({ ...p, category_id: e.target.value }))}>
                  <option value="">Select Category</option>
                  {dropdownCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </SelectField>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Status</label>
                <SelectField value={form.status} onChange={(e) => setForm((p) => ({ ...p, status: e.target.value as BlogPost['status'] }))}>
                  <option value="pending">Pending</option>
                  <option value="approved">Approved &amp; Published</option>
                  <option value="rejected">Rejected</option>
                  <option value="draft">Draft</option>
                </SelectField>
              </div>
            </div>
            {showCustomCategory && (
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Custom Category / Topic *</label>
                <Input
                  placeholder="Enter custom category name"
                  value={form.custom_category}
                  onChange={(e) => setForm((p) => ({ ...p, custom_category: e.target.value }))}
                />
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Author Name</label>
                <Input placeholder="Author name" value={form.author_name} onChange={(e) => setForm((p) => ({ ...p, author_name: e.target.value }))} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Cover Image</label>
                <label className="flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-gray-300 px-3 text-xs text-gray-600 hover:bg-gray-50">
                  <Upload className="h-4 w-4 text-[#D62828]" />
                  <span>{uploadingCover ? 'Uploading...' : form.cover_image ? 'Change Cover Image' : 'Upload Cover Image'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    disabled={uploadingCover}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      setUploadingCover(true);
                      try {
                        const url = await uploadImageWithFallback('blog-images', file);
                        setForm((p) => ({ ...p, cover_image: url }));
                        toast.success('Cover image uploaded');
                      } catch (err: any) {
                        toast.error(err?.message || 'Cover upload failed');
                      } finally {
                        setUploadingCover(false);
                      }
                    }}
                  />
                </label>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Short Excerpt *</label>
              <Input required placeholder="Short Excerpt" value={form.excerpt} onChange={(e) => setForm((p) => ({ ...p, excerpt: e.target.value }))} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Article Content *</label>
              <Textarea required rows={7} placeholder="HTML or text content..." value={form.content_html} onChange={(e) => setForm((p) => ({ ...p, content_html: e.target.value }))} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Admin Notes (Internal)</label>
              <Input placeholder="Optional reviewer note" value={form.admin_notes} onChange={(e) => setForm((p) => ({ ...p, admin_notes: e.target.value }))} />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saving || uploadingCover}>
                {saving ? 'Saving...' : editing ? 'Save Changes' : 'Publish Now'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(o) => !o && setDeleteId(null)}
        title="Delete Article"
        description="Remove this article permanently?"
        onConfirm={async () => {
          if (deleteId) {
            try {
              await lbcApi.deleteAdminBlog(deleteId);
              toast.success('Article deleted');
              await load();
            } catch (err: any) {
              toast.error(err?.message || 'Failed to delete article');
            }
          }
        }}
      />
    </div>
  );
}

// Helper for securely previewing private uploaded documents via Bearer token
async function openPrivateDocument(url: string) {
  if (!url) {
    toast.info('No file attached');
    return;
  }
  try {
    if (isSupabaseConfigured && supabase && (url.startsWith('donation-receipts/') || url.startsWith('beneficiary-documents/'))) {
      const slashIdx = url.indexOf('/');
      const bucket = url.slice(0, slashIdx);
      const path = url.slice(slashIdx + 1);
      const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 120);
      if (error || !data?.signedUrl) {
        toast.error(error?.message || 'Unable to generate secure download link');
        return;
      }
      const a = document.createElement('a');
      a.href = data.signedUrl;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.click();
      return;
    }
    if (/^https?:\/\//i.test(url)) {
      const a = document.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.click();
      return;
    }
    const token = getMemoryAuthToken();
    const res = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
    if (!res.ok) {
      toast.error('Unable to open private document');
      return;
    }
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objUrl;
    a.download = url.split('/').pop() || 'document';
    a.click();
    setTimeout(() => URL.revokeObjectURL(objUrl), 10000);
  } catch (err: any) {
    toast.error(err?.message || 'Unable to open private document');
  }
}

// ============================================================================
// 10. FUNDRAISING / DONATIONS RECEIPT VERIFICATION
// ============================================================================
export function AdminDonationsPage() {
  const [donations, setDonations] = useState<OrganizationDonation[]>([]);
  const [q, setQ] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<OrganizationDonation | null>(null);

  const load = async () => {
    try {
      const res = await lbcApi.getAdminFundraising();
      setDonations(res.donations);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load donations');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filteredDonations = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return donations;
    return donations.filter((d) =>
      [d.donor_name, d.phone, d.email, d.transaction_reference, d.status]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(needle))
    );
  }, [donations, q]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#252525]">Fundraising & Receipt Verification</h1>
          <p className="text-sm text-gray-600">Inspect uploaded transaction receipts and manually verify or reject donations.</p>
        </div>
        <div className="relative">
          <Search className="h-4 w-4 text-gray-400 absolute left-3 top-2.5" />
          <Input
            className="pl-9 h-9 w-64"
            placeholder="Search donor, ref, phone..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
      </div>

      <Card>
        <CardContent className="pt-6 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-gray-200 text-gray-500">
                <th className="py-2 pr-4">Donor</th>
                <th className="py-2 pr-4">Amount</th>
                <th className="py-2 pr-4">Reference & Date</th>
                <th className="py-2 pr-4">Receipt</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2">Verify</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredDonations.map((d) => (
                <tr key={d.id}>
                  <td className="py-3 pr-4">
                    <div className="font-semibold">{d.donor_name}</div>
                    <div className="text-gray-500">{d.phone}</div>
                  </td>
                  <td className="py-3 pr-4 font-mono-num font-bold">{formatCurrencyNPR(d.amount)}</td>
                  <td className="py-3 pr-4">
                    <div className="font-mono-num">{d.transaction_reference}</div>
                    <div className="text-gray-500">{formatDate(d.payment_date)}</div>
                  </td>
                  <td className="py-3 pr-4">
                    {d.receipt_url ? (
                      <Button size="sm" variant="outline" onClick={() => openPrivateDocument(d.receipt_url)}>
                        <ExternalLink className="h-3.5 w-3.5" />
                        Download Receipt
                      </Button>
                    ) : (
                      <span className="text-gray-400">No file</span>
                    )}
                  </td>
                  <td className="py-3 pr-4"><StatusTag status={d.status} /></td>
                  <td className="py-3 flex gap-1">
                    <Button
                      size="sm"
                      onClick={async () => {
                        try {
                          await lbcApi.reviewDonation(d.id, 'verified');
                          toast.success('Donation verified');
                          await load();
                        } catch (err: any) {
                          toast.error(err?.message || 'Failed to verify donation');
                        }
                      }}
                      disabled={d.status === 'verified'}
                    >
                      Verify
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        try {
                          await lbcApi.reviewDonation(d.id, 'rejected', 'Receipt could not be matched');
                          toast.success('Donation rejected');
                          await load();
                        } catch (err: any) {
                          toast.error(err?.message || 'Failed to reject donation');
                        }
                      }}
                      disabled={d.status === 'rejected'}
                    >
                      Reject
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Delete donation from ${d.donor_name}`}
                      onClick={() => setDeleteTarget(d)}
                    >
                      <Trash2 className="h-4 w-4 text-[#A4161A]" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete Donation Record?"
        description={`Permanently delete the ${deleteTarget ? formatCurrencyNPR(deleteTarget.amount) : ''} donation record from ${deleteTarget?.donor_name || 'this donor'} and its uploaded receipt file?`}
        confirmLabel="Delete Donation"
        onConfirm={async () => {
          if (!deleteTarget) return;
          try {
            await lbcApi.deleteAdminDonation(deleteTarget.id);
            toast.success('Donation permanently deleted');
            setDeleteTarget(null);
            await load();
          } catch (err: any) {
            toast.error(err?.message || 'Failed to delete donation');
          }
        }}
      />
    </div>
  );
}

// ============================================================================
// 11. BENEFICIARY MANAGEMENT
// ============================================================================
export function AdminBeneficiariesPage() {
  const { isSuperAdmin } = useAuth();
  const [beneficiaries, setBeneficiaries] = useState<BeneficiaryApplication[]>([]);
  const [pledges, setPledges] = useState<BeneficiaryDonation[]>([]);
  const [q, setQ] = useState('');
  const [pledgeQ, setPledgeQ] = useState('');
  const [profileTarget, setProfileTarget] = useState<BeneficiaryApplication | null>(null);
  const [editTarget, setEditTarget] = useState<BeneficiaryApplication | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{ url: string; title: string } | null>(null);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteBenTarget, setDeleteBenTarget] = useState<BeneficiaryApplication | null>(null);
  const [deletePledgeTarget, setDeletePledgeTarget] = useState<BeneficiaryDonation | null>(null);

  const [editForm, setEditForm] = useState({
    full_name: '',
    public_display_name: '',
    case_title: '',
    contact_number: '',
    email: '',
    address: '',
    reason_for_assistance: '',
    required_amount: 0,
    collected_amount: 0,
    detailed_description: '',
    bank_details: '',
    applicant_photo_url: '',
    medical_document_url: '',
    private_qr_url: '',
    additional_photos: [] as BeneficiaryMediaItem[],
    video_url: '',
    status: 'pending' as BeneficiaryApplication['status'],
    is_public: false,
    admin_notes: '',
  });

  const load = async () => {
    try {
      const res = await lbcApi.getAdminFundraising();
      setBeneficiaries(res.beneficiaries);
      setPledges(res.beneficiary_donations);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load beneficiaries');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filteredBeneficiaries = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return beneficiaries;
    return beneficiaries.filter((b) =>
      [b.case_title, b.full_name, b.public_display_name, b.contact_number, b.email, b.address, b.reason_for_assistance, b.bank_details, b.status, b.submitted_by_name, b.submitted_by_email]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(needle))
    );
  }, [beneficiaries, q]);

  const filteredPledges = useMemo(() => {
    const needle = pledgeQ.trim().toLowerCase();
    if (!needle) return pledges;
    return pledges.filter((p) =>
      [p.donor_name, p.beneficiary_title, p.phone, p.transaction_reference, p.status]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(needle))
    );
  }, [pledges, pledgeQ]);

  const openEdit = (b: BeneficiaryApplication) => {
    setEditTarget(b);
    setEditForm({
      full_name: b.full_name || '',
      public_display_name: b.public_display_name || b.full_name || '',
      case_title: b.case_title || '',
      contact_number: b.contact_number || '',
      email: b.email || '',
      address: b.address || '',
      reason_for_assistance: b.reason_for_assistance || '',
      required_amount: Number(b.required_amount || 0),
      collected_amount: Number(b.collected_amount || 0),
      detailed_description: b.detailed_description || '',
      bank_details: b.bank_details || '',
      applicant_photo_url: b.applicant_photo_url || '',
      medical_document_url: b.medical_document_url || '',
      private_qr_url: b.private_qr_url || '',
      additional_photos: Array.isArray(b.additional_photos) ? b.additional_photos : [],
      video_url: b.video_url || '',
      status: b.status,
      is_public: Boolean(b.is_public),
      admin_notes: b.admin_notes || '',
    });
  };

  const handleUploadMedia = async (
    file: File | undefined,
    field: 'applicant_photo_url' | 'medical_document_url' | 'private_qr_url',
    label: string
  ) => {
    if (!file) return;
    setUploadingField(field);
    try {
      const url = await uploadImageWithFallback('beneficiary-images', file);
      setEditForm((f) => ({ ...f, [field]: url }));
      toast.success(`${label} uploaded`);
    } catch (err: any) {
      toast.error(err?.message || `Failed to upload ${label}`);
    } finally {
      setUploadingField(null);
    }
  };

  const handleUploadAdditionalMedia = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadingField('additional_photos');
    try {
      const uploaded: BeneficiaryMediaItem[] = [];
      for (const file of Array.from(files)) {
        const url = await uploadImageWithFallback('beneficiary-images', file);
        uploaded.push({ url, name: file.name, caption: '' });
      }
      setEditForm((f) => ({ ...f, additional_photos: [...f.additional_photos, ...uploaded] }));
      toast.success(`${uploaded.length} extra file${uploaded.length > 1 ? 's' : ''} uploaded`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to upload extra file');
    } finally {
      setUploadingField(null);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setSaving(true);
    try {
      await lbcApi.updateBeneficiary(editTarget.id, {
        ...editForm,
        required_amount: Number(editForm.required_amount || 0),
        collected_amount: Number(editForm.collected_amount || 0),
        video_url: editForm.video_url.trim() || undefined,
      });
      toast.success('Beneficiary profile updated');
      setEditTarget(null);
      await load();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update beneficiary');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#252525]">Beneficiary Financial Assistance</h1>
        <p className="text-sm text-gray-600">
          Click any beneficiary profile to view all details, uploaded reports, and QR codes. Use Edit to update details or replace photos/documents.
        </p>
      </div>

      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <CardTitle className="text-base">Beneficiary Applications ({filteredBeneficiaries.length})</CardTitle>
          <div className="relative">
            <Search className="h-4 w-4 text-gray-400 absolute left-3 top-2.5" />
            <Input
              className="pl-9 h-9 w-64"
              placeholder="Search name, case, phone, status..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {filteredBeneficiaries.length === 0 ? (
            <p className="py-4 text-center text-sm text-gray-500">No beneficiary applications match your search.</p>
          ) : (
            filteredBeneficiaries.map((b) => (
              <div
                key={b.id}
                onClick={() => setProfileTarget(b)}
                className="rounded-lg border border-gray-200 p-4 space-y-3 cursor-pointer hover:border-[#D62828]/50 hover:bg-gray-50/40 transition-colors"
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0">
                    {b.applicant_photo_url && /^https?:\/\//i.test(b.applicant_photo_url) ? (
                      <img
                        src={b.applicant_photo_url}
                        alt={b.full_name}
                        referrerPolicy="no-referrer"
                        className="h-12 w-12 rounded-full object-cover border border-gray-200 shrink-0"
                      />
                    ) : (
                      <div className="h-12 w-12 rounded-full bg-red-50 border border-red-100 flex items-center justify-center font-display text-xs font-bold text-[#A4161A] shrink-0">
                        {(b.full_name || 'B').slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold text-[#252525]">{b.case_title}</h3>
                        <StatusTag status={b.status} />
                        {b.is_public && (
                          <span className="rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                            Public
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-600">
                        Applicant: <strong>{b.full_name}</strong> · Tel: {b.contact_number || '—'} · Bank: {b.bank_details || '—'}
                      </p>
                      <p className="text-xs font-mono-num text-gray-700">
                        Collected: {formatCurrencyNPR(b.collected_amount)} / Required: {formatCurrencyNPR(b.required_amount)}
                      </p>
                      <p className="text-[11px] text-blue-800 bg-blue-50 border border-blue-100 inline-block rounded px-2 py-0.5 mt-0.5">
                        Submitted by account:{' '}
                        <strong>{b.submitted_by_name || 'Guest / Unknown'}</strong>
                        {b.submitted_by_email ? ` (${b.submitted_by_email})` : ''}
                        {b.submitted_by_phone ? ` · ${b.submitted_by_phone}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <Button size="sm" variant="outline" onClick={() => setProfileTarget(b)}>
                      <Eye className="h-3.5 w-3.5" />
                      Profile
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => openEdit(b)}>
                      <Edit2 className="h-3.5 w-3.5" />
                      Edit
                    </Button>
                    <SelectField
                      className="h-8 text-xs w-36"
                      value={b.status}
                      onChange={async (e) => {
                        const nextStatus = e.target.value as any;
                        try {
                          await lbcApi.updateBeneficiary(b.id, {
                            status: nextStatus,
                            is_public: nextStatus === 'approved' || nextStatus === 'completed',
                          });
                          toast.success('Beneficiary status updated');
                          await load();
                        } catch (err: any) {
                          toast.error(err?.message || 'Failed to update beneficiary status');
                        }
                      }}
                    >
                      <option value="pending">Pending</option>
                      <option value="under_review">Under Review</option>
                      <option value="approved">Approved & Public</option>
                      <option value="completed">Completed</option>
                      <option value="rejected">Rejected</option>
                    </SelectField>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Delete beneficiary case ${b.case_title}`}
                      onClick={() => setDeleteBenTarget(b)}
                    >
                      <Trash2 className="h-4 w-4 text-[#A4161A]" />
                    </Button>
                  </div>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {isSuperAdmin && (
        <Card>
          <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <CardTitle className="text-base">Beneficiary Support Receipts ({filteredPledges.length})</CardTitle>
            <div className="relative">
              <Search className="h-4 w-4 text-gray-400 absolute left-3 top-2.5" />
              <Input
                className="pl-9 h-9 w-64"
                placeholder="Search donor, case, ref..."
                value={pledgeQ}
                onChange={(e) => setPledgeQ(e.target.value)}
              />
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {filteredPledges.length === 0 ? (
              <p className="text-sm text-gray-500">No beneficiary-specific support receipts match your search.</p>
            ) : (
              filteredPledges.map((p) => (
                <div key={p.id} className="rounded-lg border border-gray-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-sm">{p.donor_name} → {p.beneficiary_title}</p>
                    <p className="text-xs font-mono-num text-gray-600">
                      {formatCurrencyNPR(p.amount)} · Ref: {p.transaction_reference} · {formatDate(p.payment_date)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusTag status={p.status} />
                    {p.receipt_url && (
                      <Button size="sm" variant="outline" onClick={() => openPrivateDocument(p.receipt_url)}>
                        Receipt
                      </Button>
                    )}
                    <Button
                      size="sm"
                      disabled={p.status === 'verified'}
                      onClick={async () => {
                        try {
                          await lbcApi.reviewBeneficiaryDonation(p.id, 'verified');
                          toast.success('Verified & added to beneficiary collected amount');
                          await load();
                        } catch (err: any) {
                          toast.error(err?.message || 'Failed to verify support receipt');
                        }
                      }}
                    >
                      Verify & Credit
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Delete pledge from ${p.donor_name}`}
                      onClick={() => setDeletePledgeTarget(p)}
                    >
                      <Trash2 className="h-4 w-4 text-[#A4161A]" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {/* Admin Full Beneficiary Profile Pop-Up Modal */}
      <Dialog open={Boolean(profileTarget)} onOpenChange={(open) => !open && setProfileTarget(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          {profileTarget && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
                  <DialogTitle>{profileTarget.case_title}</DialogTitle>
                  <StatusTag status={profileTarget.status} />
                </div>
              </DialogHeader>
              <div className="space-y-4 text-sm">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl bg-gray-50 border border-gray-200 p-4 text-xs">
                  <div>
                    <p className="text-gray-500">Full Name</p>
                    <p className="font-semibold text-[#252525]">{profileTarget.full_name}</p>
                  </div>
                  <div>
                    <p className="text-gray-500">Public Display Name</p>
                    <p className="font-semibold text-[#252525]">{profileTarget.public_display_name || profileTarget.full_name}</p>
                  </div>
                  <div>
                    <p className="text-gray-500">Phone Number (Private)</p>
                    <p className="font-mono-num font-semibold text-[#252525]">{profileTarget.contact_number || '—'}</p>
                  </div>
                  <div>
                    <p className="text-gray-500">Email</p>
                    <p className="font-semibold text-[#252525]">{profileTarget.email || '—'}</p>
                  </div>
                  <div>
                    <p className="text-gray-500">Address</p>
                    <p className="font-semibold text-[#252525]">{profileTarget.address || '—'}</p>
                  </div>
                  <div>
                    <p className="text-gray-500">Collected / Required</p>
                    <p className="font-mono-num font-semibold text-[#A4161A]">
                      {formatCurrencyNPR(profileTarget.collected_amount)} / {formatCurrencyNPR(profileTarget.required_amount)}
                    </p>
                  </div>
                  <div className="sm:col-span-2 pt-2 border-t border-gray-200">
                    <p className="text-gray-500">Submitted By User Account</p>
                    <p className="font-semibold text-blue-900">
                      {profileTarget.submitted_by_name || 'Guest / Direct Submission'}
                      {profileTarget.submitted_by_email ? ` (${profileTarget.submitted_by_email})` : ''}
                      {profileTarget.submitted_by_phone ? ` · ${profileTarget.submitted_by_phone}` : ''}
                    </p>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Reason for Assistance</p>
                  <p className="font-medium text-[#252525] mt-0.5">{profileTarget.reason_for_assistance}</p>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Detailed Description</p>
                  <p className="text-gray-700 whitespace-pre-line mt-0.5">{profileTarget.detailed_description}</p>
                </div>

                {profileTarget.bank_details && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs">
                    <p className="font-semibold text-amber-900">Bank / Payout Details</p>
                    <p className="text-amber-950 whitespace-pre-line mt-1">{profileTarget.bank_details}</p>
                  </div>
                )}

                {(() => {
                  const vid = getVideoEmbedInfo(profileTarget.video_url);
                  if (!vid) return null;
                  return (
                    <div className="space-y-2 border-t border-gray-100 pt-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 flex items-center gap-1.5">
                        <Video className="h-3.5 w-3.5 text-[#D62828]" />
                        Attached Video
                      </p>
                      {vid.kind === 'iframe' ? (
                        <div className="aspect-video w-full overflow-hidden rounded-xl border border-gray-200 bg-black">
                          <iframe src={vid.src} title="Beneficiary video" allowFullScreen className="h-full w-full" />
                        </div>
                      ) : vid.kind === 'video' ? (
                        <video controls src={vid.src} className="w-full max-h-72 rounded-xl border border-gray-200 bg-black" />
                      ) : (
                        <a href={vid.src} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#026AA7] hover:underline">
                          <Video className="h-4 w-4" />
                          <span>{vid.src}</span>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                  );
                })()}

                <div className="space-y-2 border-t border-gray-100 pt-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                    Uploaded Photos, Medical Report &amp; QR (Click image to enlarge)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <BeneficiaryMediaCard label="Applicant Photo" rawUrl={profileTarget.applicant_photo_url} onZoom={setLightboxImage} />
                    <BeneficiaryMediaCard label="Medical Report" rawUrl={profileTarget.medical_document_url} onZoom={setLightboxImage} />
                    <BeneficiaryMediaCard label="Payment QR Code" rawUrl={profileTarget.private_qr_url} onZoom={setLightboxImage} />
                    {(profileTarget.additional_photos || []).map((item, idx) => (
                      <BeneficiaryMediaCard
                        key={`${item.url}-${idx}`}
                        label={item.caption?.trim() || item.name?.trim() || `Additional Photo ${idx + 1}`}
                        rawUrl={item.url}
                        onZoom={setLightboxImage}
                      />
                    ))}
                  </div>
                </div>

                <div className="flex justify-end gap-2 border-t border-gray-100 pt-3">
                  <Button variant="outline" onClick={() => setProfileTarget(null)}>Close</Button>
                  <Button
                    onClick={() => {
                      const target = profileTarget;
                      setProfileTarget(null);
                      openEdit(target);
                    }}
                  >
                    <Edit2 className="h-4 w-4" />
                    Edit Profile &amp; Replace Media
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Admin Edit Beneficiary Modal (with photo / document / QR replacement) */}
      <Dialog open={Boolean(editTarget)} onOpenChange={(open) => !open && setEditTarget(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Beneficiary Profile &amp; Media</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveEdit} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Full Name *</label>
                <Input required value={editForm.full_name} onChange={(e) => setEditForm((f) => ({ ...f, full_name: e.target.value }))} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Public Display Name</label>
                <Input value={editForm.public_display_name} onChange={(e) => setEditForm((f) => ({ ...f, public_display_name: e.target.value }))} />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Case Title *</label>
              <Input required value={editForm.case_title} onChange={(e) => setEditForm((f) => ({ ...f, case_title: e.target.value }))} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Contact Number</label>
                <Input value={editForm.contact_number} onChange={(e) => setEditForm((f) => ({ ...f, contact_number: e.target.value }))} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Email</label>
                <Input value={editForm.email} onChange={(e) => setEditForm((f) => ({ ...f, email: e.target.value }))} />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Required Amount (NPR)</label>
                <Input type="number" min={0} value={editForm.required_amount} onChange={(e) => setEditForm((f) => ({ ...f, required_amount: Number(e.target.value) }))} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Collected Amount (NPR)</label>
                <Input type="number" min={0} value={editForm.collected_amount} onChange={(e) => setEditForm((f) => ({ ...f, collected_amount: Number(e.target.value) }))} />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Address</label>
              <Input value={editForm.address} onChange={(e) => setEditForm((f) => ({ ...f, address: e.target.value }))} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Reason for Assistance</label>
              <Input value={editForm.reason_for_assistance} onChange={(e) => setEditForm((f) => ({ ...f, reason_for_assistance: e.target.value }))} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Detailed Description</label>
              <Textarea rows={4} value={editForm.detailed_description} onChange={(e) => setEditForm((f) => ({ ...f, detailed_description: e.target.value }))} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Bank / Payment Details</label>
              <Textarea rows={2} value={editForm.bank_details} onChange={(e) => setEditForm((f) => ({ ...f, bank_details: e.target.value }))} />
            </div>

            {/* Replace / Upload Beneficiary Photos, Report & QR */}
            <div className="rounded-xl border border-gray-200 bg-gray-50 p-3.5 space-y-2.5">
              <p className="text-xs font-semibold text-[#252525]">
                Replace or Upload Photos, Medical Report &amp; QR Code
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {[
                  { key: 'applicant_photo_url' as const, label: 'Applicant Photo', accept: 'image/jpeg,image/png,image/webp' },
                  { key: 'medical_document_url' as const, label: 'Medical Report', accept: 'image/jpeg,image/png,image/webp,application/pdf' },
                  { key: 'private_qr_url' as const, label: 'Payment QR Code', accept: 'image/jpeg,image/png,image/webp' },
                ].map((item) => (
                  <div key={item.key} className="space-y-1.5">
                    <label className="flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-gray-300 bg-white px-2.5 text-[11px] font-medium text-gray-700 hover:bg-gray-50">
                      <Upload className="h-3.5 w-3.5 text-[#D62828] shrink-0" />
                      <span className="truncate">
                        {uploadingField === item.key
                          ? 'Uploading...'
                          : editForm[item.key]
                            ? `Replace ${item.label}`
                            : `Upload ${item.label}`}
                      </span>
                      <input
                        type="file"
                        accept={item.accept}
                        className="hidden"
                        disabled={uploadingField !== null}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          handleUploadMedia(file, item.key, item.label);
                        }}
                      />
                    </label>
                    {editForm[item.key] && (
                      <div className="flex items-center justify-between text-[10px] text-emerald-700 px-1">
                        <span>Uploaded</span>
                        <button
                          type="button"
                          onClick={() => setEditForm((f) => ({ ...f, [item.key]: '' }))}
                          className="text-[#A4161A] hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Additional Unlimited Photos / Documents */}
              <div className="border-t border-gray-200 pt-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#252525]">
                    Additional Photos &amp; Documents ({editForm.additional_photos.length})
                  </p>
                  <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-[#D62828]/40 bg-white px-2.5 text-[11px] font-semibold text-[#A4161A] hover:bg-red-50">
                    <Plus className="h-3.5 w-3.5" />
                    <span>{uploadingField === 'additional_photos' ? 'Uploading...' : 'Add More Photos'}</span>
                    <input
                      type="file"
                      multiple
                      accept="image/*,application/pdf"
                      className="hidden"
                      disabled={uploadingField !== null}
                      onChange={(e) => {
                        const files = e.target.files;
                        void handleUploadAdditionalMedia(files).finally(() => {
                          e.target.value = '';
                        });
                      }}
                    />
                  </label>
                </div>
                {editForm.additional_photos.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {editForm.additional_photos.map((item, idx) => (
                      <div key={`${item.url}-${idx}`} className="rounded-lg border border-gray-200 bg-white p-1.5 space-y-1.5">
                        <div className="relative h-20 rounded overflow-hidden bg-gray-100 flex items-center justify-center">
                          {/\.pdf(\?|$)/i.test(item.url) ? (
                            <FileText className="h-6 w-6 text-[#D62828]" />
                          ) : (
                            <img src={item.url} alt={item.caption || item.name || 'Attachment'} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                          )}
                          <button
                            type="button"
                            aria-label="Remove attachment"
                            onClick={() =>
                              setEditForm((f) => ({
                                ...f,
                                additional_photos: f.additional_photos.filter((_, i) => i !== idx),
                              }))
                            }
                            className="absolute top-1 right-1 rounded-full bg-black/65 p-1 text-white hover:bg-[#D62828] cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                        <Input
                          className="h-7 text-[11px]"
                          placeholder="Caption (optional)"
                          value={item.caption || ''}
                          onChange={(e) =>
                            setEditForm((f) => ({
                              ...f,
                              additional_photos: f.additional_photos.map((p, i) =>
                                i === idx ? { ...p, caption: e.target.value } : p
                              ),
                            }))
                          }
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">
                  Case Video URL (Optional — YouTube, Vimeo, Facebook, or direct MP4)
                </label>
                <Input
                  placeholder="https://youtube.com/watch?v=..."
                  value={editForm.video_url}
                  onChange={(e) => setEditForm((f) => ({ ...f, video_url: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Status</label>
                <SelectField value={editForm.status} onChange={(e) => setEditForm((f) => ({ ...f, status: e.target.value as BeneficiaryApplication['status'] }))}>
                  <option value="pending">Pending</option>
                  <option value="under_review">Under Review</option>
                  <option value="approved">Approved</option>
                  <option value="completed">Completed</option>
                  <option value="rejected">Rejected</option>
                </SelectField>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-gray-700 pt-4 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editForm.is_public}
                  onChange={(e) => setEditForm((f) => ({ ...f, is_public: e.target.checked }))}
                />
                Show on public Fundraising page
              </label>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Admin Notes (Internal)</label>
              <Input value={editForm.admin_notes} onChange={(e) => setEditForm((f) => ({ ...f, admin_notes: e.target.value }))} />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setEditTarget(null)}>Cancel</Button>
              <Button type="submit" disabled={saving || uploadingField !== null}>
                {saving ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Full-Size Image Lightbox */}
      <Dialog open={Boolean(lightboxImage)} onOpenChange={(open) => !open && setLightboxImage(null)}>
        <DialogContent className="max-w-4xl p-2 bg-black/95 border-gray-800">
          {lightboxImage && (
            <div className="relative flex flex-col items-center">
              <div className="w-full flex items-center justify-between px-3 py-2 text-white">
                <span className="text-sm font-semibold">{lightboxImage.title}</span>
                <div className="flex items-center gap-3">
                  <a
                    href={lightboxImage.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-sky-300 hover:underline"
                  >
                    Open Original
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  <button
                    type="button"
                    aria-label="Close image preview"
                    onClick={() => setLightboxImage(null)}
                    className="rounded-full p-1 text-gray-300 hover:bg-white/10 hover:text-white cursor-pointer"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>
              <img
                src={lightboxImage.url}
                alt={lightboxImage.title}
                referrerPolicy="no-referrer"
                className="max-h-[80vh] w-auto object-contain rounded-lg"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteBenTarget)}
        onOpenChange={(open) => !open && setDeleteBenTarget(null)}
        title="Delete Beneficiary Case?"
        description={`Permanently delete "${deleteBenTarget?.case_title || 'this case'}" (${deleteBenTarget?.full_name || ''}), along with its uploaded photos, documents, QR code, and linked support receipts?`}
        confirmLabel="Delete Case"
        onConfirm={async () => {
          if (!deleteBenTarget) return;
          try {
            await lbcApi.deleteAdminBeneficiary(deleteBenTarget.id);
            toast.success('Beneficiary case permanently deleted');
            setDeleteBenTarget(null);
            if (profileTarget?.id === deleteBenTarget.id) setProfileTarget(null);
            await load();
          } catch (err: any) {
            toast.error(err?.message || 'Failed to delete beneficiary case');
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(deletePledgeTarget)}
        onOpenChange={(open) => !open && setDeletePledgeTarget(null)}
        title="Delete Support Receipt?"
        description={`Permanently delete the ${deletePledgeTarget ? formatCurrencyNPR(deletePledgeTarget.amount) : ''} support receipt from ${deletePledgeTarget?.donor_name || 'this donor'}?`}
        confirmLabel="Delete Receipt"
        onConfirm={async () => {
          if (!deletePledgeTarget) return;
          try {
            await lbcApi.deleteAdminBeneficiaryDonation(deletePledgeTarget.id);
            toast.success('Support receipt permanently deleted');
            setDeletePledgeTarget(null);
            await load();
          } catch (err: any) {
            toast.error(err?.message || 'Failed to delete support receipt');
          }
        }}
      />
    </div>
  );
}
