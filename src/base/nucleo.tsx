import { createContext, useCallback, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type { Banco, Linha, Opcoes, Usuario } from './banco'
import { bancoSupabase } from './supabase'
import { bancoDemo, type Demo } from './demo'
import { ArrowLeftRight, Copy, Eye, EyeOff, Link2, LogOut, Moon, RotateCcw, Sun, UserCheck, UserPlus, UserX, X, type LucideIcon } from 'lucide-react'
import { FcGoogle } from 'react-icons/fc'
import { Combo } from './combo'
import { Entrada, IconeZap, Marca, type Quadro } from './entrada'
import { trocarTema, useEscuro } from './tema'
import { fone, link, zap } from './util'
export { IconeZap } from './entrada'
export { BotaoTema, useEscuro } from './tema'
export { Combo } from './combo'

/* ---------- rota por #tela ou #tela-id ---------- */
const lerRota = () => { const [, tela = '', ident = ''] = location.hash.match(/^#([a-z]+)(?:-(.+))?$/) ?? []; return { tela, ident } }
export const ir = (tela: string, ident?: string) => { location.hash = ident ? `${tela}-${ident}` : tela }
export function useRota() { const [r, s] = useState(lerRota); useEffect(() => { const f = () => s(lerRota()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, []); return r }

/* ---------- avisos ---------- */
let falar: (a: { texto: string; mal?: boolean; acao?: [string, string | (() => void)] }) => void = () => { }
export const avisar = (texto: string, acao?: [string, string | (() => void)]) => falar({ texto, acao })
export const avisarErro = (e: unknown) => falar({ texto: e instanceof Error ? e.message : 'Algo deu errado. Tente de novo.', mal: true })
export function Avisos() {
  const [a, s] = useState<{ texto: string; mal?: boolean; acao?: [string, string | (() => void)]; n: number } | null>(null), ref = useRef<HTMLDivElement>(null)
  useEffect(() => { let t: any; falar = x => { clearTimeout(t); s({ ...x, n: Math.random() }); t = setTimeout(() => s(null), x.acao ? 8000 : x.mal ? 6000 : 3500) } }, [])
  useEffect(() => { const e = ref.current as any; if (a && e?.showPopover) { try { e.hidePopover() } catch { /* fechado */ } e.showPopover() } }, [a]) // popover fica acima das janelas abertas
  return a ? <div ref={ref} {...{ popover: "manual" }} className={'aviso' + (a.mal ? ' mal' : '')} role={a.mal ? 'alert' : 'status'} key={a.n}><span>{a.texto}</span>{a.acao && (typeof a.acao[1] === 'string' ? <a href={a.acao[1]} target="_blank" rel="noreferrer" onClick={() => s(null)}>{a.acao[0]}</a> : <button onClick={() => { (a.acao![1] as () => void)(); s(null) }}>{a.acao[0]}</button>)}</div> : null
}
/** Janela modal nativa: prende o foco, fecha no Esc e no fundo. */
export function Janela({ titulo, sub, fechar, children, rodape, classe = '' }: { titulo: ReactNode; sub?: ReactNode; fechar: () => void; children: ReactNode; rodape?: ReactNode; classe?: string }) {
  const r = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = r.current!; if (!d.open) d.showModal(); return () => d.close() }, [])
  return <dialog ref={r} className={'janela ' + classe} onCancel={e => { e.preventDefault(); fechar() }} onMouseDown={e => { if (e.target === r.current) fechar() }}><div className="j-corpo"><header><div><h2>{titulo}</h2>{sub && <p>{sub}</p>}</div><button className="j-x" onClick={fechar} aria-label="Fechar"><X /></button></header><div className="j-meio">{children}</div>{rodape && <footer>{rodape}</footer>}</div></dialog>
}
export const Campo = ({ rotulo, dica, erro, children }: { rotulo: string; dica?: string; erro?: string; children: ReactNode }) => <label className={'campo' + (erro ? ' erro' : '')}><span>{rotulo}</span>{dica && <small>{dica}</small>}{children}{erro && <em role="alert">{erro}</em>}</label>
/** Botão que mostra que está trabalhando e não deixa clicar duas vezes. */
export function Botao({ acao, children, className = 'b', disabled, type = 'button', ...o }: { acao?: () => unknown; children: ReactNode; className?: string; disabled?: boolean; type?: 'button' | 'submit'; title?: string; 'aria-label'?: string; form?: string }) {
  const [v, s] = useState(false)
  return <button {...o} type={type} className={className} disabled={disabled || v} aria-busy={v} onClick={acao && (async () => { s(true); try { await acao() } catch (e) { avisarErro(e) } finally { s(false) } })}>{children}</button>
}
export async function copiar(t: string, ok = 'Link copiado') { try { await navigator.clipboard.writeText(t); avisar(ok) } catch { avisarErro(new Error('O navegador não deixou copiar. Selecione o link e copie.')) } }

/* ---------- produto ---------- */
export interface Produto {
  chave: string; nome: string; papeis: Record<string, [string, string]>; empresa: string; exemploEmpresa: string
  demo: Demo; contas: { email: string; nome: string; papel: string; cargo: string }[]; marca: LucideIcon; sobre: string; vitrine: Quadro[]; icones: Record<string, LucideIcon>
  /** Roda uma vez quando a empresa nasce, pra ninguém começar numa tela vazia. */
  primeiros: (b: Banco, empresa: string) => Promise<void>; config?: Linha
}
export interface Membro { id: string; empresa_id: string; usuario_id: string; nome: string; email: string; papel: string; cargo?: string; ativo: boolean; criado_em: string }
export interface Empresa { id: string; produto: string; nome: string; telefone: string; config: Linha }
interface Sessao { banco: Banco; produto: Produto; usuario: Usuario; eu: Membro; empresa: Empresa; empresas: Empresa[]; trocar: (id: string) => void; recarregar: () => Promise<void> }
const C = createContext<Sessao | null>(null)
export const useSessao = () => useContext(C)!
export function criaBanco(p: Produto): Banco { const u = import.meta.env.VITE_SUPABASE_URL, k = import.meta.env.VITE_SUPABASE_ANON_KEY; return u && k ? bancoSupabase(u, k) : bancoDemo(p.demo) }

/** Carrega tabelas da empresa e mantém em dia. Escreveu, chamou recarregar. */
export function useTabelas<T extends Record<string, any[]>>(pedido: Record<keyof T, Opcoes | null>) {
  const { banco, empresa } = useSessao(), [d, s] = useState<T | null>(null), [erro, se] = useState(''), ref = useRef(pedido); ref.current = pedido
  const recarregar = useCallback(async () => { try { const ks = Object.keys(ref.current); const r = await Promise.all(ks.map(k => banco.ler(k, empresa.id, ref.current[k] ?? undefined))); s(Object.fromEntries(ks.map((k, i) => [k, r[i]])) as T); se('') } catch (e) { se((e as Error).message) } }, [banco, empresa.id])
  useEffect(() => { recarregar(); return banco.ouvir(empresa.id, Object.keys(ref.current).filter(t => !['membros', 'empresas', 'convites'].includes(t)), recarregar) }, [recarregar])
  return { d, erro, recarregar }
}

/* ---------- entrada ---------- */
type Modo = 'entrar' | 'criar' | 'recuperar' | 'enviado'
export function Portao({ produto, banco, children }: { produto: Produto; banco: Banco; children: ReactNode }) {
  const rota = useRota(), [st, s] = useState<{ u: Usuario | null; ms: Membro[]; es: Empresa[] } | null>(null), [qual, setQual] = useState<string>(() => { try { return localStorage.getItem('santi-emp-' + produto.chave) ?? '' } catch { return '' } }), [senhaNova, setSN] = useState(false)
  const carregar = useCallback(async () => {
    const u = await banco.sessao(); if (!u) return s({ u: null, ms: [], es: [] })
    const { ms, es } = await minhas(banco, u, produto.chave); s({ u, ms, es })
  }, [banco])
  useEffect(() => { try { const v = sessionStorage.getItem('santi-volta'); if (v) { sessionStorage.removeItem('santi-volta'); location.hash = v } } catch { /* sem armazenamento */ } }, []) // voltou do Google: retoma o convite
  useEffect(() => { carregar().catch(avisarErro); return banco.aoTrocarSessao(m => { if (m === 'PASSWORD_RECOVERY') setSN(true); carregar().catch(avisarErro) }) }, [carregar])
  if (!st) return <div className="abre" role="status"><Marca p={produto} /><p>Abrindo…</p></div>
  if (senhaNova) return <Entrada produto={produto}><NovaSenha banco={banco} pronto={() => setSN(false)} /></Entrada>
  if (rota.tela === 'convite') return <Entrada produto={produto}><Convite produto={produto} banco={banco} token={rota.ident} u={st.u} pronto={async e => { trocar(e); await carregar(); ir('inicio') }} /></Entrada>
  if (!st.u) return <Entrada produto={produto}><Entrar produto={produto} banco={banco} /></Entrada>
  const empresa = st.es.find(e => e.id === qual) ?? st.es[0]
  if (!empresa) return <Entrada produto={produto}><NovaEmpresa produto={produto} banco={banco} pronto={async e => { trocar(e); await carregar() }} /></Entrada>
  function trocar(e: string) { setQual(e); try { localStorage.setItem('santi-emp-' + produto.chave, e) } catch { /* sem armazenamento */ } }
  return <C.Provider value={{ banco, produto, usuario: st.u, eu: st.ms.find(m => m.empresa_id === empresa.id)!, empresa, empresas: st.es, trocar, recarregar: carregar }} key={empresa.id + st.u.id}>{children}</C.Provider>
}
async function minhas(b: Banco, u: Usuario, produto: string): Promise<{ ms: Membro[]; es: Empresa[] }> { const r = await b.chamar<{ membros: Membro[]; empresas: Empresa[] }>('minhas_empresas'); const es = r.empresas.filter(e => e.produto === produto); return { es, ms: r.membros.filter(m => m.usuario_id === u.id) } }

const Senha = ({ v, s, novo }: { v: string; s: (x: string) => void; novo?: boolean }) => { const [ver, sv] = useState(false); return <div className="ac-senha"><input type={ver ? 'text' : 'password'} value={v} onChange={e => s(e.target.value)} autoComplete={novo ? 'new-password' : 'current-password'} required minLength={novo ? 8 : 1} /><button type="button" onClick={() => sv(!ver)} aria-label={ver ? 'Esconder senha' : 'Mostrar senha'}>{ver ? <EyeOff /> : <Eye />}</button></div> }
function useEnvio() { const [erro, se] = useState(''), [v, sv] = useState(false); return { erro, v, enviar: (f: () => Promise<unknown>) => async (e: FormEvent) => { e.preventDefault(); se(''); sv(true); try { await f() } catch (x) { se((x as Error).message) } finally { sv(false) } } } }

/** Só aparece quando o login com Google está ligado (VITE_LOGIN_GOOGLE). */
const Google = ({ banco }: { banco: Banco }) => banco.google ? <><button type="button" className="ac-g" onClick={() => { try { if (location.hash.startsWith('#convite')) sessionStorage.setItem('santi-volta', location.hash) } catch { /* sem armazenamento */ } banco.google!().catch(avisarErro) }}><FcGoogle />Entrar com Google</button><p className="ac-ou">ou entre com e-mail</p></> : null
function Entrar({ produto: p, banco }: { produto: Produto; banco: Banco }) {
  const [modo, sm] = useState<Modo>('entrar'), [email, se] = useState(''), [senha, ss] = useState(''), { erro, v, enviar } = useEnvio()
  if (modo === 'enviado') return <div className="ac"><header><h1>Confira seu e-mail</h1><p>Se {email} tiver conta, o link pra trocar a senha chega em alguns minutos.{banco.demo && ' Na demonstração nenhum e-mail sai de verdade.'}</p></header><button className="ac-link" onClick={() => sm('entrar')}>Voltar</button></div>
  return <div className="ac"><header><h1>{modo === 'entrar' ? `Boas-vindas ao ${p.nome}` : modo === 'criar' ? 'Crie sua conta' : 'Esqueceu a senha?'}</h1><p>{modo === 'entrar' ? p.sobre : modo === 'criar' ? 'Depois você cadastra a empresa e convida a equipe.' : 'Mandamos um link pra você escolher outra.'}</p></header>{modo !== 'recuperar' && <Google banco={banco} />}
    {banco.demo && modo === 'entrar' && <><div className="ac-demo" role="group" aria-label="Entrar na demonstração como"><p>Entrar na demonstração como</p>{p.contas.map(c => { const I = p.icones[c.cargo]; return <button key={c.email} title={p.papeis[c.cargo][1]} onClick={() => banco.entrar(c.email, 'demo1234').catch(avisarErro)}><I />{c.papel}</button> })}</div><p className="ac-ou">ou entre com e-mail</p></>}
    <form onSubmit={enviar(async () => { if (modo === 'entrar') await banco.entrar(email, senha); else if (modo === 'criar') await banco.criarConta(email, senha); else { await banco.recuperar(email); sm('enviado') } })}>
      <Campo rotulo="E-mail"><input type="email" value={email} onChange={e => se(e.target.value)} placeholder="voce@exemplo.com" autoComplete="email" required /></Campo>
      {modo !== 'recuperar' && <Campo rotulo="Senha" dica={modo === 'criar' ? 'Pelo menos 8 caracteres' : undefined}><Senha v={senha} s={ss} novo={modo === 'criar'} /></Campo>}
      {erro && <p className="ac-erro" role="alert">{erro}</p>}<button className="ac-ir" disabled={v}>{v ? 'Um instante…' : modo === 'entrar' ? 'Entrar' : modo === 'criar' ? 'Criar conta' : 'Mandar link'}</button></form>
    <div className="ac-pe">{modo === 'entrar' ? <><button className="ac-link" onClick={() => sm('criar')}>Criar conta pra minha empresa</button><button className="ac-link" onClick={() => sm('recuperar')}>Esqueci a senha</button></> : <button className="ac-link" onClick={() => sm('entrar')}>Já tenho conta</button>}</div></div>
}
function NovaEmpresa({ produto: p, banco, pronto }: { produto: Produto; banco: Banco; pronto: (e: string) => Promise<void> }) {
  const [n, sn] = useState(''), [t, st] = useState(''), [eu, seu] = useState(''), { erro, v, enviar } = useEnvio()
  return <div className="ac"><header><h1>Vamos abrir {p.empresa}</h1><p>Você entra como dono. Depois convida a equipe com um link.</p></header><form onSubmit={enviar(async () => { const e = await banco.chamar<string>('criar_empresa', { produto: p.chave, nome: n, telefone: t, meu_nome: eu, config: p.config ?? {} }); await p.primeiros(banco, e); await pronto(e) })}>
    <Campo rotulo="Nome da empresa"><input value={n} onChange={e => sn(e.target.value)} placeholder={p.exemploEmpresa} required minLength={2} maxLength={80} /></Campo><Campo rotulo="Seu nome"><input value={eu} onChange={e => seu(e.target.value)} autoComplete="name" required minLength={2} /></Campo><Campo rotulo="WhatsApp da empresa" dica="Aparece pro cliente"><input type="tel" value={t} onChange={e => st(fone(e.target.value))} inputMode="tel" /></Campo>
    {erro && <p className="ac-erro" role="alert">{erro}</p>}<button className="ac-ir" disabled={v}>{v ? 'Preparando…' : 'Começar'}</button></form><button className="ac-link" onClick={() => banco.sair()}>Sair</button></div>
}
function Convite({ produto: p, banco, token, u, pronto }: { produto: Produto; banco: Banco; token: string; u: Usuario | null; pronto: (e: string) => Promise<void> }) {
  const [c, sc] = useState<any>(undefined), [nome, sn] = useState(''), [email, se] = useState(''), [senha, ss] = useState(''), [tem, st] = useState(false), { erro, v, enviar } = useEnvio()
  useEffect(() => { banco.chamar('ver_convite', { t: token }).then(r => { sc(r); sn(r?.nome ?? '') }).catch(() => sc(null)) }, [token])
  if (c === undefined) return <p className="ac-esp">Abrindo convite…</p>
  if (!c) return <div className="ac"><header><h1>Este convite não vale mais</h1><p>Ele expira em 7 dias e só serve uma vez. Peça outro pra quem te chamou.</p></header><button className="ac-link" onClick={() => ir('inicio')}>Ir pro início</button></div>
  return <div className="ac"><header><h1>{c.empresa} te chamou</h1><p>Você entra como <b>{c.cargo || p.papeis[c.papel]?.[0]}</b>. {p.papeis[c.papel]?.[1]}.</p></header>{!u && <Google banco={banco} />}<form onSubmit={enviar(async () => { if (!u) await (tem ? banco.entrar(email, senha) : banco.criarConta(email, senha)); await pronto(await banco.chamar('aceitar_convite', { t: token, meu_nome: nome })) })}>
    <Campo rotulo="Seu nome"><input value={nome} onChange={e => sn(e.target.value)} required minLength={2} /></Campo>{!u && <><Campo rotulo="E-mail"><input type="email" value={email} onChange={e => se(e.target.value)} required autoComplete="email" /></Campo><Campo rotulo={tem ? 'Sua senha' : 'Crie uma senha'} dica={tem ? undefined : 'Pelo menos 8 caracteres'}><Senha v={senha} s={ss} novo={!tem} /></Campo></>}{u && <p>Entrando com {u.email}</p>}
    {erro && <p className="ac-erro" role="alert">{erro}</p>}<button className="ac-ir" disabled={v}>{v ? 'Um instante…' : 'Entrar na equipe'}</button></form>{!u && <button className="ac-link" onClick={() => st(!tem)}>{tem ? 'Ainda não tenho conta' : 'Já tenho conta'}</button>}</div>
}
function NovaSenha({ banco, pronto }: { banco: Banco; pronto: () => void }) { const [s, ss] = useState(''), { erro, v, enviar } = useEnvio(); return <div className="ac"><header><h1>Escolha uma senha nova</h1></header><form onSubmit={enviar(async () => { await banco.novaSenha(s); avisar('Senha trocada'); pronto() })}><Campo rotulo="Senha nova" dica="Pelo menos 8 caracteres"><Senha v={s} s={ss} novo /></Campo>{erro && <p className="ac-erro" role="alert">{erro}</p>}<button className="ac-ir" disabled={v}>Salvar senha</button></form></div> }

/* ---------- equipe (só o dono) ---------- */
/** Nome do cargo na tela. O acesso vem de papel; cargo é só como a empresa chama. */
export const nomeCargo = (p: Produto, m: { papel: string; cargo?: string }) => m.cargo || p.papeis[m.papel]?.[0] || ''
/** Escolhe um cargo do sistema ou digita um novo e diz qual acesso ele tem. */
function Cargo({ papel, cargo, usados, mudar, rotulo, disabled }: { papel: string; cargo: string; usados: { papel: string; cargo?: string }[]; mudar: (x: { papel: string; cargo: string }) => void; rotulo: string; disabled?: boolean }) {
  const { produto: p } = useSessao(), ks = Object.keys(p.papeis), op = (k: string, c: string) => ({ v: `${k}:${c}`, n: c || p.papeis[k][0], s: c ? `Acesso de ${p.papeis[k][0]}` : p.papeis[k][1], I: p.icones[k] })
  const seus = [...new Set([{ papel, cargo }, ...usados].filter(x => x.cargo).map(x => `${x.papel}:${x.cargo}`))].sort().map(v => op(v.split(':')[0], v.slice(v.indexOf(':') + 1)))
  return <Combo rotulo={rotulo} disabled={disabled} valor={`${papel}:${cargo}`} ops={[...ks.map(k => op(k, '')), ...seus]} mudar={v => mudar({ papel: v.split(':')[0], cargo: v.slice(v.indexOf(':') + 1) })} tituloLivre={t => `Criar o cargo "${t}"`} livre={t => t.length > 1 && t.length <= 40 ? [papel, ...ks.slice(1), ks[0]].filter((k, i, a) => a.indexOf(k) === i).map(k => op(k, t)) : []} />
}
export function Equipe() {
  const { banco, empresa, produto: p, eu } = useSessao(), { d, recarregar } = useTabelas<{ membros: Membro[]; convites: Linha[] }>({ membros: null, convites: null }), [novo, sn] = useState(false), [feito, sf] = useState<Linha | null>(null), [nome, snm] = useState(''), [cg, scg] = useState({ papel: Object.keys(p.papeis)[1], cargo: '' })
  if (!d) return <p className="ac-esp">Carregando equipe…</p>
  const abertos = d.convites.filter(c => !c.usado_em && (!c.expira_em || new Date(c.expira_em) > new Date())), url = feito ? link('convite', feito.token) : '', msg = feito ? `Oi, ${feito.nome}! Entre na equipe da ${empresa.nome} por aqui: ${url}` : '', usados = [...d.membros, ...abertos] as Membro[]
  const mudar = async (m: Membro, l: Linha, t: string) => { await banco.mudar('membros', m.id, l); await recarregar(); avisar(t, l.ativo === false ? ['Desfazer', () => mudar(m, { ativo: true }, `${m.nome} voltou`).catch(avisarErro)] : undefined) }
  return <div className="eq"><header><h1>Equipe</h1><button className="b p" onClick={() => { sf(null); snm(''); sn(true) }}><UserPlus />Convidar</button></header>
    <ul>{[...d.membros].sort((a, b) => +b.ativo - +a.ativo || a.nome.localeCompare(b.nome)).map(m => <li key={m.id} className={m.ativo ? '' : 'off'}><i>{m.nome.split(' ').map(x => x[0]).slice(0, 2).join('')}</i><div><b>{m.nome}{m.id === eu.id && ' (você)'}</b><small>{m.email}{m.cargo && `, acesso de ${p.papeis[m.papel][0]}`}</small></div><Cargo rotulo={'Cargo de ' + m.nome} papel={m.papel} cargo={m.cargo ?? ''} usados={usados} disabled={!m.ativo} mudar={x => mudar(m, x, `${m.nome}: ${nomeCargo(p, x)}`).catch(e => { avisarErro(e); recarregar() })} />{m.id !== eu.id ? <Botao className={m.ativo ? 'b d' : 'b o'} acao={() => mudar(m, { ativo: !m.ativo }, m.ativo ? `${m.nome} não entra mais` : `${m.nome} voltou`)}>{m.ativo ? <UserX /> : <UserCheck />}{m.ativo ? 'Desativar' : 'Reativar'}</Botao> : <span />}</li>)}</ul>
    {abertos.length > 0 && <><h2>Convites esperando</h2><ul>{abertos.map(c => <li key={c.id}><i><Link2 /></i><div><b>{c.nome || 'Sem nome'}</b><small>{nomeCargo(p, c as Membro)}. Vale 7 dias</small></div><button className="b" onClick={() => { sf(c); sn(true) }}><Link2 />Ver link</button><Botao className="b d" acao={async () => { await banco.tirar('convites', c.id); await recarregar(); avisar('Convite cancelado') }}><X />Cancelar</Botao></li>)}</ul></>}
    {novo && <Janela titulo={feito ? 'Convite pronto' : 'Convidar pra equipe'} sub={feito ? 'Serve uma vez e vale 7 dias.' : undefined} fechar={() => sn(false)} rodape={feito ? <><Botao acao={() => copiar(url)}><Copy />Copiar link</Botao><a className="b p" href={zap('', msg)} target="_blank" rel="noreferrer"><IconeZap />Mandar no WhatsApp</a></> : <Botao className="b p" disabled={nome.trim().length < 2} acao={async () => { const [c] = await banco.por('convites', { empresa_id: empresa.id, nome: nome.trim(), ...cg }); sf(c); await recarregar() }}><UserPlus />Criar convite</Botao>}>
      {feito ? <><input readOnly value={url} onFocus={e => e.target.select()} aria-label="Link do convite" />{banco.demo && <p className="nota">Na demonstração o link só abre neste navegador. <button className="ac-link" onClick={() => { sn(false); banco.sair().then(() => ir('convite', feito.token)) }}>Abrir como convidado</button></p>}</> : <><Campo rotulo="Nome"><input value={nome} onChange={e => snm(e.target.value)} autoFocus /></Campo><Campo rotulo="Cargo" dica={p.papeis[cg.papel][1]}><Cargo rotulo="Cargo" {...cg} usados={usados} mudar={scg} /></Campo></>}</Janela>}</div>
}
/** Menu da conta. Na demonstração também troca de cargo sem sair. */
export function Conta({ children }: { children?: ReactNode }) {
  const { banco, eu, produto: p, empresa, empresas, trocar } = useSessao(), [a, s] = useState(false), r = useRef<HTMLDivElement>(null), escuro = useEscuro()
  useEffect(() => { const f = (e: Event) => { if (!r.current?.contains(e.target as Node)) s(false) }, k = (e: KeyboardEvent) => e.key === 'Escape' && s(false); document.addEventListener('mousedown', f); document.addEventListener('keydown', k); return () => { document.removeEventListener('mousedown', f); document.removeEventListener('keydown', k) } }, [])
  return <div className="conta" ref={r}><button className="conta-b" aria-expanded={a} onClick={() => s(!a)}><i aria-hidden>{eu.nome.split(' ').map(x => x[0]).slice(0, 2).join('')}</i><span>{eu.nome.split(' ')[0]}<small>{nomeCargo(p, eu)}</small></span></button>
    {a && <div className="conta-m"><p><b>{eu.nome}</b><small>{empresa.nome}</small></p>{children && <div onClick={() => s(false)}>{children}</div>}{empresas.length > 1 && empresas.filter(e => e.id !== empresa.id).map(e => <button key={e.id} onClick={() => trocar(e.id)}><ArrowLeftRight />Ir pra {e.nome}</button>)}
      {banco.demo && <div className="conta-d"><small>Demonstração: ver como</small>{p.contas.filter(c => c.email !== eu.email).map(c => { const I = p.icones[c.cargo]; return <button key={c.email} onClick={() => { ir('inicio'); banco.entrar(c.email, 'demo1234') }}><I />{c.papel}</button> })}<button onClick={() => (banco as any).zerar()}><RotateCcw />Restaurar dados de exemplo</button></div>}<button onClick={trocarTema}>{escuro ? <Sun /> : <Moon />}{escuro ? 'Tema claro' : 'Tema escuro'}</button><button onClick={() => { ir('inicio'); banco.sair() }}><LogOut />Sair</button></div>}</div>
}
