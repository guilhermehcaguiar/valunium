import { Suspense } from "react";
import { connection } from "next/server";
import { z } from "zod";
import { PageHeader } from "@/components/app-shell/app-shell";
import { ImportScreen } from "@/features/import/import-screen";
import { requireUserId } from "@/server/auth";
import { getImport, importOptions } from "@/server/imports";
import Loading from "../loading";

export default function Page({ searchParams }: PageProps<"/importar">) {
  return (
    <Suspense fallback={<Loading />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
async function Content({ searchParams }: Pick<PageProps<"/importar">, "searchParams">) {
  await connection();
  const [userId, params] = await Promise.all([requireUserId(), searchParams]);
  const id = z.uuid().safeParse(params.lote);
  const [options, batch] = await Promise.all([
    importOptions(userId),
    id.success ? getImport(userId, id.data) : null,
  ]);
  return (
    <>
      <PageHeader title="Importar" description="Revise os lançamentos antes de importar." />
      <ImportScreen key={batch?.batch.id ?? "upload"} options={options} batch={batch} />
    </>
  );
}
