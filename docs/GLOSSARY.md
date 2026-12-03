# Glossário — Valunium

Linguagem do domínio. Use **exatamente** estes termos no código, na UI e na documentação. Nomes de código em inglês entre parênteses.

## Núcleo

- **Usuário** (`user`): pessoa com conta no Valunium. Dono exclusivo de todos os seus dados. Identificado pelo ID do Clerk.
- **Conta** (`account`): onde o dinheiro está. Tipos: `checking` (corrente), `savings` (poupança), `wallet` (carteira), `credit_card` (cartão de crédito), `investment` (investimento).
- **Saldo** (`balance`): sempre **derivado** — saldo inicial + soma dos lançamentos efetivados. Nunca armazenado como fonte da verdade.
- **Lançamento** (`transaction`): uma movimentação de dinheiro. Tipo `income` (receita), `expense` (despesa) ou parte de uma transferência.
- **Transferência** (`transfer`): movimento entre duas contas do mesmo usuário; gera dois lançamentos ligados. Não é receita nem despesa.
- **Ajuste de saldo** (`adjustment`): lançamento efetivado sem categoria que corrige o saldo de uma conta investimento; não é receita nem despesa.
- **Efetivado** (`posted`): lançamento que aconteceu; afeta o saldo atual.
- **Previsto** (`scheduled`): lançamento futuro gerado por recorrência; não afeta o saldo atual até ser confirmado.
- **Confirmar** (`confirm`): transformar um previsto em efetivado, podendo ajustar valor e data.
- **Categoria** (`category`): classificação de receita ou despesa, em dois níveis. Uma **subcategoria** é uma categoria com `parentId`.
- **Valor** (`amount`): inteiro em **centavos** + código de moeda (`BRL`). Nunca ponto flutuante.

## Cartão de crédito

- **Cartão** (`credit_card` account): conta com limite, dia de fechamento e dia de vencimento.
- **Dia de fechamento** (`closingDay`): compras a partir deste dia entram na fatura seguinte.
- **Dia de vencimento** (`dueDay`): dia de pagamento da fatura.
- **Fatura** (`statement`): agrupamento das cobranças de um cartão em um ciclo (mês de referência). Estados: `open` (aberta), `closed` (fechada), `paid` (paga), `partially_paid`.
- **Compra** (`purchase`): despesa feita no cartão; pode ser à vista ou parcelada.
- **Parcela** (`installment`): fração de uma compra parcelada, cobrada em uma fatura. Identificada como `n/N`.
- **Pagamento de fatura** (`statement payment`): transferência de uma conta para o cartão.
- **Estorno** (`refund`): crédito lançado na fatura que reduz seu total.
- **Limite disponível** (`availableLimit`): limite − parcelas em aberto (todas as faturas não pagas, incluindo futuras).

## Tempo e competência

- **Competência** (`accrual`): critério para atribuir um gasto a um mês. No Valunium, a compra conta no mês da **data da compra**; cada parcela conta no mês de referência dela (mês da compra + n−1).
- **Mês de referência** (`referenceMonth`): mês (`YYYY-MM`) ao qual um lançamento/parcela pertence para relatórios e orçamentos.
- **Data** de lançamento: data civil (sem hora) no fuso `America/Sao_Paulo`.

## Recorrência e séries

- **Recorrência** (`recurrence`): regra que gera previstos periodicamente (mensal, semanal, anual, a cada N meses).
- **Horizonte** (`horizon`): até quando os previstos são materializados à frente (ex.: 12 meses).
- **Série** (`series`): conjunto de lançamentos de uma mesma origem — uma recorrência ou uma compra parcelada.
- **Escopo de edição** (`editScope`): `this` (só este), `this_and_following` (este e os próximos), `all` (todos).

## Planejamento

- **Orçamento** (`budget`): limite mensal fixo de gasto para uma categoria, vigente a partir de um mês até ser alterado.
- **Progresso do orçamento**: gasto por competência no mês / limite. Alertas em 80% e 100%.
- **Meta** (`goal`): objetivo de economia com valor-alvo e prazo.
- **Aporte** (`contribution`): valor adicionado a uma meta (negativo = retirada).

## Importação

- **Importação** (`import`): lote de lançamentos vindos de arquivo OFX ou CSV, que passa por **revisão** antes de ser confirmado.
- **FITID**: identificador único da transação no OFX, usado para deduplicação.
- **Hash de deduplicação** (`dedupeHash`): fallback — hash de conta + data + valor + descrição normalizada.
- **Regra de categorização** (`categorization rule`): padrão de texto na descrição → categoria. Criada automaticamente quando o usuário corrige uma categoria.
- **Layout de CSV** (`csvLayout`): mapeamento salvo de colunas de um banco (data, descrição, valor).

## Notificações

- **Evento** (`event`): fato de domínio relevante (orçamento atingiu 80%, fatura vence amanhã, previsto em atraso).
- **Canal** (`channel`): meio de entrega de um evento — `in_app` (MVP), `telegram` (Fase 2).
- **Notificação** (`notification`): registro de um evento entregue a um usuário em um canal, com estado lida/não lida.

## Investimentos (Fase 3)

- **Ativo** (`asset`): instrumento investido (ação, FII, ETF, BDR, título de renda fixa, cripto, ativo no exterior, fundo).
- **Operação** (`trade`): compra ou venda de um ativo (quantidade, preço, custos, data).
- **Posição** (`position`): quantidade atual de um ativo e seu valor de mercado.
- **Preço médio** (`averageCost`): custo médio de aquisição por unidade, incluindo custos.
- **Provento** (`dividend`): dividendo, JCP ou rendimento recebido.
- **Indexador** (`index`): referência de rentabilidade de renda fixa — % do CDI, IPCA+, prefixado.
- **Cotação** (`quote`): preço de mercado de um ativo ou taxa de câmbio em uma data.
- **Patrimônio** (`netWorth`): soma do saldo de todas as contas + posições, convertida para BRL.
