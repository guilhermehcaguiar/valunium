# Status dos requisitos vs código

Gerado em 2026-12-03 (commit `99ba6f1`), análise **estática e somente leitura** (sem rodar testes, banco ou rede).
Método: alethe `plan-big-execute-small`, 8 workers Codex (`gpt-6.1-terra`, medium), um por grupo; síntese e checagem pontual pelo lead.
Relatórios completos por grupo: `~/.config/alethe/orchestrations/20261203-113338-status-dos-requisitos-vs-codigo/01-investigate/workers/*/result.md`.

## Resumo por etapa do roadmap (PRD §5)

| Etapa | Conteúdo | Status |
|---|---|---|
| 1 | Setup, auth, contas, categorias, lançamentos | **Quase completa**: falta mesclar categorias; ajuste de saldo da conta investimento é só via saldo inicial |
| 2 | Dashboard + transferências | **Parcial**: transferência existe só no schema; painel é placeholder |
| 3 | Cartão, faturas, parcelamento, pagamento, estorno | **Faltando** (só `splitInstallments` no domínio e tipo de conta "cartão") |
| 4 | Recorrências e edição de séries | **Faltando** (só status `scheduled` e colunas `seriesId/seriesIndex`) |
| 5 | Orçamentos, metas, notificações in-app | **Faltando** |
| 6 | Importação OFX/CSV, regras, revisão | **Faltando** |
| 7 | Exportar dados e excluir conta | **Faltando** |

Regras inegociáveis: centavos inteiros ✅, saldo derivado ✅ (com duplicação em SQL, ver abaixo), isolamento por usuário ✅ em todas as 6 server actions, datas civis SP ✅, domínio puro com Vitest ✅ para o que existe.

## Achados transversais que merecem atenção

1. **Regra de saldo duplicada fora do domínio**: `src/server/accounts.ts:22` reimplementa em SQL a regra de `src/domain/balance/balance.ts:15`, e nenhum teste compara as duas. Apontado por 4 workers.
2. **ADR-0003 vs código**: as categorias padrão são criadas no primeiro acesso (`src/server/onboarding.ts:13`), não por webhook `user.created`. O comentário no código diz que isso foi intencional. Falta também o webhook `user.deleted`: sem ele, dados ficam no Postgres se o usuário excluir a conta pelo `UserButton` do Clerk (`src/components/app-shell/app-shell.tsx:26`). → Atualizar o ADR e tratar a exclusão na etapa 7.
3. **Limpeza E2E ampla**: `e2e/global.setup.ts:14-17` apaga por prefixo de nome (`'Conta E2E %'`, `'E2E %'`) sem filtrar `user_id`, e não há checagem em código de que o banco é o branch dev.
4. **Integridade de pertencimento no banco**: as FKs (`src/server/db/schema.ts:86`) não garantem que lançamento, conta e categoria sejam do mesmo `user_id`. Hoje só a aplicação valida isso (`src/server/transactions.ts:95`).
5. **Faltam testes de integração Postgres** (ADR-0008) para consultas críticas e isolamento entre usuários.
6. **Categoria pai arquivada**: `src/server/categories.ts:39` aceita pai arquivado numa chamada direta (a UI só oferece pais ativos).
7. Baixa prioridade: `formatMoney` faz `amount / 100` em `number` (`src/domain/money/money.ts:70`, `src/app/(app)/contas/page.tsx:18`). Só perde precisão acima de ~R$ 90 tri.
8. O total de saldo em `/contas` exclui cartões (`src/app/(app)/contas/page.tsx:24`). Definir a regra antes de montar o dashboard.

Nota: o proxy (`src/proxy.ts`) não bloqueia rotas de propósito (autorização feita onde os dados são acessados, comentário no arquivo). Não é uma lacuna.

---

## G1. Contas e categorias (PRD §4.1, §4.3)

