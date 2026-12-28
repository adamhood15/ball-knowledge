import { describe, expect, it, vi } from "vitest";
import { getRosterProjectedValues } from "@/lib/valuation/getRosterProjectedValues";
import type { PlayerProjectionsLookup } from "@/lib/projections/PlayerProjectionsLookup";
import type { WeeklyPlayerProjection } from "@/lib/projections/ProjectionsProvider";

function projectionFor(externalPlayerId: string, week: number): WeeklyPlayerProjection {
  return {
    externalPlayerId,
    name: "Test Player",
    position: "WR",
    eligiblePositions: ["WR"],
    nflTeam: "LAR",
    season: "2026",
    week,
    statLine: {
      pass_yd: 0,
      pass_td: 0,
      pass_int: 0,
      rush_yd: 0,
      rush_td: 0,
      fum_lost: 0,
      rec: 5,
      rec_yd: 60,
      rec_td: 0.5,
    },
    injuryRisk: "HEALTHY",
    variance: 0.25,
  };
}

function fakeLookup(
  projectionsByIdAndWeek: Record<string, Record<number, WeeklyPlayerProjection>>,
): PlayerProjectionsLookup & { getProjectionsForPlayers: ReturnType<typeof vi.fn> } {
  const getProjectionsForPlayers = vi.fn(async (_season: string, week: number, externalPlayerIds: string[]) =>
    externalPlayerIds
      .map((id) => projectionsByIdAndWeek[id]?.[week])
      .filter((projection): projection is WeeklyPlayerProjection => Boolean(projection)),
  );
  return { getProjectionsForPlayers };
}

const SCORING_SETTINGS: Record<string, number> = { rec: 1, rec_yd: 0.1, rec_td: 6 };

