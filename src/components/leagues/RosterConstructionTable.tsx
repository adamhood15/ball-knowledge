import { compareLineupSlots, lineupSlotLabel } from "@/lib/leagueSettings/lineupSlotRegistry";

export function RosterConstructionTable({ rosterConstruction }: { rosterConstruction: Record<string, number> }) {
  return (
    <table className="w-full text-sm text-body-text">
      <tbody>
        {Object.keys(rosterConstruction)
          .sort(compareLineupSlots)
          .map((slotName) => (
            <tr key={slotName} className="border-b border-card-border/10">
              <td className="py-1">{lineupSlotLabel(slotName)}</td>
              <td className="py-1 text-right">{rosterConstruction[slotName]}</td>
            </tr>
          ))}
      </tbody>
    </table>
  );
}
