import { Redis } from "@upstash/redis";
import type { WeeklyPlayerProjection } from "@/lib/projections/ProjectionsProvider";
import type { WeeklyProjectionsCache } from "@/lib/projections/CachedPlayerProjectionsLookup";

// Short-ish TTL (not the crosswalk's 24h): injury statuses embedded in each projection shift
// through the week as news breaks, so a stale cache here would show outdated injury risk, not
// just slightly-stale point projections.
const WEEKLY_PROJECTIONS_TTL_SECONDS = 6 * 60 * 60;

// Upstash's free/pay-as-you-go plans cap a single request at 10MB; one league-wide week's worth
// of small per-player entries comfortably fits in one pipeline, but batching keeps this safe if
// the player pool grows (and avoids one enormous request either way).
const POPULATE_BATCH_SIZE = 300;

function populatedMarkerKey(season: string, week: number): string {
  return `projections:sleeper:populated:${season}:${week}`;
}

function playerKey(season: string, week: number, externalPlayerId: string): string {
  return `projections:sleeper:${season}:${week}:${externalPlayerId}`;
}

export function createUpstashWeeklyProjectionsCache(): WeeklyProjectionsCache {
  const redis = Redis.fromEnv();

  return {
    async isWeekPopulated(season, week) {
      return Boolean(await redis.get(populatedMarkerKey(season, week)));
    },

    async getPlayers(season, week, externalPlayerIds) {
      const found = new Map<string, WeeklyPlayerProjection>();
      if (externalPlayerIds.length === 0) return found;

      const keys = externalPlayerIds.map((id) => playerKey(season, week, id));
      const values = await redis.mget<WeeklyPlayerProjection[]>(...keys);
      values.forEach((projection, index) => {
        if (projection) found.set(externalPlayerIds[index], projection);
      });
      return found;
    },

    async populateWeek(season, week, projections) {
      for (let batchStart = 0; batchStart < projections.length; batchStart += POPULATE_BATCH_SIZE) {
        const batch = projections.slice(batchStart, batchStart + POPULATE_BATCH_SIZE);
        const pipeline = redis.pipeline();
        for (const projection of batch) {
          pipeline.set(playerKey(season, week, projection.externalPlayerId), projection, {
            ex: WEEKLY_PROJECTIONS_TTL_SECONDS,
          });
        }
        await pipeline.exec();
      }

      await redis.set(populatedMarkerKey(season, week), "1", { ex: WEEKLY_PROJECTIONS_TTL_SECONDS });
    },
  };
}
