-- Quem pode chamar o quê. Fecho tudo e abro item por item.
-- Criou tabela ou função nova? Acrescente aqui: sem isso ela fica inacessível, que é o lado seguro do erro.
revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
grant usage on schema public to anon, authenticated;

-- empresa e membro: só estas colunas mudam. Ninguém troca de empresa nem de produto.
grant select on empresas, membros to authenticated;
grant update (nome, telefone, config) on empresas to authenticated;
grant update (nome, papel, ativo) on membros to authenticated;
grant select, insert, update, delete on convites,
  tap_clientes, tap_ordens, tap_extras, tap_mensagens to authenticated;

grant execute on function minhas_empresas(), papel_em(uuid), membro_em(uuid), papel_vale(text,text), criar_empresa(text,text,text,text,jsonb), aceitar_convite(uuid,text) to authenticated;
-- links públicos, sempre por token
grant execute on function ver_convite(uuid), ver_ordem(uuid), cliente_fala(uuid,text), cliente_responde(uuid,uuid,boolean) to anon, authenticated;
