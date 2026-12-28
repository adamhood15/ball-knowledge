import { Redis } from "@upstash/redis";
import type { WeeklyPlayerProjection } from "@/lib/projections/ProjectionsProvider";
import type { WeeklyProjectionsCache } from "@/lib/projections/CachedPlayerProjectionsLookup";

// Short-ish TTL (not the crosswalk's 24h): injury statuses embedded in each projection shift
// through the week as news breaks, so a stale cache here would show outdated injury risk, not
// just slightly-stale point projections.
const WEEKLY_PROJECTIONS_TTL_SECONDS = 6 * 60 * 60;

// Bump whenever the cached WeeklyPlayerProjection shape changes, so entries written in the old
// shape are never read back as if they were current. v2: stat lines carry every scoreable stat
// (kicking, defense, 2-pt, bonuses) instead of 9 fixed offensive stats — reading a v1 entry would
// keep valuing kickers and defenses at 0 until it expired. v3: weeks include individual defensive
// players (DL/LB/DB) — a v2 week marked "fully populated" without them would read every IDP as
// having no projection. v4: positions come from Sleeper's `fantasy_positions`, which adds fullbacks
// (as RB); a v3 week would read every fullback as having no projection. v5: adds eligiblePositions.
const CACHE_SHAPE_VERSION = "v5";

// Upstash's free/pay-as-you-go plans cap a single request at 10MB; one league-wide week's worth
// of small per-player entries comfortably fits in one pipeline, but batching keeps this safe if
// the player pool grows (and avoids one enormous request either way).
const POPULATE_BATCH_SIZE = 300;

function populatedMarkerKey(season: string, week: number): string {
  return `projections:sleeper:${CACHE_SHAPE_VERSION}:populated:${season}:${week}`;
}

function playerKey(season: string, week: number, externalPlayerId: string): string {
  return `projections:sleeper:${CACHE_SHAPE_VERSION}:${season}:${week}:${externalPlayerId}`;
}

export function createUpstashWeeklyProjectionsCache(): WeeklyProjectionsCache {
  const redis = Redis.fromEnv();

  return {
    async getPlayersIfPopulated(season, week, externalPlayerIds) {
      // One MGET for the populated marker plus every requested player key — one round trip
      // instead of a separate "is this populated" GET followed by a separate player MGET.
      const marker = populatedMarkerKey(season, week);
      const playerKeys = externalPlayerIds.map((id) => playerKey(season, week, id));
      const [markerValue, ...playerValues] = await redis.mget<[unknown, ...(WeeklyPlayerProjection | null)[]]>(
        marker,
        ...playerKeys,
      );
      if (!markerValue) return null;

      const found = new Map<string, WeeklyPlayerProjection>();
      playerValues.forEach((projection, index) => {
        if (projection) found.set(externalPlayerIds[index], projection);
      });
      return found;
    },

    async populateWeek(season, week, projections) {
      // A single absolute expiry computed up front, reused for every player key and the marker,
      // so they all expire at exactly the same instant regardless of how long the batched writes
      // below take — an `ex:` (relative) TTL on each write would stamp every key from its own
      // write time, letting the marker (written last) outlive the player keys (written first) by
      // however long populateWeek took, making an already-expired player look like "populated but
      // genuinely has no projection" instead of "needs a refetch."
      const expiresAtUnixSeconds = Math.floor(Date.now() / 1000) + WEEKLY_PROJECTIONS_TTL_SECONDS;

      const batches: WeeklyPlayerProjection[][] = [];
      for (let batchStart = 0; batchStart < projections.length; batchStart += POPULATE_BATCH_SIZE) {
        batches.push(projections.slice(batchStart, batchStart + POPULATE_BATCH_SIZE));
      }

      // Batches are independent pipelines (different key sets) — running them concurrently
      // instead of one-at-a-time cuts this cold-path wait from N round trips to ~1.
      await Promise.all(
        batches.map((batch) => {
          const pipeline = redis.pipeline();
          for (const projection of batch) {
            pipeline.set(playerKey(season, week, projection.externalPlayerId), projection, {
              exat: expiresAtUnixSeconds,
            });
          }
          return pipeline.exec();
        }),
      );

      await redis.set(populatedMarkerKey(season, week), "1", { exat: expiresAtUnixSeconds });
    },
  };
}
