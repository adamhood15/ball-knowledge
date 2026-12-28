// The NFL positions this app tracks: the offensive positions, kicker and team defense, plus the
// three individual defensive player (IDP) groups leagues build their DL/LB/DB/IDP_FLEX slots
// from. Offensive line and special teams (G/T/C/OL/OT/OG, LS, P) are excluded since no league
// starts them, even though Sleeper's player list includes them. Whether a given league actually
// uses IDPs is decided by its own lineup slots and scoring, not here.
export const OFFENSIVE_FANTASY_POSITIONS = ["QB", "RB", "WR", "TE", "K", "DEF"];
export const IDP_FANTASY_POSITIONS = ["DL", "LB", "DB"];
export const FANTASY_RELEVANT_POSITIONS = [...OFFENSIVE_FANTASY_POSITIONS, ...IDP_FANTASY_POSITIONS];

// Sleeper reports a defender's detailed position (DE, CB, OLB...), but leagues' IDP slots use the
// DL/LB/DB groups — the same grouping Sleeper's own `fantasy_positions` field uses.
const IDP_FANTASY_POSITION_BY_DETAILED_POSITION: Record<string, string> = {
  DL: "DL",
  DE: "DL",
  DT: "DL",
  NT: "DL",
  LB: "LB",
  OLB: "LB",
  ILB: "LB",
  MLB: "LB",
  DB: "DB",
  CB: "DB",
  S: "DB",
  SS: "DB",
  FS: "DB",
};

/** The fantasy position a player is rostered and ranked at, or null for a position no league starts. */
export function toFantasyPosition(position: string | null): string | null {
  if (!position) return null;
  if (OFFENSIVE_FANTASY_POSITIONS.includes(position)) return position;
  return IDP_FANTASY_POSITION_BY_DETAILED_POSITION[position] ?? null;
}
