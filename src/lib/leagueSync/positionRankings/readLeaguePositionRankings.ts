import type { LeaguePositionRankingsCache } from "@/lib/leagueSync/positionRankings/leaguePositionRankingsCache";
import type { LeaguePositionRankings } from "@/lib/valuation/positionTiers/leaguePositionRankings";

/** Same freshness as the weekly projections cache: projections (and injury news) shift through the week. */
export const POSITION_RANKINGS_FRESH_FOR_SECONDS = 6 * 60 * 60;

/**
 * The page-side read of a league's position rankings: one small cache read, never the league-wide
 * projections behind it. Stale-while-revalidate — a stale entry is still returned (badges stay
 * colored) while a refresh runs in the background; a missing entry returns null (badges show
 * values without tier colors) and schedules the first build. Never throws: ranking colors are an
 * enhancement, so a cache failure must not break the roster page.
 */
export async function readLeaguePositionRankings({
  leagueId,
  season,
  currentWeek,
  cache,
  scheduleBackgroundRefresh,
  nowUnixSeconds,
}: {
  leagueId: string;
  season: string;
  currentWeek: number;
  cache: LeaguePositionRankingsCache;
  /** Runs the refresh after the response is sent (Next.js `after()` in production). */
  scheduleBackgroundRefresh: () => void;
  nowUnixSeconds: () => number;
}): Promise<LeaguePositionRankings | null> {
  try {
    const cachedEntry = await cache.get(leagueId, season, currentWeek);
    const isFresh =
      cachedEntry !== null &&
      nowUnixSeconds() - cachedEntry.computedAtUnixSeconds <= POSITION_RANKINGS_FRESH_FOR_SECONDS;
    if (!isFresh) scheduleBackgroundRefresh();
    return cachedEntry?.rankings ?? null;
  } catch (error) {
    console.error("Failed to read league position rankings, showing values without tier colors:", error);
    return null;
  }
}
