-- Base comum: empresas, membros, convites.
-- Regra de ouro: toda tabela tem empresa_id e RLS ligado. Quem não é membro ativo não enxerga nada.
create schema if not exists extensions;
create extension if not exists btree_gist with schema extensions;

create table empresas (
  id uuid primary key default gen_random_uuid(),
  produto text not null check (produto = 'tapronto'),
  nome text not null check (length(trim(nome)) between 2 and 80),
  telefone text not null default '',
  config jsonb not null default '{}',
  criada_em timestamptz not null default now()
);
create table membros (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas on delete cascade,
  usuario_id uuid not null references auth.users on delete cascade,
  nome text not null check (length(trim(nome)) between 2 and 80),
  email text not null default '',
  papel text not null check (papel in ('dono','vendedor','producao','recepcao','dentista','balcao','tecnico')),
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  unique (empresa_id, usuario_id)
);
create index on membros (usuario_id);
create table convites (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas on delete cascade,
  nome text not null default '',
  papel text not null check (papel in ('dono','vendedor','producao','recepcao','dentista','balcao','tecnico')),
  token uuid not null unique default gen_random_uuid(),
  expira_em timestamptz not null default now() + interval '7 days',
  usado_em timestamptz,
  criado_em timestamptz not null default now()
);

-- Papel do usuário logado na empresa. security definer pra não entrar em laço com a RLS de membros.
create function papel_em(e uuid) returns text language sql stable security definer set search_path = public as
$$ select papel from membros where empresa_id = e and usuario_id = auth.uid() and ativo $$;
create function membro_em(e uuid) returns uuid language sql stable security definer set search_path = public as
$$ select id from membros where empresa_id = e and usuario_id = auth.uid() and ativo $$;
create function papel_vale(produto text, papel text) returns boolean language sql immutable as
$$ select papel = 'dono' or (produto = 'tapronto' and papel in ('balcao','tecnico')) $$;

create function conferir_papel() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not papel_vale((select produto from empresas where id = new.empresa_id), new.papel) then
    raise exception 'Esse cargo não existe neste produto';
  end if;
  return new;
end $$;
create trigger papel_ok before insert or update of papel on membros for each row execute function conferir_papel();
create trigger papel_ok before insert on convites for each row execute function conferir_papel();

-- A empresa nunca pode ficar sem dono ativo.
create function manter_dono() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.papel = 'dono' and old.ativo and (new.papel <> 'dono' or not new.ativo)
     and not exists (select 1 from membros where empresa_id = old.empresa_id and papel = 'dono' and ativo and id <> old.id) then
    raise exception 'A empresa precisa de pelo menos um dono ativo';
  end if;
  return new;
end $$;
create trigger sempre_um_dono before update on membros for each row execute function manter_dono();

alter table empresas enable row level security;
alter table membros enable row level security;
alter table convites enable row level security;
create policy ler on empresas for select to authenticated using (papel_em(id) is not null);
create policy editar on empresas for update to authenticated using (papel_em(id) = 'dono') with check (papel_em(id) = 'dono');
create policy ler on membros for select to authenticated using (papel_em(empresa_id) is not null);
create policy editar on membros for update to authenticated using (papel_em(empresa_id) = 'dono') with check (papel_em(empresa_id) = 'dono');
create policy dono on convites for all to authenticated using (papel_em(empresa_id) = 'dono') with check (papel_em(empresa_id) = 'dono');

create function criar_empresa(produto text, nome text, telefone text, meu_nome text, config jsonb default '{}') returns uuid
language plpgsql security definer set search_path = public as $$
declare e uuid;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta primeiro'; end if;
  insert into empresas (produto, nome, telefone, config) values (criar_empresa.produto, criar_empresa.nome, coalesce(criar_empresa.telefone,''), coalesce(criar_empresa.config,'{}')) returning id into e;
  insert into membros (empresa_id, usuario_id, nome, email, papel) values (e, auth.uid(), meu_nome, coalesce(auth.jwt()->>'email',''), 'dono');
  return e;
end $$;

create function ver_convite(t uuid) returns jsonb language sql stable security definer set search_path = public as
$$ select jsonb_build_object('empresa', e.nome, 'produto', e.produto, 'papel', c.papel, 'nome', c.nome)
   from convites c join empresas e on e.id = c.empresa_id where c.token = t and c.usado_em is null and c.expira_em > now() $$;

create function aceitar_convite(t uuid, meu_nome text) returns uuid language plpgsql security definer set search_path = public as $$
declare c convites;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta primeiro'; end if;
  select * into c from convites where token = t for update;
  if c.id is null or c.usado_em is not null or c.expira_em < now() then raise exception 'Este convite não vale mais. Peça outro pra quem te chamou.'; end if;
  insert into membros (empresa_id, usuario_id, nome, email, papel) values (c.empresa_id, auth.uid(), meu_nome, coalesce(auth.jwt()->>'email',''), c.papel)
    on conflict (empresa_id, usuario_id) do update set ativo = true, papel = excluded.papel, nome = excluded.nome;
  update convites set usado_em = now() where id = c.id;
  return c.empresa_id;
end $$;

-- Primeira chamada depois do login: de quais empresas eu sou.
create function minhas_empresas() returns jsonb language sql stable security definer set search_path = public as
$$ select jsonb_build_object('membros', coalesce(jsonb_agg(to_jsonb(m)),'[]'), 'empresas', coalesce(jsonb_agg(to_jsonb(e)),'[]'))
   from membros m join empresas e on e.id = m.empresa_id where m.usuario_id = auth.uid() and m.ativo $$;
