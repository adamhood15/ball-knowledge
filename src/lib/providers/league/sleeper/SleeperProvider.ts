import { getLineupSlotDefinition } from "@/lib/leagueSettings/lineupSlotRegistry";
import type {
  LeagueMode,
  LeagueProvider,
  LeagueProviderLeagueInfo,
  LeagueProviderMember,
  LeagueProviderRoster,
} from "@/lib/providers/league/LeagueProvider";
import { translatePlatformLineupSlots } from "@/lib/providers/league/sleeper/lineupSlots";

const SLEEPER_API_BASE_URL = "https://api.sleeper.app/v1";

interface SleeperLeagueResponse {
  league_id: string;
  name: string;
  season: string;
  roster_positions: string[];
  scoring_settings: Record<string, number>;
  settings: { type: number };
}

// Sleeper's settings.type: 0 = redraft, 1 = keeper, 2 = dynasty. Keeper leagues collapse into
// REDRAFT since the app's LeagueMode is binary and a keeper league is much closer to redraft
// (partial, limited retention) than to full dynasty (entire rosters carry over every year).
function sleeperLeagueTypeToLeagueMode(sleeperLeagueType: number): LeagueMode {
  return sleeperLeagueType === 2 ? "DYNASTY" : "REDRAFT";
}

interface SleeperRosterResponse {
  roster_id: number;
  owner_id: string | null;
  players: string[] | null;
  starters: string[] | null;
  settings?: {
    wins?: number;
    losses?: number;
    ties?: number;
    fpts?: number;
    fpts_decimal?: number;
    fpts_against?: number;
    fpts_against_decimal?: number;
    waiver_position?: number;
  };
}

// Sleeper reports points as separate whole/decimal fields (fpts: 1245, fpts_decimal: 67 -> 1245.67).
function sleeperPointsToDecimal(whole?: number, decimal?: number): number {
  return (whole ?? 0) + (decimal ?? 0) / 100;
}

interface SleeperUserResponse {
  user_id: string;
  display_name: string;
  avatar: string | null;
  metadata: { team_name?: string } | null;
}

type FetchImpl = (url: string) => Promise<Response>;

export class SleeperProvider implements LeagueProvider {
  constructor(private readonly fetchImpl: FetchImpl = fetch) {}

  private async fetchJson<T>(path: string): Promise<T> {
    const response = await this.fetchImpl(`${SLEEPER_API_BASE_URL}${path}`);
    if (!response.ok) {
      throw new Error(`Sleeper API request failed: ${path} returned status ${response.status}`);
    }
    return response.json() as Promise<T>;
  }

  async getLeagueInfo(externalLeagueId: string): Promise<LeagueProviderLeagueInfo> {
    const league = await this.fetchJson<SleeperLeagueResponse>(`/league/${externalLeagueId}`);
    return {
      externalLeagueId: league.league_id,
      name: league.name,
      season: league.season,
      lineupSlots: translatePlatformLineupSlots(league.roster_positions),
      scoringSettings: league.scoring_settings,
      leagueMode: sleeperLeagueTypeToLeagueMode(league.settings.type),
    };
  }

  async getRosters(
    externalLeagueId: string,
    lineupSlots: string[],
  ): Promise<LeagueProviderRoster[]> {
    const rosters = await this.fetchJson<SleeperRosterResponse[]>(`/league/${externalLeagueId}/rosters`);
    // Sleeper's per-roster `starters` array is positionally parallel to the league's starting
    // slots: starters[i] fills startingSlots[i]. An unfilled slot is the literal string "0".
    const startingSlots = lineupSlots.filter((slotName) => getLineupSlotDefinition(slotName)?.kind !== "reserve");

    return rosters.map((roster) => {
      const startingSlotByPlayerId = new Map<string, string | null>();
      (roster.starters ?? []).forEach((playerId, slotIndex) => {
        if (playerId !== "0") startingSlotByPlayerId.set(playerId, startingSlots[slotIndex] ?? null);
      });
      if ((roster.starters ?? []).length > startingSlots.length) {
        console.warn(
          `[SleeperProvider] Roster ${roster.roster_id} in league ${externalLeagueId} has more starters than the league has starting slots; the extra starters' slots are unknown.`,
        );
      }

      const startingPlayerIdsInSlotOrder = (roster.starters ?? []).filter((playerId) => playerId !== "0");
      const benchPlayerIds = (roster.players ?? []).filter((playerId) => !startingSlotByPlayerId.has(playerId));

      return {
        externalTeamId: String(roster.roster_id),
        ownerExternalUserId: roster.owner_id,
        players: [
          ...startingPlayerIdsInSlotOrder.map((canonicalPlayerId) => ({
            canonicalPlayerId,
            rosterSlot: startingSlotByPlayerId.get(canonicalPlayerId) ?? null,
          })),
          ...benchPlayerIds.map((canonicalPlayerId) => ({ canonicalPlayerId, rosterSlot: null })),
        ],
        record: {
          wins: roster.settings?.wins ?? 0,
          losses: roster.settings?.losses ?? 0,
          ties: roster.settings?.ties ?? 0,
          pointsFor: sleeperPointsToDecimal(roster.settings?.fpts, roster.settings?.fpts_decimal),
          pointsAgainst: sleeperPointsToDecimal(roster.settings?.fpts_against, roster.settings?.fpts_against_decimal),
          waiverPosition: roster.settings?.waiver_position ?? null,
        },
      };
    });
  }

  async getScoringSettings(externalLeagueId: string): Promise<Record<string, number>> {
    const league = await this.fetchJson<SleeperLeagueResponse>(`/league/${externalLeagueId}`);
    return league.scoring_settings;
  }

  async getLeagueMembers(externalLeagueId: string): Promise<LeagueProviderMember[]> {
    const users = await this.fetchJson<SleeperUserResponse[]>(`/league/${externalLeagueId}/users`);
    return users.map((user) => ({
      externalUserId: user.user_id,
      displayName: user.display_name,
      teamName: user.metadata?.team_name ?? null,
      avatarUrl: user.avatar ? `https://sleepercdn.com/avatars/${user.avatar}` : null,
    }));
  }
}
