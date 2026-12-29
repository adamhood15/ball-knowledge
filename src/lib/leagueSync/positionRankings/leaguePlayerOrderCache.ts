import { getRedis } from "@/lib/cache/redisClient";

export interface PlayerOrderPage {
  playerIds: string[];
  /** How many players the whole list holds; 0 means it was never stored. */
  totalCount: number;
}

/**
 * Every player in each of a league's ranking lists, best first, including those too low to have a
 * rank number. Only player IDs, stored as Redis lists so the Players page can read one batch at a
 * time: the lists run to thousands of players, so they stay out of the small rankings entry that
 * every roster page reads whole.
 */
export interface LeaguePlayerOrderCache {
  getPage(
    leagueId: string,
    season: string,
    week: number,
    listName: string,
    offset: number,
    limit: number,
  ): Promise<PlayerOrderPage>;
  set(leagueId: string, season: string, week: number, playerIdsByList: Record<string, string[]>): Promise<void>;
}

// A day longer than the rankings entry, so a page that finds rankings always finds the order too.
const PLAYER_ORDER_TTL_SECONDS = 8 * 24 * 60 * 60;
const CACHE_SHAPE_VERSION = "v1";
// Every list goes in one Redis request, so this also keeps a refresh within its command limit.
const PLAYER_IDS_PER_WRITE = 10_000;

function playerOrderKey(leagueId: string, season: string, week: number, listName: string): string {
  return `player-order:${CACHE_SHAPE_VERSION}:${leagueId}:${season}:${week}:${listName}`;
}

export function createUpstashLeaguePlayerOrderCache(): LeaguePlayerOrderCache {
  const redis = getRedis();

  return {
    async getPage(leagueId, season, week, listName, offset, limit) {
      const key = playerOrderKey(leagueId, season, week, listName);
      const [storedPlayerIds, totalCount] = await redis
        .pipeline()
        .lrange(key, offset, offset + limit - 1)
        .llen(key)
        .exec<[(string | number)[], number]>();
      // The client reads numeric-looking IDs back as numbers.
      return { playerIds: storedPlayerIds.map(String), totalCount };
    },

    async set(leagueId, season, week, playerIdsByList) {
      // One transaction, so a page being read mid-refresh never sees a half-written list.
      const transaction = redis.multi();
      for (const [listName, playerIds] of Object.entries(playerIdsByList)) {
        const key = playerOrderKey(leagueId, season, week, listName);
        transaction.del(key);
        for (let batchStart = 0; batchStart < playerIds.length; batchStart += PLAYER_IDS_PER_WRITE) {
          transaction.rpush(key, ...playerIds.slice(batchStart, batchStart + PLAYER_IDS_PER_WRITE));
        }
        transaction.expire(key, PLAYER_ORDER_TTL_SECONDS);
      }
      await transaction.exec();
    },
  };
}
