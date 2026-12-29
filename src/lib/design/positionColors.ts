import { getLineupSlotDefinition, type LineupSlotName } from "@/lib/leagueSettings/lineupSlotRegistry";

export interface PositionColorClasses {
  background: string;
  /** A darker shade in light mode, where the bright one is too pale to read. */
  text: string;
  border: string;
  /** Solid-fill + hard-shadow hover classes for the square icon-button pattern (e.g. roster +/- controls). */
  hoverAccent: string;
  /** Hard-shadow-only hover class (no background fill) for cards that keep their tinted background at rest, e.g. trade player cards. */
  hoverShadow: string;
}

// Hover classes are written out fully per position (not string-built) so Tailwind's
// static scanner can actually discover and generate them — a template-built class
// name like `hover:bg-${color}-500` is invisible to Tailwind at build time.
const RESERVE_SLOT_COLORS: PositionColorClasses = {
  background: "bg-gray-500/15",
  text: "text-gray-800 dark:text-gray-400",
  border: "border-gray-500/40",
  hoverAccent: "hover:bg-gray-500 hover:text-background hover:shadow-[2px_2px_0_0_var(--color-gray-500)]",
  hoverShadow: "hover:shadow-[3px_3px_0_0_var(--color-gray-500)]",
};

// Keyed by every slot in the lineup slot registry, so adding a slot without a color won't compile.
const POSITION_COLORS: Record<LineupSlotName, PositionColorClasses> = {
  QB: {
    background: "bg-red-500/15",
    text: "text-red-800 dark:text-red-400",
    border: "border-red-500/40",
    hoverAccent: "hover:bg-red-500 hover:text-background hover:shadow-[2px_2px_0_0_var(--color-red-500)]",
    hoverShadow: "hover:shadow-[3px_3px_0_0_var(--color-red-500)]",
  },
  RB: {
    background: "bg-blue-500/15",
    text: "text-blue-800 dark:text-blue-400",
    border: "border-blue-500/40",
    hoverAccent: "hover:bg-blue-500 hover:text-background hover:shadow-[2px_2px_0_0_var(--color-blue-500)]",
    hoverShadow: "hover:shadow-[3px_3px_0_0_var(--color-blue-500)]",
  },
  WR: {
    background: "bg-green-500/15",
    text: "text-green-800 dark:text-green-400",
    border: "border-green-500/40",
    hoverAccent: "hover:bg-green-500 hover:text-background hover:shadow-[2px_2px_0_0_var(--color-green-500)]",
    hoverShadow: "hover:shadow-[3px_3px_0_0_var(--color-green-500)]",
  },
  TE: {
    background: "bg-amber-500/15",
    text: "text-amber-800 dark:text-amber-400",
    border: "border-amber-500/40",
    hoverAccent: "hover:bg-amber-500 hover:text-background hover:shadow-[2px_2px_0_0_var(--color-amber-500)]",
    hoverShadow: "hover:shadow-[3px_3px_0_0_var(--color-amber-500)]",
  },
  K: {
    background: "bg-purple-500/15",
    text: "text-purple-800 dark:text-purple-400",
    border: "border-purple-500/40",
    hoverAccent: "hover:bg-purple-500 hover:text-background hover:shadow-[2px_2px_0_0_var(--color-purple-500)]",
    hoverShadow: "hover:shadow-[3px_3px_0_0_var(--color-purple-500)]",
  },
  DEF: {
    background: "bg-indigo-500/15",
    text: "text-indigo-800 dark:text-indigo-400",
    border: "border-indigo-500/40",
    hoverAccent: "hover:bg-indigo-500 hover:text-background hover:shadow-[2px_2px_0_0_var(--color-indigo-500)]",
    hoverShadow: "hover:shadow-[3px_3px_0_0_var(--color-indigo-500)]",
  },
  WRRB_FLEX: {
    background: "bg-sky-500/15",
    text: "text-sky-800 dark:text-sky-400",
    border: "border-sky-500/40",
    hoverAccent: "hover:bg-sky-500 hover:text-background hover:shadow-[2px_2px_0_0_var(--color-sky-500)]",
    hoverShadow: "hover:shadow-[3px_3px_0_0_var(--color-sky-500)]",
  },
  REC_FLEX: {
    background: "bg-emerald-500/15",
    text: "text-emerald-800 dark:text-emerald-400",
    border: "border-emerald-500/40",
    hoverAccent: "hover:bg-emerald-500 hover:text-background hover:shadow-[2px_2px_0_0_var(--color-emerald-500)]",
    hoverShadow: "hover:shadow-[3px_3px_0_0_var(--color-emerald-500)]",
  },
  FLEX: {
    background: "bg-teal-500/15",
    text: "text-teal-800 dark:text-teal-400",
    border: "border-teal-500/40",
    hoverAccent: "hover:bg-teal-500 hover:text-background hover:shadow-[2px_2px_0_0_var(--color-teal-500)]",
    hoverShadow: "hover:shadow-[3px_3px_0_0_var(--color-teal-500)]",
  },
  SUPER_FLEX: {
    background: "bg-orange-500/15",
    text: "text-orange-800 dark:text-orange-400",
    border: "border-orange-500/40",
    hoverAccent: "hover:bg-orange-500 hover:text-background hover:shadow-[2px_2px_0_0_var(--color-orange-500)]",
    hoverShadow: "hover:shadow-[3px_3px_0_0_var(--color-orange-500)]",
  },
  DL: {
    background: "bg-cyan-500/15",
    text: "text-cyan-800 dark:text-cyan-400",
    border: "border-cyan-500/40",
    hoverAccent: "hover:bg-cyan-500 hover:text-background hover:shadow-[2px_2px_0_0_var(--color-cyan-500)]",
    hoverShadow: "hover:shadow-[3px_3px_0_0_var(--color-cyan-500)]",
  },
  LB: {
    background: "bg-fuchsia-500/15",
    text: "text-fuchsia-800 dark:text-fuchsia-400",
    border: "border-fuchsia-500/40",
    hoverAccent: "hover:bg-fuchsia-500 hover:text-background hover:shadow-[2px_2px_0_0_var(--color-fuchsia-500)]",
    hoverShadow: "hover:shadow-[3px_3px_0_0_var(--color-fuchsia-500)]",
  },
  DB: {
    background: "bg-lime-500/15",
    text: "text-lime-800 dark:text-lime-400",
    border: "border-lime-500/40",
    hoverAccent: "hover:bg-lime-500 hover:text-background hover:shadow-[2px_2px_0_0_var(--color-lime-500)]",
    hoverShadow: "hover:shadow-[3px_3px_0_0_var(--color-lime-500)]",
  },
  IDP_FLEX: {
    background: "bg-rose-500/15",
    text: "text-rose-800 dark:text-rose-400",
    border: "border-rose-500/40",
    hoverAccent: "hover:bg-rose-500 hover:text-background hover:shadow-[2px_2px_0_0_var(--color-rose-500)]",
    hoverShadow: "hover:shadow-[3px_3px_0_0_var(--color-rose-500)]",
  },
  BENCH: RESERVE_SLOT_COLORS,
  IR: RESERVE_SLOT_COLORS,
  TAXI: RESERVE_SLOT_COLORS,
};

const DEFAULT_COLOR_CLASSES: PositionColorClasses = {
  background: "bg-card-border/10",
  text: "text-muted-text",
  border: "border-card-border/30",
  hoverAccent: "hover:bg-card-border hover:text-background hover:shadow-[2px_2px_0_0_var(--color-card-border)]",
  hoverShadow: "hover:shadow-[3px_3px_0_0_var(--color-card-border)]",
};

export function getPositionColorClasses(position: string | null): PositionColorClasses {
  if (!position) return DEFAULT_COLOR_CLASSES;
  const lineupSlot = getLineupSlotDefinition(position);
  return lineupSlot ? POSITION_COLORS[lineupSlot.name] : DEFAULT_COLOR_CLASSES;
}
