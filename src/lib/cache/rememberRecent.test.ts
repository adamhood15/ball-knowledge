import { describe, expect, it, vi } from "vitest";
import { createRecentResults } from "@/lib/cache/rememberRecent";

describe("createRecentResults", () => {
  function setUp() {
    let now = 0;
    const recentResults = createRecentResults<string>({ rememberForMs: 1000, now: () => now });
    return { recentResults, passTime: (ms: number) => (now += ms) };
  }

  it("shares one load between everyone asking at the same time, and for a while after", async () => {
    const { recentResults, passTime } = setUp();
    const load = vi.fn(async () => "week 17");

    await Promise.all([recentResults.get("week", load), recentResults.get("week", load)]);
    passTime(999);

    expect(await recentResults.get("week", load)).toBe("week 17");
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("loads again once the result is too old, and keeps keys apart", async () => {
    const { recentResults, passTime } = setUp();
    const load = vi.fn(async () => "result");
    await recentResults.get("a", load);
    await recentResults.get("b", load);
    passTime(1000);
    await recentResults.get("a", load);

    expect(load).toHaveBeenCalledTimes(3);
  });

  it("doesn't remember a failure", async () => {
    const { recentResults } = setUp();
    await expect(recentResults.get("a", async () => Promise.reject(new Error("down")))).rejects.toThrow("down");

    expect(await recentResults.get("a", async () => "recovered")).toBe("recovered");
  });
});
