-- AI 求职助手 v1 数据层
-- 适用范围：登录 + 分析历史 + 用量配额，多简历、多岗位，简历仅保存提取文本
-- 说明：用户主键沿用 Supabase Auth 的 auth.users(id)，业务资料放 public.profiles

create extension if not exists pgcrypto;

-- 1. 用户资料（1:1 对应 auth.users）
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  avatar_url text,
  plan text not null default 'free' check (plan in ('free')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. 简历（仅保存提取文本，不保存原始 PDF）
create table if not exists public.resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  extracted_text text not null,
  char_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. 目标岗位描述
create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  company text,
  description_text text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. 分析结果
create table if not exists public.analyses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  resume_id uuid references public.resumes (id) on delete set null,
  job_id uuid references public.jobs (id) on delete set null,
  match_score integer not null check (match_score between 0 and 100),
  result jsonb not null,
  total_tokens integer not null default 0,
  status text not null default 'success' check (status in ('success', 'failed')),
  error_code text,
  created_at timestamptz not null default now()
);

-- 5. 用量记账
create table if not exists public.usage_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  analysis_id uuid references public.analyses (id) on delete cascade,
  event_type text not null default 'analysis',
  tokens_used integer not null default 0,
  created_at timestamptz not null default now()
);

-- 索引
create index if not exists resumes_user_created_idx
  on public.resumes (user_id, created_at desc);
create index if not exists jobs_user_created_idx
  on public.jobs (user_id, created_at desc);
create index if not exists analyses_user_created_idx
  on public.analyses (user_id, created_at desc);
create index if not exists analyses_resume_idx
  on public.analyses (resume_id);
create index if not exists analyses_job_idx
  on public.analyses (job_id);
create index if not exists usage_events_user_created_idx
  on public.usage_events (user_id, created_at desc);
create index if not exists usage_events_analysis_idx
  on public.usage_events (analysis_id);

-- Data API 授权：公开 schema 中只给业务角色必要权限，同时启用 RLS
grant usage on schema public to anon, authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.resumes to authenticated;
grant select, insert, update, delete on public.jobs to authenticated;
grant select on public.analyses to authenticated;
grant select on public.usage_events to authenticated;

-- RLS：用户只能访问自己的数据
alter table public.profiles enable row level security;
alter table public.resumes enable row level security;
alter table public.jobs enable row level security;
alter table public.analyses enable row level security;
alter table public.usage_events enable row level security;

create policy "profiles_select_own" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));

create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "resumes_select_own" on public.resumes
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy "resumes_insert_own" on public.resumes
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "resumes_update_own" on public.resumes
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "resumes_delete_own" on public.resumes
  for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "jobs_select_own" on public.jobs
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy "jobs_insert_own" on public.jobs
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "jobs_update_own" on public.jobs
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "jobs_delete_own" on public.jobs
  for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "analyses_select_own" on public.analyses
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy "usage_events_select_own" on public.usage_events
  for select to authenticated
  using (user_id = (select auth.uid()));

-- 分析与用量记录由 Next.js 服务端使用 service_role 写入，
-- 因此不为 authenticated 角色开放 insert/update/delete 策略。
