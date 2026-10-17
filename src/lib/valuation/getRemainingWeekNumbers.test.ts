import { describe, expect, it } from "vitest";
import { getRemainingWeekNumbers } from "@/lib/valuation/getRemainingWeekNumbers";

describe("getRemainingWeekNumbers", () => {
  it("lists every remaining week when the bye week hasn't happened yet", () => {
    const weeks = getRemainingWeekNumbers({ currentWeek: 1, byeWeek: 9 });

    expect(weeks).toHaveLength(17);
    expect(weeks).not.toContain(9);
    expect(weeks[0]).toBe(1);
    expect(weeks[weeks.length - 1]).toBe(18);
  });

  it("does not exclude anything once the bye week has already passed", () => {
    const weeks = getRemainingWeekNumbers({ currentWeek: 10, byeWeek: 9 });

    expect(weeks).toEqual([10, 11, 12, 13, 14, 15, 16, 17, 18]);
  });

  it("treats the current week itself as the bye if they match, excluding it", () => {
    const weeks = getRemainingWeekNumbers({ currentWeek: 9, byeWeek: 9 });

    expect(weeks).toEqual([10, 11, 12, 13, 14, 15, 16, 17, 18]);
  });

  it("returns an empty list once the season is fully over", () => {
    const weeks = getRemainingWeekNumbers({ currentWeek: 25, byeWeek: 9 });

    expect(weeks).toEqual([]);
  });

  it("handles a null bye week (unknown) as never excluding a week", () => {
    const weeks = getRemainingWeekNumbers({ currentWeek: 10, byeWeek: null });

    expect(weeks).toEqual([10, 11, 12, 13, 14, 15, 16, 17, 18]);
  });

  it("treats a reported week of 0 (Sleeper's off-season state) as the full season ahead", () => {
    const weeks = getRemainingWeekNumbers({ currentWeek: 0, byeWeek: 9 });

    expect(weeks[0]).toBe(1);
    expect(weeks).toHaveLength(17);
  });
});
