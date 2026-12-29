import { describe, expect, it, vi } from "vitest";
import {
  DAILY_COMMAND_LIMIT,
  MAX_COMMANDS_PER_REQUEST,
  RedisBudgetExceededError,
  RedisRequestTooLargeError,
  countCommands,
  createRedisCommandBudget,
} from "@/lib/cache/redisCommandBudget";

const UPSTASH_MONTHLY_LIMIT = 500_000;

/** The counter every server shares, standing in for the one kept in Redis. */
function sharedCounter() {
  const usedByDay = new Map<string, number>();
  const reserveCommands = vi.fn(async (day: string, commandCount: number) => {
    usedByDay.set(day, (usedByDay.get(day) ?? 0) + commandCount);
    return usedByDay.get(day)!;
  });
  return { usedByDay, reserveCommands };
}

async function spendUntilRefused(budget: { spend(commandCount: number): Promise<void> }, commandsEach: number) {
  let spent = 0;
  try {
    for (;;) {
      await budget.spend(commandsEach);
      spent += commandsEach;
    }
  } catch (error) {
    expect(error).toBeInstanceOf(RedisBudgetExceededError);
  }
  return spent;
}

describe("createRedisCommandBudget", () => {
  it("leaves the monthly plan unspent even if every day of a 31-day month hits the limit", () => {
    expect(DAILY_COMMAND_LIMIT * 31).toBeLessThan(UPSTASH_MONTHLY_LIMIT);
  });

  it("refuses to go past the daily limit, however many servers share it", async () => {
    const { reserveCommands } = sharedCounter();
    const servers = [1, 2, 3].map(() => createRedisCommandBudget({ reserveCommands, now: () => new Date("2026-12-29T12:00Z") }));

    const spentByServer = await Promise.all(servers.map((server) => spendUntilRefused(server, 7)));

    const totalSpent = spentByServer.reduce((total, spent) => total + spent, 0);
    expect(totalSpent).toBeLessThanOrEqual(DAILY_COMMAND_LIMIT);
    expect(totalSpent).toBeGreaterThan(DAILY_COMMAND_LIMIT * 0.9);
  });

  it("stops asking the shared counter once the day's limit is spent", async () => {
    const { reserveCommands } = sharedCounter();
    const budget = createRedisCommandBudget({ reserveCommands, now: () => new Date("2026-12-29T12:00Z") });
    await spendUntilRefused(budget, 50);
    reserveCommands.mockClear();

    await expect(budget.spend(1)).rejects.toBeInstanceOf(RedisBudgetExceededError);
    expect(reserveCommands).not.toHaveBeenCalled();
  });

  it("starts again the next day", async () => {
    let now = new Date("2026-12-29T23:59Z");
    const budget = createRedisCommandBudget({ reserveCommands: sharedCounter().reserveCommands, now: () => now });
    await spendUntilRefused(budget, 50);

    now = new Date("2026-12-30T00:00Z");
    await expect(budget.spend(1)).resolves.toBeUndefined();
  });

  it("reserves in blocks, so keeping count costs almost nothing", async () => {
    const { reserveCommands } = sharedCounter();
    const budget = createRedisCommandBudget({ reserveCommands, now: () => new Date("2026-12-29T12:00Z") });

    await Promise.all(Array.from({ length: 50 }, () => budget.spend(1)));

    expect(reserveCommands).toHaveBeenCalledTimes(1);
  });

  it("refuses one request with too many commands, before it's sent", async () => {
    const { reserveCommands } = sharedCounter();
    const budget = createRedisCommandBudget({ reserveCommands, now: () => new Date() });

    await expect(budget.spend(MAX_COMMANDS_PER_REQUEST + 1)).rejects.toBeInstanceOf(RedisRequestTooLargeError);
    expect(reserveCommands).not.toHaveBeenCalled();
  });
});

describe("countCommands", () => {
  it("counts a batch by the commands inside it, plus the two that open and close a transaction", () => {
    expect(countCommands({ body: ["get", "key"] })).toBe(1);
    expect(countCommands({ path: ["pipeline"], body: [["get", "a"], ["get", "b"]] })).toBe(2);
    expect(countCommands({ path: ["multi-exec"], body: [["get", "a"], ["get", "b"]] })).toBe(4);
  });
});
