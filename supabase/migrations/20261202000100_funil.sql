-- Eventos do funil para o painel /admin/metrics (02/12/2026).
-- Só o servidor grava e lê (DATABASE_URL). Não guarda IP nem e-mail.
-- O nome leva o prefixo "hedoseo_" porque o banco de produção já tinha uma tabela "funnel_events"
-- de outro produto, com colunas diferentes.

create table if not exists hedoseo_funnel_events (
  id          bigint generated always as identity primary key,
  -- 'audit_free' | 'audit' | 'unlock_click' | 'checkout_click'
  event       text not null,
  -- detalhes opcionais (ex.: plano e ciclo do clique no checkout)
  meta        jsonb not null default '{}',
  created_at  timestamptz not null default now()
);
create index if not exists hedoseo_funnel_events_event_time_idx on hedoseo_funnel_events (event, created_at desc);

-- Sem políticas: com RLS ligado, a chave pública do navegador não lê nem grava nada aqui.
alter table hedoseo_funnel_events enable row level security;
