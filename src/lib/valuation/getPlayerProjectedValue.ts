import type { ProjectedStatLine } from "@/lib/projections/ProjectionsProvider";
import { computeLeagueAdjustedPoints } from "@/lib/valuation/computeLeagueAdjustedPoints";

// Stage 3 (Phase 3, roadmap.md section 5): sums this player's real projection for each remaining
// usable week (the caller has already excluded their bye week — see getRemainingWeekNumbers)
// into a single league-adjusted rest-of-season value.
//
// No separate injury discount is applied: Sleeper's weekly projections already zero out a
// player for the weeks they're expected to miss, so discounting again would double-count it
// (see roadmap.md, "Phase 3 revisions").
export function getPlayerProjectedValue({
  weeklyStatLines,
  scoringSettings,
  position,
}: {
  weeklyStatLines: ProjectedStatLine[];
  scoringSettings: Record<string, number>;
  position: string;
}): number {
  return weeklyStatLines.reduce(
    (totalPoints, weekStatLine) => totalPoints + computeLeagueAdjustedPoints(weekStatLine, scoringSettings, position),
    0,
  );
}

export interface PlayerProjectedWeeksSummary {
  /** League-adjusted projected points summed over every remaining week the player is projected for. */
  projectedValue: number;
  /** projectedValue averaged over those same weeks (bye weeks excluded, not counted as zeros). */
  projectedPointsPerWeek: number;
}

/**
 * The one shared definition of a player's rest-of-season value and weekly rate. A roster's badges
 * and the league-wide position rankings they're compared against both go through this, so a
 * rostered player is always ranked against an identically-computed version of themselves.
 */
export function summarizePlayerProjectedWeeks({
  weeklyStatLines,
  scoringSettings,
  position,
}: {
  weeklyStatLines: ProjectedStatLine[];
  scoringSettings: Record<string, number>;
  position: string;
}): PlayerProjectedWeeksSummary | null {
  if (weeklyStatLines.length === 0) return null;
  const projectedValue = getPlayerProjectedValue({ weeklyStatLines, scoringSettings, position });
  return { projectedValue, projectedPointsPerWeek: projectedValue / weeklyStatLines.length };
}
