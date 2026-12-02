-- Eventos do funil para o painel /admin/metrics (02/12/2026).
-- Só o servidor grava e lê (DATABASE_URL). Não guarda IP nem e-mail.

create table if not exists funnel_events (
  id          bigint generated always as identity primary key,
  -- 'audit_free' | 'audit' | 'unlock_click' | 'checkout_click'
  event       text not null,
  -- detalhes opcionais (ex.: plano e ciclo do clique no checkout)
  meta        jsonb not null default '{}',
  created_at  timestamptz not null default now()
);
create index if not exists funnel_events_event_time_idx on funnel_events (event, created_at desc);

-- Sem políticas: com RLS ligado, a chave pública do navegador não lê nem grava nada aqui.
alter table funnel_events enable row level security;
