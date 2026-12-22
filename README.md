# Tá Pronto?

Sistema de ordem de serviço pra assistência técnica, no formato de conversa. O cliente acompanha o conserto por um link, vê foto e aprova valor a mais, sem precisar ligar pra perguntar se tá pronto.

![Conversa de um conserto no centro, lista de consertos à esquerda e ficha do aparelho à direita](docs/conversa.webp)

Projeto próprio, sem cliente por trás. A empresa, as pessoas e os valores da demonstração são inventados.

## O que faz

- **Uma conversa por conserto:** cada OS tem etapa, valor, prazo, técnico e garantia.
- **Aprovação de valor pelo cliente:** ninguém da loja consegue aprovar no lugar dele, e o aparelho não sai com valor pendente.
- **Entrada com checklist e foto:** o estado do aparelho fica registrado e sai no comprovante.
- **Bancada:** o técnico vê o que é dele por etapa e arrasta pra próxima.

<img src="docs/cliente.webp" width="300" alt="Página do cliente no celular, com o pedido de aprovação de R$ 90">

![Bancada com os consertos separados por etapa](docs/bancada.webp)

![Conversa no tema escuro](docs/escuro.webp)

## Quem vê o quê

| Cargo | Acesso | Conta de demonstração |
|---|---|---|
| Dono | tudo, inclusive relatório, equipe e dados da loja | `dono@demo.com` |
| Balcão | abre conserto, define valor, conversa e entrega | `balcao@demo.com` |
| Técnico | atualiza a bancada e pede aprovação, sem mudar preço | `tecnico@demo.com` |

## Tecnologia

React 18, TypeScript, Vite, Supabase (PostgreSQL, Row Level Security, Realtime e Auth), CSS puro.

- **Permissão no banco:** o técnico não muda preço nem entrega, e o funcionário não fala em nome de outro. A tela só esconde o botão; quem barra é o Postgres.
- **Link do cliente por código:** sem conta e sem senha. Quem tem o link vê aquele conserto e nada além.
- **Foto reduzida no navegador:** a imagem encolhe antes de subir, e o banco recusa o que passar do limite.

## Rodar

```
npm install
npm run dev
```

Sem configurar nada, abre em **demonstração**: os dados ficam no navegador e voltam ao exemplo a cada dia. Dá pra entrar com um clique no cargo ou com as contas acima, senha `demo1234`.

## Ligar no Supabase

1. Crie um projeto no [Supabase](https://supabase.com).
2. No SQL Editor, rode os arquivos de `supabase/migrations` em ordem, do `0001` ao `0005`.
3. Copie `.env.example` pra `.env` e preencha com a URL e a chave `anon`. Nunca use a `service_role` aqui.
4. Em Authentication, URL Configuration, ponha o endereço do site. É pra lá que volta o link de "esqueci a senha".
5. `npm run build` gera a pasta `dist`, que é um site estático.
6. Abra o site, crie sua conta e a empresa. Você vira o dono e convida a equipe por link.

Login com Google é opcional: ligue o provedor no Supabase e ponha `VITE_LOGIN_GOOGLE=1` no `.env`.

## Testes

```
npm run tipos
npm run teste
```

Os testes rodam as migrações num Postgres embutido ([PGlite](https://pglite.dev)) e tentam furar as permissões. Conferem, por exemplo, que uma loja não lê a outra, que o técnico não muda preço, que a loja não aprova valor no lugar do cliente e que o aparelho não sai com resposta pendente.

## Onde fica cada coisa

| Pasta | O que tem |
|---|---|
| `supabase/migrations` | tabelas, regras e permissões |
| `src/Conversas.tsx`, `src/Conversa.tsx` | lista de consertos, conversa e ficha |
| `src/Bancada.tsx` | etapas do conserto |
| `src/Cliente.tsx` | página que o cliente abre pelo link |
| `src/base/` | login, convite, equipe, tema, conexão com o banco e modo demonstração |
| `testes` | testes do banco |

O porquê de cada escolha está em [DECISOES.md](DECISOES.md).

## O que falta

- Testar login, tempo real e envio de e-mail num projeto Supabase de verdade. Nos testes, a autenticação é imitada.
- Cobrança: não há assinatura nem limite por plano.
- O WhatsApp abre com a mensagem pronta, e a pessoa aperta enviar. Não há envio automático.
- As fotos ficam no banco. Passando de uns mil consertos, vale mover pro Storage do Supabase.