| Requisito | Status | Evidência | O que falta |
|---|---|---|---|
| Tipos corrente / poupança / carteira / cartão / investimento | IMPLEMENTADO | `src/domain/accounts/account-types.ts:1`, `src/features/accounts/account-form-dialog.tsx:90` | Cartão sem campos próprios (ver G3) |
| Investimento com saldo manual | PARCIAL | `src/features/accounts/account-form-dialog.tsx:104`, `src/server/accounts.ts:53` | Só via saldo inicial; não há ajuste de saldo atual |
| Saldo inicial na criação | IMPLEMENTADO | `src/features/accounts/actions.ts:15`, `src/server/db/schema.ts:50` | |
| Saldo atual = inicial + efetivados | IMPLEMENTADO | `src/server/accounts.ts:21`, `src/domain/balance/balance.test.ts:34` | Duplicação SQL (achado 1) |
| Editar conta | IMPLEMENTADO | `src/server/accounts.ts:73` | |
| Arquivar conta mantendo lançamentos | IMPLEMENTADO | `src/server/accounts.ts:82`, `drizzle/0000_init.sql:53` | |
| Categorias em 2 níveis, receita/despesa | IMPLEMENTADO | `src/domain/categories/tree.ts:31`, `src/domain/categories/tree.test.ts:45` | |
| Categorias padrão para usuário novo | IMPLEMENTADO | `src/server/onboarding.ts:13`, `src/domain/categories/defaults.ts:12` | Diverge do ADR-0003 (achado 2) |
| Criar / renomear / arquivar categoria e subcategoria | IMPLEMENTADO | `src/server/categories.ts:34`, `:60`, `:69` | |
| **Mesclar categorias** | FALTANDO | sem ocorrências de `merge`/`mesclar` | Operação de domínio + UI |

## G2. Lançamentos, transferências e saldo (PRD §4.2)

| Requisito | Status | Evidência | O que falta |
|---|---|---|---|
| Receita e despesa (CRUD) | IMPLEMENTADO | `src/server/transactions.ts:125`, `e2e/transactions.spec.ts:26` | |
| **Transferência entre contas** | PARCIAL | `src/server/db/schema.ts:30`, `:99-100` | Formulário + criação atômica do par ligado + validar origem ≠ destino |
| Transferência fora de receita/despesa | IMPLEMENTADO | `src/domain/transactions/transactions.ts:23`, `.test.ts:19` | |
| Centavos + moeda, data civil SP | IMPLEMENTADO | `src/server/db/schema.ts:93-95`, `src/domain/dates/dates.ts:1` | |
| Descrição, conta, categoria, observação | IMPLEMENTADO | `src/features/transactions/actions.ts:21-38` | Categoria opcional só faz sentido quando existir transferência |
| Status efetivado | IMPLEMENTADO | `src/server/transactions.ts:128` | |
| Status previsto + confirmação | PARCIAL | `src/server/db/schema.ts:31`, `src/app/(app)/lancamentos/page.tsx:183` | Geração e confirmação (G4) |
| Previsto não afeta saldo | IMPLEMENTADO | `src/domain/balance/balance.ts:19`, `.test.ts:20` | |
| Previsto compõe projeção | FALTANDO | sem ocorrências | Cálculo + UI de projeção |

## G3. Cartão de crédito (PRD §4.4, ADR-0005), etapa 3

