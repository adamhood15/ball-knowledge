export type ScoringStatCategory = "passing" | "rushing" | "receiving" | "defense" | "individualDefense" | "specialTeams" | "other";

/** QB stats first, then RB, then WR, then team defense, then individual defenders, then special teams/kicking. */
export const SCORING_STAT_CATEGORY_ORDER: ScoringStatCategory[] = [
  "passing",
  "rushing",
  "receiving",
  "defense",
  "individualDefense",
  "specialTeams",
  "other",
];

interface ScoringStatMeta {
  label: string;
  category: ScoringStatCategory;
}

const SCORING_STAT_META: Record<string, ScoringStatMeta> = {
  pass_yd: { label: "Passing Yard", category: "passing" },
  pass_td: { label: "Passing Touchdown", category: "passing" },
  pass_int: { label: "Interception Thrown", category: "passing" },
  pass_2pt: { label: "Passing 2-Point Conversion", category: "passing" },
  pass_att: { label: "Passing Attempt", category: "passing" },
  pass_cmp: { label: "Completion", category: "passing" },
  pass_inc: { label: "Incomplete Pass", category: "passing" },
  pass_fd: { label: "Passing First Down", category: "passing" },
  pass_sack: { label: "Sacked", category: "passing" },
  pass_int_td: { label: "Interception Returned for Touchdown", category: "passing" },
  pass_cmp_40p: { label: "Bonus: 40+ Yard Completion", category: "passing" },
  pass_td_40p: { label: "Bonus: 40+ Yard Passing Touchdown", category: "passing" },
  pass_td_50p: { label: "Bonus: 50+ Yard Passing Touchdown", category: "passing" },
  bonus_pass_cmp_25: { label: "Bonus: 25+ Completions", category: "passing" },
  bonus_pass_yd_300: { label: "Bonus: 300-399 Passing Yards", category: "passing" },
  bonus_pass_yd_400: { label: "Bonus: 400+ Passing Yards", category: "passing" },
  bonus_fd_qb: { label: "Bonus: First Down by a QB", category: "passing" },

  rush_yd: { label: "Rushing Yard", category: "rushing" },
  rush_td: { label: "Rushing Touchdown", category: "rushing" },
  rush_2pt: { label: "Rushing 2-Point Conversion", category: "rushing" },
  fum: { label: "Fumble", category: "rushing" },
  fum_lost: { label: "Fumble Lost", category: "rushing" },
  rush_att: { label: "Rushing Attempt", category: "rushing" },
  rush_fd: { label: "Rushing First Down", category: "rushing" },
  rush_40p: { label: "Bonus: 40+ Yard Rush", category: "rushing" },
  rush_td_40p: { label: "Bonus: 40+ Yard Rushing Touchdown", category: "rushing" },
  rush_td_50p: { label: "Bonus: 50+ Yard Rushing Touchdown", category: "rushing" },
  bonus_rush_att_20: { label: "Bonus: 20+ Rushing Attempts", category: "rushing" },
  bonus_rush_yd_100: { label: "Bonus: 100-199 Rushing Yards", category: "rushing" },
  bonus_rush_yd_200: { label: "Bonus: 200+ Rushing Yards", category: "rushing" },
  bonus_rush_rec_yd_100: { label: "Bonus: 100-199 Rushing and Receiving Yards", category: "rushing" },
  bonus_rush_rec_yd_200: { label: "Bonus: 200+ Rushing and Receiving Yards", category: "rushing" },
  bonus_rush_td_qb: { label: "Bonus: Rushing Touchdown by a QB", category: "rushing" },
  bonus_fd_rb: { label: "Bonus: First Down by an RB", category: "rushing" },

  rec: { label: "Reception", category: "receiving" },
  rec_yd: { label: "Receiving Yard", category: "receiving" },
  rec_td: { label: "Receiving Touchdown", category: "receiving" },
  rec_2pt: { label: "Receiving 2-Point Conversion", category: "receiving" },
  rec_fd: { label: "Receiving First Down", category: "receiving" },
  rec_0_4: { label: "Bonus: 0-4 Yard Reception", category: "receiving" },
  rec_5_9: { label: "Bonus: 5-9 Yard Reception", category: "receiving" },
  rec_10_19: { label: "Bonus: 10-19 Yard Reception", category: "receiving" },
  rec_20_29: { label: "Bonus: 20-29 Yard Reception", category: "receiving" },
  rec_30_39: { label: "Bonus: 30-39 Yard Reception", category: "receiving" },
  rec_40p: { label: "Bonus: 40+ Yard Reception", category: "receiving" },
  rec_td_40p: { label: "Bonus: 40+ Yard Receiving Touchdown", category: "receiving" },
  rec_td_50p: { label: "Bonus: 50+ Yard Receiving Touchdown", category: "receiving" },
  bonus_rec_yd_100: { label: "Bonus: 100-199 Receiving Yards", category: "receiving" },
  bonus_rec_yd_200: { label: "Bonus: 200+ Receiving Yards", category: "receiving" },
  bonus_rec_rb: { label: "Bonus: Reception by an RB", category: "receiving" },
  bonus_rec_wr: { label: "Bonus: Reception by a WR", category: "receiving" },
  bonus_rec_te: { label: "Bonus: Reception by a TE", category: "receiving" },
  bonus_fd_wr: { label: "Bonus: First Down by a WR", category: "receiving" },
  bonus_fd_te: { label: "Bonus: First Down by a TE", category: "receiving" },

  int: { label: "Interception", category: "defense" },
  sack: { label: "Sack", category: "defense" },
  ff: { label: "Forced Fumble", category: "defense" },
  fum_rec: { label: "Fumble Recovery", category: "defense" },
  fum_rec_td: { label: "Fumble Recovery Touchdown", category: "defense" },
  safe: { label: "Safety", category: "defense" },
  def_td: { label: "Defensive Touchdown", category: "defense" },
  def_st_td: { label: "Defensive/Special Teams Touchdown", category: "defense" },
  def_st_ff: { label: "Defensive/Special Teams Forced Fumble", category: "defense" },
  def_st_fum_rec: { label: "Defensive/Special Teams Fumble Recovery", category: "defense" },
  pts_allow_0: { label: "Points Allowed: 0", category: "defense" },
  pts_allow_1_6: { label: "Points Allowed: 1-6", category: "defense" },
  pts_allow_7_13: { label: "Points Allowed: 7-13", category: "defense" },
  pts_allow_14_20: { label: "Points Allowed: 14-20", category: "defense" },
  pts_allow_21_27: { label: "Points Allowed: 21-27", category: "defense" },
  pts_allow_28_34: { label: "Points Allowed: 28-34", category: "defense" },
  pts_allow_35p: { label: "Points Allowed: 35+", category: "defense" },
  pts_allow: { label: "Per Point Allowed", category: "defense" },
  yds_allow: { label: "Per Yard Allowed", category: "defense" },
  yds_allow_0_100: { label: "Yards Allowed: 0-99", category: "defense" },
  yds_allow_100_199: { label: "Yards Allowed: 100-199", category: "defense" },
  yds_allow_200_299: { label: "Yards Allowed: 200-299", category: "defense" },
  yds_allow_300_349: { label: "Yards Allowed: 300-349", category: "defense" },
  yds_allow_350_399: { label: "Yards Allowed: 350-399", category: "defense" },
  yds_allow_400_449: { label: "Yards Allowed: 400-449", category: "defense" },
  yds_allow_450_499: { label: "Yards Allowed: 450-499", category: "defense" },
  yds_allow_500_549: { label: "Yards Allowed: 500-549", category: "defense" },
  yds_allow_550p: { label: "Yards Allowed: 550+", category: "defense" },
  sack_yd: { label: "Sack Yard", category: "defense" },
  int_ret_yd: { label: "Interception Return Yard", category: "defense" },
  fum_ret_yd: { label: "Fumble Return Yard", category: "defense" },
  qb_hit: { label: "Hit on Quarterback", category: "defense" },
  tkl: { label: "Tackle", category: "defense" },
  tkl_solo: { label: "Solo Tackle", category: "defense" },
  tkl_ast: { label: "Assisted Tackle", category: "defense" },
  tkl_loss: { label: "Tackle for Loss", category: "defense" },
  def_2pt: { label: "2-Point Conversion Return", category: "defense" },
  def_3_and_out: { label: "Three and Out", category: "defense" },
  def_4_and_stop: { label: "Fourth Down Stop", category: "defense" },
  def_forced_punts: { label: "Forced Punt", category: "defense" },
  def_pass_def: { label: "Pass Defended", category: "defense" },

  idp_tkl: { label: "Tackle", category: "individualDefense" },
  idp_tkl_solo: { label: "Solo Tackle", category: "individualDefense" },
  idp_tkl_ast: { label: "Assisted Tackle", category: "individualDefense" },
  idp_tkl_loss: { label: "Tackle for Loss", category: "individualDefense" },
  idp_sack: { label: "Sack", category: "individualDefense" },
  idp_sack_yd: { label: "Sack Yard", category: "individualDefense" },
  idp_qb_hit: { label: "Hit on Quarterback", category: "individualDefense" },
  idp_int: { label: "Interception", category: "individualDefense" },
  idp_int_ret_yd: { label: "Interception Return Yard", category: "individualDefense" },
  idp_pass_def: { label: "Pass Defended", category: "individualDefense" },
  idp_pass_def_3p: { label: "Bonus: 3+ Passes Defended", category: "individualDefense" },
  idp_ff: { label: "Forced Fumble", category: "individualDefense" },
  idp_fum_rec: { label: "Fumble Recovery", category: "individualDefense" },
  idp_fum_ret_yd: { label: "Fumble Return Yard", category: "individualDefense" },
  idp_def_td: { label: "Defensive Touchdown", category: "individualDefense" },
  idp_safe: { label: "Safety", category: "individualDefense" },
  idp_blk_kick: { label: "Blocked Kick", category: "individualDefense" },
  bonus_sack_2p: { label: "Bonus: 2+ Sacks", category: "individualDefense" },
  bonus_tkl_10p: { label: "Bonus: 10+ Tackles", category: "individualDefense" },
  bonus_def_int_td_50p: { label: "Bonus: 50+ Yard Interception Return Touchdown", category: "individualDefense" },
  bonus_def_fum_td_50p: { label: "Bonus: 50+ Yard Fumble Return Touchdown", category: "individualDefense" },

  st_td: { label: "Special Teams Touchdown", category: "specialTeams" },
  st_ff: { label: "Special Teams Forced Fumble", category: "specialTeams" },
  st_fum_rec: { label: "Special Teams Fumble Recovery", category: "specialTeams" },
  blk_kick: { label: "Block Kick", category: "specialTeams" },
  fgm_0_19: { label: "Field Goal Made 0-19 Yards", category: "specialTeams" },
  fgm_20_29: { label: "Field Goal Made 20-29 Yards", category: "specialTeams" },
  fgm_30_39: { label: "Field Goal Made 30-39 Yards", category: "specialTeams" },
  fgm_40_49: { label: "Field Goal Made 40-49 Yards", category: "specialTeams" },
  fgm_50p: { label: "Field Goal Made 50+ Yards", category: "specialTeams" },
  fgmiss: { label: "Field Goal Missed", category: "specialTeams" },
  xpm: { label: "Extra Point Made", category: "specialTeams" },
  xpmiss: { label: "Extra Point Missed", category: "specialTeams" },
  kr_yd: { label: "Kick Return Yard", category: "specialTeams" },
  pr_yd: { label: "Punt Return Yard", category: "specialTeams" },
  def_kr_yd: { label: "Team Kick Return Yard", category: "specialTeams" },
  def_pr_yd: { label: "Team Punt Return Yard", category: "specialTeams" },
  blk_kick_ret_yd: { label: "Blocked Kick Return Yard", category: "specialTeams" },
  fg_ret_yd: { label: "Missed Field Goal Return Yard", category: "specialTeams" },
  st_tkl_solo: { label: "Special Teams Solo Tackle", category: "specialTeams" },
  def_st_tkl_solo: { label: "Team Special Teams Solo Tackle", category: "specialTeams" },
  fgm: { label: "Field Goal Made", category: "specialTeams" },
  fgm_50_59: { label: "Field Goal Made 50-59 Yards", category: "specialTeams" },
  fgm_60p: { label: "Field Goal Made 60+ Yards", category: "specialTeams" },
  fgm_yds: { label: "Field Goal Yard", category: "specialTeams" },
  fgm_yds_over_30: { label: "Field Goal Yard Over 30", category: "specialTeams" },
  fgmiss_0_19: { label: "Field Goal Missed 0-19 Yards", category: "specialTeams" },
  fgmiss_20_29: { label: "Field Goal Missed 20-29 Yards", category: "specialTeams" },
  fgmiss_30_39: { label: "Field Goal Missed 30-39 Yards", category: "specialTeams" },
  fgmiss_40_49: { label: "Field Goal Missed 40-49 Yards", category: "specialTeams" },
  fgmiss_50_59: { label: "Field Goal Missed 50-59 Yards", category: "specialTeams" },
  fgmiss_50p: { label: "Field Goal Missed 50+ Yards", category: "specialTeams" },
  fgmiss_60p: { label: "Field Goal Missed 60+ Yards", category: "specialTeams" },
};

export function scoringStatLabel(statKey: string): string {
  return SCORING_STAT_META[statKey]?.label ?? statKey;
}

export function scoringStatCategory(statKey: string): ScoringStatCategory {
  return SCORING_STAT_META[statKey]?.category ?? "other";
}

export interface LabeledScoringStat {
  statKey: string;
  label: string;
  points: number;
}

export interface ScoringStatCategoryGroup {
  category: ScoringStatCategory;
  stats: LabeledScoringStat[];
}

export function groupAndLabelScoringSettings(
  scoringSettings: Record<string, number>,
): ScoringStatCategoryGroup[] {
  const statsByCategory = new Map<ScoringStatCategory, LabeledScoringStat[]>();

  for (const [statKey, points] of Object.entries(scoringSettings)) {
    const category = scoringStatCategory(statKey);
    const label = scoringStatLabel(statKey);
    const stats = statsByCategory.get(category) ?? [];
    stats.push({ statKey, label, points });
    statsByCategory.set(category, stats);
  }

  return SCORING_STAT_CATEGORY_ORDER.filter((category) => statsByCategory.has(category)).map((category) => ({
    category,
    stats: statsByCategory.get(category)!.sort((a, b) => a.label.localeCompare(b.label)),
  }));
}
