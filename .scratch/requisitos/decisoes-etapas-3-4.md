# Decisões de domínio — Etapas 3 (cartão) e 4 (recorrências)

Complementam PRD §4.4–4.6, ADR-0005 e ADR-0007. Valem para todos os tickets 12–25.
Termos: use exatamente os do `docs/GLOSSARY.md`.

## Padrões que todo ticket segue
- **Pertencimento no banco** (ticket 02): toda tabela nova tem `user_id text not null`, índice único `(id, user_id)` e FKs **compostas** `(x_id, user_id) → tabela(id, user_id)` para cada referência a dados do usuário. Veja `src/server/db/schema.ts` (transactions/categories).
- Server functions recebem `userId` como 1º parâmetro e filtram por ele; actions chamam `requireUserId()` e validam ids com `z.uuid()`.
- Escritas que tocam várias linhas rodam em `db.transaction` (driver WebSocket já suporta).
- Regra de negócio = função pura em `src/domain/<área>/` com teste Vitest escrito antes.
- **Saldo e status derivados, nunca armazenados**: total de fatura, valor pago, status da fatura, limite disponível são calculados.
- Não gere migração: altere `schema.ts`; o lead gera e aplica.
- E2E: nomes com "E2E", mês fixo e exclusivo por projeto (desktop/mobile) — meses livres: ver tabela no fim. Espere o diálogo fechar e o aviso (toast) antes de navegar após uma action.

## Cartão e fatura (tickets 12–19)
- **Cartão** = conta `credit_card` com `creditLimit` (centavos), `closingDay` e `dueDay` (1–31). Colunas novas em `accounts`, nulas para outros tipos; obrigatórias ao criar/editar cartão (validação no domínio). Cartões antigos sem configuração: sem fatura até o usuário editar.
- **Atribuição da compra à fatura** (domínio, puro): compra na data `d`; dia de fechamento efetivo do mês = `min(closingDay, último dia do mês)`. Se `dia(d) < fechamentoEfetivo(mês de d)` → fatura do mês de `d`; senão → fatura do mês seguinte. O `referenceMonth` da **fatura** é o mês em que ela fecha.
- **Datas da fatura**: `closingDate` = fechamento efetivo no mês de referência; `dueDate` = `dueDay` (limitado ao último dia) no mesmo mês se `dueDay > closingDay`, senão no mês seguinte.
- **Tabela `statements`**: `id, user_id, account_id, reference_month ('YYYY-MM'), closing_date, due_date`, único `(account_id, reference_month)`. Criada sob demanda (upsert idempotente) quando um lançamento cai nela. **Sem coluna de status nem de total.**
- **Lançamentos**: `transactions` ganha `statement_id` (FK composta, nula) e `reference_month` ('YYYY-MM', nula; preenchida em lançamentos de cartão). Competência de qualquer lançamento = `reference_month ?? mês(date)`.
- **Total da fatura** = compras e parcelas (expense) − estornos (refund), dos lançamentos com aquele `statement_id`. **Pago** = soma dos `transfer_in` na conta do cartão com aquele `statement_id`.
- **Status derivado** (domínio): `paid` se fechada e pago ≥ total (total > 0); `closed` se hoje ≥ closingDate; senão `open`. "Hoje" = data civil America/Sao_Paulo.
- **Parcelada (14)**: N parcelas `n/N` numa série (`seriesId` = uuid da compra, `seriesIndex` = n). Parcela n: `amount` via `splitInstallments` (resto na 1ª), `date` = data da compra + (n−1) meses (dia limitado ao fim do mês), `reference_month` = mês da compra + (n−1), `statement_id` = fatura da compra + (n−1) meses. Todas `posted` (são compromisso real). Descrição "Descrição (n/N)".
- **Estorno (16)**: novo kind `refund` no enum `entry_kind`: crédito no cartão (efeito +), com categoria da compra; **reduz despesas** no resumo do mês e nos gastos por categoria (como despesa negativa). Vai para a fatura pela mesma regra de data.
- **Pagamento (15)**: transferência conta → cartão (fluxo de transferência existente), com `statement_id` da fatura escolhida no lado `transfer_in`. Parcial permitido. Não é despesa.
- **Fatura fechada/paga (17)**: criar/editar/excluir lançamento numa fatura `closed`/`paid` exige confirmação explícita no formulário (campo `confirmClosedStatement`); o servidor recusa sem ela. O total é derivado, então "recalcular" é automático.
- **Limite disponível (18)**: `creditLimit + saldo do cartão` (o saldo inclui todas as parcelas futuras `posted`; saldo negativo = dívida). Domínio puro.

## Recorrência (tickets 20–25)
- **Tabela `recurrences`**: `id, user_id, account_id, category_id, kind (income|expense), amount, currency, description, frequency (weekly|monthly|yearly), interval (int ≥1; "a cada N meses" = monthly com interval N), start_date, end_date (nula), materialized_until (date)`. FKs compostas.
- **Ocorrências** (domínio, puro): a partir de `start_date`, passo de `interval` semanas/meses/anos, mantendo o dia âncora e limitando ao fim do mês (31 → 30/28/29). Até `min(end_date, horizonte)`.
- **Materialização**: lançamentos `scheduled` com `seriesId = recurrence.id`, `seriesIndex` = índice da ocorrência (0-based), sem `statement_id` (recorrência em cartão: fora do escopo agora; recuse conta `credit_card`).
- **Horizonte (22)**: 12 meses à frente de hoje. Extensão **idempotente e preguiçosa**: no layout autenticado (como `ensureUserSetup`), se alguma regra do usuário tem `materialized_until < hoje + 11 meses`, materializa até hoje + 12 meses. Sem rota HTTP/cron nesta etapa (o lead registra isso num ADR).
- **Confirmar (21)**: previsto → `posted`, podendo ajustar valor e data. **Em atraso** = `scheduled` com `date < hoje`.
- **Escopo (23/24)**: `this` / `this_and_following` / `all` sobre `seriesId`/`seriesIndex`. Itens `posted` (e parcelas em fatura fechada/paga) só mudam com confirmação explícita. Alterar a regra com escopo `this_and_following`/`all` atualiza a regra e regenera os `scheduled` futuros do escopo (apaga e rematerializa).
- **Projeção (25)**: saldo projetado da conta até o fim do mês selecionado = saldo atual + previstos com `date ≤ fim do mês`. Domínio puro.

## Meses fixos para E2E (desktop / mobile)
Já usados: 2040-01..10. Fatura fechada (17): 2025-01 / 2025-02 (passado). Livres para o cartão: 2041-01/02 (12–13), 2041-03/04 (14), 2041-05/06 (15), 2041-07/08 (16), 2041-09/10 (17), 2041-11/12 (18–19). Parcela 24: 2041-11/12 também serve (só a série dela).
Recorrência precisa caber no horizonte de 12 meses, então use datas **relativas a hoje**, calculadas no teste, nunca o mês corrente (outros specs comparam o resumo do mês corrente): início no dia 15 de hoje+2 meses (desktop) / hoje+3 meses (mobile) no ticket 20; +4/+5 no 21; +6/+7 no 23; +8/+9 no 25. Use contas E2E próprias para não somar com outros specs.
