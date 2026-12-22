-- Tá Pronto?
create table tap_clientes (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas on delete cascade,
  nome text not null check (length(trim(nome)) between 2 and 80),
  telefone text not null default '',
  criado_em timestamptz not null default now()
);
create table tap_ordens (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas on delete cascade,
  numero int not null default 0,
  cliente_id uuid not null references tap_clientes,
  tipo text not null default 'celular' check (tipo in ('celular','tablet','notebook','outro')),
  aparelho text not null check (length(trim(aparelho)) between 2 and 80),
  defeito text not null check (length(trim(defeito)) between 2 and 200),
  entrada jsonb not null default '{}', -- checklist de como chegou. Nunca guardar senha do aparelho aqui.
  etapa int not null default 0 check (etapa between 0 and 4), -- recebido, em análise, na bancada, pronto, entregue
  tecnico_id uuid references membros on delete set null,
  prazo date,
  valor numeric not null default 0 check (valor >= 0),
  garantia_dias int not null default 90 check (garantia_dias >= 0),
  pagamento text, pago_em timestamptz, entregue_em timestamptz,
  lida_em timestamptz not null default now(), -- última vez que a loja abriu a conversa
  token uuid not null unique default gen_random_uuid(),
  criada_em timestamptz not null default now(), mexida_em timestamptz not null default now(),
  unique (empresa_id, numero)
);
create table tap_extras (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas on delete cascade,
  ordem_id uuid not null references tap_ordens on delete cascade,
  descricao text not null check (length(trim(descricao)) between 2 and 120),
  valor numeric not null check (valor > 0),
  situacao text not null default 'pendente' check (situacao in ('pendente','aprovado','recusado')),
  respondido_em timestamptz, criado_em timestamptz not null default now()
);
create table tap_mensagens (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas on delete cascade,
  ordem_id uuid not null references tap_ordens on delete cascade,
  autor text not null check (autor in ('loja','cliente')),
  membro_id uuid references membros on delete set null,
  tipo text not null default 'texto' check (tipo in ('texto','foto','etapa','extra')),
  texto text not null default '' check (length(texto) <= 600),
  foto text check (foto is null or (foto like 'data:image/%' and length(foto) <= 400000)), -- JPEG já reduzido no navegador
  extra_id uuid references tap_extras on delete cascade,
  criado_em timestamptz not null default now()
);
create index on tap_ordens (empresa_id, mexida_em desc); create index on tap_mensagens (ordem_id, criado_em); create index on tap_mensagens (empresa_id); create index on tap_extras (empresa_id);

create function tap_antes() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform pg_advisory_xact_lock(hashtext('tap'||new.empresa_id));
    select coalesce(max(numero),1000)+1 into new.numero from tap_ordens where empresa_id = new.empresa_id;
  elsif papel_em(new.empresa_id) = 'tecnico' then
    if (new.valor,new.garantia_dias,new.cliente_id) is distinct from (old.valor,old.garantia_dias,old.cliente_id) or new.pagamento is distinct from old.pagamento then raise exception 'Preço e pagamento são com o balcão'; end if;
    if new.etapa = 4 and old.etapa <> 4 then raise exception 'A entrega é registrada no balcão'; end if;
  end if;
  if tg_op = 'UPDATE' and new.etapa = 4 and old.etapa <> 4 then
    if exists (select 1 from tap_extras where ordem_id = new.id and situacao = 'pendente') then raise exception 'Ainda tem um valor esperando resposta do cliente'; end if;
    new.entregue_em := now();
  end if;
  return new;
end $$;
create trigger antes before insert or update on tap_ordens for each row execute function tap_antes();
create function tap_mexeu() returns trigger language plpgsql security definer set search_path = public as $$
begin update tap_ordens set mexida_em = now() where id = new.ordem_id; return new; end $$;
create trigger mexeu after insert on tap_mensagens for each row execute function tap_mexeu();

