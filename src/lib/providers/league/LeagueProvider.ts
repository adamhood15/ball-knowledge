import type { FantasyPosition } from "@/lib/leagueSettings/lineupSlotRegistry";

export type LeagueMode = "REDRAFT" | "DYNASTY";

export interface LeagueProviderLeagueInfo {
  externalLeagueId: string;
  name: string;
  season: string;
  /** One entry per lineup slot, in the app's slot names (see lineupSlotRegistry), e.g.
   * ["QB","RB","RB","FLEX","BENCH","BENCH"]. A slot the app doesn't know keeps its platform name. */
  lineupSlots: string[];
  /** Stat category -> point value, in the platform's own stat category naming. */
  scoringSettings: Record<string, number>;
  leagueMode: LeagueMode;
}

export interface LeagueProviderRosterPlayer {
  canonicalPlayerId: string;
  /** The specific starting slot this player fills (e.g. "QB", "RB", "FLEX"), or null if he's benched
   * or the platform's data doesn't say which slot he fills. */
  rosterSlot: string | null;
}

/** A player's positions in the app's own names. Each platform's adapter has its own
 * readPlatformPlayerPositions that turns that platform's fields into this shape. */
export interface PlayerPositions {
  /** The one position he's shown and ranked at. */
  position: FantasyPosition;
  /** Every position he can start at, in the app's display order. */
  eligiblePositions: FantasyPosition[];
}

export interface LeagueProviderTeamRecord {
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
  pointsAgainst: number;
  /** Reverse-standings waiver queue position (1 = first priority, typically the worst team), or
   * null if the platform doesn't report one. */
  waiverPosition: number | null;
}

export interface LeagueProviderRoster {
  externalTeamId: string;
  ownerExternalUserId: string | null;
  /** Starters first, in the league's configured slot order, then bench players. */
  players: LeagueProviderRosterPlayer[];
  record: LeagueProviderTeamRecord;
}

export interface LeagueProviderMember {
  externalUserId: string;
  displayName: string;
  teamName: string | null;
  avatarUrl: string | null;
}

export interface LeagueProvider {
  getLeagueInfo(externalLeagueId: string): Promise<LeagueProviderLeagueInfo>;
  /** lineupSlots (from getLeagueInfo) determines each starter's rosterSlot label. */
  getRosters(externalLeagueId: string, lineupSlots: string[]): Promise<LeagueProviderRoster[]>;
  getScoringSettings(externalLeagueId: string): Promise<Record<string, number>>;
  getLeagueMembers(externalLeagueId: string): Promise<LeagueProviderMember[]>;
}
