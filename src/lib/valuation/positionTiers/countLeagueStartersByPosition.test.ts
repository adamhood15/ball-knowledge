import { describe, expect, it } from "vitest";
import { countLeagueStartersByPosition } from "@/lib/valuation/positionTiers/countLeagueStartersByPosition";

// Descending points per week per position, long enough that every flex slot has candidates.
function descendingPointsPerWeek(highestPointsPerWeek: number, playerCount: number, stepDown: number): number[] {
  return Array.from({ length: playerCount }, (_, rankIndex) => highestPointsPerWeek - rankIndex * stepDown);
}

describe("countLeagueStartersByPosition", () => {
  it("counts dedicated starting slots across every team in a standard 1-QB league", () => {
    const starterCountByPosition = countLeagueStartersByPosition({
      rosterConstruction: { QB: 1, RB: 2, WR: 2, TE: 1, K: 1, DEF: 1, BENCH: 6 },
      teamCount: 12,
      sortedPointsPerWeekByPosition: {},
    });

    expect(starterCountByPosition).toEqual({ QB: 12, RB: 24, WR: 24, TE: 12, K: 12, DEF: 12 });
  });

  it("gives each FLEX spot to whichever eligible RB/WR/TE projects best after dedicated starters", () => {
    const starterCountByPosition = countLeagueStartersByPosition({
      rosterConstruction: { QB: 1, RB: 1, WR: 1, TE: 1, FLEX: 1 },
      teamCount: 2,
      sortedPointsPerWeekByPosition: {
        QB: [30, 29, 28],
        // After each position's 2 dedicated starters, the next-best are RB 14, WR 12, TE 6:
        // the league's 2 FLEX spots go to RB 14 and RB 13.
        RB: [20, 18, 14, 13, 5],
        WR: [19, 17, 12, 4],
        TE: [10, 9, 6],
      },
    });

    expect(starterCountByPosition).toEqual({ QB: 2, RB: 4, WR: 2, TE: 2 });
  });

  it("lets a superflex slot go to a QB, so a superflex league starts far more QBs than a 1-QB league", () => {
    const sortedPointsPerWeekByPosition = {
      QB: descendingPointsPerWeek(25, 40, 0.3),
      RB: descendingPointsPerWeek(18, 60, 0.25),
      WR: descendingPointsPerWeek(17, 80, 0.2),
      TE: descendingPointsPerWeek(12, 40, 0.25),
    };
    const oneQuarterbackLeague = countLeagueStartersByPosition({
      rosterConstruction: { QB: 1, RB: 2, WR: 2, TE: 1, FLEX: 1 },
      teamCount: 12,
      sortedPointsPerWeekByPosition,
    });
    const superflexLeague = countLeagueStartersByPosition({
      rosterConstruction: { QB: 1, RB: 2, WR: 2, TE: 1, FLEX: 1, SUPER_FLEX: 1 },
      teamCount: 12,
      sortedPointsPerWeekByPosition,
    });

    expect(oneQuarterbackLeague.QB).toBe(12);
    // Every superflex spot goes to a QB here: QBs 13-24 still out-project any remaining RB/WR/TE.
    expect(superflexLeague.QB).toBe(24);
  });

  it("treats the app's own SUPERFLEX slot name the same as Sleeper's SUPER_FLEX", () => {
    const starterCountByPosition = countLeagueStartersByPosition({
      rosterConstruction: { QB: 1, SUPERFLEX: 1 },
      teamCount: 2,
      sortedPointsPerWeekByPosition: { QB: [30, 28, 26, 24], RB: [10, 9] },
    });

    expect(starterCountByPosition.QB).toBe(4);
  });

  it("limits REC_FLEX to WR/TE and WRRB_FLEX to RB/WR", () => {
    const starterCountByPosition = countLeagueStartersByPosition({
      rosterConstruction: { REC_FLEX: 1, WRRB_FLEX: 1 },
      teamCount: 1,
      sortedPointsPerWeekByPosition: { RB: [30], WR: [10], TE: [12] },
    });

    // REC_FLEX can't take the 30-point RB, so it takes the TE (12 > WR 10); WRRB_FLEX then takes the RB.
    expect(starterCountByPosition).toEqual({ RB: 1, TE: 1 });
  });

  it("ignores bench, IR and taxi slots", () => {
    const starterCountByPosition = countLeagueStartersByPosition({
      rosterConstruction: { QB: 1, BENCH: 10, IR: 2, TAXI: 3 },
      teamCount: 10,
      sortedPointsPerWeekByPosition: {},
    });

    expect(starterCountByPosition).toEqual({ QB: 10 });
  });

  it("counts dedicated DL, LB and DB slots in an IDP league", () => {
    const starterCountByPosition = countLeagueStartersByPosition({
      rosterConstruction: { QB: 1, DL: 2, LB: 3, DB: 2, BENCH: 6 },
      teamCount: 10,
      sortedPointsPerWeekByPosition: {},
    });

    expect(starterCountByPosition).toEqual({ QB: 10, DL: 20, LB: 30, DB: 20 });
  });

  it("gives each IDP_FLEX spot to whichever DL/LB/DB projects best, never an offensive player", () => {
    // Football Degenerates' layout: 8 teams, one IDP_FLEX and no dedicated IDP slots.
    const starterCountByPosition = countLeagueStartersByPosition({
      rosterConstruction: { QB: 1, RB: 2, WR: 2, TE: 1, FLEX: 2, IDP_FLEX: 1, BENCH: 4 },
      teamCount: 8,
      sortedPointsPerWeekByPosition: {
        QB: descendingPointsPerWeek(25, 30, 0.3),
        RB: descendingPointsPerWeek(18, 60, 0.25),
        WR: descendingPointsPerWeek(19, 80, 0.2),
        TE: descendingPointsPerWeek(12, 30, 0.3),
        // The top 6 linebackers win the first 6 spots; the 7th goes to the top DB (12 beats LB 11),
        // the 8th to LB 11. No DL projects high enough.
        LB: [15, 14.8, 14.6, 14.4, 14.2, 14, 11, 10.5],
        DB: [12, 9],
        DL: [9, 8],
      },
    });

    expect(starterCountByPosition).toMatchObject({ LB: 7, DB: 1 });
    expect(starterCountByPosition).not.toHaveProperty("DL");
    expect(starterCountByPosition.QB).toBe(8);
  });

  it("stops filling flex spots at a position once it runs out of projected players", () => {
    const starterCountByPosition = countLeagueStartersByPosition({
      rosterConstruction: { RB: 1, FLEX: 3 },
      teamCount: 1,
      sortedPointsPerWeekByPosition: { RB: [20, 15] },
    });

    // 1 dedicated RB + 1 more RB for FLEX; the other 2 FLEX spots have no one left to fill them.
    expect(starterCountByPosition).toEqual({ RB: 2 });
  });
});
