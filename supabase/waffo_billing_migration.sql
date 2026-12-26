-- Waffo Pancake subscription billing and entitlement storage.
-- Apply after profiles/resumes/analyses tables exist.

create table if not exists public.waffo_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  environment text not null check (environment in ('test', 'prod')),
  store_id text not null,
  product_id text,
  order_id text not null,
  status text not null check (
    status in (
      'active',
      'trialing',
      'canceling',
      'canceled',
      'past_due',
      'incomplete',
      'expired'
    )
  ),
  buyer_email text,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  canceled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint waffo_subscriptions_order_unique
    unique (environment, store_id, order_id)
);

create index if not exists waffo_subscriptions_user_env_idx
  on public.waffo_subscriptions (user_id, environment, status);

create table if not exists public.waffo_webhook_events (
  id uuid primary key default gen_random_uuid(),
  environment text not null check (environment in ('test', 'prod')),
  store_id text not null,
  event_type text not null,
  event_id text not null,
  payload jsonb not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz not null default now(),
  constraint waffo_webhook_events_idempotency_unique
    unique (environment, store_id, event_type, event_id)
);

create index if not exists waffo_webhook_events_received_idx
  on public.waffo_webhook_events (received_at desc);

alter table public.profiles
  drop constraint if exists profiles_plan_check;

alter table public.profiles
  add constraint profiles_plan_check
  check (plan in ('free', 'pro'));

alter table public.waffo_subscriptions enable row level security;
alter table public.waffo_webhook_events enable row level security;

revoke all on public.waffo_subscriptions from anon;
revoke all on public.waffo_webhook_events from anon, authenticated;
grant select on public.waffo_subscriptions to authenticated;

drop policy if exists "waffo_subscriptions_select_own"
  on public.waffo_subscriptions;
create policy "waffo_subscriptions_select_own"
  on public.waffo_subscriptions
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- Plan is server-managed entitlement state and must not be writable by clients.
revoke update on public.profiles from authenticated;
