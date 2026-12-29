import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LeagueRankingsRead } from "@/lib/leagueSync/positionRankings/readLeaguePositionRankings";
import type { LeaguePositionRankings } from "@/lib/valuation/positionTiers/leaguePositionRankings";

const getRosterProjectedValuesMock = vi.hoisted(() => vi.fn());
const getCurrentNflWeekMock = vi.hoisted(() => vi.fn());
const readRankingsMock = vi.hoisted(() => vi.fn<() => Promise<LeagueRankingsRead>>());
const getOrderPageMock = vi.hoisted(() => vi.fn());
const ensurePlayersResolvableMock = vi.hoisted(() => vi.fn());

vi.mock("@/lib/valuation/getRosterProjectedValues", () => ({ getRosterProjectedValues: getRosterProjectedValuesMock }));
vi.mock("@/lib/providers/league/sleeper/sleeperUserLookup", () => ({
  getCurrentNflWeek: getCurrentNflWeekMock,
  getCurrentNflSeason: vi.fn(async () => "2026"),
}));
vi.mock("@/lib/projections/CachedPlayerProjectionsLookup", () => ({ createSleeperPlayerProjectionsLookup: vi.fn() }));
vi.mock("@/lib/leagueSync/positionRankings/readLeaguePositionRankingsForPage", () => ({
  readLeaguePositionRankingsForPage: readRankingsMock,
}));
vi.mock("@/lib/leagueSync/positionRankings/leaguePlayerOrderCache", () => ({
  createUpstashLeaguePlayerOrderCache: () => ({ getPage: getOrderPageMock }),
}));
vi.mock("@/lib/providers/league/sleeper/refreshPlayerCrosswalk", () => ({
  ensurePlayersResolvable: ensurePlayersResolvableMock,
}));

const { getLeaguePlayerList, PLAYERS_PER_BATCH } = await import("@/lib/leaguePlayers/getLeaguePlayerList");

const SYNCED_AT = new Date("2026-12-28T10:00:00Z");
const ROSTER_CONSTRUCTION = { LB: 1, IDP_FLEX: 1, BENCH: 5 };

// lb-1 .. lb-60 by points per week, plus one lineman eligible at both DL and LB ranked second.
const RANKED_LINEBACKERS = Array.from({ length: 60 }, (_, index) => ({
  playerId: index === 1 ? "dl-lb" : `lb-${index + 1}`,
  projectedPointsPerWeek: 70 - index,
}));
const RANKINGS: LeaguePositionRankings = {
  rankingListBySlot: {
    LB: { leagueStarterCount: 20, rankedPlayers: RANKED_LINEBACKERS },
    IDP_FLEX: { leagueStarterCount: 40, rankedPlayers: [{ playerId: "db-1", projectedPointsPerWeek: 90 }, ...RANKED_LINEBACKERS] },
  },
};

// Everyone in each list, going 20 linebackers deeper than the ranked ones.
const LINEBACKER_ORDER = [
  ...RANKED_LINEBACKERS.map((rankedPlayer) => rankedPlayer.playerId),
  ...Array.from({ length: 20 }, (_, index) => `lb-${index + 61}`),
];
const ORDER_BY_LIST: Record<string, string[]> = {
  LB: LINEBACKER_ORDER,
  IDP_FLEX: ["db-1", ...LINEBACKER_ORDER],
  ALL: ["db-1", ...LINEBACKER_ORDER],
};

function storedPlayer(canonicalId: string) {
  const [position, eligiblePositions] =
    canonicalId === "dl-lb" ? ["DL", ["DL", "LB"]] : canonicalId === "db-1" ? ["DB", ["DB"]] : ["LB", ["LB"]];
  return { canonicalId, name: `Player ${canonicalId}`, position, eligiblePositions, nflTeam: "KC", byeWeek: 5, injuryStatus: null };
}

const prisma = {
  league: { findUniqueOrThrow: vi.fn(async () => ({ scoringSettings: {}, rosterConstruction: ROSTER_CONSTRUCTION })) },
  player: {
    // Returned in reverse, since a database makes no promise about order.
    findMany: vi.fn(async ({ where }: { where: { canonicalId: { in: string[] } } }) =>
      [...where.canonicalId.in].reverse().map(storedPlayer),
    ),
  },
  team: { count: vi.fn(async () => 1) },
  roster: {
    findMany: vi.fn(async () => [
      {
        snapshotAt: SYNCED_AT,
        players: [{ canonicalPlayerId: "lb-1", rosterSlot: "LB" }],
        team: { externalTeamId: "3", platformTeamName: "Alice's Aces", platformDisplayName: "alice" },
      },
    ]),
  },
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
} as any;

function loadList(tabName?: string, offset = 0) {
  return getLeaguePlayerList({ prisma, leagueId: "league-1", requestedTabName: tabName, offset });
}

