import { useId } from "react";
import { cn } from "@/lib/utils";

/** Símbolo do Valunium: octógono de moeda cunhada com o V vazado. */
export function LogoSymbol({ className, size = 32 }: { className?: string; size?: number }) {
  const gradientId = useId();
  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#EFD08A" />
          <stop offset=".55" stopColor="#D4A84B" />
          <stop offset="1" stopColor="#A87B22" />
        </linearGradient>
      </defs>
      <path d="M16 3H32L45 16V32L32 45H16L3 32V16Z" fill={`url(#${gradientId})`} />
      <path
        d="M15 15L24 34L33 15"
        stroke="#14120C"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Símbolo + nome. */
export function Logo({ className, size = 30 }: { className?: string; size?: number }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoSymbol size={size} />
      <span className="text-lg font-semibold tracking-tight">Valunium</span>
      <span className="sr-only">— controle financeiro pessoal</span>
    </span>
  );
}
