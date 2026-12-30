"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { StatusScreen } from "@/components/feedback/status-screen";

export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : null;
  return (
    <StatusScreen
      code={digest ? `Erro · ${digest}` : "Erro"}
      title="Algo deu errado"
      description="Não conseguimos carregar esta tela. Seus dados estão seguros; tente de novo em instantes."
    >
      <Button onClick={() => retry()}>Tentar de novo</Button>
      <Link href="/painel" className={buttonVariants({ variant: "outline" })}>
        Ir para o painel
      </Link>
    </StatusScreen>
  );
}
