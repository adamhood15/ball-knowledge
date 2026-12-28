import { describe, expect, it } from "vitest";
import { rankedPlayerIdsForTab } from "@/lib/leaguePlayers/rankedPlayerIdsForTab";

const ranked = (playerId: string, projectedPointsPerWeek: number) => ({ playerId, projectedPointsPerWeek });
const RANKINGS = {
  rankingListBySlot: {
    QB: { leagueStarterCount: 1, rankedPlayers: [ranked("qb-1", 25), ranked("qb-2", 14)] },
    RB: { leagueStarterCount: 1, rankedPlayers: [ranked("rb-1", 20), ranked("rb-2", 9)] },
    FLEX: { leagueStarterCount: 2, rankedPlayers: [ranked("rb-1", 20), ranked("wr-1", 16), ranked("rb-2", 9)] },
  },
};

describe("rankedPlayerIdsForTab", () => {
  it("lists a slot's players in ranking order", () => {
    expect(rankedPlayerIdsForTab(RANKINGS, "FLEX")).toEqual(["rb-1", "wr-1", "rb-2"]);
  });

  it("combines every list for All, by points per week, showing each player once", () => {
    expect(rankedPlayerIdsForTab(RANKINGS, "ALL")).toEqual(["qb-1", "rb-1", "wr-1", "qb-2", "rb-2"]);
  });

  it("is empty for a slot with no ranking list", () => {
    expect(rankedPlayerIdsForTab(RANKINGS, "K")).toEqual([]);
  });
});
