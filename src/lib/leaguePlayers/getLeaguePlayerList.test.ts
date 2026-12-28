import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LeaguePositionRankings } from "@/lib/valuation/positionTiers/leaguePositionRankings";

const getRosterProjectedValuesMock = vi.hoisted(() => vi.fn());
const getCurrentNflWeekMock = vi.hoisted(() => vi.fn());
const readRankingsMock = vi.hoisted(() => vi.fn<() => Promise<LeaguePositionRankings | null>>());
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
vi.mock("@/lib/providers/league/sleeper/refreshPlayerCrosswalk", () => ({
  ensurePlayersResolvable: ensurePlayersResolvableMock,
}));

const { getLeaguePlayerList, PLAYERS_PER_PAGE } = await import("@/lib/leaguePlayers/getLeaguePlayerList");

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

function loadList(tabName?: string, pageNumber = 1) {
  return getLeaguePlayerList({ prisma, leagueId: "league-1", requestedTabName: tabName, requestedPageNumber: pageNumber });
}

describe("getLeaguePlayerList", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getCurrentNflWeekMock.mockResolvedValue(16);
    readRankingsMock.mockResolvedValue(RANKINGS);
    getRosterProjectedValuesMock.mockImplementation(
      async ({ players }: { players: { canonicalPlayerId: string }[] }) =>
        new Map(players.map(({ canonicalPlayerId }) => [canonicalPlayerId, { projectedValue: 30, projectedPointsPerWeek: 10 }])),
    );
  });

  it("returns one page of the tab's players in ranking order, valued for only that page", async () => {
    const playerList = await loadList("LB");

    expect(playerList.selectedTab.name).toBe("LB");
    expect(playerList.players).toHaveLength(PLAYERS_PER_PAGE);
    expect(playerList.players.slice(0, 3).map((player) => player.canonicalPlayerId)).toEqual(["lb-1", "dl-lb", "lb-3"]);
    expect(playerList).toMatchObject({ status: "ready", pageNumber: 1, pageCount: 2 });
    expect(getRosterProjectedValuesMock.mock.calls[0]![0].players).toHaveLength(PLAYERS_PER_PAGE);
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

  it("keeps a page number that's out of range within the pages that exist", async () => {
    expect(await loadList("LB", 99)).toMatchObject({ pageNumber: 2 });
    expect((await loadList("LB", 2)).players).toHaveLength(10);
    expect(await loadList("LB", -1)).toMatchObject({ pageNumber: 1 });
    expect(await loadList("LB", Number.NaN)).toMatchObject({ pageNumber: 1 });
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

  it("reports that rankings are still being built, rather than an empty list, before the league is ranked", async () => {
    readRankingsMock.mockResolvedValue(null);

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
