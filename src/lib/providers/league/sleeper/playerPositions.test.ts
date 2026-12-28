import { describe, expect, it } from "vitest";
import { readPlatformPlayerPositions } from "@/lib/providers/league/sleeper/playerPositions";

describe("readPlatformPlayerPositions", () => {
  it.each(["QB", "RB", "WR", "TE", "K", "DEF"])("keeps %s as-is", (position) => {
    expect(readPlatformPlayerPositions({ position, fantasy_positions: [position] })).toEqual({
      position,
      eligiblePositions: [position],
    });
  });

  it("makes a fullback a running back, as Sleeper does (Kyle Juszczyk)", () => {
    expect(readPlatformPlayerPositions({ position: "FB", fantasy_positions: ["RB"] })).toEqual({
      position: "RB",
      eligiblePositions: ["RB"],
    });
  });

  it("keeps every position a player can start at, with his listed position as the main one", () => {
    // Danielle Hunter (DE) and Nolan Smith Jr. (LB) are both eligible at DL and LB.
    expect(readPlatformPlayerPositions({ position: "DE", fantasy_positions: ["DL", "LB"] })).toEqual({
      position: "DL",
      eligiblePositions: ["DL", "LB"],
    });
    expect(readPlatformPlayerPositions({ position: "LB", fantasy_positions: ["DL", "LB"] })).toEqual({
      position: "LB",
      eligiblePositions: ["DL", "LB"],
    });
  });

  it("uses an eligible position when Sleeper doesn't let him start at his listed one", () => {
    // Velus Jones Jr. is listed as a WR but can only start at RB.
    expect(readPlatformPlayerPositions({ position: "WR", fantasy_positions: ["RB"] })).toEqual({
      position: "RB",
      eligiblePositions: ["RB"],
    });
  });

  it("ignores positions no league starts, and lists eligible positions in the app's order", () => {
    expect(readPlatformPlayerPositions({ position: "DE", fantasy_positions: ["LEO", "LB", "DL"] })).toEqual({
      position: "DL",
      eligiblePositions: ["DL", "LB"],
    });
  });

  it.each([
    ["DL", ["DL", "DE", "DT", "NT"]],
    ["LB", ["LB", "OLB", "ILB", "MLB"]],
    ["DB", ["DB", "CB", "S", "SS", "FS"]],
  ])("falls back to the %s group for a defender with no fantasy_positions", (positionGroup, listedPositions) => {
    for (const position of listedPositions) {
      for (const fantasyPositions of [null, undefined, []]) {
        expect(readPlatformPlayerPositions({ position, fantasy_positions: fantasyPositions })).toEqual({
          position: positionGroup,
          eligiblePositions: [positionGroup],
        });
      }
    }
  });

  it("returns null for players no league starts", () => {
    expect(readPlatformPlayerPositions({ position: "G", fantasy_positions: ["OG", "OL"] })).toBeNull();
    expect(readPlatformPlayerPositions({ position: "P", fantasy_positions: ["K/P"] })).toBeNull();
    expect(readPlatformPlayerPositions({ position: "LS", fantasy_positions: null })).toBeNull();
    expect(readPlatformPlayerPositions({ position: null, fantasy_positions: null })).toBeNull();
  });
});
