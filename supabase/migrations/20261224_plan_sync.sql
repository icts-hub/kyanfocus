-- KyanFocus Migration: Add universal plan import & cross-device sync table (`user_plan_profiles`)
-- Safe to run on an existing Supabase project that already imported supabase/schema.sql.

create table if not exists public.user_plan_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan_id text not null default 'xidian-841-2028',
  plan_name text not null default '西电机电 2028 · 841 机械原理',
  target_university text not null default '西安电子科技大学',
  target_school text not null default '机电工程学院',
  start_date date not null default '2026-12-24',
  exam_date date not null default '2027-12-20',
  syllabus_json jsonb not null,
  shelved_ranges jsonb not null default '[]'::jsonb,
  overload_dates jsonb not null default '{}'::jsonb,
  completed_task_ids jsonb not null default '{}'::jsonb,
  actual_minutes_by_date jsonb not null default '{}'::jsonb,
  mistakes_snapshot jsonb not null default '[]'::jsonb,
  updated_by text not null default 'desktop_win' check (updated_by in ('desktop_win', 'android')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_user_plan_profiles_updated_at on public.user_plan_profiles;
create trigger trg_user_plan_profiles_updated_at
  before update on public.user_plan_profiles
  for each row execute function public.set_updated_at();

alter table public.user_plan_profiles enable row level security;
drop policy if exists "owner_all_user_plan_profiles" on public.user_plan_profiles;
create policy "owner_all_user_plan_profiles"
  on public.user_plan_profiles
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'user_plan_profiles'
  ) then
    alter publication supabase_realtime add table public.user_plan_profiles;
  end if;
end $$;
