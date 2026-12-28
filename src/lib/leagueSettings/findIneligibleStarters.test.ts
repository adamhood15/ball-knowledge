import { describe, expect, it } from "vitest";
import { findIneligibleStarters } from "@/lib/leagueSettings/findIneligibleStarters";

function rosterPlayer(rosterSlot: string | null, eligiblePositions: string[]) {
  return { name: "Test Player", rosterSlot, eligiblePositions };
}

describe("findIneligibleStarters", () => {
  it("finds a player in a slot that accepts none of his positions", () => {
    const quarterbackInFlex = rosterPlayer("FLEX", ["QB"]);

    expect(findIneligibleStarters([rosterPlayer("QB", ["QB"]), quarterbackInFlex])).toEqual([quarterbackInFlex]);
  });

  it("accepts a player when any one of his positions fits the slot", () => {
    expect(
      findIneligibleStarters([
        rosterPlayer("LB", ["DL", "LB"]),
        rosterPlayer("DL", ["DL", "LB"]),
        rosterPlayer("SUPER_FLEX", ["QB"]),
        rosterPlayer("IDP_FLEX", ["DB"]),
      ]),
    ).toEqual([]);
  });

  it("ignores benched and reserve players, who aren't starting", () => {
    expect(
      findIneligibleStarters([rosterPlayer(null, ["QB"]), rosterPlayer("BENCH", ["QB"]), rosterPlayer("IR", ["QB"])]),
    ).toEqual([]);
  });

  it("doesn't judge a slot it doesn't know, or a player whose positions aren't known yet", () => {
    expect(findIneligibleStarters([rosterPlayer("MYSTERY_FLEX", ["QB"]), rosterPlayer("QB", [])])).toEqual([]);
  });
});
