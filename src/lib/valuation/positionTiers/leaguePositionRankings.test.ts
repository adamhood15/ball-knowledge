import { describe, expect, it } from "vitest";
import type { WeeklyPlayerProjection } from "@/lib/projections/ProjectionsProvider";
import {
  ALL_PLAYERS_LIST,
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
  { nflTeam = "KC", eligiblePositions = [position] }: { nflTeam?: string | null; eligiblePositions?: string[] } = {},
): WeeklyPlayerProjection {
  return {
    externalPlayerId,
    name: `Player ${externalPlayerId}`,
    position,
    eligiblePositions,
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

    expect(rankings.rankingListBySlot.QB!.leagueStarterCount).toBe(2);
    expect(rankings.rankingListBySlot.QB!.rankedPlayers).toEqual([
      { playerId: "qb-b", projectedPointsPerWeek: 25 },
      { playerId: "qb-a", projectedPointsPerWeek: 20 },
      { playerId: "qb-c", projectedPointsPerWeek: 15 },
    ]);
  });

  it("averages only the weeks a player is available, excluding their team's bye week", () => {
    const rankings = buildLeaguePositionRankings({
      weeklyProjections: [
        // Week 16 is this player's team's bye: Sleeper's 0-point row for it must not drag the average down.
        [projectionWorth("wr-bye", "WR", 16, 0, { nflTeam: "BUF" })],
        [projectionWorth("wr-bye", "WR", 17, 12, { nflTeam: "BUF" })],
      ],
      currentWeek: 16,
      scoringSettings: RECEPTION_SCORING_SETTINGS,
      rosterConstruction: { WR: 1 },
      teamCount: 1,
      byeWeekForNflTeam: (nflTeam) => (nflTeam === "BUF" ? 16 : null),
    });

    expect(rankings.rankingListBySlot.WR!.rankedPlayers).toEqual([{ playerId: "wr-bye", projectedPointsPerWeek: 12 }]);
  });

  it("keeps a numbered rank for the top 3x starters at each position (min 5)", () => {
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

    // 4 starters -> keep 3x4 = 12, but never fewer than the 5 needed to place the elite tier exactly.
    expect(rankings.rankingListBySlot.RB!.rankedPlayers).toHaveLength(12);
    expect(rankings.rankingListBySlot.RB!.rankedPlayers[0]).toEqual({ playerId: "rb-0", projectedPointsPerWeek: 30 });
  });

  describe("one list per lineup slot the league has", () => {
    function rankOneWeek(
      weekProjections: WeeklyPlayerProjection[],
      rosterConstruction: Record<string, number>,
      teamCount = 1,
    ) {
      return buildLeaguePositionRankings({
        weeklyProjections: [weekProjections],
        currentWeek: 16,
        scoringSettings: RECEPTION_SCORING_SETTINGS,
        rosterConstruction,
        teamCount,
        byeWeekForNflTeam: () => null,
      });
    }

    function rankedPlayerIds(rankings: LeaguePositionRankings, slotName: string) {
      return rankings.rankingListBySlot[slotName]!.rankedPlayers.map((rankedPlayer) => rankedPlayer.playerId);
    }

    const offensiveProjections = [
      projectionWorth("qb-1", "QB", 16, 25),
      projectionWorth("qb-2", "QB", 16, 19),
      projectionWorth("rb-1", "RB", 16, 18),
      projectionWorth("rb-2", "RB", 16, 10),
      projectionWorth("wr-1", "WR", 16, 16),
      projectionWorth("wr-2", "WR", 16, 12),
      projectionWorth("te-1", "TE", 16, 11),
    ];
    const defensiveProjections = [
      projectionWorth("lb-1", "LB", 16, 14),
      projectionWorth("db-1", "DB", 16, 12),
      projectionWorth("lb-2", "LB", 16, 11),
      projectionWorth("dl-1", "DL", 16, 9),
    ];

    it("gives a flex slot its own list of every eligible player, next to the position lists", () => {
      const rankings = rankOneWeek(offensiveProjections, { QB: 1, RB: 1, WR: 1, TE: 1, FLEX: 1, BENCH: 6 });

      expect(Object.keys(rankings.rankingListBySlot).sort()).toEqual(["FLEX", "QB", "RB", "TE", "WR"]);
      expect(rankedPlayerIds(rankings, "RB")).toEqual(["rb-1", "rb-2"]);
      expect(rankedPlayerIds(rankings, "FLEX")).toEqual(["rb-1", "wr-1", "wr-2", "te-1", "rb-2"]);
    });

    it("counts every starter a flex list's players fill, in their own slots and in the flex", () => {
      const rankings = rankOneWeek(offensiveProjections, { QB: 1, RB: 1, WR: 1, TE: 1, FLEX: 1 });

      // RB + WR + TE + FLEX, but not the QB, who isn't in this list.
      expect(rankings.rankingListBySlot.FLEX!.leagueStarterCount).toBe(4);
    });

    it("ranks quarterbacks alongside everyone else in a superflex list, but not in the regular flex list", () => {
      const rankings = rankOneWeek(offensiveProjections, { QB: 1, RB: 1, WR: 1, TE: 1, FLEX: 1, SUPER_FLEX: 1 });

      expect(rankedPlayerIds(rankings, "SUPER_FLEX").slice(0, 3)).toEqual(["qb-1", "qb-2", "rb-1"]);
      expect(rankedPlayerIds(rankings, "FLEX")).not.toContain("qb-1");
      expect(rankings.rankingListBySlot.SUPER_FLEX!.leagueStarterCount).toBe(6);
      // The superflex spot goes to qb-2, so it adds nothing to the regular flex list's starters.
      expect(rankings.rankingListBySlot.FLEX!.leagueStarterCount).toBe(4);
    });

    it("ranks defenders only in the IDP flex list when the league has no DL, LB or DB slot", () => {
      // Football Degenerates' layout.
      const rankings = rankOneWeek([...offensiveProjections, ...defensiveProjections], { QB: 1, IDP_FLEX: 2 });

      expect(Object.keys(rankings.rankingListBySlot).sort()).toEqual(["IDP_FLEX", "QB"]);
      expect(rankedPlayerIds(rankings, "IDP_FLEX")).toEqual(["lb-1", "db-1", "lb-2", "dl-1"]);
      expect(rankings.rankingListBySlot.IDP_FLEX!.leagueStarterCount).toBe(2);
    });

    it("has both an LB list and an IDP flex list in a league with both slots", () => {
      const rankings = rankOneWeek(defensiveProjections, { LB: 1, IDP_FLEX: 1 });

      expect(Object.keys(rankings.rankingListBySlot).sort()).toEqual(["IDP_FLEX", "LB"]);
      expect(rankedPlayerIds(rankings, "LB")).toEqual(["lb-1", "lb-2"]);
      expect(rankedPlayerIds(rankings, "IDP_FLEX")).toEqual(["lb-1", "db-1", "lb-2", "dl-1"]);
    });

    it("puts a player eligible at two positions in both lists, and in a flex list only once", () => {
      const dualEligibleDefender = projectionWorth("dl-lb", "DL", 16, 13, { eligiblePositions: ["DL", "LB"] });
      const rankings = rankOneWeek([...defensiveProjections, dualEligibleDefender], { DL: 1, LB: 1, IDP_FLEX: 1 });

      expect(rankedPlayerIds(rankings, "DL")).toEqual(["dl-lb", "dl-1"]);
      expect(rankedPlayerIds(rankings, "LB")).toEqual(["lb-1", "dl-lb", "lb-2"]);
      expect(rankedPlayerIds(rankings, "IDP_FLEX")).toEqual(["lb-1", "dl-lb", "db-1", "lb-2", "dl-1"]);
    });

    it("also orders every player for each list, past the ranked ones, and all lists combined", () => {
      const thirtyQuarterbacks = Array.from({ length: 30 }, (_, index) => projectionWorth(`qb-${index + 1}`, "QB", 16, 60 - index));
      const { rankingListBySlot, playerIdsByList } = rankOneWeek(
        [...thirtyQuarterbacks, projectionWorth("rb-1", "RB", 16, 45.5), projectionWorth("k-1", "K", 16, 9)],
        { QB: 1, RB: 1 },
      );

      expect(rankingListBySlot.QB!.rankedPlayers).toHaveLength(5);
      expect(playerIdsByList.QB).toHaveLength(30);
      expect(playerIdsByList.QB!.at(-1)).toBe("qb-30");
      // The league has no kicker slot, so k-1 is in no list.
      expect(playerIdsByList[ALL_PLAYERS_LIST]).toHaveLength(31);
      expect(playerIdsByList[ALL_PLAYERS_LIST]!.indexOf("rb-1")).toBe(15);
    });

    it("keeps an injured player on a team who projects 0, but leaves out a teamless player who does", () => {
      const { playerIdsByList } = rankOneWeek(
        [
          projectionWorth("starter", "QB", 16, 20),
          projectionWorth("injured", "QB", 16, 0),
          projectionWorth("retired", "QB", 16, 0, { nflTeam: null }),
        ],
        { QB: 1 },
      );

      expect(playerIdsByList.QB).toEqual(["starter", "injured"]);
    });

    it("makes no list for a slot it doesn't know, or for bench and reserve slots", () => {
      const rankings = rankOneWeek(offensiveProjections, { QB: 1, MYSTERY_FLEX: 1, BENCH: 5, IR: 1, TAXI: 2 });

      expect(Object.keys(rankings.rankingListBySlot)).toEqual(["QB"]);
    });
  });
});

