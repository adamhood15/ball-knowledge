import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { RosterConstructionTable } from "@/components/leagues/RosterConstructionTable";

function renderedRowTexts(): (string | null)[] {
  return screen.getAllByRole("row").map((row) => row.textContent);
}

const STANDARD_ROSTER_CONSTRUCTION = { QB: 1, RB: 2, WR: 2, TE: 1, FLEX: 1, BENCH: 4 };

describe("RosterConstructionTable", () => {
  it("shows each slot and its count for a standard roster with a flex", () => {
    render(<RosterConstructionTable rosterConstruction={STANDARD_ROSTER_CONSTRUCTION} />);

    expect(renderedRowTexts()).toEqual(["QB1", "RB2", "WR2", "TE1", "Flex1", "Bench4"]);
  });

  it("shows a superflex slot alongside the standard roster's flex", () => {
    render(<RosterConstructionTable rosterConstruction={{ ...STANDARD_ROSTER_CONSTRUCTION, SUPER_FLEX: 1 }} />);

    expect(renderedRowTexts()).toEqual(["QB1", "RB2", "WR2", "TE1", "Flex1", "Superflex1", "Bench4"]);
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