| Requisito | Status | Evidência | O que falta |
|---|---|---|---|
| Cartão como tipo de conta | PARCIAL | `src/domain/accounts/account-types.ts:1` | Campos específicos |
| Limite, dia de fechamento, dia de vencimento | FALTANDO | `src/server/db/schema.ts:43` | Schema + form |
| Compra → fatura pela data e fechamento | FALTANDO | sem `statement`/`fatura` | Entidade fatura + regra de domínio |
| Gerar N parcelas, cada uma numa fatura | FALTANDO | `src/server/db/schema.ts:101` (só colunas de série) | Fluxo de compra parcelada |
| Resto de centavos na 1ª parcela | IMPLEMENTADO | `src/domain/money/money.ts:52`, `.test.ts:51` | Integrar ao fluxo |
| `referenceMonth` e `statementId` por parcela | FALTANDO | `src/server/db/schema.ts:81` | Colunas |
| Pagamento total/parcial como transferência | FALTANDO | — | Depende de G2 (transferência) + fatura |
| Estorno reduz fatura | FALTANDO | sem `refund`/`estorno` | |
| Editar fatura fechada/paga com aviso + recálculo | FALTANDO | — | |
| Competência: à vista no mês da compra; parcela em mês+n−1 | PARCIAL / FALTANDO | `src/server/transactions.ts:22` | Parcelas inexistentes |
| Limite disponível com parcelas futuras | FALTANDO | — | |

## G4. Recorrências e edição de séries (PRD §4.5–4.6, ADR-0007), etapa 4

| Requisito | Status | Evidência | O que falta |
|---|---|---|---|
| Regra (valor, descrição, conta, categoria, frequência, início/fim) | FALTANDO | sem `recurr`/`frequency` | Entidade + domínio |
| Materializar previstos até 12 meses | PARCIAL | `src/server/db/schema.ts:31`, `:91` (só o status) | Gerador |
| Estender horizonte por job agendado | FALTANDO | sem cron/schedule | Job (Vercel Schedules) |
| Confirmar previsto ajustando valor/data | FALTANDO | `src/server/transactions.ts:71` | Ação de confirmação |
| Previstos em atraso como pendência | FALTANDO | `src/app/(app)/lancamentos/page.tsx:183` | |
| `seriesId` / `seriesIndex` | PARCIAL | `src/server/db/schema.ts:101-102`, `drizzle/0000_init.sql:45` | Preenchidos por nenhum fluxo |
| Editar/excluir com escopo (só este / este e próximos / todos) | FALTANDO | `src/server/transactions.ts:71`, `:142` (bloqueia itens de série) | |
| Proteger efetivados e parcelas em fatura fechada, com confirmação | PARCIAL / FALTANDO | `src/server/transactions.ts:71` | Hoje bloqueia tudo, sem caminho com confirmação |
| Regenerar previstos ao alterar a regra | FALTANDO | — | |

## G5. Orçamentos e metas (PRD §4.7–4.8), etapa 5

Tudo **FALTANDO** (sem ocorrências de `budget`/`orçamento`/`goal`/`aporte`/`contribution` em `src/`, `drizzle/`, `e2e/`):
limite mensal por categoria com vigência a partir do mês corrente, progresso por competência (incl. parcelas), alertas 80%/100%, meta com nome/valor-alvo/prazo, aportes e retiradas, progresso e "quanto guardar por mês".
Já existe base reaproveitável: `referenceMonth` genérico em `src/domain/dates/dates.ts:31`.

## G6. Importação e dashboard (PRD §4.9–4.10, DESIGN.md)

| Requisito | Status | Evidência | O que falta |
|---|---|---|---|
| OFX, CSV com layouts, mapeamento salvo | FALTANDO | sem `ofx`/`csvLayout` | Tudo |
| Dedup por FITID e hash | FALTANDO | sem `fitid`/`dedupe` | |
| Regras de categorização + aprendizado + revisão do lote | FALTANDO | — | |
| Receitas / despesas / resultado do mês no painel | PARCIAL | `src/domain/transactions/transactions.ts:23-31`, usado em `src/app/(app)/lancamentos/page.tsx:103-105` | Levar ao painel `src/app/(app)/painel/page.tsx:7` (placeholder) |
| Saldo total no painel | PARCIAL | `src/app/(app)/contas/page.tsx:24` | Exclui cartões (achado 8) |
| Seletor de mês no painel | PARCIAL | `src/app/(app)/lancamentos/page.tsx:53` | Reusar no painel |
| Saudação + "Novo lançamento" | IMPLEMENTADO | `src/app/(app)/painel/page.tsx:10`, `src/components/app-shell/app-shell.tsx:69` | |
| Faturas abertas, gráfico por categoria (top 4 + "ver todas"), orçamentos, "A confirmar", card de alerta dispensável, bloco de saldo | FALTANDO | `src/app/(app)/painel/page.tsx:7`, `docs/DESIGN.md:33-36` | |
| Sem lista de contas/últimos lançamentos no painel | IMPLEMENTADO | `src/app/(app)/painel/page.tsx:7` | |

