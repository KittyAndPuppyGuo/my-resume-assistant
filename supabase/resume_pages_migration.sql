-- AI 求职助手 2.0：在线简历页
-- 可重复执行。应用的私有接口使用服务端连接并始终按 user_id 限定数据；
-- 以下 RLS 为通过 Supabase Data API 访问时提供第二层防护。

alter table public.profiles
  add column if not exists username text;

alter table public.profiles
  add column if not exists username_changed_at timestamptz;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'profiles_username_format'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_username_format
      check (
        username is null
        or (
          username = lower(username)
          and username ~ '^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$'
          and username not like '%--%'
        )
      );
  end if;
end $$;

create unique index if not exists profiles_username_unique_idx
  on public.profiles (username)
  where username is not null;

create table if not exists public.resume_pages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null default '未命名主页',
  slug text not null default 'home',
  state text not null default 'active'
    check (state in ('active', 'archived')),
  source_kind text not null
    check (source_kind in ('pdf', 'analysis')),
  source_resume_id uuid references public.resumes (id) on delete set null,
  source_analysis_id uuid references public.analyses (id) on delete set null,
  draft_content jsonb not null default '{}'::jsonb,
  schema_version integer not null default 1,
  revision integer not null default 1 check (revision > 0),
  theme_key text not null default 'clean-pro'
    check (theme_key in ('clean-pro', 'product-home', 'creative-portfolio', 'enterprise-tech')),
  theme_config jsonb not null default '{}'::jsonb,
  generation_status text not null default 'idle'
    check (generation_status in ('idle', 'generating', 'succeeded', 'failed')),
  generation_error text,
  generation_started_at timestamptz,
  last_generated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  constraint resume_pages_slug_format
    check (slug = lower(slug) and slug ~ '^[a-z0-9](?:[a-z0-9-]{0,46}[a-z0-9])?$'),
  constraint resume_pages_user_slug_unique unique (user_id, slug)
);

create index if not exists resume_pages_user_updated_idx
  on public.resume_pages (user_id, updated_at desc);

create index if not exists resume_pages_source_resume_idx
  on public.resume_pages (source_resume_id)
  where source_resume_id is not null;

create index if not exists resume_pages_source_analysis_idx
  on public.resume_pages (source_analysis_id)
  where source_analysis_id is not null;

create table if not exists public.resume_page_publications (
  page_id uuid primary key references public.resume_pages (id) on delete cascade,
  source_revision integer not null check (source_revision > 0),
  content jsonb not null,
  schema_version integer not null default 1,
  theme_key text not null
    check (theme_key in ('clean-pro', 'product-home', 'creative-portfolio', 'enterprise-tech')),
  theme_config jsonb not null default '{}'::jsonb,
  seo jsonb not null default '{}'::jsonb,
  is_indexable boolean not null default true,
  published_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists resume_page_publications_published_idx
  on public.resume_page_publications (published_at desc);

alter table public.usage_events
  add column if not exists resume_page_id uuid
  references public.resume_pages (id) on delete set null;

alter table public.usage_events
  add column if not exists metadata jsonb not null default '{}'::jsonb;

create index if not exists usage_events_resume_page_idx
  on public.usage_events (resume_page_id)
  where resume_page_id is not null;

alter table public.resume_pages enable row level security;
alter table public.resume_page_publications enable row level security;

grant select, insert, update, delete on public.resume_pages to authenticated;
grant select on public.resume_page_publications to authenticated;

revoke all on public.resume_pages from anon;
revoke all on public.resume_page_publications from anon;

drop policy if exists "resume_pages_select_own" on public.resume_pages;
create policy "resume_pages_select_own"
  on public.resume_pages
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "resume_pages_insert_own" on public.resume_pages;
create policy "resume_pages_insert_own"
  on public.resume_pages
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "resume_pages_update_own" on public.resume_pages;
create policy "resume_pages_update_own"
  on public.resume_pages
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "resume_pages_delete_own" on public.resume_pages;
create policy "resume_pages_delete_own"
  on public.resume_pages
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "resume_page_publications_select_own" on public.resume_page_publications;
create policy "resume_page_publications_select_own"
  on public.resume_page_publications
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.resume_pages p
      where p.id = resume_page_publications.page_id
        and p.user_id = (select auth.uid())
    )
  );
