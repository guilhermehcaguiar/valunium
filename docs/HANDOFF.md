# Handoff — estado atual e próximas tarefas

> Atualizado em 2026-12-03. Documento para retomar o trabalho com outro agente (ex.: Codex).
> Leia antes: `CLAUDE.md` (regras inegociáveis), `docs/PRD.md` (escopo e regras de negócio), `docs/GLOSSARY.md` (termos), `docs/adr/` (decisões), `docs/DESIGN.md` (design).

## 1. Onde estamos

**Etapa 1 do MVP** (PRD §5): login, contas, categorias e lançamentos. Feito até agora:

| # | Tarefa | Status |
|---|---|---|
| 1 | Símbolo "Selo" (`src/components/brand/logo.tsx`, `src/app/icon.svg`) | ✅ |
| 2 | Design system: tokens em `src/app/globals.css`, tema claro/escuro (`next-themes`), `docs/DESIGN.md` | ✅ |
| 3 | Estrutura do projeto Next.js 16.4 (App Router, Cache Components), Tailwind 4, shadcn (base-ui), Vitest, Playwright | ✅ |
| 4 | Neon + Clerk provisionados via Vercel Marketplace (projeto Vercel `valunium`) | ✅ |
| 5 | Domínio `Money` (centavos) e saldo derivado, em TDD | ✅ |
| 6 | Schema Drizzle (`accounts`, `categories`, `transactions`) + migração `drizzle/0000_init.sql` | ✅ |
| 7 | Login com Clerk (pt-BR, tema shadcn) + `requireUserId()` + categorias padrão no 1º acesso | ✅ |
| 8 | Estrutura das telas (sidebar desktop, tab bar mobile) | ✅ |
| 9 | Contas: criar/editar/arquivar com saldo derivado | ✅ |
| 10 | Categorias em 2 níveis: criar/renomear/arquivar | ✅ |
| **11** | **Lançamentos de receita e despesa** | ⏭️ próxima |
| 12 | E2E do fluxo principal | pendente |
| 14 | Landing page pública | pendente |
| 13 | Deploy da Etapa 1 na Vercel | pendente (por último) |

Testes: 31 unitários (`pnpm test`) e 13 E2E (`pnpm test:e2e`, desktop + mobile), todos passando. `pnpm build` passa.

**Nada foi commitado ainda no Valunium.** O usuário faz os commits manualmente (ver §5).

## 2. Mapa do código

```
src/
  app/
    layout.tsx                 ClerkProvider (ptBR, tema shadcn), ThemeProvider, Toaster, fontes
    page.tsx                   landing (placeholder → tarefa 14)
    (auth)/entrar|cadastro/    <SignIn/>/<SignUp/> dentro de <Suspense>
    (app)/layout.tsx           AppShell + <Suspense><AuthGate> (requireUserId + ensureUserSetup)
    (app)/loading.tsx          esqueleto: dá navegação instantânea às páginas do app
    (app)/painel|contas|categorias/page.tsx
  components/
    app-shell/                 app-shell.tsx (AppShell, PageHeader, NewTransactionButton), nav.ts, sidebar-nav, tab-bar
    brand/ theme/ ui/          ui/ = shadcn (base-ui). button.tsx tem variante default dourada (customizada)
  domain/                      PURO (sem I/O), sempre com testes *.test.ts ao lado
    money/ balance/ categories/ accounts/
  features/<feature>/          server actions ("use server") + componentes client da feature
  server/                      "server-only": db/ (schema, client Drizzle), auth.ts, onboarding.ts, accounts.ts, categories.ts
  proxy.ts                     clerkMiddleware (só sessão; autorização é feita nos dados)
e2e/                           Playwright: global.setup.ts (Clerk + limpeza), *.spec.ts
drizzle/                       migrações geradas
```

Padrão de uma feature (copie de `contas`):
1. Regra pura em `src/domain/...` com teste Vitest escrito antes (TDD).
2. Acesso a dados em `src/server/<feature>.ts`: toda função recebe `userId` e filtra por ele.
3. Server actions em `src/features/<feature>/actions.ts`: chamam `requireUserId()`, validam com zod, chamam `server/`, `revalidatePath`.
4. UI client em `src/features/<feature>/*.tsx`; página server em `src/app/(app)/<rota>/page.tsx`.
5. E2E em `e2e/<feature>.spec.ts` com dados de prefixo fixo (limpos no `global.setup.ts`).

