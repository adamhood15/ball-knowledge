import { describe, expect, it, vi } from "vitest";
import weekSixFixture from "./__fixtures__/projections-week6.json";
import { SleeperProjectionsProvider } from "@/lib/projections/sleeper/SleeperProjectionsProvider";

function fakeFetch(response: unknown) {
  return vi.fn(async () => ({
    ok: true,
    status: 200,
    json: async () => response,
  })) as unknown as typeof fetch;
}

describe("SleeperProjectionsProvider", () => {
  it("requests the given season and week with no API key required", async () => {
    const fetchImpl = fakeFetch(weekSixFixture);
    const provider = new SleeperProjectionsProvider(fetchImpl);

    await provider.getWeeklyProjections("2026", 6);

    expect(fetchImpl).toHaveBeenCalledWith(
      "https://api.sleeper.app/projections/nfl/2026/6?season_type=regular",
    );
  });

  it("returns one projection per fantasy-relevant player, excluding IDP positions", async () => {
    const fetchImpl = fakeFetch(weekSixFixture);
    const provider = new SleeperProjectionsProvider(fetchImpl);

    const projections = await provider.getWeeklyProjections("2026", 6);

    expect(projections).toHaveLength(5);
    expect(projections.some((p) => p.position === "LB")).toBe(false);
  });

  it("maps a player's raw weekly stats into the canonical stat-line keys", async () => {
    const fetchImpl = fakeFetch(weekSixFixture);
    const provider = new SleeperProjectionsProvider(fetchImpl);

    const projections = await provider.getWeeklyProjections("2026", 6);
    const qb = projections.find((p) => p.externalPlayerId === "4046")!;

    expect(qb.position).toBe("QB");
    expect(qb.nflTeam).toBe("BUF");
    expect(qb.week).toBe(6);
    expect(qb.statLine).toEqual({
      pass_yd: 250.5,
      pass_td: 1.8,
      pass_int: 0.6,
      rush_yd: 20.1,
      rush_td: 0.2,
      fum_lost: 0.1,
      rec: 0,
      rec_yd: 0,
      rec_td: 0,
    });
  });

  it("builds a player's display name from first and last name", async () => {
    const fetchImpl = fakeFetch(weekSixFixture);
    const provider = new SleeperProjectionsProvider(fetchImpl);

    const projections = await provider.getWeeklyProjections("2026", 6);
    const rb = projections.find((p) => p.externalPlayerId === "7564")!;

    expect(rb.name).toBe("Test RunningBack");
  });

  it("keeps Sleeper's own DEF position code as-is (no translation needed)", async () => {
    const fetchImpl = fakeFetch(weekSixFixture);
    const provider = new SleeperProjectionsProvider(fetchImpl);

    const projections = await provider.getWeeklyProjections("2026", 6);
    const def = projections.find((p) => p.externalPlayerId === "SEA")!;

    expect(def.position).toBe("DEF");
  });

  it("marks a player with an IR injury status as OUT risk", async () => {
    const fetchImpl = fakeFetch(weekSixFixture);
    const provider = new SleeperProjectionsProvider(fetchImpl);

    const projections = await provider.getWeeklyProjections("2026", 6);
    const wr = projections.find((p) => p.externalPlayerId === "9509")!;

    expect(wr.injuryRisk).toBe("OUT");
  });

  it("marks a player with a Questionable injury status as QUESTIONABLE risk", async () => {
    const fetchImpl = fakeFetch(weekSixFixture);
    const provider = new SleeperProjectionsProvider(fetchImpl);

    const projections = await provider.getWeeklyProjections("2026", 6);
    const rb = projections.find((p) => p.externalPlayerId === "7564")!;

    expect(rb.injuryRisk).toBe("QUESTIONABLE");
  });

  it("marks a player with no injury status as HEALTHY", async () => {
    const fetchImpl = fakeFetch(weekSixFixture);
    const provider = new SleeperProjectionsProvider(fetchImpl);

    const projections = await provider.getWeeklyProjections("2026", 6);
    const qb = projections.find((p) => p.externalPlayerId === "4046")!;

    expect(qb.injuryRisk).toBe("HEALTHY");
  });

  it("gives every projection a variance in [0, 1]", async () => {
    const fetchImpl = fakeFetch(weekSixFixture);
    const provider = new SleeperProjectionsProvider(fetchImpl);

    const projections = await provider.getWeeklyProjections("2026", 6);

    for (const projection of projections) {
      expect(projection.variance).toBeGreaterThanOrEqual(0);
      expect(projection.variance).toBeLessThanOrEqual(1);
    }
  });

  it("throws a descriptive error when Sleeper responds with a non-OK status", async () => {
    const fetchImpl = vi.fn(async () => ({ ok: false, status: 503 })) as unknown as typeof fetch;
    const provider = new SleeperProjectionsProvider(fetchImpl);

    await expect(provider.getWeeklyProjections("2026", 6)).rejects.toThrow(/Sleeper .* request failed/);
  });
});
