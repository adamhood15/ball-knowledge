import {
  groupAndLabelScoringSettings,
  type ScoringStatCategory,
} from "@/lib/providers/league/sleeper/scoringStatLabels";

const CATEGORY_HEADINGS: Record<ScoringStatCategory, string> = {
  passing: "Passing",
  rushing: "Rushing",
  receiving: "Receiving",
  defense: "Team Defense",
  individualDefense: "Individual Defenders",
  specialTeams: "Special Teams",
  other: "Other",
};

// Sleeper's raw point values sometimes carry floating-point noise (e.g. 0.03999999910593033
// for a quarter-cent-per-yard rule), so round for display. Three decimals keep real rules exact, such as 0.067 per passing yard.
function roundForDisplay(points: number): number {
  return Math.round(points * 1000) / 1000;
}

export function ScoringSettingsTable({ scoringSettings }: { scoringSettings: Record<string, number> }) {
  // Platforms list every rule they support, most of them worth nothing in any one league.
  const rulesWorthPoints = Object.fromEntries(
    Object.entries(scoringSettings).filter(([, points]) => roundForDisplay(points) !== 0),
  );
  const groups = groupAndLabelScoringSettings(rulesWorthPoints);

  if (groups.length === 0) {
    return <p className="text-sm text-muted-text">No scoring rules found for this league.</p>;
  }

  return (
    <div className="flex flex-col gap-6">
      {groups.map((group) => (
        <div key={group.category} className="flex flex-col gap-2">
          <h3 className="font-display text-base text-body-text">{CATEGORY_HEADINGS[group.category]}</h3>
          <table className="w-full text-sm text-body-text">
            <tbody>
              {group.stats.map((stat) => (
                <tr key={stat.statKey} className="border-b border-card-border/10">
                  <td className="py-1">{stat.label}</td>
                  <td className="py-1 text-right">{roundForDisplay(stat.points)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
}
