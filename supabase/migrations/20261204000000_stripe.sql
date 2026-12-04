-- Eventos do webhook do Stripe (cobrança em dólar do site em inglês).
-- Um registro por id de evento: o Stripe reenvia em caso de falha, e isso evita aplicar duas vezes.
-- Pagamento feito com um e-mail que ainda não tem conta fica com processed_at nulo e é aplicado no primeiro login.
-- A assinatura em si vive em subscriptions (mp_preapproval_id = 'stripe:<sub_...>'), como a da Kiwify.

create table if not exists stripe_events (
  event_id      text primary key,
  event_type    text not null,
  kind          text not null check (kind in ('paid', 'updated', 'deleted', 'ignored')),
  email         text,
  account_id    uuid references accounts(id) on delete set null,
  processed_at  timestamptz,
  data          jsonb not null,
  created_at    timestamptz not null default now()
);

create index if not exists stripe_events_pending_email_idx on stripe_events (email) where processed_at is null;
create index if not exists stripe_events_account_idx on stripe_events (account_id);

-- Sem políticas: só o servidor (conexão direta) lê e escreve.
alter table stripe_events enable row level security;
