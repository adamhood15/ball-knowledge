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
import type { PositionTier } from "@/lib/valuation/positionTiers/positionTier";

/** Shared with the Players page headings, so they line up with the columns. */
export const PLAYER_RANK_COLUMN_WIDTH = "w-15";
export const PLAYER_VALUE_COLUMN_WIDTH = "w-12";

/** His rank in its own column, then his value badge. Both are fixed width so they line up down a list. */
function PlayerRankAndValue({
  projectedValue,
  projectedPointsPerWeek,
  position,
  positionRank,
  positionTier,
  positionRankGroup,
  showRankingGroup,
}: {
  projectedValue: number;
  projectedPointsPerWeek: number;
  position: string | null;
  positionRank: number | null;
  positionTier: PositionTier | null;
  positionRankGroup: string | null;
  showRankingGroup: boolean;
}) {
  const badgeColorClasses = positionTier ? POSITION_TIER_BADGE_CLASSES[positionTier] : UNTIERED_BADGE_CLASSES;
  // The rank is within whichever list the player was ranked in (e.g. "IDP flex" for a flex-only
  // defender). Shown only once the league is ranked. A player below every numbered rank says so
  // rather than showing an invented number.
  const rankingGroupName = positionRankGroup ? lineupSlotLabel(positionRankGroup) : position;
  const isRanked = positionRank !== null && rankingGroupName !== null;
  const accessibleDescription = [
    `Projected value ${projectedValue.toFixed(1)}`,
    positionTier ? (isRanked ? `${rankingGroupName} rank ${positionRank}` : "unranked") : null,
    positionTier ? POSITION_TIER_DESCRIPTIONS[positionTier] : null,
    `${projectedPointsPerWeek.toFixed(1)} points per week`,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <>
      {positionTier ? (
        // Hidden from screen readers because the badge's description already includes the rank.
        <span
          data-testid="player-rank"
          aria-hidden="true"
          className={`flex ${PLAYER_RANK_COLUMN_WIDTH} flex-shrink-0 flex-col items-center whitespace-nowrap text-[11px] leading-tight text-muted-text tabular-nums`}
        >
          {isRanked ? (
            <>
              {showRankingGroup ? <span>{rankingGroupName} </span> : null}
              <span className="text-sm font-semibold text-body-text">#{positionRank}</span>
            </>
          ) : (
            "Unranked"
          )}
        </span>
      ) : null}
      <span
        data-testid="player-value-score"
        role="img"
        aria-label={accessibleDescription}
        title={accessibleDescription}
        className={`flex h-8 ${PLAYER_VALUE_COLUMN_WIDTH} flex-shrink-0 items-center justify-center rounded-none border text-sm font-semibold tabular-nums shadow-[2px_2px_0_0_var(--color-neutral-shadow)] ${badgeColorClasses}`}
      >
        {projectedValue.toFixed(1)}
      </span>
    </>
  );
}

/** One player: photo, name, injury, team and bye, then his rank and value badge. Rendered inside a list. */
export function PlayerCard({
  player,
  availability,
  showRankingGroup = true,
}: {
  player: TeamRosterPlayer;
  /** Who has him in this league, or that he's available. Left out on a team's own roster. */
  availability?: string;
  /** Off when a heading above the list already names what everyone in it is ranked at. */
  showRankingGroup?: boolean;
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

  return (
    <li
      data-testid="roster-player-row"
      className={`flex items-center gap-2 rounded-none border-2 px-2 py-1.5 shadow-[2px_2px_0_0_var(--color-neutral-shadow)] ${positionColors.background} ${positionColors.border}`}
    >
      <PlayerHeadshot src={playerImageUrl(player)} className="h-10! w-10!" />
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
        <PlayerRankAndValue
          projectedValue={player.projectedValue}
          projectedPointsPerWeek={player.projectedPointsPerWeek}
          position={player.position}
          positionRank={player.positionRank}
          positionTier={player.positionTier}
          positionRankGroup={player.positionRankGroup}
          showRankingGroup={showRankingGroup}
        />
      ) : null}
    </li>
  );
}
