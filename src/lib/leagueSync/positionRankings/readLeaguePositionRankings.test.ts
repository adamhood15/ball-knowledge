import { describe, expect, it, vi } from "vitest";
import type { LeaguePositionRankingsCache } from "@/lib/leagueSync/positionRankings/leaguePositionRankingsCache";
import {
  POSITION_RANKINGS_FRESH_FOR_SECONDS,
  readLeaguePositionRankings,
} from "@/lib/leagueSync/positionRankings/readLeaguePositionRankings";
import type { LeaguePositionRankings } from "@/lib/valuation/positionTiers/leaguePositionRankings";

const RANKINGS: LeaguePositionRankings = {
  rankingListBySlot: { QB: { leagueStarterCount: 12, rankedPlayers: [{ playerId: "qb-a", projectedPointsPerWeek: 25 }] } },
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
  const rankingsRead = await readLeaguePositionRankings({
    leagueId: "league-1",
    season: "2026",
    currentWeek: 16,
    cache,
    scheduleBackgroundRefresh,
    nowUnixSeconds: () => NOW_UNIX_SECONDS,
  });
  return { rankingsRead, scheduleBackgroundRefresh };
}

describe("readLeaguePositionRankings", () => {
  it("returns fresh cached rankings without scheduling a refresh", async () => {
    const { rankingsRead, scheduleBackgroundRefresh } = await readWith(
      cacheReturning({ rankings: RANKINGS, computedAtUnixSeconds: NOW_UNIX_SECONDS - 60 }),
    );

    expect(rankingsRead).toEqual({ status: "ready", rankings: RANKINGS });
    expect(scheduleBackgroundRefresh).not.toHaveBeenCalled();
  });

  it("still returns stale rankings so badges stay colored, but schedules a background refresh", async () => {
    const { rankingsRead, scheduleBackgroundRefresh } = await readWith(
      cacheReturning({
        rankings: RANKINGS,
        computedAtUnixSeconds: NOW_UNIX_SECONDS - POSITION_RANKINGS_FRESH_FOR_SECONDS - 1,
      }),
    );

    expect(rankingsRead).toEqual({ status: "ready", rankings: RANKINGS });
    expect(scheduleBackgroundRefresh).toHaveBeenCalledOnce();
  });

  it("returns nothing and schedules a background refresh when the league has never been ranked this week", async () => {
    const { rankingsRead, scheduleBackgroundRefresh } = await readWith(cacheReturning(null));

    expect(rankingsRead).toEqual({ status: "building", rankings: null });
    expect(scheduleBackgroundRefresh).toHaveBeenCalledOnce();
  });

  it("never blocks the page on a cache failure: says rankings are unavailable, not that they're being built", async () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const failingCache: LeaguePositionRankingsCache = {
      get: vi.fn(async () => {
        throw new Error("Redis unreachable");
      }),
      set: vi.fn(),
      tryAcquireRefreshLock: vi.fn(),
    };

    const { rankingsRead } = await readWith(failingCache);

    expect(rankingsRead).toEqual({ status: "unavailable", rankings: null });
    expect(consoleErrorSpy).toHaveBeenCalled();
    consoleErrorSpy.mockRestore();
  });
});
