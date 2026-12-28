import { ALL_PLAYERS_TAB } from "@/lib/leaguePlayers/playerListTabs";
import type { LeaguePositionRankings } from "@/lib/valuation/positionTiers/leaguePositionRankings";

/** The players a tab lists, best first: one slot's ranking list, or every list combined for All. */
export function rankedPlayerIdsForTab(rankings: LeaguePositionRankings, tabName: string): string[] {
  if (tabName !== ALL_PLAYERS_TAB) {
    return (rankings.rankingListBySlot[tabName]?.rankedPlayers ?? []).map((rankedPlayer) => rankedPlayer.playerId);
  }

  const everyListEntry = Object.values(rankings.rankingListBySlot).flatMap((rankingList) => rankingList.rankedPlayers);
  everyListEntry.sort(
    (higherRankedPlayer, lowerRankedPlayer) =>
      lowerRankedPlayer.projectedPointsPerWeek - higherRankedPlayer.projectedPointsPerWeek,
  );
  // A Set keeps the first of a player's entries: the same player can be in several lists.
  return [...new Set(everyListEntry.map((rankedPlayer) => rankedPlayer.playerId))];
}
