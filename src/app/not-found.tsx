import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { StatusScreen } from "@/components/feedback/status-screen";

export const metadata = { title: "Página não encontrada" };

export default function NotFound() {
  return (
    <main className="flex flex-1 items-center justify-center">
      <StatusScreen
        code="404"
        title="Página não encontrada"
        description="O endereço pode ter mudado ou o item foi excluído."
      >
        <Link href="/painel" className={buttonVariants()}>
          Ir para o painel
        </Link>
      </StatusScreen>
    </main>
  );
}
