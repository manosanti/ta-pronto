import { ArrowLeft, MapPin, Clock, CircleX } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Banco } from './base/banco'
import { IconeZap, avisar, avisarErro, ir } from './base/nucleo'
import { dm, rs, zap } from './base/util'
import { Compor, Fio } from './Conversa'
import { ETAPAS } from './produto'
export function PaginaCliente({ banco, token }: { banco: Banco; token: string }) {
  const [d, s] = useState<any>(undefined), [inf, si] = useState(false), carregar = () => banco.chamar('ver_ordem', { t: token }).then(s).catch(e => { avisarErro(e); s((x: any) => x ?? null) })
  useEffect(() => { carregar(); const i = setInterval(() => document.visibilityState === 'visible' && carregar(), 15000); return () => clearInterval(i) }, [token])
  if (d === undefined) return <p className="ac-esp">Abrindo…</p>
  if (!d) return <main className="cli-n"><h1>Não achamos este conserto</h1><p>Confira se o link veio inteiro ou fale com a loja.</p></main>
  const total = +d.valor + d.extras.filter((x: any) => x.situacao === 'aprovado').reduce((a: number, x: any) => a + +x.valor, 0), pend = d.extras.some((x: any) => x.situacao === 'pendente'), T = ['Seu aparelho está na fila', 'Estamos vendo o que ele tem', 'Seu aparelho está na bancada', 'Tá pronto! Pode vir buscar', 'Entregue. Bom uso!'], gar = d.entregue_em && new Date(+new Date(d.entregue_em) + d.garantia_dias * 864e5)
  return <main className="cli"><header><div><small>{d.loja.nome}, OS {d.numero}</small><h1>{pend ? `${d.cliente}, precisamos do seu ok` : T[d.etapa]}</h1><p>{d.aparelho}. {d.etapa < 3 && d.prazo ? `Previsão: ${dm(d.prazo)}. ` : ''}Total {rs(total)}{gar && `. Garantia até ${gar.toLocaleDateString('pt-BR')}`}</p></div><ol aria-label={`Etapa: ${ETAPAS[d.etapa]}`}>{ETAPAS.slice(0, 4).map((e, i) => <li key={e} className={i <= d.etapa ? 'f' : ''}>{e}</li>)}</ol><button className="ac-link" onClick={() => si(!inf)}>{inf ? <CircleX /> : <MapPin />}{inf ? 'Esconder' : 'Endereço e horário'}</button>{inf && <p className="inf">{d.loja.endereco && <a target="_blank" rel="noreferrer" href={'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(d.loja.endereco)}><MapPin size={17} />{d.loja.endereco}</a>}{d.loja.horario && <span><Clock size={17} />{d.loja.horario}</span>}{d.loja.telefone && <a target="_blank" rel="noreferrer" href={zap(d.loja.telefone, `Oi! É sobre a OS ${d.numero}.`)}><IconeZap />{d.loja.telefone}</a>}</p>}</header>
    <Fio ms={d.mensagens} extras={d.extras} eu="cliente" fotos={Object.fromEntries(d.mensagens.filter((m: any) => m.foto).map((m: any) => [m.id, m.foto]))} nome="Você" total={total} responder={async (x, aprova) => { s(await banco.chamar('cliente_responde', { t: token, extra: x.id, aprova })); avisar(aprova ? 'Aprovado. A loja já pode continuar.' : 'Tudo bem. A loja segue só com o combinado.') }} />
    <Compor enviar={async texto => s(await banco.chamar('cliente_fala', { t: token, texto }))} rapidas={d.etapa === 3 ? ['Passo aí hoje', 'Que horas fecha?'] : ['Alguma novidade?', 'Valeu!']} antes={banco.demo ? <button onClick={() => history.length > 1 ? history.back() : ir('inicio')}><ArrowLeft size={17} />Voltar pra loja</button> : undefined} /></main>
}