describe("getLeaguePlayerList", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getCurrentNflWeekMock.mockResolvedValue(16);
    readRankingsMock.mockResolvedValue({ status: "ready", rankings: RANKINGS });
    getOrderPageMock.mockImplementation(
      async (_leagueId: string, _season: string, _week: number, listName: string, offset: number, limit: number) => ({
        playerIds: (ORDER_BY_LIST[listName] ?? []).slice(offset, offset + limit),
        totalCount: (ORDER_BY_LIST[listName] ?? []).length,
      }),
    );
    getRosterProjectedValuesMock.mockImplementation(
      async ({ players }: { players: { canonicalPlayerId: string }[] }) =>
        new Map(players.map(({ canonicalPlayerId }) => [canonicalPlayerId, { projectedValue: 30, projectedPointsPerWeek: 10 }])),
    );
  });

  it("returns the first batch of the tab's players in ranking order, valued for only that batch", async () => {
    const playerList = await loadList("LB");

    expect(playerList.selectedTab.name).toBe("LB");
    expect(playerList.players).toHaveLength(PLAYERS_PER_BATCH);
    expect(playerList.players.slice(0, 3).map((player) => player.canonicalPlayerId)).toEqual(["lb-1", "dl-lb", "lb-3"]);
    expect(playerList).toMatchObject({ status: "ready", nextOffset: PLAYERS_PER_BATCH });
    expect(getRosterProjectedValuesMock.mock.calls[0]![0].players).toHaveLength(PLAYERS_PER_BATCH);
  });

  it("ranks players within the open tab, so a DL/LB player shows his LB rank on the LB tab", async () => {
    const { players } = await loadList("LB");

    expect(players[1]).toMatchObject({ canonicalPlayerId: "dl-lb", positionRank: 2, positionRankGroup: "LB" });
  });

  it("shows the same rank as the team screen on the All tab", async () => {
    const { players } = await loadList("ALL");

    expect(players[0]).toMatchObject({ canonicalPlayerId: "db-1", positionRank: 1, positionRankGroup: "IDP_FLEX" });
    expect(players[1]).toMatchObject({ canonicalPlayerId: "lb-1", positionRank: 1, positionRankGroup: "LB" });
  });

  it("says which team has each player, null when nobody does, and when rosters were last synced", async () => {
    const { players, rostersSyncedAt } = await loadList("LB");

    expect(players[0]!.rosteredByTeamName).toBe("Alice's Aces");
    expect(players[1]!.rosteredByTeamName).toBeNull();
    expect(rostersSyncedAt).toEqual(SYNCED_AT);
  });

  it("continues from an offset, and says when there is nobody left to load", async () => {
    const lastBatch = await loadList("LB", PLAYERS_PER_BATCH);

    expect(lastBatch.players[0]!.canonicalPlayerId).toBe("lb-51");
    expect(lastBatch.players).toHaveLength(30);
    expect(lastBatch.nextOffset).toBeNull();
  });

  it("lists players past the ranked ones, in the bottom tier with no rank number", async () => {
    getRosterProjectedValuesMock.mockResolvedValue(new Map([["lb-80", { projectedValue: 3, projectedPointsPerWeek: 1 }]]));

    const { players } = await loadList("LB", PLAYERS_PER_BATCH);

    expect(players.at(-1)).toMatchObject({ canonicalPlayerId: "lb-80", positionRank: null, positionTier: "low" });
  });

  it("doesn't pass off a missing player order as a league with no players", async () => {
    vi.spyOn(console, "warn").mockImplementationOnce(() => {});
    getOrderPageMock.mockResolvedValue({ playerIds: [], totalCount: 0 });

    expect(await loadList("LB")).toMatchObject({ status: "rankings-not-ready", players: [] });
  });

  it("knows who is available when every team has a synced roster", async () => {
    const { players, hasEveryRoster } = await loadList("LB");

    expect(hasEveryRoster).toBe(true);
    expect(players[1]).toMatchObject({ rosteredByTeamName: null, isAvailabilityKnown: true });
  });

  it("doesn't claim anyone is available when a team has never synced a roster", async () => {
    prisma.team.count.mockResolvedValueOnce(2);

    const { players, hasEveryRoster } = await loadList("LB");

    expect(hasEveryRoster).toBe(false);
    expect(players[0]).toMatchObject({ rosteredByTeamName: "Alice's Aces", isAvailabilityKnown: true });
    expect(players[1]).toMatchObject({ rosteredByTeamName: null, isAvailabilityKnown: false });
  });

  it("doesn't claim anyone is available when no roster was ever synced", async () => {
    prisma.roster.findMany.mockResolvedValueOnce([]);

    const { players, hasEveryRoster, rostersSyncedAt } = await loadList("LB");

    expect(hasEveryRoster).toBe(false);
    expect(rostersSyncedAt).toBeNull();
    expect(players.every((player) => !player.isAvailabilityKnown)).toBe(true);
  });

  it("reports the list as unavailable, not still being ranked, when the rankings can't be read", async () => {
    readRankingsMock.mockResolvedValue({ status: "unavailable", rankings: null });

    expect(await loadList("LB")).toMatchObject({ status: "unavailable", players: [] });
  });

  it("reports that rankings are still being built, rather than an empty list, before the league is ranked", async () => {
    readRankingsMock.mockResolvedValue({ status: "building", rankings: null });

    const playerList = await loadList("LB");

    expect(playerList).toMatchObject({ status: "rankings-not-ready", players: [] });
    expect(playerList.tabs.map((tab) => tab.name)).toEqual(["ALL", "LB", "IDP_FLEX"]);
  });

  it("reports a failure, keeping the tabs, when projections can't be fetched", async () => {
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    getCurrentNflWeekMock.mockRejectedValue(new Error("Sleeper is down"));

    const playerList = await loadList("LB");

    expect(playerList).toMatchObject({ status: "unavailable", players: [] });
    expect(playerList.tabs).toHaveLength(3);
  });
});
