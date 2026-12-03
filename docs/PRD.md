# Valunium — Documento de Produto (PRD)

> Status: planejamento concluído em 2026-12-02. Fonte da verdade para escopo e regras de negócio.
> Termos em **negrito** estão definidos em [GLOSSARY.md](./GLOSSARY.md). Decisões técnicas em [adr/](./adr/).

## 1. Contexto

Controlar finanças pessoais no Brasil normalmente significa escolher entre planilhas (flexíveis, mas trabalhosas) e apps prontos (práticos, mas fechados, com anúncios/assinaturas e pouco controle sobre os dados). O Valunium é um sistema web de controle financeiro pessoal que combina a praticidade de um app com regras financeiras corretas — especialmente para **cartão de crédito**, **parcelamentos** e **recorrências**, que é onde planilhas e muitos apps falham.

## 2. Objetivo

Dar a cada usuário uma visão confiável de **para onde vai o dinheiro** e **quanto ele terá**, com o mínimo de esforço de lançamento.

Objetivos concretos:
1. Registrar qualquer movimentação em poucos segundos, no desktop ou no celular.
2. Saldos sempre corretos e explicáveis (todo saldo é derivado de lançamentos).
3. Saber, a qualquer momento do mês, quanto já gastou por categoria contra o orçamento.
4. Controlar faturas de cartão e parcelas futuras sem surpresas.
5. Reduzir digitação via importação de extrato e categorização que aprende.

### Não-objetivos (por enquanto)
- Integração bancária automática (Open Finance).
- Multi-moeda no MVP (o modelo já guarda o código da moeda — ver ADR-0004).
- Contas compartilhadas entre usuários/família.
- App nativo ou PWA — é um **sistema web responsivo**.
- Monetização (grátis no MVP).

## 3. Público e plataforma

- **Produto multi-usuário**: qualquer pessoa cria conta; dados estritamente isolados por usuário.
- Idioma pt-BR, moeda BRL (`R$ 1.234,56`, datas `dd/mm/aaaa`).
- **Web responsivo** com peso igual para desktop e celular (telas pensadas para ambos, não apenas "encolhidas").
- Visual limpo, minimalista (referência: Linear/Stripe), tema claro e escuro; verde/vermelho reservados para valores.

## 4. Escopo do MVP

### 4.1 Contas
- Tipos: **corrente**, **poupança**, **carteira**, **cartão de crédito**, **investimento** (saldo manual no MVP).
- Saldo inicial na criação; saldo atual = saldo inicial + soma dos lançamentos **efetivados**.
- Arquivar conta (não excluir se houver lançamentos).

### 4.2 Lançamentos
- Tipos: **receita**, **despesa**, **transferência**.
- Campos: valor, data, descrição, conta, categoria (exceto transferência), observação opcional.
- Status: **efetivado** ou **previsto** (previstos vêm de recorrências; não afetam saldo atual, só projeção).
- Transferência = par de movimentos ligados (saída na origem, entrada no destino); não conta como receita/despesa.

### 4.3 Categorias
- Dois níveis: categoria → subcategoria (ex.: Alimentação › Mercado).
- Separadas por tipo (receita/despesa).
- Usuário novo recebe um **conjunto padrão** editável (criar, renomear, arquivar, mesclar).

### 4.4 Cartão de crédito (controle manual)
- Cartão tem: limite, **dia de fechamento**, **dia de vencimento**.
- Cada compra é atribuída à **fatura** correta pela data da compra vs. dia de fechamento.
- **Compra parcelada** em N vezes gera N **parcelas**, uma em cada fatura subsequente; valor não divisível exato: diferença de centavos vai na 1ª parcela.
- **Pagamento de fatura** = transferência da conta corrente para o cartão (total ou parcial).
- **Estorno** entra como crédito na fatura.
- Fatura fechada/paga **pode ser editada**, com aviso explícito e recálculo do total.
- **Regime de competência**: para dashboard e orçamento, a despesa conta pela **data da compra**, não pelo vencimento da fatura (detalhe para parcelas abaixo).

> **Regra de competência para parcelas:** a compra à vista conta no mês da compra. Em compra parcelada, cada parcela conta no mês de referência da parcela (mês da compra + n−1). Assim, um parcelado de 10× não estoura o orçamento de um único mês.

- Limite disponível = limite − soma das parcelas em aberto (todas as faturas não pagas, incluindo futuras).

### 4.5 Recorrências
- Regra: valor, descrição, conta, categoria, frequência (mensal, semanal, anual, a cada N meses), início, fim opcional.
- A regra **materializa lançamentos previstos** num horizonte (ex.: 12 meses à frente).
- Usuário **confirma** o previsto quando acontece (pode ajustar valor/data) → vira efetivado.
- Previstos em atraso aparecem como pendências/alerta.

