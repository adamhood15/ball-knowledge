import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readRosterSnapshotPlayers } from "@/lib/leagueSync/rosterSnapshot";

describe("readRosterSnapshotPlayers", () => {
  beforeEach(() => void vi.spyOn(console, "warn").mockImplementation(() => {}));
  afterEach(() => vi.restoreAllMocks());

  it("reads a stored roster's players without logging", () => {
    const storedPlayers = [
      { canonicalPlayerId: "1", rosterSlot: "QB" },
      { canonicalPlayerId: "2", rosterSlot: null },
    ];

    expect(readRosterSnapshotPlayers(storedPlayers)).toEqual(storedPlayers);
    expect(console.warn).not.toHaveBeenCalled();
  });

  it.each([null, "not a list", { canonicalPlayerId: "1" }])("treats %j as an empty roster and logs it", (storedPlayers) => {
    expect(readRosterSnapshotPlayers(storedPlayers)).toEqual([]);
    expect(console.warn).toHaveBeenCalledTimes(1);
  });

  it("skips entries without a player ID, logging how many, and keeps the rest", () => {
    expect(readRosterSnapshotPlayers([null, { rosterSlot: "RB" }, { canonicalPlayerId: "3", rosterSlot: "WR" }])).toEqual([
      { canonicalPlayerId: "3", rosterSlot: "WR" },
    ]);
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining("2 "));
  });

  it("keeps a player whose slot is missing or malformed, with the slot unknown", () => {
    expect(readRosterSnapshotPlayers([{ canonicalPlayerId: "1" }, { canonicalPlayerId: "2", rosterSlot: 5 }])).toEqual([
      { canonicalPlayerId: "1", rosterSlot: null },
      { canonicalPlayerId: "2", rosterSlot: null },
    ]);
  });
});
