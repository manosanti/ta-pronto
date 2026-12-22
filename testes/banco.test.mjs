// Roda as migrações num Postgres embutido (PGlite) e tenta quebrar as permissões.
// O que NÃO é testado aqui: o serviço de login do Supabase. Só imito o que ele entrega ao banco (papel + claims).
import { PGlite } from '@electric-sql/pglite'
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist'
import { readFileSync, readdirSync } from 'node:fs'
import { randomUUID as uid } from 'node:crypto'
const db = new PGlite({ extensions: { btree_gist } })
await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth; create table auth.users(id uuid primary key, email text);
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claims',true)::jsonb->>'sub','')::uuid $$;
 create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
 grant usage on schema auth to anon, authenticated; grant execute on all functions in schema auth to anon, authenticated;
 alter default privileges in schema public grant all on tables to anon, authenticated; alter default privileges in schema public grant all on functions to anon, authenticated;`)
const dir = new URL('../supabase/migrations/', import.meta.url)
for (const f of readdirSync(dir).sort()) { try { await db.exec(readFileSync(new URL(f, dir), 'utf8')) } catch (e) { console.error('ERRO em', f, e.message, e.position); process.exit(1) } }

let ok = 0, mal = 0
const como = async (u, q, p = []) => db.transaction(async t => {
  await t.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(u ? { sub: u.id, email: u.email, role: 'authenticated' } : { role: 'anon' })])
  await t.exec(`set local role ${u ? 'authenticated' : 'anon'}`); return (await t.query(q, p)).rows })
const passa = (n, c) => { c ? ok++ : (mal++, console.log('  FALHOU:', n)); if (c) console.log('  ok:', n) }
const barra = async (n, f, trecho) => { try { const r = await f(); passa(n + ' (devia barrar, voltou ' + JSON.stringify(r).slice(0, 80) + ')', false) } catch (e) { passa(n, !trecho || e.message.includes(trecho)); if (trecho && !e.message.includes(trecho)) console.log('   ', e.message) } }
const pessoa = async n => { const u = { id: uid(), email: n + '@teste.com' }; await db.query('insert into auth.users values ($1,$2)', [u.id, u.email]); return u }
const criar = async (u, prod, cfg = {}) => (await como(u, `select criar_empresa($1,'Loja ${prod}','1199','Dono Teste',$2) id`, [prod, JSON.stringify(cfg)]))[0].id
const convidar = async (dono, e, papel, u) => { const [c] = await como(dono, 'insert into convites(empresa_id,papel,nome) values ($1,$2,$2) returning token', [e, papel]); await como(u, 'select aceitar_convite($1,$2)', [c.token, 'Pessoa ' + papel]); return c.token }

console.log('Base'); const [ana, bia, caio, dani, eva] = await Promise.all(['ana', 'bia', 'caio', 'dani', 'eva'].map(pessoa))
const o1 = await criar(ana, 'tapronto', {}), o2 = await criar(bia, 'tapronto')
passa('dono vê só a própria empresa', (await como(ana, 'select id from empresas')).length === 1)
const tk = await convidar(ana, o1, 'balcao', caio); await convidar(ana, o1, 'tecnico', dani); await convidar(ana, o1, 'balcao', eva)
await barra('convite não serve duas vezes', () => como(bia, 'select aceitar_convite($1,$2)', [tk, 'Bia Intrusa']), 'não vale mais')
await barra('cargo que não existe', () => como(ana, `insert into convites(empresa_id,papel) values ($1,'vendedor')`, [o1]), 'não existe')
passa('balcão não vira dono sozinho', (await como(caio, `update membros set papel='dono' where usuario_id=$1 returning id`, [caio.id])).length === 0)
await barra('ninguém se põe em outra empresa', () => como(bia, `insert into membros(empresa_id,usuario_id,nome,papel) values ($1,$2,'Bia','dono')`, [o1, bia.id]))
{ const fe = await pessoa('fe'), [c] = await como(ana, `insert into convites(empresa_id,papel,cargo,nome) values ($1,'tecnico','Dono da oficina','Fê') returning token`, [o1]); passa('convite mostra o cargo digitado', (await como(null, 'select ver_convite($1) v', [c.token]))[0].v.cargo === 'Dono da oficina'); await como(fe, 'select aceitar_convite($1,$2)', [c.token, 'Fê Costa'])
  const [m] = await como(fe, 'select papel, cargo from membros where usuario_id=$1', [fe.id]); passa('cargo digitado vem do convite', m.cargo === 'Dono da oficina' && m.papel === 'tecnico'); passa('cargo é só o nome, não dá acesso', (await como(fe, `update empresas set nome='Minha' where id=$1 returning id`, [o1])).length === 0)
  passa('ninguém troca o próprio cargo', (await como(fe, `update membros set cargo='Chefe' where usuario_id=$1 returning id`, [fe.id])).length === 0); passa('dono troca o cargo', (await como(ana, `update membros set cargo='Auxiliar' where usuario_id=$1 returning id`, [fe.id])).length === 1) }
await barra('empresa não fica sem dono', () => como(ana, `update membros set ativo=false where usuario_id=$1`, [ana.id]), 'pelo menos um dono')
await barra('dono não troca o produto', () => como(ana, `update empresas set produto='outro' where id=$1`, [o1]), 'permission denied')

console.log('Tá Pronto?'); const t1 = await criar(ana, 'tapronto'); await convidar(ana, t1, 'balcao', caio); await convidar(ana, t1, 'tecnico', dani); const memT = async u => (await db.query('select id from membros where usuario_id=$1 and empresa_id=$2', [u.id, t1])).rows[0].id
const [cl] = await como(caio, `insert into tap_clientes(empresa_id,nome) values ($1,'Sandra Reis') returning id`, [t1]), [os] = await como(caio, `insert into tap_ordens(empresa_id,cliente_id,aparelho,defeito,valor) values ($1,$2,'Galaxy A54','Tela trincada',320) returning *`, [t1, cl.id])
passa('número da OS sai sozinho', os.numero === 1001); await barra('técnico não abre OS', () => como(dani, `insert into tap_ordens(empresa_id,cliente_id,aparelho,defeito) values ($1,$2,'X1','abc')`, [t1, cl.id]), 'row-level security'); await barra('técnico não muda preço', () => como(dani, 'update tap_ordens set valor=1 where id=$1', [os.id]), 'balcão'); await barra('técnico não entrega', () => como(dani, 'update tap_ordens set etapa=4 where id=$1', [os.id]), 'balcão')
const [x] = await como(dani, `insert into tap_extras(empresa_id,ordem_id,descricao,valor) values ($1,$2,'Conector',90) returning id`, [t1, os.id]); passa('loja não aprova no lugar do cliente', (await como(caio, `update tap_extras set situacao='aprovado' returning id`)).length === 0)
await barra('não entrega com valor pendente', () => como(caio, 'update tap_ordens set etapa=4 where id=$1', [os.id]), 'esperando resposta'); const mc = await memT(caio); await barra('funcionário não fala em nome de outro', () => como(dani, `insert into tap_mensagens(empresa_id,ordem_id,autor,texto,membro_id) values ($1,$2,'loja','oi',$3)`, [t1, os.id, mc]), 'row-level security')
const vo = (await como(null, 'select cliente_responde($1,$2,true) v', [os.token, x.id]))[0].v; passa('cliente aprova pelo link', vo.extras[0].situacao === 'aprovado'); await barra('não responde duas vezes', () => como(null, 'select cliente_responde($1,$2,false)', [os.token, x.id]), 'já foi respondido')
await como(null, 'select cliente_fala($1,$2)', [os.token, 'fica pronto hoje?']); passa('mensagem do cliente chega', (await como(dani, `select id from tap_mensagens where autor='cliente'`)).length === 2); passa('entregue registra a hora', (await como(caio, 'update tap_ordens set etapa=4 where id=$1 returning entregue_em', [os.id]))[0].entregue_em !== null)
passa('desativado perde o acesso na hora', (await como(ana, 'update membros set ativo=false where id=$1 returning id', [await memT(dani)])).length === 1 && (await como(dani, 'select id from tap_ordens')).length === 0)
passa('token inventado não abre nada', (await como(null, 'select ver_ordem($1) v', [uid()]))[0].v === null)
console.log(`\n${ok} passaram, ${mal} falharam`); process.exit(mal ? 1 : 0)
