import { beforeEach, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/server/auth", () => ({ requireUserId: vi.fn(async () => "user") }));
vi.mock("@/server/transactions", () => ({
  deleteTransaction: vi.fn(async () => true),
  deleteTransfer: vi.fn(async () => true),
}));

import { deleteTransactionAction, deleteTransferAction } from "./actions";
import { deleteTransaction, deleteTransfer } from "@/server/transactions";

beforeEach(() => vi.clearAllMocks());
it("recusa confirmações não booleanas nas duas actions de exclusão", async () => {
  const id = "123e4567-e89b-42d3-a456-426614174000";
  for (const action of [deleteTransactionAction, deleteTransferAction]) {
    expect((await action(id, "false" as unknown as boolean)).ok).toBe(false);
    expect((await action(id, true)).ok).toBe(true);
  }
  expect(deleteTransaction).toHaveBeenCalledTimes(1);
  expect(deleteTransfer).toHaveBeenCalledTimes(1);
});
