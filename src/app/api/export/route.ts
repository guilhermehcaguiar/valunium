import { auth } from "@clerk/nextjs/server";
import { connection } from "next/server";
import { civilToday } from "@/domain/dates/dates";
import { serializeCsv, serializeJson } from "@/domain/export/csv";
import { exportEntities, isExportEntity } from "@/domain/export/entities";
import { exportAll, exportTable } from "@/server/export";

export async function GET(request: Request) {
  const { userId } = await auth();
  if (!userId)
    return new Response("Não autenticado", {
      status: 401,
      headers: { "Cache-Control": "no-store" },
    });
  const params = new URL(request.url).searchParams;
  const format = params.get("formato");
  const entity = params.get("tabela");
  if (format !== "json" && (format !== "csv" || !isExportEntity(entity)))
    return new Response("Formato ou tabela inválidos", {
      status: 400,
      headers: { "Cache-Control": "no-store" },
    });
  await connection();
  const date = civilToday(new Date());
  let body: string;
  let name: string;
  if (format === "json") {
    body = serializeJson(await exportAll(userId));
    name = "dados";
  } else if (isExportEntity(entity)) {
    const { columns, rows } = await exportTable(userId, entity);
    body = serializeCsv(columns, rows, [...exportEntities[entity].money]);
    name = entity;
  } else return new Response(null, { status: 400 });
  return new Response(body, {
    headers: {
      "Content-Type": `${format === "json" ? "application/json" : "text/csv"}; charset=utf-8`,
      "Content-Disposition": `attachment; filename="valunium-${name}-${date}.${format}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
