/** Conjunto padrão de categorias que todo usuário novo recebe (PRD §4.3). Editável depois. */
export interface DefaultCategory {
  name: string;
  kind: "income" | "expense";
  /** Nome do ícone lucide. */
  icon: string;
  /** Token de cor (`chart-1` … `chart-6`). */
  color: string;
  children?: readonly string[];
}

export const DEFAULT_CATEGORIES: readonly DefaultCategory[] = [
  {
    name: "Moradia",
    kind: "expense",
    icon: "house",
    color: "chart-1",
    children: ["Aluguel", "Condomínio", "Contas da casa", "Manutenção"],
  },
  {
    name: "Alimentação",
    kind: "expense",
    icon: "shopping-cart",
    color: "chart-2",
    children: ["Mercado", "Padaria", "Feira"],
  },
  {
    name: "Restaurantes",
    kind: "expense",
    icon: "utensils",
    color: "chart-4",
    children: ["Delivery", "Restaurantes", "Bares e cafés"],
  },
  {
    name: "Transporte",
    kind: "expense",
    icon: "car",
    color: "chart-3",
    children: [
      "Combustível",
      "Apps de transporte",
      "Transporte público",
      "Estacionamento",
      "Manutenção do veículo",
    ],
  },
  {
    name: "Saúde",
    kind: "expense",
    icon: "heart-pulse",
    color: "chart-4",
    children: ["Plano de saúde", "Farmácia", "Consultas e exames", "Academia"],
  },
  {
    name: "Educação",
    kind: "expense",
    icon: "graduation-cap",
    color: "chart-2",
    children: ["Cursos", "Livros", "Mensalidade"],
  },
  {
    name: "Lazer",
    kind: "expense",
    icon: "film",
    color: "chart-5",
    children: ["Viagens", "Assinaturas", "Cinema e eventos", "Hobbies"],
  },
  {
    name: "Compras",
    kind: "expense",
    icon: "shopping-bag",
    color: "chart-6",
    children: ["Roupas", "Eletrônicos", "Casa e decoração", "Presentes"],
  },
  {
    name: "Cuidados pessoais",
    kind: "expense",
    icon: "sparkles",
    color: "chart-5",
    children: ["Cabelo e beleza", "Higiene"],
  },
  {
    name: "Pets",
    kind: "expense",
    icon: "paw-print",
    color: "chart-3",
    children: ["Ração", "Veterinário"],
  },
  {
    name: "Impostos e taxas",
    kind: "expense",
    icon: "landmark",
    color: "chart-6",
    children: ["Tarifas bancárias", "Impostos", "Juros e multas"],
  },
  { name: "Outros", kind: "expense", icon: "circle-ellipsis", color: "chart-6" },
  { name: "Salário", kind: "income", icon: "briefcase", color: "chart-3" },
  { name: "Freelance", kind: "income", icon: "laptop", color: "chart-2" },
  {
    name: "Rendimentos",
    kind: "income",
    icon: "trending-up",
    color: "chart-1",
    children: ["Juros", "Dividendos"],
  },
  { name: "Reembolsos", kind: "income", icon: "rotate-ccw", color: "chart-5" },
  { name: "Presentes recebidos", kind: "income", icon: "gift", color: "chart-4" },
  { name: "Outras receitas", kind: "income", icon: "circle-plus", color: "chart-6" },
];
