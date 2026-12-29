import { describe, expect, it } from "vitest";
import { getPositionColorClasses } from "@/lib/design/positionColors";
import { FANTASY_POSITIONS, FLEX_LINEUP_SLOTS } from "@/lib/leagueSettings/lineupSlotRegistry";

describe("getPositionColorClasses", () => {
  it("gives each core position a distinct color", () => {
    const positions = ["QB", "RB", "WR", "TE", "K", "DEF"];
    const colorSets = positions.map((position) => getPositionColorClasses(position));

    const uniqueTextColors = new Set(colorSets.map((colors) => colors.text));
    expect(uniqueTextColors.size).toBe(positions.length);
  });

  it("gives FLEX, SUPER_FLEX, and BENCH their own distinct colors too, not the neutral fallback", () => {
    const slots = ["QB", "RB", "WR", "TE", "K", "DEF", "FLEX", "SUPER_FLEX", "BENCH"];
    const colorSets = slots.map((slot) => getPositionColorClasses(slot));

    const uniqueTextColors = new Set(colorSets.map((colors) => colors.text));
    expect(uniqueTextColors.size).toBe(slots.length);
    for (const colors of colorSets.slice(6)) {
      expect(colors.text).not.toBe("text-muted-text");
    }
  });

  it("gives the individual defensive positions and IDP_FLEX their own colors, distinct from every other slot", () => {
    const slots = ["QB", "RB", "WR", "TE", "K", "DEF", "FLEX", "SUPER_FLEX", "BENCH", "DL", "LB", "DB", "IDP_FLEX"];
    const uniqueTextColors = new Set(slots.map((slot) => getPositionColorClasses(slot).text));

    expect(uniqueTextColors.size).toBe(slots.length);
  });

  it("gives every flex slot type its own color, distinct from every position", () => {
    const slots = [...FANTASY_POSITIONS, ...FLEX_LINEUP_SLOTS.map((flexSlot) => flexSlot.name)];
    const uniqueTextColors = new Set(slots.map((slot) => getPositionColorClasses(slot).text));

    expect(uniqueTextColors.size).toBe(slots.length);
  });

  it("darkens every slot's text in light mode, where the bright shades are too pale to read", () => {
    const slots = [...FANTASY_POSITIONS, ...FLEX_LINEUP_SLOTS.map((flexSlot) => flexSlot.name), "BENCH"];

    for (const slot of slots) {
      expect(getPositionColorClasses(slot).text).toMatch(/^text-([a-z]+)-800 dark:text-\1-400$/);
    }
  });

  it("falls back to a neutral color for an unknown or null position", () => {
    const unknown = getPositionColorClasses("LS");
    const nullPosition = getPositionColorClasses(null);

    expect(unknown).toEqual(nullPosition);
  });

  it("gives each position a distinct hover-accent class for the square icon-button pattern", () => {
    const slots = ["QB", "RB", "WR", "TE", "K", "DEF", "FLEX", "SUPER_FLEX", "BENCH"];
    const hoverAccents = slots.map((slot) => getPositionColorClasses(slot).hoverAccent);

    expect(new Set(hoverAccents).size).toBe(slots.length);
    for (const hoverAccent of hoverAccents) {
      expect(hoverAccent).toContain("hover:");
    }
  });

  it("gives each position a distinct hover-shadow class that doesn't fill the background, for player select cards", () => {
    const slots = ["QB", "RB", "WR", "TE", "K", "DEF", "FLEX", "SUPER_FLEX", "BENCH"];
    const hoverShadows = slots.map((slot) => getPositionColorClasses(slot).hoverShadow);

    expect(new Set(hoverShadows).size).toBe(slots.length);
    for (const hoverShadow of hoverShadows) {
      expect(hoverShadow).toContain("hover:shadow-");
      expect(hoverShadow).not.toContain("hover:bg-");
    }
  });
});
