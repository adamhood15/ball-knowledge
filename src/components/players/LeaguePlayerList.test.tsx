import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { LeaguePlayerList } from "@/components/players/LeaguePlayerList";
import type { LeaguePlayerList as LeaguePlayerListData } from "@/lib/leaguePlayers/getLeaguePlayerList";

const TABS = [
  { name: "ALL", label: "All" },
  { name: "QB", label: "QB" },
  { name: "FLEX", label: "Flex" },
];
const NOW = new Date("2026-12-28T12:00:00Z");

function listedPlayer(canonicalPlayerId: string, rosteredByTeamName: string | null) {
  return {
    canonicalPlayerId,
    name: `Player ${canonicalPlayerId}`,
    position: "RB",
    eligiblePositions: ["RB"],
    nflTeam: "SF",
    byeWeek: 9,
    injuryStatus: null,
    projectedValue: 40.5,
    projectedPointsPerWeek: 13.5,
    positionRank: 4,
    positionTier: "elite" as const,
    positionRankGroup: "FLEX",
    rosterSlot: null,
    rosteredByTeamName,
    isAvailabilityKnown: true,
  };
}

function renderList(overrides: Partial<LeaguePlayerListData> = {}) {
  render(
    <LeaguePlayerList
      leagueId="league-1"
      now={NOW}
      playerList={{
        tabs: TABS,
        selectedTab: TABS[2]!,
        status: "ready",
        players: [listedPlayer("1", "Alice's Aces"), listedPlayer("2", null)],
        pageNumber: 1,
        pageCount: 1,
        rostersSyncedAt: new Date("2026-12-28T10:00:00Z"),
        hasEveryRoster: true,
        ...overrides,
      }}
    />,
  );
}

describe("LeaguePlayerList", () => {
  it("links to every tab and marks the open one", () => {
    renderList();

    const tabNavigation = within(screen.getByRole("navigation", { name: /positions/i }));
    expect(tabNavigation.getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["All", "/leagues/league-1/players"],
      ["QB", "/leagues/league-1/players?position=QB"],
      ["Flex", "/leagues/league-1/players?position=FLEX"],
    ]);
    expect(tabNavigation.getByRole("link", { current: "page" })).toHaveTextContent("Flex");
  });

  it("shows players on the team screen's cards, in order, with who has them", () => {
    renderList();

    const [rosteredCard, availableCard] = screen.getAllByTestId("roster-player-row");
    expect(rosteredCard).toHaveTextContent("Player 1");
    expect(rosteredCard).toHaveTextContent("SF · Bye 9 · Alice's Aces");
    expect(within(rosteredCard!).getByTestId("player-value-score")).toHaveTextContent("40.5Flex #4");
    expect(availableCard).toHaveTextContent("SF · Bye 9 · Available");
  });

  it("says how old the roster information is, since it only changes when the league is synced", () => {
    renderList();

    expect(screen.getByText(/rosters last synced 2 hours ago/i)).toBeInTheDocument();
  });

  it("warns that availability may be out of date, and where to fix it, once rosters are over a day old", () => {
    renderList({ rostersSyncedAt: new Date("2026-10-07T12:00:00Z") });

    expect(screen.getByRole("status")).toHaveTextContent(/rosters last synced 82 days ago.*may be out of date/i);
    expect(screen.getByRole("link", { name: /sync the league/i })).toHaveAttribute("href", "/dashboard");
  });

  it.each([new Date("2026-12-28T10:00:00Z"), null])(
    "warns and calls availability unknown when a team's roster is missing (last sync: %s)",
    (rostersSyncedAt) => {
      renderList({
        rostersSyncedAt,
        hasEveryRoster: false,
        players: [{ ...listedPlayer("2", null), isAvailabilityKnown: false }],
      });

      expect(screen.getByRole("status")).toHaveTextContent(/some teams' rosters haven't synced/i);
      expect(screen.getByRole("link", { name: /sync the league again/i })).toHaveAttribute("href", "/dashboard");
      expect(screen.getByTestId("roster-player-row")).toHaveTextContent("Availability unknown");
    },
  );

  it("doesn't warn about rosters synced within the last day", () => {
    renderList();

    expect(screen.queryByText(/out of date/i)).not.toBeInTheDocument();
  });

  it("links to the next and previous pages only when they exist", () => {
    renderList({ pageNumber: 2, pageCount: 3 });

    expect(screen.getByText("Page 2 of 3")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /previous/i })).toHaveAttribute("href", "/leagues/league-1/players?position=FLEX");
    expect(screen.getByRole("link", { name: /next/i })).toHaveAttribute("href", "/leagues/league-1/players?position=FLEX&page=3");
  });

  it("shows no page links for a single page", () => {
    renderList();

    expect(screen.queryByRole("link", { name: /previous|next/i })).not.toBeInTheDocument();
  });

  it("explains why there are no players instead of showing an empty list", () => {
    renderList({ status: "rankings-not-ready", players: [] });
    expect(screen.getByRole("status")).toHaveTextContent(/still being ranked/i);
  });

  it("shows an error when projections can't be fetched", () => {
    renderList({ status: "unavailable", players: [] });
    expect(screen.getByRole("alert")).toHaveTextContent(/issue fetching player projections/i);
  });
});
