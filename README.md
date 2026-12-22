<a href="https://manosanti.github.io/ta-pronto/"><img src="docs/capa.webp" width="100%" alt="Tá Pronto?"></a>

<h1 align="center">Tá Pronto?</h1>

<p align="center">Sistema de ordem de serviço pra assistência técnica, no formato de conversa. O cliente acompanha o conserto por um link, vê foto e aprova valor a mais, sem precisar ligar pra perguntar se tá pronto.</p>

<p align="center">
  <a href="https://manosanti.github.io/ta-pronto/"><img src="https://img.shields.io/badge/Abrir%20demonstra%C3%A7%C3%A3o-ff6d2e?style=for-the-badge" alt="Abrir demonstração"></a>
  <a href="https://manosanti.github.io/ta-pronto/#link-77777777-0000-4000-8000-000000001841"><img src="https://img.shields.io/badge/Abrir%20como%20cliente-167447?style=for-the-badge" alt="Abrir como cliente"></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-20232a?style=flat-square&logo=react&logoColor=white" alt="React">
  <img src="https://img.shields.io/badge/TypeScript-3178c6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/Supabase-171717?style=flat-square&logo=supabase&logoColor=white" alt="Supabase">
  <img src="https://img.shields.io/badge/PostgreSQL-4169e1?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL">
  <img src="https://img.shields.io/badge/Vite-646cff?style=flat-square&logo=vite&logoColor=white" alt="Vite">
</p>

## Veja funcionando

A Sandra aprova o conserto extra pelo celular. O total da loja vai de R$ 320 pra R$ 410 na hora, e o aparelho segue pra pronto.

<img src="docs/demo.webp" width="100%" alt="A Sandra aprova o conserto extra pelo celular. O total da loja vai de R$ 320 pra R$ 410 na hora, e o aparelho segue pra pronto.">

Quer testar? A demonstração abre sem cadastro:

1. Entre como **Balcão** e abra a conversa da **Sandra**.
2. Em outra aba, abra **como cliente** e toque em **Pode fazer**.
3. Volte pra loja: a aprovação chegou e o total mudou.

## O que faz

- **Uma conversa por conserto:** cada OS tem etapa, valor, prazo, técnico e garantia.
- **Aprovação de valor pelo cliente:** ninguém da loja consegue aprovar no lugar dele, e o aparelho não sai com valor pendente.
- **Entrada com checklist e foto:** o estado do aparelho fica registrado e sai no comprovante.
- **Bancada:** o técnico vê o que é dele por etapa e arrasta pra próxima.

<table>
  <tr>
    <td width="50%"><img src="docs/conversa.webp" alt="Uma conversa por conserto"><br><sub>Uma conversa por conserto</sub></td>
    <td width="50%"><img src="docs/bancada.webp" alt="Bancada do técnico"><br><sub>Bancada do técnico</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/relatorio.webp" alt="Relatório do dono"><br><sub>Relatório do dono</sub></td>
    <td width="50%"><img src="docs/escuro.webp" alt="Tema escuro"><br><sub>Tema escuro</sub></td>
  </tr>
</table>

## Quem vê o quê

| Cargo | Acesso |
|---|---|
| Dono | tudo, inclusive relatório, equipe e dados da loja |
| Balcão | abre conserto, define valor, conversa e entrega |
| Técnico | atualiza a bancada e pede aprovação, sem mudar preço |

A permissão fica no banco, não só na tela.

## Por dentro

- **Permissão no banco:** o técnico não muda preço nem entrega, e o funcionário não fala em nome de outro. A tela só esconde o botão; quem barra é o Postgres.
- **Link do cliente por código:** sem conta e sem senha. Quem tem o link vê aquele conserto e nada além.
- **Foto reduzida no navegador:** a imagem encolhe antes de subir, e o banco recusa o que passar do limite.
- **Testes que tentam furar as regras:** rodam as migrações num Postgres embutido ([PGlite](https://pglite.dev)) e conferem que uma loja não lê a outra, que o técnico não muda preço, que a loja não aprova valor no lugar do cliente e que o aparelho não sai com resposta pendente.
- **No ar a cada envio:** o GitHub Actions testa, monta e atualiza o site.

| Pasta | O que tem |
|---|---|
| `supabase/migrations` | tabelas, regras e permissões |
| `src/Conversas.tsx`, `src/Conversa.tsx` | lista de consertos, conversa e ficha |
| `src/Bancada.tsx` | etapas do conserto |
| `src/Cliente.tsx` | página que o cliente abre pelo link |
| `src/base/` | login, convite, equipe, tema, conexão com o banco e modo demonstração |

O porquê de cada escolha está em [DECISOES.md](DECISOES.md).

## Rodar no seu computador

```bash
npm install
npm run dev
```

Sem configurar nada, abre em demonstração: os dados ficam no navegador e voltam ao exemplo a cada dia.

<details>
<summary><b>Ligar num banco de verdade (Supabase)</b></summary>

1. Crie um projeto no [Supabase](https://supabase.com).
2. No SQL Editor, rode os arquivos de `supabase/migrations` em ordem, do `0001` ao `0005`.
3. Copie `.env.example` pra `.env` e preencha com a URL e a chave `anon`. Nunca use a `service_role` aqui.
4. Em Authentication, URL Configuration, ponha o endereço do site.
5. Abra o site, crie sua conta e a empresa. Você vira o dono e convida a equipe por link.

Login com Google é opcional: ligue o provedor no Supabase e ponha `VITE_LOGIN_GOOGLE=1` no `.env`.

</details>

## Próximos passos

- Testar login, tempo real e envio de e-mail num projeto Supabase de verdade. Nos testes, a autenticação é imitada.
- Cobrança por assinatura.
- Envio automático pelo WhatsApp. Hoje ele abre com a mensagem pronta, e a pessoa aperta enviar.
- As fotos ficam no banco. Passando de uns mil consertos, vale mover pro Storage do Supabase.

---

Feito por [Lucas Santiago](https://github.com/manosanti). Projeto próprio: a empresa, as pessoas e os valores da demonstração são inventados.
