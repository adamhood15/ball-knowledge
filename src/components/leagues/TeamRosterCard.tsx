import { PlayerHeadshot } from "@/components/leagues/PlayerHeadshot";
import { getPositionColorClasses } from "@/lib/design/positionColors";
import {
  POSITION_TIER_BADGE_CLASSES,
  POSITION_TIER_DESCRIPTIONS,
  UNTIERED_BADGE_CLASSES,
} from "@/lib/design/positionTierColors";
import { injuryStatusBadgeLabel } from "@/lib/injuries/injuryStatusBadgeLabel";
import { injuryStatusBadgeClasses } from "@/lib/injuries/injuryStatusBadgeStyle";
import { playerImageUrl } from "@/lib/providers/league/sleeper/playerImageUrl";
import type { PositionTier } from "@/lib/valuation/positionTiers/positionTier";

export interface TeamRosterPlayer {
  canonicalPlayerId: string;
  name: string | null;
  position: string | null;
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
  /** The league's starting slot this player fills (e.g. "QB", "FLEX"), or null if benched. */
  rosterSlot: string | null;
}

function ProjectedValueBadge({
  projectedValue,
  projectedPointsPerWeek,
  position,
  positionRank,
  positionTier,
}: {
  projectedValue: number;
  projectedPointsPerWeek: number;
  position: string | null;
  positionRank: number | null;
  positionTier: PositionTier | null;
}) {
  const badgeColorClasses = positionTier ? POSITION_TIER_BADGE_CLASSES[positionTier] : UNTIERED_BADGE_CLASSES;
  // Shown only once the league is ranked; a bottom-tier player below every ranked player gets the
  // position alone rather than an invented rank number.
  const positionRankLabel = positionTier && position ? `${position}${positionRank ? ` #${positionRank}` : ""}` : null;
  const accessibleDescription = [
    `Projected value ${projectedValue.toFixed(1)}`,
    positionRank && position ? `${position} rank ${positionRank}` : null,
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

function PlayerRow({ player, slotLabel }: { player: TeamRosterPlayer; slotLabel: string }) {
  const displayName = player.name ?? `Unknown player (${player.canonicalPlayerId})`;
  const positionColors = getPositionColorClasses(slotLabel);
  const injuryBadgeLabel = injuryStatusBadgeLabel(player.injuryStatus);
  const teamAndByeDetail = [
    player.nflTeam,
    player.byeWeek != null ? `Bye ${player.byeWeek}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div
      data-testid="roster-player-row"
      className={`flex items-center gap-3 rounded-none border-2 px-3 py-2 shadow-[2px_2px_0_0_var(--color-neutral-shadow)] ${positionColors.background} ${positionColors.border}`}
    >
      <PlayerHeadshot src={playerImageUrl(player)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="flex min-w-0 items-center gap-2">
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
        <span className="flex min-w-0 items-center gap-1 text-xs">
          <span className={`flex-shrink-0 font-semibold ${positionColors.text}`}>{slotLabel}</span>
          {teamAndByeDetail ? <span className="truncate text-muted-text">· {teamAndByeDetail}</span> : null}
        </span>
      </div>
      {player.projectedValue != null && player.projectedPointsPerWeek != null ? (
        <ProjectedValueBadge
          projectedValue={player.projectedValue}
          projectedPointsPerWeek={player.projectedPointsPerWeek}
          position={player.position}
          positionRank={player.positionRank}
          positionTier={player.positionTier}
        />
      ) : null}
    </div>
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
  const starters = players.filter((player) => player.rosterSlot !== null);
  const bench = players.filter((player) => player.rosterSlot === null);

  return (
    <div data-testid="roster-card" className="flex flex-col gap-2 bg-background p-4">
      {projectionsUnavailable ? (
        <p
          role="alert"
          className="rounded-none border-2 border-muted-text/30 px-3 py-2 text-sm text-body-text shadow-[2px_2px_0_0_var(--color-neutral-shadow)]"
        >
          {PROJECTIONS_UNAVAILABLE_MESSAGE}
        </p>
      ) : null}
      {starters.map((player) => (
        <PlayerRow key={player.canonicalPlayerId} player={player} slotLabel={player.rosterSlot!} />
      ))}
      {bench.length > 0 ? (
        <div data-testid="bench-separator" className="pt-3 pb-1 text-xs uppercase tracking-wide text-muted-text">
          Bench
        </div>
      ) : null}
      {bench.map((player) => (
        <PlayerRow key={player.canonicalPlayerId} player={player} slotLabel={player.position ?? "?"} />
      ))}
    </div>
  );
}
