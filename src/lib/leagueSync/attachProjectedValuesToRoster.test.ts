import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import type { TeamRosterPlayer } from "@/components/leagues/TeamRosterCard";
import type { LeagueRankingsRead } from "@/lib/leagueSync/positionRankings/readLeaguePositionRankings";

const getRosterProjectedValuesMock = vi.hoisted(() => vi.fn());
const getCurrentNflWeekMock = vi.hoisted(() => vi.fn());
const getCurrentNflSeasonMock = vi.hoisted(() => vi.fn());

vi.mock("@/lib/valuation/getRosterProjectedValues", () => ({
  getRosterProjectedValues: getRosterProjectedValuesMock,
}));
vi.mock("@/lib/providers/league/sleeper/sleeperUserLookup", () => ({
  getCurrentNflWeek: getCurrentNflWeekMock,
  getCurrentNflSeason: getCurrentNflSeasonMock,
}));
// Real network/Redis client composition — never constructed for real in this unit test.
vi.mock("@/lib/projections/CachedPlayerProjectionsLookup", () => ({
  createSleeperPlayerProjectionsLookup: vi.fn(),
}));
const readLeaguePositionRankingsForPageMock = vi.hoisted(() =>
  vi.fn<() => Promise<LeagueRankingsRead>>(async () => ({ status: "building", rankings: null })),
);
vi.mock("@/lib/leagueSync/positionRankings/readLeaguePositionRankingsForPage", () => ({
  readLeaguePositionRankingsForPage: readLeaguePositionRankingsForPageMock,
}));

const { attachProjectedValuesToRoster } = await import("@/lib/leagueSync/attachProjectedValuesToRoster");

function fakePlayer(overrides: Partial<TeamRosterPlayer> = {}): TeamRosterPlayer {
  return {
    canonicalPlayerId: "1",
    name: "Test Player",
    position: "WR",
    eligiblePositions: ["WR"],
    nflTeam: "SF",
    byeWeek: null,
    injuryStatus: null,
    projectedValue: null,
    projectedPointsPerWeek: null,
    positionRank: null,
    positionTier: null,
    positionRankGroup: null,
    rosterSlot: "WR",
    ...overrides,
  };
}

function fakePrisma(scoringSettings: Record<string, number> | null = {}): Pick<PrismaClient, "league"> {
  return {
    league: {
      findUniqueOrThrow: vi.fn(async () => ({ scoringSettings })),
    },
  } as unknown as Pick<PrismaClient, "league">;
}

