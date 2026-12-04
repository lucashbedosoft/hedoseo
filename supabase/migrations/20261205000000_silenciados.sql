-- Avisos silenciados por site: a pessoa deixa de ver um problema (pelo id da verificação) no relatório de um site.
-- site_host é o host normalizado (minúsculas, sem "www."), o mesmo usado na contagem de sites do plano.
-- O relatório guardado em audits não muda: o filtro é aplicado no servidor quando o relatório é devolvido.

create table if not exists muted_issues (
  account_id  uuid not null references accounts(id) on delete cascade,
  site_host   text not null,
  check_id    text not null,
  created_at  timestamptz not null default now(),
  primary key (account_id, site_host, check_id)
);

-- Sem políticas: só o servidor (conexão direta) lê e escreve.
alter table muted_issues enable row level security;
