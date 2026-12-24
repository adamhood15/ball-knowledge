import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { searchPlayers } from "@/lib/trade/searchPlayers";
import { normalizePlayerName } from "@/lib/trade/normalizePlayerName";
import { prisma } from "@/lib/prisma";

describe("searchPlayers (Prisma integration)", () => {
  const testRunId = `test-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const chaseId = `${testRunId}-chase`;
  const higginsId = `${testRunId}-higgins`;
  const mahomesId = `${testRunId}-mahomes`;
  const linebackerId = `${testRunId}-linebacker`;
  let leagueId: string;
  let userId: string;

  let otherUserId: string;

  beforeAll(async () => {
    await prisma.player.createMany({
      data: [
        {
          canonicalId: chaseId,
          name: `Ja'Marr Chase ${testRunId}`,
          normalizedName: normalizePlayerName(`Ja'Marr Chase ${testRunId}`),
          position: "WR",
          nflTeam: "CIN",
        },
        {
          canonicalId: higginsId,
          name: `Tee Higgins ${testRunId}`,
          normalizedName: normalizePlayerName(`Tee Higgins ${testRunId}`),
          position: "WR",
          nflTeam: "CIN",
        },
        {
          canonicalId: mahomesId,
          name: `Patrick Mahomes ${testRunId}`,
          normalizedName: normalizePlayerName(`Patrick Mahomes ${testRunId}`),
          position: "QB",
          nflTeam: "KC",
        },
        {
          canonicalId: linebackerId,
          name: `Nakobe Dean ${testRunId}`,
          normalizedName: normalizePlayerName(`Nakobe Dean ${testRunId}`),
          position: "LB",
          nflTeam: "LV",
        },
      ],
    });

    const user = await prisma.user.create({ data: { email: `${testRunId}@example.com` } });
    userId = user.id;
    const other = await prisma.user.create({ data: { email: `${testRunId}-other@example.com` } });
    otherUserId = other.id;
    const league = await prisma.league.create({
      data: { platform: "SLEEPER", name: "Search Test League", createdByUserId: userId },
    });
    leagueId = league.id;
    const team = await prisma.team.create({ data: { leagueId, externalTeamId: "1" } });
    // Two snapshots for the same team, simulating two syncs. Only the latest (the second,
    // dropping Chase) should count toward who's rostered — a stale earlier snapshot must not
    // leak back in once the roster lookup collapses to a single query (see searchPlayers.ts).
    await prisma.roster.create({
      data: { teamId: team.id, players: [{ canonicalPlayerId: chaseId, rosterSlot: "WR" }] },
    });
    await prisma.roster.create({
      data: { teamId: team.id, players: [{ canonicalPlayerId: higginsId, rosterSlot: "WR" }] },
    });
  });

  afterAll(async () => {
    await prisma.league.deleteMany({ where: { id: leagueId } });
    await prisma.user.deleteMany({ where: { id: { in: [userId, otherUserId] } } });
    await prisma.player.deleteMany({ where: { canonicalId: { in: [chaseId, higginsId, mahomesId, linebackerId] } } });
    await prisma.$disconnect();
  });

  it("finds a player by a partial name, case-insensitively, against real shared crosswalk data", async () => {
    // Search on the (unique, collision-proof) testRunId suffix in an different case than stored,
    // rather than "chase" — real synced NFL players legitimately named Chase would otherwise
    // outrank our fixture player alphabetically and push it past the result limit.
    const results = await searchPlayers({ prisma, query: testRunId.toUpperCase(), userId });

    expect(results.some((p) => p.canonicalPlayerId === chaseId)).toBe(true);
  });

  it("finds individual defensive players, so IDP leagues can trade them", async () => {
    const results = await searchPlayers({ prisma, query: `nakobe dean ${testRunId}`, userId });

    expect(results.map((p) => [p.canonicalPlayerId, p.position])).toEqual([[linebackerId, "LB"]]);
  });

  it("finds a player by name with the apostrophe omitted from the query", async () => {
    const queryWithoutApostrophe = `jamarr chase ${testRunId}`;

    const results = await searchPlayers({ prisma, query: queryWithoutApostrophe, userId });

    expect(results.some((p) => p.canonicalPlayerId === chaseId)).toBe(true);
  });

  it("scopes to only the league's most recently rostered player, excluding a stale earlier snapshot and a same-name-prefix player not on any roster in it", async () => {
    const results = await searchPlayers({ prisma, query: testRunId, userId, leagueId });

    const foundIds = results.map((p) => p.canonicalPlayerId);
    expect(foundIds).toContain(higginsId);
    expect(foundIds).not.toContain(chaseId);
    expect(foundIds).not.toContain(mahomesId);
  });

  it("returns nothing when the requesting user doesn't own the league they're scoping the search to", async () => {
    const results = await searchPlayers({ prisma, query: testRunId, userId: otherUserId, leagueId });

    expect(results).toEqual([]);
  });
});
