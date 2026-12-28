import { isStartingSlot, lineupSlotLabel, type LineupSlotName } from "@/lib/leagueSettings/lineupSlotRegistry";
import { ALL_PLAYERS_LIST } from "@/lib/valuation/positionTiers/leaguePositionRankings";

export interface PlayerListTab {
  /** ALL_PLAYERS_LIST, or the lineup slot whose ranking list the tab shows. */
  name: string;
  label: string;
}

// Left to right on the Players page. Unlike the registry's lineup order, defenders come before
// kickers and team defenses.
const TAB_SLOT_ORDER: readonly LineupSlotName[] = [
  "QB",
  "RB",
  "WR",
  "TE",
  "WRRB_FLEX",
  "REC_FLEX",
  "FLEX",
  "SUPER_FLEX",
  "LB",
  "DL",
  "DB",
  "IDP_FLEX",
  "K",
  "DEF",
];

/** All, then one tab for each kind of starting slot the league has. */
export function getPlayerListTabs(rosterConstruction: Record<string, number>): PlayerListTab[] {
  const leagueSlots = TAB_SLOT_ORDER.filter(
    (slotName) => isStartingSlot(slotName) && (rosterConstruction[slotName] ?? 0) > 0,
  );
  return [
    { name: ALL_PLAYERS_LIST, label: "All" },
    ...leagueSlots.map((slotName) => ({ name: slotName, label: lineupSlotLabel(slotName) })),
  ];
}

export function selectPlayerListTab(tabs: PlayerListTab[], requestedTabName: string | undefined): PlayerListTab {
  return tabs.find((tab) => tab.name === requestedTabName) ?? tabs[0]!;
}
