-- Contas, assinaturas, pagamentos e uso (cota) do Hedoseo.
-- O app acessa estas tabelas pelo servidor (DATABASE_URL), nunca pelo navegador.
-- accounts.id é o mesmo id do usuário do login (auth.users.id); a conta nasce no primeiro uso.

create extension if not exists pgcrypto;

create table if not exists accounts (
  id            uuid primary key default gen_random_uuid(),
  email         text not null unique,
  -- chave de API opcional (uso da API sem navegador), só o hash
  api_key_hash  text unique,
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

-- Sem políticas: com RLS ligado, a chave pública do navegador não lê nem altera nada daqui.
-- O servidor usa a conexão direta do Postgres, que não passa pelo RLS.
alter table accounts enable row level security;
alter table subscriptions enable row level security;
alter table payments enable row level security;
alter table usage enable row level security;
