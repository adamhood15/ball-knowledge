import { describe, expect, it } from "vitest";
import { computeLeagueAdjustedPoints } from "@/lib/valuation/computeLeagueAdjustedPoints";
import type { ProjectedStatLine } from "@/lib/projections/ProjectionsProvider";

const BASE_SCORING_SETTINGS: Record<string, number> = {
  pass_yd: 0.04,
  pass_td: 4,
  pass_int: -2,
  rush_yd: 0.1,
  rush_td: 6,
  fum_lost: -2,
  rec_yd: 0.1,
  rec_td: 6,
};

const wrStatLine: ProjectedStatLine = {
  pass_yd: 0,
  pass_td: 0,
  pass_int: 0,
  rush_yd: 0,
  rush_td: 0,
  fum_lost: 1,
  rec: 100,
  rec_yd: 1200,
  rec_td: 8,
};

describe("computeLeagueAdjustedPoints", () => {
  it("scores a QB's passing and rushing stat line against a league's point values", () => {
    const qbStatLine: ProjectedStatLine = {
      pass_yd: 4000,
      pass_td: 28,
      pass_int: 10,
      rush_yd: 400,
      rush_td: 4,
      fum_lost: 3,
      rec: 0,
      rec_yd: 0,
      rec_td: 0,
    };

    const points = computeLeagueAdjustedPoints(qbStatLine, BASE_SCORING_SETTINGS, "QB");

    // 4000*0.04 + 28*4 + 10*-2 + 400*0.1 + 4*6 + 3*-2 = 160 + 112 - 20 + 40 + 24 - 6 = 310
    expect(points).toBeCloseTo(310, 5);
  });

  it("scores standard (non-PPR) with rec at 0 — receptions don't add points beyond yardage/TDs", () => {
    const points = computeLeagueAdjustedPoints(wrStatLine, { ...BASE_SCORING_SETTINGS, rec: 0 }, "WR");

    // 1200*0.1 + 8*6 + 1*-2 + 100*0 = 120 + 48 - 2 + 0 = 166
    expect(points).toBeCloseTo(166, 5);
  });

  it("scores half-PPR with rec at 0.5 — half a point per reception on top of standard scoring", () => {
    const points = computeLeagueAdjustedPoints(wrStatLine, { ...BASE_SCORING_SETTINGS, rec: 0.5 }, "WR");

    // Standard 166 + 100 receptions * 0.5 = 216
    expect(points).toBeCloseTo(216, 5);
  });

  it("scores full PPR with rec at 1 — a full point per reception on top of standard scoring", () => {
    const points = computeLeagueAdjustedPoints(wrStatLine, { ...BASE_SCORING_SETTINGS, rec: 1 }, "WR");

    // Standard 166 + 100 receptions * 1 = 266
    expect(points).toBeCloseTo(266, 5);
  });

  it("applies a TE premium bonus-per-reception only for a TE, on top of the league's normal reception value", () => {
    const teScoringSettings = { ...BASE_SCORING_SETTINGS, rec: 1, te_bonus_rec: 0.5 };

    const tePoints = computeLeagueAdjustedPoints(wrStatLine, teScoringSettings, "TE");
    const wrPoints = computeLeagueAdjustedPoints(wrStatLine, teScoringSettings, "WR");

    // TE gets the extra 0.5/rec bonus (100 receptions * 0.5 = 50 more) that a WR with an
    // identical stat line under the same league settings does not.
    expect(tePoints).toBeCloseTo(wrPoints + 50, 5);
  });

  it("applies no TE bonus when te_bonus_rec is absent from scoringSettings", () => {
    const points = computeLeagueAdjustedPoints(wrStatLine, { ...BASE_SCORING_SETTINGS, rec: 1 }, "TE");

    // Same as the full-PPR case above (266) — no te_bonus_rec key means no bonus to apply.
    expect(points).toBeCloseTo(266, 5);
  });

  it("ignores a te_bonus_rec setting entirely for a non-TE position", () => {
    const points = computeLeagueAdjustedPoints(wrStatLine, { ...BASE_SCORING_SETTINGS, rec: 1, te_bonus_rec: 0.5 }, "RB");

    // Same as the full-PPR case above (266) — no TE bonus applied.
    expect(points).toBeCloseTo(266, 5);
  });

  describe("kickers and defenses, scored by the league's own kicking/defense settings", () => {
    // A real league's kicking and defense rules (the user's Sleeper league, synced 2026).
    const KICKING_AND_DEFENSE_SCORING_SETTINGS: Record<string, number> = {
      fgm_0_19: 3,
      fgm_20_29: 3,
      fgm_30_39: 3,
      fgm_40_49: 4,
      fgm_50p: 5,
      xpm: 1,
      fgmiss: -1,
      xpmiss: -1,
      sack: 1,
      int: 2,
      fum_rec: 2,
      ff: 1,
      def_td: 6,
      safe: 2,
      blk_kick: 2,
      st_td: 6,
      pts_allow_0: 10,
      pts_allow_1_6: 7,
      pts_allow_7_13: 4,
      pts_allow_14_20: 1,
      pts_allow_21_27: 0,
      pts_allow_28_34: -1,
      pts_allow_35p: -4,
    };

    // Recorded week 16 projections (see projections-week16-kicker-defense-te.json).
    const kickerStatLine: ProjectedStatLine = {
      fga: 2.88,
      fgm: 2.48,
      fgm_20_29: 0.38,
      fgm_30_39: 0.57,
      fgm_40_49: 0.51,
      fgm_50p: 0.51,
      fgmiss: 0.4,
      xpm: 3.36,
      xpmiss: 0.16,
    };
    const defenseStatLine: ProjectedStatLine = {
      sack: 2.73,
      int: 0.81,
      fum_rec: 0.62,
      ff: 0.87,
      def_td: 0.12,
      blk_kick: 0.06,
      st_td: 0.06,
      pts_allow: 17.75,
      pts_allow_14_20: 1,
      yds_allow: 306.18,
    };

    it("scores a kicker's field goals by distance, extra points, and misses", () => {
      const points = computeLeagueAdjustedPoints(kickerStatLine, KICKING_AND_DEFENSE_SCORING_SETTINGS, "K");

      // 0.38*3 + 0.57*3 + 0.51*4 + 0.51*5 + 3.36*1 - 0.4*1 - 0.16*1
      // = 1.14 + 1.71 + 2.04 + 2.55 + 3.36 - 0.4 - 0.16 = 10.24
      expect(points).toBeCloseTo(10.24, 5);
    });

    it("scores a defense's plays plus the points-allowed tier it's projected to land in", () => {
      const points = computeLeagueAdjustedPoints(defenseStatLine, KICKING_AND_DEFENSE_SCORING_SETTINGS, "DEF");

      // 2.73*1 + 0.81*2 + 0.62*2 + 0.87*1 + 0.12*6 + 0.06*2 + 0.06*6 + 1 (14-20 pts allowed tier)
      // = 2.73 + 1.62 + 1.24 + 0.87 + 0.72 + 0.12 + 0.36 + 1 = 8.66. Raw pts_allow/yds_allow
      // aren't scored here because this league only scores the tiers, not per-point amounts.
      expect(points).toBeCloseTo(8.66, 5);
    });

    it("moves a defense's value with the points-allowed tier, per the league's tier values", () => {
      const worseTierStatLine: ProjectedStatLine = { ...defenseStatLine, pts_allow_14_20: 0, pts_allow_28_34: 1 };

      const points = computeLeagueAdjustedPoints(worseTierStatLine, KICKING_AND_DEFENSE_SCORING_SETTINGS, "DEF");

      // Same plays (7.66) but the 28-34 tier is worth -1 instead of the 14-20 tier's +1.
      expect(points).toBeCloseTo(6.66, 5);
    });

    it("gives kickers and defenses zero value in a league with no kicking or defense scoring", () => {
      const offenseOnlySettings = { ...BASE_SCORING_SETTINGS, rec: 1 };

      expect(computeLeagueAdjustedPoints(kickerStatLine, offenseOnlySettings, "K")).toBe(0);
      expect(computeLeagueAdjustedPoints(defenseStatLine, offenseOnlySettings, "DEF")).toBe(0);
    });
  });

  it("scores 2-point conversions and other stats beyond yards/TDs/receptions when the league scores them", () => {
    const statLineWithTwoPointConversion: ProjectedStatLine = { ...wrStatLine, rec_2pt: 1 };

    const points = computeLeagueAdjustedPoints(
      statLineWithTwoPointConversion,
      { ...BASE_SCORING_SETTINGS, rec: 1, rec_2pt: 2 },
      "WR",
    );

    // Full PPR 266 + one 2-point conversion * 2 = 268
    expect(points).toBeCloseTo(268, 5);
  });

  it("treats a missing stat category in scoringSettings as worth zero points, not an error", () => {
    const minimalSettings = { rec_yd: 0.1 };

    const points = computeLeagueAdjustedPoints(wrStatLine, minimalSettings, "WR");

    expect(points).toBeCloseTo(120, 5);
  });

  it("scores an individual defensive player's tackles, sacks and turnovers with a league's IDP scoring", () => {
    // Football Degenerates' real IDP scoring, and Nakobe Dean's recorded week-16 projection.
    const footballDegeneratesIdpScoring: Record<string, number> = {
      idp_ff: 3, idp_int: 6, idp_tkl: 0, idp_sack: 6, idp_safe: 3, idp_def_td: 6, idp_qb_hit: 1,
      idp_fum_rec: 3, idp_sack_yd: 0, idp_tkl_ast: 1, idp_blk_kick: 3, idp_pass_def: 3,
      idp_tkl_loss: 2, idp_tkl_solo: 2,
    };
    const linebackerStatLine: ProjectedStatLine = {
      idp_ff: 0.24, idp_fum_rec: 0.06, idp_int: 0.06, idp_pass_def: 0.12, idp_qb_hit: 0.49,
      idp_sack: 0.24, idp_sack_yd: 1.46, idp_tkl: 10.32, idp_tkl_ast: 5.16, idp_tkl_loss: 0.67,
      idp_tkl_solo: 5.16,
    };

    // 5.16*2 solo + 5.16 assisted + 0.24*6 sacks + 0.49 QB hits + 0.67*2 TFL + 0.12*3 PD
    // + 0.06*6 INT + 0.24*3 FF + 0.06*3 FR = 20.37 (combined tackles and sack yards score 0 here).
    expect(computeLeagueAdjustedPoints(linebackerStatLine, footballDegeneratesIdpScoring, "LB")).toBeCloseTo(20.37, 5);
  });
});