describe("getRosterProjectedValues", () => {
  it("returns a projected value for a roster player matched by canonicalPlayerId", async () => {
    const lookup = fakeLookup({ "90201": { 5: projectionFor("90201", 5), 6: projectionFor("90201", 6) } });

    const values = await getRosterProjectedValues({
      players: [{ canonicalPlayerId: "90201", position: "WR", byeWeek: null }],
      scoringSettings: SCORING_SETTINGS,
      currentWeek: 5,
      season: "2026",
      projectionsLookup: lookup,
    });

    expect(values.has("90201")).toBe(true);
    expect(values.get("90201")?.projectedValue).toBeGreaterThan(0);
  });

  it("sums real per-week stat lines rather than approximating from a single total", async () => {
    const lookup = fakeLookup({ "1": { 17: projectionFor("1", 17), 18: projectionFor("1", 18) } });

    const values = await getRosterProjectedValues({
      players: [{ canonicalPlayerId: "1", position: "WR", byeWeek: null }],
      scoringSettings: SCORING_SETTINGS,
      currentWeek: 17,
      season: "2026",
      projectionsLookup: lookup,
    });

    // Each week: 60*0.1 + 5*1 + 0.5*6 = 6 + 5 + 3 = 14. Two weeks = 28.
    expect(values.get("1")?.projectedValue).toBeCloseTo(28, 5);
  });

  it("omits a roster player with no matching projection in any remaining week, rather than erroring", async () => {
    const lookup = fakeLookup({ "90201": { 5: projectionFor("90201", 5) } });

    const values = await getRosterProjectedValues({
      players: [{ canonicalPlayerId: "not-in-any-fixture", position: "RB", byeWeek: null }],
      scoringSettings: SCORING_SETTINGS,
      currentWeek: 5,
      season: "2026",
      projectionsLookup: lookup,
    });

    expect(values.has("not-in-any-fixture")).toBe(false);
  });

  it("values injured players by Sleeper's own injury-adjusted projections, with no extra discount on top", async () => {
    // Mirrors what Sleeper actually sends (verified against live week 16/17 data): a Questionable
    // player's projection is trimmed for this week's game only, and an Out player projects 0 for
    // the week they'll miss, then normal points once they're expected back. The engine must use
    // exactly those numbers — discounting again would double-count the injury.
    const projectionWithStatLine = (
      externalPlayerId: string,
      week: number,
      injuryRisk: WeeklyPlayerProjection["injuryRisk"],
      statLine: WeeklyPlayerProjection["statLine"],
    ): WeeklyPlayerProjection => ({ ...projectionFor(externalPlayerId, week), injuryRisk, statLine });
    const trimmedForQuestionableStatLine = { ...projectionFor("questionable", 17).statLine, rec: 4, rec_yd: 50 }; // 12 pts
    const missedGameStatLine = { ...projectionFor("out", 17).statLine, rec: 0, rec_yd: 0, rec_td: 0 }; // 0 pts
    const lookup = fakeLookup({
      healthy: { 17: projectionFor("healthy", 17), 18: projectionFor("healthy", 18) },
      questionable: {
        17: projectionWithStatLine("questionable", 17, "QUESTIONABLE", trimmedForQuestionableStatLine),
        18: projectionWithStatLine("questionable", 18, "QUESTIONABLE", projectionFor("questionable", 18).statLine),
      },
      out: {
        17: projectionWithStatLine("out", 17, "OUT", missedGameStatLine),
        18: projectionWithStatLine("out", 18, "OUT", projectionFor("out", 18).statLine),
      },
    });

    const values = await getRosterProjectedValues({
      players: [
        { canonicalPlayerId: "healthy", position: "WR", byeWeek: null },
        { canonicalPlayerId: "questionable", position: "WR", byeWeek: null },
        { canonicalPlayerId: "out", position: "WR", byeWeek: null },
      ],
      scoringSettings: SCORING_SETTINGS,
      currentWeek: 17,
      season: "2026",
      projectionsLookup: lookup,
    });

    // Healthy: 14 + 14. Questionable: 12 (Sleeper's trimmed week) + 14 — slightly less, and not
    // 26 x 0.9. Out: 0 (missed week) + 14 (back next week) — not 14 x 0.65.
    expect(values.get("healthy")?.projectedValue).toBeCloseTo(28, 5);
    expect(values.get("questionable")?.projectedValue).toBeCloseTo(26, 5);
    expect(values.get("out")?.projectedValue).toBeCloseTo(14, 5);
  });

  it("excludes the player's own bye week from the sum", async () => {
    const lookup = fakeLookup({ "1": { 9: projectionFor("1", 9), 10: projectionFor("1", 10) } });

    const values = await getRosterProjectedValues({
      players: [{ canonicalPlayerId: "1", position: "WR", byeWeek: 9 }],
      scoringSettings: SCORING_SETTINGS,
      currentWeek: 9,
      season: "2026",
      projectionsLookup: lookup,
    });

    // Week 9 is the bye — only week 10's points should count (14, per the per-week math above).
    expect(values.get("1")?.projectedValue).toBeCloseTo(14, 5);
  });

  it("reports points per week averaged over the weeks the player is actually projected for", async () => {
    const lookup = fakeLookup({
      "1": { 9: projectionFor("1", 9), 10: projectionFor("1", 10), 11: projectionFor("1", 11) },
    });

    const values = await getRosterProjectedValues({
      players: [{ canonicalPlayerId: "1", position: "WR", byeWeek: 10 }],
      scoringSettings: SCORING_SETTINGS,
      currentWeek: 9,
      season: "2026",
      projectionsLookup: lookup,
    });

    // Weeks 9 and 11 count (10 is the bye): 28 points over 2 weeks = 14 per week. A bye week
    // isn't averaged in as a zero, so a player's weekly rate doesn't dip just for having a bye.
    expect(values.get("1")?.projectedValue).toBeCloseTo(28, 5);
    expect(values.get("1")?.projectedPointsPerWeek).toBeCloseTo(14, 5);
  });

  it("calls the lookup once per distinct needed week, requesting only the players who need that week", async () => {
    const lookup = fakeLookup({
      "1": { 17: projectionFor("1", 17), 18: projectionFor("1", 18) },
      "2": { 17: projectionFor("2", 17), 18: projectionFor("2", 18) },
    });

    await getRosterProjectedValues({
      players: [
        { canonicalPlayerId: "1", position: "WR", byeWeek: null },
        { canonicalPlayerId: "2", position: "RB", byeWeek: 17 },
      ],
      scoringSettings: SCORING_SETTINGS,
      currentWeek: 17,
      season: "2026",
      projectionsLookup: lookup,
    });

    expect(lookup.getProjectionsForPlayers).toHaveBeenCalledTimes(2);
    const [week17Call] = lookup.getProjectionsForPlayers.mock.calls.filter((call) => call[1] === 17);
    // Player "2" is on bye week 17, so only player "1" should be requested for that week.
    expect(week17Call[2].sort()).toEqual(["1"]);
  });
});
