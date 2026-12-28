import { describe, expect, it } from "vitest";
import {
  compareLineupSlots,
  FANTASY_POSITIONS,
  FLEX_LINEUP_SLOTS,
  getLineupSlotDefinition,
  isStartingSlot,
  LINEUP_SLOTS,
  lineupSlotLabel,
} from "@/lib/leagueSettings/lineupSlotRegistry";

describe("FANTASY_POSITIONS", () => {
  it("lists every position the app tracks, in display order", () => {
    expect(FANTASY_POSITIONS).toEqual(["QB", "RB", "WR", "TE", "K", "DEF", "DL", "LB", "DB"]);
  });
});

describe("LINEUP_SLOTS", () => {
  it("covers every lineup slot type platforms use, in display order with reserve slots last", () => {
    expect(LINEUP_SLOTS.map((lineupSlot) => lineupSlot.name)).toEqual([
      "QB",
      "RB",
      "WR",
      "TE",
      "WRRB_FLEX",
      "REC_FLEX",
      "FLEX",
      "SUPER_FLEX",
      "K",
      "DEF",
      "DL",
      "LB",
      "DB",
      "IDP_FLEX",
      "BENCH",
      "IR",
      "TAXI",
    ]);
  });

  it("gives every position a dedicated slot that accepts only that position", () => {
    for (const position of FANTASY_POSITIONS) {
      expect(getLineupSlotDefinition(position)).toMatchObject({ kind: "position", eligiblePositions: [position] });
    }
  });

  it.each([
    ["WRRB_FLEX", ["RB", "WR"]],
    ["REC_FLEX", ["WR", "TE"]],
    ["FLEX", ["RB", "WR", "TE"]],
    ["SUPER_FLEX", ["QB", "RB", "WR", "TE"]],
    ["IDP_FLEX", ["DL", "LB", "DB"]],
  ])("lets %s accept %j", (flexSlotName, eligiblePositions) => {
    expect(getLineupSlotDefinition(flexSlotName)).toMatchObject({ kind: "flex", eligiblePositions });
  });
});

describe("FLEX_LINEUP_SLOTS", () => {
  it("holds exactly the slots that accept more than one position", () => {
    expect(FLEX_LINEUP_SLOTS.map((flexSlot) => flexSlot.name)).toEqual([
      "WRRB_FLEX",
      "REC_FLEX",
      "FLEX",
      "SUPER_FLEX",
      "IDP_FLEX",
    ]);
  });
});

describe("getLineupSlotDefinition", () => {
  it("returns null for a slot name the registry doesn't know, instead of guessing", () => {
    expect(getLineupSlotDefinition("MYSTERY_FLEX")).toBeNull();
    // The app's former spelling: SUPER_FLEX is the only accepted name.
    expect(getLineupSlotDefinition("SUPERFLEX")).toBeNull();
  });

  it("isn't fooled by names inherited from Object.prototype", () => {
    expect(getLineupSlotDefinition("constructor")).toBeNull();
  });
});

describe("isStartingSlot", () => {
  it("is true for position and flex slots, and false for reserve and unknown ones", () => {
    expect(["QB", "FLEX", "IDP_FLEX"].map(isStartingSlot)).toEqual([true, true, true]);
    expect(["BENCH", "IR", "TAXI", "MYSTERY_FLEX"].map(isStartingSlot)).toEqual([false, false, false, false]);
  });
});

describe("lineupSlotLabel", () => {
  it("gives slots a readable label", () => {
    expect(lineupSlotLabel("QB")).toBe("QB");
    expect(lineupSlotLabel("SUPER_FLEX")).toBe("Superflex");
    expect(lineupSlotLabel("BENCH")).toBe("Bench");
  });

  it("shows an unknown slot under its own raw name", () => {
    expect(lineupSlotLabel("MYSTERY_FLEX")).toBe("MYSTERY_FLEX");
  });
});

describe("compareLineupSlots", () => {
  it("sorts into lineup order, with unknown slots between the starters and the bench", () => {
    const sortedSlotNames = ["TAXI", "BENCH", "MYSTERY_FLEX", "IDP_FLEX", "SUPER_FLEX", "QB"].sort(compareLineupSlots);

    expect(sortedSlotNames).toEqual(["QB", "SUPER_FLEX", "IDP_FLEX", "MYSTERY_FLEX", "BENCH", "TAXI"]);
  });
});
