import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { normalizePlayerName } from "@/lib/trade/normalizePlayerName";

const authMock = vi.hoisted(() => vi.fn());
vi.mock("@/auth", () => ({ auth: authMock }));

const { GET } = await import("@/app/api/players/search/route");

describe("GET /api/players/search (Prisma integration)", () => {
  const testRunId = `test-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const playerId = `${testRunId}-player`;
  let leagueOwnerId: string;
  let intruderId: string;
  let leagueId: string;

  beforeAll(async () => {
    await prisma.player.create({
      data: {
        canonicalId: playerId,
        name: `Search Route Test ${testRunId}`,
        normalizedName: normalizePlayerName(`Search Route Test ${testRunId}`),
        position: "WR",
        nflTeam: "SF",
      },
    });

    const owner = await prisma.user.create({ data: { email: `${testRunId}-owner@example.com` } });
    leagueOwnerId = owner.id;
    const intruder = await prisma.user.create({ data: { email: `${testRunId}-intruder@example.com` } });
    intruderId = intruder.id;
    const league = await prisma.league.create({
      data: { platform: "SLEEPER", name: `Route Test League ${testRunId}`, createdByUserId: leagueOwnerId },
    });
    leagueId = league.id;
    const team = await prisma.team.create({ data: { leagueId, externalTeamId: "1" } });
    await prisma.roster.create({
      data: { teamId: team.id, players: [{ canonicalPlayerId: playerId, rosterSlot: "WR" }] },
    });
  });

  beforeEach(() => {
    authMock.mockReset();
  });

  afterAll(async () => {
    await prisma.league.deleteMany({ where: { id: leagueId } });
    await prisma.user.deleteMany({ where: { id: { in: [leagueOwnerId, intruderId] } } });
    await prisma.player.deleteMany({ where: { canonicalId: playerId } });
    await prisma.$disconnect();
  });

  it("returns 401 when there is no signed-in user", async () => {
    authMock.mockResolvedValue(null);

    const response = await GET(new Request(`http://localhost/api/players/search?q=${testRunId}`));

    expect(response.status).toBe(401);
  });

  it("returns matching players for a signed-in user", async () => {
    authMock.mockResolvedValue({ user: { id: "user-1" } });

    const response = await GET(new Request(`http://localhost/api/players/search?q=${testRunId}`));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.results.some((p: { canonicalPlayerId: string }) => p.canonicalPlayerId === playerId)).toBe(true);
  });

  it("returns no results when the signed-in user passes a leagueId they don't own", async () => {
    authMock.mockResolvedValue({ user: { id: intruderId } });

    const response = await GET(
      new Request(`http://localhost/api/players/search?q=${testRunId}&leagueId=${leagueId}`),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.results).toEqual([]);
  });

  it("returns the league's rostered player when the signed-in user does own that league", async () => {
    authMock.mockResolvedValue({ user: { id: leagueOwnerId } });

    const response = await GET(
      new Request(`http://localhost/api/players/search?q=${testRunId}&leagueId=${leagueId}`),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.results.some((p: { canonicalPlayerId: string }) => p.canonicalPlayerId === playerId)).toBe(true);
  });
});
