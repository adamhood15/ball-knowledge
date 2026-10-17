import type {
  InjuryRiskLevel,
  ProjectedStatLine,
  ProjectionsProvider,
  WeeklyPlayerProjection,
} from "@/lib/projections/ProjectionsProvider";
import { deriveHeuristicVariance } from "@/lib/projections/heuristicVariance";
import { isFantasyRelevantPosition } from "@/lib/leagueSettings/fantasyPositions";

const SLEEPER_PROJECTIONS_BASE_URL = "https://api.sleeper.app/projections/nfl";

// Undocumented Sleeper endpoint (see the licensing/stability note where this provider is wired
// in) — free, no API key, and one call returns every player across every position for the given
// week, unlike FantasyPros' free tier which caps each position at ~10 players.
const OUT_TIER_STATUSES = new Set(["OUT", "IR", "PUP", "NFI", "SUSPENDED", "DOUBTFUL"]);
const QUESTIONABLE_TIER_STATUSES = new Set(["QUESTIONABLE", "PROBABLE"]);

function injuryStatusToRiskLevel(status: string | null | undefined): InjuryRiskLevel {
  if (!status) return "HEALTHY";
  const normalizedStatus = status.toUpperCase();
  if (OUT_TIER_STATUSES.has(normalizedStatus)) return "OUT";
  if (QUESTIONABLE_TIER_STATUSES.has(normalizedStatus)) return "QUESTIONABLE";
  return "HEALTHY";
}

interface SleeperProjectionStats {
  pass_yd?: number;
  pass_td?: number;
  pass_int?: number;
  rush_yd?: number;
  rush_td?: number;
  fum_lost?: number;
  rec?: number;
  rec_yd?: number;
  rec_td?: number;
}

interface SleeperProjectionPlayer {
  first_name?: string;
  last_name?: string;
  position: string | null;
  team: string | null;
  injury_status?: string | null;
}

interface SleeperProjectionEntry {
  player_id: string;
  player: SleeperProjectionPlayer | null;
  stats: SleeperProjectionStats;
}

// Sleeper's own stat keys already match this app's canonical ProjectedStatLine keys (see the
// comment on ProjectedStatLine) — this is a pass-through, not a translation.
function toStatLine(stats: SleeperProjectionStats): ProjectedStatLine {
  return {
    pass_yd: stats.pass_yd ?? 0,
    pass_td: stats.pass_td ?? 0,
    pass_int: stats.pass_int ?? 0,
    rush_yd: stats.rush_yd ?? 0,
    rush_td: stats.rush_td ?? 0,
    fum_lost: stats.fum_lost ?? 0,
    rec: stats.rec ?? 0,
    rec_yd: stats.rec_yd ?? 0,
    rec_td: stats.rec_td ?? 0,
  };
}

function playerDisplayName(player: SleeperProjectionPlayer): string {
  return [player.first_name, player.last_name].filter(Boolean).join(" ");
}

export class SleeperProjectionsProvider implements ProjectionsProvider {
  constructor(private readonly fetchImpl: typeof fetch = fetch) {}

  async getWeeklyProjections(season: string, week: number): Promise<WeeklyPlayerProjection[]> {
    const response = await this.fetchImpl(
      `${SLEEPER_PROJECTIONS_BASE_URL}/${season}/${week}?season_type=regular`,
    );
    if (!response.ok) {
      throw new Error(`Sleeper projections request failed: week ${week} returned status ${response.status}`);
    }

    const entries = (await response.json()) as SleeperProjectionEntry[];

    return entries
      .filter((entry) => entry.player && isFantasyRelevantPosition(entry.player.position))
      .map((entry) => {
        const player = entry.player!;
        const position = player.position!;
        const injuryRisk = injuryStatusToRiskLevel(player.injury_status);
        return {
          externalPlayerId: entry.player_id,
          name: playerDisplayName(player),
          position,
          nflTeam: player.team ?? null,
          season,
          week,
          statLine: toStatLine(entry.stats),
          injuryRisk,
          variance: deriveHeuristicVariance({ position, injuryRisk }),
        };
      });
  }
}
