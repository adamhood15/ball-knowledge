import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";

describe("Prisma schema — Phase 0 core entities", () => {
  const testRunId = `test-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const testUserEmail = `${testRunId}@example.com`;

  afterAll(async () => {
    // If a test fails partway, its own inline cleanup never runs — remove everything this run's
    // users created (child rows first, since League → User is ON DELETE RESTRICT) so a failure
    // doesn't strand orphaned rows or turn into a second, misleading foreign-key error here.
    const testUserEmails = [testUserEmail, `second-team-${testUserEmail}`];
    const testLeagueFilter = { createdBy: { email: { in: testUserEmails } } };
    await prisma.roster.deleteMany({ where: { team: { league: testLeagueFilter } } });
    await prisma.team.deleteMany({ where: { league: testLeagueFilter } });
    await prisma.league.deleteMany({ where: testLeagueFilter });
    await prisma.player.deleteMany({ where: { canonicalId: { startsWith: testRunId } } });
    await prisma.user.deleteMany({ where: { email: { in: testUserEmails } } });
    await prisma.$disconnect();
  });

  it("persists a user, league, team, roster, and player with wired relations", async () => {
    const commissioner = await prisma.user.create({
      data: { email: testUserEmail, name: "Test Commissioner" },
    });

    const league = await prisma.league.create({
      data: {
        platform: "SLEEPER",
        name: "Test Dynasty League",
        mode: "DYNASTY",
        scoringSettings: { rec: 1 },
        rosterConstruction: { QB: 1, RB: 2, WR: 2, FLEX: 2, TE: 1, BENCH: 6 },
        createdByUserId: commissioner.id,
      },
    });

    const team = await prisma.team.create({
      data: {
        leagueId: league.id,
        ownerId: commissioner.id,
        externalTeamId: "sleeper-team-1",
      },
    });

    const roster = await prisma.roster.create({
      data: {
        teamId: team.id,
        players: [{ canonicalPlayerId: "player-1", slot: "QB" }],
      },
    });

    const player = await prisma.player.create({
      data: {
        canonicalId: `${testRunId}-player-1`,
        name: "Test Quarterback",
        normalizedName: "test quarterback",
        position: "QB",
        nflTeam: "KC",
        byeWeek: 10,
        platformIdCrosswalk: { sleeper: "abc123" },
      },
    });

    const leagueWithTeams = await prisma.league.findUniqueOrThrow({
      where: { id: league.id },
      include: { teams: { include: { rosters: true, owner: true } } },
    });

    expect(leagueWithTeams.teams).toHaveLength(1);
    expect(leagueWithTeams.teams[0]?.owner?.email).toBe(testUserEmail);
    expect(leagueWithTeams.teams[0]?.rosters[0]?.id).toBe(roster.id);
    expect(player.position).toBe("QB");

    await prisma.roster.delete({ where: { id: roster.id } });
    await prisma.player.delete({ where: { canonicalId: player.canonicalId } });
    await prisma.team.delete({ where: { id: team.id } });
    await prisma.league.delete({ where: { id: league.id } });
  });

  it("rejects a second team claimed by the same owner in the same league", async () => {
    const commissioner = await prisma.user.create({
      data: { email: `second-team-${testUserEmail}`, name: "Second Team Test Commissioner" },
    });
    const league = await prisma.league.create({
      data: { platform: "SLEEPER", name: "Duplicate Owner Test League", createdByUserId: commissioner.id },
    });
    const firstTeam = await prisma.team.create({
      data: { leagueId: league.id, ownerId: commissioner.id, externalTeamId: "team-a" },
    });

    await expect(
      prisma.team.create({
        data: { leagueId: league.id, ownerId: commissioner.id, externalTeamId: "team-b" },
      }),
    ).rejects.toThrow();

    await prisma.team.delete({ where: { id: firstTeam.id } });
    await prisma.league.delete({ where: { id: league.id } });
    await prisma.user.delete({ where: { id: commissioner.id } });
  });
});
