# 03: Limpeza segura dos dados E2E

**What to build:** O setup do E2E apaga só os dados do usuário de teste e se recusa a rodar fora do banco dev.

**Blocked by:** None (can start immediately)

**Status:** done

- [ ] Exclusões filtradas pelo `user_id` do usuário de teste
- [ ] Checagem explícita de que o banco é o branch dev antes de apagar; falha com mensagem clara caso contrário
