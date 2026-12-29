import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  Quote,
  RotateCcw,
  Save,
  Search,
  SlidersHorizontal,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/src/components/ui/button';
import { ListCardsSkeleton } from '@/src/components/common/SkeletonLoaders';
import { Card, CardContent, CardHeader, CardTitle } from '@/src/components/ui/card';
import { Input, SelectField, Textarea } from '@/src/components/ui/input';
import { ConfirmDialog } from '@/src/components/common/ConfirmDialog';
import { lbcApi, uploadFileToStorage } from '@/src/services/api';
import { getInitials, isSafeHttpUrl, isSafeImageUrl } from '@/src/lib/utils';
import type { CommunityVoiceConfig, CommunityVoiceItem } from '@/src/types/lbc';

const DEFAULT_CONFIG: CommunityVoiceConfig = {
  show_section: true,
  eyebrow_en: 'Community Voice',
  eyebrow_ne: 'समुदायको आवाज',
  heading_en: 'What People Say About Us',
  heading_ne: 'लक्ष्मी ब्लड कनेक्ट्सबारे सकारात्मक विचारहरू',
  subheading_en: 'Positive words and encouragement shared about Laxmi Blood Connects.',
  subheading_ne: 'लक्ष्मी ब्लड कनेक्ट्सको मानवीय सेवाबारे व्यक्त गरिएका सकारात्मक विचार र शुभेच्छाहरू।',
  empty_title_en: 'Community Voices Coming Soon',
  empty_title_ne: 'समुदायको आवाज चाँडै थपिँदैछ',
  empty_desc_en: 'Positive messages and endorsements published by our team will be featured here.',
  empty_desc_ne: 'प्रशासक प्यानलबाट प्रकाशित गरिएका सकारात्मक सन्देशहरू यहाँ देखिनेछन्।',
  layout_style: 'grid',
  columns: 3,
  card_theme: 'classic',
  show_share_buttons: true,
  show_photos: true,
};

interface VoiceFormState {
  id: string;
  name: string;
  role_title: string;
  organization: string;
  quote: string;
  photo_url: string;
  profile_url: string;
  featured: boolean;
  is_published: boolean;
  display_order: number;
  created_at: string;
}

const makeEmptyForm = (nextOrder = 1): VoiceFormState => ({
  id: '',
  name: '',
  role_title: '',
  organization: '',
  quote: '',
  photo_url: '',
  profile_url: '',
  featured: false,
  is_published: true,
  display_order: nextOrder,
  created_at: '',
});

