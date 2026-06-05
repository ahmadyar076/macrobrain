-- ============================================================================
-- MacroBrain — Add raw body metrics to profiles
-- Migration: 0002_profile_metrics
--
-- Lets users store/edit their starting metrics so targets can be recalculated
-- later. Run in: Supabase Dashboard → SQL Editor. Idempotent.
-- ============================================================================

alter table public.profiles
  add column if not exists weight_kg numeric check (weight_kg is null or weight_kg > 0),
  add column if not exists height_cm numeric check (height_cm is null or height_cm > 0),
  add column if not exists age       integer check (age is null or (age > 0 and age < 150)),
  add column if not exists sex       text    check (sex is null or sex in ('male', 'female'));
