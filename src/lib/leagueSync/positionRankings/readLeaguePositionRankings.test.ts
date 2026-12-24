import { describe, expect, it, vi } from "vitest";
import type { LeaguePositionRankingsCache } from "@/lib/leagueSync/positionRankings/leaguePositionRankingsCache";
import {
  POSITION_RANKINGS_FRESH_FOR_SECONDS,
  readLeaguePositionRankings,
} from "@/lib/leagueSync/positionRankings/readLeaguePositionRankings";
import type { LeaguePositionRankings } from "@/lib/valuation/positionTiers/leaguePositionRankings";

const RANKINGS: LeaguePositionRankings = {
  starterCountByPosition: { QB: 12 },
  rankingGroupByPosition: { QB: "QB" },
  rankedPlayersByPosition: { QB: [{ playerId: "qb-a", projectedPointsPerWeek: 25 }] },
};
const NOW_UNIX_SECONDS = 1_000_000;

function cacheReturning(entry: Awaited<ReturnType<LeaguePositionRankingsCache["get"]>>): LeaguePositionRankingsCache {
  return {
    get: vi.fn(async () => entry),
    set: vi.fn(async () => undefined),
    tryAcquireRefreshLock: vi.fn(async () => true),
  };
}

async function readWith(cache: LeaguePositionRankingsCache) {
  const scheduleBackgroundRefresh = vi.fn();
  const rankings = await readLeaguePositionRankings({
    leagueId: "league-1",
    season: "2026",
    currentWeek: 16,
    cache,
    scheduleBackgroundRefresh,
    nowUnixSeconds: () => NOW_UNIX_SECONDS,
  });
  return { rankings, scheduleBackgroundRefresh };
}

describe("readLeaguePositionRankings", () => {
  it("returns fresh cached rankings without scheduling a refresh", async () => {
    const { rankings, scheduleBackgroundRefresh } = await readWith(
      cacheReturning({ rankings: RANKINGS, computedAtUnixSeconds: NOW_UNIX_SECONDS - 60 }),
    );

    expect(rankings).toEqual(RANKINGS);
    expect(scheduleBackgroundRefresh).not.toHaveBeenCalled();
  });

  it("still returns stale rankings so badges stay colored, but schedules a background refresh", async () => {
    const { rankings, scheduleBackgroundRefresh } = await readWith(
      cacheReturning({
        rankings: RANKINGS,
        computedAtUnixSeconds: NOW_UNIX_SECONDS - POSITION_RANKINGS_FRESH_FOR_SECONDS - 1,
      }),
    );

    expect(rankings).toEqual(RANKINGS);
    expect(scheduleBackgroundRefresh).toHaveBeenCalledOnce();
  });

  it("returns nothing and schedules a background refresh when the league has never been ranked this week", async () => {
    const { rankings, scheduleBackgroundRefresh } = await readWith(cacheReturning(null));

    expect(rankings).toBeNull();
    expect(scheduleBackgroundRefresh).toHaveBeenCalledOnce();
  });

  it("never blocks the page on a cache failure: returns nothing and logs", async () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const failingCache: LeaguePositionRankingsCache = {
      get: vi.fn(async () => {
        throw new Error("Redis unreachable");
      }),
      set: vi.fn(),
      tryAcquireRefreshLock: vi.fn(),
    };

    const { rankings } = await readWith(failingCache);

    expect(rankings).toBeNull();
    expect(consoleErrorSpy).toHaveBeenCalled();
    consoleErrorSpy.mockRestore();
  });
});
