import { Suspense } from "react";
import { NewTransactionPage } from "@/features/transactions/new-transaction-page";

export default function Page() {
  return (
    <Suspense>
      <NewTransactionPage modal />
    </Suspense>
  );
}
