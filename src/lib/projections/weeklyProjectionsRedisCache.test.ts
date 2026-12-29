import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeUpstashServer } from "@/lib/cache/fakeUpstashServer";
import { createBudgetedRedis } from "@/lib/cache/redisClient";
import type { WeeklyPlayerProjection } from "@/lib/projections/ProjectionsProvider";
import { createUpstashWeeklyProjectionsCache } from "@/lib/projections/weeklyProjectionsRedisCache";

// How many players Sleeper returned for one real week of 2026.
const PLAYERS_IN_A_REAL_WEEK = 7661;

const projection = (externalPlayerId: string): WeeklyPlayerProjection => ({
  externalPlayerId,
  name: `Player ${externalPlayerId}`,
  position: "WR",
  eligiblePositions: ["WR"],
  nflTeam: "SF",
  season: "2026",
  week: 17,
  statLine: { rec: 5, rec_yd: 60.5 },
  injuryRisk: "HEALTHY",
  variance: 0.25,
});

describe("createUpstashWeeklyProjectionsCache", () => {
  let server: ReturnType<typeof createFakeUpstashServer>;

  beforeEach(() => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://fake.upstash.io");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "fake-token");
    server = createFakeUpstashServer();
    vi.stubGlobal("fetch", server.fetch);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  const createCache = () => createUpstashWeeklyProjectionsCache(createBudgetedRedis());

  it("stores a whole real week in a handful of commands, not one per player", async () => {
    const week = Array.from({ length: PLAYERS_IN_A_REAL_WEEK }, (_, index) => projection(String(index)));

    await createCache().populateWeek("2026", 17, week);

    expect(server.commands.length).toBeLessThan(20);
  });

  it("reads back just the requested players, in one command, leaving out any without a projection", async () => {
    const cache = createCache();
    await cache.populateWeek("2026", 17, ["1", "2", "SF"].map(projection));
    server.commands.length = 0;

    const found = await cache.getPlayersIfPopulated("2026", 17, ["1", "SF", "not-projected"]);

    expect(found).toEqual(new Map([["1", projection("1")], ["SF", projection("SF")]]));
    expect(server.commands).toHaveLength(1);
  });

  it("tells a week that was never stored (null) apart from one without the requested players (empty)", async () => {
    const cache = createCache();
    expect(await cache.getPlayersIfPopulated("2026", 17, ["1"])).toBeNull();

    await cache.populateWeek("2026", 17, [projection("2")]);
    expect(await cache.getPlayersIfPopulated("2026", 17, ["1"])).toEqual(new Map());
    expect(await cache.getPlayersIfPopulated("2026", 18, ["2"])).toBeNull();
  });
});
