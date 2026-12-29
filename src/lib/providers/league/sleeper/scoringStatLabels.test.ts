import { describe, expect, it } from "vitest";
import leagueFixture from "./__fixtures__/league.json";
import {
  SCORING_STAT_CATEGORY_ORDER,
  groupAndLabelScoringSettings,
  scoringStatCategory,
  scoringStatLabel,
} from "@/lib/providers/league/sleeper/scoringStatLabels";

describe("scoringStatLabel", () => {
  it("maps known raw Sleeper stat codes to human-readable labels", () => {
    expect(scoringStatLabel("blk_kick")).toBe("Block Kick");
    expect(scoringStatLabel("pass_td")).toBe("Passing Touchdown");
    expect(scoringStatLabel("rec")).toBe("Reception");
  });

  it("falls back to the raw stat code for anything unmapped", () => {
    expect(scoringStatLabel("some_future_stat")).toBe("some_future_stat");
  });
});

describe("scoringStatCategory", () => {
  it("categorizes passing, rushing, receiving, defense, and special teams stats", () => {
    expect(scoringStatCategory("pass_td")).toBe("passing");
    expect(scoringStatCategory("rush_yd")).toBe("rushing");
    expect(scoringStatCategory("rec_yd")).toBe("receiving");
    expect(scoringStatCategory("int")).toBe("defense");
    expect(scoringStatCategory("fgm_50p")).toBe("specialTeams");
  });

  it("falls back to an 'other' category for anything unmapped", () => {
    expect(scoringStatCategory("some_future_stat")).toBe("other");
  });
});

describe("SCORING_STAT_CATEGORY_ORDER", () => {
  it("orders QB (passing) first, then RB (rushing), WR (receiving), defense, then special teams", () => {
    expect(SCORING_STAT_CATEGORY_ORDER).toEqual([
      "passing",
      "rushing",
      "receiving",
      "defense",
      "individualDefense",
      "specialTeams",
      "other",
    ]);
  });
});

// Every rule seen across real synced leagues that isn't in the fixture league.
const OTHER_LEAGUES_STAT_KEYS =
  "blk_kick_ret_yd bonus_def_fum_td_50p bonus_def_int_td_50p bonus_fd_qb bonus_fd_rb bonus_fd_te bonus_fd_wr bonus_pass_cmp_25 bonus_pass_yd_300 bonus_pass_yd_400 bonus_rec_rb bonus_rec_te bonus_rec_wr bonus_rec_yd_100 bonus_rec_yd_200 bonus_rush_att_20 bonus_rush_rec_yd_100 bonus_rush_rec_yd_200 bonus_rush_td_qb bonus_rush_yd_100 bonus_rush_yd_200 bonus_sack_2p bonus_tkl_10p def_2pt def_3_and_out def_4_and_stop def_forced_punts def_kr_yd def_pass_def def_pr_yd def_st_tkl_solo fg_ret_yd fgm fgm_50_59 fgm_60p fgm_yds fgm_yds_over_30 fgmiss_0_19 fgmiss_20_29 fgmiss_30_39 fgmiss_40_49 fgmiss_50_59 fgmiss_50p fgmiss_60p fum_ret_yd idp_blk_kick idp_def_td idp_ff idp_fum_rec idp_fum_ret_yd idp_int idp_int_ret_yd idp_pass_def idp_pass_def_3p idp_qb_hit idp_sack idp_sack_yd idp_safe idp_tkl idp_tkl_ast idp_tkl_loss idp_tkl_solo int_ret_yd kr_yd pass_att pass_cmp pass_cmp_40p pass_fd pass_inc pass_int_td pass_sack pass_td_40p pass_td_50p pr_yd pts_allow qb_hit rec_0_4 rec_10_19 rec_20_29 rec_30_39 rec_40p rec_5_9 rec_fd rec_td_40p rec_td_50p rush_40p rush_att rush_fd rush_td_40p rush_td_50p sack_yd st_tkl_solo tkl tkl_ast tkl_loss tkl_solo yds_allow yds_allow_0_100 yds_allow_100_199 yds_allow_200_299 yds_allow_300_349 yds_allow_350_399 yds_allow_400_449 yds_allow_450_499 yds_allow_500_549 yds_allow_550p".split(
    " ",
  );

describe("rules used by other real leagues", () => {
  it.each(OTHER_LEAGUES_STAT_KEYS)("names and categorizes %s", (statKey) => {
    expect(scoringStatLabel(statKey)).not.toBe(statKey);
    expect(scoringStatCategory(statKey)).not.toBe("other");
  });
});

describe("groupAndLabelScoringSettings", () => {
  it("groups the real league's scoring settings by category in the required order, each labeled", () => {
    const groups = groupAndLabelScoringSettings(leagueFixture.scoring_settings);

    expect(groups.map((group) => group.category)).toEqual(
      SCORING_STAT_CATEGORY_ORDER.filter((category) =>
        groups.some((group) => group.category === category),
      ),
    );

    const passingGroup = groups.find((group) => group.category === "passing")!;
    expect(passingGroup.stats.map((stat) => stat.statKey)).toContain("pass_td");
    const passingTd = passingGroup.stats.find((stat) => stat.statKey === "pass_td")!;
    expect(passingTd.label).toBe("Passing Touchdown");
    expect(passingTd.points).toBe(leagueFixture.scoring_settings.pass_td);

    // stats within a group are sorted alphabetically by label
    for (const group of groups) {
      const labels = group.stats.map((stat) => stat.label);
      expect(labels).toEqual([...labels].sort((a, b) => a.localeCompare(b)));
    }
  });

  it("has a specific label/category for every stat the real league actually uses (none fall into 'other')", () => {
    const groups = groupAndLabelScoringSettings(leagueFixture.scoring_settings);
    const otherGroup = groups.find((group) => group.category === "other");
    expect(otherGroup).toBeUndefined();

    const totalStatsAcrossGroups = groups.reduce((total, group) => total + group.stats.length, 0);
    expect(totalStatsAcrossGroups).toBe(Object.keys(leagueFixture.scoring_settings).length);
  });
});
