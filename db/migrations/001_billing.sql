-- Contas, assinaturas, pagamentos e uso (cota) do Hedoseo.
-- Rodar uma vez no Postgres (Supabase, Neon, etc.): psql "$DATABASE_URL" -f db/migrations/001_billing.sql

create extension if not exists pgcrypto;

create table if not exists accounts (
  id            uuid primary key default gen_random_uuid(),
  email         text not null unique,
  api_key_hash  text not null unique,
  created_at    timestamptz not null default now()
);

create table if not exists subscriptions (
  id                  uuid primary key default gen_random_uuid(),
  account_id          uuid not null references accounts(id) on delete cascade,
  plan                text not null check (plan in ('pro', 'agency')),
  method              text not null check (method in ('card', 'pix')),
  status              text not null default 'pending' check (status in ('pending', 'active', 'paused', 'cancelled')),
  mp_preapproval_id   text unique,
  current_period_end  timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index if not exists subscriptions_account_idx on subscriptions (account_id);

create table if not exists payments (
  mp_payment_id    text primary key,
  account_id       uuid not null references accounts(id) on delete cascade,
  subscription_id  uuid references subscriptions(id) on delete set null,
  plan             text not null,
  method           text not null,
  status           text not null,
  amount_brl       numeric(10, 2) not null,
  approved_at      timestamptz,
  updated_at       timestamptz not null default now()
);

-- subject = 'acc:<uuid>' ou 'ip:<hash>'; period = 'YYYY-MM' (America/Sao_Paulo)
create table if not exists usage (
  subject  text not null,
  period   text not null,
  audits   integer not null default 0 check (audits >= 0),
  domains  text[] not null default '{}',
  primary key (subject, period)
);
