import { after } from "next/server";
import { prisma } from "@/lib/prisma";
import { createUpstashLeaguePositionRankingsCache } from "@/lib/leagueSync/positionRankings/leaguePositionRankingsCache";
import { readLeaguePositionRankings, type LeagueRankingsRead } from "@/lib/leagueSync/positionRankings/readLeaguePositionRankings";
import { createLeaguePositionRankingsRefresh } from "@/lib/leagueSync/positionRankings/refreshLeaguePositionRankings";

/**
 * Production wiring for a roster page: reads the league's cached position rankings and, when
 * they're missing or stale, rebuilds them with Next.js `after()` — after the response is sent, so
 * the page never waits on the league-wide projections a rebuild needs.
 */
export async function readLeaguePositionRankingsForPage({
  leagueId,
  season,
  currentWeek,
}: {
  leagueId: string;
  season: string;
  currentWeek: number;
}): Promise<LeagueRankingsRead> {
  const refreshLeaguePositionRankings = createLeaguePositionRankingsRefresh(prisma);
  return readLeaguePositionRankings({
    leagueId,
    season,
    currentWeek,
    cache: createUpstashLeaguePositionRankingsCache(),
    scheduleBackgroundRefresh: () => after(() => refreshLeaguePositionRankings({ leagueId, season, currentWeek })),
    nowUnixSeconds: () => Math.floor(Date.now() / 1000),
  });
}
