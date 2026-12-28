/**
 * The one place the app defines its positions and lineup slots: what each slot accepts, what it's
 * called on screen, and the order slots are shown in. Everything that reasons about lineups
 * (starter counts, rankings, settings tables, colors) reads from here.
 *
 * These are the app's own names: each platform's adapter translates its slot names into them.
 * Which slots a league has, and how many, always comes from its synced settings, never from here.
 */

/** Every position the app tracks, in display order. DL, LB and DB are the individual defensive
 * player (IDP) groups; offensive linemen and special teamers are left out since no league starts them. */
export const FANTASY_POSITIONS = ["QB", "RB", "WR", "TE", "K", "DEF", "DL", "LB", "DB"] as const;
export type FantasyPosition = (typeof FANTASY_POSITIONS)[number];

export const IDP_FANTASY_POSITIONS = ["DL", "LB", "DB"] as const satisfies readonly FantasyPosition[];

export type FlexSlotName = "WRRB_FLEX" | "REC_FLEX" | "FLEX" | "SUPER_FLEX" | "IDP_FLEX";
export type ReserveSlotName = "BENCH" | "IR" | "TAXI";
export type LineupSlotName = FantasyPosition | FlexSlotName | ReserveSlotName;

export interface LineupSlotDefinition {
  name: LineupSlotName;
  label: string;
  /** "position" starts one position, "flex" starts any of several, "reserve" never starts anyone. */
  kind: "position" | "flex" | "reserve";
  /** The positions that can start in this slot; empty for reserve slots. */
  eligiblePositions: readonly FantasyPosition[];
}

function positionSlot(position: FantasyPosition): LineupSlotDefinition {
  return { name: position, label: position, kind: "position", eligiblePositions: [position] };
}

function flexSlot(
  name: FlexSlotName,
  label: string,
  eligiblePositions: readonly FantasyPosition[],
): LineupSlotDefinition {
  return { name, label, kind: "flex", eligiblePositions };
}

function reserveSlot(name: ReserveSlotName, label: string): LineupSlotDefinition {
  return { name, label, kind: "reserve", eligiblePositions: [] };
}

/** Every lineup slot type, in display order. */
export const LINEUP_SLOTS: readonly LineupSlotDefinition[] = [
  positionSlot("QB"),
  positionSlot("RB"),
  positionSlot("WR"),
  positionSlot("TE"),
  flexSlot("WRRB_FLEX", "WR/RB flex", ["RB", "WR"]),
  flexSlot("REC_FLEX", "WR/TE flex", ["WR", "TE"]),
  flexSlot("FLEX", "Flex", ["RB", "WR", "TE"]),
  flexSlot("SUPER_FLEX", "Superflex", ["QB", "RB", "WR", "TE"]),
  positionSlot("K"),
  positionSlot("DEF"),
  positionSlot("DL"),
  positionSlot("LB"),
  positionSlot("DB"),
  flexSlot("IDP_FLEX", "IDP flex", IDP_FANTASY_POSITIONS),
  reserveSlot("BENCH", "Bench"),
  reserveSlot("IR", "IR"),
  reserveSlot("TAXI", "Taxi"),
];

export const FLEX_LINEUP_SLOTS = LINEUP_SLOTS.filter((lineupSlot) => lineupSlot.kind === "flex");

/** Flex slots that accept the fewest positions come first. */
export const FLEX_LINEUP_SLOTS_NARROWEST_FIRST = [...FLEX_LINEUP_SLOTS].sort(
  (firstSlot, secondSlot) => firstSlot.eligiblePositions.length - secondSlot.eligiblePositions.length,
);

const LINEUP_SLOT_BY_NAME = new Map<string, LineupSlotDefinition>(
  LINEUP_SLOTS.map((lineupSlot) => [lineupSlot.name, lineupSlot]),
);

/** The slot's definition, or null for a name the registry doesn't know. Callers must handle null
 * rather than assume what an unknown slot accepts. */
export function getLineupSlotDefinition(slotName: string): LineupSlotDefinition | null {
  return LINEUP_SLOT_BY_NAME.get(slotName) ?? null;
}

/** Whether a player in this slot is starting. False for a slot the registry doesn't know. */
export function isStartingSlot(slotName: string): boolean {
  const lineupSlot = getLineupSlotDefinition(slotName);
  return lineupSlot !== null && lineupSlot.kind !== "reserve";
}

/** The slot's display name; an unknown slot shows under its raw name so it's never hidden. */
export function lineupSlotLabel(slotName: string): string {
  return getLineupSlotDefinition(slotName)?.label ?? slotName;
}

const FIRST_RESERVE_SLOT_INDEX = LINEUP_SLOTS.findIndex((lineupSlot) => lineupSlot.kind === "reserve");

function lineupSlotDisplayRank(slotName: string): number {
  const displayIndex = LINEUP_SLOTS.findIndex((lineupSlot) => lineupSlot.name === slotName);
  // An unknown slot goes between the last starting slot and the bench.
  return displayIndex === -1 ? FIRST_RESERVE_SLOT_INDEX - 0.5 : displayIndex;
}

/** Array.sort comparator for slot names, in display order. */
export function compareLineupSlots(firstSlotName: string, secondSlotName: string): number {
  return lineupSlotDisplayRank(firstSlotName) - lineupSlotDisplayRank(secondSlotName);
}
