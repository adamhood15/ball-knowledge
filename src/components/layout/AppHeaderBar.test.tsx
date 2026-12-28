import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { SyncedLeagueSummary } from "@/lib/leagues/useSyncedLeagues";

const backMock = vi.hoisted(() => vi.fn());
const signOutActionMock = vi.hoisted(() => vi.fn());
const useSyncedLeaguesMock = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
  useRouter: () => ({ back: backMock }),
}));
vi.mock("@/lib/auth/signOutAction", () => ({ signOutAction: signOutActionMock }));
vi.mock("@/lib/leagues/useSyncedLeagues", () => ({ useSyncedLeagues: useSyncedLeaguesMock }));

const { AppHeaderBar } = await import("@/components/layout/AppHeaderBar");

const CURRENT_LEAGUE: SyncedLeagueSummary = {
  id: "league-1",
  name: "League of Ordinary Gentlemen",
  platform: "SLEEPER",
  mode: "DYNASTY",
  myTeam: null,
};

function mockCurrentLeague(league: SyncedLeagueSummary | undefined) {
  useSyncedLeaguesMock.mockReturnValue({
    leagues: league ? [league] : [],
    currentLeagueId: league?.id,
    pathname: league ? `/leagues/${league.id}` : "/dashboard",
  });
}

beforeEach(() => {
  mockCurrentLeague(undefined);
});

describe("AppHeaderBar", () => {
  it("goes back in history when the back button is clicked", async () => {
    const user = userEvent.setup();
    render(<AppHeaderBar />);

    await user.click(screen.getByRole("button", { name: /go back/i }));

    expect(backMock).toHaveBeenCalled();
  });

  it("submits the sign-out action when the log out button is clicked", async () => {
    signOutActionMock.mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<AppHeaderBar />);

    await user.click(screen.getByRole("button", { name: /log out/i }));

    expect(signOutActionMock).toHaveBeenCalled();
  });

  it("does not show the app logo", () => {
    render(<AppHeaderBar />);

    expect(screen.queryByAltText(/ball knowledge/i)).not.toBeInTheDocument();
  });

  it("does not show league name or nav links outside a league", () => {
    render(<AppHeaderBar />);

    expect(screen.queryByText("League of Ordinary Gentlemen")).not.toBeInTheDocument();
    expect(screen.queryByTestId("header-league-nav")).not.toBeInTheDocument();
  });

  it("shows the league name and mode badge when viewing a league", () => {
    mockCurrentLeague(CURRENT_LEAGUE);

    render(<AppHeaderBar />);

    expect(screen.getByText("League of Ordinary Gentlemen")).toBeInTheDocument();
    expect(screen.getByTestId("league-mode-badge")).toHaveTextContent("Dynasty");
  });

  it("shows Team, Players, League, and Scoring nav links when viewing a league", () => {
    mockCurrentLeague(CURRENT_LEAGUE);

    render(<AppHeaderBar />);

    expect(screen.getByRole("link", { name: /team/i })).toHaveAttribute("href", "/leagues/league-1");
    expect(screen.getByRole("link", { name: /players/i })).toHaveAttribute("href", "/leagues/league-1/players");
    expect(screen.getByRole("link", { name: /^league$/i })).toHaveAttribute("href", "/leagues/league-1/teams");
    expect(screen.getByRole("link", { name: /scoring/i })).toHaveAttribute(
      "href",
      "/leagues/league-1/settings",
    );
  });

  it("has a set height when viewing a league, so sticky headings can sit right below it", () => {
    mockCurrentLeague(CURRENT_LEAGUE);

    render(<AppHeaderBar />);

    expect(screen.getByRole("banner")).toHaveClass("h-(--app-header-height)");
  });

  it("still shows back and log out buttons when viewing a league", () => {
    mockCurrentLeague(CURRENT_LEAGUE);

    render(<AppHeaderBar />);

    expect(screen.getByRole("button", { name: /go back/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /log out/i })).toBeInTheDocument();
  });
});
