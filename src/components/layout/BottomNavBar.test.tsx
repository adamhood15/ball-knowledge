import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

const usePathnameMock = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ usePathname: usePathnameMock }));

const { BottomNavBar } = await import("@/components/layout/BottomNavBar");

// LeagueSwitcher (the "Leagues" tab) fetches its own league list on mount; its
// behavior is covered by LeagueSwitcher.test.tsx. Stub fetch here so the Trade/
// Account tests below don't depend on a real network call.
beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ leagues: [] }) }));
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("BottomNavBar", () => {
  it("links the Trade button to the new trade entry page", () => {
    usePathnameMock.mockReturnValue("/dashboard");

    render(<BottomNavBar />);

    expect(screen.getByTestId("nav-trade")).toHaveAttribute("href", "/trade/new");
  });

  it("links Account to the account page", () => {
    usePathnameMock.mockReturnValue("/dashboard");

    render(<BottomNavBar />);

    expect(screen.getByTestId("nav-account")).toHaveAttribute("href", "/account");
  });

  it("highlights Account as active on the account page", () => {
    usePathnameMock.mockReturnValue("/account");

    render(<BottomNavBar />);

    expect(screen.getByTestId("nav-account")).toHaveClass("text-secondary-accent");
  });
});
