-- Já aplicada no banco de produção (versão do nome do arquivo). Veio de um painel de métricas que acabou
-- substituído pelo da main (hedoseo_funnel_events e billing_interval): o código atual não lê o que ela criou.
-- Fica aqui para o repositório bater com o banco; apagar as tabelas/colunas é uma decisão à parte.

-- Etapa 3: dados para o /admin/metrics (MRR novo e perdido, fluxo de caixa, custo por assinante).

-- Quando a assinatura passou a pagar e quando deixou de renovar. Mantidos por gatilho, para valerem
-- em qualquer caminho que mude o status (webhook, cancelamento pelo painel, ajuste manual no banco).
alter table subscriptions add column if not exists started_at timestamptz;
alter table subscriptions add column if not exists cancelled_at timestamptz;

create or replace function subscriptions_track_dates() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status = 'active' then
    new.started_at := coalesce(new.started_at, now());
    new.cancelled_at := null;
  elsif new.status in ('cancelled', 'paused') and new.started_at is not null
        and (tg_op = 'INSERT' or old.status is distinct from new.status) then
    new.cancelled_at := coalesce(new.cancelled_at, now());
  end if;
  return new;
end $$;

drop trigger if exists subscriptions_track_dates on subscriptions;
create trigger subscriptions_track_dates before insert or update of status on subscriptions
  for each row execute function subscriptions_track_dates();

-- Assinaturas que já pagaram antes desta migração
update subscriptions set started_at = coalesce(started_at, updated_at)
  where status <> 'pending' and current_period_end is not null and started_at is null;

-- Custos do mês lançados no admin: API e infraestrutura (Vercel, Supabase, Resend, PageSpeed),
-- marketing (base do CAC) e outros. Entram no fluxo de caixa e no custo por assinante.
create table if not exists costs (
  id          bigserial primary key,
  month       date not null check (extract(day from month) = 1),
  kind        text not null check (kind in ('api', 'infra', 'marketing', 'other')),
  label       text not null,
  amount_brl  numeric(12, 2) not null check (amount_brl >= 0),
  created_at  timestamptz not null default now()
);
create index if not exists costs_month_idx on costs (month);
alter table costs enable row level security;
