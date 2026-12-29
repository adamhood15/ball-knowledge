"use client";

import { useState } from "react";
import { CloseIcon } from "@/components/icons/CloseIcon";
import { BELOW_APP_HEADER } from "@/components/layout/appHeaderHeight";
import { TeamRosterCard, type TeamRosterPlayer } from "@/components/leagues/TeamRosterCard";
import { Button } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/IconButton";

export interface TradeTeamSide {
  teamName: string;
  players: TeamRosterPlayer[];
  projectionsUnavailable: boolean;
  rankingsStatus: "ready" | "building" | "unavailable";
}

function TeamColumn({
  team,
  selectedIds,
  onToggle,
}: {
  team: TradeTeamSide;
  selectedIds: Set<string>;
  onToggle: (playerId: string) => void;
}) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-display text-lg text-body-text">{team.teamName}</h2>
      <TeamRosterCard
        players={team.players}
        projectionsUnavailable={team.projectionsUnavailable}
        rankingsStatus={team.rankingsStatus}
        isSingleColumn
        selectionForPlayer={(playerId) => ({
          isSelected: selectedIds.has(playerId),
          onToggle: () => onToggle(playerId),
        })}
      />
    </section>
  );
}

function ProposalSide({ label, players }: { label: string; players: TeamRosterPlayer[] }) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm text-muted-text">{label}</h3>
      {players.map((player) => (
        <p key={player.canonicalPlayerId} className="text-body-text">
          {player.name ?? `Unknown player (${player.canonicalPlayerId})`}
        </p>
      ))}
    </div>
  );
}

export function TradeBuilder({
  myTeam,
  opponentTeam,
}: {
  myTeam: TradeTeamSide;
  opponentTeam: TradeTeamSide;
}) {
  const [selectedMyPlayerIds, setSelectedMyPlayerIds] = useState<Set<string>>(new Set());
  const [selectedOpponentPlayerIds, setSelectedOpponentPlayerIds] = useState<Set<string>>(new Set());
  const [isProposalExpanded, setIsProposalExpanded] = useState(false);

  function toggleSelection(setSelected: typeof setSelectedMyPlayerIds, playerId: string) {
    setSelected((previous) => {
      const next = new Set(previous);
      if (next.has(playerId)) next.delete(playerId);
      else next.add(playerId);
      return next;
    });
  }

  const totalSelectedCount = selectedMyPlayerIds.size + selectedOpponentPlayerIds.size;
  const selectedMyPlayers = myTeam.players.filter((player) => selectedMyPlayerIds.has(player.canonicalPlayerId));
  const selectedOpponentPlayers = opponentTeam.players.filter((player) =>
    selectedOpponentPlayerIds.has(player.canonicalPlayerId),
  );

  return (
    <div className="flex flex-1 flex-col px-4 pt-6 pb-28">
      <div className="mx-auto grid w-full max-w-3xl grid-cols-1 gap-8 md:grid-cols-2">
        <TeamColumn
          team={myTeam}
          selectedIds={selectedMyPlayerIds}
          onToggle={(playerId) => toggleSelection(setSelectedMyPlayerIds, playerId)}
        />
        <TeamColumn
          team={opponentTeam}
          selectedIds={selectedOpponentPlayerIds}
          onToggle={(playerId) => toggleSelection(setSelectedOpponentPlayerIds, playerId)}
        />
      </div>

      {totalSelectedCount > 0 && !isProposalExpanded ? (
        // Sits above the bottom navigation and its raised Trade button.
        <div
          data-testid="trade-selection-bar"
          className="pointer-events-none fixed inset-x-0 bottom-24 z-20 flex justify-center px-4"
        >
          <div className="pointer-events-auto flex w-full max-w-md items-center justify-between gap-3 rounded-none border-2 border-card-border bg-background px-3 py-2 shadow-[4px_4px_0_0_var(--color-card-border)]">
            <p className="text-sm text-body-text">
              {totalSelectedCount} {totalSelectedCount === 1 ? "player" : "players"} selected
            </p>
            <Button onClick={() => setIsProposalExpanded(true)} className="whitespace-nowrap">
              View Proposal
            </Button>
          </div>
        </div>
      ) : null}

      {totalSelectedCount > 0 && isProposalExpanded ? (
        // Fills the space between the app header and the bottom navigation, which stay usable.
        <div
          data-testid="trade-proposal-panel"
          className={`fixed inset-x-0 bottom-0 z-[5] overflow-y-auto bg-background px-4 pt-6 pb-28 ${BELOW_APP_HEADER}`}
        >
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl text-body-text">Trade Proposal</h2>
              <IconButton aria-label="Close" onClick={() => setIsProposalExpanded(false)}>
                <CloseIcon className="h-3.5 w-3.5" />
              </IconButton>
            </div>
            <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
              <ProposalSide label="You give" players={selectedMyPlayers} />
              <ProposalSide label="You get" players={selectedOpponentPlayers} />
            </div>
            <Button className="mx-auto">Analyze Trade</Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
