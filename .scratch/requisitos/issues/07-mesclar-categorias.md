# 07: Mesclar categorias

**What to build:** O usuário escolhe uma categoria de origem e uma de destino do mesmo tipo; os lançamentos e subcategorias da origem passam para o destino e a origem é arquivada.

**Blocked by:** 04 (Subcategoria não aceita categoria pai arquivada)

**Status:** done

- [ ] Regra de domínio pura: validações (mesmo tipo, origem ≠ destino, profundidade máxima de 2 níveis respeitada) com testes Vitest
- [ ] Operação atômica no servidor, filtrada pelo usuário autenticado
- [ ] Ação "Mesclar" na tela de categorias com confirmação
- [ ] E2E do fluxo
