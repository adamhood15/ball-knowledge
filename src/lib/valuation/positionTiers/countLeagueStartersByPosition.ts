/** Positions that get a value tier: the offensive positions, kicker, team defense, and the three
 * individual defensive player groups. A position only gets starters (and so tiers) in a league
 * whose lineup has a slot it can fill. */
export const TIERED_POSITIONS = ["QB", "RB", "WR", "TE", "K", "DEF", "DL", "LB", "DB"] as const;

// Flex-style slots and the positions each one accepts. Both Sleeper's `SUPER_FLEX` and this app's
// own `SUPERFLEX` (custom leagues) are recognized. Any other non-position slot (BENCH, IR, TAXI)
// isn't a starting slot and is ignored.
const FLEX_SLOT_ELIGIBLE_POSITIONS: Record<string, readonly string[]> = {
  WRRB_FLEX: ["RB", "WR"],
  REC_FLEX: ["WR", "TE"],
  FLEX: ["RB", "WR", "TE"],
  SUPER_FLEX: ["QB", "RB", "WR", "TE"],
  SUPERFLEX: ["QB", "RB", "WR", "TE"],
  IDP_FLEX: ["DL", "LB", "DB"],
};

// Fill the most restrictive flex slots first, so a narrow slot (e.g. REC_FLEX) isn't left with no
// one eligible because a broader slot already took its only candidates.
const FLEX_SLOTS_MOST_RESTRICTIVE_FIRST = Object.keys(FLEX_SLOT_ELIGIBLE_POSITIONS).sort(
  (firstSlot, secondSlot) =>
    FLEX_SLOT_ELIGIBLE_POSITIONS[firstSlot].length - FLEX_SLOT_ELIGIBLE_POSITIONS[secondSlot].length,
);

/**
 * How many players at each position start league-wide in a typical week: every team's dedicated
 * slots at that position, plus the flex spots that position wins — each flex spot goes to the
 * best-projected eligible player not already counted as a starter. Generic over the league's slot
 * configuration (multi-QB, superflex, multi-flex), never assuming a standard layout.
 *
 * `sortedPointsPerWeekByPosition` lists every projected player's points per week at each position,
 * highest first; it's only consulted for flex spots.
 */
export function countLeagueStartersByPosition({
  rosterConstruction,
  teamCount,
  sortedPointsPerWeekByPosition,
}: {
  rosterConstruction: Record<string, number>;
  teamCount: number;
  sortedPointsPerWeekByPosition: Record<string, number[]>;
}): Record<string, number> {
  const starterCountByPosition: Record<string, number> = {};

  for (const position of TIERED_POSITIONS) {
    const dedicatedSlotsPerTeam = rosterConstruction[position] ?? 0;
    if (dedicatedSlotsPerTeam > 0) starterCountByPosition[position] = dedicatedSlotsPerTeam * teamCount;
  }

  for (const flexSlot of FLEX_SLOTS_MOST_RESTRICTIVE_FIRST) {
    const leagueWideFlexSpots = (rosterConstruction[flexSlot] ?? 0) * teamCount;
    const eligiblePositions = FLEX_SLOT_ELIGIBLE_POSITIONS[flexSlot];

    for (let filledFlexSpots = 0; filledFlexSpots < leagueWideFlexSpots; filledFlexSpots++) {
      const bestAvailablePosition = findBestNextStarterPosition(
        eligiblePositions,
        starterCountByPosition,
        sortedPointsPerWeekByPosition,
      );
      if (!bestAvailablePosition) break;
      starterCountByPosition[bestAvailablePosition] = (starterCountByPosition[bestAvailablePosition] ?? 0) + 1;
    }
  }

  return starterCountByPosition;
}

/** The eligible position whose next not-yet-starting player projects highest, or null if none remain. */
function findBestNextStarterPosition(
  eligiblePositions: readonly string[],
  starterCountByPosition: Record<string, number>,
  sortedPointsPerWeekByPosition: Record<string, number[]>,
): string | null {
  let bestPosition: string | null = null;
  let bestNextStarterPointsPerWeek = -Infinity;

  for (const position of eligiblePositions) {
    const startersAlreadyCounted = starterCountByPosition[position] ?? 0;
    const nextStarterPointsPerWeek = sortedPointsPerWeekByPosition[position]?.[startersAlreadyCounted];
    if (nextStarterPointsPerWeek !== undefined && nextStarterPointsPerWeek > bestNextStarterPointsPerWeek) {
      bestPosition = position;
      bestNextStarterPointsPerWeek = nextStarterPointsPerWeek;
    }
  }

  return bestPosition;
}