describe("placePlayerInPositionRankings", () => {
  // 12 QBs start league-wide; the top 24 are kept (qb-1 at 25.0 down to qb-24 at 13.5, half a point apart).
  const rankings: LeaguePositionRankings = {
    rankingListBySlot: {
      QB: {
        leagueStarterCount: 12,
        rankedPlayers: Array.from({ length: 24 }, (_, rankIndex) => ({
          playerId: `qb-${rankIndex + 1}`,
          projectedPointsPerWeek: 25 - rankIndex * 0.5,
        })),
      },
    },
  };

  it("gives a ranked player their exact rank and tier from their own entry in the ranking", () => {
    expect(placePlayerInPositionRankings({ playerId: "qb-1", projectedPointsPerWeek: 25, position: "QB", eligiblePositions: ["QB"] }, rankings)).toEqual({
      positionRank: 1,
      positionTier: "elite",
      rankingGroup: "QB",
    });
    expect(placePlayerInPositionRankings({ playerId: "qb-8", projectedPointsPerWeek: 21.5, position: "QB", eligiblePositions: ["QB"] }, rankings)).toEqual({
      positionRank: 8,
      positionTier: "high",
      rankingGroup: "QB",
    });
    expect(placePlayerInPositionRankings({ playerId: "qb-12", projectedPointsPerWeek: 19.5, position: "QB", eligiblePositions: ["QB"] }, rankings)).toEqual({
      positionRank: 12,
      positionTier: "starter",
      rankingGroup: "QB",
    });
  });

  it("uses a ranked player's own entry even when their roster value came from slightly older projections", () => {
    // Regression: the roster's values and the ranking are cached separately and can be refreshed
    // hours apart. Garrett Wilson's roster value (11.02) came from a cache a few hours older than
    // the ranking's 11.03 for him, so comparing by value put him one spot below himself (#28, tied
    // with the next player) instead of his actual #27.
    expect(
      placePlayerInPositionRankings({ playerId: "qb-7", projectedPointsPerWeek: 21.9, position: "QB", eligiblePositions: ["QB"] }, rankings).positionRank,
    ).toBe(7);
  });

  it("falls back to comparing points per week for a player who isn't in the ranking", () => {
    // 21.75 sits between qb-7 (22.0) and qb-8 (21.5): rank 8.
    expect(
      placePlayerInPositionRankings({ playerId: "not-ranked", projectedPointsPerWeek: 21.75, position: "QB", eligiblePositions: ["QB"] }, rankings),
    ).toEqual({ positionRank: 8, positionTier: "high", rankingGroup: "QB" });
  });

  it("gives a player ranked between 2x and 3x starters a numbered rank, still in the red tier", () => {
    const deepRankings: LeaguePositionRankings = {
      rankingListBySlot: {
        QB: {
          leagueStarterCount: 12,
          rankedPlayers: Array.from({ length: 36 }, (_, rankIndex) => ({
            playerId: `qb-${rankIndex + 1}`,
            projectedPointsPerWeek: 25 - rankIndex * 0.5,
          })),
        },
      },
    };

    expect(
      placePlayerInPositionRankings({ playerId: "qb-30", projectedPointsPerWeek: 10.5, position: "QB", eligiblePositions: ["QB"] }, deepRankings),
    ).toEqual({ positionRank: 30, positionTier: "low", rankingGroup: "QB" });
  });

  it("puts an unranked player below everyone kept in the low tier with no exact rank", () => {
    expect(
      placePlayerInPositionRankings({ playerId: "not-ranked", projectedPointsPerWeek: 3, position: "QB", eligiblePositions: ["QB"] }, rankings),
    ).toEqual({ positionRank: null, positionTier: "low", rankingGroup: "QB" });
  });

  it("returns no rank or tier for a position the league doesn't rank", () => {
    expect(
      placePlayerInPositionRankings({ playerId: "k-1", projectedPointsPerWeek: 9, position: "K", eligiblePositions: ["K"] }, rankings),
    ).toEqual({ positionRank: null, positionTier: null, rankingGroup: null });
  });

  describe("choosing which list a player is shown in", () => {
    const oneRankedPlayer = { leagueStarterCount: 1, rankedPlayers: [{ playerId: "someone", projectedPointsPerWeek: 20 }] };

    function rankingGroupFor(slotNames: string[], position: string, eligiblePositions: string[]) {
      return placePlayerInPositionRankings(
        { playerId: "p", projectedPointsPerWeek: 10, position, eligiblePositions },
        { rankingListBySlot: Object.fromEntries(slotNames.map((slotName) => [slotName, oneRankedPlayer])) },
      ).rankingGroup;
    }

    it("prefers his main position, then another position he can start at", () => {
      expect(rankingGroupFor(["DL", "LB", "IDP_FLEX"], "DL", ["DL", "LB"])).toBe("DL");
      expect(rankingGroupFor(["LB", "IDP_FLEX"], "DL", ["DL", "LB"])).toBe("LB");
    });

    it("uses the narrowest flex he can start in when the league has no slot for his positions", () => {
      expect(rankingGroupFor(["LB", "IDP_FLEX"], "DB", ["DB"])).toBe("IDP_FLEX");
      expect(rankingGroupFor(["SUPER_FLEX", "FLEX", "REC_FLEX"], "TE", ["TE"])).toBe("REC_FLEX");
      expect(rankingGroupFor(["SUPER_FLEX", "FLEX"], "QB", ["QB"])).toBe("SUPER_FLEX");
    });
  });
});
