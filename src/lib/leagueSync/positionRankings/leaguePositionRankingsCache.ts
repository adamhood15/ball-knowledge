import { getRedis } from "@/lib/cache/redisClient";
import type { LeaguePositionRankings } from "@/lib/valuation/positionTiers/leaguePositionRankings";

export interface CachedLeaguePositionRankings {
  rankings: LeaguePositionRankings;
  computedAtUnixSeconds: number;
}

/**
 * One small entry per league per NFL week: the league's position rankings (a few hundred numbers),
 * never the bulk projections they were built from — so reading it costs the same no matter how many
 * players the NFL has (see the caching rule in CLAUDE.md).
 */
export interface LeaguePositionRankingsCache {
  get(leagueId: string, season: string, week: number): Promise<CachedLeaguePositionRankings | null>;
  set(leagueId: string, season: string, week: number, entry: CachedLeaguePositionRankings): Promise<void>;
  /** True if this caller may run a refresh now; false if another refresh already holds the lock. */
  tryAcquireRefreshLock(leagueId: string, season: string, week: number): Promise<boolean>;
}

// Kept well past the freshness window (see readLeaguePositionRankings) so a stale-but-present
// entry can keep badges colored while a background refresh replaces it.
const RANKINGS_TTL_SECONDS = 7 * 24 * 60 * 60;
// Long enough for a full-season refresh (up to 18 weekly fetches) to finish; short enough that a
// crashed refresh doesn't block the next one for long.
const REFRESH_LOCK_TTL_SECONDS = 5 * 60;

// Bump when LeaguePositionRankings' shape or contents change, so old entries are never read back.
// v3: IDP leagues rank DL/LB/DB players; a v2 entry has none of them. v4: adds
// rankingGroupByPosition and the combined IDP list for flex-only defenders. v5: lists keep 3x starters.
// v6: one list per lineup slot, flex slots included. v7: same shape, but guarantees the full player
// order (leaguePlayerOrderCache) was stored alongside it.
const CACHE_SHAPE_VERSION = "v7";

function rankingsKey(leagueId: string, season: string, week: number): string {
  return `position-rankings:${CACHE_SHAPE_VERSION}:${leagueId}:${season}:${week}`;
}

function refreshLockKey(leagueId: string, season: string, week: number): string {
  return `position-rankings:${CACHE_SHAPE_VERSION}:refresh-lock:${leagueId}:${season}:${week}`;
}

export function createUpstashLeaguePositionRankingsCache(): LeaguePositionRankingsCache {
  const redis = getRedis();

  return {
    async get(leagueId, season, week) {
      return redis.get<CachedLeaguePositionRankings>(rankingsKey(leagueId, season, week));
    },
    async set(leagueId, season, week, entry) {
      await redis.set(rankingsKey(leagueId, season, week), entry, { ex: RANKINGS_TTL_SECONDS });
    },
    async tryAcquireRefreshLock(leagueId, season, week) {
      const lockResult = await redis.set(refreshLockKey(leagueId, season, week), "1", {
        nx: true,
        ex: REFRESH_LOCK_TTL_SECONDS,
      });
      return lockResult === "OK";
    },
  };
}
