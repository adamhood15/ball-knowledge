import { FANTASY_POSITIONS, type FantasyPosition } from "@/lib/leagueSettings/lineupSlotRegistry";
import type { PlayerPositions } from "@/lib/providers/league/LeagueProvider";

/** The two position fields Sleeper sends for a player, in its player list and its projections. */
export interface SleeperPlayerPositionFields {
  /** His listed position, which can be more detailed than any lineup slot (DE, CB, FB...). */
  position?: string | null;
  /** The positions Sleeper lets him start at. */
  fantasy_positions?: string[] | null;
}

const IDP_POSITION_BY_DETAILED_POSITION: Record<string, FantasyPosition> = {
  DE: "DL",
  DT: "DL",
  NT: "DL",
  OLB: "LB",
  ILB: "LB",
  MLB: "LB",
  CB: "DB",
  S: "DB",
  SS: "DB",
  FS: "DB",
};

function toFantasyPosition(sleeperPosition: string | null | undefined): FantasyPosition | null {
  if (!sleeperPosition) return null;
  const fantasyPosition = FANTASY_POSITIONS.find((position) => position === sleeperPosition);
  return fantasyPosition ?? IDP_POSITION_BY_DETAILED_POSITION[sleeperPosition] ?? null;
}

/**
 * Reads a Sleeper player's positions into the app's own, or null for a player no league starts
 * (offensive linemen, punters...). `fantasy_positions` decides what he's eligible for; his listed
 * position only picks the main one, and stands in when Sleeper gives no eligibility we recognize.
 */
export function readPlatformPlayerPositions(player: SleeperPlayerPositionFields): PlayerPositions | null {
  const listedPosition = toFantasyPosition(player.position);
  const reportedPositions = new Set((player.fantasy_positions ?? []).map(toFantasyPosition));
  const eligiblePositions = FANTASY_POSITIONS.filter((position) => reportedPositions.has(position));

  if (eligiblePositions.length === 0) {
    return listedPosition ? { position: listedPosition, eligiblePositions: [listedPosition] } : null;
  }

  const canStartAtListedPosition = listedPosition !== null && eligiblePositions.includes(listedPosition);
  return { position: canStartAtListedPosition ? listedPosition : eligiblePositions[0]!, eligiblePositions };
}
