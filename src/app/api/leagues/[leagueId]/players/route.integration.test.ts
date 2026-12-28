import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";

const authMock = vi.hoisted(() => vi.fn());
const getLeaguePlayerListMock = vi.hoisted(() => vi.fn());
vi.mock("@/auth", () => ({ auth: authMock }));
vi.mock("@/lib/leaguePlayers/getLeaguePlayerList", () => ({ getLeaguePlayerList: getLeaguePlayerListMock }));

const { GET } = await import("@/app/api/leagues/[leagueId]/players/route");

describe("GET /api/leagues/[leagueId]/players (Prisma integration)", () => {
  const testRunId = `test-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const userIds: Record<"commissioner" | "teamOwner" | "outsider", string> = { commissioner: "", teamOwner: "", outsider: "" };
  let leagueId: string;

  beforeAll(async () => {
    for (const role of ["commissioner", "teamOwner", "outsider"] as const) {
      userIds[role] = (await prisma.user.create({ data: { email: `${testRunId}-${role}@example.com` } })).id;
    }
    const league = await prisma.league.create({
      data: { platform: "SLEEPER", name: `Player List ${testRunId}`, createdByUserId: userIds.commissioner },
    });
    leagueId = league.id;
    await prisma.team.create({ data: { leagueId, externalTeamId: "1", ownerId: userIds.teamOwner } });
  });

  beforeEach(() => {
    getLeaguePlayerListMock.mockReset().mockResolvedValue({ status: "ready", players: [{ canonicalPlayerId: "1" }], nextOffset: 100, tabs: [] });
  });

  afterAll(async () => {
    await prisma.league.deleteMany({ where: { id: leagueId } });
    await prisma.user.deleteMany({ where: { id: { in: Object.values(userIds) } } });
    await prisma.$disconnect();
  });

  function requestPlayers(userId: string | null, query = "?position=FLEX&offset=50", requestedLeagueId = leagueId) {
    authMock.mockResolvedValue(userId ? { user: { id: userId } } : null);
    return GET(new Request(`http://localhost/api/leagues/${requestedLeagueId}/players${query}`), {
      params: Promise.resolve({ leagueId: requestedLeagueId }),
    });
  }

  it.each(["commissioner", "teamOwner"] as const)("returns the next players to the league's %s", async (role) => {
    const response = await requestPlayers(userIds[role]);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ players: [{ canonicalPlayerId: "1" }], nextOffset: 100 });
    expect(getLeaguePlayerListMock).toHaveBeenCalledWith(
      expect.objectContaining({ leagueId, requestedTabName: "FLEX", offset: 50 }),
    );
  });

  it("refuses anyone else, without loading the league's players", async () => {
    expect((await requestPlayers(null)).status).toBe(401);
    expect((await requestPlayers(userIds.outsider)).status).toBe(404);
    expect((await requestPlayers(userIds.commissioner, "", "no-such-league")).status).toBe(404);
    expect(getLeaguePlayerListMock).not.toHaveBeenCalled();
  });

  it.each(["", "?offset=-5", "?offset=abc", "?offset=1.5"])("starts from the top when the offset is missing or invalid (%s)", async (query) => {
    await requestPlayers(userIds.commissioner, query);

    expect(getLeaguePlayerListMock).toHaveBeenCalledWith(expect.objectContaining({ offset: 0 }));
  });

  it("reports a failure instead of an empty list when players can't be loaded", async () => {
    getLeaguePlayerListMock.mockResolvedValue({ status: "unavailable", players: [], nextOffset: null });

    expect((await requestPlayers(userIds.commissioner)).status).toBe(503);
  });
});
