import { FANTASY_POSITIONS, IDP_FANTASY_POSITIONS } from "@/lib/leagueSettings/lineupSlotRegistry";
import type { ProjectedStatLine, WeeklyPlayerProjection } from "@/lib/projections/ProjectionsProvider";
import { summarizePlayerProjectedWeeks } from "@/lib/valuation/getPlayerProjectedValue";
import { getRemainingWeekNumbers } from "@/lib/valuation/getRemainingWeekNumbers";
import { countLeagueStartersByPosition } from "@/lib/valuation/positionTiers/countLeagueStartersByPosition";
import {
  getPositionTierForRank,
  lowestNumberedRank,
  type PositionTier,
} from "@/lib/valuation/positionTiers/positionTier";

/**
 * A league's position-by-position picture of "what's typically available": how many players at
 * each position start league-wide, and the points per week of the top players at each position
 * across the whole NFL (free agents included) under this league's scoring. Small by design — only
 * the top 3x-starters per list are kept (a few hundred numbers); anyone below that is red with no
 * rank number — so a roster page can read it cheaply on every view.
 */
export interface RankedPlayer {
  /** Sleeper player id — the same canonical id roster players carry. */
  playerId: string;
  projectedPointsPerWeek: number;
}

/** The ranking list for individual defensive players who can only start through IDP_FLEX: every
 * DL, LB and DB together, since any of them can fill that slot. */
export const IDP_RANKING_GROUP = "IDP";

export interface LeaguePositionRankings {
  /** How many players start league-wide, per ranking group (a position, or IDP_RANKING_GROUP). */
  starterCountByPosition: Record<string, number>;
  /** Which ranking group each position is ranked in: its own position, or IDP_RANKING_GROUP for a
   * defensive position with no dedicated lineup slot in a league with IDP_FLEX. */
  rankingGroupByPosition: Record<string, string>;
  /** Per ranking group, highest first, at most lowestNumberedRank(starters) entries. Player ids
   * are kept so a ranked player's rank comes from their own entry, not a re-comparison by value. */
  rankedPlayersByPosition: Record<string, RankedPlayer[]>;
}

const IDP_POSITION_SET = new Set<string>(IDP_FANTASY_POSITIONS);

/**
 * A defensive position with its own lineup slot is ranked at that position (like any offensive
 * position). One the league can only start through IDP_FLEX is ranked in the combined IDP list,
 * because what decides whether such a player starts is how he compares to every defender.
 */
function assignRankingGroups(rosterConstruction: Record<string, number>): Record<string, string> {
  const leagueHasIdpFlex = (rosterConstruction.IDP_FLEX ?? 0) > 0;
  return Object.fromEntries(
    FANTASY_POSITIONS.map((position) => {
      const hasDedicatedSlot = (rosterConstruction[position] ?? 0) > 0;
      const rankedInIdpList = IDP_POSITION_SET.has(position) && !hasDedicatedSlot && leagueHasIdpFlex;
      return [position, rankedInIdpList ? IDP_RANKING_GROUP : position];
    }),
  );
}

/** Every defender, highest first — the list a flex-only defender is ranked in. */
function combineDefenderRankings(allRankedPlayersByPosition: Record<string, RankedPlayer[]>): RankedPlayer[] {
  return IDP_FANTASY_POSITIONS.flatMap((position) => allRankedPlayersByPosition[position] ?? []).sort(
    (higherRankedPlayer, lowerRankedPlayer) =>
      lowerRankedPlayer.projectedPointsPerWeek - higherRankedPlayer.projectedPointsPerWeek,
  );
}

const FANTASY_POSITION_SET = new Set<string>(FANTASY_POSITIONS);

/**
 * Builds the rankings from every player's projections for each remaining week (one array of
 * projections per week). Points per week come from summarizePlayerProjectedWeeks — the same
 * function behind each roster's own values — over the same remaining weeks minus the player's
 * team's bye, so a rostered player is ranked against an identical version of themselves.
 */
export function buildLeaguePositionRankings({
  weeklyProjections,
  currentWeek,
  scoringSettings,
  rosterConstruction,
  teamCount,
  byeWeekForNflTeam,
}: {
  weeklyProjections: WeeklyPlayerProjection[][];
  currentWeek: number;
  scoringSettings: Record<string, number>;
  rosterConstruction: Record<string, number>;
  teamCount: number;
  byeWeekForNflTeam: (nflTeam: string | null) => number | null;
}): LeaguePositionRankings {
  const allRankedPlayersByPosition = rankEveryPlayerByPosition({
    weeklyProjections,
    currentWeek,
    scoringSettings,
    byeWeekForNflTeam,
  });
  const sortedPointsPerWeekByPosition: Record<string, number[]> = {};
  for (const [position, positionRankedPlayers] of Object.entries(allRankedPlayersByPosition)) {
    sortedPointsPerWeekByPosition[position] = positionRankedPlayers.map((rankedPlayer) => rankedPlayer.projectedPointsPerWeek);
  }
  const leagueStarterCountByPosition = countLeagueStartersByPosition({
    rosterConstruction,
    teamCount,
    sortedPointsPerWeekByPosition,
  });
  const rankingGroupByPosition = assignRankingGroups(rosterConstruction);

  // Positions ranked in their own list keep their own starter count. The IDP list's starters are
  // every defender the league starts, whatever their position.
  const starterCountByPosition: Record<string, number> = {};
  const allRankedPlayersByGroup: Record<string, RankedPlayer[]> = { ...allRankedPlayersByPosition };
  for (const [position, leagueStarterCount] of Object.entries(leagueStarterCountByPosition)) {
    if (rankingGroupByPosition[position] === position) starterCountByPosition[position] = leagueStarterCount;
  }
  if (Object.values(rankingGroupByPosition).includes(IDP_RANKING_GROUP)) {
    const leagueDefenderStarterCount = IDP_FANTASY_POSITIONS.reduce(
      (defenderStartersSoFar, position) => defenderStartersSoFar + (leagueStarterCountByPosition[position] ?? 0),
      0,
    );
    if (leagueDefenderStarterCount > 0) starterCountByPosition[IDP_RANKING_GROUP] = leagueDefenderStarterCount;
    allRankedPlayersByGroup[IDP_RANKING_GROUP] = combineDefenderRankings(allRankedPlayersByPosition);
  }

  const rankedPlayersByPosition: Record<string, RankedPlayer[]> = {};
  for (const [rankingGroup, leagueStarterCount] of Object.entries(starterCountByPosition)) {
    rankedPlayersByPosition[rankingGroup] = (allRankedPlayersByGroup[rankingGroup] ?? []).slice(
      0,
      lowestNumberedRank(leagueStarterCount),
    );
  }

  return { starterCountByPosition, rankingGroupByPosition, rankedPlayersByPosition };
}

