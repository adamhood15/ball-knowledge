import {
  FLEX_LINEUP_SLOTS_NARROWEST_FIRST,
  LINEUP_SLOTS,
  type LineupSlotDefinition,
} from "@/lib/leagueSettings/lineupSlotRegistry";
import type { ProjectedStatLine, WeeklyPlayerProjection } from "@/lib/projections/ProjectionsProvider";
import { summarizePlayerProjectedWeeks } from "@/lib/valuation/getPlayerProjectedValue";
import { getRemainingWeekNumbers } from "@/lib/valuation/getRemainingWeekNumbers";
import { countLeagueStartersByPosition } from "@/lib/valuation/positionTiers/countLeagueStartersByPosition";
import {
  getPositionTierForRank,
  lowestNumberedRank,
  type PositionTier,
} from "@/lib/valuation/positionTiers/positionTier";

export interface RankedPlayer {
  /** Sleeper player id — the same canonical id roster players carry. */
  playerId: string;
  projectedPointsPerWeek: number;
}

/** Everyone who can start in one kind of lineup slot, best first. */
export interface SlotRankingList {
  /** How many of these players start league-wide, whichever slot they start in. */
  leagueStarterCount: number;
  /** At most lowestNumberedRank(leagueStarterCount) entries. Player ids are kept so a ranked
   * player's rank comes from their own entry, not a re-comparison by value. */
  rankedPlayers: RankedPlayer[];
}

/**
 * A league's picture of "what's typically available": one ranking list for each kind of starting
 * slot the league has (QB, RB, FLEX, SUPER_FLEX, IDP_FLEX...), covering the whole NFL, free agents
 * included, under this league's scoring. Small by design, so a roster page can read it cheaply on
 * every view: each list stops at 3x its starters, and anyone below that is red with no number.
 */
export interface LeaguePositionRankings {
  rankingListBySlot: Record<string, SlotRankingList>;
}

/** The list holding every player who can start anywhere in the league, whatever the slot. */
export const ALL_PLAYERS_LIST = "ALL";

export interface LeaguePositionRankingsWithOrder extends LeaguePositionRankings {
  /** Every player in each slot's list and in ALL_PLAYERS_LIST, best first, however low he ranks. */
  playerIdsByList: Record<string, string[]>;
}

/** A player with everything needed to place him in each list he's eligible for. */
interface EligibleRankedPlayer extends RankedPlayer {
  position: string;
  eligiblePositions: readonly string[];
  nflTeam: string | null;
}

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
}): LeaguePositionRankingsWithOrder {
  const everyRankedPlayer = rankEveryPlayer({ weeklyProjections, currentWeek, scoringSettings, byeWeekForNflTeam });

  // Counted at each player's main position only, so nobody fills two starting spots.
  const sortedPointsPerWeekByPosition: Record<string, number[]> = {};
  for (const { position, projectedPointsPerWeek } of everyRankedPlayer) {
    (sortedPointsPerWeekByPosition[position] ??= []).push(projectedPointsPerWeek);
  }
  const leagueStarterCountByPosition = countLeagueStartersByPosition({
    rosterConstruction,
    teamCount,
    sortedPointsPerWeekByPosition,
  });

  const rankingListBySlot: Record<string, SlotRankingList> = {};
  const playerIdsByList: Record<string, string[]> = {};
  const startablePlayerIds = new Set<string>();
  for (const lineupSlot of LINEUP_SLOTS) {
    if (lineupSlot.kind === "reserve" || !rosterConstruction[lineupSlot.name]) continue;
    const leagueStarterCount = lineupSlot.eligiblePositions.reduce(
      (startersSoFar, position) => startersSoFar + (leagueStarterCountByPosition[position] ?? 0),
      0,
    );
    if (leagueStarterCount === 0) continue;

    const slotPlayers = everyRankedPlayer.filter((rankedPlayer) =>
      canStartInSlot(rankedPlayer.eligiblePositions, lineupSlot),
    );
    playerIdsByList[lineupSlot.name] = slotPlayers.filter(isWorthListing).map((rankedPlayer) => rankedPlayer.playerId);
    for (const playerId of playerIdsByList[lineupSlot.name]!) startablePlayerIds.add(playerId);
    rankingListBySlot[lineupSlot.name] = {
      leagueStarterCount,
      rankedPlayers: slotPlayers
        .slice(0, lowestNumberedRank(leagueStarterCount))
        .map(({ playerId, projectedPointsPerWeek }) => ({ playerId, projectedPointsPerWeek })),
    };
  }
  playerIdsByList[ALL_PLAYERS_LIST] = everyRankedPlayer
    .filter((rankedPlayer) => startablePlayerIds.has(rankedPlayer.playerId))
    .map((rankedPlayer) => rankedPlayer.playerId);
  return { rankingListBySlot, playerIdsByList };
}

/** Sleeper still sends rows for players who left the NFL: no team, and projected for nothing. */
function isWorthListing({ nflTeam, projectedPointsPerWeek }: EligibleRankedPlayer): boolean {
  return nflTeam !== null || projectedPointsPerWeek > 0;
}

function canStartInSlot(eligiblePositions: readonly string[], lineupSlot: LineupSlotDefinition): boolean {
  return lineupSlot.eligiblePositions.some((position) => eligiblePositions.includes(position));
}

