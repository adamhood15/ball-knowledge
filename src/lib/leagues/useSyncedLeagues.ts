"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { LeagueMode } from "@/lib/providers/league/LeagueProvider";

export interface SyncedLeagueSummary {
  id: string;
  name: string;
  platform: string;
  mode: LeagueMode;
  myTeam: { name: string; avatarUrl: string | null } | null;
}

/** The signed-in user's synced leagues, plus the current leagueId parsed from the URL (if any). */
export function useSyncedLeagues(): {
  leagues: SyncedLeagueSummary[];
  currentLeagueId: string | undefined;
  pathname: string;
} {
  const pathname = usePathname();
  const [leagues, setLeagues] = useState<SyncedLeagueSummary[]>([]);

  useEffect(() => {
    let isMounted = true;
    fetch("/api/leagues")
      .then((response) => (response.ok ? response.json() : { leagues: [] }))
      .then((body: { leagues: SyncedLeagueSummary[] }) => {
        if (isMounted) setLeagues(body.leagues);
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, []);

  const currentLeagueId = pathname.startsWith("/leagues/") ? pathname.split("/")[2] : undefined;

  return { leagues, currentLeagueId, pathname };
}
