import {
  ArrowLeftRight,
  CreditCard,
  House,
  Tags,
  Wallet,
  Repeat,
  PiggyBank,
  Target,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  mobile: "primary" | "more";
  group: "Finanças" | "Planejamento";
}

/** Itens de navegação disponíveis. Novas telas entram aqui a cada etapa do roadmap. */
export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/painel", label: "Visão geral", icon: House, mobile: "primary", group: "Finanças" },
  {
    href: "/lancamentos",
    label: "Lançamentos",
    icon: ArrowLeftRight,
    mobile: "primary",
    group: "Finanças",
  },
  { href: "/faturas", label: "Faturas", icon: CreditCard, mobile: "primary", group: "Finanças" },
  { href: "/recorrencias", label: "Recorrências", icon: Repeat, mobile: "more", group: "Finanças" },
  { href: "/contas", label: "Contas", icon: Wallet, mobile: "more", group: "Finanças" },
  { href: "/categorias", label: "Categorias", icon: Tags, mobile: "more", group: "Finanças" },
  {
    href: "/orcamentos",
    label: "Orçamentos",
    icon: PiggyBank,
    mobile: "more",
    group: "Planejamento",
  },
  { href: "/metas", label: "Metas", icon: Target, mobile: "more", group: "Planejamento" },
];
