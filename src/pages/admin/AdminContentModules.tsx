import { useEffect, useState } from 'react';
import { Edit2, ExternalLink, Plus, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/src/components/ui/card';
import { Input, SelectField, Textarea } from '@/src/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/src/components/ui/dialog';
import { StatusTag } from '@/src/components/common/StatusTag';
import { ConfirmDialog } from '@/src/components/common/ConfirmDialog';
import { lbcApi, uploadImageWithFallback, getMemoryAuthToken } from '@/src/services/api';
import { isSupabaseConfigured, supabase } from '@/src/lib/supabase';
import { formatCurrencyNPR, formatDate } from '@/src/lib/utils';
import type { BeneficiaryApplication, BeneficiaryDonation, BlogCategory, BlogPost, Campaign, OrganizationDonation } from '@/src/types/lbc';

// ============================================================================
// 8. CAMPAIGN MANAGEMENT
// ============================================================================
export function AdminCampaignsPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Campaign | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: '',
    description: '',
    cover_image: '',
    event_date: new Date().toISOString().slice(0, 10),
    event_time: '09:00 AM - 03:00 PM',
    venue: '',
    organizer: 'Laxmi Blood Connect (LBC)',
    supporting_partners: '',
    campaign_results: '',
    total_participants: 0,
    blood_units_collected: 0,
    units_verified: false,
    status: 'upcoming',
    is_published: true,
  });

  const [uploadingCover, setUploadingCover] = useState(false);
  const [saving, setSaving] = useState(false);

  const emptyForm = {
    title: '',
    description: '',
    cover_image: '',
    event_date: new Date().toISOString().slice(0, 10),
    event_time: '09:00 AM - 03:00 PM',
    venue: '',
    organizer: 'Laxmi Blood Connect (LBC)',
    supporting_partners: '',
    campaign_results: '',
    total_participants: 0,
    blood_units_collected: 0,
    units_verified: false,
    status: 'upcoming',
    is_published: true,
  };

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

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await lbcApi.updateAdminCampaign(editing.id, form);
      } else {
        await lbcApi.createAdminCampaign(form);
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

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold text-[#252525]">Campaign Management</h1>
        <Button onClick={() => { setEditing(null); setForm(emptyForm); setModalOpen(true); }}>
          <Plus className="h-4 w-4" />
          New Campaign
        </Button>
      </div>

      <Card>
        <CardContent className="pt-6 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-gray-200 text-gray-500">
                <th className="py-2 pr-4">Title</th>
                <th className="py-2 pr-4">Date & Venue</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 pr-4">Verified Units</th>
                <th className="py-2">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {campaigns.map((c) => (
                <tr key={c.id}>
                  <td className="py-3 pr-4 font-semibold">{c.title}</td>
                  <td className="py-3 pr-4 text-gray-600">{formatDate(c.event_date)} · {c.venue}</td>
                  <td className="py-3 pr-4"><StatusTag status={c.status} /></td>
                  <td className="py-3 pr-4 font-mono-num">{c.units_verified ? `${c.blood_units_collected} units` : 'Not verified'}</td>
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
                          campaign_results: c.campaign_results || '',
                          total_participants: c.total_participants,
                          blood_units_collected: c.blood_units_collected,
                          units_verified: c.units_verified,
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
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Campaign' : 'Create Campaign'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-3">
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
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Input type="number" placeholder="Participants" value={form.total_participants} onChange={(e) => setForm((f) => ({ ...f, total_participants: Number(e.target.value) }))} />
              <Input type="number" placeholder="Blood Units Collected" value={form.blood_units_collected} onChange={(e) => setForm((f) => ({ ...f, blood_units_collected: Number(e.target.value) }))} />
              <label className="flex items-center gap-2 text-xs">
                <input type="checkbox" checked={form.units_verified} onChange={(e) => setForm((f) => ({ ...f, units_verified: e.target.checked }))} />
                Units Verified
              </label>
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
              <Button type="submit" disabled={saving || uploadingCover}>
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
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [newPost, setNewPost] = useState({ title: '', category_id: '', excerpt: '', content_html: '<p></p>' });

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

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold text-[#252525]">Blog Management</h1>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          Publish Official Blog
        </Button>
      </div>

      <Card>
        <CardContent className="pt-6 space-y-3">
          {blogs.map((b) => (
            <div key={b.id} className="rounded-lg border border-gray-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-[#252525]">{b.title}</p>
                <p className="text-xs text-gray-500">
                  By {b.author_name} · {b.category_name} · {formatDate(b.created_at)}
                </p>
              </div>
              <div className="flex items-center gap-2">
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
                <Button size="sm" variant="ghost" onClick={() => setDeleteId(b.id)}>
                  <Trash2 className="h-4 w-4 text-[#A4161A]" />
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Publish Official Article</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await lbcApi.submitBlog({ ...newPost, status: 'approved' });
                toast.success('Article published');
                setNewPost({ title: '', category_id: '', excerpt: '', content_html: '<p></p>' });
                setCreateOpen(false);
                await load();
              } catch (err: any) {
                toast.error(err?.message || 'Failed to publish article');
              }
            }}
            className="space-y-3"
          >
            <Input required placeholder="Headline" value={newPost.title} onChange={(e) => setNewPost((p) => ({ ...p, title: e.target.value }))} />
            <SelectField required value={newPost.category_id} onChange={(e) => setNewPost((p) => ({ ...p, category_id: e.target.value }))}>
              <option value="">Select Category</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </SelectField>
            <Input required placeholder="Short Excerpt" value={newPost.excerpt} onChange={(e) => setNewPost((p) => ({ ...p, excerpt: e.target.value }))} />
            <Textarea required rows={6} placeholder="HTML or text content..." value={newPost.content_html} onChange={(e) => setNewPost((p) => ({ ...p, content_html: e.target.value }))} />
            <div className="flex justify-end">
              <Button type="submit">Publish Now</Button>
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#252525]">Fundraising & Receipt Verification</h1>
        <p className="text-sm text-gray-600">Inspect uploaded transaction receipts and manually verify or reject donations.</p>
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
              {donations.map((d) => (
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
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}

// ============================================================================
// 11. BENEFICIARY MANAGEMENT
// ============================================================================
export function AdminBeneficiariesPage() {
  const [beneficiaries, setBeneficiaries] = useState<BeneficiaryApplication[]>([]);
  const [pledges, setPledges] = useState<BeneficiaryDonation[]>([]);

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

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#252525]">Beneficiary Financial Assistance</h1>
        <p className="text-sm text-gray-600">
          Review private medical reports, approve cases for public fundraising, and verify incoming beneficiary support receipts.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Beneficiary Applications ({beneficiaries.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {beneficiaries.map((b) => (
            <div key={b.id} className="rounded-lg border border-gray-200 p-4 space-y-3">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-[#252525]">{b.case_title}</h3>
                    <StatusTag status={b.status} />
                  </div>
                  <p className="text-xs text-gray-600">
                    Applicant: <strong>{b.full_name}</strong> · Private Tel: {b.contact_number} · Bank: {b.bank_details}
                  </p>
                  <p className="text-xs font-mono-num text-gray-700">
                    Collected: {formatCurrencyNPR(b.collected_amount)} / Required: {formatCurrencyNPR(b.required_amount)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {b.medical_document_url && (
                    <Button size="sm" variant="outline" onClick={() => openPrivateDocument(b.medical_document_url!)}>
                      View Medical Report
                    </Button>
                  )}
                  <SelectField
                    className="h-8 text-xs w-32"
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
                </div>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Beneficiary Support Receipts ({pledges.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {pledges.length === 0 ? (
            <p className="text-sm text-gray-500">No beneficiary-specific support receipts submitted yet.</p>
          ) : (
            pledges.map((p) => (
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
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
