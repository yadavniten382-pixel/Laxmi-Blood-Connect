-- ============================================================================
-- Laxmi Blood Connect (LBC) — Add Optional Blood Component Column
-- Migration: 021_add_blood_component_to_requests.sql
-- Safe & idempotent: adds optional blood_component column to blood_requests.
-- ============================================================================

ALTER TABLE public.blood_requests
  ADD COLUMN IF NOT EXISTS blood_component TEXT;

NOTIFY pgrst, 'reload schema';
