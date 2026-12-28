import type { PrismaClient } from "@/generated/prisma/client";
import { readRosterSnapshotPlayers } from "@/lib/leagueSync/rosterSnapshot";
import { ensurePlayersResolvable } from "@/lib/providers/league/sleeper/refreshPlayerCrosswalk";
import type { TeamRosterPlayer } from "@/components/leagues/TeamRosterCard";

export interface TeamRosterView {
  teamName: string;
  avatarUrl: string | null;
  players: TeamRosterPlayer[];
}

/**
 * Fetches a team's latest roster snapshot with player names resolved, guaranteeing no
 * "Unknown player" entries by forcing a targeted crosswalk refresh for anything missing.
 */
export async function getTeamRosterView({
  prisma,
  teamId,
  fetchImpl,
}: {
  prisma: Pick<PrismaClient, "team" | "roster" | "player">;
  teamId: string;
  fetchImpl?: (url: string) => Promise<Response>;
}): Promise<TeamRosterView | null> {
  const team = await prisma.team.findUnique({ where: { id: teamId } });
  if (!team) return null;

  const roster = await prisma.roster.findFirst({ where: { teamId }, orderBy: { snapshotAt: "desc" } });
  const rosterPlayers = roster ? readRosterSnapshotPlayers(roster.players) : [];
  const canonicalPlayerIds = rosterPlayers.map((rosterPlayer) => rosterPlayer.canonicalPlayerId);

  await ensurePlayersResolvable({ prisma, canonicalPlayerIds, fetchImpl });

  const players = await prisma.player.findMany({ where: { canonicalId: { in: canonicalPlayerIds } } });
  const playerByCanonicalId = new Map(players.map((player) => [player.canonicalId, player]));

  return {
    teamName: team.platformTeamName ?? team.platformDisplayName ?? `Team ${team.externalTeamId}`,
    avatarUrl: team.platformAvatarUrl,
    players: rosterPlayers.map((rosterPlayer) => {
      const player = playerByCanonicalId.get(rosterPlayer.canonicalPlayerId);
      return {
        canonicalPlayerId: rosterPlayer.canonicalPlayerId,
        name: player?.name ?? null,
        position: player?.position ?? null,
        // Empty until the next player refresh for a player stored before this was tracked; his
        // main position is always one he can start at.
        eligiblePositions: player?.eligiblePositions.length ? player.eligiblePositions : player ? [player.position] : [],
        nflTeam: player?.nflTeam ?? null,
        byeWeek: player?.byeWeek ?? null,
        injuryStatus: player?.injuryStatus ?? null,
        // Filled in by the calling page via getRosterProjectedValues — left null here so this
        // function stays independent of the Sleeper projections dependency and league scoring settings.
        projectedValue: null,
        projectedPointsPerWeek: null,
        positionRank: null,
        positionTier: null,
        positionRankGroup: null,
        rosterSlot: rosterPlayer.rosterSlot,
      };
    }),
  };
}
