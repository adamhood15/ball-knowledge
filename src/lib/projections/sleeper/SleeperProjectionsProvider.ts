import type {
  InjuryRiskLevel,
  ProjectedStatLine,
  ProjectionsProvider,
  WeeklyPlayerProjection,
} from "@/lib/projections/ProjectionsProvider";
import { deriveHeuristicVariance } from "@/lib/projections/heuristicVariance";
import {
  readPlatformPlayerPositions,
  type SleeperPlayerPositionFields,
} from "@/lib/providers/league/sleeper/playerPositions";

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

// Sleeper's raw per-player stats for the week: every stat it projects for that player's
// position, plus a few non-stat fields (see isScoreableStatKey).
type SleeperProjectionStats = Record<string, number | null | undefined>;

interface SleeperProjectionPlayer extends SleeperPlayerPositionFields {
  first_name?: string;
  last_name?: string;
  team: string | null;
  injury_status?: string | null;
}

interface SleeperProjectionEntry {
  player_id: string;
  player: SleeperProjectionPlayer | null;
  stats: SleeperProjectionStats;
}

// Sleeper's own pre-computed point totals and draft rankings ride along in the same `stats`
// object but aren't stats a league scores — drop them so nothing could ever score them by accident.
const NON_STAT_KEYS = new Set(["pts_ppr", "pts_half_ppr", "pts_std", "pts_idp", "gp"]);

function isScoreableStatKey(statKey: string): boolean {
  return !NON_STAT_KEYS.has(statKey) && !statKey.startsWith("adp_") && !statKey.startsWith("pos_adp_");
}

// Sleeper's stat keys already match the app's canonical keys (the same ones league scoring
// settings use), so this is a pass-through of every scoreable stat rather than a translation —
// which is what lets kickers, defenses, 2-point conversions and bonuses score at all.
function toStatLine(stats: SleeperProjectionStats): ProjectedStatLine {
  const statLine: ProjectedStatLine = {};
  for (const [statKey, projectedAmount] of Object.entries(stats)) {
    if (typeof projectedAmount !== "number" || !isScoreableStatKey(statKey)) continue;
    statLine[statKey] = projectedAmount;
  }

  // Sleeper projects field-goal attempts and makes, but not total misses (`fgmiss`), which many
  // leagues penalize. Its per-distance miss buckets skip short ranges, so derive it instead.
  if (statLine.fgmiss === undefined && statLine.fga !== undefined && statLine.fgm !== undefined) {
    statLine.fgmiss = Math.max(0, statLine.fga - statLine.fgm);
  }

  return statLine;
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

    return entries.flatMap((entry) => {
      const player = entry.player;
      // Read the same way as the stored player list, so a player has one position everywhere.
      const playerPositions = player ? readPlatformPlayerPositions(player) : null;
      if (!player || !playerPositions) return [];
      const { position, eligiblePositions } = playerPositions;

      const injuryRisk = injuryStatusToRiskLevel(player.injury_status);
      return [
        {
          externalPlayerId: entry.player_id,
          name: playerDisplayName(player),
          position,
          eligiblePositions,
          nflTeam: player.team ?? null,
          season,
          week,
          statLine: toStatLine(entry.stats),
          injuryRisk,
          variance: deriveHeuristicVariance({ position, injuryRisk }),
        },
      ];
    });
  }
}
