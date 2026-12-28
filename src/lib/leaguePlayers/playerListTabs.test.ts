import { describe, expect, it } from "vitest";
import { getPlayerListTabs, selectPlayerListTab } from "@/lib/leaguePlayers/playerListTabs";

function tabNames(rosterConstruction: Record<string, number>) {
  return getPlayerListTabs(rosterConstruction).map((tab) => tab.name);
}

describe("getPlayerListTabs", () => {
  it("starts with All, then one tab per starting slot the league has", () => {
    expect(tabNames({ BENCH: 6, DEF: 1, K: 1, FLEX: 2, TE: 1, WR: 2, RB: 2, QB: 1 })).toEqual([
      "ALL", "QB", "RB", "WR", "TE", "FLEX", "K", "DEF",
    ]);
  });

  it("puts defenders after the offensive flexes and before kickers and team defenses", () => {
    expect(
      tabNames({ QB: 1, FLEX: 1, SUPER_FLEX: 1, DL: 1, LB: 1, DB: 1, IDP_FLEX: 1, K: 1, DEF: 1 }),
    ).toEqual(["ALL", "QB", "FLEX", "SUPER_FLEX", "LB", "DL", "DB", "IDP_FLEX", "K", "DEF"]);
  });

  it("leaves out bench, reserve, unknown and zero-count slots", () => {
    expect(tabNames({ QB: 1, K: 0, BENCH: 6, IR: 2, TAXI: 3, MYSTERY_FLEX: 1 })).toEqual(["ALL", "QB"]);
  });

  it("gives tabs readable labels", () => {
    expect(getPlayerListTabs({ QB: 1, IDP_FLEX: 1 }).map((tab) => tab.label)).toEqual(["All", "QB", "IDP flex"]);
  });
});

describe("selectPlayerListTab", () => {
  const tabs = getPlayerListTabs({ QB: 1, RB: 1 });

  it("finds the requested tab, and falls back to All for anything the league doesn't have", () => {
    expect(selectPlayerListTab(tabs, "RB").name).toBe("RB");
    expect(selectPlayerListTab(tabs, "LB").name).toBe("ALL");
    expect(selectPlayerListTab(tabs, undefined).name).toBe("ALL");
  });
});
