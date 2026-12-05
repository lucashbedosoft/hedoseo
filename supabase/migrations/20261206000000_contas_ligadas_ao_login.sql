-- accounts.id é o id do usuário do login (auth.users). Sem a ligação, apagar o usuário no Supabase deixava a
-- conta para trás com o mesmo e-mail (único), e a pessoa que se cadastrava de novo não conseguia mais usar o
-- site logada (ensureAccount batia no e-mail repetido).
--
-- NOT VALID: a regra vale para tudo daqui em diante (inserções e exclusões novas, inclusive o cascade), mas não
-- confere as linhas antigas. Apagar contas órfãs aqui apagaria junto, em cascata, assinaturas e pagamentos.
-- Para conferir as antigas depois de olhar as órfãs:
--   select a.id, a.email from accounts a left join auth.users u on u.id = a.id where u.id is null;
--   alter table accounts validate constraint accounts_id_auth_users_fkey;
--
-- Atenção: com o cascade, apagar um usuário no Supabase apaga a conta, as assinaturas e os pagamentos dele.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'accounts_id_auth_users_fkey') then
    alter table accounts
      add constraint accounts_id_auth_users_fkey foreign key (id) references auth.users (id) on delete cascade not valid;
  end if;
end $$;
