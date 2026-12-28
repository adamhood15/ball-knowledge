"use client";

import Link from "next/link";
import { CloseIcon } from "@/components/icons/CloseIcon";
import { IconButton } from "@/components/ui/IconButton";
import { useDismissibleNotice } from "@/lib/notices/useDismissibleNotice";
import { formatTimeAgo } from "@/lib/time/formatTimeAgo";

const ROSTERS_OUTDATED_AFTER_MS = 24 * 60 * 60 * 1000;

/**
 * How current "Available" is: rosters only change here when the league is synced. A small line
 * always says so; a pop-up also warns when the rosters are out of date or some are missing.
 * Closing the pop-up leaves the line, so old rosters never pass for current ones.
 */
export function RosterSyncNotice({
  leagueId,
  rostersSyncedAt,
  hasEveryRoster,
  now,
}: {
  leagueId: string;
  rostersSyncedAt: Date | null;
  hasEveryRoster: boolean;
  now: Date;
}) {
  // A newer sync gets its own ID, so its warning isn't hidden by closing an older one.
  const { isShown, dismiss } = useDismissibleNotice(
    `roster-sync:${leagueId}:${rostersSyncedAt?.toISOString() ?? "never"}:${hasEveryRoster ? "complete" : "incomplete"}`,
  );

  const isMissingRosters = !hasEveryRoster || !rostersSyncedAt;
  const isOutdated = !isMissingRosters && now.getTime() - rostersSyncedAt.getTime() > ROSTERS_OUTDATED_AFTER_MS;
  const syncStatus = isMissingRosters
    ? "Some teams' rosters haven't synced."
    : `Rosters last synced ${formatTimeAgo(rostersSyncedAt, now)}.`;

  return (
    <>
      <p className="text-xs text-muted-text">{syncStatus}</p>
      {(isMissingRosters || isOutdated) && isShown ? (
        // Sits above the bottom navigation and its raised Trade button.
        <div className="pointer-events-none fixed inset-x-0 bottom-24 z-20 flex justify-center px-4">
          <div
            role="status"
            className="pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-none border-2 border-card-border bg-background px-3 py-2 text-sm text-body-text shadow-[4px_4px_0_0_var(--color-card-border)]"
          >
            <p className="flex-1">
              {syncStatus} {isMissingRosters ? "We can't tell who's available." : "Who's available may be out of date."}{" "}
              <Link href="/dashboard" className="text-secondary-accent underline">
                Sync the league again
              </Link>{" "}
              to {isMissingRosters ? "fix" : "update"} it.
            </p>
            <IconButton aria-label="Dismiss" onClick={dismiss} className="flex-shrink-0">
              <CloseIcon className="h-3.5 w-3.5" />
            </IconButton>
          </div>
        </div>
      ) : null}
    </>
  );
}
