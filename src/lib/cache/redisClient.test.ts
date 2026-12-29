import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeUpstashServer } from "@/lib/cache/fakeUpstashServer";
import { createBudgetedRedis } from "@/lib/cache/redisClient";
import {
  DAILY_COMMAND_LIMIT,
  MAX_COMMANDS_PER_REQUEST,
  RESERVATION_COST,
  RedisBudgetExceededError,
} from "@/lib/cache/redisCommandBudget";

describe("createBudgetedRedis", () => {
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

  it("never sends more than the daily limit, counting its own bookkeeping", async () => {
    const redis = createBudgetedRedis();
    let failure: unknown;
    try {
      for (;;) {
        const pipeline = redis.pipeline();
        for (let index = 0; index < MAX_COMMANDS_PER_REQUEST; index += 1) pipeline.get("key");
        await pipeline.exec();
      }
    } catch (error) {
      failure = error;
    }

    expect(failure).toBeInstanceOf(RedisBudgetExceededError);
    // The reservation that finds the day spent is the only thing that can go over.
    expect(server.commands.length).toBeLessThanOrEqual(DAILY_COMMAND_LIMIT + RESERVATION_COST);
  });

  it("refuses the one-write-per-player pattern that used up the plan, sending nothing", async () => {
    const pipeline = createBudgetedRedis().pipeline();
    for (let playerId = 0; playerId < 300; playerId += 1) pipeline.set(`player:${playerId}`, "projection");

    await expect(pipeline.exec()).rejects.toThrow(/300 commands/);
    expect(server.commands).toEqual([]);
  });

  it("reports a refused request without repeating everything it was trying to store", async () => {
    vi.stubGlobal("fetch", async () => Response.json({ error: "ERR max requests limit exceeded" }, { status: 400 }));

    const failure = await createBudgetedRedis()
      .set("key", "x".repeat(10_000))
      .catch((error: Error) => error);

    expect(String(failure)).toContain("max requests limit exceeded");
    expect(String(failure).length).toBeLessThan(500);
  });
});
