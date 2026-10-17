// 2026 NFL regular season: 18 weeks, 17 games per team (one bye week each).
export const TOTAL_REGULAR_SEASON_WEEKS = 18;

/** Real week numbers (1-18) still ahead for this player, excluding their bye week. */
export function getRemainingWeekNumbers({
  currentWeek,
  byeWeek,
}: {
  currentWeek: number;
  byeWeek: number | null;
}): number[] {
  const firstRemainingWeek = Math.max(1, currentWeek);
  const remainingWeeks: number[] = [];
  for (let week = firstRemainingWeek; week <= TOTAL_REGULAR_SEASON_WEEKS; week++) {
    if (week === byeWeek) continue;
    remainingWeeks.push(week);
  }
  return remainingWeeks;
}
