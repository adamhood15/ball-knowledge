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

function ProjectedValueBadge({
  projectedValue,
  projectedPointsPerWeek,
  position,
  positionRank,
  positionTier,
  positionRankGroup,
}: {
  projectedValue: number;
  projectedPointsPerWeek: number;
  position: string | null;
  positionRank: number | null;
  positionTier: PositionTier | null;
  positionRankGroup: string | null;
}) {
  const badgeColorClasses = positionTier ? POSITION_TIER_BADGE_CLASSES[positionTier] : UNTIERED_BADGE_CLASSES;
  // The rank is within whichever list the player was ranked in (e.g. "IDP flex" for a flex-only
  // defender). Shown only once the league is ranked. A player below every numbered rank says so
  // rather than showing an invented number.
  const rankingGroupName = positionRankGroup ? lineupSlotLabel(positionRankGroup) : position;
  const isRanked = positionRank !== null && rankingGroupName !== null;
  const positionRankLabel = positionTier ? (isRanked ? `${rankingGroupName} #${positionRank}` : "Unranked") : null;
  const accessibleDescription = [
    `Projected value ${projectedValue.toFixed(1)}`,
    positionTier ? (isRanked ? `${rankingGroupName} rank ${positionRank}` : "unranked") : null,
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
      className={`flex h-9 w-20 flex-shrink-0 flex-col items-center justify-center rounded-none border tabular-nums leading-tight shadow-[2px_2px_0_0_var(--color-neutral-shadow)] ${badgeColorClasses}`}
    >
      <span className="text-xs font-semibold">{projectedValue.toFixed(1)}</span>
      {positionRankLabel ? <span className="whitespace-nowrap text-[10px] font-medium">{positionRankLabel}</span> : null}
    </span>
  );
}

/** One player: photo, name, injury, team and bye, and his value badge. Rendered inside a list. */
export function PlayerCard({
  player,
  availability,
}: {
  player: TeamRosterPlayer;
  /** Who has him in this league, or that he's available. Left out on a team's own roster. */
  availability?: string;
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
        <ProjectedValueBadge
          projectedValue={player.projectedValue}
          projectedPointsPerWeek={player.projectedPointsPerWeek}
          position={player.position}
          positionRank={player.positionRank}
          positionTier={player.positionTier}
          positionRankGroup={player.positionRankGroup}
        />
      ) : null}
    </li>
  );
}
