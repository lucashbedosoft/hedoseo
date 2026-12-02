-- Índices nas chaves estrangeiras apontadas pelo Supabase Advisor.
-- Deixam rápidas as consultas do painel e do /admin/metrics por conta, assinatura e usuário.
create index if not exists payments_account_id_idx on public.payments (account_id);
create index if not exists payments_subscription_id_idx on public.payments (subscription_id);
create index if not exists audits_user_id_idx on public.audits (user_id);
