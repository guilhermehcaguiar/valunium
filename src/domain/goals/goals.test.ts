import { describe, expect, it } from "vitest";
import { goalDeadlineError, goalMovementError, monthlySavings } from "./goals";

describe("monthly savings", () => {
  it("rounds up to whole cents and includes the current month", () => {
    expect(monthlySavings(1000, 0, "2044-01", "2044-03")).toBe(334);
  });
  it("requires the remainder now when the deadline has passed", () => {
    expect(monthlySavings(1000, 200, "2044-03", "2044-02")).toBe(800);
    expect(monthlySavings(1000, 1200, "2044-03", "2044-03")).toBe(0);
  });
});

describe("goalMovementError", () => {
  it("permite aporte e retirada até o valor guardado", () => {
    expect(goalMovementError(0, 10_000)).toBeNull();
    expect(goalMovementError(10_000, -10_000)).toBeNull();
  });
  it("recusa retirada maior que o guardado", () => {
    expect(goalMovementError(5_000, -5_001)).toBe("A retirada é maior que o valor guardado.");
  });
});

describe("goalDeadlineError", () => {
  it("exige prazo a partir de hoje", () => {
    expect(goalDeadlineError("2026-12-30", "2026-12-30")).toBeNull();
    expect(goalDeadlineError("2026-12-29", "2026-12-30")).toBe("O prazo precisa ser hoje ou depois.");
  });
});
