import type { TeamRosterPlayer } from "@/components/leagues/TeamRosterCard";
import { createSleeperPlayerProjectionsLookup } from "@/lib/projections/CachedPlayerProjectionsLookup";
import { getRosterProjectedValues } from "@/lib/valuation/getRosterProjectedValues";
import {
  placePlayerInPositionRankings,
  placePlayerInRankingList,
  type LeaguePositionRankings,
} from "@/lib/valuation/positionTiers/leaguePositionRankings";

/**
 * Fills in each player's projected value under the league's scoring, and his rank and tier. Reads
 * only these players' projections. Players are ranked in their own best-fitting list, or all in
 * `rankingSlot`'s list when one is given. Rankings may still be building (null), or be served from
 * a different cache than the values, in which case values show without ranks.
 */
export async function valueAndRankPlayers<ListedPlayer extends TeamRosterPlayer>({
  players,
  scoringSettings,
  season,
  currentWeek,
  rankings: rankingsOrPending,
  rankingSlot = null,
}: {
  players: ListedPlayer[];
  scoringSettings: Record<string, number>;
  season: string;
  currentWeek: number;
  rankings: LeaguePositionRankings | null | Promise<LeaguePositionRankings | null>;
  rankingSlot?: string | null;
}): Promise<ListedPlayer[]> {
  const [projectedValueByCanonicalId, rankings] = await Promise.all([
    getRosterProjectedValues({
      players: players.map(({ canonicalPlayerId, position, byeWeek }) => ({ canonicalPlayerId, position, byeWeek })),
      scoringSettings,
      currentWeek,
      season,
      projectionsLookup: createSleeperPlayerProjectionsLookup(),
    }),
    rankingsOrPending,
  ]);

  return players.map((player) => {
    const playerProjectedValue = projectedValueByCanonicalId.get(player.canonicalPlayerId);
    const projectedPointsPerWeek = playerProjectedValue?.projectedPointsPerWeek ?? null;
    return {
      ...player,
      projectedValue: playerProjectedValue?.projectedValue ?? null,
      projectedPointsPerWeek,
      ...placePlayer(player, projectedPointsPerWeek, rankings, rankingSlot),
    };
  });
}

type PlayerPlacement = Pick<TeamRosterPlayer, "positionRank" | "positionTier" | "positionRankGroup">;

const UNPLACED: PlayerPlacement = { positionRank: null, positionTier: null, positionRankGroup: null };

function placePlayer(
  { canonicalPlayerId: playerId, position, eligiblePositions }: TeamRosterPlayer,
  projectedPointsPerWeek: number | null,
  rankings: LeaguePositionRankings | null,
  rankingSlot: string | null,
): PlayerPlacement {
  if (projectedPointsPerWeek === null || position === null || rankings === null) return UNPLACED;
  const { positionRank, positionTier, rankingGroup } = rankingSlot
    ? placePlayerInRankingList({ playerId, projectedPointsPerWeek }, rankingSlot, rankings)
    : placePlayerInPositionRankings({ playerId, projectedPointsPerWeek, position, eligiblePositions }, rankings);
  return { positionRank, positionTier, positionRankGroup: rankingGroup };
}
