import { describe, expect, it } from "vitest";
import type { WeeklyPlayerProjection } from "@/lib/projections/ProjectionsProvider";
import {
  buildLeaguePositionRankings,
  placePlayerInPositionRankings,
  type LeaguePositionRankings,
} from "@/lib/valuation/positionTiers/leaguePositionRankings";

const RECEPTION_SCORING_SETTINGS = { rec: 1 };

// One week's projection worth exactly `projectedPoints` under RECEPTION_SCORING_SETTINGS.
function projectionWorth(
  externalPlayerId: string,
  position: string,
  week: number,
  projectedPoints: number,
  nflTeam: string | null = "KC",
): WeeklyPlayerProjection {
  return {
    externalPlayerId,
    name: `Player ${externalPlayerId}`,
    position,
    nflTeam,
    season: "2026",
    week,
    statLine: { rec: projectedPoints },
    injuryRisk: "HEALTHY",
    variance: 0.25,
  };
}

describe("buildLeaguePositionRankings", () => {
  it("ranks every projected player at each position by points per week, highest first", () => {
    const rankings = buildLeaguePositionRankings({
      weeklyProjections: [
        [projectionWorth("qb-a", "QB", 16, 20), projectionWorth("qb-b", "QB", 16, 25), projectionWorth("qb-c", "QB", 16, 15)],
        [projectionWorth("qb-a", "QB", 17, 20), projectionWorth("qb-b", "QB", 17, 25), projectionWorth("qb-c", "QB", 17, 15)],
      ],
      currentWeek: 16,
      scoringSettings: RECEPTION_SCORING_SETTINGS,
      rosterConstruction: { QB: 1 },
      teamCount: 2,
      byeWeekForNflTeam: () => null,
    });

    expect(rankings.starterCountByPosition).toEqual({ QB: 2 });
    expect(rankings.rankedPlayersByPosition.QB).toEqual([
      { playerId: "qb-b", projectedPointsPerWeek: 25 },
      { playerId: "qb-a", projectedPointsPerWeek: 20 },
      { playerId: "qb-c", projectedPointsPerWeek: 15 },
    ]);
  });

  it("averages only the weeks a player is available, excluding their team's bye week", () => {
    const rankings = buildLeaguePositionRankings({
      weeklyProjections: [
        // Week 16 is this player's team's bye: Sleeper's 0-point row for it must not drag the average down.
        [projectionWorth("wr-bye", "WR", 16, 0, "BUF")],
        [projectionWorth("wr-bye", "WR", 17, 12, "BUF")],
      ],
      currentWeek: 16,
      scoringSettings: RECEPTION_SCORING_SETTINGS,
      rosterConstruction: { WR: 1 },
      teamCount: 1,
      byeWeekForNflTeam: (nflTeam) => (nflTeam === "BUF" ? 16 : null),
    });

    expect(rankings.rankedPlayersByPosition.WR).toEqual([{ playerId: "wr-bye", projectedPointsPerWeek: 12 }]);
  });

  it("keeps only as many players per position as can land outside the red tier (2x starters, min 5)", () => {
    const thirtyRunningBacks = Array.from({ length: 30 }, (_, rankIndex) =>
      projectionWorth(`rb-${rankIndex}`, "RB", 16, 30 - rankIndex),
    );

    const rankings = buildLeaguePositionRankings({
      weeklyProjections: [thirtyRunningBacks],
      currentWeek: 16,
      scoringSettings: RECEPTION_SCORING_SETTINGS,
      rosterConstruction: { RB: 1 },
      teamCount: 4,
      byeWeekForNflTeam: () => null,
    });

    // 4 starters -> keep 2x4 = 8, but never fewer than the 5 needed to place the elite tier exactly.
    expect(rankings.rankedPlayersByPosition.RB).toHaveLength(8);
    expect(rankings.rankedPlayersByPosition.RB[0]).toEqual({ playerId: "rb-0", projectedPointsPerWeek: 30 });
  });

  it("ranks individual defensive players in a league that starts them through IDP_FLEX", () => {
    const rankings = buildLeaguePositionRankings({
      weeklyProjections: [
        [
          projectionWorth("lb-1", "LB", 16, 14),
          projectionWorth("lb-2", "LB", 16, 11),
          projectionWorth("db-1", "DB", 16, 12),
          projectionWorth("qb-1", "QB", 16, 20),
        ],
      ],
      currentWeek: 16,
      scoringSettings: RECEPTION_SCORING_SETTINGS,
      rosterConstruction: { QB: 1, IDP_FLEX: 1 },
      teamCount: 1,
      byeWeekForNflTeam: () => null,
    });

    expect(rankings.starterCountByPosition).toEqual({ QB: 1, LB: 1 });
    expect(rankings.rankedPlayersByPosition.LB!.map((rankedPlayer) => rankedPlayer.playerId)).toEqual(["lb-1", "lb-2"]);
    expect(placePlayerInPositionRankings({ playerId: "lb-1", projectedPointsPerWeek: 14, position: "LB" }, rankings)).toEqual({
      positionRank: 1,
      positionTier: "elite",
    });
  });

  it("leaves out positions the league doesn't start, including IDP in a league with no IDP slots", () => {
    const rankings = buildLeaguePositionRankings({
      weeklyProjections: [[projectionWorth("k-1", "K", 16, 9), projectionWorth("lb-1", "LB", 16, 7), projectionWorth("qb-1", "QB", 16, 20)]],
      currentWeek: 16,
      scoringSettings: RECEPTION_SCORING_SETTINGS,
      rosterConstruction: { QB: 1 },
      teamCount: 1,
      byeWeekForNflTeam: () => null,
    });

    expect(Object.keys(rankings.rankedPlayersByPosition)).toEqual(["QB"]);
  });
});

