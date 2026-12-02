-- Plano Starter e ciclo anual (02/12/2026).
-- subscriptions.plan passa a aceitar 'starter'; billing_interval diz se a assinatura é mensal ou anual.

alter table subscriptions drop constraint if exists subscriptions_plan_check;
alter table subscriptions add constraint subscriptions_plan_check check (plan in ('starter', 'pro', 'agency'));

alter table subscriptions
  add column if not exists billing_interval text not null default 'month'
  check (billing_interval in ('month', 'year'));
