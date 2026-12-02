-- Já aplicada no projeto (versão 20261202152954).
-- As permissões de tabela (GRANT) de public sumiram: "permission denied for table sites" ao salvar o histórico.
-- Usuário logado: só sites e audits, sempre filtrado pelas políticas de RLS (cada um vê e mexe só no que é seu).
grant select, insert, update, delete on public.sites, public.audits to authenticated;
-- Chave secreta do servidor (reauditoria semanal, cadastro): acesso total, como é o padrão do Supabase.
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
-- Tabelas novas criadas pelo postgres já nascem com acesso para o servidor.
alter default privileges for role postgres in schema public grant all on tables to service_role;
alter default privileges for role postgres in schema public grant all on sequences to service_role;
