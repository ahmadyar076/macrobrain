-- ============================================================================
-- MacroBrain — Initial schema: profiles, food_logs (+ RLS)
-- Migration: 0001_init_schema
--
-- How to run:  Supabase Dashboard → SQL Editor → New query → paste → Run
-- Idempotent:  safe to run more than once.
-- ============================================================================

-- gen_random_uuid()
create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- Helper: keep updated_at fresh on every UPDATE
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- Table: profiles
--   One row per auth user — holds the goal + the calculated macro targets.
--   goal_type / targets are nullable so a stub row can exist before the user
--   finishes onboarding (we treat "goal_type IS NULL" as "needs onboarding").
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id              uuid        primary key references auth.users (id) on delete cascade,
  goal_type       text        check (goal_type is null or goal_type in ('fat_loss', 'muscle_building')),
  target_calories integer     check (target_calories is null or target_calories >= 0),
  target_protein  integer     check (target_protein  is null or target_protein  >= 0),
  target_carbs    integer     check (target_carbs    is null or target_carbs    >= 0),
  target_fat      integer     check (target_fat      is null or target_fat      >= 0),
  updated_at      timestamptz not null default now()
);

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Table: food_logs
--   One row per logged food item, with the exact consumption timestamp.
-- ----------------------------------------------------------------------------
create table if not exists public.food_logs (
  id          uuid        primary key default gen_random_uuid(),
  user_id     uuid        not null default auth.uid() references public.profiles (id) on delete cascade,
  food_name   text        not null,
  calories    numeric     not null default 0 check (calories  >= 0),
  protein_g   numeric     not null default 0 check (protein_g >= 0),
  carbs_g     numeric     not null default 0 check (carbs_g   >= 0),
  fat_g       numeric     not null default 0 check (fat_g     >= 0),
  meal_type   text        not null check (meal_type in ('breakfast', 'lunch', 'dinner', 'snack')),
  consumed_at timestamptz not null default now()
);

-- Fast "today's logs" + history/timeline queries (Phases 2 & 4)
create index if not exists food_logs_user_consumed_idx
  on public.food_logs (user_id, consumed_at desc);

-- ----------------------------------------------------------------------------
-- Auto-create a profile stub when a new auth user signs up.
-- Runs as SECURITY DEFINER so it can insert past RLS.
-- ----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id)
  values (new.id)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- Row Level Security — users may only touch their own data
-- ----------------------------------------------------------------------------
alter table public.profiles  enable row level security;
alter table public.food_logs enable row level security;

-- profiles
drop policy if exists "Profiles are viewable by owner"  on public.profiles;
drop policy if exists "Profiles are insertable by owner" on public.profiles;
drop policy if exists "Profiles are updatable by owner"  on public.profiles;

create policy "Profiles are viewable by owner"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Profiles are insertable by owner"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Profiles are updatable by owner"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- food_logs
drop policy if exists "Food logs are viewable by owner"  on public.food_logs;
drop policy if exists "Food logs are insertable by owner" on public.food_logs;
drop policy if exists "Food logs are updatable by owner"  on public.food_logs;
drop policy if exists "Food logs are deletable by owner"  on public.food_logs;

create policy "Food logs are viewable by owner"
  on public.food_logs for select
  using (auth.uid() = user_id);

create policy "Food logs are insertable by owner"
  on public.food_logs for insert
  with check (auth.uid() = user_id);

create policy "Food logs are updatable by owner"
  on public.food_logs for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Food logs are deletable by owner"
  on public.food_logs for delete
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- Grants (RLS above still governs which rows are visible/writable)
-- ----------------------------------------------------------------------------
grant select, insert, update          on public.profiles  to authenticated;
grant select, insert, update, delete  on public.food_logs to authenticated;
