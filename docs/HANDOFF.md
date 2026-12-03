# Handoff — estado atual e próximas tarefas

> Atualizado em 2026-12-03. Documento para retomar o trabalho com outro agente (ex.: Codex).
> Leia antes: `CLAUDE.md` (regras inegociáveis), `docs/PRD.md` (escopo e regras de negócio), `docs/GLOSSARY.md` (termos), `docs/adr/` (decisões), `docs/DESIGN.md` (design).

## 1. Onde estamos

**Etapas 1 a 4 do MVP** (PRD §5) implementadas e testadas; **nada foi para produção ainda**.

| Etapa | Conteúdo | Status |
|---|---|---|
| 1 | Setup, auth (Clerk), contas, categorias (com mesclagem), lançamentos, ajuste de saldo de investimento | ✅ |
| 2 | Painel (resumo do mês, gastos por categoria) + transferências | ✅ |
| 3 | Cartão: faturas, parcelamento, pagamento total/parcial, estorno, limite disponível, proteção de fatura fechada | ✅ |
| 4 | Recorrências (previstos + confirmação), edição de séries com escopo, projeção de saldo | ✅ |
| — | Landing page pública (`/`) | pendente |
| — | Deploy na Vercel (preview → produção) | pendente |
| 5–7 | Orçamentos/metas/notificações, importação, LGPD | pendente |

Testes: 86 unitários (`pnpm test`), 22 de integração contra o Neon `dev` (`pnpm test:int`) e 48 E2E (`pnpm test:e2e`, desktop + mobile). `pnpm build` passa.

Tickets das etapas (formato local) em `.scratch/requisitos/issues/` (01–25 `done`); decisões de domínio das Etapas 3–4 em `.scratch/requisitos/decisoes-etapas-3-4.md` (resumo em §4).

**Migrações**: `drizzle/0000`–`0003` aplicadas no **`dev`** e no **`main` (produção)** em 2026-12-03 (produção estava vazia; schema conferido igual ao do dev). Toda migração nova precisa ir aos dois antes do deploy.

## 2. Mapa do código

```
src/
  app/
    layout.tsx                 ClerkProvider (ptBR, tema shadcn), ThemeProvider, Toaster, fontes
    page.tsx                   landing (placeholder → próxima tarefa)
    (auth)/entrar|cadastro/    <SignIn/>/<SignUp/> dentro de <Suspense>
    (app)/layout.tsx           AppShell + <Suspense><AuthGate> (requireUserId + ensureUserSetup + horizonte)
    (app)/loading.tsx          esqueleto: dá navegação instantânea às páginas do app
    (app)/painel|lancamentos|contas|categorias|faturas|recorrencias/page.tsx
  components/
    app-shell/                 app-shell.tsx, nav.ts (5 itens), sidebar-nav, tab-bar
    brand/ theme/ ui/          ui/ = shadcn (base-ui). button.tsx tem variante default dourada (customizada)
  domain/                      PURO (sem I/O), sempre com testes *.test.ts ao lado
    money/ balance/ dates/ categories/ accounts/ transactions/ transfers/ adjustments/
    dashboard/ cards/ (fatura, atribuição, status, limite) recurrences/ series/ projection/
  features/<feature>/          server actions ("use server") + componentes client da feature
  server/                      "server-only": db/ (schema, client Drizzle, dev-guard), auth, onboarding,
                               accounts, categories, transactions, statements, recurrences, series, dashboard
                               *.int.test.ts = integração contra o Neon dev
  proxy.ts                     clerkMiddleware (só sessão; autorização é feita nos dados)
e2e/                           Playwright: global.setup.ts (Clerk + limpeza dos dados "E2E"), *.spec.ts
drizzle/                       migrações geradas (revise a ordem do SQL; ver §4)
```

