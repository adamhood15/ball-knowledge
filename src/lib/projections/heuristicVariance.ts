import type { InjuryRiskLevel } from "@/lib/projections/ProjectionsProvider";

// Sleeper's projections endpoint doesn't expose a real statistical variance/range. This is a
// deliberate, documented heuristic stand-in (not real variance) so the field exists for the risk
// stage to consume — base band per position (skill positions with more committee/TD-dependent
// weekly swings get a wider band), bumped up when the player is carrying injury risk.
//
// Still football-intuition guesses, not derived from real data — roadmap.md's Phase 6 calibration
// pass is the place to actually validate these against real trade grades. One correction already
// made ahead of that pass: K was originally the *lowest*-banded position (0.2), which understates
// it — kicker scoring is conventionally the most random week-to-week outcome in fantasy, driven by
// field position, game script, and weather rather than the player's own usage, so it's now the
// widest band of the mapped positions instead.
const BASE_VARIANCE_BY_POSITION: Record<string, number> = {
  QB: 0.15,
  RB: 0.32,
  WR: 0.25,
  TE: 0.33,
  K: 0.45,
};
const DEFAULT_BASE_VARIANCE = 0.25;

const INJURY_RISK_VARIANCE_BUMP: Record<InjuryRiskLevel, number> = {
  HEALTHY: 0,
  QUESTIONABLE: 0.1,
  OUT: 0.2,
};

export function deriveHeuristicVariance({
  position,
  injuryRisk,
}: {
  position: string;
  injuryRisk: InjuryRiskLevel;
}): number {
  // A defense is a team unit, not an individual — injury risk (and the variance band built
  // around it) doesn't apply the way it does to a player.
  if (position === "DEF") return 0;

  const baseVariance = BASE_VARIANCE_BY_POSITION[position] ?? DEFAULT_BASE_VARIANCE;
  const variance = baseVariance + INJURY_RISK_VARIANCE_BUMP[injuryRisk];
  return Math.min(1, Math.max(0, variance));
}
