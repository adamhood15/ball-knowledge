import type { InjuryRiskLevel, ProjectedStatLine } from "@/lib/projections/ProjectionsProvider";
import { computeLeagueAdjustedPoints } from "@/lib/valuation/computeLeagueAdjustedPoints";
import { injuryRiskMultiplier } from "@/lib/valuation/injuryRiskMultiplier";

// Stage 3 (Phase 3, roadmap.md section 5): sums this player's real projection for each remaining
// usable week (the caller has already excluded their bye week — see getRemainingWeekNumbers)
// into a single league-adjusted, risk-adjusted rest-of-season value.
export function getPlayerProjectedValue({
  weeklyStatLines,
  scoringSettings,
  position,
  injuryRisk,
}: {
  weeklyStatLines: ProjectedStatLine[];
  scoringSettings: Record<string, number>;
  position: string;
  injuryRisk: InjuryRiskLevel;
}): number {
  const totalPoints = weeklyStatLines.reduce(
    (sum, statLine) => sum + computeLeagueAdjustedPoints(statLine, scoringSettings, position),
    0,
  );

  return totalPoints * injuryRiskMultiplier(injuryRisk);
}
