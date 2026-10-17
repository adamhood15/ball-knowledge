import { afterEach, describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";

const usePathnameMock = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ usePathname: usePathnameMock }));

const { useSyncedLeagues } = await import("@/lib/leagues/useSyncedLeagues");

const LEAGUES = [
  {
    id: "league-1",
    name: "League of Ordinary Gentlemen",
    platform: "SLEEPER",
    mode: "DYNASTY",
    myTeam: { name: "Gronk Squad", avatarUrl: "https://sleepercdn.com/avatars/abc" },
  },
  { id: "league-2", name: "Redraft Rumble", platform: "SLEEPER", mode: "REDRAFT", myTeam: null },
];

function mockLeaguesFetch(leagues: typeof LEAGUES) {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ leagues }) }));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useSyncedLeagues", () => {
  it("fetches and returns the signed-in user's synced leagues", async () => {
    usePathnameMock.mockReturnValue("/dashboard");
    mockLeaguesFetch(LEAGUES);

    const { result } = renderHook(() => useSyncedLeagues());

    await waitFor(() => expect(result.current.leagues).toHaveLength(2));
    expect(result.current.leagues[0].name).toBe("League of Ordinary Gentlemen");
  });

  it("derives currentLeagueId from a /leagues/:id pathname", async () => {
    usePathnameMock.mockReturnValue("/leagues/league-1/teams");
    mockLeaguesFetch(LEAGUES);

    const { result } = renderHook(() => useSyncedLeagues());

    expect(result.current.currentLeagueId).toBe("league-1");
  });

  it("has no currentLeagueId outside a league route", async () => {
    usePathnameMock.mockReturnValue("/dashboard");
    mockLeaguesFetch(LEAGUES);

    const { result } = renderHook(() => useSyncedLeagues());

    expect(result.current.currentLeagueId).toBeUndefined();
  });

  it("starts with an empty leagues array before the fetch resolves", () => {
    usePathnameMock.mockReturnValue("/dashboard");
    mockLeaguesFetch(LEAGUES);

    const { result } = renderHook(() => useSyncedLeagues());

    expect(result.current.leagues).toEqual([]);
  });
});
