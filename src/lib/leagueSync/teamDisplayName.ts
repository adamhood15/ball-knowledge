/** The team name to show: the platform's team name, else its owner's name, else its number. */
export function teamDisplayName(team: {
  platformTeamName: string | null;
  platformDisplayName: string | null;
  externalTeamId: string | null;
}): string {
  return team.platformTeamName ?? team.platformDisplayName ?? `Team ${team.externalTeamId}`;
}
