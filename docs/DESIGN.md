# Design — Valunium

Direção aprovada em 2026-12-02. Os tokens ficam em `src/app/globals.css`, o símbolo em `src/components/brand/logo.tsx`.

## Princípios
1. **Moderno, premium e calmo.** Muito espaço, pouca informação de cada vez e contraste confortável. Nada grita, exceto o que precisa de atenção.
2. **Dourado é identidade.** Aparece no símbolo, na ação principal (CTA), no item ativo, no foco e no progresso das metas. É usado com parcimônia: no máximo um elemento dourado forte por área.
3. **Verde e vermelho só para valores.** Receitas e despesas, saldo positivo e negativo, orçamento estourado. Nunca decorativos.
4. **Números são protagonistas.** Valores sempre com `.tabular`. Os valores de destaque (saldo, total da fatura) usam a serifada `font-display` (Instrument Serif).
5. **Progressive disclosure.** A primeira tela responde só "como estou?". O detalhe aparece sob demanda: clique, expansão ou outra tela.

## Tokens
| Papel | Claro | Escuro |
|---|---|---|
| Fundo | marfim `#F6F4EF` | grafite `#0D0E11` |
| Superfície (card) | `#FFFFFF` | `#15171B` |
| Dourado (`primary`/`gold`) | `#A87B22` | `#D4A84B` |
| Positivo | `#1E8A5A` | `#45C08A` |
| Negativo | `#C44532` | `#EE7462` |

- Fundo com brilho dourado sutil no canto superior direito (`--glow`).
- Raio base de 14px. Cards com `shadow-card`.
- Fontes: Geist (UI), Geist Mono (códigos e números de cartão), Instrument Serif (valores de destaque e ênfase em títulos, em itálico dourado).
- Tema padrão escuro, com alternância e respeito à preferência do sistema.

## Símbolo
Opção **"Selo"**: octógono de moeda cunhada, dourado, com o V vazado. Funciona de 16px (favicon) até o ícone de app.

## Dashboard (menos denso que o mockup)
Primeira dobra, de cima para baixo:
1. Saudação, seletor de mês e botão "Novo lançamento".
2. **Card de alerta** só quando existir algum (orçamento estourado, fatura vencendo). Um por vez, dispensável.
3. **Saldo total** em destaque, com receitas e despesas do mês em linha logo abaixo (um único bloco, sem quatro KPIs soltos).
4. **Um bloco principal**: gastos por categoria contra o orçamento, mostrando só as 4 maiores e um link "ver todas".

Abaixo da dobra, em blocos compactos: "A confirmar" (previstos) e "Faturas abertas". Contas e últimos lançamentos saem do dashboard e ficam nas próprias telas.

## Mobile
Navegação por barra inferior com botão central "+" (novo lançamento em bottom sheet). Cada tela é pensada para o celular, não apenas encolhida.
