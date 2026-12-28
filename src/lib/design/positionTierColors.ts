import type { PositionTier } from "@/lib/valuation/positionTiers/positionTier";

/**
 * Value-badge colors by a player's tier at their position (see design.md, "Value tier colors").
 * Solid fills, like the injury badges, so each reads the same in light and dark mode — Tailwind's
 * palette classes don't follow the app's color-scheme tokens. Every text/fill pair was checked
 * against Tailwind 4's actual color values for WCAG AA small text (>= 4.5:1): blue-600/white 5.26,
 * green-700/white 4.94, lime-400/black 13.68, yellow-300/black 15.88, orange-500/black 7.26,
 * red-600/white 4.76. Written out in full so Tailwind's static scanner generates every class.
 */
export const POSITION_TIER_BADGE_CLASSES: Record<PositionTier, string> = {
  elite: "bg-blue-600 text-white border-blue-600",
  high: "bg-green-700 text-white border-green-700",
  starter: "bg-lime-400 text-black border-lime-400",
  replacement: "bg-yellow-300 text-black border-yellow-300",
  depth: "bg-orange-500 text-black border-orange-500",
  low: "bg-red-600 text-white border-red-600",
};

/** The neutral static-box treatment, for a value shown before the league's rankings exist. */
export const UNTIERED_BADGE_CLASSES = "bg-transparent text-body-text border-muted-text/30";

/** Plain-language tier names, so meaning never depends on color alone (roadmap.md section 3). */
export const POSITION_TIER_DESCRIPTIONS: Record<PositionTier, string> = {
  elite: "top 5 at position",
  high: "near the top at position",
  starter: "starter at position",
  replacement: "about waiver level at position",
  depth: "bench depth at position",
  low: "bottom tier at position",
};