interface PlayerWeeklyProjections {
  position: string;
  nflTeam: string | null;
  statLineByWeek: Map<number, ProjectedStatLine>;
}

function rankEveryPlayerByPosition({
  weeklyProjections,
  currentWeek,
  scoringSettings,
  byeWeekForNflTeam,
}: {
  weeklyProjections: WeeklyPlayerProjection[][];
  currentWeek: number;
  scoringSettings: Record<string, number>;
  byeWeekForNflTeam: (nflTeam: string | null) => number | null;
}): Record<string, RankedPlayer[]> {
  const projectionsByPlayerId = new Map<string, PlayerWeeklyProjections>();
  for (const weekProjections of weeklyProjections) {
    for (const projection of weekProjections) {
      if (!FANTASY_POSITION_SET.has(projection.position)) continue;
      const playerProjections = projectionsByPlayerId.get(projection.externalPlayerId) ?? {
        position: projection.position,
        nflTeam: projection.nflTeam,
        statLineByWeek: new Map<number, ProjectedStatLine>(),
      };
      playerProjections.statLineByWeek.set(projection.week, projection.statLine);
      projectionsByPlayerId.set(projection.externalPlayerId, playerProjections);
    }
  }

  const rankedPlayersByPosition: Record<string, RankedPlayer[]> = {};
  for (const [playerId, playerProjections] of projectionsByPlayerId) {
    const availableWeeks = getRemainingWeekNumbers({
      currentWeek,
      byeWeek: byeWeekForNflTeam(playerProjections.nflTeam),
    });
    const weeklyStatLines = availableWeeks
      .map((week) => playerProjections.statLineByWeek.get(week))
      .filter((statLine): statLine is ProjectedStatLine => statLine !== undefined);
    const projectedWeeksSummary = summarizePlayerProjectedWeeks({
      weeklyStatLines,
      scoringSettings,
      position: playerProjections.position,
    });
    if (!projectedWeeksSummary) continue;
    (rankedPlayersByPosition[playerProjections.position] ??= []).push({
      playerId,
      projectedPointsPerWeek: projectedWeeksSummary.projectedPointsPerWeek,
    });
  }

  for (const positionRankedPlayers of Object.values(rankedPlayersByPosition)) {
    positionRankedPlayers.sort(
      (higherRankedPlayer, lowerRankedPlayer) =>
        lowerRankedPlayer.projectedPointsPerWeek - higherRankedPlayer.projectedPointsPerWeek,
    );
  }
  return rankedPlayersByPosition;
}

// Two independently-computed points-per-week values for the same player can differ by float noise.
const SAME_POINTS_PER_WEEK_TOLERANCE = 1e-6;

export interface PlayerPositionPlacement {
  /** 1-based rank within rankingGroup, or null when the player is below every kept entry. */
  positionRank: number | null;
  positionTier: PositionTier | null;
  /** The list the rank is within — the player's position, or IDP_RANKING_GROUP — or null when the
   * league doesn't rank this position at all. */
  rankingGroup: string | null;
}

/**
 * Where a player lands among the league's rankings for their position. A player who appears in
 * the ranking gets their own entry's rank: the roster's values and the ranking are cached
 * separately and can be hours apart, so re-comparing by value could place a player against a
 * slightly different version of themselves. Anyone not in the ranking is placed by value.
 */
export function placePlayerInPositionRankings(
  {
    playerId,
    projectedPointsPerWeek,
    position,
  }: { playerId: string; projectedPointsPerWeek: number; position: string },
  rankings: LeaguePositionRankings,
): PlayerPositionPlacement {
  const rankingGroup = rankings.rankingGroupByPosition[position] ?? position;
  const leagueStarterCount = rankings.starterCountByPosition[rankingGroup];
  const positionRankedPlayers = rankings.rankedPlayersByPosition[rankingGroup];
  if (!leagueStarterCount || !positionRankedPlayers) {
    return { positionRank: null, positionTier: null, rankingGroup: null };
  }

  const ownEntryIndex = positionRankedPlayers.findIndex((rankedPlayer) => rankedPlayer.playerId === playerId);
  const playersProjectedHigher =
    ownEntryIndex >= 0
      ? ownEntryIndex
      : positionRankedPlayers.filter(
          (rankedPlayer) =>
            rankedPlayer.projectedPointsPerWeek > projectedPointsPerWeek + SAME_POINTS_PER_WEEK_TOLERANCE,
        ).length;
  if (playersProjectedHigher >= positionRankedPlayers.length) {
    return { positionRank: null, positionTier: "low", rankingGroup };
  }

  const positionRank = playersProjectedHigher + 1;
  return { positionRank, positionTier: getPositionTierForRank(positionRank, leagueStarterCount), rankingGroup };
}
