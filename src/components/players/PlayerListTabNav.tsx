"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

export interface PlayerListTabLink {
  name: string;
  label: string;
  href: string;
}

/** The Players page's tabs, on one row that scrolls sideways when they don't all fit. */
export function PlayerListTabNav({ tabs, selectedTabName }: { tabs: PlayerListTabLink[]; selectedTabName: string }) {
  const selectedTabRef = useRef<HTMLAnchorElement>(null);

  // Otherwise a tab opened from the far end of the row could end up out of sight.
  useEffect(() => {
    selectedTabRef.current?.scrollIntoView?.({ block: "nearest", inline: "center" });
  }, [selectedTabName]);

  return (
    // The padding leaves room for the tabs' shadows, which scrolling would otherwise cut off.
    <nav aria-label="Positions" className="flex gap-2 overflow-x-auto pb-2 [scrollbar-width:thin] pr-1">
      {tabs.map((tab) => {
        const isSelected = tab.name === selectedTabName;
        return (
          // Replaces the history entry, so Back leaves the page instead of stepping through tabs.
          <Link
            key={tab.name}
            ref={isSelected ? selectedTabRef : undefined}
            href={tab.href}
            replace
            prefetch={false}
            aria-current={isSelected ? "page" : undefined}
            className={`flex-shrink-0 whitespace-nowrap rounded-none border-2 px-3 py-1.5 text-sm font-medium ${
              isSelected
                ? "border-card-border text-body-text shadow-[2px_2px_0_0_var(--color-card-border)]"
                : "border-muted-text/30 text-muted-text shadow-[2px_2px_0_0_var(--color-neutral-shadow)] hover:border-card-border hover:text-body-text"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
