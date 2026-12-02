-- Eventos do webhook de vendas da Kiwify (checkout de Pix e cartão).
-- Um registro por pedido + tipo de evento: a Kiwify reenvia em caso de falha, e isso evita aplicar duas vezes.
-- Compra feita com um e-mail que ainda não tem conta fica com processed_at nulo e é aplicada no primeiro login.

create table if not exists kiwify_events (
  order_id                text not null,
  event_type              text not null,
  kind                    text not null check (kind in ('paid', 'refunded', 'chargeback', 'canceled', 'ignored')),
  email                   text,
  plan                    text check (plan in ('starter', 'pro', 'agency')),
  billing_interval        text check (billing_interval in ('month', 'year')),
  method                  text not null check (method in ('card', 'pix')),
  kiwify_subscription_id  text,
  amount_brl              numeric(10, 2),
  next_payment            timestamptz,
  account_id              uuid references accounts(id) on delete set null,
  processed_at            timestamptz,
  payload                 jsonb not null,
  created_at              timestamptz not null default now(),
  primary key (order_id, event_type)
);

create index if not exists kiwify_events_pending_email_idx on kiwify_events (email) where processed_at is null;
create index if not exists kiwify_events_account_idx on kiwify_events (account_id);

-- Sem políticas: só o servidor (conexão direta) lê e escreve.
alter table kiwify_events enable row level security;
