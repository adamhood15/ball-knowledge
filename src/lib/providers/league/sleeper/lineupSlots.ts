import { getLineupSlotDefinition } from "@/lib/leagueSettings/lineupSlotRegistry";

// Sleeper's other slot names are already the app's own.
const APP_SLOT_NAME_BY_SLEEPER_NAME: Record<string, string> = { BN: "BENCH" };

/**
 * Translates a league's `roster_positions` into the app's slot names, in the same order. A slot
 * the registry doesn't know keeps its own name and is logged: we can't tell who may start there,
 * so nothing downstream should guess.
 */
export function translatePlatformLineupSlots(sleeperSlotNames: string[]): string[] {
  const lineupSlots = sleeperSlotNames.map((slotName) => APP_SLOT_NAME_BY_SLEEPER_NAME[slotName] ?? slotName);

  const unknownSlots = new Set(lineupSlots.filter((slotName) => !getLineupSlotDefinition(slotName)));
  if (unknownSlots.size > 0) {
    console.warn(
      `[sleeper/lineupSlots] Unknown lineup slot(s): ${[...unknownSlots].join(", ")}. Add them to lineupSlotRegistry.ts; until then they aren't counted when ranking players.`,
    );
  }
  return lineupSlots;
}
