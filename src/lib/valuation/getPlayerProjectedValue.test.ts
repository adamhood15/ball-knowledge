import { describe, expect, it } from "vitest";
import { getPlayerProjectedValue, summarizePlayerProjectedWeeks } from "@/lib/valuation/getPlayerProjectedValue";
import type { ProjectedStatLine } from "@/lib/projections/ProjectionsProvider";

const BASE_SCORING_SETTINGS: Record<string, number> = {
  pass_yd: 0.04,
  pass_td: 4,
  pass_int: -2,
  rush_yd: 0.1,
  rush_td: 6,
  fum_lost: -2,
  rec_yd: 0.1,
  rec_td: 6,
};

function wrWeekStatLine(): ProjectedStatLine {
  return {
    pass_yd: 0,
    pass_td: 0,
    pass_int: 0,
    rush_yd: 0,
    rush_td: 0,
    fum_lost: 0,
    rec: 5,
    rec_yd: 50,
    rec_td: 0,
  };
}

describe("getPlayerProjectedValue", () => {
  it("sums league-adjusted points across every given week", () => {
    const value = getPlayerProjectedValue({
      weeklyStatLines: [wrWeekStatLine(), wrWeekStatLine(), wrWeekStatLine()],
      scoringSettings: { ...BASE_SCORING_SETTINGS, rec: 1 },
      position: "WR",
    });

    // Each week: 50*0.1 (yards) + 5*1 (PPR) = 10. Three weeks = 30.
    expect(value).toBeCloseTo(30, 5);
  });

  it("scores PPR, Half-PPR, and Standard leagues explicitly differently for the same stat lines", () => {
    const weeklyStatLines = [wrWeekStatLine(), wrWeekStatLine()];
    const standard = getPlayerProjectedValue({
      weeklyStatLines,
      scoringSettings: { ...BASE_SCORING_SETTINGS, rec: 0 },
      position: "WR",
    });
    const halfPpr = getPlayerProjectedValue({
      weeklyStatLines,
      scoringSettings: { ...BASE_SCORING_SETTINGS, rec: 0.5 },
      position: "WR",
    });
    const fullPpr = getPlayerProjectedValue({
      weeklyStatLines,
      scoringSettings: { ...BASE_SCORING_SETTINGS, rec: 1 },
      position: "WR",
    });

    expect(standard).toBeLessThan(halfPpr);
    expect(halfPpr).toBeLessThan(fullPpr);
  });

  it("gives a TE more value than a WR with identical stat lines when TE premium is on", () => {
    const weeklyStatLines = [wrWeekStatLine()];
    const scoringSettings = { ...BASE_SCORING_SETTINGS, rec: 1, te_bonus_rec: 0.5 };

    const teValue = getPlayerProjectedValue({
      weeklyStatLines,
      scoringSettings,
      position: "TE",
    });
    const wrValue = getPlayerProjectedValue({
      weeklyStatLines,
      scoringSettings,
      position: "WR",
    });

    expect(teValue).toBeGreaterThan(wrValue);
  });

  it("returns zero when there are no remaining weeks to sum", () => {
    const value = getPlayerProjectedValue({
      weeklyStatLines: [],
      scoringSettings: { ...BASE_SCORING_SETTINGS, rec: 1 },
      position: "WR",
    });

    expect(value).toBe(0);
  });
});

describe("summarizePlayerProjectedWeeks", () => {
  it("returns the rest-of-season total and its average per projected week", () => {
    const summary = summarizePlayerProjectedWeeks({
      weeklyStatLines: [wrWeekStatLine(), wrWeekStatLine(), wrWeekStatLine()],
      scoringSettings: { ...BASE_SCORING_SETTINGS, rec: 1 },
      position: "WR",
    });

    // 10 points per week (see the first test above) x 3 weeks.
    expect(summary?.projectedValue).toBeCloseTo(30, 5);
    expect(summary?.projectedPointsPerWeek).toBeCloseTo(10, 5);
  });

  it("returns null when the player has no projected weeks at all, rather than dividing by zero", () => {
    expect(
      summarizePlayerProjectedWeeks({ weeklyStatLines: [], scoringSettings: BASE_SCORING_SETTINGS, position: "WR" }),
    ).toBeNull();
  });
});
