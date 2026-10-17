import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { SyncedLeagueSummary } from "@/lib/leagues/useSyncedLeagues";

const useSyncedLeaguesMock = vi.hoisted(() => vi.fn());
vi.mock("@/lib/leagues/useSyncedLeagues", () => ({ useSyncedLeagues: useSyncedLeaguesMock }));

const { LeagueSwitcher } = await import("@/components/layout/LeagueSwitcher");

const LEAGUE_WITH_CLAIMED_TEAM: SyncedLeagueSummary = {
  id: "league-1",
  name: "League of Ordinary Gentlemen",
  platform: "SLEEPER",
  mode: "DYNASTY",
  myTeam: { name: "Gronk Squad", avatarUrl: "https://sleepercdn.com/avatars/abc" },
};
const LEAGUE_WITHOUT_CLAIMED_TEAM: SyncedLeagueSummary = {
  id: "league-2",
  name: "Redraft Rumble",
  platform: "SLEEPER",
  mode: "REDRAFT",
  myTeam: null,
};
const LEAGUES = [LEAGUE_WITH_CLAIMED_TEAM, LEAGUE_WITHOUT_CLAIMED_TEAM];

function mockSyncedLeagues(
  leagues: SyncedLeagueSummary[],
  currentLeagueId: string | undefined,
  pathname = currentLeagueId ? `/leagues/${currentLeagueId}` : "/dashboard",
) {
  useSyncedLeaguesMock.mockReturnValue({ leagues, currentLeagueId, pathname });
}

afterEach(() => {
  vi.unstubAllGlobals();
  useSyncedLeaguesMock.mockReset();
});

describe("LeagueSwitcher", () => {
  it('shows "Leagues" when no league is selected', () => {
    mockSyncedLeagues(LEAGUES, undefined);

    render(<LeagueSwitcher />);

    expect(screen.getByTestId("nav-leagues")).toHaveTextContent("Leagues");
  });

  it("shows the current league's team name when the user has claimed a team", () => {
    mockSyncedLeagues(LEAGUES, "league-1");

    render(<LeagueSwitcher />);

    expect(screen.getByTestId("nav-leagues")).toHaveTextContent("Gronk Squad");
  });

  it("shows the team's avatar when it has one", () => {
    mockSyncedLeagues(LEAGUES, "league-1");

    render(<LeagueSwitcher />);

    expect(screen.getByTestId("nav-leagues-avatar")).toHaveAttribute(
      "src",
      "https://sleepercdn.com/avatars/abc",
    );
  });

  it("falls back to the league name when the user hasn't claimed a team", () => {
    mockSyncedLeagues(LEAGUES, "league-2");

    render(<LeagueSwitcher />);

    expect(screen.getByTestId("nav-leagues")).toHaveTextContent("Redraft Rumble");
    expect(screen.queryByTestId("nav-leagues-avatar")).not.toBeInTheDocument();
  });

  it("highlights as active on the dashboard and on any league page", () => {
    mockSyncedLeagues(LEAGUES, "league-1");

    render(<LeagueSwitcher />);

    expect(screen.getByTestId("nav-leagues")).toHaveClass("text-secondary-accent");
  });

  it("does not highlight as active elsewhere", () => {
    mockSyncedLeagues(LEAGUES, undefined, "/trade/new");

    render(<LeagueSwitcher />);

    expect(screen.getByTestId("nav-leagues")).not.toHaveClass("text-secondary-accent");
  });

  it("opens a dropdown of the other synced leagues when tapped", async () => {
    mockSyncedLeagues(LEAGUES, "league-1");
    const user = userEvent.setup();

    render(<LeagueSwitcher />);
    await user.click(screen.getByTestId("nav-leagues"));

    expect(screen.getByRole("menuitem", { name: /redraft rumble/i })).toHaveAttribute(
      "href",
      "/leagues/league-2",
    );
    expect(screen.queryByRole("menuitem", { name: /league of ordinary gentlemen/i })).not.toBeInTheDocument();
  });

  it("includes a Manage Leagues link in the dropdown", async () => {
    mockSyncedLeagues(LEAGUES, undefined);
    const user = userEvent.setup();

    render(<LeagueSwitcher />);
    await user.click(screen.getByTestId("nav-leagues"));

    expect(screen.getByRole("menuitem", { name: /manage leagues/i })).toHaveAttribute("href", "/dashboard");
  });

  it("closes the dropdown when a league is selected", async () => {
    mockSyncedLeagues(LEAGUES, "league-1");
    const user = userEvent.setup();

    render(<LeagueSwitcher />);
    await user.click(screen.getByTestId("nav-leagues"));
    await user.click(screen.getByRole("menuitem", { name: /redraft rumble/i }));

    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("closes the dropdown on outside click", async () => {
    mockSyncedLeagues(LEAGUES, undefined);
    const user = userEvent.setup();

    render(
      <div>
        <LeagueSwitcher />
        <button type="button">outside</button>
      </div>,
    );
    await user.click(screen.getByTestId("nav-leagues"));
    expect(screen.getByRole("menu")).toBeInTheDocument();

    await user.click(screen.getByText("outside"));

    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
  });

  it("toggles the dropdown closed when tapped again", async () => {
    mockSyncedLeagues(LEAGUES, undefined);
    const user = userEvent.setup();

    render(<LeagueSwitcher />);
    await user.click(screen.getByTestId("nav-leagues"));
    expect(screen.getByRole("menu")).toBeInTheDocument();

    await user.click(screen.getByTestId("nav-leagues"));

    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });
});
