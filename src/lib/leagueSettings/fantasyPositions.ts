import { FANTASY_POSITIONS, type FantasyPosition } from "@/lib/leagueSettings/lineupSlotRegistry";

// Sleeper reports a defender's detailed position (DE, CB, OLB...), but leagues' IDP slots use the
// DL/LB/DB groups — the same grouping Sleeper's own `fantasy_positions` field uses.
const IDP_FANTASY_POSITION_BY_DETAILED_POSITION: Record<string, FantasyPosition> = {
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

/** The fantasy position a player is rostered and ranked at, or null for a position no league starts. */
export function toFantasyPosition(position: string | null): FantasyPosition | null {
  if (!position) return null;
  const alreadyFantasyPosition = FANTASY_POSITIONS.find((fantasyPosition) => fantasyPosition === position);
  return alreadyFantasyPosition ?? IDP_FANTASY_POSITION_BY_DETAILED_POSITION[position] ?? null;
}