### 4.6 Edição de séries (recorrência e parcelado)
- Ao editar/excluir um item de série, perguntar o escopo: **só este**, **este e os próximos**, **todos**.
- Itens já efetivados / parcelas em fatura fechada ficam protegidos por padrão (só alterados com confirmação explícita).

### 4.7 Orçamentos
- **Limite mensal fixo por categoria** (vale todo mês até ser alterado; alteração vale a partir do mês corrente).
- Progresso = gasto do mês (competência) / limite.
- Alertas em **80%** e **100%**.

### 4.8 Metas de economia
- Meta = nome, **valor-alvo**, **prazo**.
- Usuário registra **aportes** (e retiradas).
- Mostra progresso e **quanto guardar por mês** para cumprir o prazo.

### 4.9 Importação
- Formatos: **OFX** (extrato de conta) e **CSV de fatura de cartão** (layouts de bancos comuns, ex.: Nubank; mapeamento de colunas salvo por layout).
- **Deduplicação**: por FITID (OFX) e, como fallback, por hash (data + valor + descrição normalizada + conta).
- **Categorização automática por regras**: regra = padrão de texto na descrição → categoria. Regras são **aprendidas** quando o usuário corrige uma categoria na revisão.
- **Tela de revisão** obrigatória antes de confirmar a importação.

### 4.10 Dashboard
- Resumo do mês: receitas, despesas, resultado, saldo total das contas, faturas abertas.
- Gastos por categoria (gráfico) com progresso dos orçamentos.
- Seletor de mês.

### 4.11 Notificações
- Eventos: orçamento em 80%/100%, fatura fechando/vencendo, previsto em atraso.
- Canal MVP: **dentro do sistema** — badge com central de notificações + **card em destaque na tela** quando o evento ocorre (ex.: orçamento estourou).
- Arquitetura de **evento → canais** (ADR-0006) para plugar Telegram na Fase 2.

### 4.12 Dados do usuário (LGPD)
- **Exportar** todos os dados (CSV e JSON).
- **Excluir conta** com todos os dados (irreversível, com confirmação).

## 5. Roadmap

### MVP — entrega incremental (cada etapa vai para produção e é utilizável)
| Etapa | Conteúdo |
|---|---|
| 1 | Setup do projeto, auth (Clerk), contas, categorias (padrão), lançamentos |
| 2 | Dashboard + transferências |
| 3 | Cartão de crédito, faturas, parcelamento, pagamento, estorno |
| 4 | Recorrências (previstos + confirmação) e edição de séries |
| 5 | Orçamentos, metas e notificações in-app |
| 6 | Importação OFX/CSV, regras de categorização, revisão |
| 7 | Exportar dados e excluir conta |

### Fase 2 — Bot assistente no Telegram
- Vincular conta Telegram ao usuário.
- **Alertas** como novo canal de notificação (com botões inline, ex.: confirmar previsto).
- **Lançar gastos por texto** ("gastei 45 no ifood") — IA interpreta valor/categoria/conta e pede confirmação.
- **Consultas** ("quanto gastei com mercado esse mês?").

### Fase 3 — Investimentos (carteira por ativo)
- Classes: **renda variável B3** (ações, FIIs, ETFs, BDRs), **renda fixa** (CDB, LCI/LCA, Tesouro Direto), **cripto**, **exterior e fundos** (exige multi-moeda).
- Por ativo: operações de compra/venda, quantidade, **preço médio**, posição atual, rentabilidade, **proventos** (dividendos, JCP, rendimentos).
- Renda fixa: rentabilidade calculada pelo indexador (% do CDI, IPCA+, prefixado).
- **Cotações automáticas diárias** via API (ex.: brapi.dev para B3, BCB/SGS para CDI/IPCA/câmbio, provedor cripto) em job agendado.
- Multi-moeda: contas/ativos em USD etc. com conversão por cotação diária para o patrimônio consolidado em BRL.
- A conta "investimento" do MVP passa a ser derivada da carteira.
- Fora do escopo da Fase 3 (avaliar depois): apuração de IR/DARF e relatório para declaração.

### Backlog (sem fase definida)
- Push/e-mail como canais de notificação, resumos periódicos, projeção de saldo, evolução 12 meses, tags, planos pagos, contas compartilhadas.

## 6. Requisitos não funcionais
- **Correção financeira acima de tudo**: valores em centavos inteiros, sem ponto flutuante; regras de domínio cobertas por testes (TDD).
- **Isolamento de dados**: toda query filtrada pelo usuário autenticado; nenhum endpoint aceita `userId` do cliente.
- **Fuso**: datas de lançamento são datas civis (sem hora) em `America/Sao_Paulo`.
- Acessibilidade básica (teclado, contraste, labels) e performance aceitável em 4G.
