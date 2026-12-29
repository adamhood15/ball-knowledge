import type { PrismaClient } from "@/generated/prisma/client";
import type { TeamRosterPlayer } from "@/components/leagues/TeamRosterCard";
import {
  getPlayerListTabs,
  selectPlayerListTab,
  type PlayerListTab,
} from "@/lib/leaguePlayers/playerListTabs";
import { getLatestLeagueRosters, type LatestTeamRoster } from "@/lib/leagueSync/getLatestLeagueRosters";
import { createUpstashLeaguePlayerOrderCache } from "@/lib/leagueSync/positionRankings/leaguePlayerOrderCache";
import { readLeaguePositionRankingsForPage } from "@/lib/leagueSync/positionRankings/readLeaguePositionRankingsForPage";
import { toTeamRosterPlayer } from "@/lib/leagueSync/toTeamRosterPlayer";
import { valueAndRankPlayers } from "@/lib/leagueSync/valueAndRankPlayers";
import { ensurePlayersResolvable } from "@/lib/providers/league/sleeper/refreshPlayerCrosswalk";
import { getCurrentNflSeason, getCurrentNflWeek } from "@/lib/providers/league/sleeper/sleeperUserLookup";
import { ALL_PLAYERS_LIST } from "@/lib/valuation/positionTiers/leaguePositionRankings";

/** Small enough to value quickly: each player costs a projection read per remaining week. */
export const PLAYERS_PER_BATCH = 50;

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
  /** Where the next batch starts, or null when there is nobody left. */
  nextOffset: number | null;
  /** When the oldest of the league's current rosters was synced, or null if none ever were. */
  rostersSyncedAt: Date | null;
  /** False when any team in the league has no synced roster. */
  hasEveryRoster: boolean;
}

/** One batch of a league's players, best first and free agents included, for one tab of the Players page. */
export async function getLeaguePlayerList({
  prisma,
  leagueId,
  requestedTabName,
  offset,
}: {
  prisma: Pick<PrismaClient, "league" | "player" | "roster" | "team">;
  leagueId: string;
  requestedTabName: string | undefined;
  /** How many players of this tab to skip; a whole number, 0 for the first batch. */
  offset: number;
}): Promise<LeaguePlayerList> {
  const league = await prisma.league.findUniqueOrThrow({
    where: { id: leagueId },
    select: { scoringSettings: true, rosterConstruction: true },
  });
  const tabs = getPlayerListTabs((league.rosterConstruction as Record<string, number> | null) ?? {});
  const selectedTab = selectPlayerListTab(tabs, requestedTabName);
  const emptyList = { tabs, selectedTab, players: [], nextOffset: null, rostersSyncedAt: null, hasEveryRoster: false };

  try {
    const [currentWeek, season] = await Promise.all([getCurrentNflWeek(), getCurrentNflSeason()]);
    const [rankingsRead, { playerIds, totalCount }] = await Promise.all([
      readLeaguePositionRankingsForPage({ leagueId, season, currentWeek }),
      createUpstashLeaguePlayerOrderCache().getPage(
        leagueId,
        season,
        currentWeek,
        selectedTab.name,
        offset,
        PLAYERS_PER_BATCH,
      ),
    ]);
    if (rankingsRead.status === "unavailable") return { ...emptyList, status: "unavailable" };
    if (rankingsRead.status === "building") return { ...emptyList, status: "rankings-not-ready" };
    if (totalCount === 0) {
      console.warn(`[getLeaguePlayerList] League ${leagueId} has rankings but no player order for ${selectedTab.name}.`);
      return { ...emptyList, status: "rankings-not-ready" };
    }

    const [listedPlayers, teamRosters, teamCount] = await Promise.all([
      loadPlayersInOrder(prisma, playerIds),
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
      rankings: rankingsRead.rankings,
      rankingSlot: selectedTab.name === ALL_PLAYERS_LIST ? null : selectedTab.name,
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
      nextOffset: offset + playerIds.length < totalCount ? offset + playerIds.length : null,
      rostersSyncedAt: oldestSyncTime(teamRosters),
      hasEveryRoster,
    };
  } catch (error) {
    console.error(`Failed to load the player list for league ${leagueId}:`, error);
    return { ...emptyList, status: "unavailable" };
  }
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