describe("attachProjectedValuesToRoster", () => {
  it("attaches the resolved projected value and points per week to each matching player", async () => {
    getCurrentNflWeekMock.mockResolvedValue(6);
    getCurrentNflSeasonMock.mockResolvedValue("2026");
    getRosterProjectedValuesMock.mockResolvedValue(
      new Map([["1", { projectedValue: 123.4, projectedPointsPerWeek: 10.28 }]]),
    );

    const result = await attachProjectedValuesToRoster({
      leagueId: "league-1",
      prisma: fakePrisma(),
      players: [fakePlayer({ canonicalPlayerId: "1" })],
    });

    expect(result.players[0].projectedValue).toBe(123.4);
    expect(result.players[0].projectedPointsPerWeek).toBe(10.28);
    expect(result.projectionsUnavailable).toBe(false);
  });

  it("leaves projectedValue null for a player with no resolved value", async () => {
    getCurrentNflWeekMock.mockResolvedValue(6);
    getCurrentNflSeasonMock.mockResolvedValue("2026");
    getRosterProjectedValuesMock.mockResolvedValue(new Map());

    const result = await attachProjectedValuesToRoster({
      leagueId: "league-1",
      prisma: fakePrisma(),
      players: [fakePlayer({ canonicalPlayerId: "1" })],
    });

    expect(result.players[0].projectedValue).toBeNull();
    expect(result.players[0].projectedPointsPerWeek).toBeNull();
    // A player genuinely having no projection is not a fetch failure — no error for the user.
    expect(result.projectionsUnavailable).toBe(false);
  });

  it("returns the original players unchanged and flags projections as unavailable if resolving them throws", async () => {
    getCurrentNflWeekMock.mockResolvedValue(6);
    getCurrentNflSeasonMock.mockResolvedValue("2026");
    getRosterProjectedValuesMock.mockRejectedValue(new Error("boom"));
    const originalPlayers = [fakePlayer({ canonicalPlayerId: "1" })];

    const result = await attachProjectedValuesToRoster({
      leagueId: "league-1",
      prisma: fakePrisma(),
      players: originalPlayers,
    });

    expect(result.players).toEqual(originalPlayers);
    expect(result.projectionsUnavailable).toBe(true);
  });

  it("flags projections as unavailable if looking up the current NFL week throws", async () => {
    getCurrentNflWeekMock.mockRejectedValue(new Error("Sleeper state lookup failed"));
    getCurrentNflSeasonMock.mockResolvedValue("2026");

    const result = await attachProjectedValuesToRoster({
      leagueId: "league-1",
      prisma: fakePrisma(),
      players: [fakePlayer()],
    });

    expect(result.projectionsUnavailable).toBe(true);
  });

  it("treats a league with no scoring settings configured as an empty settings object", async () => {
    getCurrentNflWeekMock.mockResolvedValue(6);
    getCurrentNflSeasonMock.mockResolvedValue("2026");
    getRosterProjectedValuesMock.mockResolvedValue(new Map());

    await attachProjectedValuesToRoster({
      leagueId: "league-1",
      prisma: fakePrisma(null),
      players: [fakePlayer()],
    });

    expect(getRosterProjectedValuesMock).toHaveBeenCalledWith(expect.objectContaining({ scoringSettings: {} }));
  });

  describe("position rank and tier", () => {
    it("places each valued player within the league's rankings for their position", async () => {
      getCurrentNflWeekMock.mockResolvedValue(16);
      getCurrentNflSeasonMock.mockResolvedValue("2026");
      getRosterProjectedValuesMock.mockResolvedValue(
        new Map([
          ["qb-elite", { projectedValue: 75, projectedPointsPerWeek: 25 }],
          ["qb-backup", { projectedValue: 30, projectedPointsPerWeek: 10 }],
        ]),
      );
      readLeaguePositionRankingsForPageMock.mockResolvedValue({
        status: "ready",
        rankings: {
          rankingListBySlot: {
            QB: {
              leagueStarterCount: 12,
              rankedPlayers: Array.from({ length: 24 }, (_, rankIndex) => ({
                playerId: rankIndex === 0 ? "qb-elite" : `other-qb-${rankIndex}`,
                projectedPointsPerWeek: 25 - rankIndex * 0.5,
              })),
            },
          },
        },
      });

      const result = await attachProjectedValuesToRoster({
        leagueId: "league-1",
        prisma: fakePrisma(),
        players: [
          fakePlayer({ canonicalPlayerId: "qb-elite", position: "QB", eligiblePositions: ["QB"] }),
          fakePlayer({ canonicalPlayerId: "qb-backup", position: "QB", eligiblePositions: ["QB"] }),
        ],
      });

      expect(readLeaguePositionRankingsForPageMock).toHaveBeenCalledWith({
        leagueId: "league-1",
        season: "2026",
        currentWeek: 16,
      });
      expect(result.players[0]).toMatchObject({ positionRank: 1, positionTier: "elite", positionRankGroup: "QB" });
      // 10 points per week is below all 24 kept QBs (lowest is 13.5): bottom tier, no exact rank.
      expect(result.players[1]).toMatchObject({ positionRank: null, positionTier: "low" });
    });

    it("still shows every value, just without rank or tier, before the league has been ranked", async () => {
      getCurrentNflWeekMock.mockResolvedValue(16);
      getCurrentNflSeasonMock.mockResolvedValue("2026");
      getRosterProjectedValuesMock.mockResolvedValue(
        new Map([["1", { projectedValue: 75, projectedPointsPerWeek: 25 }]]),
      );
      readLeaguePositionRankingsForPageMock.mockResolvedValue({ status: "building", rankings: null });

      const result = await attachProjectedValuesToRoster({
        leagueId: "league-1",
        prisma: fakePrisma(),
        players: [fakePlayer({ canonicalPlayerId: "1", position: "QB" })],
      });

      expect(result.players[0]).toMatchObject({ projectedValue: 75, positionRank: null, positionTier: null });
      expect(result.rankingsStatus).toBe("building");
      expect(result.projectionsUnavailable).toBe(false);
    });
  });
});
