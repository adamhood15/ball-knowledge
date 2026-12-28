import Link from "next/link";
import { BELOW_APP_HEADER } from "@/components/layout/appHeaderHeight";
import { PROJECTIONS_UNAVAILABLE_MESSAGE } from "@/components/leagues/TeamRosterCard";
import { PlayerColumnHeadings } from "@/components/players/PlayerColumnHeadings";
import { PlayerListTabNav } from "@/components/players/PlayerListTabNav";
import { ScrollingPlayerCards } from "@/components/players/ScrollingPlayerCards";
import type { LeaguePlayerList as LeaguePlayerListData } from "@/lib/leaguePlayers/getLeaguePlayerList";
import { formatTimeAgo } from "@/lib/time/formatTimeAgo";
import { ALL_PLAYERS_LIST } from "@/lib/valuation/positionTiers/leaguePositionRankings";

function playerListHref(leagueId: string, tabName: string): string {
  const playersHref = `/leagues/${leagueId}/players`;
  return tabName === ALL_PLAYERS_LIST ? playersHref : `${playersHref}?${new URLSearchParams({ position: tabName })}`;
}

const MESSAGE_BOX_CLASSES =
  "rounded-none border-2 border-muted-text/30 px-3 py-2 text-sm text-body-text shadow-[2px_2px_0_0_var(--color-neutral-shadow)]";

const ROSTERS_OUTDATED_AFTER_MS = 24 * 60 * 60 * 1000;

function SyncLeagueLink() {
  return (
    <Link href="/dashboard" className="text-secondary-accent underline">
      Sync the league again
    </Link>
  );
}

/** Rosters only change here when the league is synced, so "Available" is only as good as the last sync. */
function RosterSyncNote({
  rostersSyncedAt,
  hasEveryRoster,
  now,
}: {
  rostersSyncedAt: Date | null;
  hasEveryRoster: boolean;
  now: Date;
}) {
  if (!hasEveryRoster || !rostersSyncedAt) {
    return (
      <p role="status" className={MESSAGE_BOX_CLASSES}>
        Some teams&apos; rosters haven&apos;t synced, so we can&apos;t tell who&apos;s available.{" "}
        <SyncLeagueLink /> to fix it.
      </p>
    );
  }
  const lastSynced = `Rosters last synced ${formatTimeAgo(rostersSyncedAt, now)}.`;
  if (now.getTime() - rostersSyncedAt.getTime() <= ROSTERS_OUTDATED_AFTER_MS) {
    return <p className="text-xs text-muted-text">{lastSynced}</p>;
  }
  return (
    <p role="status" className={MESSAGE_BOX_CLASSES}>
      {lastSynced} Who&apos;s available may be out of date. <SyncLeagueLink /> to update it.
    </p>
  );
}

/** The Players page: a tab per position or flex slot the league starts, and that list's players. */
export function LeaguePlayerList({
  leagueId,
  playerList,
  now,
}: {
  leagueId: string;
  playerList: LeaguePlayerListData;
  now: Date;
}) {
  const { tabs, selectedTab, status, players, nextOffset, rostersSyncedAt, hasEveryRoster } = playerList;

  return (
    <div className="flex flex-col gap-4">
      {status === "ready" ? (
        <RosterSyncNote rostersSyncedAt={rostersSyncedAt} hasEveryRoster={hasEveryRoster} now={now} />
      ) : null}

      {/* Stays below the app header while the cards scroll. Slightly wider than the cards, so their
          shadows don't show beside it as they pass underneath. */}
      <div
        data-testid="player-list-controls"
        className={`sticky ${BELOW_APP_HEADER} z-[5] -mx-1 flex flex-col gap-2 border-b-2 border-card-border/40 bg-background px-1 pt-2`}
      >
        <PlayerListTabNav
          tabs={tabs.map((tab) => ({ ...tab, href: playerListHref(leagueId, tab.name) }))}
          selectedTabName={selectedTab.name}
        />
        {status === "ready" ? <PlayerColumnHeadings tabName={selectedTab.name} /> : null}
      </div>

      {status === "rankings-not-ready" ? (
        <p role="status" className={MESSAGE_BOX_CLASSES}>
          Players are still being ranked for this league. Refresh in a minute.
        </p>
      ) : null}
      {status === "unavailable" ? (
        <p role="alert" className={MESSAGE_BOX_CLASSES}>
          {PROJECTIONS_UNAVAILABLE_MESSAGE}
        </p>
      ) : null}

      {status === "ready" ? (
        // Keyed by tab, so opening another one starts a fresh list.
        <ScrollingPlayerCards
          key={selectedTab.name}
          leagueId={leagueId}
          tabName={selectedTab.name}
          initialPlayers={players}
          initialNextOffset={nextOffset}
        />
      ) : null}
    </div>
  );
}
