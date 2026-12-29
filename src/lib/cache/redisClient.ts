import { Redis } from "@upstash/redis";
import { countCommands, createRedisCommandBudget } from "@/lib/cache/redisCommandBudget";

export type { Redis };

const BUDGET_KEY_TTL_SECONDS = 2 * 24 * 60 * 60;
// The default of 5 retries can hold a page up for seconds when Redis is unreachable.
const CONNECTION_OPTIONS = { retry: { retries: 1 } };

/** A Redis client that checks every request against the app's command budget before sending it. */
export function createBudgetedRedis(): Redis {
  const bookkeepingRedis = Redis.fromEnv(CONNECTION_OPTIONS);
  const budget = createRedisCommandBudget({
    now: () => new Date(),
    async reserveCommands(day, commandCount) {
      const budgetKey = `redis-commands-used:${day}`;
      const [commandsUsedToday] = await bookkeepingRedis
        .pipeline()
        .incrby(budgetKey, commandCount)
        .expire(budgetKey, BUDGET_KEY_TTL_SECONDS)
        .exec<[number, number]>();
      return commandsUsedToday;
    },
  });

  const redis = Redis.fromEnv(CONNECTION_OPTIONS);
  redis.use(async (request, sendRequest) => {
    await budget.spend(countCommands(request));
    try {
      return await sendRequest(request);
    } catch (error) {
      throw withoutCommandBody(error);
    }
  });
  return redis;
}

/** Upstash's errors repeat the whole command, which for a cache fill is over a megabyte of log. */
function withoutCommandBody(error: unknown): unknown {
  if (!(error instanceof Error) || !error.message.includes(", command was:")) return error;
  return new Error(`Redis request failed: ${error.message.split(", command was:")[0]}`);
}

// Kept on globalThis so reloading code in development doesn't start a new budget block each time.
declare global {
  var budgetedRedisSingleton: Redis | undefined;
}

/** The app's one Redis client. ESLint stops anything else from importing @upstash/redis. */
export function getRedis(): Redis {
  globalThis.budgetedRedisSingleton ??= createBudgetedRedis();
  return globalThis.budgetedRedisSingleton;
}
