import { PlayerHeadshot } from "@/components/leagues/PlayerHeadshot";
import type { TeamRosterPlayer } from "@/components/leagues/TeamRosterCard";
import { getPositionColorClasses } from "@/lib/design/positionColors";
import {
  POSITION_TIER_BADGE_CLASSES,
  POSITION_TIER_DESCRIPTIONS,
  UNTIERED_BADGE_CLASSES,
} from "@/lib/design/positionTierColors";
import { injuryStatusBadgeLabel } from "@/lib/injuries/injuryStatusBadgeLabel";
import { injuryStatusBadgeClasses } from "@/lib/injuries/injuryStatusBadgeStyle";
import { lineupSlotLabel } from "@/lib/leagueSettings/lineupSlotRegistry";
import { playerImageUrl } from "@/lib/providers/league/sleeper/playerImageUrl";

/** Shared with the Players page headings, so they line up with the columns. */
export const PLAYER_RANK_COLUMN_WIDTH = "w-10";
export const PLAYER_VALUE_COLUMN_WIDTH = "w-12";

/**
 * The list the player was ranked in (e.g. "IDP flex" for a flex-only defender) and his rank there.
 * The rank is null for a player below every numbered rank, who is called unranked rather than given
 * an invented number. The whole result is null until the league is ranked.
 */
function getPlayerRanking({
  position,
  positionRank,
  positionTier,
  positionRankGroup,
}: TeamRosterPlayer): { groupName: string | null; rank: number | null } | null {
  if (!positionTier) return null;
  const groupName = positionRankGroup ? lineupSlotLabel(positionRankGroup) : position;
  return { groupName, rank: groupName === null ? null : positionRank };
}

/**
 * The first column of a card. Always takes up its space, so photos line up even when a player has
 * no rank. Hidden from screen readers because the value badge's description includes the rank.
 */
function PlayerRank({ player, showRankingGroup }: { player: TeamRosterPlayer; showRankingGroup: boolean }) {
  const ranking = getPlayerRanking(player);
  return (
    <span
      data-testid="player-rank"
      aria-hidden="true"
      className={`flex ${PLAYER_RANK_COLUMN_WIDTH} flex-shrink-0 flex-col items-center text-center text-[10px] leading-tight text-muted-text tabular-nums`}
    >
      {ranking?.rank != null ? (
        <>
          {showRankingGroup ? <span>{ranking.groupName} </span> : null}
          <span className="text-sm font-semibold text-body-text">#{ranking.rank}</span>
        </>
      ) : null}
      {ranking && ranking.rank === null ? "Unranked" : null}
    </span>
  );
}

function ProjectedValueBadge({
  player,
  projectedValue,
  projectedPointsPerWeek,
}: {
  player: TeamRosterPlayer;
  projectedValue: number;
  projectedPointsPerWeek: number;
}) {
  const { positionTier } = player;
  const badgeColorClasses = positionTier ? POSITION_TIER_BADGE_CLASSES[positionTier] : UNTIERED_BADGE_CLASSES;
  const ranking = getPlayerRanking(player);
  const rankingDescription = ranking?.rank != null ? `${ranking.groupName} rank ${ranking.rank}` : "unranked";
  const accessibleDescription = [
    `Projected value ${projectedValue.toFixed(1)}`,
    ranking ? rankingDescription : null,
    positionTier ? POSITION_TIER_DESCRIPTIONS[positionTier] : null,
    `${projectedPointsPerWeek.toFixed(1)} points per week`,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <span
      data-testid="player-value-score"
      role="img"
      aria-label={accessibleDescription}
      title={accessibleDescription}
      className={`flex h-8 ${PLAYER_VALUE_COLUMN_WIDTH} flex-shrink-0 items-center justify-center rounded-none border text-sm font-semibold tabular-nums shadow-[2px_2px_0_0_var(--color-neutral-shadow)] ${badgeColorClasses}`}
    >
      {projectedValue.toFixed(1)}
    </span>
  );
}

/** Makes a card tappable, e.g. to add the player to a trade. */
export interface PlayerCardSelection {
  isSelected: boolean;
  onToggle: () => void;
}

/** One player: rank, photo, name, injury, team and bye, then his value badge. Rendered inside a list. */
export function PlayerCard({
  player,
  availability,
  showRankingGroup = true,
  selection,
}: {
  player: TeamRosterPlayer;
  /** Who has him in this league, or that he's available. Left out on a team's own roster. */
  availability?: string;
  /** Off when a heading above the list already names what everyone in it is ranked at. */
  showRankingGroup?: boolean;
  selection?: PlayerCardSelection;
}) {
  const displayName = player.name ?? `Unknown player (${player.canonicalPlayerId})`;
  const positionColors = getPositionColorClasses(player.position);
  const injuryBadgeLabel = injuryStatusBadgeLabel(player.injuryStatus);
  const playerDetail = [
    player.nflTeam,
    player.byeWeek != null ? `Bye ${player.byeWeek}` : null,
    availability,
  ]
    .filter(Boolean)
    .join(" · ");

  const cardClasses = `flex items-center gap-2 rounded-none border-2 px-2 py-1.5 ${positionColors.background}`;
  const restingClasses = `shadow-[2px_2px_0_0_var(--color-neutral-shadow)] ${positionColors.border}`;

  const cardContent = (
    <>
      <PlayerRank player={player} showRankingGroup={showRankingGroup} />
      <PlayerHeadshot src={playerImageUrl(player)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="truncate text-sm text-body-text" data-testid="roster-player-name">
            {displayName}
          </span>
          {injuryBadgeLabel ? (
            <span
              data-testid="player-injury-status"
              className={`flex-shrink-0 rounded-none border px-1 text-[10px] font-semibold tracking-wide shadow-[2px_2px_0_0_var(--color-neutral-shadow)] ${injuryStatusBadgeClasses(player.injuryStatus)}`}
            >
              {injuryBadgeLabel}
            </span>
          ) : null}
        </span>
        {playerDetail ? <span className="truncate text-xs text-muted-text">{playerDetail}</span> : null}
      </div>
      {player.projectedValue != null && player.projectedPointsPerWeek != null ? (
        <ProjectedValueBadge
          player={player}
          projectedValue={player.projectedValue}
          projectedPointsPerWeek={player.projectedPointsPerWeek}
        />
      ) : null}
    </>
  );

  if (!selection) {
    return (
      <li data-testid="roster-player-row" className={`${cardClasses} ${restingClasses}`}>
        {cardContent}
      </li>
    );
  }

  return (
    <li data-testid="roster-player-row">
      <button
        type="button"
        role="checkbox"
        aria-checked={selection.isSelected}
        onClick={selection.onToggle}
        className={`w-full text-left transition-all duration-150 ${cardClasses} ${
          selection.isSelected
            ? "border-card-border shadow-[3px_3px_0_0_var(--color-card-border)]"
            : `${restingClasses} ${positionColors.hoverShadow}`
        }`}
      >
        {cardContent}
      </button>
    </li>
  );
}
