import { describe, expect, it, vi } from "vitest";
import { createNflStateLookup } from "@/lib/providers/league/sleeper/nflState";

const respondWith = (body: unknown, status = 200) => vi.fn(async () => Response.json(body, { status }));

describe("createNflStateLookup", () => {
  it("gets the season and week from one Sleeper call, however many pages ask", async () => {
    const fetchImpl = respondWith({ league_season: "2026", week: 17 });
    const getNflState = createNflStateLookup({ fetchImpl });

    const states = await Promise.all([getNflState(), getNflState(), getNflState()]);

    expect(states[2]).toEqual({ season: "2026", week: 17 });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(fetchImpl).toHaveBeenCalledWith("https://api.sleeper.app/v1/state/nfl");
  });

  it("accepts week 0, which Sleeper reports in the off-season", async () => {
    expect(await createNflStateLookup({ fetchImpl: respondWith({ league_season: "2027", week: 0 }) })()).toEqual({
      season: "2027",
      week: 0,
    });
  });

  it("fails clearly when Sleeper errors or sends something unexpected, rather than guessing a week", async () => {
    await expect(createNflStateLookup({ fetchImpl: respondWith({}, 500) })()).rejects.toThrow(/status 500/);
    await expect(createNflStateLookup({ fetchImpl: respondWith({ league_season: "2026" }) })()).rejects.toThrow(
      /unexpected/,
    );
  });
});
