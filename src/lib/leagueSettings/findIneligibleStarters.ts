import { getLineupSlotDefinition } from "@/lib/leagueSettings/lineupSlotRegistry";

/**
 * The starters sitting in a slot that accepts none of their positions. Since the platform allowed
 * the lineup, each one points to a mistake in our slot rules or position data, not the manager's.
 * A slot we don't know, or a player whose positions aren't known yet, can't be judged either way.
 */
export function findIneligibleStarters<
  RosterPlayer extends { rosterSlot: string | null; eligiblePositions: readonly string[] },
>(rosterPlayers: RosterPlayer[]): RosterPlayer[] {
  return rosterPlayers.filter(({ rosterSlot, eligiblePositions }) => {
    const lineupSlot = rosterSlot ? getLineupSlotDefinition(rosterSlot) : null;
    if (!lineupSlot || lineupSlot.kind === "reserve" || eligiblePositions.length === 0) return false;
    return !lineupSlot.eligiblePositions.some((position) => eligiblePositions.includes(position));
  });
}
