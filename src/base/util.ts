export const rs = (n: number, casas = 0) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: casas, maximumFractionDigits: casas })
export const num = (v: string) => { let s = String(v).replace(/[^\d.,-]/g, ''); if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); return +s || 0 }
export const pl = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`
export const nome1 = (n: string) => n.trim().split(/\s+/)[0] || ''
export const iniciais = (n: string) => n.trim().split(/\s+/).filter((_, i, a) => i === 0 || i === a.length - 1).map(p => p[0]?.toUpperCase()).join('')
export const id = () => crypto.randomUUID()
export const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export const dia = (d: Date | string) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` }
export const hora = (d: Date | string) => new Date(d).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
export const dm = (d: Date | string) => new Date(typeof d === 'string' && d.length === 10 ? d + 'T12:00' : d).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
export const somaDias = (d: Date | string, n: number) => { const x = new Date(typeof d === 'string' && d.length === 10 ? d + 'T12:00' : d); x.setDate(x.getDate() + n); return x }
export const faz = (d: string) => { const m = Math.round((Date.now() - +new Date(d)) / 6e4); return m < 1 ? 'agora' : m < 60 ? `há ${m} min` : dia(d) === dia(new Date()) ? `hoje, ${hora(d)}` : dia(d) === dia(somaDias(new Date(), -1)) ? `ontem, ${hora(d)}` : `${dm(d)}, ${hora(d)}` }
export const zap = (tel: string, texto: string) => { const n = tel.replace(/\D/g, ''); return `https://wa.me/${n ? (n.length <= 11 ? '55' + n : n) : ''}?text=${encodeURIComponent(texto)}` }
export const fone = (v: string) => { const n = v.replace(/\D/g, '').slice(0, 11); return n.length < 3 ? n : `(${n.slice(0, 2)}) ${n.length > 10 ? n.slice(2, 7) + '-' + n.slice(7) : n.length > 6 ? n.slice(2, 6) + '-' + n.slice(6) : n.slice(2)}` }
export const link = (tela: string, token: string) => `${location.origin}${location.pathname}#${tela}-${token}`
/** Reduz a foto no navegador antes de enviar: 960 px, JPEG. Fica por volta de 100 KB. */
export async function reduzFoto(f: File, lado = 960): Promise<string> {
  const u = URL.createObjectURL(f)
  try {
    const i = new Image(); i.src = u; await i.decode()
    const k = Math.min(1, lado / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = i.width * k; c.height = i.height * k
    c.getContext('2d')!.drawImage(i, 0, 0, c.width, c.height)
    for (const q of [.72, .55, .4]) { const d = c.toDataURL('image/jpeg', q); if (d.length < 390000) return d }
    throw new Error('Foto grande demais')
  } finally { URL.revokeObjectURL(u) }
}
