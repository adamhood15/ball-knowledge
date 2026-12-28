import { PlayerHeadshot } from "@/components/leagues/PlayerHeadshot";
import { getPositionColorClasses } from "@/lib/design/positionColors";
import {
  POSITION_TIER_BADGE_CLASSES,
  POSITION_TIER_DESCRIPTIONS,
  UNTIERED_BADGE_CLASSES,
} from "@/lib/design/positionTierColors";
import { injuryStatusBadgeLabel } from "@/lib/injuries/injuryStatusBadgeLabel";
import { injuryStatusBadgeClasses } from "@/lib/injuries/injuryStatusBadgeStyle";
import { FANTASY_POSITIONS, lineupSlotLabel } from "@/lib/leagueSettings/lineupSlotRegistry";
import { playerImageUrl } from "@/lib/providers/league/sleeper/playerImageUrl";
import type { PositionTier } from "@/lib/valuation/positionTiers/positionTier";

export interface TeamRosterPlayer {
  canonicalPlayerId: string;
  name: string | null;
  position: string | null;
  /** Every position he can start at; empty when his position is unknown. */
  eligiblePositions: string[];
  nflTeam: string | null;
  /** Real bye week, or null if the player hasn't been backfilled with one yet. */
  byeWeek: number | null;
  /** Sleeper's current injury designation (e.g. "Questionable", "Out"), or null when healthy. */
  injuryStatus: string | null;
  /** Real league-adjusted rest-of-season projected value (Phase 3's valuation engine), or null
   * when no Sleeper projection was found for this player. */
  projectedValue: number | null;
  /** projectedValue averaged per projected week — what a player is ranked by at their position. */
  projectedPointsPerWeek: number | null;
  /** 1-based rank at their position across the whole NFL under this league's scoring, or null when
   * the league hasn't been ranked yet or the player is below every ranked player. */
  positionRank: number | null;
  /** Tier at their position (drives the badge color), or null before the league has been ranked. */
  positionTier: PositionTier | null;
  /** The lineup slot whose list positionRank is within: usually his own position, or a flex slot
   * (e.g. "IDP_FLEX") when the league only starts his position through a flex. */
  positionRankGroup: string | null;
  /** The league's starting slot this player fills (e.g. "QB", "FLEX"), or null if benched. */
  rosterSlot: string | null;
}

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
  // defender). Shown only once the league is ranked; a bottom-tier player below every ranked player
  // gets the list name alone rather than an invented rank number.
  const rankingGroupName = positionRankGroup ? lineupSlotLabel(positionRankGroup) : position;
  const positionRankLabel =
    positionTier && rankingGroupName ? `${rankingGroupName}${positionRank ? ` #${positionRank}` : ""}` : null;
  const accessibleDescription = [
    `Projected value ${projectedValue.toFixed(1)}`,
    positionRank && rankingGroupName ? `${rankingGroupName} rank ${positionRank}` : null,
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
      className={`flex min-w-[3.25rem] flex-shrink-0 flex-col items-center rounded-none border px-1.5 py-0.5 tabular-nums leading-tight shadow-[2px_2px_0_0_var(--color-neutral-shadow)] ${badgeColorClasses}`}
    >
      <span className="text-xs font-semibold">{projectedValue.toFixed(1)}</span>
      {positionRankLabel ? <span className="text-[10px] font-medium">{positionRankLabel}</span> : null}
    </span>
  );
}

function PlayerRow({ player }: { player: TeamRosterPlayer }) {
  const displayName = player.name ?? `Unknown player (${player.canonicalPlayerId})`;
  const positionColors = getPositionColorClasses(player.position);
  const injuryBadgeLabel = injuryStatusBadgeLabel(player.injuryStatus);
  const teamAndByeDetail = [
    player.nflTeam,
    player.byeWeek != null ? `Bye ${player.byeWeek}` : null,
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
        {teamAndByeDetail ? <span className="truncate text-xs text-muted-text">{teamAndByeDetail}</span> : null}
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

const UNKNOWN_POSITION_GROUP = "Other";

interface PositionGroup {
  position: string;
  players: TeamRosterPlayer[];
}

/** Groups the roster by position (standard positions first, in lineup order), each group sorted by
 * projected value, highest first, with players who have no value yet at the end. */
function groupRosterByPosition(players: TeamRosterPlayer[]): PositionGroup[] {
  const playersByPosition = new Map<string, TeamRosterPlayer[]>();
  for (const player of players) {
    const positionGroupName = player.position ?? UNKNOWN_POSITION_GROUP;
    playersByPosition.set(positionGroupName, [...(playersByPosition.get(positionGroupName) ?? []), player]);
  }

  const positionGroupRank = (position: string) => {
    if (position === UNKNOWN_POSITION_GROUP) return Number.MAX_SAFE_INTEGER;
    const standardPositionIndex = FANTASY_POSITIONS.findIndex((fantasyPosition) => fantasyPosition === position);
    return standardPositionIndex === -1 ? FANTASY_POSITIONS.length : standardPositionIndex;
  };

  return [...playersByPosition.keys()]
    .sort((firstPosition, secondPosition) => positionGroupRank(firstPosition) - positionGroupRank(secondPosition))
    .map((position) => ({
      position,
      players: playersByPosition
        .get(position)!
        .slice()
        .sort(
          (firstPlayer, secondPlayer) =>
            (secondPlayer.projectedValue ?? Number.NEGATIVE_INFINITY) -
            (firstPlayer.projectedValue ?? Number.NEGATIVE_INFINITY),
        ),
    }));
}

function PositionGroupSection({ positionGroup }: { positionGroup: PositionGroup }) {
  const positionColors = getPositionColorClasses(positionGroup.position);
  const headingId = `roster-position-${positionGroup.position}`;

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <h3 id={headingId} className={`flex items-baseline gap-2 border-b-2 pb-1 ${positionColors.border}`}>
        <span className={`font-display text-sm tracking-wider ${positionColors.text}`}>{positionGroup.position}</span>
        <span className="text-xs text-muted-text">{positionGroup.players.length}</span>
      </h3>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {positionGroup.players.map((player) => (
          <PlayerRow key={player.canonicalPlayerId} player={player} />
        ))}
      </ul>
    </section>
  );
}

export const PROJECTIONS_UNAVAILABLE_MESSAGE = "We had an issue fetching player projections. Try again later.";

export function TeamRosterCard({
  players,
  projectionsUnavailable = false,
}: {
  players: TeamRosterPlayer[];
  /** Set when projections couldn't be fetched, so the user sees why values are missing. */
  projectionsUnavailable?: boolean;
}) {
  const positionGroups = groupRosterByPosition(players);

  return (
    <div data-testid="roster-card" className="flex flex-col gap-5 bg-background p-4">
      {projectionsUnavailable ? (
        <p
          role="alert"
          className="rounded-none border-2 border-muted-text/30 px-3 py-2 text-sm text-body-text shadow-[2px_2px_0_0_var(--color-neutral-shadow)]"
        >
          {PROJECTIONS_UNAVAILABLE_MESSAGE}
        </p>
      ) : null}
      {positionGroups.map((positionGroup) => (
        <PositionGroupSection key={positionGroup.position} positionGroup={positionGroup} />
      ))}
    </div>
  );
}