export function AdminCommunityVoicePage() {
  const [config, setConfig] = useState<CommunityVoiceConfig>(DEFAULT_CONFIG);
  const [showSettings, setShowSettings] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);
  const [voices, setVoices] = useState<CommunityVoiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<VoiceFormState>(makeEmptyForm(1));
  const [deleteTarget, setDeleteTarget] = useState<CommunityVoiceItem | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await lbcApi.getAdminCommunityVoices();
      setConfig(res.config || DEFAULT_CONFIG);
      setVoices(res.voices || []);
      if (!editingId) {
        setForm(makeEmptyForm((res.voices?.length || 0) + 1));
      }
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load Community Voice entries');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return voices;
    return voices.filter((v) =>
      [v.name, v.role_title, v.organization, v.quote]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(q))
    );
  }, [voices, search]);

  const resetForm = (count = voices.length) => {
    setEditingId(null);
    setForm(makeEmptyForm(count + 1));
  };

  const persistVoices = async (nextList: CommunityVoiceItem[], successMessage: string) => {
    setSaving(true);
    try {
      const reindexed = nextList.map((item, idx) => ({
        ...item,
        display_order: idx + 1,
      }));
      const res = await lbcApi.updateCommunityVoices(reindexed, config);
      setConfig(res.config);
      setVoices(res.voices);
      toast.success(successMessage);
      return res.voices;
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save Community Voice changes');
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleSaveConfig = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSavingConfig(true);
    try {
      const res = await lbcApi.updateCommunityVoices(voices, config);
      setConfig(res.config);
      setVoices(res.voices);
      toast.success('Section appearance & text settings saved');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save section settings');
    } finally {
      setSavingConfig(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadFileToStorage('team-images', file);
      setForm((prev) => ({ ...prev, photo_url: url }));
      toast.success('Portrait uploaded');
    } catch (err: any) {
      toast.error(err?.message || 'Photo upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = form.name.trim();
    const role_title = form.role_title.trim();
    const quote = form.quote.trim();
    const photo_url = form.photo_url.trim();
    const profile_url = form.profile_url.trim();

    if (!name || !quote) {
      toast.error('Please enter the person name and what they said.');
      return;
    }
    if (photo_url && !isSafeImageUrl(photo_url)) {
      toast.error('Photo URL must start with https://, http://, or /.');
      return;
    }
    if (profile_url && !isSafeHttpUrl(profile_url)) {
      toast.error('Profile link must start with https:// or http://.');
      return;
    }

    const now = new Date().toISOString();
    let nextList: CommunityVoiceItem[];
    if (editingId) {
      nextList = voices.map((v) =>
        v.id === editingId
          ? {
              ...v,
              name,
              role_title,
              organization: form.organization.trim(),
              quote,
              photo_url,
              profile_url,
              featured: form.featured,
              is_published: form.is_published,
              display_order: Number(form.display_order) || v.display_order,
              updated_at: now,
            }
          : v
      );
      nextList.sort((a, b) => a.display_order - b.display_order);
    } else {
      const newId =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `voice-${Date.now()}`;
      const newItem: CommunityVoiceItem = {
        id: newId,
        name,
        role_title,
        organization: form.organization.trim(),
        quote,
        photo_url,
        profile_url,
        featured: form.featured,
        is_published: form.is_published,
        display_order: Number(form.display_order) || voices.length + 1,
        created_at: now,
        updated_at: now,
      };
      nextList = [...voices, newItem].sort((a, b) => a.display_order - b.display_order);
    }

    const saved = await persistVoices(
      nextList,
      editingId ? 'Community Voice updated and published' : 'Community Voice added'
    );
    if (saved) {
      resetForm(saved.length);
    }
  };

  const handleEdit = (item: CommunityVoiceItem) => {
    setEditingId(item.id);
    setForm({
      id: item.id,
      name: item.name,
      role_title: item.role_title || '',
      organization: item.organization || '',
      quote: item.quote,
      photo_url: item.photo_url || '',
      profile_url: item.profile_url || '',
      featured: Boolean(item.featured),
      is_published: item.is_published !== false,
      display_order: item.display_order,
      created_at: item.created_at,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= voices.length) return;
    const copy = [...voices];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    await persistVoices(copy, 'Display order updated');
  };

  const handleTogglePublished = async (item: CommunityVoiceItem) => {
    const nextList = voices.map((v) =>
      v.id === item.id ? { ...v, is_published: !v.is_published } : v
    );
    await persistVoices(
      nextList,
      item.is_published ? 'Hidden from public portal' : 'Published on public portal'
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#252525] flex items-center gap-2">
            <Quote className="h-6 w-6 text-[#D62828]" />
            Community Voice
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Write and control what appears under <strong>Community Voice</strong> on both the main public homepage portal and the Reviews page. Only entries you publish here are shown publicly — normal visitor feedback remains strictly private to admins.
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="h-4 w-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            className="pl-9 h-9 text-xs"
            placeholder="Search voices..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Section Appearance & Text Customization */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-[#D62828]" />
              Customize Section Heading, Layout & Controls
            </CardTitle>
            <p className="text-xs text-gray-500 mt-1">
              Edit the title, subtitle, language text, layout style, color theme, visibility, and share button options shown on the public portal.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowSettings((v) => !v)}
          >
            {showSettings ? 'Hide Settings' : 'Customize'}
          </Button>
        </CardHeader>
        {showSettings && (
          <CardContent>
            <form onSubmit={handleSaveConfig} className="space-y-4">
              <div className="flex flex-wrap items-center gap-6 rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-xs font-medium text-gray-800">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    className="accent-[#D62828]"
                    checked={config.show_section}
                    onChange={(e) => setConfig((c) => ({ ...c, show_section: e.target.checked }))}
                  />
                  Show Community Voice section publicly
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    className="accent-[#D62828]"
                    checked={config.show_share_buttons}
                    onChange={(e) =>
                      setConfig((c) => ({ ...c, show_share_buttons: e.target.checked }))
                    }
                  />
                  Show social media share button on cards
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    className="accent-[#D62828]"
                    checked={config.show_photos}
                    onChange={(e) => setConfig((c) => ({ ...c, show_photos: e.target.checked }))}
                  />
                  Show portrait photos / initials
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700">
                    Layout Style
                  </label>
                  <SelectField
                    value={config.layout_style}
                    onChange={(e) =>
                      setConfig((c) => ({
                        ...c,
                        layout_style: e.target.value as CommunityVoiceConfig['layout_style'],
                      }))
                    }
                  >
                    <option value="grid">Grid Cards</option>
                    <option value="spotlight">Spotlight (First Voice Highlighted Wide)</option>
                    <option value="list">Single-Column Editorial List</option>
                  </SelectField>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700">
                    Desktop Columns
                  </label>
                  <SelectField
                    value={String(config.columns)}
                    disabled={config.layout_style === 'list'}
                    onChange={(e) =>
                      setConfig((c) => ({
                        ...c,
                        columns: Number(e.target.value) === 2 ? 2 : 3,
                      }))
                    }
                  >
                    <option value="3">3 Columns</option>
                    <option value="2">2 Columns</option>
                  </SelectField>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700">
                    Section Background Theme
                  </label>
                  <SelectField
                    value={config.card_theme}
                    onChange={(e) =>
                      setConfig((c) => ({
                        ...c,
                        card_theme: e.target.value as CommunityVoiceConfig['card_theme'],
                      }))
                    }
                  >
                    <option value="classic">Classic Soft Gray</option>
                    <option value="warm">Warm Ivory</option>
                    <option value="crimson">Soft Crimson Tint</option>
                  </SelectField>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700">
                    Eyebrow Label (English)
                  </label>
                  <Input
                    placeholder="Community Voice"
                    value={config.eyebrow_en}
                    onChange={(e) => setConfig((c) => ({ ...c, eyebrow_en: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700">
                    Eyebrow Label (Nepali)
                  </label>
                  <Input
                    placeholder="समुदायको आवाज"
                    value={config.eyebrow_ne}
                    onChange={(e) => setConfig((c) => ({ ...c, eyebrow_ne: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700">
                    Section Heading (English)
                  </label>
                  <Input
                    placeholder="What People Say About Us"
                    value={config.heading_en}
                    onChange={(e) => setConfig((c) => ({ ...c, heading_en: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700">
                    Section Heading (Nepali)
                  </label>
                  <Input
                    placeholder="लक्ष्मी ब्लड कनेक्ट्सबारे सकारात्मक विचारहरू"
                    value={config.heading_ne}
                    onChange={(e) => setConfig((c) => ({ ...c, heading_ne: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700">
                    Section Description (English)
                  </label>
                  <Textarea
                    rows={2}
                    placeholder="Positive words and encouragement shared about Laxmi Blood Connects."
                    value={config.subheading_en}
                    onChange={(e) => setConfig((c) => ({ ...c, subheading_en: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700">
                    Section Description (Nepali)
                  </label>
                  <Textarea
                    rows={2}
                    placeholder="लक्ष्मी ब्लड कनेक्ट्सको मानवीय सेवाबारे व्यक्त गरिएका सकारात्मक विचार र शुभेच्छाहरू।"
                    value={config.subheading_ne}
                    onChange={(e) => setConfig((c) => ({ ...c, subheading_ne: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700">
                    Empty State Title (English)
                  </label>
                  <Input
                    value={config.empty_title_en}
                    onChange={(e) => setConfig((c) => ({ ...c, empty_title_en: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700">
                    Empty State Title (Nepali)
                  </label>
                  <Input
                    value={config.empty_title_ne}
                    onChange={(e) => setConfig((c) => ({ ...c, empty_title_ne: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700">
                    Empty State Message (English)
                  </label>
                  <Input
                    value={config.empty_desc_en}
                    onChange={(e) => setConfig((c) => ({ ...c, empty_desc_en: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700">
                    Empty State Message (Nepali)
                  </label>
                  <Input
                    value={config.empty_desc_ne}
                    onChange={(e) => setConfig((c) => ({ ...c, empty_desc_ne: e.target.value }))}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-gray-100">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setConfig(DEFAULT_CONFIG)}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Defaults
                </Button>
                <Button type="submit" size="sm" disabled={savingConfig}>
                  <Save className="h-3.5 w-3.5" />
                  {savingConfig ? 'Saving...' : 'Save Section Settings'}
                </Button>
              </div>
            </form>
          </CardContent>
        )}
      </Card>

      {/* Add / Edit Form */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {editingId ? 'Edit Community Voice' : 'Add New Community Voice'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">
                  Full Name *
                </label>
                <Input
                  required
                  placeholder="e.g., Dr. Ramesh Sharma"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">
                  Role / Title (Optional)
                </label>
                <Input
                  placeholder="e.g., Actor, Doctor, Supporter"
                  value={form.role_title}
                  onChange={(e) => setForm((f) => ({ ...f, role_title: e.target.value }))}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">
                  Organization / Affiliation (Optional)
                </label>
                <Input
                  placeholder="e.g., Malangwa Municipality / Hospital"
                  value={form.organization}
                  onChange={(e) => setForm((f) => ({ ...f, organization: e.target.value }))}
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">
                Positive Comment / Message *
              </label>
              <Textarea
                required
                rows={4}
                placeholder="Write the exact quote or positive appreciation message shared about Laxmi Blood Connects..."
                value={form.quote}
                onChange={(e) => setForm((f) => ({ ...f, quote: e.target.value }))}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="block text-xs font-medium text-gray-700">
                  Portrait Photo (Upload or URL)
                </label>
                <div className="flex items-center gap-3">
                  {form.photo_url && isSafeImageUrl(form.photo_url) ? (
                    <img
                      src={form.photo_url}
                      alt={form.name || 'Preview'}
                      referrerPolicy="no-referrer"
                      className="h-12 w-12 rounded-full object-cover object-top border border-gray-200 shrink-0"
                    />
                  ) : (
                    <div className="h-12 w-12 rounded-full bg-red-50 border border-red-200 flex items-center justify-center text-xs font-bold text-[#A4161A] shrink-0">
                      {getInitials(form.name || 'CV')}
                    </div>
                  )}
                  <Input
                    placeholder="https://... or upload image"
                    value={form.photo_url}
                    onChange={(e) => setForm((f) => ({ ...f, photo_url: e.target.value }))}
                  />
                  <label className="inline-flex cursor-pointer shrink-0 items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold hover:bg-gray-50">
                    <Upload className="h-3.5 w-3.5 text-[#D62828]" />
                    <span>{uploading ? '...' : 'Upload'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      disabled={uploading}
                      onChange={handlePhotoUpload}
                    />
                  </label>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">
                  Social / Profile Link (Optional)
                </label>
                <Input
                  type="url"
                  placeholder="https://facebook.com/... or https://instagram.com/..."
                  value={form.profile_url}
                  onChange={(e) => setForm((f) => ({ ...f, profile_url: e.target.value }))}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-gray-100">
              <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-gray-700">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    className="accent-[#D62828]"
                    checked={form.is_published}
                    onChange={(e) => setForm((f) => ({ ...f, is_published: e.target.checked }))}
                  />
                  Visible on public portal
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    className="accent-[#D62828]"
                    checked={form.featured}
                    onChange={(e) => setForm((f) => ({ ...f, featured: e.target.checked }))}
                  />
                  Highlight as featured voice
                </label>
              </div>

              <div className="flex items-center gap-2">
                {editingId && (
                  <Button type="button" variant="outline" size="sm" onClick={() => resetForm()}>
                    Cancel
                  </Button>
                )}
                <Button type="submit" size="sm" disabled={saving || uploading}>
                  <Plus className="h-4 w-4" />
                  {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Add Community Voice'}
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Existing Entries */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Saved Voices ({voices.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {loading ? (
            <ListCardsSkeleton rows={3} />
          ) : filtered.length === 0 ? (
            <p className="text-sm text-gray-500 py-4 text-center">
              {search.trim()
                ? 'No Community Voice entries match your search.'
                : 'No Community Voice entries yet. Add your first voice above to display it on the public Reviews page.'}
            </p>
          ) : (
            filtered.map((item) => {
              const realIdx = voices.findIndex((v) => v.id === item.id);
              return (
                <div
                  key={item.id}
                  className={`rounded-xl border p-4 flex flex-col md:flex-row md:items-start justify-between gap-4 ${
                    item.is_published
                      ? item.featured
                        ? 'border-[#D62828]/35 bg-red-50/30'
                        : 'border-gray-200 bg-white'
                      : 'border-dashed border-gray-300 bg-gray-50 opacity-80'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    {item.photo_url && isSafeImageUrl(item.photo_url) ? (
                      <img
                        src={item.photo_url}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className="h-12 w-12 rounded-full object-cover object-top border border-gray-200 shrink-0"
                      />
                    ) : (
                      <div className="h-12 w-12 rounded-full bg-red-50 border border-red-200 flex items-center justify-center text-xs font-bold text-[#A4161A] shrink-0">
                        {getInitials(item.name)}
                      </div>
                    )}
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-sm text-[#252525]">{item.name}</p>
                        {item.featured && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                            <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                            Featured
                          </span>
                        )}
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            item.is_published
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-gray-200 text-gray-700'
                          }`}
                        >
                          {item.is_published ? 'Published' : 'Hidden'}
                        </span>
                      </div>
                      {(item.role_title || item.organization) && (
                        <p className="text-xs text-gray-600">
                          {[item.role_title, item.organization].filter(Boolean).join(' · ')}
                        </p>
                      )}
                      <p className="text-sm text-gray-800 leading-relaxed whitespace-pre-line">
                        &ldquo;{item.quote}&rdquo;
                      </p>
                      {item.profile_url && isSafeHttpUrl(item.profile_url) && (
                        <a
                          href={item.profile_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#0A66C2] hover:underline"
                        >
                          View Profile <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={saving || realIdx <= 0}
                      onClick={() => handleMove(realIdx, -1)}
                      aria-label="Move up"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={saving || realIdx === voices.length - 1}
                      onClick={() => handleMove(realIdx, 1)}
                      aria-label="Move down"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={saving}
                      onClick={() => handleTogglePublished(item)}
                      aria-label={item.is_published ? 'Hide voice' : 'Publish voice'}
                    >
                      {item.is_published ? (
                        <EyeOff className="h-4 w-4 text-gray-600" />
                      ) : (
                        <Eye className="h-4 w-4 text-emerald-700" />
                      )}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => handleEdit(item)}
                      aria-label={`Edit ${item.name}`}
                    >
                      <Pencil className="h-4 w-4 text-gray-700" />
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setDeleteTarget(item)}
                      aria-label={`Delete ${item.name}`}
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

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete Community Voice?"
        description={`This will permanently remove the Community Voice message from ${deleteTarget?.name || 'this person'}.`}
        confirmLabel="Delete"
        onConfirm={async () => {
          if (!deleteTarget) return;
          const nextList = voices.filter((v) => v.id !== deleteTarget.id);
          const saved = await persistVoices(nextList, 'Community Voice removed');
          if (saved) {
            if (editingId === deleteTarget.id) resetForm(saved.length);
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
}
