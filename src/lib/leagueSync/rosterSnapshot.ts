export interface RosterSnapshotPlayer {
  canonicalPlayerId: string;
  rosterSlot: string | null;
}

/**
 * Reads the players JSON stored on a Roster row, checking its shape. An entry without a player ID
 * is skipped and logged; a missing or malformed slot becomes null rather than losing the player.
 */
export function readRosterSnapshotPlayers(storedPlayers: unknown): RosterSnapshotPlayer[] {
  if (!Array.isArray(storedPlayers)) {
    console.warn("[rosterSnapshot] A stored roster's players aren't a list; treating the roster as empty.");
    return [];
  }

  const rosterPlayers = (storedPlayers as unknown[]).flatMap((storedPlayer): RosterSnapshotPlayer[] => {
    const { canonicalPlayerId, rosterSlot } = (storedPlayer ?? {}) as Record<string, unknown>;
    if (typeof canonicalPlayerId !== "string") return [];
    return [{ canonicalPlayerId, rosterSlot: typeof rosterSlot === "string" ? rosterSlot : null }];
  });

  const skippedEntryCount = storedPlayers.length - rosterPlayers.length;
  if (skippedEntryCount > 0) {
    console.warn(`[rosterSnapshot] Skipped ${skippedEntryCount} stored roster entries with no player ID.`);
  }
  return rosterPlayers;
}
