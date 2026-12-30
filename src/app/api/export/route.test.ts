import { afterEach, expect, it, vi } from "vitest";

vi.mock("@clerk/nextjs/server", () => ({ auth: vi.fn() }));
vi.mock("next/server", () => ({ connection: vi.fn() }));
vi.mock("@/server/export", () => ({ exportAll: vi.fn(), exportTable: vi.fn() }));
import { auth } from "@clerk/nextjs/server";
import { exportAll, exportTable } from "@/server/export";
import { GET } from "./route";

afterEach(() => vi.clearAllMocks());
it("nega exportação sem sessão e não consulta dados", async () => {
  vi.mocked(auth).mockResolvedValue({ userId: null } as Awaited<ReturnType<typeof auth>>);
  const response = await GET(new Request("http://localhost/api/export?formato=json"));
  expect(response.status).toBe(401);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(exportAll).not.toHaveBeenCalled();
});
it("usa somente o usuário da sessão e protege o CSV", async () => {
  vi.mocked(auth).mockResolvedValue({ userId: "session-user" } as Awaited<ReturnType<typeof auth>>);
  vi.mocked(exportTable).mockResolvedValue({
    columns: ["name"],
    rows: [{ name: "=formula" }],
  } as Awaited<ReturnType<typeof exportTable>>);
  const response = await GET(
    new Request("http://localhost/api/export?formato=csv&tabela=contas&userId=outro"),
  );
  expect(exportTable).toHaveBeenCalledWith("session-user", "contas");
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(await response.text()).toContain('"\'=formula"');
});
it("rejeita tabelas fora da lista", async () => {
  vi.mocked(auth).mockResolvedValue({ userId: "session-user" } as Awaited<ReturnType<typeof auth>>);
  expect(
    (await GET(new Request("http://localhost/api/export?formato=csv&tabela=outra"))).status,
  ).toBe(400);
  expect(exportTable).not.toHaveBeenCalled();
});
