import type { Banco, Linha } from './banco'
import { id } from './util'

export interface Mundo { [tabela: string]: Linha[] }
export interface Ctx { t: Mundo; uid: string | null; eu: (empresa: string) => Linha | undefined }
export interface Demo {
  chave: string
  semente: () => Mundo
  /** Quem enxerga o quê. Imita as políticas do banco pra demonstração ser fiel. */
  ve?: (tabela: string, linha: Linha, eu: Linha, t: Mundo) => boolean
  /** Regras de escrita: lança erro pra barrar. Recebe a linha antiga quando é edição. */
  confere?: (tabela: string, nova: Linha, antiga: Linha | null, eu: Linha, t: Mundo) => void
  funcoes: Record<string, (a: any, c: Ctx) => any>
}
/** Banco de mentira no navegador, só pra demonstração. As regras de verdade estão em supabase/migrations. */
export function bancoDemo(d: Demo): Banco & { zerar(): void } {
  const K = 'santi-' + d.chave, hoje = new Date().toDateString()
  let m: { dia: string; uid: string | null; t: Mundo }
  const novo = () => ({ dia: hoje, uid: null, t: d.semente() })
  try { m = JSON.parse(localStorage.getItem(K)!); if (m.dia !== hoje) throw 0 } catch { m = novo() }
  const ouvintes = new Set<() => void>(), sessoes = new Set<(m: string) => void>()
  const salvar = () => { try { localStorage.setItem(K, JSON.stringify(m)) } catch { /* cheio ou bloqueado: segue só na memória */ } ouvintes.forEach(f => f()) }
  addEventListener('storage', e => { if (e.key === K && e.newValue) { const u = m.uid; m = JSON.parse(e.newValue); m.uid = u; ouvintes.forEach(f => f()) } })
  const eu = (e: string) => m.t.membros.find(x => x.empresa_id === e && x.usuario_id === m.uid && x.ativo)
  const cp = <T,>(x: T): T => JSON.parse(JSON.stringify(x ?? null))
  const logar = (u: string | null) => { m.uid = u; salvar(); sessoes.forEach(f => f(u ? 'SIGNED_IN' : 'SIGNED_OUT')) }
  const quem = (e: string) => { const x = eu(e); if (!x) throw new Error('Seu cargo não permite isso.'); return x }
  const comuns: Demo['funcoes'] = {
    minhas_empresas() { const ms = m.t.membros.filter(x => x.usuario_id === m.uid && x.ativo); return { membros: ms, empresas: m.t.empresas.filter(e => ms.some(x => x.empresa_id === e.id)) } },
    criar_empresa(a) { const e = id(); m.t.empresas.push({ id: e, produto: a.produto, nome: a.nome, telefone: a.telefone ?? '', config: a.config ?? {}, criada_em: new Date().toISOString() }); m.t.membros.push({ id: id(), empresa_id: e, usuario_id: m.uid, nome: a.meu_nome, email: m.t.usuarios.find(u => u.id === m.uid)?.email, papel: 'dono', ativo: true, criado_em: new Date().toISOString() }); return e },
    ver_convite(a) { const c = m.t.convites.find(c => c.token === a.t && !c.usado_em); const e = c && m.t.empresas.find(e => e.id === c.empresa_id); return e ? { empresa: e.nome, produto: e.produto, papel: c!.papel, cargo: c!.cargo ?? '', nome: c!.nome } : null },
    aceitar_convite(a) { const c = m.t.convites.find(c => c.token === a.t && !c.usado_em); if (!c) throw new Error('Este convite não vale mais. Peça outro pra quem te chamou.'); c.usado_em = new Date().toISOString(); m.t.membros.push({ id: id(), empresa_id: c.empresa_id, usuario_id: m.uid, nome: a.meu_nome, email: m.t.usuarios.find(u => u.id === m.uid)?.email, papel: c.papel, cargo: c.cargo ?? '', ativo: true, criado_em: new Date().toISOString() }); return c.empresa_id } }
  return {
    demo: true, zerar() { m = novo(); salvar(); sessoes.forEach(f => f('SIGNED_OUT')) },
    async sessao() { const u = m.t.usuarios.find(u => u.id === m.uid); return u ? { id: u.id, email: u.email } : null },
    aoTrocarSessao(f) { sessoes.add(f); return () => { sessoes.delete(f) } },
    async entrar(e, s) { const u = m.t.usuarios.find(u => u.email === e.trim().toLowerCase() && u.senha === s); if (!u) throw new Error('E-mail ou senha não conferem.'); logar(u.id) },
    async criarConta(e, s) { e = e.trim().toLowerCase(); if (m.t.usuarios.some(u => u.email === e)) throw new Error('Este e-mail já tem conta. Entre com a sua senha.'); const u = { id: id(), email: e, senha: s }; m.t.usuarios.push(u); logar(u.id) },
    async recuperar() { }, async novaSenha(s) { const u = m.t.usuarios.find(u => u.id === m.uid); if (u) u.senha = s; salvar() }, async sair() { logar(null) },
    async ler(tb, e, o = {}) { const x = eu(e); if (!x) return []; return cp((m.t[tb] ?? []).filter(l => l.empresa_id === e && (!o.igual || Object.entries(o.igual).every(([k, v]) => l[k] === v)) && (!o.desde || l[o.desde[0]] >= o.desde[1]) && (d.ve?.(tb, l, x, m.t) ?? true))) as any },
    async por(tb, l) { const r = (Array.isArray(l) ? l : [l]).map(x => { const n = { id: id(), criado_em: new Date().toISOString(), token: id(), ...cp(x) }; d.confere?.(tb, n, null, quem(n.empresa_id), m.t); (m.t[tb] ??= []).push(n); return n }); salvar(); return cp(r) as any },
    async mudar(tb, i, l) { const a = m.t[tb]?.find(x => x.id === i); if (!a) throw new Error('Não encontrado'); const n = { ...a, ...cp(l) }, e = tb === 'empresas' ? i : a.empresa_id; if (tb === 'membros' && a.papel === 'dono' && (n.papel !== 'dono' || !n.ativo) && !m.t.membros.some(x => x.empresa_id === e && x.papel === 'dono' && x.ativo && x.id !== i)) throw new Error('A empresa precisa de pelo menos um dono ativo'); d.confere?.(tb, n, a, quem(e), m.t); Object.assign(a, n); salvar() },
    async tirar(tb, i) { m.t[tb] = m.t[tb].filter(x => x.id !== i); salvar() },
    async chamar(f, a = {}) { const fn = d.funcoes[f] ?? comuns[f]; if (!fn) throw new Error('Função ' + f + ' não existe na demonstração'); const antes = JSON.stringify(m.t), r = fn(a, { t: m.t, uid: m.uid, eu }); if (JSON.stringify(m.t) !== antes) salvar(); return cp(r) },
    ouvir(_, __, f) { ouvintes.add(f); return () => { ouvintes.delete(f) } } }
}
