import type { ProjectedStatLine, WeeklyPlayerProjection } from "@/lib/projections/ProjectionsProvider";
import type { PlayerProjectionsLookup } from "@/lib/projections/PlayerProjectionsLookup";
import {
  summarizePlayerProjectedWeeks,
  type PlayerProjectedWeeksSummary,
} from "@/lib/valuation/getPlayerProjectedValue";
import { getRemainingWeekNumbers } from "@/lib/valuation/getRemainingWeekNumbers";

export interface RosterPlayerForValuation {
  canonicalPlayerId: string;
  position: string | null;
  byeWeek: number | null;
}

export type RosterPlayerProjectedValue = PlayerProjectedWeeksSummary;

/**
 * Resolves real projected values for a specific roster's players only, fetched fresh on each
 * call rather than pre-computed for the whole league — this is meant to be called from a roster
 * page's server component, on demand, when a user actually opens that roster.
 *
 * Each distinct remaining week is requested at most once (not once per player), and each request
 * asks for only the specific players who still have that week ahead of them (excluding anyone
 * already on their bye) — the projectionsLookup is expected to resolve that cheaply regardless of
 * how many other players exist league-wide (see CachedPlayerProjectionsLookup).
 */
export async function getRosterProjectedValues({
  players,
  scoringSettings,
  currentWeek,
  season,
  projectionsLookup,
}: {
  players: RosterPlayerForValuation[];
  scoringSettings: Record<string, number>;
  currentWeek: number;
  season: string;
  projectionsLookup: PlayerProjectionsLookup;
}): Promise<Map<string, RosterPlayerProjectedValue>> {
  const remainingWeeksByCanonicalId = new Map<string, number[]>();
  const playerIdsNeededByWeek = new Map<number, Set<string>>();
  for (const player of players) {
    const remainingWeeks = getRemainingWeekNumbers({ currentWeek, byeWeek: player.byeWeek });
    remainingWeeksByCanonicalId.set(player.canonicalPlayerId, remainingWeeks);
    for (const week of remainingWeeks) {
      if (!playerIdsNeededByWeek.has(week)) playerIdsNeededByWeek.set(week, new Set());
      playerIdsNeededByWeek.get(week)!.add(player.canonicalPlayerId);
    }
  }

  const projectionByPlayerIdForWeek = new Map<number, Map<string, WeeklyPlayerProjection>>();
  await Promise.all(
    [...playerIdsNeededByWeek.entries()].map(async ([week, playerIds]) => {
      const projections = await projectionsLookup.getProjectionsForPlayers(season, week, [...playerIds]);
      projectionByPlayerIdForWeek.set(
        week,
        new Map(projections.map((projection) => [projection.externalPlayerId, projection])),
      );
    }),
  );

  const projectedValueByCanonicalId = new Map<string, RosterPlayerProjectedValue>();
  for (const player of players) {
    const remainingWeeks = remainingWeeksByCanonicalId.get(player.canonicalPlayerId)!;
    const weeklyStatLines: ProjectedStatLine[] = [];
    let projectedPosition: string | undefined;

    for (const week of remainingWeeks) {
      const projection = projectionByPlayerIdForWeek.get(week)?.get(player.canonicalPlayerId);
      if (!projection) continue;
      weeklyStatLines.push(projection.statLine);
      projectedPosition = projection.position;
    }

    const projectedWeeksSummary = summarizePlayerProjectedWeeks({
      weeklyStatLines,
      scoringSettings,
      position: player.position ?? projectedPosition ?? "",
    });
    if (projectedWeeksSummary) projectedValueByCanonicalId.set(player.canonicalPlayerId, projectedWeeksSummary);
  }

  return projectedValueByCanonicalId;
}
