-- ============================================================================
-- Laxmi Blood Connect (LBC) — Hero Slideshow & Photo Gallery (Image URL Only)
-- Migration: 007_hero_slides_and_gallery.sql
-- Run this once in your Supabase SQL Editor.
-- ============================================================================

-- 1. Hero Slideshow Table (stores image URL only — no base64/binary blobs)
CREATE TABLE IF NOT EXISTS public.hero_slides (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  image_url TEXT NOT NULL CHECK (image_url ~* '^(https?://|/)'),
  alt_text TEXT NOT NULL DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Photo Gallery Collection Table (stores image URL only — no base64/binary blobs)
CREATE TABLE IF NOT EXISTS public.gallery_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Community Drives',
  caption TEXT,
  image_url TEXT NOT NULL CHECK (image_url ~* '^(https?://|/)'),
  display_order INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Indexes
CREATE INDEX IF NOT EXISTS idx_hero_slides_active_order ON public.hero_slides(is_active, display_order);
CREATE INDEX IF NOT EXISTS idx_gallery_photos_pub_order ON public.gallery_photos(is_published, category, display_order);

-- 4. updated_at triggers (reuses public.set_updated_at from 001_initial_schema.sql)
DROP TRIGGER IF EXISTS trg_hero_slides_updated_at ON public.hero_slides;
CREATE TRIGGER trg_hero_slides_updated_at
  BEFORE UPDATE ON public.hero_slides
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_gallery_photos_updated_at ON public.gallery_photos;
CREATE TRIGGER trg_gallery_photos_updated_at
  BEFORE UPDATE ON public.gallery_photos
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5. Enable Row Level Security
ALTER TABLE public.hero_slides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gallery_photos ENABLE ROW LEVEL SECURITY;

-- Hero Slides Policies
DROP POLICY IF EXISTS "Public read active hero slides" ON public.hero_slides;
CREATE POLICY "Public read active hero slides"
  ON public.hero_slides FOR SELECT
  USING (is_active = TRUE OR public.is_admin());

DROP POLICY IF EXISTS "Admins manage hero slides" ON public.hero_slides;
CREATE POLICY "Admins manage hero slides"
  ON public.hero_slides FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Gallery Photos Policies
DROP POLICY IF EXISTS "Public read published gallery photos" ON public.gallery_photos;
CREATE POLICY "Public read published gallery photos"
  ON public.gallery_photos FOR SELECT
  USING (is_published = TRUE OR public.is_admin());

DROP POLICY IF EXISTS "Admins manage gallery photos" ON public.gallery_photos;
CREATE POLICY "Admins manage gallery photos"
  ON public.gallery_photos FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 6. Least-privilege Grants
GRANT SELECT ON public.hero_slides, public.gallery_photos TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.hero_slides, public.gallery_photos TO authenticated;

-- 7. Seed initial hero slideshow URLs only if table is currently empty
INSERT INTO public.hero_slides (image_url, alt_text, display_order, is_active)
SELECT v.image_url, v.alt_text, v.display_order, TRUE
FROM (VALUES
  ('/src/assets/images/hero_blood_donation_1797585672105.jpg', 'Voluntary blood donors and nurses at a Laxmi Blood Connect camp', 1),
  ('/src/assets/images/campaign_community_drive_1797585672551.jpg', 'University campus blood donation mobilization drive in Nepal', 2),
  ('/src/assets/images/hospital_blood_center_1797585672584.jpg', 'Modern hospital blood bank storage and cross-matching laboratory', 3),
  ('/src/assets/images/blog_blood_science_1797585674387.jpg', 'Clinical blood screening and diagnostic laboratory testing', 4)
) AS v(image_url, alt_text, display_order)
WHERE NOT EXISTS (SELECT 1 FROM public.hero_slides);

-- Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
