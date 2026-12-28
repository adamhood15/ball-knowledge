import { describe, expect, it, vi } from "vitest";
import { searchPlayers } from "@/lib/trade/searchPlayers";

const OWNER_USER_ID = "user-1";

function fakePlayer(overrides: Partial<{ canonicalId: string; name: string; position: string; nflTeam: string | null }>) {
  return { canonicalId: "1", name: "Player", position: "RB", nflTeam: "KC", ...overrides };
}

function fakePrisma({
  players = [],
  leagueOwnerId,
  latestRosterPlayersByTeam = [],
}: {
  players?: ReturnType<typeof fakePlayer>[];
  /** The createdByUserId of the league a leagueId-scoped search is run against, or undefined
   * if no league with that id exists (so the ownership check in searchPlayers fails closed). */
  leagueOwnerId?: string;
  latestRosterPlayersByTeam?: { canonicalPlayerId: string }[][];
}) {
  const findManyCalls: unknown[] = [];
  return {
    findManyCalls,
    player: {
      findMany: vi.fn(async (args: unknown) => {
        findManyCalls.push(args);
        return players;
      }),
    },
    league: {
      findFirst: vi.fn(async ({ where }: { where: { id: string; createdByUserId: string } }) =>
        leagueOwnerId !== undefined && where.createdByUserId === leagueOwnerId ? { id: where.id } : null,
      ),
    },
    roster: {
      findMany: vi.fn(async () => latestRosterPlayersByTeam.map((players) => ({
          players,
          snapshotAt: new Date(),
          team: { externalTeamId: "1", platformTeamName: null, platformDisplayName: null },
        })),
      ),
    },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any;
}

describe("searchPlayers", () => {
  it("returns nothing for a query under 2 characters, to avoid a table-wide scan", async () => {
    const prisma = fakePrisma({ players: [fakePlayer({})] });

    const results = await searchPlayers({ prisma, query: "j", userId: OWNER_USER_ID });

    expect(results).toEqual([]);
    expect(prisma.player.findMany).not.toHaveBeenCalled();
  });

  it("searches all players by normalized name, so an apostrophe in the stored name doesn't have to be typed", async () => {
    const prisma = fakePrisma({
      players: [fakePlayer({ canonicalId: "100", name: "Ja'Marr Chase", position: "WR", nflTeam: "CIN" })],
    });

    const results = await searchPlayers({ prisma, query: "jamarr chase", userId: OWNER_USER_ID });

    expect(results).toEqual([{ canonicalPlayerId: "100", name: "Ja'Marr Chase", position: "WR", nflTeam: "CIN" }]);
    const call = prisma.findManyCalls[0] as { where: { normalizedName: { contains: string } } };
    expect(call.where.normalizedName).toEqual({ contains: "jamarr chase" });
    expect(call.where).not.toHaveProperty("name");
    expect(call.where).not.toHaveProperty("canonicalId");
  });

  it("scopes results to only players rostered somewhere in the given league", async () => {
    const prisma = fakePrisma({
      players: [fakePlayer({ canonicalId: "100" })],
      leagueOwnerId: OWNER_USER_ID,
      latestRosterPlayersByTeam: [[{ canonicalPlayerId: "100" }], [{ canonicalPlayerId: "200" }]],
    });

    await searchPlayers({ prisma, query: "chase", userId: OWNER_USER_ID, leagueId: "league-1" });

    const call = prisma.findManyCalls[0] as { where: { canonicalId: { in: string[] } } };
    expect(new Set(call.where.canonicalId.in)).toEqual(new Set(["100", "200"]));
  });

  it("fetches the league's rostered players in a single query, not one per team", async () => {
    const prisma = fakePrisma({
      players: [],
      leagueOwnerId: OWNER_USER_ID,
      latestRosterPlayersByTeam: [[{ canonicalPlayerId: "100" }]],
    });

    await searchPlayers({ prisma, query: "chase", userId: OWNER_USER_ID, leagueId: "league-1" });

    expect(prisma.roster.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.roster.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { team: { leagueId: "league-1" } }, distinct: ["teamId"] }),
    );
  });

  it("returns nothing without querying players when the league has no rostered players at all", async () => {
    const prisma = fakePrisma({ players: [fakePlayer({})], leagueOwnerId: OWNER_USER_ID, latestRosterPlayersByTeam: [] });

    const results = await searchPlayers({ prisma, query: "chase", userId: OWNER_USER_ID, leagueId: "league-1" });

    expect(results).toEqual([]);
    expect(prisma.player.findMany).not.toHaveBeenCalled();
  });

  it("returns nothing, without leaking whether the league exists, when the league doesn't belong to the requesting user", async () => {
    const prisma = fakePrisma({
      players: [fakePlayer({ canonicalId: "100" })],
      leagueOwnerId: "someone-else",
      latestRosterPlayersByTeam: [[{ canonicalPlayerId: "100" }]],
    });

    const results = await searchPlayers({ prisma, query: "chase", userId: OWNER_USER_ID, leagueId: "league-1" });

    expect(results).toEqual([]);
    expect(prisma.roster.findMany).not.toHaveBeenCalled();
    expect(prisma.player.findMany).not.toHaveBeenCalled();
  });

  it("passes the limit through to the query", async () => {
    const prisma = fakePrisma({ players: [] });

    await searchPlayers({ prisma, query: "chase", userId: OWNER_USER_ID, limit: 3 });

    const call = prisma.findManyCalls[0] as { take: number };
    expect(call.take).toBe(3);
  });

  it("restricts results to fantasy-relevant positions and active players", async () => {
    const prisma = fakePrisma({ players: [] });

    await searchPlayers({ prisma, query: "chase", userId: OWNER_USER_ID });

    const call = prisma.findManyCalls[0] as { where: { position: { in: string[] }; active: boolean } };
    expect(call.where.position).toEqual({ in: ["QB", "RB", "WR", "TE", "K", "DEF", "DL", "LB", "DB"] });
    expect(call.where.active).toBe(true);
  });
});
