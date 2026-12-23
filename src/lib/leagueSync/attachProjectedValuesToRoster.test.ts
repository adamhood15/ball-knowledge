import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import type { TeamRosterPlayer } from "@/components/leagues/TeamRosterCard";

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

const { attachProjectedValuesToRoster } = await import("@/lib/leagueSync/attachProjectedValuesToRoster");

function fakePlayer(overrides: Partial<TeamRosterPlayer> = {}): TeamRosterPlayer {
  return {
    canonicalPlayerId: "1",
    name: "Test Player",
    position: "WR",
    nflTeam: "SF",
    byeWeek: null,
    injuryStatus: null,
    projectedValue: null,
    projectedPointsPerWeek: null,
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
});
