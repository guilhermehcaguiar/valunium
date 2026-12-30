# Handoff — estado atual e próximas tarefas

> Atualizado em 2026-12-30. Documento para retomar o trabalho com outro agente (ex.: Codex).
> Leia antes: `CLAUDE.md` (regras inegociáveis), `docs/PRD.md` (escopo e regras de negócio), `docs/GLOSSARY.md` (termos), `docs/adr/` (decisões), `docs/DESIGN.md` (design).

## 1. Onde estamos

**MVP completo (Etapas 1 a 7 do PRD §5)**, testado localmente; produção ainda com as versões de 27 dias atrás até o próximo push no `main`.

| Etapa | Conteúdo | Status |
|---|---|---|
| 1–4 | Contas, categorias, lançamentos, painel, transferências, cartão (faturas, parcelas, estorno), recorrências e séries | ✅ |
| — | Filtros e busca de lançamentos, seletor de cartão em Faturas, painel enxuto com projeção, landing page pública | ✅ |
| — | Recorrência de despesa em cartão (assinaturas), editar valor total de parcelada, reativar conta arquivada, menu "Mais" no celular | ✅ |
| 5 | Orçamentos (vigência, alertas 80/100%), metas (aportes/retiradas), notificações in-app (sino, central, card no painel), alertas de fatura e previsto em atraso, onboarding | ✅ |
| 6 | Importação OFX e CSV de fatura com revisão, dedup (FITID + hash), layouts de CSV e regras de categorização aprendidas | ✅ |
| 7 | Minha conta: exportar JSON/CSV, excluir conta (dados + Clerk), webhook `user.deleted` | ✅ |

Testes: 125 unitários, 28 de integração (Neon `dev`) e 72 E2E (desktop + mobile). `pnpm build` passa.

Decisões de produto das últimas etapas: `.scratch/requisitos/decisoes-*.md` (ui-lacunas, cartao-regras, etapa5, importacao, lgpd).

**Migrações**: `0000`–`0006` aplicadas no **`dev`**; `0000`–`0005` no **`main` (produção)** — `0006` (RLS) vai antes do push que a usa. Migração nova: aplicar no `main` **antes** do push que a usa.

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
2. Acesso a dados em `src/server/<feature>.ts`: toda função recebe `userId`, filtra por ele e acessa o banco só por `asUser` (um comando) ou `withUser` (transação interativa) — RLS, ADR-0012; `adminDb` (ignora RLS) só em testes e scripts.
3. Server actions em `src/features/<feature>/actions.ts`: `requireUserId()`, zod (ids com `z.uuid()`, confirmações só com booleano `true`), chamam `server/`, `revalidatePath`.
4. UI client em `src/features/<feature>/*.tsx` com os componentes de `ui/` (Field, Select do base-ui); página server em `src/app/(app)/<rota>/page.tsx`.
5. Tabela nova: `user_id`, índice único `(id, user_id)`, FKs **compostas** `(x_id, user_id)` (migração 0001) e **RLS com política** na mesma migração (ADR-0012).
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

- **Tabela nova com `user_id`** precisa entrar em `src/server/account-deletion.ts` (ordem das FKs), em `src/server/export.ts` + `src/domain/export/entities.ts` e no seed de `account-deletion.int.test.ts` (o teste falha se a exportação vier vazia).
- **Notificações**: `evaluateNotifications` e `listNotifications` usam `cache()` do React (uma execução por requisição); são chamadas no AuthGate, no painel, em /notificacoes e nos dois sinos.
- **Clerk**: `<SignIn/>`/`<SignUp/>` precisam de `routing="path"` e `path` (sem isso, loop de redirect e formulário não aparece). App no Clerk se chama "Valunium", gerenciado pela integração da Vercel (acesse com `vercel integration open clerk clerk-teal-ferry`; no dashboard.clerk.com fica na organização "Guihca's projects"). Nome e sobrenome obrigatórios no cadastro (dev e prod).
- **Workers em worktree** (alethe/Codex) podem reescrever os atalhos de `node_modules/.bin` para o caminho da worktree; depois de remover worktrees, rode `pnpm install --offline --frozen-lockfile`.
- **Server actions**: `bodySizeLimit` de 2 MB em `next.config.ts` (importação limita o arquivo a 1 MB na action).

## 5. Forma de trabalhar (combinado com o usuário)

- **Dividir o trabalho em tarefas rastreáveis** e atualizar o status (o usuário acompanha o progresso).
- **Não commitar automaticamente.** Ao terminar, sugerir a mensagem. Padrão: Conventional Commits em pt-BR, tipo minúsculo + verbo na 3ª pessoa do presente. Ex.: `feat: adiciona lançamentos de receita e despesa`.
- Código e identificadores em inglês; UI, docs e commits em português.
- Antes de concluir: `pnpm typecheck && pnpm lint && pnpm test && pnpm test:int && pnpm test:e2e` (e `pnpm build` em mudanças de rota/layout).
- Conferir visual com screenshot no desktop e no mobile (ver §3).

## 6. Próximas tarefas

### Deploy (confirmar com o usuário antes de qualquer passo em produção)
- A Vercel está ligada ao GitHub (`guilhermehcaguiar/valunium`, **público**): push no `main` = deploy de produção.
- Migração nova vai para o banco `main` antes do push (checar dados contra as restrições novas). Produção atende em https://valunium.vercel.app.
- Clerk: as variáveis em Produção/Preview/Development usam as chaves da instância de **desenvolvimento**. Produção de verdade exige domínio próprio + chaves da instância de produção.
- Webhook `user.deleted`: configurado na instância de desenvolvimento do Clerk apontando para `https://valunium.vercel.app/api/webhooks/clerk`; segredo em `CLERK_WEBHOOK_SIGNING_SECRET` (só Produção, sensível). Ao migrar para a instância de produção do Clerk, recriar o endpoint lá e trocar o segredo.

### Pendências conhecidas
- Ticket 37: auditoria de acessibilidade e performance em 4G.
- Notificações por e-mail/push e job agendado para alertas fora do app (ADR-0006/0011).
- Deploys de Preview usam o mesmo banco da produção (variáveis da integração Neon valem para os 3 ambientes). Hoje não há previews (push direto no `main`); antes de usar branches/PRs, ativar "branch por preview" na integração Neon.
- App instalável (manifest + ícones) sem service worker: não funciona offline.

## 7. Roadmap restante (PRD §5)
MVP concluído. Fase 2: bot do Telegram. Fase 3: investimentos (ADR-0009).