interface PlayerWeeklyProjections {
  position: string;
  eligiblePositions: readonly string[];
  nflTeam: string | null;
  statLineByWeek: Map<number, ProjectedStatLine>;
}

/** Every projected player at any position, by points per week, highest first. */
function rankEveryPlayer({
  weeklyProjections,
  currentWeek,
  scoringSettings,
  byeWeekForNflTeam,
}: {
  weeklyProjections: WeeklyPlayerProjection[][];
  currentWeek: number;
  scoringSettings: Record<string, number>;
  byeWeekForNflTeam: (nflTeam: string | null) => number | null;
}): EligibleRankedPlayer[] {
  const projectionsByPlayerId = new Map<string, PlayerWeeklyProjections>();
  for (const weekProjections of weeklyProjections) {
    for (const projection of weekProjections) {
      const playerProjections = projectionsByPlayerId.get(projection.externalPlayerId) ?? {
        position: projection.position,
        eligiblePositions: projection.eligiblePositions,
        nflTeam: projection.nflTeam,
        statLineByWeek: new Map<number, ProjectedStatLine>(),
      };
      playerProjections.statLineByWeek.set(projection.week, projection.statLine);
      projectionsByPlayerId.set(projection.externalPlayerId, playerProjections);
    }
  }

  const everyRankedPlayer: EligibleRankedPlayer[] = [];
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
    everyRankedPlayer.push({
      playerId,
      position: playerProjections.position,
      eligiblePositions: playerProjections.eligiblePositions,
      nflTeam: playerProjections.nflTeam,
      projectedPointsPerWeek: projectedWeeksSummary.projectedPointsPerWeek,
    });
  }

  return everyRankedPlayer.sort(
    (higherRankedPlayer, lowerRankedPlayer) =>
      lowerRankedPlayer.projectedPointsPerWeek - higherRankedPlayer.projectedPointsPerWeek,
  );
}

// Two independently-computed points-per-week values for the same player can differ by float noise.
const SAME_POINTS_PER_WEEK_TOLERANCE = 1e-6;

export interface PlayerPositionPlacement {
  /** 1-based rank within rankingGroup, or null when the player is below every kept entry. */
  positionRank: number | null;
  positionTier: PositionTier | null;
  /** The lineup slot whose list the rank is within (a position or a flex slot), or null when the
   * league has no slot this player can start in. */
  rankingGroup: string | null;
}

/**
 * The list a player is shown in: his main position's if the league has that slot, otherwise
 * another position he can start at, otherwise the narrowest flex that takes him.
 */
function chooseRankingSlot(
  position: string,
  eligiblePositions: readonly string[],
  rankings: LeaguePositionRankings,
): string | null {
  const flexSlotNames = FLEX_LINEUP_SLOTS_NARROWEST_FIRST.filter((flexSlot) =>
    canStartInSlot(eligiblePositions, flexSlot),
  ).map((flexSlot) => flexSlot.name);
  return (
    [position, ...eligiblePositions, ...flexSlotNames].find((slotName) => rankings.rankingListBySlot[slotName]) ?? null
  );
}

/** Where a player lands in the one list that fits him best (see chooseRankingSlot). */
export function placePlayerInPositionRankings(
  {
    position,
    eligiblePositions,
    ...player
  }: { playerId: string; projectedPointsPerWeek: number; position: string; eligiblePositions: readonly string[] },
  rankings: LeaguePositionRankings,
): PlayerPositionPlacement {
  const rankingSlot = chooseRankingSlot(position, eligiblePositions, rankings);
  return rankingSlot ? placePlayerInRankingList(player, rankingSlot, rankings) : NOT_RANKED;
}

const NOT_RANKED: PlayerPositionPlacement = { positionRank: null, positionTier: null, rankingGroup: null };

/**
 * Where a player lands in one slot's list. A player who appears in it gets their own entry's rank:
 * the roster's values and the ranking are cached separately and can be hours apart, so re-comparing
 * by value could place a player against a slightly different version of themselves. Anyone not in
 * the list is placed by value.
 */
export function placePlayerInRankingList(
  { playerId, projectedPointsPerWeek }: RankedPlayer,
  slotName: string,
  rankings: LeaguePositionRankings,
): PlayerPositionPlacement {
  const rankingList = rankings.rankingListBySlot[slotName];
  if (!rankingList) return NOT_RANKED;
  const { leagueStarterCount, rankedPlayers } = rankingList;

  const ownEntryIndex = rankedPlayers.findIndex((rankedPlayer) => rankedPlayer.playerId === playerId);
  const playersProjectedHigher =
    ownEntryIndex >= 0
      ? ownEntryIndex
      : rankedPlayers.filter(
          (rankedPlayer) =>
            rankedPlayer.projectedPointsPerWeek > projectedPointsPerWeek + SAME_POINTS_PER_WEEK_TOLERANCE,
        ).length;
  if (playersProjectedHigher >= rankedPlayers.length) {
    return { positionRank: null, positionTier: "low", rankingGroup: slotName };
  }

  const positionRank = playersProjectedHigher + 1;
  return { positionRank, positionTier: getPositionTierForRank(positionRank, leagueStarterCount), rankingGroup: slotName };
}
