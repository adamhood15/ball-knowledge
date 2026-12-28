import type { ListedPlayer } from "@/lib/leaguePlayers/getLeaguePlayerList";

/** Who has the player in this league, or whether he's free, as far as the synced rosters can say. */
export function playerAvailabilityLabel({
  rosteredByTeamName,
  isAvailabilityKnown,
}: Pick<ListedPlayer, "rosteredByTeamName" | "isAvailabilityKnown">): string {
  if (rosteredByTeamName) return rosteredByTeamName;
  return isAvailabilityKnown ? "Available" : "Availability unknown";
}
