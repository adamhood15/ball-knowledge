import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { RosterConstructionTable } from "@/components/leagues/RosterConstructionTable";

function renderedRowTexts(): (string | null)[] {
  return screen.getAllByRole("row").map((row) => row.textContent);
}

describe("RosterConstructionTable", () => {
  it("shows each slot and its count", () => {
    render(<RosterConstructionTable rosterConstruction={{ QB: 1, RB: 2, BENCH: 6 }} />);

    expect(renderedRowTexts()).toEqual(["QB1", "RB2", "Bench6"]);
  });

  it("lists slots in lineup order with readable names, whatever order the league stored them in", () => {
    render(
      <RosterConstructionTable
        rosterConstruction={{ BENCH: 6, IDP_FLEX: 1, SUPER_FLEX: 1, FLEX: 2, WR: 3, TE: 1, QB: 1 }}
      />,
    );

    expect(renderedRowTexts()).toEqual(["QB1", "WR3", "TE1", "Flex2", "Superflex1", "IDP flex1", "Bench6"]);
  });

  it("still shows a slot the app doesn't recognize, under its raw name", () => {
    render(<RosterConstructionTable rosterConstruction={{ BENCH: 6, MYSTERY_FLEX: 1, QB: 1 }} />);

    expect(renderedRowTexts()).toEqual(["QB1", "MYSTERY_FLEX1", "Bench6"]);
  });

  it("has no editable inputs or add/remove controls — it's read-only", () => {
    render(<RosterConstructionTable rosterConstruction={{ QB: 1 }} />);

    expect(screen.queryByRole("spinbutton")).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
