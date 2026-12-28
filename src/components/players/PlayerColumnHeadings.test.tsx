import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { PlayerColumnHeadings } from "@/components/players/PlayerColumnHeadings";

describe("PlayerColumnHeadings", () => {
  it.each([
    ["FLEX", "Flex rank"],
    ["TE", "TE rank"],
    ["ALL", "Position rank"],
  ])("heads the columns with the rank, the player and the value rating on the %s tab", (tabName, rankHeading) => {
    render(<PlayerColumnHeadings tabName={tabName} />);

    const [columnHeadings] = screen.getAllByTestId("player-column-headings");
    expect([...columnHeadings!.children].map((heading) => heading.textContent)).toEqual([
      rankHeading,
      "Player",
      "Value rating",
    ]);
  });
});
