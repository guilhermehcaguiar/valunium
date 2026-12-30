import type { ReactNode } from "react";

/** Tela de estado (erro, página inexistente) com título, explicação e ações. */
export function StatusScreen({
  code,
  title,
  description,
  children,
}: {
  code: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-16 text-center">
      <p className="text-muted-foreground font-mono text-xs tracking-widest uppercase">{code}</p>
      <h1 className="text-3xl font-medium tracking-tight">{title}</h1>
      <p className="text-muted-foreground text-sm">{description}</p>
      <div className="mt-2 flex flex-wrap justify-center gap-2">{children}</div>
    </div>
  );
}
