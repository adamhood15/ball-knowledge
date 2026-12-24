/**
 * A player's tier at their position, by rank against every NFL player at that position, scaled to
 * how many players at that position the league actually starts (so a "starter"-tier QB and a
 * "starter"-tier WR are both legitimate starters in this league, even though far more WRs start).
 *
 * Shown as badge colors: elite = blue, high = dark green, starter = light green,
 * replacement = yellow, depth = orange, low = red (see positionTierColors.ts).
 */
export type PositionTier = "elite" | "high" | "starter" | "replacement" | "depth" | "low";

/** Ranks 1 through this are always elite, whatever the starter count. */
export const ELITE_TIER_LOWEST_RANK = 5;

const HIGH_TIER_SHARE_OF_STARTERS = 2 / 3;
const REPLACEMENT_TIER_MULTIPLE_OF_STARTERS = 1.5;
const DEPTH_TIER_MULTIPLE_OF_STARTERS = 2;

/** `positionRank` is 1-based; `leagueStarterCount` is how many at this position start league-wide. */
export function getPositionTierForRank(positionRank: number, leagueStarterCount: number): PositionTier | null {
  if (leagueStarterCount <= 0) return null;
  if (positionRank <= ELITE_TIER_LOWEST_RANK) return "elite";
  if (positionRank <= Math.floor(leagueStarterCount * HIGH_TIER_SHARE_OF_STARTERS)) return "high";
  if (positionRank <= leagueStarterCount) return "starter";
  if (positionRank <= Math.floor(leagueStarterCount * REPLACEMENT_TIER_MULTIPLE_OF_STARTERS)) return "replacement";
  if (positionRank <= leagueStarterCount * DEPTH_TIER_MULTIPLE_OF_STARTERS) return "depth";
  return "low";
}

// How deep a ranking list shows a rank number: a third deeper than where red begins, so the
// best of the red-tier players still get a number to compare by (decided 2026-12-24).
const NUMBERED_RANK_MULTIPLE_OF_STARTERS = 3;

/**
 * The deepest rank a ranking list keeps and shows a number for. Anyone below it is red with no
 * number — this also keeps the cached rankings small enough to read on every page view.
 */
export function lowestNumberedRank(leagueStarterCount: number): number {
  return Math.max(ELITE_TIER_LOWEST_RANK, leagueStarterCount * NUMBERED_RANK_MULTIPLE_OF_STARTERS);
}
