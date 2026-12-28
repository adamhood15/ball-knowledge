import type { PrismaClient } from "@/generated/prisma/client";
import type { TeamRosterPlayer } from "@/components/leagues/TeamRosterCard";
import { readLeaguePositionRankingsForPage } from "@/lib/leagueSync/positionRankings/readLeaguePositionRankingsForPage";
import { createSleeperPlayerProjectionsLookup } from "@/lib/projections/CachedPlayerProjectionsLookup";
import { getCurrentNflSeason, getCurrentNflWeek } from "@/lib/providers/league/sleeper/sleeperUserLookup";
import { getRosterProjectedValues } from "@/lib/valuation/getRosterProjectedValues";
import {
  placePlayerInPositionRankings,
  type LeaguePositionRankings,
} from "@/lib/valuation/positionTiers/leaguePositionRankings";

export interface RosterWithProjectedValues {
  players: TeamRosterPlayer[];
  /** True when projections couldn't be fetched at all (e.g. Sleeper or the projections cache is
   * unreachable) — distinct from a player simply having no projection, so the page can tell the
   * user something went wrong instead of silently showing a roster with no values. */
  projectionsUnavailable: boolean;
}

/**
 * Fetches real Sleeper-derived projected values for one specific roster's players, on demand,
 * when that roster's page is opened — not pre-computed for the whole league. Never lets a
 * projections-fetch failure break the roster page itself: on any error, players keep the
 * `projectedValue: null` they already have from getTeamRosterView and `projectionsUnavailable`
 * is set so the page can show the user an error message.
 *
 * Uses Sleeper's undocumented weekly projections endpoint rather than FantasyPros: it's free, has
 * no per-position player cap, and covers every real remaining week rather than one season total.
 * It's licensed for non-commercial use only and could change without notice since it isn't part
 * of Sleeper's official API — worth revisiting (a commercial license from Sleeper, or an upgraded
 * paid provider) before this app leaves non-commercial use.
 */
export async function attachProjectedValuesToRoster({
  leagueId,
  prisma,
  players,
}: {
  leagueId: string;
  prisma: Pick<PrismaClient, "league">;
  players: TeamRosterPlayer[];
}): Promise<RosterWithProjectedValues> {
  try {
    const league = await prisma.league.findUniqueOrThrow({ where: { id: leagueId } });
    const scoringSettings = (league.scoringSettings as Record<string, number> | null) ?? {};

    const [currentWeek, season] = await Promise.all([getCurrentNflWeek(), getCurrentNflSeason()]);

    const projectionsLookup = createSleeperPlayerProjectionsLookup();

    // Independent reads: this roster's own projections, and the league's small cached rankings
    // (which never throws — tier colors are an enhancement, not something to fail the page over).
    const [projectedValueByCanonicalId, leaguePositionRankings] = await Promise.all([
      getRosterProjectedValues({
        players: players.map((player) => ({
          canonicalPlayerId: player.canonicalPlayerId,
          position: player.position,
          byeWeek: player.byeWeek,
        })),
        scoringSettings,
        currentWeek,
        season,
        projectionsLookup,
      }),
      readLeaguePositionRankingsForPage({ leagueId, season, currentWeek }),
    ]);

    return {
      players: players.map((player) => {
        const playerProjectedValue = projectedValueByCanonicalId.get(player.canonicalPlayerId);
        const projectedPointsPerWeek = playerProjectedValue?.projectedPointsPerWeek ?? null;
        return {
          ...player,
          projectedValue: playerProjectedValue?.projectedValue ?? null,
          projectedPointsPerWeek,
          ...placeRosterPlayer(player.canonicalPlayerId, projectedPointsPerWeek, player.position, leaguePositionRankings),
        };
      }),
      projectionsUnavailable: false,
    };
  } catch (error) {
    console.error("Failed to fetch roster projected values, showing the roster without them:", error);
    return { players, projectionsUnavailable: true };
  }
}

type RosterPlayerPlacement = Pick<TeamRosterPlayer, "positionRank" | "positionTier" | "positionRankGroup">;

const UNPLACED: RosterPlayerPlacement = { positionRank: null, positionTier: null, positionRankGroup: null };

function placeRosterPlayer(
  canonicalPlayerId: string,
  projectedPointsPerWeek: number | null,
  position: string | null,
  leaguePositionRankings: LeaguePositionRankings | null,
): RosterPlayerPlacement {
  if (projectedPointsPerWeek === null || position === null || leaguePositionRankings === null) return UNPLACED;
  const { positionRank, positionTier, rankingGroup } = placePlayerInPositionRankings(
    { playerId: canonicalPlayerId, projectedPointsPerWeek, position },
    leaguePositionRankings,
  );
  return { positionRank, positionTier, positionRankGroup: rankingGroup };
}