## 3. Ambiente

- `pnpm dev` → http://localhost:3000. Node 24, pnpm 12.
- Variáveis: `.env.local` (vem do `vercel env pull`: Clerk + Neon `main`) e `.env.development.local` (sobrepõe no dev: Neon branch **`dev`** + usuário E2E). Ambos ignorados pelo git. `vercel env pull` sobrescreve só o `.env.local`.
- Banco: Neon com branches `main` (produção) e `dev` (local). Migração: `pnpm db:generate --name <nome>` e `pnpm db:migrate` (aplica no `dev`; o `drizzle.config.ts` lê `.env.development.local` primeiro).
- Usuário de teste do Clerk (dev): `e2e+clerk_test@valunium.dev`. Os E2E logam por **ticket** (`clerk.signIn({ page, emailAddress })`); login por senha esbarra na verificação de novo dispositivo.
- Para abrir o app logado no navegador sem criar conta: gerar um sign-in token na Backend API do Clerk (`POST /v1/sign_in_tokens`) e abrir `/entrar?__clerk_ticket=<token>`.
- Next.js tem MCP de dev em `POST http://localhost:3000/_next/mcp` (`get_errors`, `get_routes` etc.; `get_errors` exige um navegador com a página aberta).

## 4. Armadilhas já encontradas

- **Next 16.4 é diferente do que você conhece.** Consulte `node_modules/next/dist/docs/` antes de usar APIs. `cacheComponents: true` está ligado:
  - Leitura de sessão/dados precisa estar sob `<Suspense>` ou `loading.tsx`. O `(app)/loading.tsx` cobre as páginas do app.
  - `new Date()`/`Date.now()` durante o render quebram o prerender: chame `await connection()` antes (dentro de Suspense) ou faça no client/action. Relevante para a data padrão "hoje" dos lançamentos.
  - `searchParams` (filtro de mês) também é dado de runtime: leia dentro de um componente sob Suspense.
- **Clerk Core 3**: `createRouteMatcher` está deprecated. Proteção é feita por recurso (`requireUserId()` em toda action/consulta), não no proxy. Aviso de "Development mode" escondido com `appearance.options.unsafe_disableDevelopmentModeWarnings`.
- **shadcn aqui usa base-ui**, não Radix: use `render={<Button/>}` em vez de `asChild`. Os componentes importam `cn` do pacote npm `cn` (oficial do shadcn), não de `@/lib/utils`.
- `shadcn add` pergunta se sobrescreve `button.tsx`: responda **não** (`yes n | pnpm dlx shadcn@latest add ...`), porque a variante dourada é customizada.
- Lint (`react-hooks/set-state-in-effect`): não use `useEffect` para reagir ao resultado de `useActionState`; trate o resultado dentro da função passada ao `useActionState` (ver `account-form-dialog.tsx`).
- Grids no mobile: use `grid-cols-1` (minmax(0,1fr)). Track implícito estoura a largura com textos longos.
- Select do base-ui: passe `items` ao `<Select>` para o `<SelectValue>` mostrar o rótulo, e `name` para enviar no form.

## 5. Forma de trabalhar (combinado com o usuário)

- **Dividir o trabalho em tarefas rastreáveis** e atualizar o status (o usuário acompanha o progresso).
- **Não commitar automaticamente.** Ao terminar, sugerir a mensagem. Padrão do usuário: Conventional Commits em pt-BR, tipo minúsculo + verbo na 3ª pessoa do presente. Ex.: `feat: adiciona lançamentos de receita e despesa`.
- Código e identificadores em inglês; UI, docs e commits em português.
- Antes de concluir: `pnpm typecheck && pnpm lint && pnpm test && pnpm test:e2e` (e `pnpm build` em mudanças de rota/layout).
- Conferir visual com screenshot (Playwright com `storageState: playwright/.auth/user.json`) no desktop e no mobile.

## 6. Próximas tarefas (detalhadas)

