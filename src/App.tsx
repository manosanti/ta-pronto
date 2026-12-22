import { BarChart3, Check, MessageSquareCheck, MessagesSquare, Store, Users, Wrench } from 'lucide-react'
import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { Botao, BotaoTema, Campo, Conta, Equipe, avisar, useRota, useSessao, useTabelas } from './base/nucleo'
import { fone, num, somaDias } from './base/util'
import { Bancada } from './Bancada'
import { Conversas } from './Conversas'
import { Novo } from './Novo'
import { Relatorio } from './Relatorio'
import type { Cliente, D, Extra, Mensagem, Ordem } from './produto'

export interface Loja {
  d: D; recarregar: () => Promise<void>; cliente: (o: Ordem) => Cliente; extras: (o: Ordem) => Extra[]; ultima: (o: Ordem) => Mensagem | undefined
  /** Mensagens do cliente que ninguém da loja abriu ainda. */
  novas: (o: Ordem) => number; total: (o: Ordem) => number; balcao: boolean; novo: () => void
}
const C = createContext<Loja | null>(null)
export const useLoja = () => useContext(C)!

export function App() {
  const { eu, empresa } = useSessao(), r = useRota(), dono = eu.papel === 'dono', tecnico = eu.papel === 'tecnico', [novo, sn] = useState(false)
  // A foto não vem na lista: são até 400 KB cada. Ela só é buscada quando a conversa abre.
  const { d, erro, recarregar } = useTabelas<D>({ tap_clientes: null, tap_ordens: null, tap_extras: null, membros: null, tap_mensagens: { colunas: 'id,ordem_id,autor,membro_id,tipo,texto,extra_id,criado_em', desde: ['criado_em', somaDias(new Date(), -60).toISOString()] } })
  const loja = useMemo<Loja | null>(() => {
    if (!d) return null
    const cl = new Map(d.tap_clientes.map(c => [c.id, c])), ms = new Map<string, Mensagem[]>(), xs = new Map<string, Extra[]>()
    for (const m of d.tap_mensagens) (ms.get(m.ordem_id) ?? ms.set(m.ordem_id, []).get(m.ordem_id)!).push(m)
    for (const x of d.tap_extras) (xs.get(x.ordem_id) ?? xs.set(x.ordem_id, []).get(x.ordem_id)!).push(x)
    ms.forEach(l => l.sort((a, b) => a.criado_em < b.criado_em ? -1 : 1))
    return { d, recarregar, balcao: !tecnico, novo: () => sn(true), cliente: o => cl.get(o.cliente_id) ?? { id: '', nome: 'Cliente', telefone: '' }, extras: o => xs.get(o.id) ?? [], ultima: o => ms.get(o.id)?.at(-1), novas: o => (ms.get(o.id) ?? []).filter(m => m.autor === 'cliente' && m.criado_em > o.lida_em).length, total: o => +o.valor + (xs.get(o.id) ?? []).filter(x => x.situacao === 'aprovado').reduce((a, x) => a + +x.valor, 0) }
  }, [d, recarregar, tecnico])
  useEffect(() => { const f = (e: KeyboardEvent) => { if ((e.target as HTMLElement).matches('input,textarea,select') || document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === 'n' && !tecnico) sn(true); if (e.key === '/') { e.preventDefault(); document.querySelector<HTMLInputElement>('.bu input')?.focus() } }; addEventListener('keydown', f); return () => removeEventListener('keydown', f) }, [tecnico])
  if (!loja) return <p className="ac-esp">{erro || 'Abrindo as conversas…'}</p>
  const pode = ['conversas', 'os', 'bancada', ...(dono ? ['relatorio', 'loja', 'equipe'] : [])], tela = pode.includes(r.tela) ? r.tela : tecnico ? 'bancada' : 'conversas', nao = loja.d.tap_ordens.filter(o => o.etapa < 4 && loja.novas(o)).length
  const nav = [['conversas', 'Conversas', MessagesSquare, nao], ['bancada', 'Bancada', Wrench, 0], dono && ['relatorio', 'Relatório', BarChart3, 0], dono && ['equipe', 'Equipe', Users, 0], dono && ['loja', 'Loja', Store, 0]].filter(Boolean) as [string, string, any, number][]
  return <C.Provider value={loja}><div className={'app t-' + tela}><nav className="trilho" aria-label="Principal"><b className="marca" title={empresa.nome} aria-hidden><MessageSquareCheck size={24} /></b>{nav.map(([k, n, I, q]) => <a key={k} href={'#' + k} aria-current={tela === k || (k === 'conversas' && tela === 'os') ? 'page' : undefined}><span><I size={23} strokeWidth={1.9} />{q > 0 && <i>{q}<em> sem ler</em></i>}</span>{n}</a>)}<div className="trilho-p"><BotaoTema /><Conta /></div></nav>
    {tela === 'bancada' ? <Bancada /> : tela === 'relatorio' ? <Relatorio /> : tela === 'equipe' ? <main className="folha"><Equipe /></main> : tela === 'loja' ? <DadosLoja /> : <Conversas ident={tela === 'os' ? r.ident : ''} />}</div>
    {novo && <Novo fechar={() => sn(false)} />}</C.Provider>
}
function DadosLoja() {
  const { banco, empresa, recarregar } = useSessao(), c = empresa.config, [v, s] = useState({ nome: empresa.nome, telefone: empresa.telefone, endereco: c.endereco ?? '', horario: c.horario ?? '', garantia: String(c.garantia ?? 90) }), p = (k: keyof typeof v) => (e: { target: { value: string } }) => s({ ...v, [k]: k === 'telefone' ? fone(e.target.value) : e.target.value })
  return <main className="folha"><h1>Loja</h1><p className="sub">O cliente vê isto no link do conserto e no comprovante.</p><div className="form"><Campo rotulo="Nome"><input value={v.nome} onChange={p('nome')} maxLength={80} /></Campo><Campo rotulo="WhatsApp"><input inputMode="tel" value={v.telefone} onChange={p('telefone')} /></Campo><Campo rotulo="Endereço"><input value={v.endereco} onChange={p('endereco')} maxLength={140} /></Campo><Campo rotulo="Horário"><input value={v.horario} onChange={p('horario')} maxLength={140} placeholder="Seg a sex, 9h às 18h" /></Campo><Campo rotulo="Garantia padrão, em dias" dica="Vale pra consertos novos. O balcão pode mudar em cada um."><input inputMode="numeric" value={v.garantia} onChange={p('garantia')} /></Campo>
    <Botao className="b p" disabled={v.nome.trim().length < 2} acao={async () => { await banco.mudar('empresas', empresa.id, { nome: v.nome.trim(), telefone: v.telefone, config: { ...c, endereco: v.endereco.trim(), horario: v.horario.trim(), garantia: Math.max(0, Math.round(num(v.garantia))) } }); await recarregar(); avisar('Dados salvos') }}><Check />Salvar</Botao></div></main>
}
