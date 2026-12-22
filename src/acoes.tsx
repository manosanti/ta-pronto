import { Copy, HandCoins, PackageCheck, Printer } from 'lucide-react'
import qrcode from 'qrcode-generator'
import { useMemo, useState } from 'react'
import { Botao, Campo, IconeZap, Janela, avisar, copiar, useSessao } from './base/nucleo'
import { dm, link, nome1, num, rs, somaDias, zap } from './base/util'
import { useLoja } from './App'
import { ETAPAS, TESTES, type Ordem } from './produto'

/** Tudo que muda um conserto passa por aqui, da conversa e da bancada. */
export function useAcoes() {
  const { banco, eu, empresa } = useSessao(), { recarregar, cliente, total } = useLoja()
  const falar = async (o: Ordem, m: Record<string, unknown>) => { await banco.por('tap_mensagens', { empresa_id: empresa.id, ordem_id: o.id, autor: 'loja', membro_id: eu.id, ...m }); await recarregar() }
  const aviso = (o: Ordem, e = o.etapa) => { const c = cliente(o), n = nome1(c.nome), u = link('link', o.token); return zap(c.telefone, e === 3 ? `${n}, tá pronto! Seu ${o.aparelho} já pode ser retirado. Total: ${rs(total(o))}. Veja a foto e o horário da loja: ${u}` : `Oi, ${n}! Acompanhe o conserto do seu ${o.aparelho} e fale com a gente por aqui: ${u}`) }
  const mover = async (o: Ordem, e: number) => { if (e === o.etapa) return; await banco.mudar('tap_ordens', o.id, { etapa: e, ...(o.tecnico_id || eu.papel !== 'tecnico' ? {} : { tecnico_id: eu.id }) }); await falar(o, { tipo: 'etapa', texto: String(e) }); e === 3 ? avisar(`${o.aparelho} pronto`, ['Avisar no WhatsApp', aviso(o, 3)]) : avisar(`${o.aparelho}: ${ETAPAS[e].toLowerCase()}`) }
  const mudar = async (o: Ordem, l: Partial<Ordem>, t = 'Salvo') => { await banco.mudar('tap_ordens', o.id, l); await recarregar(); avisar(t) }
  return { falar, mover, mudar, aviso }
}

export function Entrega({ o, fechar }: { o: Ordem; fechar: () => void }) {
  const { banco } = useSessao(), { cliente, total, extras } = useLoja(), { falar } = useAcoes(), [pg, sp] = useState('Pix'), pend = extras(o).find(x => x.situacao === 'pendente'), ate = somaDias(new Date(), o.garantia_dias)
  return <Janela titulo={`Entregar ${o.aparelho}`} sub={cliente(o).nome} fechar={fechar} rodape={<Botao className="b sim" disabled={!!pend} acao={async () => { await banco.mudar('tap_ordens', o.id, { etapa: 4, ...(o.pago_em ? {} : { pagamento: pg, pago_em: new Date().toISOString() }) }); await falar(o, { tipo: 'etapa', texto: '4' }); fechar(); avisar('Entregue. O comprovante já está no link do cliente.') }}><PackageCheck />{o.pago_em ? 'Registrar entrega' : `Recebi ${rs(total(o))}`}</Botao>}>
    {pend ? <p className="faixa">O cliente ainda não respondeu sobre "{pend.descricao}". Espere a resposta pra fechar o valor.</p> : o.pago_em ? <p>Este conserto já foi pago em {dm(o.pago_em)}. É retorno de garantia.</p> : <><p className="grande">{rs(total(o))}</p><fieldset className="pgs"><legend>Como pagou</legend>{['Pix', 'Cartão', 'Dinheiro'].map(x => <label key={x}><input type="radio" name="pg" checked={pg === x} onChange={() => sp(x)} />{x}</label>)}</fieldset></>}<p className="nota">Garantia de {o.garantia_dias} dias, até {ate.toLocaleDateString('pt-BR')}.</p></Janela>
}

