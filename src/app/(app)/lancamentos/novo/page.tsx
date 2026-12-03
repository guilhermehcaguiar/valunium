import { Suspense } from "react";
import { NewTransactionPage } from "@/features/transactions/new-transaction-page";

import Loading from "../../loading";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <NewTransactionPage />
    </Suspense>
  );
}
