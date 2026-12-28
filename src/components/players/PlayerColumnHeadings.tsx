import { PLAYER_RANK_COLUMN_WIDTH, PLAYER_VALUE_COLUMN_WIDTH } from "@/components/leagues/PlayerCard";
import { lineupSlotLabel } from "@/lib/leagueSettings/lineupSlotRegistry";
import { ALL_PLAYERS_LIST } from "@/lib/valuation/positionTiers/leaguePositionRankings";

function HeadingsForOneColumnOfCards({ rankHeading, className = "" }: { rankHeading: string; className?: string }) {
  return (
    // Same padding, border and gaps as a player card, so each heading sits over its column.
    <div
      data-testid="player-column-headings"
      className={`flex items-end gap-2 border-x-2 border-transparent px-2 text-[10px] leading-tight font-medium text-muted-text ${className}`}
    >
      <span className={`${PLAYER_RANK_COLUMN_WIDTH} flex-shrink-0 text-center`}>{rankHeading}</span>
      <span className="min-w-0 flex-1">Player</span>
      <span className={`${PLAYER_VALUE_COLUMN_WIDTH} flex-shrink-0 text-center`}>Value rating</span>
    </div>
  );
}

/**
 * What each column of the player cards below shows. Hidden from screen readers, since every card's
 * own description already spells out its rank and value.
 */
export function PlayerColumnHeadings({ tabName }: { tabName: string }) {
  const rankHeading = tabName === ALL_PLAYERS_LIST ? "Position rank" : `${lineupSlotLabel(tabName)} rank`;
  return (
    <div aria-hidden="true" className="grid grid-cols-1 gap-2 pb-2 sm:grid-cols-2">
      <HeadingsForOneColumnOfCards rankHeading={rankHeading} />
      {/* The cards sit two across on wider screens, so the second column gets its own headings. */}
      <HeadingsForOneColumnOfCards rankHeading={rankHeading} className="hidden sm:flex" />
    </div>
  );
}
