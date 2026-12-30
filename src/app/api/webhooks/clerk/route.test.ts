import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@clerk/nextjs/webhooks", () => ({ verifyWebhook: vi.fn() }));
vi.mock("@/server/account-deletion", () => ({ deleteAllUserData: vi.fn() }));
import { verifyWebhook } from "@clerk/nextjs/webhooks";
import { deleteAllUserData } from "@/server/account-deletion";
import { POST } from "./route";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});
describe("webhook Clerk", () => {
  it("rejeita assinatura inválida sem apagar dados", async () => {
    vi.stubEnv("CLERK_WEBHOOK_SIGNING_SECRET", "test-secret");
    vi.mocked(verifyWebhook).mockRejectedValue(new Error("invalid"));
    expect(
      (await POST(new NextRequest("http://localhost/api/webhooks/clerk", { method: "POST" })))
        .status,
    ).toBe(400);
    expect(deleteAllUserData).not.toHaveBeenCalled();
  });
  it("recusa configuração sem segredo", async () => {
    vi.stubEnv("CLERK_WEBHOOK_SIGNING_SECRET", "");
    expect(
      (await POST(new NextRequest("http://localhost/api/webhooks/clerk", { method: "POST" })))
        .status,
    ).toBe(500);
    expect(verifyWebhook).not.toHaveBeenCalled();
  });
  it("apaga dados só em user.deleted verificado", async () => {
    vi.stubEnv("CLERK_WEBHOOK_SIGNING_SECRET", "test-secret");
    vi.mocked(verifyWebhook).mockResolvedValue({
      type: "user.deleted",
      data: { id: "user-test", deleted: true, object: "user" },
    } as Awaited<ReturnType<typeof verifyWebhook>>);
    expect(
      (await POST(new NextRequest("http://localhost/api/webhooks/clerk", { method: "POST" })))
        .status,
    ).toBe(200);
    expect(deleteAllUserData).toHaveBeenCalledWith("user-test");
  });
});
