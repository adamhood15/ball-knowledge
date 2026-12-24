import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import type { ProjectionsProvider, WeeklyPlayerProjection } from "@/lib/projections/ProjectionsProvider";
import type { LeaguePositionRankingsCache } from "@/lib/leagueSync/positionRankings/leaguePositionRankingsCache";
import { refreshLeaguePositionRankings } from "@/lib/leagueSync/positionRankings/refreshLeaguePositionRankings";

function quarterbackProjection(externalPlayerId: string, week: number, receptions: number): WeeklyPlayerProjection {
  return {
    externalPlayerId,
    name: externalPlayerId,
    position: "QB",
    nflTeam: "KC",
    season: "2026",
    week,
    statLine: { rec: receptions },
    injuryRisk: "HEALTHY",
    variance: 0.15,
  };
}

function fakeProjectionsProvider(): ProjectionsProvider & { getWeeklyProjections: ReturnType<typeof vi.fn> } {
  return {
    getWeeklyProjections: vi.fn(async (_season: string, week: number) => [
      quarterbackProjection("qb-a", week, 20),
      quarterbackProjection("qb-b", week, 25),
    ]),
  };
}

function fakeCache(overrides: Partial<LeaguePositionRankingsCache> = {}): LeaguePositionRankingsCache {
  return {
    get: vi.fn(async () => null),
    set: vi.fn(async () => undefined),
    tryAcquireRefreshLock: vi.fn(async () => true),
    ...overrides,
  };
}

function fakePrisma(): Pick<PrismaClient, "league"> {
  return {
    league: {
      findUniqueOrThrow: vi.fn(async () => ({
        scoringSettings: { rec: 1 },
        rosterConstruction: { QB: 1, BENCH: 5 },
        _count: { teams: 2 },
      })),
    },
  } as unknown as Pick<PrismaClient, "league">;
}

describe("refreshLeaguePositionRankings", () => {
  it("ranks every player from each remaining week's projections and caches the result with when it was computed", async () => {
    const cache = fakeCache();

    await refreshLeaguePositionRankings({
      leagueId: "league-1",
      season: "2026",
      currentWeek: 17,
      prisma: fakePrisma(),
      projectionsProvider: fakeProjectionsProvider(),
      cache,
      byeWeekForNflTeam: () => null,
      nowUnixSeconds: () => 1_000,
    });

    expect(cache.set).toHaveBeenCalledWith("league-1", "2026", 17, {
      rankings: {
        starterCountByPosition: { QB: 2 },
        rankingGroupByPosition: { QB: "QB", RB: "RB", WR: "WR", TE: "TE", K: "K", DEF: "DEF", DL: "DL", LB: "LB", DB: "DB" },
        rankedPlayersByPosition: {
          QB: [
            { playerId: "qb-b", projectedPointsPerWeek: 25 },
            { playerId: "qb-a", projectedPointsPerWeek: 20 },
          ],
        },
      },
      computedAtUnixSeconds: 1_000,
    });
  });

  it("fetches only the weeks still remaining in the season, once each", async () => {
    const projectionsProvider = fakeProjectionsProvider();

    await refreshLeaguePositionRankings({
      leagueId: "league-1",
      season: "2026",
      currentWeek: 16,
      prisma: fakePrisma(),
      projectionsProvider,
      cache: fakeCache(),
      byeWeekForNflTeam: () => null,
      nowUnixSeconds: () => 1_000,
    });

    const fetchedWeeks = projectionsProvider.getWeeklyProjections.mock.calls.map(([, week]) => week);
    expect(fetchedWeeks.sort()).toEqual([16, 17, 18]);
  });

  it("does nothing when another refresh for the same league and week is already running", async () => {
    const projectionsProvider = fakeProjectionsProvider();
    const cache = fakeCache({ tryAcquireRefreshLock: vi.fn(async () => false) });

    await refreshLeaguePositionRankings({
      leagueId: "league-1",
      season: "2026",
      currentWeek: 16,
      prisma: fakePrisma(),
      projectionsProvider,
      cache,
      byeWeekForNflTeam: () => null,
      nowUnixSeconds: () => 1_000,
    });

    expect(projectionsProvider.getWeeklyProjections).not.toHaveBeenCalled();
    expect(cache.set).not.toHaveBeenCalled();
  });

  it("logs a failure instead of throwing, since it runs in the background after the response", async () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const failingProvider: ProjectionsProvider = {
      getWeeklyProjections: vi.fn(async () => {
        throw new Error("Sleeper is down");
      }),
    };

    await expect(
      refreshLeaguePositionRankings({
        leagueId: "league-1",
        season: "2026",
        currentWeek: 16,
        prisma: fakePrisma(),
        projectionsProvider: failingProvider,
        cache: fakeCache(),
        byeWeekForNflTeam: () => null,
        nowUnixSeconds: () => 1_000,
      }),
    ).resolves.toBeUndefined();
    expect(consoleErrorSpy).toHaveBeenCalled();
    consoleErrorSpy.mockRestore();
  });
});
