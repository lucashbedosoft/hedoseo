-- Já aplicada no banco de produção (versão do nome do arquivo). Veio de um painel de métricas que acabou
-- substituído pelo da main (hedoseo_funnel_events e billing_interval): o código atual não lê o que ela criou.
-- Fica aqui para o repositório bater com o banco; apagar as tabelas/colunas é uma decisão à parte.

-- Etapa 2: plano anual, eventos do funil e monitoramento semanal só para planos pagos.

-- Ciclo de cobrança da assinatura. O anual é pago à vista (cartão: 1 cobrança a cada 12 meses;
-- Pix: libera 365 dias). Assinaturas antigas são mensais.
alter table subscriptions
  add column if not exists cycle text not null default 'monthly' check (cycle in ('monthly', 'annual'));

-- Eventos de produto (funil e uso). Sem dados pessoais: visitor_id é um id aleatório do navegador,
-- host é só o domínio analisado. Lido pelo /admin/metrics.
create table if not exists events (
  id          bigserial primary key,
  name        text not null,
  visitor_id  text,
  account_id  uuid,
  host        text,
  props       jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index if not exists events_name_created_idx on events (name, created_at desc);
create index if not exists events_account_created_idx on events (account_id, created_at desc) where account_id is not null;

-- Mesmo padrão das tabelas de cobrança: RLS ligado e sem políticas = o navegador não lê nem escreve.
alter table events enable row level security;

-- A reauditoria semanal passa a ser só de contas com plano pago: o filtro fica no cron
-- (src/app/api/cron/reaudit/route.ts), não aqui. weekly_enabled continua nascendo true, então quem
-- assina o Pro passa a ser monitorado na hora, sem religar nada.