export function PedirValor({ o, fechar }: { o: Ordem; fechar: () => void }) {
  const { banco, empresa } = useSessao(), { total } = useLoja(), { falar, aviso } = useAcoes(), [t, st] = useState(''), [v, sv] = useState(''), n = num(v)
  return <Janela titulo="Pedir aprovação de valor" sub="Só o cliente aprova, pelo link." fechar={fechar} rodape={<Botao className="b p" disabled={t.trim().length < 2 || n <= 0} acao={async () => { const [x] = await banco.por('tap_extras', { empresa_id: empresa.id, ordem_id: o.id, descricao: t.trim(), valor: n }); await falar(o, { tipo: 'extra', texto: t.trim(), extra_id: x.id }); fechar(); avisar('Pedido na conversa', ['Avisar no WhatsApp', aviso(o)]) }}><HandCoins />Pedir aprovação</Botao>}>
    <Campo rotulo="O que precisa fazer"><input autoFocus value={t} maxLength={120} onChange={e => st(e.target.value)} placeholder="Trocar o conector de carga" /></Campo><Campo rotulo="Valor"><input inputMode="decimal" value={v} onChange={e => sv(e.target.value)} placeholder="R$ 90" /></Campo>{n > 0 && <p>O total vai de {rs(total(o))} pra <b>{rs(total(o) + n)}</b>.</p>}</Janela>
}

export function Qr({ texto }: { texto: string }) { const s = useMemo(() => { const q = qrcode(0, 'M'); q.addData(texto); q.make(); return q.createSvgTag({ scalable: true, margin: 0 }) }, [texto]); return <div className="qr" role="img" aria-label="QR code do link do conserto" dangerouslySetInnerHTML={{ __html: s }} /> }

export function Comprovante({ o, fechar, aberta }: { o: Ordem; fechar: () => void; aberta?: boolean }) {
  const { banco, empresa } = useSessao(), { cliente, extras, total } = useLoja(), { aviso } = useAcoes(), c = cliente(o), url = link('link', o.token), t = o.entrada?.teste ?? {}
  return <Janela titulo={aberta ? `OS ${o.numero} aberta` : 'Comprovante'} sub={aberta ? 'O cliente acompanha e aprova valor por este link.' : undefined} fechar={fechar} rodape={<>{!banco.demo && <button className="b" onClick={() => { try { print() } catch { avisar('O navegador não deixou imprimir aqui') } }}><Printer />Imprimir</button>}<Botao acao={() => copiar(url)}><Copy />Copiar link</Botao><a className="b p" target="_blank" rel="noreferrer" href={aviso(o)}><IconeZap />Mandar no WhatsApp</a></>}>
    <div className="recibo"><header><div><b>{empresa.nome}</b><p>{empresa.config.endereco}</p><p>{empresa.telefone}</p></div><Qr texto={url} /></header><h3>OS {o.numero}</h3><dl><div><dt>Cliente</dt><dd>{c.nome}{c.telefone && `, ${c.telefone}`}</dd></div><div><dt>Aparelho</dt><dd>{o.aparelho}</dd></div><div><dt>Defeito</dt><dd>{o.defeito}</dd></div>
      {Object.keys(t).length > 0 && <div><dt>Na entrada</dt><dd>{TESTES.map(k => t[k] === 'nao' ? `${k}: não` : t[k] === 'sim' ? `${k}: ok` : null).filter(Boolean).join(', ') || 'Sem teste'}</dd></div>}{o.entrada?.marcas && <div><dt>Marcas</dt><dd>{o.entrada.marcas}</dd></div>}{!!o.entrada?.acessorios?.length && <div><dt>Ficou junto</dt><dd>{o.entrada.acessorios.join(', ')}</dd></div>}
      <div><dt>{o.defeito}</dt><dd>{rs(+o.valor)}</dd></div>{extras(o).filter(x => x.situacao === 'aprovado').map(x => <div key={x.id}><dt>{x.descricao}</dt><dd>{rs(+x.valor)}</dd></div>)}<div className="tot"><dt>Total</dt><dd>{rs(total(o))}</dd></div>{o.pago_em && <div><dt>Pago</dt><dd>{o.pagamento}, {dm(o.pago_em)}</dd></div>}</dl><p>{o.entregue_em ? `Garantia até ${somaDias(o.entregue_em, o.garantia_dias).toLocaleDateString('pt-BR')}.` : `Garantia de ${o.garantia_dias} dias a partir da entrega.${o.prazo ? ` Previsão: ${dm(o.prazo)}.` : ''}`}</p></div>
    {banco.demo && <p className="nota">Na demonstração o link só abre neste navegador. <a href={'#link-' + o.token} onClick={fechar}>Ver o que o cliente vê</a></p>}</Janela>
}
