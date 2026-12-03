/** Placeholder do card de login/cadastro enquanto o Clerk carrega. */
export function AuthCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="h-[460px] w-full max-w-[400px] animate-pulse rounded-2xl border border-border bg-card shadow-card"
    />
  );
}
