import { describe, expect, it } from "vitest";
import { deriveHeuristicVariance } from "@/lib/projections/heuristicVariance";

describe("deriveHeuristicVariance", () => {
  it("returns a value in [0, 1]", () => {
    for (const position of ["QB", "RB", "WR", "TE", "K"]) {
      for (const injuryRisk of ["HEALTHY", "QUESTIONABLE", "OUT"] as const) {
        const variance = deriveHeuristicVariance({ position, injuryRisk });
        expect(variance).toBeGreaterThanOrEqual(0);
        expect(variance).toBeLessThanOrEqual(1);
      }
    }
  });

  it("gives RB a wider band than QB at the same (healthy) injury risk, reflecting committee/injury churn", () => {
    const qbVariance = deriveHeuristicVariance({ position: "QB", injuryRisk: "HEALTHY" });
    const rbVariance = deriveHeuristicVariance({ position: "RB", injuryRisk: "HEALTHY" });

    expect(rbVariance).toBeGreaterThan(qbVariance);
  });

  // Regression guard for the roadmap's own calibration note (roadmap.md Phase 6): the original
  // placeholder (0.2) made K the *lowest*-variance skill position, when kicker scoring is
  // conventionally considered the most random week-to-week outcome in fantasy (dependent on field
  // position, game script, and weather rather than the player's own usage) — still a heuristic
  // guess, not derived from real data, but it should no longer understate K this way.
  it("gives K the widest base band of any mapped skill position, at the same injury risk", () => {
    const kVariance = deriveHeuristicVariance({ position: "K", injuryRisk: "HEALTHY" });

    for (const position of ["QB", "RB", "WR", "TE"]) {
      expect(kVariance).toBeGreaterThan(deriveHeuristicVariance({ position, injuryRisk: "HEALTHY" }));
    }
  });

  it("increases variance as injury risk rises, for the same position", () => {
    const healthy = deriveHeuristicVariance({ position: "WR", injuryRisk: "HEALTHY" });
    const questionable = deriveHeuristicVariance({ position: "WR", injuryRisk: "QUESTIONABLE" });
    const out = deriveHeuristicVariance({ position: "WR", injuryRisk: "OUT" });

    expect(questionable).toBeGreaterThan(healthy);
    expect(out).toBeGreaterThan(questionable);
  });

  it("falls back to a default band for an unrecognized position", () => {
    expect(() => deriveHeuristicVariance({ position: "LS", injuryRisk: "HEALTHY" })).not.toThrow();
  });

  it("gives a defense zero variance regardless of injury risk — a team unit isn't individually injury-prone", () => {
    for (const injuryRisk of ["HEALTHY", "QUESTIONABLE", "OUT"] as const) {
      expect(deriveHeuristicVariance({ position: "DEF", injuryRisk })).toBe(0);
    }
  });
});
