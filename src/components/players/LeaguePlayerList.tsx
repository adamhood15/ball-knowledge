import Link from "next/link";
import { PlayerCard } from "@/components/leagues/PlayerCard";
import { PROJECTIONS_UNAVAILABLE_MESSAGE } from "@/components/leagues/TeamRosterCard";
import type { LeaguePlayerList as LeaguePlayerListData } from "@/lib/leaguePlayers/getLeaguePlayerList";
import { ALL_PLAYERS_TAB } from "@/lib/leaguePlayers/playerListTabs";
import { formatTimeAgo } from "@/lib/time/formatTimeAgo";

function playerListHref(leagueId: string, tabName: string, pageNumber = 1): string {
  const searchParams = new URLSearchParams();
  if (tabName !== ALL_PLAYERS_TAB) searchParams.set("position", tabName);
  if (pageNumber > 1) searchParams.set("page", String(pageNumber));
  const queryString = searchParams.toString();
  return `/leagues/${leagueId}/players${queryString ? `?${queryString}` : ""}`;
}

const MESSAGE_BOX_CLASSES =
  "rounded-none border-2 border-muted-text/30 px-3 py-2 text-sm text-body-text shadow-[2px_2px_0_0_var(--color-neutral-shadow)]";

const PAGE_LINK_CLASSES =
  "rounded-none border-2 border-muted-text/30 px-3 py-1.5 text-body-text shadow-[2px_2px_0_0_var(--color-neutral-shadow)] hover:border-card-border hover:shadow-[2px_2px_0_0_var(--color-card-border)]";

const ROSTERS_OUTDATED_AFTER_MS = 24 * 60 * 60 * 1000;

/** Rosters only change here when the league is synced, so "Available" is only as good as the last sync. */
function RosterSyncNote({ rostersSyncedAt, now }: { rostersSyncedAt: Date; now: Date }) {
  const lastSynced = `Rosters last synced ${formatTimeAgo(rostersSyncedAt, now)}.`;
  if (now.getTime() - rostersSyncedAt.getTime() <= ROSTERS_OUTDATED_AFTER_MS) {
    return <p className="text-xs text-muted-text">{lastSynced}</p>;
  }
  return (
    <p role="status" className={MESSAGE_BOX_CLASSES}>
      {lastSynced} Who&apos;s available may be out of date.{" "}
      <Link href="/dashboard" className="text-secondary-accent underline">
        Sync the league again
      </Link>{" "}
      to update it.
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
  const { tabs, selectedTab, status, players, pageNumber, pageCount, rostersSyncedAt } = playerList;

  return (
    <div className="flex flex-col gap-4">
      {/* Links replace the history entry, so Back leaves the page instead of stepping through tabs. */}
      <nav aria-label="Positions" className="flex flex-wrap gap-2">
        {tabs.map((tab) => {
          const isSelected = tab.name === selectedTab.name;
          return (
            <Link
              key={tab.name}
              href={playerListHref(leagueId, tab.name)}
              replace
              prefetch={false}
              aria-current={isSelected ? "page" : undefined}
              className={`whitespace-nowrap rounded-none border-2 px-3 py-1.5 text-sm font-medium ${
                isSelected
                  ? "border-card-border text-body-text shadow-[2px_2px_0_0_var(--color-card-border)]"
                  : "border-muted-text/30 text-muted-text shadow-[2px_2px_0_0_var(--color-neutral-shadow)] hover:border-card-border hover:text-body-text"
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>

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
        <>
          {rostersSyncedAt ? <RosterSyncNote rostersSyncedAt={rostersSyncedAt} now={now} /> : null}
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {players.map((player) => (
              <PlayerCard
                key={player.canonicalPlayerId}
                player={player}
                availability={player.rosteredByTeamName ?? "Available"}
              />
            ))}
          </ul>
        </>
      ) : null}

      {pageCount > 1 ? (
        <nav aria-label="Pages" className="flex items-center justify-between gap-2 text-sm">
          {pageNumber > 1 ? (
            <Link href={playerListHref(leagueId, selectedTab.name, pageNumber - 1)} replace prefetch={false} className={PAGE_LINK_CLASSES}>
              Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="text-muted-text">
            Page {pageNumber} of {pageCount}
          </span>
          {pageNumber < pageCount ? (
            <Link href={playerListHref(leagueId, selectedTab.name, pageNumber + 1)} replace prefetch={false} className={PAGE_LINK_CLASSES}>
              Next
            </Link>
          ) : (
            <span />
          )}
        </nav>
      ) : null}
    </div>
  );
}
