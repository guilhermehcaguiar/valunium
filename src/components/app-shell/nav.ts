import {
  ArrowLeftRight,
  CreditCard,
  House,
  Tags,
  Wallet,
  Repeat,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

/** Itens de navegação disponíveis. Novas telas entram aqui a cada etapa do roadmap. */
export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/painel", label: "Visão geral", icon: House },
  { href: "/lancamentos", label: "Lançamentos", icon: ArrowLeftRight },
  { href: "/faturas", label: "Faturas", icon: CreditCard },
  { href: "/recorrencias", label: "Recorrências", icon: Repeat },
  { href: "/contas", label: "Contas", icon: Wallet },
  { href: "/categorias", label: "Categorias", icon: Tags },
];
