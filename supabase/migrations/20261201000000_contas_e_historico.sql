-- Contas e histórico de auditorias (primeira versão).
-- Usuários vêm do Supabase Auth (auth.users). Cada usuário tem sites monitorados,
-- e cada site tem um histórico de auditorias salvas.

create table public.sites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  -- URL normalizada (https://exemplo.com.br/), uma por usuário
  url text not null,
  -- reauditoria semanal ligada por padrão
  weekly_enabled boolean not null default true,
  -- alerta por e-mail quando a nota cai ou surge problema crítico novo
  email_alerts boolean not null default true,
  created_at timestamptz not null default now(),
  last_audited_at timestamptz,
  unique (user_id, url)
);

create table public.audits (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references public.sites (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  -- 'manual' (usuário clicou) ou 'scheduled' (reauditoria semanal)
  trigger text not null check (trigger in ('manual', 'scheduled')),
  score smallint not null check (score between 0 and 100),
  pages_crawled integer not null,
  critical_count integer not null default 0,
  warning_count integer not null default 0,
  notice_count integer not null default 0,
  -- AuditReport completo (src/lib/report-types.ts)
  report jsonb not null,
  created_at timestamptz not null default now()
);

create index audits_site_created_idx on public.audits (site_id, created_at desc);
create index sites_weekly_due_idx on public.sites (last_audited_at) where weekly_enabled;

-- RLS: cada usuário só enxerga e altera o que é seu.
-- A reauditoria semanal roda com a service role key, que ignora RLS.
alter table public.sites enable row level security;
alter table public.audits enable row level security;

create policy "sites: dono lê" on public.sites for select using ((select auth.uid()) = user_id);
create policy "sites: dono cria" on public.sites for insert with check ((select auth.uid()) = user_id);
create policy "sites: dono altera" on public.sites for update using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "sites: dono apaga" on public.sites for delete using ((select auth.uid()) = user_id);

create policy "audits: dono lê" on public.audits for select using ((select auth.uid()) = user_id);
-- Insere só em site próprio
create policy "audits: dono cria" on public.audits for insert with check (
  (select auth.uid()) = user_id
  and exists (select 1 from public.sites s where s.id = site_id and s.user_id = (select auth.uid()))
);
create policy "audits: dono apaga" on public.audits for delete using ((select auth.uid()) = user_id);
