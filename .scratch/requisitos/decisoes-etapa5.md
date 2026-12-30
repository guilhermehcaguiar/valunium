# Decisões — etapa 5

- Orçamentos: previstos não entram no gasto nem aparecem em separado. Estornos abatem e subcategorias somam ao limite da categoria-pai; as versões têm vigência mensal e remoção registra limite nulo a partir do mês corrente.
- Os limiares de 80% e 100% geram eventos distintos. A avaliação ocorre no acesso ao app e após salvar ou remover orçamento; alterações de lançamentos são refletidas no próximo acesso.
- Alertas de fatura são emitidos nos três dias anteriores ao fechamento ou vencimento inclusive, enquanto houver saldo não pago. Previsto em atraso gera um evento por lançamento. Eventos são idempotentes por usuário, referência, período e tipo; o canal disponível é `in_app`. Preferências são ativadas por padrão e podem ser alteradas por tipo; eventos são registrados mesmo com o canal desativado; a entrega pode ocorrer após reativação enquanto a condição persistir.
- Prioridade do card: orçamento em 100%, fatura vencendo, previsto em atraso, fatura fechando, orçamento em 80%; o card dispensa o evento marcando-o como lido.
- Metas: aportes e retiradas são movimentos próprios da meta e não geram lançamentos de conta. O cálculo mensal inclui o mês corrente e o mês do prazo; após o prazo, o restante é exigido no mês corrente.
- O onboarding aparece apenas quando o usuário nunca criou uma conta, inclusive arquivadas na verificação.