### #11 Lançamentos de receita e despesa
Schema já pronto (`transactions`: `kind` income/expense/transfer_in/transfer_out, `status` posted/scheduled, `amount` > 0 em centavos, `date` civil `YYYY-MM-DD`, `categoryId`, `seriesId`/`seriesIndex`, `transferGroupId`).

- **Domínio (TDD)**:
  - `src/domain/dates/`: "hoje" em `America/Sao_Paulo` como data civil, mês de referência `YYYY-MM`, intervalo do mês, rótulo do dia ("Hoje", "Ontem", "2 de dezembro").
  - Agrupamento da lista por dia com total do dia (sinal pelo `kind`, ver `balanceEffect`).
  - Resumo do mês: receitas, despesas e resultado (transferências **não** contam como receita/despesa).
- **Dados** (`src/server/transactions.ts`): `listTransactionsByMonth(userId, month, filtros)`, `createTransaction`, `updateTransaction`, `deleteTransaction`. Validar que conta e categoria pertencem ao usuário, e que o tipo da categoria bate com o lançamento (receita→income, despesa→expense). Valor via `parseBRL` (ver `features/accounts/actions.ts`).
- **UI**:
  - `/lancamentos`: seletor de mês (`?mes=2026-12`), filtro Todos/Receitas/Despesas, barra de resumo do mês, lista agrupada por dia (ver mockup "Lançamentos" e `docs/DESIGN.md`).
  - Novo lançamento: os links já apontam para `/lancamentos/novo`. Desktop: modal; mobile: bottom sheet. Campos: tipo (Despesa/Receita), valor grande, descrição, categoria (select com subcategorias agrupadas, filtrado pelo tipo), conta, data (padrão hoje). Considere rota interceptada `(.)novo` para modal + página cheia como fallback.
  - Editar e excluir pelo item da lista.
  - O saldo das contas (`/contas`) já reflete lançamentos `posted` automaticamente.
- **E2E**: criar despesa e receita, conferir na lista e no saldo da conta, editar, excluir.

### #12 E2E do fluxo principal
Um spec ponta a ponta: login → criar conta com saldo inicial → lançar despesa → saldo da conta e resumo do mês atualizados. Desktop e mobile.

### #14 Landing page pública (`/`)
- Pública, já liberada no proxy. Usuário logado deve ir direto para `/painel` (checar sessão dentro de Suspense).
- Conteúdo: hero com proposta de valor; destaques (cartão com faturas e parcelas, orçamentos, metas, importação de extrato, bot no Telegram como "em breve"); CTA "Criar conta grátis" (`/cadastro`) e "Entrar" (`/entrar`); rodapé.
- Seguir `docs/DESIGN.md` (dourado com parcimônia, Instrument Serif nos destaques, claro/escuro). A landing pode ser mais expressiva que o app, mas sem cara de template.

### #13 Deploy da Etapa 1 (por último, confirmar com o usuário antes de produção)
- Aplicar migrações no branch `main` do Neon (produção) antes do deploy.
- Clerk: hoje só existe a instância de desenvolvimento. Produção exige instância de produção e domínio próprio. Decidir com o usuário (ou publicar como preview com as chaves de dev por enquanto).
- Renomear o app no Clerk de "clerk-teal-ferry" para "Valunium".
- `vercel deploy` (preview) → validar fluxo → produção só com confirmação.

## 7. Depois da Etapa 1 (roadmap do PRD §5)
2. Dashboard real (seguir a versão enxuta do `docs/DESIGN.md`) + transferências (par `transfer_out`/`transfer_in` com `transferGroupId`, em transação de banco).
3. Cartão de crédito: faturas, parcelas, pagamento, estorno (ADR-0005: competência pela data da compra; parcela no seu mês).
4. Recorrências: previstos materializados + confirmação + edição de séries com escopo (ADR-0007).
5. Orçamentos, metas e notificações in-app (ADR-0006: evento → canais).
6. Importação OFX/CSV com deduplicação, regras de categorização e revisão.
7. Exportar dados e excluir conta (LGPD), incluindo o usuário no Clerk.

Fase 2: bot do Telegram. Fase 3: investimentos (ADR-0009).
