# ADR-0012 — Row Level Security como segunda barreira de isolamento

- Status: aceito · Data: 2026-12-30 · Complementa: ADR-0002 (Postgres/Neon/Drizzle), ADR-0003 (Clerk)

## Contexto

O isolamento entre usuários depende de cada consulta filtrar por `user_id` e das FKs compostas `(x_id, user_id)`. Um filtro esquecido numa consulta nova vazaria dados de outra pessoa sem que nenhum teste existente percebesse. Um banco por usuário resolveria, mas multiplica migrações e custo sem ganho real.

## Decisão

- Todas as tabelas de `public` têm **RLS ligada** e a política `<tabela>_owner`: `user_id = current_setting('app.user_id', true)` para leitura e escrita (migração `0006`).
- O papel `valunium_app` (`NOLOGIN NOBYPASSRLS`) tem só `SELECT/INSERT/UPDATE/DELETE`. O dono do banco (`neondb_owner`, com `BYPASSRLS`) concede o papel a si mesmo.
- Toda função de dados acessa o banco por um de dois helpers de `src/server/db`, que gravam `app.user_id` e trocam para `valunium_app` com `set_config(..., true)` (vale só até o fim da transação; compatível com o pooler do Neon):
  - `asUser(userId, db => consulta)`: um único comando, enviado junto do `set_config` num lote HTTP do Neon (uma requisição, uma transação, sem ida e volta extra).
  - `withUser(userId, tx => …)`: transação interativa pelo WebSocket, para ler, decidir e gravar, ou usar `for update`.
- `adminDb` (dono, ignora RLS) fica restrito a testes, ao setup dos E2E e a scripts de manutenção.
- Tabela nova: incluir `user_id`, ligar RLS e criar a política na mesma migração. O teste `rls.int.test.ts` falha se alguma tabela de `public` ficar sem RLS ou sem política.

## Consequências

- Uma consulta sem filtro por usuário devolve só as linhas do usuário da sessão; gravar em nome de outro usuário é recusado pelo banco.
- Consultas simples custam o mesmo que antes (uma requisição). Transações interativas ganham uma ida e volta (o `set_config`); com Vercel em `iad1` e Neon em `us-east-1`, isso é ~1 ms. No dev local, longe do Neon, uma transação por consulta triplicava o tempo, por isso o caminho HTTP.
- **Limite:** a conexão entra como dono e só troca de papel dentro da transação. Um SQL arbitrário (`RESET ROLE`) voltaria ao dono, então a RLS protege contra filtro esquecido, não contra injeção de SQL. O Drizzle parametriza tudo e o app não monta SQL com dado do usuário. Para fechar também esse caso, o app passaria a conectar com um papel `LOGIN` próprio (sem ser dono), com credencial separada da usada nas migrações.
