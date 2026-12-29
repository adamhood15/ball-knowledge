import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { ScoringSettingsTable } from "@/components/leagues/ScoringSettingsTable";

describe("ScoringSettingsTable", () => {
  it("groups stats by category with human-readable labels, in category order", () => {
    render(<ScoringSettingsTable scoringSettings={{ rec: 0.5, pass_td: 4, sack: 1 }} />);

    const headings = screen.getAllByRole("heading").map((h) => h.textContent);
    expect(headings).toEqual(["Passing", "Receiving", "Team Defense"]);
    expect(screen.getByText("Reception")).toBeInTheDocument();
    expect(screen.getByText("Passing Touchdown")).toBeInTheDocument();
  });

  it("rounds point values to hide floating-point noise", () => {
    render(<ScoringSettingsTable scoringSettings={{ pass_yd: 0.03999999910593033 }} />);

    expect(screen.getByText("0.04")).toBeInTheDocument();
  });

  it("keeps a per-yard rule exact instead of rounding it to a different rule", () => {
    render(<ScoringSettingsTable scoringSettings={{ pass_yd: 0.067 }} />);

    expect(screen.getByText("0.067")).toBeInTheDocument();
  });

  it("leaves out rules worth nothing, and headings with no rules left", () => {
    render(<ScoringSettingsTable scoringSettings={{ rec: 1, rec_fd: 0, sack: 0 }} />);

    expect(screen.getByText("Reception")).toBeInTheDocument();
    expect(screen.queryByText("Receiving First Down")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Team Defense" })).not.toBeInTheDocument();
  });

  it("says so when the league has no scoring rules, rather than showing nothing", () => {
    render(<ScoringSettingsTable scoringSettings={{}} />);

    expect(screen.getByText("No scoring rules found for this league.")).toBeInTheDocument();
  });

  it("has no editable inputs — it's read-only", () => {
    render(<ScoringSettingsTable scoringSettings={{ rec: 1 }} />);

    expect(screen.queryByRole("spinbutton")).not.toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });
});
