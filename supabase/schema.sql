-- ============================================================================
-- KyanFocus · Supabase PostgreSQL Schema (2028 Xidian MEE Kaoyan)
-- Free-tier single-user / multi-device schema with strict RLS & Realtime lock
-- Tables (10):
--   1. study_phases      2. syllabus_units     3. daily_plans
--   4. tasks             5. focus_sessions     6. mistake_cards
--   7. violation_logs    8. daily_reviews      9. energy_logs
--  10. inbox_thoughts
-- ============================================================================

create extension if not exists "pgcrypto";

-- Shared updated_at trigger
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
-- 1. study_phases: 4 Kaoyan phases + administrative milestones
-- ----------------------------------------------------------------------------
create table if not exists public.study_phases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  code text not null check (code in ('foundation', 'intensive', 'past_papers', 'sprint')),
  name text not null,
  start_date date not null,
  end_date date not null,
  math_ratio_min numeric(4,3) not null default 0.400,
  daily_target_minutes integer not null check (daily_target_minutes > 0),
  milestones jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, code)
);

-- ----------------------------------------------------------------------------
-- 2. syllabus_units: Subject -> Textbook/Workbook Chapter -> Atomic Study Unit
-- ----------------------------------------------------------------------------
create table if not exists public.syllabus_units (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  unit_key text not null,
  subject text not null check (subject in ('math1', 'english1', 'mech841', 'politics')),
  phase_code text not null check (phase_code in ('foundation', 'intensive', 'past_papers', 'sprint')),
  book_title text not null,
  chapter_title text not null,
  unit_title text not null,
  tier text not null default 'core' check (tier in ('core', 'flexible')),
  estimated_minutes integer not null check (estimated_minutes > 0),
  recommended_slot text,
  order_index integer not null default 0,
  is_completed boolean not null default false,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, unit_key)
);

create index if not exists idx_syllabus_units_user_phase
  on public.syllabus_units (user_id, phase_code, subject, order_index);

-- ----------------------------------------------------------------------------
-- 3. daily_plans: Day-level snapshot (YYYY-MM-DD), 3-ring progress & guardrails
-- ----------------------------------------------------------------------------
create table if not exists public.daily_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_date date not null,
  phase_code text not null check (phase_code in ('foundation', 'intensive', 'past_papers', 'sprint')),
  overload_mode text not null default 'normal' check (overload_mode in ('normal', 'exam_week', 'full_lab')),
  math_target_minutes integer not null default 180,
  math_actual_minutes integer not null default 0,
  mech841_target_minutes integer not null default 60,
  mech841_actual_minutes integer not null default 0,
  english_target_minutes integer not null default 60,
  english_actual_minutes integer not null default 0,
  politics_target_minutes integer not null default 0,
  politics_actual_minutes integer not null default 0,
  vocab_checked_in boolean not null default false,
  due_mistakes_cleared boolean not null default false,
  passing_line_met boolean not null default false,
  has_red_flag boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, plan_date)
);

create index if not exists idx_daily_plans_user_date
  on public.daily_plans (user_id, plan_date desc);

-- ----------------------------------------------------------------------------
-- 4. tasks: Date-bound actionable items with tiering & rollover count
-- ----------------------------------------------------------------------------
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_date date not null,
  syllabus_unit_id uuid references public.syllabus_units(id) on delete set null,
  mistake_card_id uuid,
  subject text not null check (subject in ('math1', 'english1', 'mech841', 'politics')),
  tier text not null default 'core' check (tier in ('core', 'ebbinghaus', 'flexible')),
  title text not null,
  source_ref text,
  recommended_slot text,
  estimated_minutes integer not null check (estimated_minutes > 0),
  actual_minutes integer not null default 0,
  status text not null default 'pending' check (status in ('pending', 'in_progress', 'completed', 'deferred', 'skipped')),
  rollover_count integer not null default 0,
  sort_order integer not null default 0,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_tasks_user_date_status
  on public.tasks (user_id, plan_date, status, tier);

-- ----------------------------------------------------------------------------
-- 5. focus_sessions: Active timer & cross-device Realtime lock source of truth
-- ----------------------------------------------------------------------------
create table if not exists public.focus_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  task_id uuid references public.tasks(id) on delete set null,
  plan_date date not null,
  subject text not null check (subject in ('math1', 'english1', 'mech841', 'politics')),
  device_origin text not null check (device_origin in ('desktop_win', 'android')),
  mode text not null default 'standard' check (mode in ('standard', 'micro_start_10m', 'mock_exam')),
  planned_minutes integer not null check (planned_minutes > 0),
  actual_seconds integer not null default 0,
  status text not null default 'active' check (status in ('active', 'paused', 'completed', 'abandoned')),
  lock_phone boolean not null default true,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  interrupted boolean not null default false,
  abandon_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_focus_sessions_user_active
  on public.focus_sessions (user_id, status, started_at desc);

-- ----------------------------------------------------------------------------
-- 6. mistake_cards: Anki-Lite Ebbinghaus queue
-- ----------------------------------------------------------------------------
create table if not exists public.mistake_cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject text not null check (subject in ('math1', 'english1', 'mech841', 'politics')),
  book_ref text not null,
  page_no text,
  question_no text,
  image_url text,
  core_insight text not null default '',
  error_tags text[] not null default '{}',
  mastery_level text not null default 'forgot' check (mastery_level in ('forgot', 'fuzzy', 'mastered')),
  interval_step integer not null default 0,
  interval_days integer not null default 1,
  review_count integer not null default 0,
  last_reviewed_at timestamptz,
  next_review_date date not null,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_mistake_cards_user_due
  on public.mistake_cards (user_id, archived, next_review_date);

