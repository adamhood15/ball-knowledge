import { describe, expect, it } from "vitest";
import { countLineupSlots } from "@/lib/leagueSettings/countLineupSlots";

describe("countLineupSlots", () => {
  it("tallies a standard single-QB roster's slot list", () => {
    const rosterConstruction = countLineupSlots([
      "QB",
      "RB",
      "RB",
      "WR",
      "WR",
      "TE",
      "FLEX",
      "K",
      "DEF",
      "BENCH",
      "BENCH",
      "BENCH",
    ]);

    expect(rosterConstruction).toEqual({
      QB: 1,
      RB: 2,
      WR: 2,
      TE: 1,
      FLEX: 1,
      K: 1,
      DEF: 1,
      BENCH: 3,
    });
  });

  it("counts multiple FLEX slots for a double-flex league", () => {
    const rosterConstruction = countLineupSlots([
      "QB",
      "RB",
      "RB",
      "WR",
      "WR",
      "TE",
      "FLEX",
      "FLEX",
      "FLEX",
      "K",
      "DEF",
      "BENCH",
      "BENCH",
    ]);

    expect(rosterConstruction.FLEX).toBe(3);
  });

  it("counts multiple QB slots for a two-QB/superflex league", () => {
    const rosterConstruction = countLineupSlots([
      "QB",
      "QB",
      "RB",
      "RB",
      "WR",
      "WR",
      "TE",
      "SUPER_FLEX",
      "BENCH",
      "BENCH",
    ]);

    expect(rosterConstruction.QB).toBe(2);
    expect(rosterConstruction.SUPER_FLEX).toBe(1);
  });
});
