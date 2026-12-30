import { describe, expect, it } from "vitest";
import { notificationKey, mostUrgent } from "./notifications";

describe("notifications", () => {
  it("creates stable distinct keys for each threshold and period", () => {
    expect(notificationKey("budget", "category", "2044-01", "80")).toBe(
      "budget:category:2044-01:80",
    );
    expect(notificationKey("budget", "category", "2044-01", "100")).not.toBe(
      notificationKey("budget", "category", "2044-01", "80"),
    );
  });
  it("selects the most urgent unread event", () => {
    expect(
      mostUrgent([
        { id: "a", priority: 1, read: false },
        { id: "b", priority: 3, read: true },
        { id: "c", priority: 2, read: false },
      ])?.id,
    ).toBe("c");
    expect(mostUrgent([{ id: "a", priority: 1, read: true }])).toBeUndefined();
  });
});
