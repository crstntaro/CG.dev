-- ===========================================================
-- CG.dev Document System — Supabase schema + Row-Level Security
-- Run this once in: Supabase dashboard → SQL Editor → New query.
-- It is safe to re-run (idempotent).
-- ===========================================================

-- ---------- DOCUMENTS ----------
create table if not exists public.documents (
  id          text primary key,
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  type        text not null,
  doc         jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists documents_user_idx on public.documents (user_id, updated_at desc);

-- ---------- SETTINGS (one row per user) ----------
create table if not exists public.settings (
  user_id     uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  data        jsonb not null,
  updated_at  timestamptz not null default now()
);

-- ---------- ACTIVITY LOG ----------
create table if not exists public.activity_log (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  action      text not null,          -- create | edit | delete | duplicate | import | export
  doc_id      text,
  doc_number  text,
  doc_type    text,
  detail      text,
  created_at  timestamptz not null default now()
);
create index if not exists activity_user_idx on public.activity_log (user_id, created_at desc);

-- ===========================================================
-- ROW-LEVEL SECURITY
-- Without these policies, RLS-enabled tables deny ALL access.
-- Each policy restricts every operation to rows the caller owns.
-- ===========================================================
alter table public.documents    enable row level security;
alter table public.settings     enable row level security;
alter table public.activity_log enable row level security;

drop policy if exists "own_documents" on public.documents;
create policy "own_documents" on public.documents
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "own_settings" on public.settings;
create policy "own_settings" on public.settings
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "own_activity" on public.activity_log;
create policy "own_activity" on public.activity_log
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
