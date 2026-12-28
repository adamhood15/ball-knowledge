import type { PrismaClient } from "@/generated/prisma/client";
import { findIneligibleStarters } from "@/lib/leagueSettings/findIneligibleStarters";
import { isStartingSlot } from "@/lib/leagueSettings/lineupSlotRegistry";
import { getLatestLeagueRosters } from "@/lib/leagueSync/getLatestLeagueRosters";

/**
 * Checks a league's real lineups against our slot rules and logs any starter the rules say can't
 * be there. The platform already accepted these lineups, so a mismatch means our rules or position
 * data are wrong. Only logs: it never changes a roster. Run it in the background after a sync.
 */
export async function checkLeagueLineups({
  prisma,
  leagueId,
}: {
  prisma: Pick<PrismaClient, "roster" | "player">;
  leagueId: string;
}): Promise<void> {
  const teamRosters = await getLatestLeagueRosters({ prisma, leagueId });
  const starters = teamRosters.flatMap((teamRoster) =>
    teamRoster.players
      .filter((rosterPlayer) => rosterPlayer.rosterSlot !== null && isStartingSlot(rosterPlayer.rosterSlot))
      .map((rosterPlayer) => ({ ...rosterPlayer, externalTeamId: teamRoster.externalTeamId })),
  );

  const storedPlayers = await prisma.player.findMany({
    where: { canonicalId: { in: starters.map((starter) => starter.canonicalPlayerId) } },
    select: { canonicalId: true, name: true, eligiblePositions: true },
  });
  const storedPlayerById = new Map(storedPlayers.map((player) => [player.canonicalId, player]));
  const startersWithPositions = starters.map((starter) => {
    const storedPlayer = storedPlayerById.get(starter.canonicalPlayerId);
    return {
      ...starter,
      name: storedPlayer?.name ?? `player ${starter.canonicalPlayerId}`,
      eligiblePositions: storedPlayer?.eligiblePositions ?? [],
    };
  });

  for (const starter of findIneligibleStarters(startersWithPositions)) {
    console.warn(
      `[checkLeagueLineups] League ${leagueId}, team ${starter.externalTeamId}: ${starter.name} (${starter.eligiblePositions.join("/")}) is starting at ${starter.rosterSlot}, which our slot rules don't allow. Check lineupSlotRegistry.ts and his positions.`,
    );
  }

  const uncheckedStarterCount = startersWithPositions.filter((starter) => starter.eligiblePositions.length === 0).length;
  if (uncheckedStarterCount > 0) {
    console.warn(
      `[checkLeagueLineups] League ${leagueId}: couldn't check ${uncheckedStarterCount} starter(s) whose positions aren't known yet.`,
    );
  }
}
