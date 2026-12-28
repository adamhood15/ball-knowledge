import type { PrismaClient } from "@/generated/prisma/client";

export interface RosterSnapshotPlayer {
  canonicalPlayerId: string;
  rosterSlot: string | null;
}

export interface LatestTeamRoster {
  externalTeamId: string | null;
  players: RosterSnapshotPlayer[];
}

/**
 * Every team's current roster in a league, in one query regardless of team count: `distinct` +
 * `orderBy` asks Postgres for only the latest Roster row per team, not every snapshot the league
 * has ever accumulated, so this doesn't grow with sync history.
 */
export async function getLatestLeagueRosters({
  prisma,
  leagueId,
}: {
  prisma: Pick<PrismaClient, "roster">;
  leagueId: string;
}): Promise<LatestTeamRoster[]> {
  const latestRosterPerTeam = await prisma.roster.findMany({
    where: { team: { leagueId } },
    orderBy: { snapshotAt: "desc" },
    distinct: ["teamId"],
    select: { players: true, team: { select: { externalTeamId: true } } },
  });

  return latestRosterPerTeam.map((roster) => ({
    externalTeamId: roster.team?.externalTeamId ?? null,
    players: (roster.players as unknown as RosterSnapshotPlayer[] | null) ?? [],
  }));
}
