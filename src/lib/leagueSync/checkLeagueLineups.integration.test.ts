import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { checkLeagueLineups } from "@/lib/leagueSync/checkLeagueLineups";
import { prisma } from "@/lib/prisma";

describe("checkLeagueLineups (Prisma integration)", () => {
  const testRunId = `test-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const quarterbackId = `${testRunId}-qb`;
  const defenderId = `${testRunId}-defender`;
  const unrefreshedPlayerId = `${testRunId}-unrefreshed`;
  let userId: string;
  let leagueId: string;
  let teamId: string;

  beforeAll(async () => {
    await prisma.player.createMany({
      data: [
        { canonicalId: quarterbackId, name: "Some Quarterback", normalizedName: testRunId, position: "QB", eligiblePositions: ["QB"] },
        { canonicalId: defenderId, name: "Some Defender", normalizedName: testRunId, position: "DL", eligiblePositions: ["DL", "LB"] },
        { canonicalId: unrefreshedPlayerId, name: "Unrefreshed Player", normalizedName: testRunId, position: "RB" },
      ],
    });
    userId = (await prisma.user.create({ data: { email: `${testRunId}@example.com` } })).id;
    leagueId = (await prisma.league.create({ data: { platform: "SLEEPER", name: "Lineup Check League", createdByUserId: userId } })).id;
    teamId = (await prisma.team.create({ data: { leagueId, externalTeamId: "7" } })).id;
  });

  afterEach(() => vi.restoreAllMocks());

  afterAll(async () => {
    await prisma.league.deleteMany({ where: { id: leagueId } });
    await prisma.user.deleteMany({ where: { id: userId } });
    await prisma.player.deleteMany({ where: { canonicalId: { in: [quarterbackId, defenderId, unrefreshedPlayerId] } } });
    await prisma.$disconnect();
  });

  async function syncRoster(players: { canonicalPlayerId: string; rosterSlot: string | null }[]) {
    await prisma.roster.create({ data: { teamId, players } });
  }

  it("logs each starter in a slot our rules say he can't fill, naming the player, team and slot", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await syncRoster([
      { canonicalPlayerId: quarterbackId, rosterSlot: "FLEX" },
      { canonicalPlayerId: defenderId, rosterSlot: "LB" },
    ]);

    await checkLeagueLineups({ prisma, leagueId });

    expect(warn).toHaveBeenCalledTimes(1);
    const loggedMessage = warn.mock.calls[0]![0] as string;
    for (const expectedDetail of ["Some Quarterback", "QB", "FLEX", "team 7", leagueId]) {
      expect(loggedMessage).toContain(expectedDetail);
    }
  });

  it("checks only each team's latest roster, and stays quiet when the lineup is valid", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await syncRoster([
      { canonicalPlayerId: quarterbackId, rosterSlot: "QB" },
      { canonicalPlayerId: defenderId, rosterSlot: "DL" },
    ]);

    await checkLeagueLineups({ prisma, leagueId });

    expect(warn).not.toHaveBeenCalled();
  });

  it("says how many starters it couldn't check, so silence never hides a check that didn't happen", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await syncRoster([
      { canonicalPlayerId: unrefreshedPlayerId, rosterSlot: "RB" },
      { canonicalPlayerId: `${testRunId}-not-stored`, rosterSlot: "WR" },
      { canonicalPlayerId: quarterbackId, rosterSlot: null },
      // Not starters, so not counted even though their positions aren't known either.
      { canonicalPlayerId: `${testRunId}-benched`, rosterSlot: "BENCH" },
      { canonicalPlayerId: `${testRunId}-injured`, rosterSlot: "IR" },
      { canonicalPlayerId: `${testRunId}-taxi`, rosterSlot: "TAXI" },
    ]);

    await checkLeagueLineups({ prisma, leagueId });

    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("2 starter(s)"));
  });
});
