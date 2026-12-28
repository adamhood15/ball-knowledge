"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOutAction } from "@/lib/auth/signOutAction";
import { BackArrowIcon } from "@/components/icons/BackArrowIcon";
import { LogOutIcon } from "@/components/icons/LogOutIcon";
import { MyTeamIcon } from "@/components/icons/MyTeamIcon";
import { LeagueIcon } from "@/components/icons/LeagueIcon";
import { PlayersIcon } from "@/components/icons/PlayersIcon";
import { SettingsIcon } from "@/components/icons/SettingsIcon";
import { LeagueModeBadge } from "@/components/leagues/LeagueModeBadge";
import { APP_HEADER_HEIGHT } from "@/components/layout/appHeaderHeight";
import { useSyncedLeagues } from "@/lib/leagues/useSyncedLeagues";

const navLinkClassName = "flex items-center gap-2 whitespace-nowrap text-sm text-body-text hover:text-secondary-accent";

// Four links with icons don't fit beside the back and log out buttons on a phone.
const navIconClassName = "hidden h-5 w-5 sm:block";

export function AppHeaderBar() {
  const router = useRouter();
  const { leagues, currentLeagueId } = useSyncedLeagues();
  const currentLeague = leagues.find((league) => league.id === currentLeagueId);

  return (
    <header
      // A set height on league pages, so sticky headings there can sit exactly below it.
      className={`sticky top-0 z-10 flex items-stretch justify-between border-b border-card-border/40 bg-background px-4 ${
        currentLeague ? APP_HEADER_HEIGHT : ""
      }`}
    >
      <button
        type="button"
        aria-label="Go back"
        onClick={() => router.back()}
        className="flex w-9 flex-shrink-0 items-center justify-center rounded-full text-body-text transition-colors hover:text-secondary-accent"
      >
        <BackArrowIcon className="h-5 w-5" />
      </button>
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-2 py-2">
        {currentLeague ? (
          <div className="flex min-w-0 items-center justify-center gap-2">
            <h1 className="truncate font-display text-base text-body-text">{currentLeague.name}</h1>
            <LeagueModeBadge mode={currentLeague.mode} />
          </div>
        ) : null}
        {currentLeague ? (
          <nav data-testid="header-league-nav" className="flex justify-center gap-4 sm:gap-6">
            <Link href={`/leagues/${currentLeague.id}`} className={navLinkClassName}>
              <MyTeamIcon className={navIconClassName} />
              Team
            </Link>
            <Link href={`/leagues/${currentLeague.id}/players`} className={navLinkClassName}>
              <PlayersIcon className={navIconClassName} />
              Players
            </Link>
            <Link href={`/leagues/${currentLeague.id}/teams`} className={navLinkClassName}>
              <LeagueIcon className={navIconClassName} />
              League
            </Link>
            <Link href={`/leagues/${currentLeague.id}/settings`} className={navLinkClassName}>
              <SettingsIcon className={navIconClassName} />
              Scoring
            </Link>
          </nav>
        ) : null}
      </div>
      <form action={signOutAction} className="flex flex-shrink-0">
        <button
          type="submit"
          aria-label="Log out"
          className="flex w-9 flex-1 items-center justify-center rounded-full text-body-text transition-colors hover:text-secondary-accent"
        >
          <LogOutIcon className="h-5 w-5" />
        </button>
      </form>
    </header>
  );
}
