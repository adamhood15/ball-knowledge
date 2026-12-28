import { describe, expect, it } from "vitest";
import { formatTimeAgo } from "@/lib/time/formatTimeAgo";

describe("formatTimeAgo", () => {
  const now = new Date("2026-12-28T12:00:00Z");

  it.each([
    ["2026-12-28T11:59:40Z", "just now"],
    ["2026-12-28T11:55:00Z", "5 minutes ago"],
    ["2026-12-28T11:00:00Z", "1 hour ago"],
    ["2026-12-25T12:00:00Z", "3 days ago"],
    // A clock slightly ahead must not read as the future.
    ["2026-12-28T12:00:30Z", "just now"],
  ])("describes %s as %s", (earlierTime, expectedDescription) => {
    expect(formatTimeAgo(new Date(earlierTime), now)).toBe(expectedDescription);
  });
});
