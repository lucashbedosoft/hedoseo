-- Contatos deixados depois da auditoria grátis (formulário da home).
-- O servidor grava pela DATABASE_URL; RLS ligado sem política fecha a tabela para a API pública do Supabase.
create table if not exists public.hedoseo_leads (
  id bigint generated always as identity primary key,
  email text not null,
  url text,
  lang text not null default 'pt',
  score int,
  summary jsonb,
  emailed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists hedoseo_leads_created_idx on public.hedoseo_leads (created_at desc);
create index if not exists hedoseo_leads_email_idx on public.hedoseo_leads (email, emailed_at);
alter table public.hedoseo_leads enable row level security;
