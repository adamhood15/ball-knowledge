"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PlayerCard } from "@/components/leagues/PlayerCard";
import { playerAvailabilityLabel } from "@/components/players/playerAvailabilityLabel";
import { Button } from "@/components/ui/Button";
import type { ListedPlayer } from "@/lib/leaguePlayers/getLeaguePlayerList";
import { ALL_PLAYERS_LIST } from "@/lib/valuation/positionTiers/leaguePositionRankings";

// Start loading about one phone batch (50 cards) before the end, so scrolling rarely has to wait.
const LOAD_AHEAD_MARGIN = "3000px 0px";

function appendNewPlayers(shownPlayers: ListedPlayer[], nextPlayers: ListedPlayer[]): ListedPlayer[] {
  const shownPlayerIds = new Set(shownPlayers.map((player) => player.canonicalPlayerId));
  return [...shownPlayers, ...nextPlayers.filter((player) => !shownPlayerIds.has(player.canonicalPlayerId))];
}

/** A tab's player cards, loading more as the user scrolls toward the end. */
export function ScrollingPlayerCards({
  leagueId,
  tabName,
  initialPlayers,
  initialNextOffset,
}: {
  leagueId: string;
  tabName: string;
  initialPlayers: ListedPlayer[];
  initialNextOffset: number | null;
}) {
  const [players, setPlayers] = useState(initialPlayers);
  const [nextOffset, setNextOffset] = useState(initialNextOffset);
  const [hasFailed, setHasFailed] = useState(false);
  const isLoadingRef = useRef(false);
  // The browser can report the end is close just after a batch loads, before the page has redrawn.
  const lastLoadedOffsetRef = useRef<number | null>(null);
  const endOfListRef = useRef<HTMLDivElement>(null);

  const loadMorePlayers = useCallback(async () => {
    if (nextOffset === null || isLoadingRef.current || nextOffset === lastLoadedOffsetRef.current) return;
    isLoadingRef.current = true;
    setHasFailed(false);
    try {
      const searchParams = new URLSearchParams({ position: tabName, offset: String(nextOffset) });
      const response = await fetch(`/api/leagues/${leagueId}/players?${searchParams}`);
      if (!response.ok) throw new Error(`Loading more players failed with status ${response.status}`);
      const nextBatch = (await response.json()) as { players: ListedPlayer[]; nextOffset: number | null };
      lastLoadedOffsetRef.current = nextOffset;
      setPlayers((shownPlayers) => appendNewPlayers(shownPlayers, nextBatch.players));
      setNextOffset(nextBatch.nextOffset);
    } catch (error) {
      console.error(error);
      setHasFailed(true);
    } finally {
      isLoadingRef.current = false;
    }
  }, [leagueId, tabName, nextOffset]);

  // Watching again after each batch loads another one straight away if the end is still close.
  useEffect(() => {
    if (nextOffset === null || hasFailed || !endOfListRef.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) void loadMorePlayers();
      },
      { rootMargin: LOAD_AHEAD_MARGIN },
    );
    observer.observe(endOfListRef.current);
    return () => observer.disconnect();
  }, [nextOffset, hasFailed, loadMorePlayers]);

  return (
    <>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {players.map((player) => (
          <PlayerCard
            key={player.canonicalPlayerId}
            player={player}
            availability={playerAvailabilityLabel(player)}
            showRankingGroup={tabName === ALL_PLAYERS_LIST}
          />
        ))}
      </ul>
      {hasFailed ? (
        <div role="alert" className="flex flex-col items-center gap-3 text-sm text-body-text">
          We couldn&apos;t load more players.
          <Button variant="secondary" onClick={() => void loadMorePlayers()}>
            Try again
          </Button>
        </div>
      ) : null}
      {nextOffset !== null && !hasFailed ? (
        <div ref={endOfListRef} className="py-2 text-center text-sm text-muted-text">
          Loading more players…
        </div>
      ) : null}
    </>
  );
}
