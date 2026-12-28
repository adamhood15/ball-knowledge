import { describe, expect, it } from "vitest";
import { toFantasyPosition } from "@/lib/leagueSettings/fantasyPositions";

describe("toFantasyPosition", () => {
  it("keeps standard offensive positions, kicker and team defense as-is", () => {
    for (const position of ["QB", "RB", "WR", "TE", "K", "DEF"]) {
      expect(toFantasyPosition(position)).toBe(position);
    }
  });

  it("groups Sleeper's detailed defensive line positions into DL, the slot leagues use", () => {
    for (const position of ["DL", "DE", "DT", "NT"]) {
      expect(toFantasyPosition(position)).toBe("DL");
    }
  });

  it("groups Sleeper's detailed linebacker positions into LB", () => {
    for (const position of ["LB", "OLB", "ILB", "MLB"]) {
      expect(toFantasyPosition(position)).toBe("LB");
    }
  });

  it("groups Sleeper's detailed secondary positions into DB", () => {
    for (const position of ["DB", "CB", "S", "SS", "FS"]) {
      expect(toFantasyPosition(position)).toBe("DB");
    }
  });

  it("returns null for offensive line, special teams and other positions no league starts", () => {
    for (const position of ["G", "T", "C", "OL", "OT", "OG", "LS", "P", "FB", "K/P", "ATH"]) {
      expect(toFantasyPosition(position)).toBeNull();
    }
  });

  it("returns null for a missing position", () => {
    expect(toFantasyPosition(null)).toBeNull();
  });
});
