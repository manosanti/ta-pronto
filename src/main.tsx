import { createRoot } from 'react-dom/client'
import { Avisos, Portao, criaBanco, useRota } from './base/nucleo'
import './base/estrutura.css'
import './estilo.css'
import { App } from './App'
import { PaginaCliente } from './Cliente'
import { produto } from './produto'
const banco = criaBanco(produto)
function Raiz() { const r = useRota(); return <>{r.tela === 'link' ? <PaginaCliente banco={banco} token={r.ident} key={r.ident} /> : <Portao produto={produto} banco={banco}><App /></Portao>}<Avisos /></> }
createRoot(document.getElementById('raiz')!).render(<Raiz />)
