import { describe, expect, it } from "vitest";
import {
  getPositionTierForRank,
  lowestNumberedRank,
} from "@/lib/valuation/positionTiers/positionTier";

describe("getPositionTierForRank", () => {
  // 12 starters at the position (e.g. QB in a 12-team 1-QB league).
  const starterCount = 12;

  it("puts the top 5 at a position in the elite (blue) tier", () => {
    expect(getPositionTierForRank(1, starterCount)).toBe("elite");
    expect(getPositionTierForRank(5, starterCount)).toBe("elite");
  });

  it("puts ranks 6 through two-thirds of the league's starters in the high (dark green) tier", () => {
    expect(getPositionTierForRank(6, starterCount)).toBe("high");
    expect(getPositionTierForRank(8, starterCount)).toBe("high");
  });

  it("puts the rest of the starters in the starter (light green) tier", () => {
    expect(getPositionTierForRank(9, starterCount)).toBe("starter");
    expect(getPositionTierForRank(12, starterCount)).toBe("starter");
  });

  it("puts players just past the starters, up to 1.5x, in the replacement (yellow) tier", () => {
    expect(getPositionTierForRank(13, starterCount)).toBe("replacement");
    expect(getPositionTierForRank(18, starterCount)).toBe("replacement");
  });

  it("puts players up to 2x the starters in the depth (orange) tier", () => {
    expect(getPositionTierForRank(19, starterCount)).toBe("depth");
    expect(getPositionTierForRank(24, starterCount)).toBe("depth");
  });

  it("puts everyone beyond 2x the starters in the low (red) tier", () => {
    expect(getPositionTierForRank(25, starterCount)).toBe("low");
    expect(getPositionTierForRank(200, starterCount)).toBe("low");
  });

  it("scales the tiers with a position's starter count (34 RBs start in a 2-FLEX league)", () => {
    expect(getPositionTierForRank(22, 34)).toBe("high");
    expect(getPositionTierForRank(23, 34)).toBe("starter");
    expect(getPositionTierForRank(34, 34)).toBe("starter");
    expect(getPositionTierForRank(51, 34)).toBe("replacement");
    expect(getPositionTierForRank(68, 34)).toBe("depth");
    expect(getPositionTierForRank(69, 34)).toBe("low");
  });

  it("returns no tier for a position the league doesn't start at all", () => {
    expect(getPositionTierForRank(1, 0)).toBeNull();
  });
});

describe("lowestNumberedRank", () => {
  it("numbers players down to 3x the starter count, a third deeper than where red begins (2x)", () => {
    expect(lowestNumberedRank(12)).toBe(36);
    expect(lowestNumberedRank(34)).toBe(102);
  });

  it("always covers at least the top 5, so the elite tier is exact even for tiny leagues", () => {
    // 1 starter x3 would be only 3.
    expect(lowestNumberedRank(1)).toBe(5);
  });
});
