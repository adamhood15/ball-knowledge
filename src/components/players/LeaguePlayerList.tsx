import { BELOW_APP_HEADER } from "@/components/layout/appHeaderHeight";
import { PROJECTIONS_UNAVAILABLE_MESSAGE } from "@/components/leagues/TeamRosterCard";
import { PlayerColumnHeadings } from "@/components/players/PlayerColumnHeadings";
import { PlayerListTabNav } from "@/components/players/PlayerListTabNav";
import { RosterSyncNotice } from "@/components/players/RosterSyncNotice";
import { ScrollingPlayerCards } from "@/components/players/ScrollingPlayerCards";
import type { LeaguePlayerList as LeaguePlayerListData } from "@/lib/leaguePlayers/getLeaguePlayerList";
import { ALL_PLAYERS_LIST } from "@/lib/valuation/positionTiers/leaguePositionRankings";

function playerListHref(leagueId: string, tabName: string): string {
  const playersHref = `/leagues/${leagueId}/players`;
  return tabName === ALL_PLAYERS_LIST ? playersHref : `${playersHref}?${new URLSearchParams({ position: tabName })}`;
}

const MESSAGE_BOX_CLASSES =
  "rounded-none border-2 border-muted-text/30 px-3 py-2 text-sm text-body-text shadow-[2px_2px_0_0_var(--color-neutral-shadow)]";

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
        <RosterSyncNotice
          leagueId={leagueId}
          rostersSyncedAt={rostersSyncedAt}
          hasEveryRoster={hasEveryRoster}
          now={now}
        />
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
