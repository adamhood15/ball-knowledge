import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { TeamRosterCard, type TeamRosterPlayer } from "@/components/leagues/TeamRosterCard";
import { getPositionColorClasses } from "@/lib/design/positionColors";

const player = (overrides: Partial<TeamRosterPlayer> & Pick<TeamRosterPlayer, "canonicalPlayerId">): TeamRosterPlayer => ({
  name: "Starter QB",
  position: "QB",
  eligiblePositions: ["QB"],
  nflTeam: "KC",
  byeWeek: 10,
  projectedValue: null,
  projectedPointsPerWeek: null,
  positionRank: null,
  positionTier: null,
  positionRankGroup: null,
  rosterSlot: "QB",
  injuryStatus: null,
  ...overrides,
});

describe("TeamRosterCard", () => {
  it("shows a user-facing error above the roster when projections couldn't be fetched", () => {
    render(<TeamRosterCard players={[player({ canonicalPlayerId: "100" })]} projectionsUnavailable />);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "We had an issue fetching player projections. Try again later.",
    );
    // The roster itself still renders — only the projections are missing.
    expect(screen.getAllByTestId("roster-player-row")).toHaveLength(1);
  });

  it("shows no error when projections were fetched successfully", () => {
    render(<TeamRosterCard players={[player({ canonicalPlayerId: "100" })]} />);

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("explains missing ranks: still being built, or unavailable", () => {
    const players = [player({ canonicalPlayerId: "100", projectedValue: 60, projectedPointsPerWeek: 20 })];
    const { rerender } = render(<TeamRosterCard players={players} rankingsStatus="building" />);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Players are still being ranked for this league. Refresh in a minute.",
    );

    rerender(<TeamRosterCard players={players} rankingsStatus="unavailable" />);
    expect(screen.getByRole("status")).toHaveTextContent("Player ranks aren't available right now. Try again later.");

    rerender(<TeamRosterCard players={players} rankingsStatus="ready" />);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("shows only the projections error when both are missing", () => {
    render(
      <TeamRosterCard
        players={[player({ canonicalPlayerId: "100" })]}
        projectionsUnavailable
        rankingsStatus="unavailable"
      />,
    );

    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("groups players under a heading per position, in QB, RB, WR, TE, K, DEF order", () => {
    render(
      <TeamRosterCard
        players={[
          player({ canonicalPlayerId: "1", name: "A Defense", position: "DEF" }),
          player({ canonicalPlayerId: "2", name: "A Receiver", position: "WR" }),
          player({ canonicalPlayerId: "3", name: "A Kicker", position: "K" }),
          player({ canonicalPlayerId: "4", name: "A Quarterback", position: "QB" }),
          player({ canonicalPlayerId: "5", name: "A Tight End", position: "TE" }),
          player({ canonicalPlayerId: "6", name: "A Running Back", position: "RB" }),
          player({ canonicalPlayerId: "7", name: "Another Receiver", position: "WR" }),
        ]}
      />,
    );

    const positionHeadings = screen.getAllByRole("heading").map((heading) => heading.textContent);
    expect(positionHeadings).toEqual(["QB1", "RB1", "WR2", "TE1", "K1", "DEF1"]);

    const receiverGroup = screen.getByRole("region", { name: /WR/ });
    expect(within(receiverGroup).getAllByTestId("roster-player-name").map((name) => name.textContent)).toEqual(
      expect.arrayContaining(["A Receiver", "Another Receiver"]),
    );
    expect(within(receiverGroup).queryByText("A Kicker")).not.toBeInTheDocument();
  });

  it("sorts players within a position by projected value, highest first, with unvalued players last", () => {
    render(
      <TeamRosterCard
        players={[
          player({ canonicalPlayerId: "1", name: "Middle RB", position: "RB", projectedValue: 50, projectedPointsPerWeek: 10 }),
          player({ canonicalPlayerId: "2", name: "Unvalued RB", position: "RB", projectedValue: null }),
          player({ canonicalPlayerId: "3", name: "Best RB", position: "RB", projectedValue: 90, projectedPointsPerWeek: 18 }),
          player({ canonicalPlayerId: "4", name: "Zero RB", position: "RB", projectedValue: 0, projectedPointsPerWeek: 0 }),
        ]}
      />,
    );

    expect(screen.getAllByTestId("roster-player-name").map((name) => name.textContent)).toEqual([
      "Best RB",
      "Middle RB",
      "Zero RB",
      "Unvalued RB",
    ]);
  });

  it("doesn't mark starters or bench players, since the roster is grouped by position instead", () => {
    render(
      <TeamRosterCard
        players={[
          player({ canonicalPlayerId: "1", name: "Flex Starter", position: "WR", rosterSlot: "FLEX" }),
          player({ canonicalPlayerId: "2", name: "Bench Guy", position: "WR", rosterSlot: null }),
        ]}
      />,
    );

    expect(screen.queryByText("FLEX")).not.toBeInTheDocument();
    expect(screen.queryByText("Bench")).not.toBeInTheDocument();
    expect(screen.queryByTestId("bench-separator")).not.toBeInTheDocument();
  });

  it("groups individual defensive players under DL, LB and DB after the team defense", () => {
    render(
      <TeamRosterCard
        players={[
          player({ canonicalPlayerId: "1", name: "A Linebacker", position: "LB" }),
          player({ canonicalPlayerId: "2", name: "A Safety", position: "DB" }),
          player({ canonicalPlayerId: "3", name: "A Defense", position: "DEF" }),
          player({ canonicalPlayerId: "4", name: "A Lineman", position: "DL" }),
          player({ canonicalPlayerId: "5", name: "A Quarterback", position: "QB" }),
        ]}
      />,
    );

    const positionHeadings = screen.getAllByRole("heading").map((heading) => heading.textContent);
    expect(positionHeadings).toEqual(["QB1", "DEF1", "DL1", "LB1", "DB1"]);
  });

  it("puts players with an unknown position in a trailing Other group instead of dropping them", () => {
    render(
      <TeamRosterCard
        players={[
          player({ canonicalPlayerId: "999", name: null, position: null }),
          player({ canonicalPlayerId: "1", name: "A Quarterback", position: "QB" }),
        ]}
      />,
    );

    const positionHeadings = screen.getAllByRole("heading").map((heading) => heading.textContent);
    expect(positionHeadings).toEqual(["QB1", "Other1"]);
  });

  it("lays each position's players out in one column on phones and two columns from tablet width up", () => {
    render(<TeamRosterCard players={[player({ canonicalPlayerId: "1", position: "QB" })]} />);

    const quarterbackPlayerList = within(screen.getByRole("region", { name: /QB/ })).getByRole("list");
    expect(quarterbackPlayerList).toHaveClass("grid-cols-1", "sm:grid-cols-2");
  });

  it("tints each player row and its position heading with the player's position color", () => {
    render(<TeamRosterCard players={[player({ canonicalPlayerId: "102", name: "Bench RB", position: "RB", rosterSlot: null })]} />);

    const row = screen.getByTestId("roster-player-row");
    const colors = getPositionColorClasses("RB");
    expect(row).toHaveClass(colors.background, colors.border);
    expect(within(screen.getByRole("heading", { name: /RB/ })).getByText("RB")).toHaveClass(...colors.text.split(" "));
  });

  it("shows each player's NFL team abbreviation and their real bye week", () => {
    render(<TeamRosterCard players={[player({ canonicalPlayerId: "100", nflTeam: "KC", byeWeek: 5 })]} />);

    const row = screen.getByTestId("roster-player-row");
    expect(row).toHaveTextContent("KC");
    expect(row).toHaveTextContent("Bye 5");
  });

  it("omits the bye week entirely when it hasn't been backfilled yet, rather than showing a placeholder", () => {
    render(<TeamRosterCard players={[player({ canonicalPlayerId: "100", byeWeek: null })]} />);

    const row = screen.getByTestId("roster-player-row");
    expect(row).not.toHaveTextContent("Bye");
  });

  it("adds no padding of its own, so cards are as wide as on the Players page", () => {
    render(<TeamRosterCard players={[]} />);

    expect(screen.getByTestId("roster-card").className).not.toMatch(/\bp[xy]?-\d/);
  });

  it("shows a player headshot", () => {
    render(<TeamRosterCard players={[player({ canonicalPlayerId: "100" })]} />);

    expect(screen.getByTestId("player-headshot-image")).toHaveAttribute(
      "src",
      "https://sleepercdn.com/content/nfl/players/thumb/100.jpg",
    );
  });

  it("shows the player's position rank at the far left, before his photo, and his value at the end", () => {
    render(
      <TeamRosterCard
        players={[
          player({
            canonicalPlayerId: "100",
            position: "RB",
            projectedValue: 142.34,
            projectedPointsPerWeek: 20.3,
            positionRank: 3,
            positionTier: "elite",
          }),
        ]}
      />,
    );

    const valueBadge = screen.getByTestId("player-value-score");
    const rank = screen.getByTestId("player-rank");
    expect(valueBadge).toHaveTextContent(/^142\.3$/);
    // The rank is spelled out so the tier never relies on color alone.
    expect(rank).toHaveTextContent(/^RB ?#3$/);
    const card = screen.getByTestId("roster-player-row");
    expect(card.firstElementChild).toBe(rank);
    expect(rank.nextElementSibling?.querySelector("img") ?? rank.nextElementSibling).toHaveAttribute("src");
    expect(card.lastElementChild).toBe(valueBadge);
    // One value per row: no separate plain-text value next to the badge any more.
    expect(screen.queryByTestId("player-projected-value")).not.toBeInTheDocument();
  });

  it("names the flex slot a player is ranked in when the league has no slot for his own position", () => {
    render(
      <TeamRosterCard
        players={[
          player({
            canonicalPlayerId: "8339",
            position: "DB",
            projectedValue: 36,
            projectedPointsPerWeek: 12,
            positionRank: 10,
            positionTier: "replacement",
            positionRankGroup: "IDP_FLEX",
          }),
        ]}
      />,
    );

    const valueBadge = screen.getByTestId("player-value-score");
    expect(screen.getByTestId("player-rank")).toHaveTextContent(/^IDP flex ?#10$/);
    expect(valueBadge).toHaveAccessibleName(
      "Projected value 36.0, IDP flex rank 10, about waiver level at position, 12.0 points per week",
    );
  });

  it("colors each badge by the player's tier at their position, from blue (top 5) down to red", () => {
    const tiersBestToWorst = ["elite", "high", "starter", "replacement", "depth", "low"] as const;
    render(
      <TeamRosterCard
        players={tiersBestToWorst.map((positionTier, tierIndex) =>
          player({
            canonicalPlayerId: `tier-${tierIndex}`,
            projectedValue: 50 - tierIndex,
            projectedPointsPerWeek: 15 - tierIndex,
            positionRank: tierIndex * 10 + 1,
            positionTier,
          }),
        )}
      />,
    );

    const badgeColorClasses = screen
      .getAllByTestId("player-value-score")
      .map((valueBadge) => valueBadge.className.match(/bg-(blue|green|lime|yellow|orange|red)-\d+/)?.[1]);
    expect(badgeColorClasses).toEqual(["blue", "green", "lime", "yellow", "orange", "red"]);
  });

  it("describes the tier in words for screen readers, not just by color", () => {
    render(
      <TeamRosterCard
        players={[
          player({
            canonicalPlayerId: "100",
            position: "QB",
            projectedValue: 85.1,
            projectedPointsPerWeek: 28.4,
            positionRank: 2,
            positionTier: "elite",
          }),
        ]}
      />,
    );

    expect(screen.getByTestId("player-value-score")).toHaveAccessibleName(
      "Projected value 85.1, QB rank 2, top 5 at position, 28.4 points per week",
    );
  });

  it("labels a player below every ranked player as unranked, without a made-up rank", () => {
    render(
      <TeamRosterCard
        players={[
          player({
            canonicalPlayerId: "100",
            position: "WR",
            projectedValue: 9,
            projectedPointsPerWeek: 3,
            positionRank: null,
            positionTier: "low",
          }),
        ]}
      />,
    );

    const valueBadge = screen.getByTestId("player-value-score");
    expect(valueBadge).toHaveTextContent(/^9\.0$/);
    expect(screen.getByTestId("player-rank")).toHaveTextContent(/^Unranked$/);
    expect(valueBadge).toHaveAccessibleName("Projected value 9.0, unranked, bottom tier at position, 3.0 points per week");
    expect(valueBadge.className).toContain("bg-red");
  });

  it("keeps ranks and value badges in fixed-width columns, whatever the label", () => {
    const valued = { projectedValue: 60, projectedPointsPerWeek: 20 };
    render(
      <TeamRosterCard
        players={[
          player({ ...valued, canonicalPlayerId: "1", position: "QB", positionRank: 2, positionTier: "elite" }),
          player({
            ...valued,
            canonicalPlayerId: "2",
            position: "LB",
            positionRank: 10,
            positionTier: "elite",
            positionRankGroup: "IDP_FLEX",
          }),
          player({ ...valued, canonicalPlayerId: "3", position: "WR", positionRank: null, positionTier: "low" }),
          player({ ...valued, canonicalPlayerId: "4", position: "WR" }),
        ]}
      />,
    );

    const valueBadges = screen.getAllByTestId("player-value-score");
    expect(valueBadges).toHaveLength(4);
    for (const valueBadge of valueBadges) {
      expect(valueBadge).toHaveClass("w-12", "h-8");
    }
    // The player with no ranking yet keeps an empty column, so his photo lines up with the others.
    const ranks = screen.getAllByTestId("player-rank");
    expect(ranks).toHaveLength(4);
    expect(ranks.filter((rank) => rank.textContent === "")).toHaveLength(1);
    for (const rank of ranks) expect(rank).toHaveClass("w-10");
  });

  it("shows the value in a neutral, uncolored badge while the league's rankings are still being built", () => {
    render(
      <TeamRosterCard
        players={[player({ canonicalPlayerId: "100", projectedValue: 60, projectedPointsPerWeek: 20 })]}
      />,
    );

    const valueBadge = screen.getByTestId("player-value-score");
    expect(valueBadge).toHaveTextContent("60.0");
    expect(valueBadge.className).not.toMatch(/bg-(blue|green|lime|yellow|orange|red)-/);
  });

  it("shows the player's injury designation as a short badge when they have one", () => {
    render(<TeamRosterCard players={[player({ canonicalPlayerId: "100", injuryStatus: "Questionable" })]} />);

    expect(screen.getByTestId("player-injury-status")).toHaveTextContent("Q");
  });

  it("shows a full-length label for designations that aren't abbreviated, like Out and IR", () => {
    render(
      <TeamRosterCard
        players={[
          player({ canonicalPlayerId: "100", injuryStatus: "Out" }),
          player({ canonicalPlayerId: "101", injuryStatus: "IR" }),
        ]}
      />,
    );

    const badges = screen.getAllByTestId("player-injury-status");
    expect(badges[0]).toHaveTextContent("OUT");
    expect(badges[1]).toHaveTextContent("IR");
  });

  it("renders Out and IR badges as solid red and Questionable and Doubtful badges as solid yellow", () => {
    render(
      <TeamRosterCard
        players={[
          player({ canonicalPlayerId: "100", injuryStatus: "Out" }),
          player({ canonicalPlayerId: "101", injuryStatus: "Questionable" }),
        ]}
      />,
    );

    const [outBadge, questionableBadge] = screen.getAllByTestId("player-injury-status");
    expect(outBadge).toHaveClass("bg-red-600");
    expect(questionableBadge).toHaveClass("bg-yellow-400");
  });

  it("shows no injury badge for a healthy player", () => {
    render(<TeamRosterCard players={[player({ canonicalPlayerId: "100", injuryStatus: null })]} />);

    expect(screen.queryByTestId("player-injury-status")).not.toBeInTheDocument();
  });

  it("shows no value badge when the projected value isn't available, rather than a blank or fake one", () => {
    render(<TeamRosterCard players={[player({ canonicalPlayerId: "100", projectedValue: null })]} />);

    expect(screen.queryByTestId("player-value-score")).not.toBeInTheDocument();
  });

  it("uses the team logo, not a player headshot, for a DEF roster entry", () => {
    render(
      <TeamRosterCard
        players={[player({ canonicalPlayerId: "KC", name: "Kansas City Chiefs", position: "DEF", nflTeam: "KC", rosterSlot: "DEF" })]}
      />,
    );

    expect(screen.getByTestId("player-headshot-image")).toHaveAttribute(
      "src",
      "https://sleepercdn.com/images/team_logos/nfl/kc.png",
    );
  });

  it("falls back to the canonical player ID when a player hasn't been crosswalked yet", () => {
    render(<TeamRosterCard players={[player({ canonicalPlayerId: "999", name: null, position: null, nflTeam: null })]} />);

    expect(screen.getByText(/999/)).toBeInTheDocument();
  });

  it("never renders a border, so both My Team and other-team roster views look identical", () => {
    render(<TeamRosterCard players={[player({ canonicalPlayerId: "100" })]} />);

    expect(screen.getByTestId("roster-card")).not.toHaveClass("border");
  });
});