-- Add deferred FK from tasks.mistake_card_id -> mistake_cards.id
alter table public.tasks
  drop constraint if exists fk_tasks_mistake_card,
  add constraint fk_tasks_mistake_card
    foreign key (mistake_card_id) references public.mistake_cards(id) on delete set null;

-- ----------------------------------------------------------------------------
-- 7. violation_logs: Distraction window captures, cooldown abandonments & red marks
-- ----------------------------------------------------------------------------
create table if not exists public.violation_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  focus_session_id uuid references public.focus_sessions(id) on delete set null,
  plan_date date not null,
  device_origin text not null check (device_origin in ('desktop_win', 'android')),
  violation_type text not null check (violation_type in ('amber_warning_15s', 'fullscreen_block_30s', 'cooldown_abandon', 'streak_break')),
  process_name text,
  window_title text,
  duration_seconds integer not null default 0,
  abandon_reason text,
  permanent_red_mark boolean not null default false,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_violation_logs_user_date
  on public.violation_logs (user_id, plan_date desc, occurred_at desc);

-- ----------------------------------------------------------------------------
-- 8. daily_reviews: Evening reflections & weekly AI prompt snapshots
-- ----------------------------------------------------------------------------
create table if not exists public.daily_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  review_date date not null,
  review_type text not null default 'daily' check (review_type in ('daily', 'weekly')),
  summary_note text not null default '',
  blockers_note text not null default '',
  next_day_adjustment text not null default '',
  generated_prompt_md text,
  metrics_snapshot jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, review_date, review_type)
);

-- ----------------------------------------------------------------------------
-- 9. energy_logs: Daily sleep, energy score, caffeine & nap tags for local SQL peaks
-- ----------------------------------------------------------------------------
create table if not exists public.energy_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null,
  sleep_hours numeric(3,1) check (sleep_hours >= 0 and sleep_hours <= 24),
  sleep_quality smallint check (sleep_quality between 1 and 5),
  energy_score smallint check (energy_score between 1 and 5),
  had_coffee boolean not null default false,
  coffee_cups smallint not null default 0,
  nap_minutes integer not null default 0,
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, log_date)
);

-- ----------------------------------------------------------------------------
-- 10. inbox_thoughts: Silent Thought Dump during focus, surfaced on break
-- ----------------------------------------------------------------------------
create table if not exists public.inbox_thoughts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  focus_session_id uuid references public.focus_sessions(id) on delete set null,
  content text not null,
  status text not null default 'pending' check (status in ('pending', 'surfaced', 'done', 'dismissed')),
  captured_at timestamptz not null default now(),
  surfaced_at timestamptz,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_inbox_thoughts_user_status
  on public.inbox_thoughts (user_id, status, captured_at desc);

-- ----------------------------------------------------------------------------
-- 11. user_plan_profiles: Universal custom syllabus + bidirectional cross-device sync
--     Syncs imported custom plans (any university/major), custom subject names,
--     shelved ranges, overload dates, task completions, ring minutes & mistakes
--     between Windows 11 and Android in <1s via Supabase Realtime!
-- ----------------------------------------------------------------------------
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

-- ----------------------------------------------------------------------------
-- Triggers for updated_at
-- ----------------------------------------------------------------------------
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'study_phases', 'syllabus_units', 'daily_plans', 'tasks',
    'focus_sessions', 'mistake_cards', 'daily_reviews', 'energy_logs',
    'inbox_thoughts', 'user_plan_profiles'
  ]
  loop
    execute format('drop trigger if exists trg_%s_updated_at on public.%s', tbl, tbl);
    execute format(
      'create trigger trg_%s_updated_at before update on public.%s for each row execute function public.set_updated_at()',
      tbl, tbl
    );
  end loop;
end $$;

-- ----------------------------------------------------------------------------
-- Row Level Security (Strict single-owner isolation)
-- ----------------------------------------------------------------------------
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'study_phases', 'syllabus_units', 'daily_plans', 'tasks', 'focus_sessions',
    'mistake_cards', 'violation_logs', 'daily_reviews', 'energy_logs',
    'inbox_thoughts', 'user_plan_profiles'
  ]
  loop
    execute format('alter table public.%s enable row level security', tbl);
    execute format('drop policy if exists "owner_all_%s" on public.%s', tbl, tbl);
    execute format(
      'create policy "owner_all_%s" on public.%s for all using (auth.uid() = user_id) with check (auth.uid() = user_id)',
      tbl, tbl
    );
  end loop;
end $$;

-- ----------------------------------------------------------------------------
-- Supabase Realtime Publication (Instant cross-device focus lock & dashboard sync)
-- ----------------------------------------------------------------------------
do $$
declare
  tbl text;
begin
  foreach tbl in array array['focus_sessions', 'daily_plans', 'tasks', 'mistake_cards', 'inbox_thoughts', 'user_plan_profiles']
  loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = tbl
    ) then
      execute format('alter publication supabase_realtime add table public.%s', tbl);
    end if;
  end loop;
end $$;
