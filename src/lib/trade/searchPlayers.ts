import type { PrismaClient } from "@/generated/prisma/client";
import { FANTASY_RELEVANT_POSITIONS } from "@/lib/leagueSettings/fantasyPositions";
import { normalizePlayerName } from "@/lib/trade/normalizePlayerName";

const DEFAULT_SEARCH_LIMIT = 8;
const MINIMUM_QUERY_LENGTH = 2;

export interface PlayerSearchResult {
  canonicalPlayerId: string;
  name: string;
  position: string;
  nflTeam: string | null;
}

interface RosterSnapshotPlayer {
  canonicalPlayerId: string;
}

/**
 * The league's currently rostered players, one query regardless of team count: `distinct` +
 * `orderBy` asks Postgres for only the latest Roster row per team (not every snapshot a league
 * has ever accumulated), so this doesn't grow into an N+1 (or an N-row-per-sync full scan) as
 * either the roster count or sync history grows. See AGENTS.md section 3 on scoping DB work to
 * what the view actually needs.
 */
async function leagueRosteredPlayerIds({
  prisma,
  leagueId,
}: {
  prisma: Pick<PrismaClient, "roster">;
  leagueId: string;
}): Promise<Set<string>> {
  const latestRosterPerTeam = await prisma.roster.findMany({
    where: { team: { leagueId } },
    orderBy: { snapshotAt: "desc" },
    distinct: ["teamId"],
    select: { players: true },
  });

  const canonicalPlayerIds = new Set<string>();
  for (const roster of latestRosterPerTeam) {
    const rosterPlayers = (roster.players as unknown as RosterSnapshotPlayer[] | undefined) ?? [];
    for (const rosterPlayer of rosterPlayers) canonicalPlayerIds.add(rosterPlayer.canonicalPlayerId);
  }
  return canonicalPlayerIds;
}

/**
 * Player search for the trade builder's live search-as-you-type field. Scoped to a league's
 * actual rostered players when leagueId is given (so suggestions are relevant to that league),
 * or searches every crosswalked player when it isn't (the "custom settings" trade flow, which
 * has no league/roster context to scope to).
 *
 * `userId` is required (not just optional-with-leagueId) so the league-ownership check below
 * can never be skipped by a caller that forgot to pass it — every call site must know who's
 * asking, the same way every call site already has a session by the time it searches.
 */
export async function searchPlayers({
  prisma,
  query,
  userId,
  leagueId,
  limit = DEFAULT_SEARCH_LIMIT,
}: {
  prisma: Pick<PrismaClient, "player" | "roster" | "league">;
  query: string;
  userId: string;
  leagueId?: string;
  limit?: number;
}): Promise<PlayerSearchResult[]> {
  const trimmedQuery = query.trim();
  if (trimmedQuery.length < MINIMUM_QUERY_LENGTH) return [];

  let canonicalPlayerIdFilter: Set<string> | null = null;
  if (leagueId) {
    // A user may only search within a league they created (roadmap.md: each user who syncs
    // currently gets their own League row). Without this, any signed-in user could pass an
    // arbitrary leagueId and learn which players are rostered in someone else's league.
    const league = await prisma.league.findFirst({
      where: { id: leagueId, createdByUserId: userId },
      select: { id: true },
    });
    if (!league) return [];

    canonicalPlayerIdFilter = await leagueRosteredPlayerIds({ prisma, leagueId });
    if (canonicalPlayerIdFilter.size === 0) return [];
  }

  const players = await prisma.player.findMany({
    where: {
      normalizedName: { contains: normalizePlayerName(trimmedQuery) },
      position: { in: FANTASY_RELEVANT_POSITIONS },
      active: true,
      ...(canonicalPlayerIdFilter ? { canonicalId: { in: [...canonicalPlayerIdFilter] } } : {}),
    },
    take: limit,
    orderBy: { name: "asc" },
  });

  return players.map((player) => ({
    canonicalPlayerId: player.canonicalId,
    name: player.name,
    position: player.position,
    nflTeam: player.nflTeam,
  }));
}
