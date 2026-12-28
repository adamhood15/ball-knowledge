import { afterEach, describe, expect, it, vi } from "vitest";
import { LINEUP_SLOTS } from "@/lib/leagueSettings/lineupSlotRegistry";
import { translatePlatformLineupSlots } from "@/lib/providers/league/sleeper/lineupSlots";

describe("translatePlatformLineupSlots", () => {
  afterEach(() => vi.restoreAllMocks());

  it("translates Sleeper's bench name and keeps the order and repeats of every slot", () => {
    expect(translatePlatformLineupSlots(["QB", "RB", "RB", "SUPER_FLEX", "BN", "BN"])).toEqual([
      "QB",
      "RB",
      "RB",
      "SUPER_FLEX",
      "BENCH",
      "BENCH",
    ]);
  });

  it("knows every slot in the registry, without a warning", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const slotNames = LINEUP_SLOTS.map((lineupSlot) => lineupSlot.name);

    expect(translatePlatformLineupSlots(slotNames)).toEqual(slotNames);
    expect(warn).not.toHaveBeenCalled();
  });

  it("keeps an unknown slot under its own name and logs it once, instead of guessing", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    expect(translatePlatformLineupSlots(["QB", "MYSTERY_FLEX", "MYSTERY_FLEX"])).toEqual([
      "QB",
      "MYSTERY_FLEX",
      "MYSTERY_FLEX",
    ]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("MYSTERY_FLEX"));
  });
});
