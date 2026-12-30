export const exportEntities = {
  contas: { label: "Contas", money: ["initialBalance", "creditLimit"] },
  categorias: { label: "Categorias", money: [] },
  lancamentos: { label: "Lançamentos", money: ["amount"] },
  faturas: { label: "Faturas", money: [] },
  recorrencias: { label: "Recorrências", money: ["amount"] },
  orcamentos: { label: "Orçamentos", money: ["amount"] },
  metas: { label: "Metas", money: ["target"] },
  movimentos: { label: "Movimentos de metas", money: ["amount"] },
  notificacoes: { label: "Notificações", money: [] },
  preferencias: { label: "Preferências de notificação", money: [] },
  eventos: { label: "Eventos de notificação", money: [] },
  importacoes: { label: "Importações", money: [] },
  itens_importados: { label: "Itens importados", money: ["amount"] },
  regras_de_categoria: { label: "Regras de categorização", money: [] },
  layouts_csv: { label: "Layouts de CSV", money: [] },
} as const;
export type ExportEntity = keyof typeof exportEntities;
export function isExportEntity(value: string | null): value is ExportEntity {
  return value !== null && Object.hasOwn(exportEntities, value);
}
