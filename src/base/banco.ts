export type Linha = Record<string, any>
export interface Usuario { id: string; email: string }
export interface Opcoes { colunas?: string; igual?: Linha; desde?: [string, string] }
/** Tudo que os apps sabem sobre o servidor. Há duas versões: supabase.ts (produção) e demo.ts (no navegador). */
export interface Banco {
  demo: boolean
  sessao(): Promise<Usuario | null>
  aoTrocarSessao(f: (motivo: string) => void): () => void
  entrar(email: string, senha: string): Promise<void>
  google?: () => Promise<void>
  criarConta(email: string, senha: string): Promise<void>
  recuperar(email: string): Promise<void>
  novaSenha(senha: string): Promise<void>
  sair(): Promise<void>
  ler<T = Linha>(tabela: string, empresa: string, o?: Opcoes): Promise<T[]>
  por<T = Linha>(tabela: string, linha: Linha | Linha[]): Promise<T[]>
  mudar(tabela: string, id: string, linha: Linha): Promise<void>
  tirar(tabela: string, id: string): Promise<void>
  chamar<T = any>(funcao: string, args?: Linha): Promise<T>
  ouvir(empresa: string, tabelas: string[], f: () => void): () => void
}
