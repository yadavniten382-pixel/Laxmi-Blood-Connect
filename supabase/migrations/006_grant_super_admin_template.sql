-- ============================================================================
-- Laxmi Blood Connect (LBC) — Grant Super Admin Role to Existing Auth User
-- File: 006_grant_super_admin_template.sql
--
-- HOW TO USE:
-- 1. Open Supabase Dashboard -> SQL Editor -> New Query.
-- 2. Replace 'YOUR_ADMIN_EMAIL@example.com' below with the exact email you
--    created in Supabase Authentication -> Users.
-- 3. Click "Run".
-- 4. Sign in at /lbc/developer/login with that email and password.
-- ============================================================================

DO $$
DECLARE
  target_email TEXT := 'YOUR_ADMIN_EMAIL@example.com';
  target_user  RECORD;
BEGIN
  SELECT id, email, raw_user_meta_data
  INTO target_user
  FROM auth.users
  WHERE LOWER(email) = LOWER(target_email)
  LIMIT 1;

  IF target_user.id IS NULL THEN
    RAISE EXCEPTION 'No user found in auth.users with email: %. Create the user in Authentication -> Users first.', target_email;
  END IF;

  -- Ensure profile row exists (handles users created before trigger setup)
  INSERT INTO public.profiles (id, full_name, email, is_active)
  VALUES (
    target_user.id,
    COALESCE(NULLIF(target_user.raw_user_meta_data->>'full_name', ''), split_part(target_user.email, '@', 1)),
    target_user.email,
    TRUE
  )
  ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email,
        is_active = TRUE;

  -- Grant super_admin role
  INSERT INTO public.user_roles (user_id, role)
  VALUES (target_user.id, 'super_admin')
  ON CONFLICT (user_id) DO UPDATE
    SET role = 'super_admin',
        updated_at = NOW();
END $$;

-- Verify the assigned role
SELECT p.email, p.full_name, p.is_active, r.role, r.updated_at
FROM public.profiles p
JOIN public.user_roles r ON r.user_id = p.id
WHERE r.role IN ('super_admin', 'admin');
