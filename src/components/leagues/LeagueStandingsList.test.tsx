import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { LeagueStandingsList } from "@/components/leagues/LeagueStandingsList";

const team = (overrides: Partial<Parameters<typeof LeagueStandingsList>[0]["teams"][number]>) => ({
  teamId: "1",
  teamName: "Team",
  avatarUrl: null,
  wins: 0,
  losses: 0,
  ties: 0,
  pointsFor: 0,
  pointsAgainst: 0,
  waiverPosition: null,
  ...overrides,
});

describe("LeagueStandingsList", () => {
  it("labels the rank column 'Rank', not '#'", () => {
    render(<LeagueStandingsList leagueId="league-1" teams={[team({})]} />);

    expect(screen.getByText("Rank")).toBeInTheDocument();
    expect(screen.queryByText("#")).not.toBeInTheDocument();
  });

  it("ranks by waiver position when present, overriding what win percentage alone would say", () => {
    render(
      <LeagueStandingsList
        leagueId="league-1"
        teams={[
          // Most wins of the three, but the lowest waiver position (1) — highest waiver
          // priority — must still rank LAST, contradicting a win-percentage-only sort.
          team({ teamId: "1", teamName: "Most Wins", wins: 10, losses: 2, pointsFor: 2000, waiverPosition: 1 }),
          // Fewest wins, but the highest waiver position — lowest waiver priority — ranks FIRST.
          team({ teamId: "2", teamName: "Fewest Wins", wins: 2, losses: 10, pointsFor: 500, waiverPosition: 12 }),
          team({ teamId: "3", teamName: "Middle", wins: 6, losses: 6, pointsFor: 1000, waiverPosition: 6 }),
        ]}
      />,
    );

    const rows = screen.getAllByTestId("standings-row");
    expect(rows.map((row) => row.dataset.teamId)).toEqual(["2", "3", "1"]);
  });

  it("falls back to win percentage when waiver position isn't available (e.g. a manually-entered league)", () => {
    render(
      <LeagueStandingsList
        leagueId="league-1"
        teams={[
          // 8 wins / 14 games = .571, but has MORE points for than team 2
          team({ teamId: "1", teamName: "More Losses", wins: 8, losses: 6, ties: 0, pointsFor: 2000 }),
          // 8.5 "wins" / 14 games = .607 — better record despite fewer raw wins-only points
          team({ teamId: "2", teamName: "Has A Tie", wins: 8, losses: 5, ties: 1, pointsFor: 1000 }),
        ]}
      />,
    );

    const rows = screen.getAllByTestId("standings-row");
    expect(rows.map((row) => row.dataset.teamId)).toEqual(["2", "1"]);
  });

  it("breaks a genuine win-percentage tie by points for, descending", () => {
    render(
      <LeagueStandingsList
        leagueId="league-1"
        teams={[
          team({ teamId: "1", teamName: "Lower Scorer", wins: 5, losses: 5, pointsFor: 800 }),
          team({ teamId: "2", teamName: "Higher Scorer", wins: 5, losses: 5, pointsFor: 950 }),
        ]}
      />,
    );

    const rows = screen.getAllByTestId("standings-row");
    expect(rows.map((row) => row.dataset.teamId)).toEqual(["2", "1"]);
  });

  it("shows rank, avatar, name, record, PF, and PA together in one row, linking to that team's roster", () => {
    render(
      <LeagueStandingsList
        leagueId="league-1"
        teams={[team({ teamId: "1", teamName: "The Dynasty", wins: 8, losses: 5, ties: 1, pointsFor: 1245.67, pointsAgainst: 1180.32 })]}
      />,
    );

    const row = screen.getByTestId("standings-row");
    expect(row.tagName).toBe("A");
    expect(row).toHaveAttribute("href", "/leagues/league-1/teams/1");
    expect(row).toHaveTextContent("1");
    expect(row).toHaveTextContent("The Dynasty");
    expect(row).toHaveTextContent("8-5-1");
    expect(row).toHaveTextContent("1245.67");
    expect(row).toHaveTextContent("1180.32");
  });

  it("moves points for and against under the team name on phones, so the name has room", () => {
    render(
      <LeagueStandingsList
        leagueId="league-1"
        teams={[team({ teamName: "Puka me? Puka you!", pointsFor: 599.08, pointsAgainst: 614.68 })]}
      />,
    );

    expect(screen.getByText("PF 599.08 · PA 614.68")).toHaveClass("sm:hidden");
    // Wraps when it has to: a number cut short would read as a different score.
    expect(screen.getByText("PF 599.08 · PA 614.68")).not.toHaveClass("truncate");
    for (const wideScreenOnlyText of ["PF", "PA", "599.08", "614.68"]) {
      expect(screen.getByText(wideScreenOnlyText)).toHaveClass("hidden", "sm:block");
    }
  });

  it("formats a zero points value as '0', not '0.00'", () => {
    render(<LeagueStandingsList leagueId="league-1" teams={[team({ pointsFor: 0, pointsAgainst: 0 })]} />);

    const row = screen.getByTestId("standings-row");
    expect(row).not.toHaveTextContent("0.00");
    expect(row).toHaveTextContent("0");
  });

  it("formats a whole-number points value without trailing decimals", () => {
    render(<LeagueStandingsList leagueId="league-1" teams={[team({ pointsFor: 1200, pointsAgainst: 950 })]} />);

    const row = screen.getByTestId("standings-row");
    expect(row).not.toHaveTextContent("1200.00");
    expect(row).toHaveTextContent("1200");
  });
});
