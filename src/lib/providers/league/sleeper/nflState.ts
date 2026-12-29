import { createRecentResults } from "@/lib/cache/rememberRecent";

const NFL_STATE_URL = "https://api.sleeper.app/v1/state/nfl";
// The week changes once a week, so a few minutes' delay is harmless.
const REMEMBER_STATE_FOR_MS = 5 * 60 * 1000;

export interface NflState {
  season: string;
  /** 0 during the off-season, which getRemainingWeekNumbers treats as a full season ahead. */
  week: number;
}

async function fetchNflState(fetchImpl: (url: string) => Promise<Response>): Promise<NflState> {
  const response = await fetchImpl(NFL_STATE_URL);
  if (!response.ok) {
    throw new Error(`Sleeper API request failed: state lookup returned status ${response.status}`);
  }
  const state = (await response.json()) as { league_season?: unknown; week?: unknown } | null;
  if (typeof state?.league_season !== "string" || typeof state.week !== "number") {
    throw new Error("Sleeper's NFL state response had an unexpected shape");
  }
  return { season: state.league_season, week: state.week };
}

export function createNflStateLookup({
  fetchImpl = (url) => fetch(url),
}: { fetchImpl?: (url: string) => Promise<Response> } = {}): () => Promise<NflState> {
  const recentStates = createRecentResults<NflState>({ rememberForMs: REMEMBER_STATE_FOR_MS });
  return () => recentStates.get("nfl", () => fetchNflState(fetchImpl));
}

/** The current NFL season and week: one Sleeper call every few minutes, however many pages open. */
export const getCurrentNflState = createNflStateLookup();
