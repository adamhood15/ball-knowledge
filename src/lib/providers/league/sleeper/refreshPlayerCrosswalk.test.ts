import { describe, expect, it, vi } from "vitest";
import playersSubsetFixture from "./__fixtures__/players-subset.json";
import {
  ensurePlayersResolvable,
  refreshSleeperPlayerCrosswalkIfStale,
} from "@/lib/providers/league/sleeper/refreshPlayerCrosswalk";
import type { PlayerCrosswalkClock } from "@/lib/providers/league/sleeper/playerCrosswalkClock";

function fakeClock(lastRefreshedAt: Date | null): PlayerCrosswalkClock & { setLastRefreshedAtCalls: Date[] } {
  const setLastRefreshedAtCalls: Date[] = [];
  return {
    setLastRefreshedAtCalls,
    async getLastRefreshedAt() {
      return lastRefreshedAt;
    },
    async setLastRefreshedAt(at: Date) {
      setLastRefreshedAtCalls.push(at);
    },
  };
}

function fakeFetch() {
  return vi.fn(async () => ({
    ok: true,
    status: 200,
    json: async () => playersSubsetFixture,
  })) as unknown as typeof fetch;
}

function fakePlayerUpsertClient(existingCanonicalIds: string[] = []) {
  const upsertCalls: unknown[] = [];
  return {
    upsertCalls,
    player: {
      async upsert(args: unknown) {
        upsertCalls.push(args);
      },
      async findMany({ where }: { where: { canonicalId: { in: string[] } } }) {
        return where.canonicalId.in
          .filter((id) => existingCanonicalIds.includes(id))
          .map((canonicalId) => ({ canonicalId }));
      },
    },
  };
}

