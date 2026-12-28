import type { Player } from "@/generated/prisma/client";
import type { TeamRosterPlayer } from "@/components/leagues/TeamRosterCard";

/** A stored player as the player card shows him, before his value and rank are filled in. */
export function toTeamRosterPlayer({
  canonicalPlayerId,
  storedPlayer,
  rosterSlot,
}: {
  canonicalPlayerId: string;
  storedPlayer: Player | undefined;
  rosterSlot: string | null;
}): TeamRosterPlayer {
  return {
    canonicalPlayerId,
    name: storedPlayer?.name ?? null,
    position: storedPlayer?.position ?? null,
    eligiblePositions: storedPlayer ? knownEligiblePositions(storedPlayer) : [],
    nflTeam: storedPlayer?.nflTeam ?? null,
    byeWeek: storedPlayer?.byeWeek ?? null,
    injuryStatus: storedPlayer?.injuryStatus ?? null,
    // Filled in by valueAndRankPlayers.
    projectedValue: null,
    projectedPointsPerWeek: null,
    positionRank: null,
    positionTier: null,
    positionRankGroup: null,
    rosterSlot,
  };
}

// Empty until the next player refresh for a player stored before this was tracked; his main
// position is always one he can start at.
function knownEligiblePositions({ eligiblePositions, position }: Player): string[] {
  return eligiblePositions.length > 0 ? eligiblePositions : [position];
}
