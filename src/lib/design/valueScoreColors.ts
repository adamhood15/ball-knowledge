export interface ValueScoreColorClasses {
  background: string;
  text: string;
  border: string;
}

// Thresholds are projected fantasy points per week, not the rest-of-season total: the total
// shrinks as weeks run out, while a weekly rate means the same thing all season. 15+ is roughly
// an every-week starter, under 8 is roughly bench depth.
const HIGH_POINTS_PER_WEEK_THRESHOLD = 15;
const MEDIUM_POINTS_PER_WEEK_THRESHOLD = 8;

const HIGH: ValueScoreColorClasses = {
  background: "bg-green-500/15",
  text: "text-green-400",
  border: "border-green-500/40",
};

const MEDIUM: ValueScoreColorClasses = {
  background: "bg-yellow-500/15",
  text: "text-yellow-400",
  border: "border-yellow-500/40",
};

const LOW: ValueScoreColorClasses = {
  background: "bg-red-500/15",
  text: "text-red-400",
  border: "border-red-500/40",
};

export function getProjectedValueColorClasses(projectedPointsPerWeek: number): ValueScoreColorClasses {
  if (projectedPointsPerWeek >= HIGH_POINTS_PER_WEEK_THRESHOLD) return HIGH;
  if (projectedPointsPerWeek >= MEDIUM_POINTS_PER_WEEK_THRESHOLD) return MEDIUM;
  return LOW;
}
