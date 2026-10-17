import type { ProjectionsProvider, WeeklyPlayerProjection } from "@/lib/projections/ProjectionsProvider";
import type { PlayerProjectionsLookup } from "@/lib/projections/PlayerProjectionsLookup";
import { SleeperProjectionsProvider } from "@/lib/projections/sleeper/SleeperProjectionsProvider";
import { createUpstashWeeklyProjectionsCache } from "@/lib/projections/weeklyProjectionsRedisCache";

// A cache hit should only ever do a couple of small, targeted reads — if it's taking this long,
// something is likely reading far more than the requested players again (this exact regression
// happened once: an earlier version cached whole-league blobs, so even a "cache hit" cost as much
// as a live fetch). This is a diagnostic trip-wire, not a hard limit.
const SLOW_CACHE_HIT_WARNING_MS = 500;

export interface WeeklyProjectionsCache {
  /** True once every league player's projection for this (season, week) has been written — lets a
   * read tell "this specific player has no projection" apart from "this week was never fetched." */
  isWeekPopulated(season: string, week: number): Promise<boolean>;
  /** Targeted reads for just the requested players, not the whole league. */
  getPlayers(season: string, week: number, externalPlayerIds: string[]): Promise<Map<string, WeeklyPlayerProjection>>;
  /** Writes every league player's projection for a (season, week) in one batch and marks it populated. */
  populateWeek(season: string, week: number, projections: WeeklyPlayerProjection[]): Promise<void>;
}

/**
 * Wraps a ProjectionsProvider (which always returns every player in the league for a week) with a
 * cache that serves individual players cheaply. The first request for a given (season, week) pays
 * the real cost of fetching and caching the whole league once; every later request — for any
 * roster, needing any subset of players — is served from small, targeted cache reads instead of
 * re-transferring the whole league's payload (which is what made a per-week whole-blob cache no
 * faster than an uncached fetch: a roster of ~15-20 players doesn't need the other ~3000).
 */
export class CachedPlayerProjectionsLookup implements PlayerProjectionsLookup {
  constructor(
    private readonly inner: ProjectionsProvider,
    private readonly cache: WeeklyProjectionsCache,
  ) {}

  async getProjectionsForPlayers(
    season: string,
    week: number,
    externalPlayerIds: string[],
  ): Promise<WeeklyPlayerProjection[]> {
    if (await this.cache.isWeekPopulated(season, week)) {
      const startedAt = Date.now();
      const found = await this.cache.getPlayers(season, week, externalPlayerIds);
      const elapsedMs = Date.now() - startedAt;
      if (elapsedMs > SLOW_CACHE_HIT_WARNING_MS) {
        console.warn(
          `[CachedPlayerProjectionsLookup] Cache-hit lookup for ${season} week ${week} (${externalPlayerIds.length} players) took ${elapsedMs}ms — a cache hit should be fast; this may mean more than the requested players is being read again.`,
        );
      }
      return [...found.values()];
    }

    const everyLeaguePlayerThisWeek = await this.inner.getWeeklyProjections(season, week);
    await this.cache.populateWeek(season, week, everyLeaguePlayerThisWeek);

    const projectionByPlayerId = new Map(
      everyLeaguePlayerThisWeek.map((projection) => [projection.externalPlayerId, projection]),
    );
    return externalPlayerIds
      .map((id) => projectionByPlayerId.get(id))
      .filter((projection): projection is WeeklyPlayerProjection => Boolean(projection));
  }
}

/**
 * The only place in the app allowed to construct a SleeperProjectionsProvider directly (enforced
 * by the no-restricted-imports ESLint rule in eslint.config.mjs) — everywhere else should depend
 * on the PlayerProjectionsLookup interface this returns, never the raw whole-league provider.
 */
export function createSleeperPlayerProjectionsLookup(): PlayerProjectionsLookup {
  return new CachedPlayerProjectionsLookup(new SleeperProjectionsProvider(), createUpstashWeeklyProjectionsCache());
}
