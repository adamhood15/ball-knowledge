/**
 * Tallies a league's flat slot list (one entry per slot, in the app's slot names) into the
 * rosterConstruction shape, e.g. { QB: 1, RB: 2, BENCH: 6 }. Works for any slot layout.
 */
export function countLineupSlots(lineupSlots: string[]): Record<string, number> {
  const slotCounts: Record<string, number> = {};
  for (const slotName of lineupSlots) {
    slotCounts[slotName] = (slotCounts[slotName] ?? 0) + 1;
  }
  return slotCounts;
}
