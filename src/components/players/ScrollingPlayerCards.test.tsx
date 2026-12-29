import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ScrollingPlayerCards } from "@/components/players/ScrollingPlayerCards";
import type { ListedPlayer } from "@/lib/leaguePlayers/getLeaguePlayerList";

function listedPlayer(canonicalPlayerId: string): ListedPlayer {
  return {
    canonicalPlayerId,
    name: `Player ${canonicalPlayerId}`,
    position: "RB",
    eligiblePositions: ["RB"],
    nflTeam: "SF",
    byeWeek: 9,
    injuryStatus: null,
    projectedValue: 4,
    projectedPointsPerWeek: 2,
    positionRank: null,
    positionTier: "low",
    positionRankGroup: "RB",
    rosterSlot: null,
    rosteredByTeamName: null,
    isAvailabilityKnown: true,
  };
}

// Stands in for the browser reporting that the end of the list is getting close.
let reportNearEndOfList: () => void = () => {};
class FakeIntersectionObserver {
  constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
    reportNearEndOfList = () => callback([{ isIntersecting: true }]);
  }
  observe() {}
  disconnect() {
    reportNearEndOfList = () => {};
  }
}

const fetchMock = vi.fn();
function respondWith(players: ListedPlayer[], nextOffset: number | null) {
  fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({ players, nextOffset }) });
}
const shownNames = () => screen.getAllByTestId("roster-player-name").map((name) => name.textContent);

function renderCards(nextOffset: number | null = 1) {
  render(
    <ScrollingPlayerCards leagueId="league-1" tabName="FLEX" initialPlayers={[listedPlayer("1")]} initialNextOffset={nextOffset} />,
  );
}

describe("ScrollingPlayerCards", () => {
  beforeEach(() => {
    vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
  });
  afterEach(() => {
    // Take the list down first: it may still be about to use the fake observer.
    cleanup();
    vi.unstubAllGlobals();
  });

  it("leaves the position out of each rank when the heading already says it, but not on the All tab", () => {
    const rankedPlayer = { ...listedPlayer("1"), positionRank: 4 };
    const { unmount } = render(
      <ScrollingPlayerCards leagueId="league-1" tabName="RB" initialPlayers={[rankedPlayer]} initialNextOffset={null} />,
    );
    expect(screen.getByTestId("player-rank")).toHaveTextContent(/^#4$/);
    unmount();

    render(
      <ScrollingPlayerCards leagueId="league-1" tabName="ALL" initialPlayers={[rankedPlayer]} initialNextOffset={null} />,
    );
    expect(screen.getByTestId("player-rank")).toHaveTextContent(/^RB ?#4$/);
  });

  it("adds the next players as the end of the list gets close, until there are no more", async () => {
    respondWith([listedPlayer("2")], 2);
    respondWith([listedPlayer("3")], null);
    renderCards();
    expect(fetchMock).not.toHaveBeenCalled();

    act(() => reportNearEndOfList());
    await waitFor(() => expect(shownNames()).toEqual(["Player 1", "Player 2"]));
    expect(fetchMock.mock.calls[0]![0]).toBe("/api/leagues/league-1/players?position=FLEX&offset=1");

    // The list may not be watching its new end yet. A browser reports as soon as it is, so keep reporting.
    await waitFor(() => {
      act(() => reportNearEndOfList());
      expect(shownNames()).toEqual(["Player 1", "Player 2", "Player 3"]);
    });

    act(() => reportNearEndOfList());
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("doesn't call a loaded player available when a team's roster is missing", async () => {
    respondWith([{ ...listedPlayer("2"), isAvailabilityKnown: false }], null);
    renderCards();

    act(() => reportNearEndOfList());

    expect(await screen.findByText(/availability unknown/i)).toBeInTheDocument();
  });

  it("doesn't ask for a loaded batch again when a late report arrives from before it loaded", async () => {
    respondWith([listedPlayer("2")], 2);
    renderCards();
    const lateReport = reportNearEndOfList;
    act(() => lateReport());
    await waitFor(() => expect(shownNames()).toEqual(["Player 1", "Player 2"]));

    act(() => lateReport());

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("asks for each batch once, however often the browser reports the end is close", async () => {
    respondWith([listedPlayer("2")], null);
    renderCards();

    act(() => {
      reportNearEndOfList();
      reportNearEndOfList();
    });

    await waitFor(() => expect(shownNames()).toHaveLength(2));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("shows a player once, even if rankings changed between batches and he comes back again", async () => {
    respondWith([listedPlayer("1"), listedPlayer("2")], null);
    renderCards();

    act(() => reportNearEndOfList());

    await waitFor(() => expect(shownNames()).toEqual(["Player 1", "Player 2"]));
  });

  it("says when loading more fails, and lets the user try again", async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 503 });
    renderCards();
    act(() => reportNearEndOfList());
    expect(await screen.findByRole("alert")).toHaveTextContent(/couldn't load more players/i);

    respondWith([listedPlayer("2")], null);
    await userEvent.click(screen.getByRole("button", { name: /try again/i }));

    await waitFor(() => expect(shownNames()).toEqual(["Player 1", "Player 2"]));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
