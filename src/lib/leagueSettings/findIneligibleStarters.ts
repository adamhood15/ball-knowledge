import { getLineupSlotDefinition, isStartingSlot } from "@/lib/leagueSettings/lineupSlotRegistry";

/**
 * The starters sitting in a slot that accepts none of their positions. Since the platform allowed
 * the lineup, each one points to a mistake in our slot rules or position data, not the manager's.
 * A slot we don't know, or a player whose positions aren't known yet, can't be judged either way.
 */
export function findIneligibleStarters<
  RosterPlayer extends { rosterSlot: string | null; eligiblePositions: readonly string[] },
>(rosterPlayers: RosterPlayer[]): RosterPlayer[] {
  return rosterPlayers.filter(({ rosterSlot, eligiblePositions }) => {
    if (!rosterSlot || !isStartingSlot(rosterSlot) || eligiblePositions.length === 0) return false;
    const slotPositions = getLineupSlotDefinition(rosterSlot)?.eligiblePositions ?? [];
    return !slotPositions.some((position) => eligiblePositions.includes(position));
  });
}
