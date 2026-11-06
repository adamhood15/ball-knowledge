import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { LeaguePlatformIcon } from "@/components/leagues/LeaguePlatformIcon";

describe("LeaguePlatformIcon", () => {
  it("shows the Sleeper icon for a SLEEPER league", () => {
    render(<LeaguePlatformIcon platform="SLEEPER" />);
    expect(document.querySelector("svg")).toBeInTheDocument();
  });

  it("shows a distinct icon for a SLEEPER league vs any other platform", () => {
    const { container: sleeperContainer } = render(<LeaguePlatformIcon platform="SLEEPER" />);
    const { container: otherContainer } = render(<LeaguePlatformIcon platform="ESPN" />);

    expect(sleeperContainer.querySelector("svg")?.innerHTML).not.toBe(
      otherContainer.querySelector("svg")?.innerHTML,
    );
  });
});
