import { describe, expect, it, vi } from "vitest";
import { CachedPlayerProjectionsLookup } from "@/lib/projections/CachedPlayerProjectionsLookup";
import type { ProjectionsProvider, WeeklyPlayerProjection } from "@/lib/projections/ProjectionsProvider";

function fakeProjection(externalPlayerId: string): WeeklyPlayerProjection {
  return {
    externalPlayerId,
    name: `Player ${externalPlayerId}`,
    position: "WR",
    nflTeam: "SF",
    season: "2026",
    week: 6,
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

const WHOLE_LEAGUE_WEEK_SIX = [fakeProjection("1"), fakeProjection("2"), fakeProjection("3")];

function fakeInnerProvider(): ProjectionsProvider & { getWeeklyProjections: ReturnType<typeof vi.fn> } {
  return { getWeeklyProjections: vi.fn(async () => WHOLE_LEAGUE_WEEK_SIX) };
}

function fakeCache() {
  const populatedWeeks = new Set<string>();
  const playersByKey = new Map<string, WeeklyPlayerProjection>();
  const weekKey = (season: string, week: number) => `${season}:${week}`;
  const playerKey = (season: string, week: number, id: string) => `${season}:${week}:${id}`;

  return {
    populatedWeeks,
    playersByKey,
    async isWeekPopulated(season: string, week: number) {
      return populatedWeeks.has(weekKey(season, week));
    },
    async getPlayers(season: string, week: number, externalPlayerIds: string[]) {
      const found = new Map<string, WeeklyPlayerProjection>();
      for (const id of externalPlayerIds) {
        const projection = playersByKey.get(playerKey(season, week, id));
        if (projection) found.set(id, projection);
      }
      return found;
    },
    async populateWeek(season: string, week: number, projections: WeeklyPlayerProjection[]) {
      for (const projection of projections) {
        playersByKey.set(playerKey(season, week, projection.externalPlayerId), projection);
      }
      populatedWeeks.add(weekKey(season, week));
    },
  };
}

describe("CachedPlayerProjectionsLookup", () => {
  it("fetches the full week from the inner provider on a first request and returns only the requested players", async () => {
    const inner = fakeInnerProvider();
    const cache = fakeCache();
    const lookup = new CachedPlayerProjectionsLookup(inner, cache);

    const result = await lookup.getProjectionsForPlayers("2026", 6, ["1", "3"]);

    expect(result.map((p) => p.externalPlayerId).sort()).toEqual(["1", "3"]);
    expect(inner.getWeeklyProjections).toHaveBeenCalledTimes(1);
  });

  it("populates the cache with every league player from the inner fetch, not just the ones requested", async () => {
    const inner = fakeInnerProvider();
    const cache = fakeCache();
    const lookup = new CachedPlayerProjectionsLookup(inner, cache);

    await lookup.getProjectionsForPlayers("2026", 6, ["1"]);

    expect(cache.playersByKey.size).toBe(3);
    expect(await cache.isWeekPopulated("2026", 6)).toBe(true);
  });

  it("serves a second request for different players in the same week entirely from cache", async () => {
    const inner = fakeInnerProvider();
    const cache = fakeCache();
    const lookup = new CachedPlayerProjectionsLookup(inner, cache);

    await lookup.getProjectionsForPlayers("2026", 6, ["1"]);
    const result = await lookup.getProjectionsForPlayers("2026", 6, ["2", "3"]);

    expect(result.map((p) => p.externalPlayerId).sort()).toEqual(["2", "3"]);
    expect(inner.getWeeklyProjections).toHaveBeenCalledTimes(1);
  });

  it("omits a requested player id with no cached or fetched entry, rather than erroring", async () => {
    const inner = fakeInnerProvider();
    const cache = fakeCache();
    const lookup = new CachedPlayerProjectionsLookup(inner, cache);

    const result = await lookup.getProjectionsForPlayers("2026", 6, ["1", "not-in-league"]);

    expect(result.map((p) => p.externalPlayerId)).toEqual(["1"]);
  });

  // Regression guard: an earlier version cached the whole week's response as one blob and always
  // returned/read it in full, so a request for 2 players cost the same as a request for the whole
  // league (~3,200 players) — reading the cached blob back was as slow as the original fetch. This
  // asserts the cache is only ever asked for exactly the players requested, never the full league,
  // regardless of how large the league actually is.
  it("only ever reads the specifically requested players from cache, never the whole league, no matter the league size", async () => {
    const bigLeague = Array.from({ length: 500 }, (_, i) => fakeProjection(String(i)));
    const inner: ProjectionsProvider & { getWeeklyProjections: ReturnType<typeof vi.fn> } = {
      getWeeklyProjections: vi.fn(async () => bigLeague),
    };
    const cache = fakeCache();
    const lookup = new CachedPlayerProjectionsLookup(inner, cache);

    // Populate the cache from the 500-player league first.
    await lookup.getProjectionsForPlayers("2026", 6, ["1"]);
    const getPlayersSpy = vi.spyOn(cache, "getPlayers");

    const result = await lookup.getProjectionsForPlayers("2026", 6, ["2", "3"]);

    expect(result).toHaveLength(2);
    expect(getPlayersSpy).toHaveBeenCalledTimes(1);
    expect(getPlayersSpy).toHaveBeenCalledWith("2026", 6, ["2", "3"]);
    expect(inner.getWeeklyProjections).toHaveBeenCalledTimes(1);
  });
});