describe("placePlayerInPositionRankings", () => {
  // 12 QBs start league-wide; the top 24 are kept (qb-1 at 25.0 down to qb-24 at 13.5, half a point apart).
  const rankings: LeaguePositionRankings = {
    starterCountByPosition: { QB: 12 },
    rankedPlayersByPosition: {
      QB: Array.from({ length: 24 }, (_, rankIndex) => ({
        playerId: `qb-${rankIndex + 1}`,
        projectedPointsPerWeek: 25 - rankIndex * 0.5,
      })),
    },
  };

  it("gives a ranked player their exact rank and tier from their own entry in the ranking", () => {
    expect(placePlayerInPositionRankings({ playerId: "qb-1", projectedPointsPerWeek: 25, position: "QB" }, rankings)).toEqual({
      positionRank: 1,
      positionTier: "elite",
    });
    expect(placePlayerInPositionRankings({ playerId: "qb-8", projectedPointsPerWeek: 21.5, position: "QB" }, rankings)).toEqual({
      positionRank: 8,
      positionTier: "high",
    });
    expect(placePlayerInPositionRankings({ playerId: "qb-12", projectedPointsPerWeek: 19.5, position: "QB" }, rankings)).toEqual({
      positionRank: 12,
      positionTier: "starter",
    });
  });

  it("uses a ranked player's own entry even when their roster value came from slightly older projections", () => {
    // Regression: the roster's values and the ranking are cached separately and can be refreshed
    // hours apart. Garrett Wilson's roster value (11.02) came from a cache a few hours older than
    // the ranking's 11.03 for him, so comparing by value put him one spot below himself (#28, tied
    // with the next player) instead of his actual #27.
    expect(
      placePlayerInPositionRankings({ playerId: "qb-7", projectedPointsPerWeek: 21.9, position: "QB" }, rankings).positionRank,
    ).toBe(7);
  });

  it("falls back to comparing points per week for a player who isn't in the ranking", () => {
    // 21.75 sits between qb-7 (22.0) and qb-8 (21.5): rank 8.
    expect(
      placePlayerInPositionRankings({ playerId: "not-ranked", projectedPointsPerWeek: 21.75, position: "QB" }, rankings),
    ).toEqual({ positionRank: 8, positionTier: "high" });
  });

  it("puts an unranked player below everyone kept in the low tier with no exact rank", () => {
    expect(
      placePlayerInPositionRankings({ playerId: "not-ranked", projectedPointsPerWeek: 3, position: "QB" }, rankings),
    ).toEqual({ positionRank: null, positionTier: "low" });
  });

  it("returns no rank or tier for a position the league doesn't rank", () => {
    expect(
      placePlayerInPositionRankings({ playerId: "k-1", projectedPointsPerWeek: 9, position: "K" }, rankings),
    ).toEqual({ positionRank: null, positionTier: null });
  });
});
