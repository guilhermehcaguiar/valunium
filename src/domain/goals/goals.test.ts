import { describe, expect, it } from "vitest";
import { monthlySavings } from "./goals";

describe("monthly savings", () => {
  it("rounds up to whole cents and includes the current month", () => {
    expect(monthlySavings(1000, 0, "2044-01", "2044-03")).toBe(334);
  });
  it("requires the remainder now when the deadline has passed", () => {
    expect(monthlySavings(1000, 200, "2044-03", "2044-02")).toBe(800);
    expect(monthlySavings(1000, 1200, "2044-03", "2044-03")).toBe(0);
  });
});