## G7. Notificações e LGPD (PRD §4.11–4.12, ADR-0006), etapas 5 e 7

Tudo **FALTANDO**:
- Eventos (orçamento 80/100%, fatura fechando/vencendo, previsto em atraso), despachante evento→canal, idempotência, preferências por usuário/tipo, registro lida/não lida, badge, central e card em destaque (sem ocorrências de `notification`/`dispatch`/`in_app`).
- Exportar dados em CSV e JSON; excluir conta com confirmação (Postgres + Clerk); webhook `user.deleted` (ADR-0003 `docs/adr/0003-auth-clerk.md:9`). Ver achado 2.

## G8. Transversal e não funcionais (PRD §6, CLAUDE.md, ADRs 0001–0004, 0008)

| Requisito | Status | Evidência |
|---|---|---|
| Dinheiro `bigint` centavos + `char(3)` moeda | IMPLEMENTADO | `src/server/db/schema.ts:41`, `:50-51`, `:93-94` |
| Aritmética segura e moedas iguais | IMPLEMENTADO | `src/domain/money/money.ts:13-26`, `.test.ts:24`, `:35` |
| Parse pt-BR → centavos | IMPLEMENTADO | `src/domain/money/money.ts:73` |
| Formatação na UI | PARCIAL (baixo) | `src/domain/money/money.ts:70` (achado 7) |
| Auth Clerk + `requireUserId()` no servidor | IMPLEMENTADO | `src/server/auth.ts:9`, `src/app/(app)/layout.tsx:10` |
| 6 server actions sem `userId` do cliente e filtradas por usuário | IMPLEMENTADO | `src/features/accounts/actions.ts:35`, `:52`; `src/features/categories/actions.ts:22`, `:45`; `src/features/transactions/actions.ts:51`, `:81` |
| Route handlers | N/A | nenhum `route.ts` em `src/` |
| Webhooks Clerk `user.created` / `user.deleted` | PARCIAL | achado 2 |
| Integridade de `user_id` entre tabelas no banco | PARCIAL | achado 4 |
| Índice iniciado por `user_id` | IMPLEMENTADO | `src/server/db/schema.ts:56`, `:76`, `:107` |
| Datas civis SP | IMPLEMENTADO | `src/domain/dates/dates.ts:1-24`, `src/server/db/schema.ts:95` |
| Domínio puro + Vitest | PARCIAL | achado 1 |
| Testes de integração Postgres | FALTANDO | achado 5 |
| Playwright fluxos críticos | PARCIAL | `e2e/transactions.spec.ts:3`; faltam cadastro, compra parcelada, OFX |
| Next.js App Router, Tailwind/shadcn, Neon/Drizzle | IMPLEMENTADO | `package.json:15-34`, `drizzle/0000_init.sql:1` |
| Deploy / previews / jobs | NÃO VERIFICÁVEL | `docs/HANDOFF.md:20` declara deploy pendente |
| Acessibilidade (labels, foco, contraste) | PARCIAL | `src/features/transactions/transaction-form.tsx:116`, `src/components/ui/button.tsx:6`; sem auditoria |
| Performance em 4G | FALTANDO | sem medição |

## Limitações

- Análise estática: não comprova comportamento em execução, estado do banco ou do deploy.
- Classificações dos workers foram aceitas; o lead conferiu pontualmente os achados 1, 2, 3, 7 e o proxy.
