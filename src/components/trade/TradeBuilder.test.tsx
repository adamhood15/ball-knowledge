import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { TeamRosterPlayer } from "@/components/leagues/TeamRosterCard";
import { TradeBuilder } from "@/components/trade/TradeBuilder";

const player = (overrides: Partial<TeamRosterPlayer>): TeamRosterPlayer => ({
  canonicalPlayerId: "1",
  name: "Jayden Daniels",
  position: "QB",
  eligiblePositions: ["QB"],
  nflTeam: "WAS",
  byeWeek: 12,
  injuryStatus: null,
  projectedValue: 45.2,
  projectedPointsPerWeek: 20.1,
  positionRank: 8,
  positionTier: "starter",
  positionRankGroup: "QB",
  rosterSlot: "QB",
  ...overrides,
});

const myTeam = {
  teamName: "Alice's Aces",
  players: [player({})],
  projectionsUnavailable: false,
  rankingsStatus: "ready" as const,
};
const opponentTeam = {
  teamName: "Bob's Team",
  players: [player({ canonicalPlayerId: "2", name: "Josh Jacobs", position: "RB", nflTeam: "GB", positionRank: 14 })],
  projectionsUnavailable: false,
  rankingsStatus: "ready" as const,
};

describe("TradeBuilder", () => {
  it("shows both rosters with the same player cards as the team pages: photo, rank and value", () => {
    render(<TradeBuilder myTeam={myTeam} opponentTeam={opponentTeam} />);

    const jaydenCard = screen.getAllByTestId("roster-player-row")[0];
    expect(within(jaydenCard).getByTestId("player-headshot-image")).toBeInTheDocument();
    expect(within(jaydenCard).getByTestId("player-rank")).toHaveTextContent("QB #8");
    expect(within(jaydenCard).getByTestId("player-value-score")).toHaveTextContent("45.2");
    expect(screen.getByRole("heading", { name: /RB/ })).toBeInTheDocument();
  });

  it("says so when a team's projections couldn't be loaded", () => {
    render(<TradeBuilder myTeam={{ ...myTeam, projectionsUnavailable: true }} opponentTeam={opponentTeam} />);

    expect(screen.getByRole("alert")).toHaveTextContent(/issue fetching player projections/i);
  });

  it("says why ranks are missing", () => {
    render(<TradeBuilder myTeam={{ ...myTeam, rankingsStatus: "building" }} opponentTeam={opponentTeam} />);

    expect(screen.getByRole("status")).toHaveTextContent(/still being ranked/i);
  });

  it("selects and unselects a player when his card is tapped", async () => {
    const user = userEvent.setup();
    render(<TradeBuilder myTeam={myTeam} opponentTeam={opponentTeam} />);
    const jaydenCheckbox = screen.getByRole("checkbox", { name: /Jayden Daniels/ });
    expect(jaydenCheckbox).not.toBeChecked();

    await user.click(jaydenCheckbox);
    expect(jaydenCheckbox).toBeChecked();
    expect(jaydenCheckbox).toHaveClass("border-card-border");
    expect(screen.getByText("1 player selected")).toBeInTheDocument();

    await user.click(jaydenCheckbox);
    expect(jaydenCheckbox).not.toBeChecked();
    expect(screen.queryByRole("button", { name: /view proposal/i })).not.toBeInTheDocument();
  });

  it("floats View Proposal above the bottom navigation, which used to cover it", async () => {
    const user = userEvent.setup();
    render(<TradeBuilder myTeam={myTeam} opponentTeam={opponentTeam} />);

    await user.click(screen.getByText("Jayden Daniels"));

    expect(screen.getByRole("button", { name: /view proposal/i })).toBeInTheDocument();
    expect(screen.getByTestId("trade-selection-bar")).toHaveClass("fixed", "bottom-24", "z-20");
  });

  it("expands the proposal panel listing selected players from both sides, with an Analyze Trade action", async () => {
    const user = userEvent.setup();
    render(<TradeBuilder myTeam={myTeam} opponentTeam={opponentTeam} />);

    await user.click(screen.getByText("Jayden Daniels"));
    await user.click(screen.getByText("Josh Jacobs"));
    await user.click(screen.getByRole("button", { name: /view proposal/i }));

    expect(screen.getByRole("button", { name: /analyze trade/i })).toBeInTheDocument();
    const proposalPanel = screen.getByTestId("trade-proposal-panel");
    expect(proposalPanel).toHaveTextContent("Jayden Daniels");
    expect(proposalPanel).toHaveTextContent("Josh Jacobs");
  });
});
