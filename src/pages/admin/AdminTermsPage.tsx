import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, FileText, Save, Trash2, UploadCloud } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent } from '@/src/components/ui/card';
import { Input, Textarea } from '@/src/components/ui/input';
import { lbcApi } from '@/src/services/api';
import { isSafePdfUrl } from '@/src/lib/utils';
import type { TermsSettings } from '@/src/types/lbc';

export function AdminTermsPage() {
  const [form, setForm] = useState<TermsSettings>({
    title: 'Terms, Conditions & Official Regulations',
    summary:
      'Guidelines for voluntary blood donation, emergency blood coordination, privacy protection, and fundraising transparency.',
    pdf_url: '',
    pdf_title: 'Official Laws & Regulations (PDF)',
    pdf_file_name: '',
    effective_date: '',
    custom_notes: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    lbcApi
      .getTermsSettings()
      .then((res) => {
        if (res.terms) setForm(res.terms);
      })
      .catch((err) => toast.error(err.message || 'Could not load Terms settings'))
      .finally(() => setLoading(false));
  }, []);

  const handlePdfUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      toast.error('Please upload a valid PDF (.pdf) file.');
      event.target.value = '';
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      toast.error('PDF size must be under 15 MB.');
      event.target.value = '';
      return;
    }
    setUploading(true);
    try {
      const url = await lbcApi.uploadPolicyPdf(file);
      setForm((prev) => ({
        ...prev,
        pdf_url: url,
        pdf_file_name: file.name,
      }));
      toast.success('PDF uploaded! Click "Save Terms & PDF" to publish it publicly.');
    } catch (err: any) {
      toast.error(err.message || 'PDF upload failed. Ensure migration 009 is run in Supabase.');
    } finally {
      setUploading(false);
      event.target.value = '';
    }
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedUrl = String(form.pdf_url || '').trim();
    if (trimmedUrl && !isSafePdfUrl(trimmedUrl)) {
      toast.error('PDF URL must start with https://, http://, or a local /path.');
      return;
    }
    setSaving(true);
    try {
      const res = await lbcApi.updateTermsSettings({ ...form, pdf_url: trimmedUrl });
      setForm(res.terms);
      toast.success('Terms & Conditions and PDF document saved successfully.');
    } catch (err: any) {
      toast.error(err.message || 'Failed to save Terms & Conditions');
    } finally {
      setSaving(false);
    }
  };

  const safePdfUrl = form.pdf_url && isSafePdfUrl(form.pdf_url) ? form.pdf_url.trim() : '';

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#1F242D]">
            22. Terms &amp; Policies (Laws PDF)
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            Upload your organization&apos;s official laws &amp; regulations PDF so public visitors can read and download it from the Terms &amp; Conditions page.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link to="/terms" target="_blank" rel="noopener noreferrer">
            <ExternalLink className="h-4 w-4" />
            View Public Page
          </Link>
        </Button>
      </div>

      {loading ? (
        <Card>
          <CardContent className="p-8 text-sm text-gray-500">Loading settings...</CardContent>
        </Card>
      ) : (
        <form onSubmit={handleSave} className="space-y-6">
          {/* PDF Upload & Link Card */}
          <Card>
            <CardContent className="p-6 space-y-5">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-red-50 text-[#D62828] flex items-center justify-center">
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold text-[#1F242D]">
                    Official Laws &amp; Regulations PDF
                  </h2>
                  <p className="text-xs text-gray-500">
                    Upload a PDF file (max 15 MB) OR paste a direct https:// link to an existing PDF.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-700">
                    Document Heading
                  </label>
                  <Input
                    value={form.pdf_title || ''}
                    onChange={(e) => setForm((p) => ({ ...p, pdf_title: e.target.value }))}
                    placeholder="Official Laws & Regulations (PDF)"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-700">
                    Effective Date (Optional)
                  </label>
                  <Input
                    type="date"
                    value={form.effective_date || ''}
                    onChange={(e) => setForm((p) => ({ ...p, effective_date: e.target.value }))}
                  />
                </div>
              </div>

              {/* Upload Dropzone */}
              <label className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-gray-300 bg-[#F8F9FA] px-6 py-8 text-center hover:border-[#D62828]/60 hover:bg-red-50/30 transition-colors cursor-pointer">
                <UploadCloud className="h-8 w-8 text-[#D62828]" />
                <span className="text-sm font-semibold text-gray-800">
                  {uploading ? 'Uploading PDF...' : 'Click to upload Laws / Terms PDF'}
                </span>
                <span className="text-xs text-gray-500">PDF only · Maximum file size 15 MB</span>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  disabled={uploading}
                  onChange={handlePdfUpload}
                  className="hidden"
                />
              </label>

              {/* Direct PDF URL fallback */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-700">
                  PDF URL (auto-filled after upload, or paste a direct PDF link)
                </label>
                <Input
                  value={form.pdf_url || ''}
                  onChange={(e) => setForm((p) => ({ ...p, pdf_url: e.target.value }))}
                  placeholder="https://example.org/lbc-laws-and-regulations.pdf"
                />
              </div>

              {/* Current PDF Preview Bar */}
              {safePdfUrl && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <FileText className="h-5 w-5 text-emerald-700 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-emerald-900 truncate">
                        {form.pdf_file_name || form.pdf_title || 'Uploaded PDF Document'}
                      </p>
                      <p className="text-xs text-emerald-700 truncate">{safePdfUrl}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button asChild size="sm" variant="outline">
                      <a href={safePdfUrl} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="h-3.5 w-3.5" />
                        Open PDF
                      </a>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="text-red-700 hover:bg-red-100"
                      onClick={() => setForm((p) => ({ ...p, pdf_url: '', pdf_file_name: '' }))}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Page Header & Extra Notice */}
          <Card>
            <CardContent className="p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#1F242D]">
                Page Details &amp; Custom Notice
              </h2>
              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-700">Page Title</label>
                <Input
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-700">Summary</label>
                <Textarea
                  rows={2}
                  value={form.summary}
                  onChange={(e) => setForm((p) => ({ ...p, summary: e.target.value }))}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-700">
                  Additional Laws / Important Notice (Optional — shown highlighted above the clauses)
                </label>
                <Textarea
                  rows={4}
                  value={form.custom_notes || ''}
                  onChange={(e) => setForm((p) => ({ ...p, custom_notes: e.target.value }))}
                  placeholder="Write any extra rules, registration numbers, or policy announcements..."
                />
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end">
            <Button type="submit" size="lg" disabled={saving || uploading}>
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save Terms & PDF'}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
