import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, PenSquare, Search, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent } from '@/src/components/ui/card';
import { Input, SelectField, Textarea } from '@/src/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/src/components/ui/dialog';
import { useAuth } from '@/src/context/AuthContext';
import { lbcApi, uploadFileToStorage } from '@/src/services/api';
import { formatDate, sanitizeHtml } from '@/src/lib/utils';
import { blogSubmissionSchema } from '@/src/lib/validation';
import type { BlogCategory, BlogPost } from '@/src/types/lbc';

const BASIC_CATEGORY_SLUGS = new Set([
  'blood-donation',
  'health-wellness',
  'emergency-safety',
  'community-stories',
  'awareness-education',
  'campaign-updates',
  'other',
]);

function isOtherCategory(cat?: BlogCategory) {
  if (!cat) return false;
  return cat.slug?.toLowerCase() === 'other' || cat.name?.trim().toLowerCase() === 'other';
}

export function BlogsPage() {
  const { user, loading: authLoading } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [blogs, setBlogs] = useState<BlogPost[]>([]);
  const [categories, setCategories] = useState<BlogCategory[]>([]);
  const [selectedCat, setSelectedCat] = useState('');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [coverUrl, setCoverUrl] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await lbcApi.getBlogs({});
      setBlogs(res.blogs);
      setCategories(res.categories);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!authLoading && user && searchParams.get('submit') === '1') {
      setSubmitOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete('submit');
      setSearchParams(next, { replace: true });
    }
  }, [authLoading, user, searchParams, setSearchParams]);

  const dropdownCategories = useMemo(() => {
    const basic = categories.filter(
      (c) => BASIC_CATEGORY_SLUGS.has((c.slug || '').toLowerCase()) || isOtherCategory(c)
    );
    const list = basic.length > 0 ? basic : categories;
    const withoutOther = list.filter((c) => !isOtherCategory(c));
    const other = list.find((c) => isOtherCategory(c));
    if (other) return [...withoutOther, other];
    return [...withoutOther, { id: '__other__', name: 'Other', slug: 'other' }];
  }, [categories]);

  const filteredBlogs = useMemo(() => {
    let list = blogs;
    if (selectedCat) {
      if (selectedCat === '__other__') {
        list = list.filter((b) => Boolean(b.custom_category) || b.category_name?.toLowerCase() === 'other');
      } else {
        const picked = dropdownCategories.find((c) => c.id === selectedCat);
        list = list.filter(
          (b) =>
            b.category_id === selectedCat ||
            (isOtherCategory(picked) && Boolean(b.custom_category))
        );
      }
    }
    const needle = q.trim().toLowerCase();
    if (needle) {
      list = list.filter((b) => {
        const plain = String(b.content_html || '').replace(/<[^>]+>/g, ' ').toLowerCase();
        return (
          String(b.title || '').toLowerCase().includes(needle) ||
          String(b.excerpt || '').toLowerCase().includes(needle) ||
          String(b.author_name || '').toLowerCase().includes(needle) ||
          String(b.category_name || '').toLowerCase().includes(needle) ||
          String(b.custom_category || '').toLowerCase().includes(needle) ||
          plain.includes(needle)
        );
      });
    }
    return list;
  }, [blogs, selectedCat, q, dropdownCategories]);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(blogSubmissionSchema),
    defaultValues: {
      title: '',
      category_id: '',
      custom_category: '',
      excerpt: '',
      content_html: '<p>Write your health guide or community story here...</p>',
    },
  });

  const currentHtml = watch('content_html') || '';
  const watchedCatId = watch('category_id') || '';
  const pickedFormCat = dropdownCategories.find((c) => c.id === watchedCatId);
  const showCustomCategory = isOtherCategory(pickedFormCat) || watchedCatId === '__other__';

  const insertTag = (snippet: string) => {
    setValue('content_html', `${currentHtml}\n${snippet}`, { shouldValidate: true });
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await uploadFileToStorage('blog-images', file);
      setCoverUrl(url);
      toast.success('Cover image uploaded');
    } catch (err: any) {
      toast.error(err.message || 'Upload failed');
    }
  };

  const onSubmitBlog = async (values: any) => {
    if (!user) {
      toast.error('Please sign in before submitting an article.');
      setSubmitOpen(false);
      return;
    }
    const customCat = showCustomCategory ? String(values.custom_category || '').trim() : '';
    if (showCustomCategory && !customCat) {
      toast.error('Please enter your custom category / topic name.');
      return;
    }
    try {
      const resolvedCatId =
        values.category_id === '__other__'
          ? categories.find((c) => isOtherCategory(c))?.id || categories[0]?.id || ''
          : values.category_id;
      await lbcApi.submitBlog({
        ...values,
        category_id: resolvedCatId,
        custom_category: customCat || undefined,
        cover_image: coverUrl,
        status: 'pending',
      });
      toast.success('Article submitted! An administrator will review it before publishing.');
      reset();
      setCoverUrl('');
      setSubmitOpen(false);
    } catch (err: any) {
      toast.error(err.message || 'Failed to submit article');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#252525]">
            Health & Community Blogs
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            Educational articles on blood science, emergency readiness, and donor stories.
          </p>
        </div>

        {user ? (
          <Button onClick={() => setSubmitOpen(true)}>
            <PenSquare className="h-4 w-4" />
            Submit an Article
          </Button>
        ) : (
          <Button asChild variant="outline">
            <Link to="/login?next=%2Fblogs%3Fsubmit%3D1">Sign In to Submit Article</Link>
          </Button>
        )}
      </div>

      {/* Category Dropdown & Keyword Search */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="flex items-center gap-2 sm:w-64">
          <SelectField
            aria-label="Filter blogs by category"
            value={selectedCat}
            onChange={(e) => setSelectedCat(e.target.value)}
          >
            <option value="">All Categories</option>
            {dropdownCategories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </SelectField>
        </div>

        <div className="flex gap-2 flex-1 sm:max-w-md justify-end">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-gray-400 absolute left-3 top-3" />
            <Input
              className="pl-9 w-full"
              placeholder="Search by keyword, topic, author..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && load()}
            />
          </div>
          <Button variant="outline" type="button" onClick={load}>
            Search
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-64 rounded-xl bg-gray-200 animate-pulse" />
          ))}
        </div>
      ) : filteredBlogs.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-gray-600">
            No published articles match your search or category.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {filteredBlogs.map((blog) => (
            <Card key={blog.id} className="overflow-hidden flex flex-col">
              {blog.cover_image && (
                <div className="h-44 bg-gray-100 border-b border-gray-200">
                  <img
                    src={blog.cover_image}
                    alt={blog.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
              )}
              <CardContent className="pt-5 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <p className="text-xs text-gray-500">
                    {blog.custom_category || blog.category_name} · {formatDate(blog.published_at || blog.created_at)}
                  </p>
                  <h2 className="font-display text-lg font-bold text-[#252525] leading-snug">{blog.title}</h2>
                  <p className="text-sm text-gray-600 line-clamp-3">{blog.excerpt}</p>
                </div>
                <div className="pt-3 border-t border-gray-100 flex items-center justify-between text-xs">
                  <span className="text-gray-500">By {blog.author_name}</span>
                  <Link to={`/blogs/${blog.slug}`} className="font-semibold text-[#D62828] hover:underline">
                    Read Article
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Submit Blog Modal */}
      <Dialog open={submitOpen} onOpenChange={setSubmitOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Submit a Community or Medical Article</DialogTitle>
            <DialogDescription>
              Submissions are saved with pending status and reviewed by LBC Nepal editors before publication. Content is automatically sanitized.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit(onSubmitBlog)} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Article Title *</label>
              <Input placeholder="Enter clear headline" {...register('title')} />
              {errors.title && <p className="mt-1 text-xs text-[#A4161A]">{String(errors.title.message)}</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Category *</label>
                <SelectField {...register('category_id')}>
                  <option value="">Select category</option>
                  {dropdownCategories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </SelectField>
                {errors.category_id && <p className="mt-1 text-xs text-[#A4161A]">{String(errors.category_id.message)}</p>}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Cover Image</label>
                <label className="flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-gray-300 px-3 text-xs text-gray-600 hover:bg-gray-50">
                  <Upload className="h-4 w-4 text-[#D62828]" />
                  <span>{coverUrl ? 'Cover Uploaded' : 'Upload Cover Photo'}</span>
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleCoverUpload} />
                </label>
              </div>
            </div>

            {showCustomCategory && (
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Custom Category / Topic *</label>
                <Input
                  placeholder="Write your own category or topic (e.g., Nutrition, Mental Health)"
                  {...register('custom_category')}
                />
                {errors.custom_category && <p className="mt-1 text-xs text-[#A4161A]">{String(errors.custom_category.message)}</p>}
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Short Excerpt *</label>
              <Input placeholder="One or two sentence summary..." {...register('excerpt')} />
              {errors.excerpt && <p className="mt-1 text-xs text-[#A4161A]">{String(errors.excerpt.message)}</p>}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-gray-700">Rich Text Content *</label>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => insertTag('<h2>Section Heading</h2>')} className="px-2 py-0.5 text-xs border border-gray-200 rounded hover:bg-gray-50 cursor-pointer">H2</button>
                  <button type="button" onClick={() => insertTag('<p><strong>Bold note:</strong> </p>')} className="px-2 py-0.5 text-xs border border-gray-200 rounded hover:bg-gray-50 cursor-pointer">Bold</button>
                  <button type="button" onClick={() => insertTag('<ul><li>Point one</li><li>Point two</li></ul>')} className="px-2 py-0.5 text-xs border border-gray-200 rounded hover:bg-gray-50 cursor-pointer">List</button>
                  <button type="button" onClick={() => insertTag('<blockquote>Highlighted quote</blockquote>')} className="px-2 py-0.5 text-xs border border-gray-200 rounded hover:bg-gray-50 cursor-pointer">Quote</button>
                </div>
              </div>
              <Textarea rows={7} {...register('content_html')} />
              {errors.content_html && <p className="mt-1 text-xs text-[#A4161A]">{String(errors.content_html.message)}</p>}
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setSubmitOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Submitting...' : 'Submit for Review'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function BlogDetailPage() {
  const { slug } = useParams();
  const [blog, setBlog] = useState<BlogPost | null>(null);
  const [related, setRelated] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    lbcApi
      .getBlogBySlug(slug)
      .then((res) => {
        setBlog(res.blog);
        setRelated(res.related);
      })
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return <div className="mx-auto max-w-4xl px-4 py-12 h-80 bg-gray-200 rounded-xl animate-pulse my-8" />;
  }

  if (!blog) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center space-y-4">
        <p className="text-lg font-semibold">Article not found</p>
        <Button asChild variant="outline">
          <Link to="/blogs">Back to Blogs</Link>
        </Button>
      </div>
    );
  }

  const safeHtml = sanitizeHtml(blog.content_html);

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-10 space-y-10">
      <Link to="/blogs" className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-600 hover:text-[#D62828]">
        <ArrowLeft className="h-4 w-4" />
        Back to Articles
      </Link>

      <article className="rounded-2xl border border-gray-200 bg-white overflow-hidden">
        {blog.cover_image && (
          <div className="h-72 sm:h-96 bg-gray-100 border-b border-gray-200">
            <img
              src={blog.cover_image}
              alt={blog.title}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
        )}
        <div className="p-6 sm:p-10 space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#D62828]">
              {blog.category_name} · {formatDate(blog.published_at || blog.created_at)} · By {blog.author_name}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#252525] leading-tight">
              {blog.title}
            </h1>
          </div>

          <div className="lbc-prose" dangerouslySetInnerHTML={{ __html: safeHtml }} />
        </div>
      </article>

      {related.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-[#252525]">Related Articles</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {related.map((rel) => (
              <Card key={rel.id}>
                <CardContent className="pt-5 space-y-2">
                  <p className="text-xs text-gray-500">{rel.category_name}</p>
                  <h3 className="font-semibold text-[#252525] line-clamp-2">{rel.title}</h3>
                  <Link to={`/blogs/${rel.slug}`} className="text-xs font-semibold text-[#D62828] hover:underline">
                    Read Article
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
