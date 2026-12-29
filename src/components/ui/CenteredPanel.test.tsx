import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CenteredPanel } from "@/components/ui/CenteredPanel";

describe("CenteredPanel", () => {
  it("is a square-cornered static box with the hard neutral shadow", () => {
    render(<CenteredPanel>Check your email</CenteredPanel>);

    expect(screen.getByText("Check your email")).toHaveClass(
      "rounded-none",
      "border-2",
      "border-muted-text/30",
      "shadow-[4px_4px_0_0_var(--color-neutral-shadow)]",
    );
  });
});
