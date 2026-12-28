import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { PlayerListTabNav } from "@/components/players/PlayerListTabNav";

const TABS = [
  { name: "ALL", label: "All", href: "/players" },
  { name: "IDP_FLEX", label: "IDP flex", href: "/players?position=IDP_FLEX" },
];

describe("PlayerListTabNav", () => {
  const scrollIntoViewMock = vi.fn();

  // jsdom doesn't implement scrollIntoView.
  beforeEach(() => {
    Element.prototype.scrollIntoView = scrollIntoViewMock;
  });
  afterEach(() => {
    scrollIntoViewMock.mockReset();
    // @ts-expect-error -- removing the stand-in added above
    delete Element.prototype.scrollIntoView;
  });

  it("keeps the tabs on one row that scrolls sideways instead of wrapping", () => {
    render(<PlayerListTabNav tabs={TABS} selectedTabName="ALL" />);

    const tabRow = screen.getByRole("navigation", { name: /positions/i });
    expect(tabRow).toHaveClass("overflow-x-auto");
    expect(tabRow).not.toHaveClass("flex-wrap");
  });

  it("scrolls the open tab into view, both on arrival and when another tab is opened", () => {
    const { rerender } = render(<PlayerListTabNav tabs={TABS} selectedTabName="IDP_FLEX" />);
    expect(scrollIntoViewMock.mock.contexts).toEqual([screen.getByRole("link", { name: "IDP flex" })]);

    rerender(<PlayerListTabNav tabs={TABS} selectedTabName="ALL" />);
    expect(scrollIntoViewMock.mock.contexts[1]).toBe(screen.getByRole("link", { name: "All" }));
  });
});
