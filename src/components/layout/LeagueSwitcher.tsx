"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LeaguesIcon } from "@/components/icons/LeaguesIcon";
import { useSyncedLeagues } from "@/lib/leagues/useSyncedLeagues";

export function LeagueSwitcher() {
  const { leagues, currentLeagueId, pathname } = useSyncedLeagues();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const isLeaguesActive = pathname === "/dashboard" || pathname.startsWith("/leagues");
  const currentLeague = leagues.find((league) => league.id === currentLeagueId);
  const otherLeagues = leagues.filter((league) => league.id !== currentLeagueId);

  const label = currentLeague ? currentLeague.myTeam?.name ?? currentLeague.name : "Leagues";
  const avatarUrl = currentLeague?.myTeam?.avatarUrl ?? null;

  useEffect(() => {
    if (!isOpen) return;

    function handlePointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setIsOpen(false);
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} className="relative flex flex-1">
      <button
        type="button"
        data-testid="nav-leagues"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
        className={`flex flex-1 flex-col items-center justify-center gap-1 py-2 text-xs ${
          isLeaguesActive ? "text-secondary-accent" : "text-muted-text"
        }`}
      >
        {avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- decorative platform avatar, same as TeamCard
          <img
            src={avatarUrl}
            alt=""
            data-testid="nav-leagues-avatar"
            className="h-6 w-6 rounded-full object-cover"
          />
        ) : (
          <LeaguesIcon className="h-6 w-6" />
        )}
        <span className="max-w-[4.5rem] truncate">{label}</span>
      </button>

      {isOpen ? (
        <div
          role="menu"
          className="absolute bottom-full left-0 mb-2 w-56 rounded-none border-2 border-muted-text/30 bg-background shadow-[3px_3px_0_0_var(--color-neutral-shadow)]"
        >
          {otherLeagues.map((league) => (
            <Link
              key={league.id}
              role="menuitem"
              href={`/leagues/${league.id}`}
              onClick={() => setIsOpen(false)}
              className="block truncate px-3 py-2 text-left text-sm text-body-text hover:bg-card-border/10"
            >
              {league.name}
            </Link>
          ))}
          {otherLeagues.length === 0 ? (
            <p className="px-3 py-2 text-sm text-muted-text">No other leagues synced yet.</p>
          ) : null}
          <Link
            role="menuitem"
            href="/dashboard"
            onClick={() => setIsOpen(false)}
            className="block border-t border-muted-text/30 px-3 py-2 text-left text-sm text-secondary-accent hover:bg-card-border/10"
          >
            Manage Leagues
          </Link>
        </div>
      ) : null}
    </div>
  );
}