do $$ declare t text; begin
  foreach t in array array['tap_clientes','tap_ordens','tap_extras','tap_mensagens'] loop execute format('alter table %I enable row level security', t);
    execute format('create policy ler on %I for select to authenticated using (papel_em(empresa_id) is not null)', t); end loop; end $$;
create policy balcao on tap_clientes for all to authenticated using (papel_em(empresa_id) in ('dono','balcao')) with check (papel_em(empresa_id) in ('dono','balcao'));
create policy abrir on tap_ordens for insert to authenticated with check (papel_em(empresa_id) in ('dono','balcao'));
create policy mexer on tap_ordens for update to authenticated using (papel_em(empresa_id) is not null) with check (papel_em(empresa_id) is not null);
create policy pedir on tap_extras for insert to authenticated with check (papel_em(empresa_id) is not null and situacao = 'pendente');
create policy falar on tap_mensagens for insert to authenticated with check (papel_em(empresa_id) is not null and autor = 'loja' and membro_id = membro_em(empresa_id));
-- ninguém da loja aprova extra no lugar do cliente: não existe política de update em tap_extras

create function ver_ordem(t uuid) returns jsonb language sql stable security definer set search_path = public as
$$ select jsonb_build_object('numero',o.numero,'aparelho',o.aparelho,'tipo',o.tipo,'defeito',o.defeito,'etapa',o.etapa,'prazo',o.prazo,'valor',o.valor,'garantia_dias',o.garantia_dias,'entregue_em',o.entregue_em,'cliente',split_part(c.nome,' ',1),
   'loja',jsonb_build_object('nome',e.nome,'telefone',e.telefone,'endereco',coalesce(e.config->>'endereco',''),'horario',coalesce(e.config->>'horario','')),
   'extras',(select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'descricao',x.descricao,'valor',x.valor,'situacao',x.situacao)),'[]') from tap_extras x where x.ordem_id=o.id),
   'mensagens',(select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'autor',m.autor,'tipo',m.tipo,'texto',m.texto,'foto',m.foto,'extra_id',m.extra_id,'criado_em',m.criado_em) order by m.criado_em),'[]') from tap_mensagens m where m.ordem_id=o.id))
   from tap_ordens o join tap_clientes c on c.id=o.cliente_id join empresas e on e.id=o.empresa_id where o.token = t $$;
create function cliente_fala(t uuid, texto text) returns jsonb language plpgsql security definer set search_path = public as $$
declare o tap_ordens;
begin
  select * into o from tap_ordens where token = t;
  if o.id is null or length(trim(coalesce(cliente_fala.texto,''))) = 0 then raise exception 'Escreva uma mensagem'; end if;
  if (select count(*) from tap_mensagens where ordem_id = o.id and autor='cliente' and criado_em > now() - interval '1 hour') >= 30 then raise exception 'Calma, a loja já recebeu. Tente de novo daqui a pouco.'; end if;
  insert into tap_mensagens (empresa_id, ordem_id, autor, texto) values (o.empresa_id, o.id, 'cliente', left(trim(cliente_fala.texto),600));
  return ver_ordem(t);
end $$;
create function cliente_responde(t uuid, extra uuid, aprova boolean) returns jsonb language plpgsql security definer set search_path = public as $$
declare x tap_extras;
begin
  update tap_extras e set situacao = case when aprova then 'aprovado' else 'recusado' end, respondido_em = now()
    from tap_ordens o where o.token = t and e.ordem_id = o.id and e.id = extra and e.situacao = 'pendente' returning e.* into x;
  if x.id is null then raise exception 'Este valor já foi respondido'; end if;
  insert into tap_mensagens (empresa_id, ordem_id, autor, texto) values (x.empresa_id, x.ordem_id, 'cliente', case when aprova then 'Aprovado: ' else 'Não quero: ' end || x.descricao);
  return ver_ordem(t);
end $$;
