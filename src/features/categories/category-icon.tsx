import {
  Briefcase,
  Car,
  CircleEllipsis,
  CirclePlus,
  Film,
  Gift,
  GraduationCap,
  HeartPulse,
  House,
  Landmark,
  Laptop,
  PawPrint,
  RotateCcw,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Tag,
  TrendingUp,
  Utensils,
  type LucideIcon,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  briefcase: Briefcase,
  car: Car,
  "circle-ellipsis": CircleEllipsis,
  "circle-plus": CirclePlus,
  film: Film,
  gift: Gift,
  "graduation-cap": GraduationCap,
  "heart-pulse": HeartPulse,
  house: House,
  landmark: Landmark,
  laptop: Laptop,
  "paw-print": PawPrint,
  "rotate-ccw": RotateCcw,
  "shopping-bag": ShoppingBag,
  "shopping-cart": ShoppingCart,
  sparkles: Sparkles,
  "trending-up": TrendingUp,
  utensils: Utensils,
};

/** Ícone da categoria, tingido com a cor do token (`chart-N`). */
export function CategoryIcon({ icon, color }: { icon?: string | null; color?: string | null }) {
  const Icon = (icon && ICONS[icon]) || Tag;
  return (
    <span
      className="grid size-10 shrink-0 place-items-center rounded-xl border border-border bg-surface-2"
      style={{ color: color ? `var(--${color})` : undefined }}
    >
      <Icon className="size-[18px]" strokeWidth={1.7} />
    </span>
  );
}
