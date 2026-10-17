import type { WeeklyPlayerProjection } from "@/lib/projections/ProjectionsProvider";

/** Resolves projections for a specific set of players, not the whole league — the seam the
 * valuation engine actually consumes (see CachedPlayerProjectionsLookup for why this is distinct
 * from ProjectionsProvider, which always returns every player). */
export interface PlayerProjectionsLookup {
  getProjectionsForPlayers(
    season: string,
    week: number,
    externalPlayerIds: string[],
  ): Promise<WeeklyPlayerProjection[]>;
}
