import { FaWhatsapp } from 'react-icons/fa6'
import { useEffect, useState, type ReactNode } from 'react'
import type { Produto } from './nucleo'
import { BotaoTema, useEscuro } from './tema'

export const IconeZap = () => <FaWhatsapp className="i-zap" aria-hidden />
export const Marca = ({ p }: { p: Produto }) => <span className="en-m"><i><p.marca /></i>{p.nome}</span>
/** Um quadro da vitrine do login: a tela do produto (clara e escura) ou algo vivo, como o 3D. */
export interface Quadro { imagem?: [string, string]; vivo?: (p: { escuro: boolean }) => JSX.Element; titulo: [string, string]; texto?: string; largura?: number }

/** Tudo que acontece antes de entrar: login, conta nova, senha, convite. Formulário de um lado, produto do outro. */
export function Entrada({ produto: p, children }: { produto: Produto; children: ReactNode }) {
  const [larga, sl] = useState(() => innerWidth > 960)
  useEffect(() => { const f = () => sl(innerWidth > 960); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [])
  return <div className="en"><div className="en-f"><header><BotaoTema /></header><main><Marca p={p} />{children}</main></div>{larga && <Vitrine q={p.vitrine} />}</div>
}
function Vitrine({ q }: { q: Quadro[] }) {
  const [i, si] = useState(0), [pausa, sp] = useState(false), escuro = useEscuro()
  useEffect(() => { if (pausa || matchMedia('(prefers-reduced-motion:reduce)').matches) return; const t = setTimeout(() => si((i + 1) % q.length), 7000); return () => clearTimeout(t) }, [i, pausa])
  return <aside className="en-v" aria-label="Sobre o produto" onPointerEnter={() => sp(true)} onPointerLeave={() => sp(false)}>
    <div className="en-tela">{q.map((x, k) => <div key={k} className={'en-s' + (k === i ? ' on' : '') + (x.vivo ? ' vivo' : '')} aria-hidden={k !== i}>{x.vivo ? <x.vivo escuro={escuro} /> : <img src={x.imagem![escuro ? 1 : 0]} alt="" style={{ width: `max(${x.largura ?? 1180}px,calc(100% - 44px))` }} />}</div>)}</div>
    <div className="en-t"><h2 key={i}><em>{q[i].titulo[0]}</em> {q[i].titulo[1]}</h2>{q[i].texto && <p>{q[i].texto}</p>}<div className="en-d">{q.map((x, k) => <button key={k} aria-label={x.titulo.join(' ')} aria-current={k === i || undefined} onClick={() => si(k)} />)}</div></div></aside>
}
