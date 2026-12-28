import type { PrismaClient } from "@/generated/prisma/client";
import { readRosterSnapshotPlayers, type RosterSnapshotPlayer } from "@/lib/leagueSync/rosterSnapshot";
import { teamDisplayName } from "@/lib/leagueSync/teamDisplayName";

export interface LatestTeamRoster {
  externalTeamId: string | null;
  teamName: string;
  syncedAt: Date;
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
    select: {
      players: true,
      snapshotAt: true,
      team: { select: { externalTeamId: true, platformTeamName: true, platformDisplayName: true } },
    },
  });

  return latestRosterPerTeam.map((roster) => ({
    externalTeamId: roster.team.externalTeamId,
    teamName: teamDisplayName(roster.team),
    syncedAt: roster.snapshotAt,
    players: readRosterSnapshotPlayers(roster.players),
  }));
}
