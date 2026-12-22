import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";

const authMock = vi.hoisted(() => vi.fn());
vi.mock("@/auth", () => ({ auth: authMock }));

const { GET } = await import("@/app/api/leagues/route");

describe("GET /api/leagues (Prisma integration)", () => {
  const testRunId = `test-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  let ownerUserId: string;
  let otherUserId: string;
  let leaguelessUserId: string;

  beforeAll(async () => {
    const owner = await prisma.user.create({ data: { email: `${testRunId}-owner@example.com` } });
    const other = await prisma.user.create({ data: { email: `${testRunId}-other@example.com` } });
    const leagueless = await prisma.user.create({ data: { email: `${testRunId}-leagueless@example.com` } });
    ownerUserId = owner.id;
    otherUserId = other.id;
    leaguelessUserId = leagueless.id;

    const leagueWithClaimedTeam = await prisma.league.create({
      data: {
        platform: "SLEEPER",
        externalLeagueId: `${testRunId}-ext-1`,
        name: `Owned League ${testRunId}`,
        mode: "DYNASTY",
        createdByUserId: ownerUserId,
      },
    });
    await prisma.team.create({
      data: {
        leagueId: leagueWithClaimedTeam.id,
        ownerId: ownerUserId,
        externalTeamId: `${testRunId}-team-1`,
        platformTeamName: `Gronk Squad ${testRunId}`,
        platformAvatarUrl: "https://sleepercdn.com/avatars/abc",
      },
    });
    await prisma.league.create({
      data: {
        platform: "SLEEPER",
        externalLeagueId: `${testRunId}-ext-2`,
        name: `Unclaimed League ${testRunId}`,
        mode: "REDRAFT",
        createdByUserId: ownerUserId,
      },
    });
    await prisma.league.create({
      data: {
        platform: "SLEEPER",
        externalLeagueId: `${testRunId}-ext-3`,
        name: `Someone Else's League ${testRunId}`,
        mode: "REDRAFT",
        createdByUserId: otherUserId,
      },
    });
  });

  beforeEach(() => {
    authMock.mockReset();
  });

  afterAll(async () => {
    await prisma.league.deleteMany({ where: { createdByUserId: { in: [ownerUserId, otherUserId] } } });
    await prisma.user.deleteMany({ where: { id: { in: [ownerUserId, otherUserId, leaguelessUserId] } } });
    await prisma.$disconnect();
  });

  it("returns 401 when there is no signed-in user", async () => {
    authMock.mockResolvedValue(null);

    const response = await GET();

    expect(response.status).toBe(401);
  });

  it("returns an empty leagues list when the signed-in user owns no leagues", async () => {
    authMock.mockResolvedValue({ user: { id: leaguelessUserId } });

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.leagues).toEqual([]);
  });

  it("returns only the leagues owned by the signed-in user", async () => {
    authMock.mockResolvedValue({ user: { id: ownerUserId! } });

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.leagues).toHaveLength(2);
    expect(body.leagues.map((league: { name: string }) => league.name)).not.toContain(
      `Someone Else's League ${testRunId}`,
    );
  });

  it("includes the signed-in user's own team name and avatar when they've claimed a team", async () => {
    authMock.mockResolvedValue({ user: { id: ownerUserId! } });

    const response = await GET();
    const body = await response.json();

    const claimedLeague = body.leagues.find((league: { name: string }) => league.name === `Owned League ${testRunId}`);
    expect(claimedLeague.myTeam).toEqual({
      name: `Gronk Squad ${testRunId}`,
      avatarUrl: "https://sleepercdn.com/avatars/abc",
    });
  });

  it("returns myTeam: null when the user hasn't claimed a team in that league", async () => {
    authMock.mockResolvedValue({ user: { id: ownerUserId! } });

    const response = await GET();
    const body = await response.json();

    const unclaimedLeague = body.leagues.find(
      (league: { name: string }) => league.name === `Unclaimed League ${testRunId}`,
    );
    expect(unclaimedLeague.myTeam).toBeNull();
  });
});
