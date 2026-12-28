export type InjuryRiskLevel = "HEALTHY" | "QUESTIONABLE" | "OUT";

// One player's projected stats for one week, keyed by the same Sleeper-anchored stat keys the
// rest of the app stores league scoring settings under (see scoringStatLabels.ts) — e.g.
// `pass_yd`, `rec`, `fgm_50p`, `sack`, `pts_allow_14_20`. Deliberately open-ended rather than a
// fixed list: which stats matter depends on each league's scoring settings (kickers, defenses,
// 2-point conversions, bonuses), so the scoring stage scores every stat present against the
// league's matching setting, and a stat absent from a projection simply counts as 0.
export type ProjectedStatLine = Record<string, number>;

export interface WeeklyPlayerProjection {
  externalPlayerId: string;
  name: string;
  /** Canonical position naming (QB/RB/WR/TE/K/DEF), not the provider's own position code. */
  position: string;
  /** Every position he can start at, in the same naming. */
  eligiblePositions: string[];
  nflTeam: string | null;
  season: string;
  week: number;
  /** This one week's projected stat line (not a season total). */
  statLine: ProjectedStatLine;
  injuryRisk: InjuryRiskLevel;
  /** Heuristic uncertainty band in [0, 1] — not real statistical variance. The provider's
   * projections endpoint doesn't expose one; see deriveHeuristicVariance for how this is built. */
  variance: number;
}

export interface ProjectionsProvider {
  /** Every fantasy-relevant player's projection for one specific week (not a season total) —
   * the risk stage sums real remaining weeks rather than approximating from a season average. */
  getWeeklyProjections(season: string, week: number): Promise<WeeklyPlayerProjection[]>;
}
