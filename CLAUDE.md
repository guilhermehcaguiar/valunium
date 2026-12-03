# Valunium — contexto para agentes

@AGENTS.md

Sistema web de controle financeiro pessoal, multi-usuário, pt-BR/BRL. Leia antes de trabalhar:
- `docs/PRD.md` — escopo, regras de negócio e roadmap (fonte da verdade)
- `docs/GLOSSARY.md` — use exatamente esses termos no código e na UI
- `docs/adr/` — decisões técnicas; nova decisão relevante = novo ADR

## Regras inegociáveis
- Dinheiro é **inteiro em centavos + código de moeda**. Nunca `number` com casas decimais, nunca `float`. (ADR-0004)
- Saldo é **derivado** dos lançamentos, nunca armazenado como verdade.
- Toda leitura/escrita de dados é filtrada pelo usuário autenticado (Clerk). Nunca aceitar `userId` vindo do cliente.
- Cartão: competência pela data da compra; parcela conta no seu mês de referência; pagamento de fatura é transferência, não despesa. (ADR-0005)
- Regras de domínio ficam em `src/domain/`, puras (sem I/O), feitas com **TDD em Vitest**. (ADR-0008)
- Datas de lançamento são datas civis em `America/Sao_Paulo`.

## Forma de trabalhar
- Sempre dividir o trabalho em tarefas com as ferramentas de tarefas do Claude Code (o usuário acompanha pelo claude-hud).
- Entrega incremental por etapa do roadmap (PRD §5); cada etapa termina utilizável e com deploy.
- Código e identificadores em inglês; UI, docs e commits em português.
- Next.js: consulte `node_modules/next/dist/docs/` antes de usar APIs do framework.
