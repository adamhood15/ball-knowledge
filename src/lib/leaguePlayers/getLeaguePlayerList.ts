import type { PrismaClient } from "@/generated/prisma/client";
import type { TeamRosterPlayer } from "@/components/leagues/TeamRosterCard";
import {
  ALL_PLAYERS_TAB,
  getPlayerListTabs,
  selectPlayerListTab,
  type PlayerListTab,
} from "@/lib/leaguePlayers/playerListTabs";
import { rankedPlayerIdsForTab } from "@/lib/leaguePlayers/rankedPlayerIdsForTab";
import { getLatestLeagueRosters, type LatestTeamRoster } from "@/lib/leagueSync/getLatestLeagueRosters";
import { readLeaguePositionRankingsForPage } from "@/lib/leagueSync/positionRankings/readLeaguePositionRankingsForPage";
import { toTeamRosterPlayer } from "@/lib/leagueSync/toTeamRosterPlayer";
import { valueAndRankPlayers } from "@/lib/leagueSync/valueAndRankPlayers";
import { ensurePlayersResolvable } from "@/lib/providers/league/sleeper/refreshPlayerCrosswalk";
import { getCurrentNflSeason, getCurrentNflWeek } from "@/lib/providers/league/sleeper/sleeperUserLookup";

/** Small enough to value on a page view: each player costs a projection read per remaining week. */
export const PLAYERS_PER_PAGE = 50;

export interface ListedPlayer extends TeamRosterPlayer {
  /** The team in this league that has him as of the last sync, or null when no synced roster does. */
  rosteredByTeamName: string | null;
  /** False when no synced roster has him but one is missing, so he may belong to that team. */
  isAvailabilityKnown: boolean;
}

export interface LeaguePlayerList {
  tabs: PlayerListTab[];
  selectedTab: PlayerListTab;
  /** "rankings-not-ready" while the league's first rankings build; "unavailable" when a source failed. */
  status: "ready" | "rankings-not-ready" | "unavailable";
  players: ListedPlayer[];
  pageNumber: number;
  pageCount: number;
  /** When the oldest of the league's current rosters was synced, or null if none ever were. */
  rostersSyncedAt: Date | null;
  /** False when any team in the league has no synced roster. */
  hasEveryRoster: boolean;
}

/** One page of a league's ranked players, free agents included, for one tab of the Players page. */
export async function getLeaguePlayerList({
  prisma,
  leagueId,
  requestedTabName,
  requestedPageNumber,
}: {
  prisma: Pick<PrismaClient, "league" | "player" | "roster" | "team">;
  leagueId: string;
  requestedTabName: string | undefined;
  requestedPageNumber: number;
}): Promise<LeaguePlayerList> {
  const league = await prisma.league.findUniqueOrThrow({
    where: { id: leagueId },
    select: { scoringSettings: true, rosterConstruction: true },
  });
  const tabs = getPlayerListTabs((league.rosterConstruction as Record<string, number> | null) ?? {});
  const selectedTab = selectPlayerListTab(tabs, requestedTabName);
  const emptyList = { tabs, selectedTab, players: [], pageNumber: 1, pageCount: 1, rostersSyncedAt: null, hasEveryRoster: false };

  try {
    const [currentWeek, season] = await Promise.all([getCurrentNflWeek(), getCurrentNflSeason()]);
    const rankings = await readLeaguePositionRankingsForPage({ leagueId, season, currentWeek });
    if (!rankings) return { ...emptyList, status: "rankings-not-ready" };

    const rankedPlayerIds = rankedPlayerIdsForTab(rankings, selectedTab.name);
    const pageCount = Math.max(1, Math.ceil(rankedPlayerIds.length / PLAYERS_PER_PAGE));
    const pageNumber = clampPageNumber(requestedPageNumber, pageCount);
    const pagePlayerIds = rankedPlayerIds.slice((pageNumber - 1) * PLAYERS_PER_PAGE, pageNumber * PLAYERS_PER_PAGE);

    const [listedPlayers, teamRosters, teamCount] = await Promise.all([
      loadPlayersInOrder(prisma, pagePlayerIds),
      getLatestLeagueRosters({ prisma, leagueId }),
      prisma.team.count({ where: { leagueId } }),
    ]);
    const hasEveryRoster = teamCount > 0 && teamRosters.length >= teamCount;
    const teamNameByPlayerId = mapPlayersToTeamNames(teamRosters);

    const valuedPlayers = await valueAndRankPlayers({
      players: listedPlayers,
      scoringSettings: (league.scoringSettings as Record<string, number> | null) ?? {},
      season,
      currentWeek,
      rankings,
      rankingSlot: selectedTab.name === ALL_PLAYERS_TAB ? null : selectedTab.name,
    });

    return {
      tabs,
      selectedTab,
      status: "ready",
      players: valuedPlayers.map((player) => ({
        ...player,
        rosteredByTeamName: teamNameByPlayerId.get(player.canonicalPlayerId) ?? null,
        isAvailabilityKnown: hasEveryRoster || teamNameByPlayerId.has(player.canonicalPlayerId),
      })),
      pageNumber,
      pageCount,
      rostersSyncedAt: oldestSyncTime(teamRosters),
      hasEveryRoster,
    };
  } catch (error) {
    console.error(`Failed to load the player list for league ${leagueId}:`, error);
    return { ...emptyList, status: "unavailable" };
  }
}

function clampPageNumber(requestedPageNumber: number, pageCount: number): number {
  if (!Number.isInteger(requestedPageNumber)) return 1;
  return Math.min(Math.max(requestedPageNumber, 1), pageCount);
}

async function loadPlayersInOrder(
  prisma: Pick<PrismaClient, "player">,
  canonicalPlayerIds: string[],
): Promise<TeamRosterPlayer[]> {
  await ensurePlayersResolvable({ prisma, canonicalPlayerIds });
  const storedPlayers = await prisma.player.findMany({ where: { canonicalId: { in: canonicalPlayerIds } } });
  const storedPlayerById = new Map(storedPlayers.map((storedPlayer) => [storedPlayer.canonicalId, storedPlayer]));
  return canonicalPlayerIds.map((canonicalPlayerId) =>
    toTeamRosterPlayer({ canonicalPlayerId, storedPlayer: storedPlayerById.get(canonicalPlayerId), rosterSlot: null }),
  );
}

function mapPlayersToTeamNames(teamRosters: LatestTeamRoster[]): Map<string, string> {
  return new Map(
    teamRosters.flatMap((teamRoster) =>
      teamRoster.players.map((player): [string, string] => [player.canonicalPlayerId, teamRoster.teamName]),
    ),
  );
}

function oldestSyncTime(teamRosters: LatestTeamRoster[]): Date | null {
  if (teamRosters.length === 0) return null;
  return new Date(Math.min(...teamRosters.map((teamRoster) => teamRoster.syncedAt.getTime())));
}
