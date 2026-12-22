import { Moon, Sun } from 'lucide-react'
import { useSyncExternalStore } from 'react'
/** Claro ou escuro. Começa pelo aparelho e, depois que a pessoa troca, fica o que ela escolheu.
 *  A escolha mora em data-tema, separada do data-theme e do style que quem hospeda a página pode pôr no html. */
const K = 'santi-tema', raiz = document.documentElement, mq = matchMedia('(prefers-color-scheme:dark)')
try { const t = localStorage.getItem(K); if (t === 'light' || t === 'dark') raiz.dataset.tema = t } catch { /* sem armazenamento */ }
const ler = () => { const t = raiz.dataset.tema ?? raiz.dataset.theme; return t ? t === 'dark' : mq.matches }
const ouvir = (f: () => void) => { const o = new MutationObserver(f); o.observe(raiz, { attributes: true, attributeFilter: ['data-tema', 'data-theme'] }); mq.addEventListener('change', f); return () => { o.disconnect(); mq.removeEventListener('change', f) } }
export const useEscuro = () => useSyncExternalStore(ouvir, ler)
export const trocarTema = () => { const t = ler() ? 'light' : 'dark'; raiz.dataset.tema = t; try { localStorage.setItem(K, t) } catch { /* sem armazenamento */ } }
export function BotaoTema() { const e = useEscuro(); return <button type="button" className="tema" onClick={trocarTema} title={e ? 'Tema claro' : 'Tema escuro'} aria-label={e ? 'Usar tema claro' : 'Usar tema escuro'}>{e ? <Sun /> : <Moon />}</button> }