Padrão de uma feature:
1. Regra pura em `src/domain/...` com teste Vitest escrito antes (TDD).
2. Acesso a dados em `src/server/<feature>.ts`: toda função recebe `userId` e filtra por ele; escrita multi-linha em `db.transaction`.
3. Server actions em `src/features/<feature>/actions.ts`: `requireUserId()`, zod (ids com `z.uuid()`, confirmações só com booleano `true`), chamam `server/`, `revalidatePath`.
4. UI client em `src/features/<feature>/*.tsx` com os componentes de `ui/` (Field, Select do base-ui); página server em `src/app/(app)/<rota>/page.tsx`.
5. Tabela nova: `user_id`, índice único `(id, user_id)` e FKs **compostas** `(x_id, user_id)` (ADR do ticket 02 / migração 0001).
6. E2E em `e2e/<feature>.spec.ts` com "E2E" no nome dos dados e mês exclusivo por projeto (ver §4).

## 3. Ambiente

- `pnpm dev` → http://localhost:3000. Node 24, pnpm 12.
- Variáveis: `.env.local` (vem do `vercel env pull`: Clerk + Neon `main`) e `.env.development.local` (sobrepõe no dev: Neon branch **`dev`** + usuário E2E). Ambos ignorados pelo git. `vercel env pull` sobrescreve só o `.env.local`.
- Banco: Neon com branches `main` (produção) e `dev` (local). Migração: `pnpm db:generate --name <nome>` e `pnpm db:migrate` (aplica no `dev`; o `drizzle.config.ts` lê `.env.development.local` primeiro).
- `pnpm test:int` e a limpeza do E2E passam por `src/server/db/dev-guard.ts`: recusam rodar se a URL efetiva for o mesmo endpoint da produção (ignora `-pooler`) ou se faltar `.env.local` para comparar.
- Usuário de teste do Clerk (dev): `e2e+clerk_test@valunium.dev`. Os E2E logam por **ticket** (`clerk.signIn({ page, emailAddress })`); login por senha esbarra na verificação de novo dispositivo.
- Screenshot logado: faça login pelo `@clerk/testing` no próprio script (a sessão salva em `playwright/.auth/user.json` expira em ~1 min e dá "infinite redirect loop").
- Next.js tem MCP de dev em `POST http://localhost:3000/_next/mcp` (`get_errors`, `get_routes` etc.).

## 4. Armadilhas e decisões

- **Next 16.4 com `cacheComponents: true`**: consulte `node_modules/next/dist/docs/`.
  - Leitura de sessão/dados sob `<Suspense>` ou `loading.tsx` (o `(app)/loading.tsx` cobre as páginas).
  - `await connection()` **antes** de qualquer `new Date()` — inclusive os indiretos (ex.: `ensureRecurrenceHorizon`). Senão: "encountered the unstable value `new Date()`".
  - No App Router o layout não bloqueia a página: dados que dependem de uma preparação (ex.: horizonte de recorrência) precisam ser aguardados na própria página.
- **Clerk Core 3**: proteção por recurso (`requireUserId()`), não no proxy.
- **shadcn aqui usa base-ui**: `render={<Button/>}` em vez de `asChild`; `cn` vem do pacote npm `cn`. `shadcn add` → responda **não** para sobrescrever `button.tsx`.
- Lint `react-hooks/set-state-in-effect`: trate o resultado dentro da função do `useActionState`.
- Grids no mobile: `grid-cols-1`. Select do base-ui: passe `items` e `name`.
- **Drizzle**: confira a ordem do SQL gerado — FK composta precisa vir **depois** do índice único que ela referencia (aconteceu na 0001).
- **Domínio do cartão** (ADR-0005 + decisões): compra no dia `d` vai para a fatura do mês se `dia(d) < fechamento efetivo`, senão para a seguinte; total, pago, status (`open`/`closed`/`paid`) e limite disponível são **derivados**; parcelas são `posted` com `reference_month` e `statement_id` próprios; estorno é kind `refund`; pagamento é transferência com `statement_id` no lado de entrada; mexer em fatura fechada/paga exige confirmação explícita.
- **Recorrências** (ADR-0007 + ADR-0011): previstos até hoje + 12 meses, materializados **só para frente** (excluir "só este" não volta); horizonte estendido no acesso ao app, sem cron; confirmação nunca com data futura; escopo `this`/`this_and_following`/`all` edita no lugar (sem dividir a regra) e protege efetivados.
- **E2E**:
  - Limitado a 4 workers (mais que isso só disputa o `next dev` + Neon). Fluxos longos usam `test.slow()`.
  - Espere o diálogo fechar/aviso aparecer antes de navegar após uma action; vários avisos iguais → `.last()`.
  - Use um mês exclusivo por spec e projeto (2040-xx, 2041-xx, 2025-xx já usados — veja os specs); nunca o mês corrente, que o spec de ajuste compara.
  - Rádios do formulário são customizados: clique no texto (`getByText("Estorno", { exact: true })`), não `.check()`.
  - Worktrees dentro do repo (`.alethe/worktrees`) travam o `next dev`: remova antes do E2E.

