import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeUpstashServer } from "@/lib/cache/fakeUpstashServer";
import { LINEUP_SLOTS } from "@/lib/leagueSettings/lineupSlotRegistry";
import { createUpstashLeaguePlayerOrderCache } from "@/lib/leagueSync/positionRankings/leaguePlayerOrderCache";
import { ALL_PLAYERS_LIST } from "@/lib/valuation/positionTiers/leaguePositionRankings";

// More than Sleeper returned for one real week of 2026.
const LONGEST_LIST_LENGTH = 8000;

describe("createUpstashLeaguePlayerOrderCache", () => {
  beforeEach(() => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://fake.upstash.io");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "fake-token");
    vi.stubGlobal("fetch", createFakeUpstashServer().fetch);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("can store every list a league could have without going over the limit for one request", async () => {
    const longestList = Array.from({ length: LONGEST_LIST_LENGTH }, (_, index) => String(index));
    const listNames = [
      ALL_PLAYERS_LIST,
      ...LINEUP_SLOTS.filter((lineupSlot) => lineupSlot.kind !== "reserve").map((lineupSlot) => lineupSlot.name),
    ];
    const cache = createUpstashLeaguePlayerOrderCache();

    await cache.set("league-1", "2026", 17, Object.fromEntries(listNames.map((listName) => [listName, longestList])));

    expect(await cache.getPage("league-1", "2026", 17, "IDP_FLEX", 50, 2)).toEqual({
      playerIds: ["50", "51"],
      totalCount: LONGEST_LIST_LENGTH,
    });
  });
});
