import type { PrismaClient } from "@/generated/prisma/client";
import { getTeamByeWeek } from "@/lib/nfl/teamByeWeeks";
import type { ProjectionsProvider, WeeklyPlayerProjection } from "@/lib/projections/ProjectionsProvider";
import { SleeperProjectionsProvider } from "@/lib/projections/sleeper/SleeperProjectionsProvider";
import {
  createUpstashLeaguePlayerOrderCache,
  type LeaguePlayerOrderCache,
} from "@/lib/leagueSync/positionRankings/leaguePlayerOrderCache";
import { getRemainingWeekNumbers } from "@/lib/valuation/getRemainingWeekNumbers";
import { buildLeaguePositionRankings } from "@/lib/valuation/positionTiers/leaguePositionRankings";
import {
  createUpstashLeaguePositionRankingsCache,
  type LeaguePositionRankingsCache,
} from "@/lib/leagueSync/positionRankings/leaguePositionRankingsCache";

// How many weekly bulk fetches run at once. Early in the season a refresh needs up to 18; doing
// them a few at a time keeps a single refresh from bursting Sleeper's per-IP rate limit.
const CONCURRENT_WEEKLY_FETCHES = 4;

/**
 * Rebuilds one league's position rankings for the current week from every NFL player's
 * projections — free agents included — and caches the small result. This is the only place that
 * reads whole-league projections outside the per-player cache, and it must only ever run out of
 * band (via `after()`), never on a page's request path: that bulk read is exactly what once made
 * roster pages take ~11 seconds (see CLAUDE.md's caching rule and eslint.config.mjs).
 *
 * Never throws — it runs after the response, where an exception has nowhere useful to go.
 */
export async function refreshLeaguePositionRankings({
  leagueId,
  season,
  currentWeek,
  prisma,
  projectionsProvider,
  cache,
  playerOrderCache,
  byeWeekForNflTeam,
  nowUnixSeconds,
}: {
  leagueId: string;
  season: string;
  currentWeek: number;
  prisma: Pick<PrismaClient, "league">;
  projectionsProvider: ProjectionsProvider;
  cache: LeaguePositionRankingsCache;
  playerOrderCache: LeaguePlayerOrderCache;
  byeWeekForNflTeam: (nflTeam: string | null) => number | null;
  nowUnixSeconds: () => number;
}): Promise<void> {
  try {
    if (!(await cache.tryAcquireRefreshLock(leagueId, season, currentWeek))) return;

    const league = await prisma.league.findUniqueOrThrow({
      where: { id: leagueId },
      select: { scoringSettings: true, rosterConstruction: true, _count: { select: { teams: true } } },
    });
    const remainingWeeks = getRemainingWeekNumbers({ currentWeek, byeWeek: null });
    const weeklyProjections = await fetchWeeksInBatches(projectionsProvider, season, remainingWeeks);

    const { playerIdsByList, ...rankings } = buildLeaguePositionRankings({
      weeklyProjections,
      currentWeek,
      scoringSettings: (league.scoringSettings as Record<string, number> | null) ?? {},
      rosterConstruction: (league.rosterConstruction as Record<string, number> | null) ?? {},
      teamCount: league._count.teams,
      byeWeekForNflTeam,
    });
    // The order goes first, so a page that finds rankings always finds it.
    await playerOrderCache.set(leagueId, season, currentWeek, playerIdsByList);
    await cache.set(leagueId, season, currentWeek, { rankings, computedAtUnixSeconds: nowUnixSeconds() });
  } catch (error) {
    console.error(`Failed to refresh position rankings for league ${leagueId}:`, error);
  }
}

async function fetchWeeksInBatches(
  projectionsProvider: ProjectionsProvider,
  season: string,
  weeks: number[],
): Promise<WeeklyPlayerProjection[][]> {
  const weeklyProjections: WeeklyPlayerProjection[][] = [];
  for (let batchStart = 0; batchStart < weeks.length; batchStart += CONCURRENT_WEEKLY_FETCHES) {
    const batchWeeks = weeks.slice(batchStart, batchStart + CONCURRENT_WEEKLY_FETCHES);
    weeklyProjections.push(
      ...(await Promise.all(batchWeeks.map((week) => projectionsProvider.getWeeklyProjections(season, week)))),
    );
  }
  return weeklyProjections;
}

/** Production wiring: real Sleeper projections, Upstash cache, and the team bye-week table. */
export function createLeaguePositionRankingsRefresh(prisma: Pick<PrismaClient, "league">) {
  const projectionsProvider = new SleeperProjectionsProvider();
  const cache = createUpstashLeaguePositionRankingsCache();
  const playerOrderCache = createUpstashLeaguePlayerOrderCache();
  return ({ leagueId, season, currentWeek }: { leagueId: string; season: string; currentWeek: number }) =>
    refreshLeaguePositionRankings({
      leagueId,
      season,
      currentWeek,
      prisma,
      projectionsProvider,
      cache,
      playerOrderCache,
      byeWeekForNflTeam: getTeamByeWeek,
      nowUnixSeconds: () => Math.floor(Date.now() / 1000),
    });
}
