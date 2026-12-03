import { connection } from "next/server";
import { civilToday } from "@/domain/dates/dates";
import { requireUserId } from "@/server/auth";
import { listTransactionOptions } from "@/server/transaction-options";
import { NewTransaction } from "./new-transaction";

export async function NewTransactionPage({ modal = false }: { modal?: boolean }) {
  const userId = await requireUserId();
  await connection();
  const options = await listTransactionOptions(userId);
  return <NewTransaction {...options} modal={modal} today={civilToday(new Date())} />;
}