## 5. Forma de trabalhar (combinado com o usuário)

- **Dividir o trabalho em tarefas rastreáveis** e atualizar o status (o usuário acompanha o progresso).
- **Não commitar automaticamente.** Ao terminar, sugerir a mensagem. Padrão: Conventional Commits em pt-BR, tipo minúsculo + verbo na 3ª pessoa do presente. Ex.: `feat: adiciona lançamentos de receita e despesa`.
- Código e identificadores em inglês; UI, docs e commits em português.
- Antes de concluir: `pnpm typecheck && pnpm lint && pnpm test && pnpm test:int && pnpm test:e2e` (e `pnpm build` em mudanças de rota/layout).
- Conferir visual com screenshot no desktop e no mobile (ver §3).

## 6. Próximas tarefas

### Deploy (confirmar com o usuário antes de qualquer passo em produção)
- Migrações `0000`–`0003` já estão no `main`. Migrações futuras: aplicar no `main` antes do deploy, checando antes os dados contra as restrições novas.
- Clerk: hoje só existe a instância de desenvolvimento. Produção exige instância de produção e domínio próprio — decidir com o usuário (ou publicar como preview com as chaves de dev por enquanto). Renomear o app no Clerk de "clerk-teal-ferry" para "Valunium".
- `vercel deploy` (preview) → validar fluxo → produção só com confirmação.

### Landing page pública (`/`)
- Pública, já liberada no proxy. Usuário logado vai direto para `/painel` (checar sessão dentro de Suspense).
- Hero com proposta de valor; destaques (cartão com faturas e parcelas, recorrências, orçamentos, metas, importação, bot no Telegram como "em breve"); CTAs "Criar conta grátis" (`/cadastro`) e "Entrar" (`/entrar`); rodapé. Seguir `docs/DESIGN.md`.

### Etapa 5 — Orçamentos, metas e notificações in-app
Tickets 26–31 em `.scratch/requisitos/issues/` (ainda rascunhos: refinar critérios antes). Orçamento usa competência (`reference_month ?? mês(date)`, estornos abatem). Notificações seguem ADR-0006 (evento → canal `in_app`, idempotência). Alertas de fatura e previsto em atraso (ticket 30) dependem do que já existe.

### Pendências conhecidas (fora de escopo até aqui)
- Recorrência em conta de cartão (hoje recusada).
- Editar o **valor** de compra parcelada (hoje só descrição/categoria com escopo).
- Job agendado para o horizonte de recorrência, quando houver alertas fora do app (ADR-0011).

## 7. Roadmap restante (PRD §5)
5. Orçamentos, metas e notificações in-app.
6. Importação OFX/CSV com deduplicação, regras de categorização e revisão.
7. Exportar dados e excluir conta (LGPD), incluindo o usuário no Clerk e o webhook `user.deleted` (ADR-0010).

Fase 2: bot do Telegram. Fase 3: investimentos (ADR-0009).
