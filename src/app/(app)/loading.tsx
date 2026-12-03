/** Esqueleto exibido enquanto os dados de uma tela do app carregam (navegação instantânea). */
export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Carregando" className="flex flex-col gap-6">
      <div className="h-12 w-56 animate-pulse rounded-xl bg-card" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="h-[74px] animate-pulse rounded-2xl border border-border bg-card" />
        ))}
      </div>
    </div>
  );
}
