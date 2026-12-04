-- Chave estrangeira funnel_events.user_id sem indice de cobertura (aviso "unindexed_foreign_keys" do Supabase).
-- Sem o indice, apagar ou atualizar um usuario varre a tabela de eventos inteira.
-- A tabela funnel_events existe no banco de producao (nao e criada por estas migracoes), entao so
-- cria o indice quando a tabela e a coluna existem: num banco novo esta migracao nao faz nada.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'funnel_events' and column_name = 'user_id'
  ) then
    create index if not exists funnel_events_user_id_idx on public.funnel_events (user_id);
  end if;
end $$;
