# Laxmi Blood Connect (LBC) — Full-Stack Humanitarian & Blood Donation Platform

A production-oriented blood donation registry, hospital/blood bank/ambulance locator, campaign manager, editorial blog platform, and manual QR-verified fundraising & beneficiary assistance system built with **React, Vite, TypeScript, Tailwind CSS, shadcn/ui, Leaflet/OpenStreetMap, Recharts, React Hook Form + Zod, and Supabase**.

---

## Key Features

- **Zero Paid APIs**: Uses OpenStreetMap + Leaflet for interactive maps, manual QR/bank receipt verification instead of paid payment gateways, and Supabase Free Tier (PostgreSQL, Auth, Storage).
- **Public Portal**:
  - Dynamic Homepage (Emergency announcement bar, Hero, Mission & Vision, Live stats, Featured donors, Campaigns, Beneficiaries, Blogs, Team, Partners, Contact, and Feedback form below the footer).
  - Searchable Voluntary Donor Directory with blood group, availability, and Province → District → Municipality filters, plus donor privacy controls and medical eligibility notices.
  - Blood Request submission and verified active requests board.
  - Hospitals & Blood Banks Directory + Ambulance Directory with interactive Leaflet + OpenStreetMap maps and direct emergency calling.
  - Categorized Campaigns (Ongoing, Upcoming, Completed) with galleries and verified unit counts.
  - Sanitized Rich-Text Health Blogs with submission & editorial approval workflow.
  - Two Fundraising Modules: Organization QR Donations (with manual admin verification) and Beneficiary Financial Assistance (with private medical document buckets and public progress bars).
- **User Dashboard (`/dashboard`)**: Personal profile, donor application status, blood requests, blogs, donation receipts, beneficiary applications, feedback, notifications, and password settings.
- **Complete 18-Module Admin Portal (`/admin`)**: Role-protected console covering Users, Donors, Blood Requests, Hospitals, Blood Banks, Ambulances, Campaigns, Blogs, Receipt Verifications, Beneficiaries, Partners, Team, Feedback, CMS Content, Organization QR, Recharts Reports + CSV Export, Nepal Location Hierarchy Management, and Audit Logs.

---

## Supabase Setup Instructions

1. Create a free project at [supabase.com](https://supabase.com).
2. Run the SQL migrations in order via the Supabase SQL Editor (or `supabase db push`):
   - `supabase/migrations/001_initial_schema.sql`
   - `supabase/migrations/002_rls_policies.sql`
   - `supabase/migrations/003_storage_buckets.sql`
   - `supabase/migrations/004_seed_nepal_locations_and_defaults.sql`
3. Verify the 10 Storage Buckets created by `003_storage_buckets.sql`:
   - **Public**: `profile-images`, `donor-images`, `organization-logos`, `campaign-images`, `blog-images`, `team-images`, `beneficiary-images`, `organization-qr`
   - **Private**: `donation-receipts`, `beneficiary-documents`
4. Promote your first Super Admin user in Supabase SQL Editor after signing up:
   ```sql
   UPDATE public.user_roles
   SET role = 'super_admin'
   WHERE user_id = (SELECT id FROM auth.users WHERE email = 'your-admin@example.com');
   ```
5. Set environment variables in `.env` (or Vercel Project Settings):
   ```env
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
   ```

> **Local Preview Mode**: When `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are not yet configured, `server.ts` provides a built-in Express API with `scrypt` password hashing, HMAC Bearer sessions, local file storage, and a one-time **Claim First Super Admin Account** flow on `/login`.

---

## Local Development

```bash
npm install
npm run dev
```

Runs on `http://localhost:3000`.

---

## Vercel Deployment Instructions

1. Push the repository to GitHub/GitLab.
2. Import the project in Vercel:
   - **Framework Preset**: Vite
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
3. Add Environment Variables in Vercel:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. `vercel.json` is pre-configured with SPA route rewrites (`/(.*) -> /index.html`) and security headers.
