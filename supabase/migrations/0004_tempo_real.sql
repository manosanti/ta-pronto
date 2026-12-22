-- Atualiza a tela dos outros funcionários na hora. Se a publicação não existir, o app ainda recarrega a cada 30 s.
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table tap_ordens, tap_mensagens, tap_extras;
  end if;
end $$;
