import { createClient } from '@supabase/supabase-js'
import type { Banco } from './banco'

const PT: [RegExp, string][] = [
  [/invalid login/i, 'E-mail ou senha não conferem.'], [/already registered/i, 'Este e-mail já tem conta. Entre com a sua senha.'], [/password should be/i, 'A senha precisa de pelo menos 8 caracteres.'],
  [/sem_conflito/, 'Esse horário acabou de ser ocupado.'], [/row-level security|permission denied/i, 'Seu cargo não permite isso.'], [/rate limit/i, 'Muitas tentativas. Espere um pouco e tente de novo.'],
  [/failed to fetch|network/i, 'Sem conexão. Confira a internet e tente de novo.'], [/not confirmed/i, 'Confirme o e-mail que enviamos antes de entrar.'] ]
const erro = (e: { message: string }) => new Error(PT.find(([r]) => r.test(e.message))?.[1] ?? e.message)

export function bancoSupabase(url: string, chave: string): Banco {
  const s = createClient(url, chave)
  const ok = <T,>(r: { data: T; error: any }) => { if (r.error) throw erro(r.error); return r.data }
  return {
    demo: false,
    async sessao() { const u = (await s.auth.getSession()).data.session?.user; return u ? { id: u.id, email: u.email ?? '' } : null },
    aoTrocarSessao(f) { const { data } = s.auth.onAuthStateChange(e => { if (e !== 'TOKEN_REFRESHED' && e !== 'INITIAL_SESSION') setTimeout(() => f(e), 0) }); return () => data.subscription.unsubscribe() },
    async entrar(email, password) { ok<unknown>(await s.auth.signInWithPassword({ email, password })) },
    google: import.meta.env.VITE_LOGIN_GOOGLE ? async () => { ok<unknown>(await s.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } })) } : undefined,
    async criarConta(email, password) { const d = ok(await s.auth.signUp({ email, password })); if (!d.session) throw new Error('Enviamos um e-mail de confirmação. Confirme e depois entre.') },
    async recuperar(email) { ok(await s.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname })) },
    async novaSenha(password) { ok<unknown>(await s.auth.updateUser({ password })) },
    async sair() { await s.auth.signOut() },
    async ler(tabela, empresa, o = {}) { // o Supabase devolve no máximo 1000 linhas por vez
      const tudo: any[] = []
      for (let de = 0; ; de += 1000) {
        let q = s.from(tabela).select(o.colunas ?? '*').eq('empresa_id', empresa).order('id').range(de, de + 999)
        for (const k in o.igual) q = q.eq(k, o.igual[k])
        if (o.desde) q = q.gte(o.desde[0], o.desde[1])
        const l = ok(await q) as any[]; tudo.push(...l); if (l.length < 1000) return tudo
      }
    },
    async por(tabela, linha) { return ok(await s.from(tabela).insert(linha as any).select()) as any },
    async mudar(tabela, id, linha) { const l = ok(await s.from(tabela).update(linha as never).eq('id', id).select('id')) as any[]; if (!l.length) throw new Error('Seu cargo não permite isso.') },
    async tirar(tabela, id) { ok(await s.from(tabela).delete().eq('id', id)) },
    async chamar(f, a = {}) { return ok(await s.rpc(f, a)) as any },
    ouvir(empresa, tabelas, f) {
      let t: any; const j = () => { clearTimeout(t); t = setTimeout(f, 250) }
      const c = s.channel('e-' + empresa + Math.random()); tabelas.forEach(table => c.on('postgres_changes', { event: '*', schema: 'public', table, filter: 'empresa_id=eq.' + empresa }, j)); c.subscribe()
      const i = setInterval(() => document.visibilityState === 'visible' && f(), 30000), v = () => document.visibilityState === 'visible' && f()
      document.addEventListener('visibilitychange', v)
      return () => { clearTimeout(t); clearInterval(i); document.removeEventListener('visibilitychange', v); s.removeChannel(c) }
    } }
}
