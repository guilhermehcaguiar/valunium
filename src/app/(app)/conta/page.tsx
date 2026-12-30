import { Suspense } from "react";
import Link from "next/link";
import { currentUser } from "@clerk/nextjs/server";
import { UserButton } from "@clerk/nextjs";
import { PageHeader } from "@/components/app-shell/app-shell";
import { buttonVariants } from "@/components/ui/button";
import { exportEntities } from "@/domain/export/entities";
import { DeleteAccountDialog } from "@/features/account/delete-account-dialog";
import { requireUserId } from "@/server/auth";
import Loading from "../loading";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Content />
    </Suspense>
  );
}
async function Content() {
  await requireUserId();
  const user = await currentUser();
  return (
    <>
      <PageHeader title="Minha conta" description="Gerencie seu perfil e seus dados." />
      <div className="grid grid-cols-1 gap-4">
        <section className="bg-card shadow-card rounded-2xl border p-5 sm:p-6">
          <h2 className="font-medium">Perfil</h2>
          <p className="mt-3">{user?.fullName || "Nome não informado"}</p>
          <p className="text-muted-foreground text-sm">
            {user?.primaryEmailAddress?.emailAddress || "E-mail não informado"}
          </p>
          <div className="mt-4 flex items-center gap-3">
            <UserButton />
            <span className="text-sm">Gerenciar perfil no Clerk</span>
          </div>
        </section>
        <section className="bg-card shadow-card rounded-2xl border p-5 sm:p-6">
          <h2 className="font-medium">Exportar meus dados</h2>
          <p className="text-muted-foreground mt-2 text-sm">
            Baixe todos os seus dados em JSON ou escolha uma entidade em CSV.
          </p>
          <Link
            prefetch={false}
            href="/api/export?formato=json"
            className={`${buttonVariants({ variant: "outline" })} mt-4`}
          >
            Baixar JSON
          </Link>
          <ul className="mt-4 divide-y">
            {Object.entries(exportEntities).map(([key, { label }]) => (
              <li key={key} className="flex items-center justify-between gap-3 py-3">
                <span>{label}</span>
                <Link
                  prefetch={false}
                  href={`/api/export?formato=csv&tabela=${key}`}
                  className={buttonVariants({ variant: "ghost", size: "sm" })}
                >
                  Baixar CSV <span className="sr-only">de {label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <section className="bg-card shadow-card rounded-2xl border p-5 sm:p-6">
          <h2 className="font-medium">Zona de perigo: excluir conta</h2>
          <p className="text-muted-foreground mt-2 mb-4 text-sm">
            A exclusão da conta e dos dados é permanente.
          </p>
          <DeleteAccountDialog />
        </section>
      </div>
    </>
  );
}
