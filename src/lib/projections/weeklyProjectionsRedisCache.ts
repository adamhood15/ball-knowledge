import { getRedis, type Redis } from "@/lib/cache/redisClient";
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
// v6: one hash per week instead of one key per player.
const CACHE_SHAPE_VERSION = "v6";

// About 200KB per command, well under Upstash's 10MB limit on one request for the whole week.
const PLAYERS_PER_WRITE = 1000;

// Always present in a stored week. Player IDs are numbers or team codes, so none can match it.
const POPULATED_FIELD = "is-populated";

function weekKey(season: string, week: number): string {
  return `projections:sleeper:${CACHE_SHAPE_VERSION}:${season}:${week}`;
}

/**
 * Each week is one hash, with a field per player. Upstash bills by the command, and one command can
 * write a thousand fields: storing a week costs about a dozen, where a key per player cost 7,661.
 * Reading still transfers only the players asked for.
 */
export function createUpstashWeeklyProjectionsCache(redis: Redis = getRedis()): WeeklyProjectionsCache {
  return {
    async getPlayersIfPopulated(season, week, externalPlayerIds) {
      const storedFields = await redis.hmget<Record<string, WeeklyPlayerProjection | string | null>>(
        weekKey(season, week),
        POPULATED_FIELD,
        ...externalPlayerIds,
      );
      if (!storedFields?.[POPULATED_FIELD]) return null;

      const found = new Map<string, WeeklyPlayerProjection>();
      for (const externalPlayerId of externalPlayerIds) {
        const projection = storedFields[externalPlayerId];
        if (projection) found.set(externalPlayerId, projection as WeeklyPlayerProjection);
      }
      return found;
    },

    async populateWeek(season, week, projections) {
      const key = weekKey(season, week);
      // One transaction, so a page never reads a half-stored week and mistakes a player who isn't
      // written yet for one without a projection.
      const transaction = redis.multi();
      transaction.del(key);
      for (let writeStart = 0; writeStart < projections.length; writeStart += PLAYERS_PER_WRITE) {
        const projectionByPlayerId = Object.fromEntries(
          projections
            .slice(writeStart, writeStart + PLAYERS_PER_WRITE)
            .map((projection) => [projection.externalPlayerId, projection]),
        );
        transaction.hset(key, projectionByPlayerId);
      }
      transaction.hset(key, { [POPULATED_FIELD]: "yes" });
      transaction.expire(key, WEEKLY_PROJECTIONS_TTL_SECONDS);
      await transaction.exec();
    },
  };
}
