-- Nome do cargo escrito pela empresa ("Projetista", "Auxiliar"). É só o nome: quem define o acesso continua sendo papel.
alter table membros add column cargo text not null default '' check (length(cargo) <= 40);
alter table convites add column cargo text not null default '' check (length(cargo) <= 40);
grant update (cargo) on membros to authenticated;

create or replace function ver_convite(t uuid) returns jsonb language sql stable security definer set search_path = public as
$$ select jsonb_build_object('empresa', e.nome, 'produto', e.produto, 'papel', c.papel, 'cargo', c.cargo, 'nome', c.nome)
   from convites c join empresas e on e.id = c.empresa_id where c.token = t and c.usado_em is null and c.expira_em > now() $$;

create or replace function aceitar_convite(t uuid, meu_nome text) returns uuid language plpgsql security definer set search_path = public as $$
declare c convites;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta primeiro'; end if;
  select * into c from convites where token = t for update;
  if c.id is null or c.usado_em is not null or c.expira_em < now() then raise exception 'Este convite não vale mais. Peça outro pra quem te chamou.'; end if;
  insert into membros (empresa_id, usuario_id, nome, email, papel, cargo) values (c.empresa_id, auth.uid(), meu_nome, coalesce(auth.jwt()->>'email',''), c.papel, c.cargo)
    on conflict (empresa_id, usuario_id) do update set ativo = true, papel = excluded.papel, cargo = excluded.cargo, nome = excluded.nome;
  update convites set usado_em = now() where id = c.id;
  return c.empresa_id;
end $$;