describe("refreshSleeperPlayerCrosswalkIfStale", () => {
  it("skips the network call and upserts when the crosswalk is not stale", async () => {
    const clock = fakeClock(new Date());
    const fetchImpl = fakeFetch();
    const prisma = fakePlayerUpsertClient();

    const result = await refreshSleeperPlayerCrosswalkIfStale({
      clock,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      prisma: prisma as any,
      fetchImpl,
      now: new Date(),
    });

    expect(result.refreshed).toBe(false);
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(prisma.upsertCalls).toHaveLength(0);
  });

  it("fetches and upserts every fantasy-relevant player when the crosswalk is stale, then updates the clock", async () => {
    const clock = fakeClock(null);
    const fetchImpl = fakeFetch();
    const prisma = fakePlayerUpsertClient();
    const now = new Date("2026-07-13T12:00:00Z");

    const result = await refreshSleeperPlayerCrosswalkIfStale({
      clock,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      prisma: prisma as any,
      fetchImpl,
      now,
    });

    expect(result.refreshed).toBe(true);
    expect(fetchImpl).toHaveBeenCalledWith("https://api.sleeper.app/v1/players/nfl");
    expect(prisma.upsertCalls.length).toBe(result.playersUpserted);
    expect(prisma.upsertCalls.length).toBeGreaterThan(0);
    expect(clock.setLastRefreshedAtCalls).toEqual([now]);
  });

  it("excludes offensive line and special teams, which no league starts, even though Sleeper reports them", async () => {
    const clock = fakeClock(null);
    const fetchImpl = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        "1": { player_id: "1", full_name: "Some Guard", position: "G", team: "KC" },
        "2": { player_id: "2", full_name: "Some Punter", position: "P", team: "KC" },
        "3": { player_id: "3", full_name: "Some Quarterback", position: "QB", team: "KC" },
      }),
    })) as unknown as typeof fetch;
    const prisma = fakePlayerUpsertClient();

    const result = await refreshSleeperPlayerCrosswalkIfStale({
      clock,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      prisma: prisma as any,
      fetchImpl,
      now: new Date(),
    });

    expect(result.playersUpserted).toBe(1);
    expect((prisma.upsertCalls[0] as { where: { canonicalId: string } }).where.canonicalId).toBe("3");
  });

  it("stores individual defensive players under the DL/LB/DB group their league slot uses, not Sleeper's detailed position", async () => {
    const clock = fakeClock(null);
    const fetchImpl = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        "4135": { player_id: "4135", full_name: "Trey Hendrickson", position: "DE", team: "BAL" },
        "8267": { player_id: "8267", full_name: "Nakobe Dean", position: "LB", team: "LV" },
        "8339": { player_id: "8339", full_name: "Kyle Hamilton", position: "S", team: "BAL" },
      }),
    })) as unknown as typeof fetch;
    const prisma = fakePlayerUpsertClient();

    await refreshSleeperPlayerCrosswalkIfStale({
      clock,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      prisma: prisma as any,
      fetchImpl,
      now: new Date(),
    });

    const storedPositionByPlayerId = Object.fromEntries(
      (prisma.upsertCalls as { where: { canonicalId: string }; create: { position: string }; update: { position: string } }[]).map(
        (upsertCall) => [upsertCall.where.canonicalId, [upsertCall.create.position, upsertCall.update.position]],
      ),
    );
    expect(storedPositionByPlayerId).toEqual({
      "4135": ["DL", "DL"],
      "8267": ["LB", "LB"],
      "8339": ["DB", "DB"],
    });
  });

  it("stores every position a player can start at, and includes fullbacks as running backs", async () => {
    const fetchImpl = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        "1": { player_id: "1", full_name: "Kyle Juszczyk", position: "FB", fantasy_positions: ["RB"], team: "SF" },
        "2": { player_id: "2", full_name: "Danielle Hunter", position: "DE", fantasy_positions: ["DL", "LB"], team: "HOU" },
      }),
    })) as unknown as typeof fetch;
    const prisma = fakePlayerUpsertClient();

    await refreshSleeperPlayerCrosswalkIfStale({
      clock: fakeClock(null),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      prisma: prisma as any,
      fetchImpl,
      now: new Date(),
    });

    const [fullbackUpsert, defenderUpsert] = prisma.upsertCalls as { create: object; update: object }[];
    for (const written of [fullbackUpsert!.create, fullbackUpsert!.update]) {
      expect(written).toMatchObject({ position: "RB", eligiblePositions: ["RB"] });
    }
    for (const written of [defenderUpsert!.create, defenderUpsert!.update]) {
      expect(written).toMatchObject({ position: "DL", eligiblePositions: ["DL", "LB"] });
    }
  });

  it("captures Sleeper's real active/inactive status instead of always defaulting to active", async () => {
    const clock = fakeClock(null);
    const fetchImpl = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        "1": { player_id: "1", full_name: "Retired QB", position: "QB", team: null, active: false },
        "2": { player_id: "2", full_name: "Current QB", position: "QB", team: "KC", active: true },
      }),
    })) as unknown as typeof fetch;
    const prisma = fakePlayerUpsertClient();

    await refreshSleeperPlayerCrosswalkIfStale({
      clock,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      prisma: prisma as any,
      fetchImpl,
      now: new Date(),
    });

    const calls = prisma.upsertCalls as { where: { canonicalId: string }; create: { active: boolean } }[];
    expect(calls.find((call) => call.where.canonicalId === "1")?.create.active).toBe(false);
    expect(calls.find((call) => call.where.canonicalId === "2")?.create.active).toBe(true);
  });

  it("stores each player's current Sleeper injury designation, and null when they're healthy", async () => {
    const clock = fakeClock(null);
    const fetchImpl = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        "1": { player_id: "1", full_name: "Hurt WR", position: "WR", team: "KC", injury_status: "Questionable" },
        "2": { player_id: "2", full_name: "Healthy WR", position: "WR", team: "KC", injury_status: null },
      }),
    })) as unknown as typeof fetch;
    const prisma = fakePlayerUpsertClient();

    await refreshSleeperPlayerCrosswalkIfStale({
      clock,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      prisma: prisma as any,
      fetchImpl,
      now: new Date(),
    });

    const calls = prisma.upsertCalls as { where: { canonicalId: string }; create: { injuryStatus: string | null }; update: { injuryStatus: string | null } }[];
    expect(calls.find((call) => call.where.canonicalId === "1")?.create.injuryStatus).toBe("Questionable");
    expect(calls.find((call) => call.where.canonicalId === "1")?.update.injuryStatus).toBe("Questionable");
    expect(calls.find((call) => call.where.canonicalId === "2")?.create.injuryStatus).toBeNull();
  });

  it("sets each player's bye week from their team's 2026 schedule, and null when the team is unknown", async () => {
    const clock = fakeClock(null);
    const fetchImpl = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        "1": { player_id: "1", full_name: "Chiefs QB", position: "QB", team: "KC" },
        "2": { player_id: "2", full_name: "Teamless QB", position: "QB", team: null },
      }),
    })) as unknown as typeof fetch;
    const prisma = fakePlayerUpsertClient();

    await refreshSleeperPlayerCrosswalkIfStale({
      clock,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      prisma: prisma as any,
      fetchImpl,
      now: new Date(),
    });

    const calls = prisma.upsertCalls as { where: { canonicalId: string }; create: { byeWeek: number | null } }[];
    expect(calls.find((call) => call.where.canonicalId === "1")?.create.byeWeek).toBe(5);
    expect(calls.find((call) => call.where.canonicalId === "2")?.create.byeWeek).toBeNull();
  });
});

describe("ensurePlayersResolvable", () => {
  it("does nothing when every requested player is already crosswalked", async () => {
    const fetchImpl = fakeFetch();
    const prisma = fakePlayerUpsertClient(["100", "200"]);

    await ensurePlayersResolvable({
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      prisma: prisma as any,
      canonicalPlayerIds: ["100", "200"],
      fetchImpl,
    });

    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("does nothing when given an empty list of player IDs", async () => {
    const fetchImpl = fakeFetch();
    const prisma = fakePlayerUpsertClient();

    await ensurePlayersResolvable({
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      prisma: prisma as any,
      canonicalPlayerIds: [],
      fetchImpl,
    });

    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("fetches and upserts only the specific players missing from the crosswalk, not the entire player list", async () => {
    const fetchImpl = fakeFetch();
    const prisma = fakePlayerUpsertClient(["100"]); // only "421" (from the fixture) is missing

    await ensurePlayersResolvable({
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      prisma: prisma as any,
      canonicalPlayerIds: ["100", "421"],
      fetchImpl,
    });

    expect(fetchImpl).toHaveBeenCalledWith("https://api.sleeper.app/v1/players/nfl");
    // The fixture has 251 fantasy-relevant players — only the one actually missing should be
    // upserted, not the whole list, or this path is exactly as slow as the routine full refresh.
    expect(prisma.upsertCalls).toHaveLength(1);
    expect((prisma.upsertCalls[0] as { where: { canonicalId: string } }).where.canonicalId).toBe("421");
  });
});
