import { Check, ChevronDown, type LucideIcon } from 'lucide-react'
import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { semAcento } from './util'
export interface Opcao { v: string; n: string; s?: string; I?: LucideIcon }
/** Lista em que dá pra digitar. Clica e escolhe, ou escreve e filtra.
 *  texto: o valor é o próprio texto e a lista só sugere. livre: opções extras pra quando o que foi digitado não existe. */
export function Combo({ valor, ops, mudar, rotulo, texto, livre, tituloLivre, disabled, placeholder, autoFocus }: { valor: string; ops: Opcao[]; mudar: (v: string) => void; rotulo: string; texto?: boolean; livre?: (t: string) => Opcao[]; tituloLivre?: (t: string) => string; disabled?: boolean; placeholder?: string; autoFocus?: boolean }) {
  const u = useId(), caixa = useRef<HTMLSpanElement>(null), inp = useRef<HTMLInputElement>(null), lista = useRef<HTMLDivElement>(null), [aberto, sa] = useState(false), [q, sq] = useState<string | null>(null), [i, si] = useState(-1)
  const alvo = semAcento((q ?? '').trim()), achou = alvo ? ops.filter(o => semAcento(o.n).includes(alvo)).sort((a, b) => +semAcento(b.n).startsWith(alvo) - +semAcento(a.n).startsWith(alvo)) : ops
  const novos = livre && alvo && !ops.some(o => semAcento(o.n) === alvo) ? livre(q!.trim()) : [], l = [...achou, ...novos], ve = aberto && !disabled && (l.length > 0 || !texto)
  const abrir = () => { if (aberto) return; sa(true); sq(null); si(texto ? -1 : Math.max(0, ops.findIndex(o => o.v === valor))); inp.current?.select() }, fechar = () => { sa(false); sq(null) }, escolher = (o?: Opcao) => { if (o) mudar(o.v); fechar() }
  useLayoutEffect(() => {
    const e = lista.current as any; if (!ve || !e) return
    if (e.showPopover && !e.matches(':popover-open')) e.showPopover() // fica acima da janela aberta e não é cortada por ela
    const por = () => { const r = caixa.current!.getBoundingClientRect(), alt = visualViewport?.height ?? innerHeight, baixo = alt - r.bottom - 14, cima = baixo < Math.min(e.scrollHeight, 220) && r.top > baixo, w = Math.min(Math.max(r.width, 280), innerWidth - 16); Object.assign(e.style, { width: w + 'px', left: Math.max(8, Math.min(r.left, innerWidth - w - 8)) + 'px', maxHeight: Math.min(330, (cima ? r.top - 14 : baixo)) + 'px', top: cima ? 'auto' : r.bottom + 6 + 'px', bottom: cima ? innerHeight - r.top + 6 + 'px' : 'auto' }) }
    por(); addEventListener('scroll', por, true); addEventListener('resize', por); return () => { removeEventListener('scroll', por, true); removeEventListener('resize', por) }
  }, [ve, l.length])
  useLayoutEffect(() => { if (ve) lista.current?.querySelector('.on')?.scrollIntoView({ block: 'nearest' }) }, [i, ve])
  const tecla = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!aberto) return abrir(); if (l.length) si((i + (e.key === 'ArrowDown' ? 1 : i < 0 ? 0 : -1) + l.length) % l.length) }
    else if (e.key === 'Enter' && ve && l[i]) { e.preventDefault(); escolher(l[i]) }
    else if (e.key === 'Escape' && ve) { e.preventDefault(); e.stopPropagation(); fechar() }
  }
  const item = (o: Opcao, k: number) => <div key={o.v} id={`${u}${k}`} role="option" aria-selected={o.v === valor} className={k === i ? 'on' : ''} onPointerMove={() => i !== k && si(k)} onClick={() => escolher(o)}>{o.I && <o.I />}<span>{o.n}{o.s && <small>{o.s}</small>}</span>{o.v === valor && <Check />}</div>
  return <span className="cb" ref={caixa}><input ref={inp} role="combobox" aria-label={rotulo} aria-expanded={ve} aria-controls={u} aria-autocomplete="list" aria-activedescendant={ve && l[i] ? `${u}${i}` : undefined} autoComplete="off" spellCheck={false} autoFocus={autoFocus} disabled={disabled} placeholder={placeholder}
    value={q ?? (texto ? valor : ops.find(o => o.v === valor)?.n ?? '')} onClick={abrir} onKeyDown={tecla} onBlur={fechar} onChange={e => { sa(true); sq(e.target.value); si(texto ? -1 : 0); if (texto) mudar(e.target.value) }} /><ChevronDown aria-hidden />
    {ve && <div ref={lista} id={u} role="listbox" aria-label={rotulo} className="cb-l" {...{ popover: 'manual' }} onPointerDown={e => e.preventDefault()} onClick={e => e.preventDefault()}>{achou.map(item)}{novos.length > 0 && <><p>{tituloLivre?.(q!.trim())}</p>{novos.map((o, k) => item(o, achou.length + k))}</>}{!l.length && <p>Nada com esse nome</p>}</div>}</span>
}
