"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { SleeperProvider } from "@/lib/providers/league/sleeper/SleeperProvider";
import { checkLeagueLineups } from "@/lib/leagueSync/checkLeagueLineups";
import { syncSleeperLeague } from "@/lib/leagueSync/syncSleeperLeague";
import { refreshSleeperPlayerCrosswalkIfStale } from "@/lib/providers/league/sleeper/refreshPlayerCrosswalk";
import { createUpstashPlayerCrosswalkClock } from "@/lib/providers/league/sleeper/playerCrosswalkClock";
import { getCurrentNflState } from "@/lib/providers/league/sleeper/nflState";
import { getSleeperUserLeagues, resolveSleeperUsername } from "@/lib/providers/league/sleeper/sleeperUserLookup";
import { linkPlatformAccountOrDetectConflict } from "@/lib/auth/linkedCredentials";

export interface LookupSleeperLeaguesState {
  error: string | null;
  result: {
    sleeperUserId: string;
    sleeperUsername: string;
    leagues: { externalLeagueId: string; name: string }[];
  } | null;
}

export async function lookupSleeperLeaguesAction(
  _previousState: LookupSleeperLeaguesState,
  formData: FormData,
): Promise<LookupSleeperLeaguesState> {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/sign-in");
    return { error: null, result: null };
  }

  const username = String(formData.get("username") ?? "").trim();
  if (!username) {
    return { error: "Enter your Sleeper username.", result: null };
  }

  try {
    const resolvedUser = await resolveSleeperUsername({ username });
    if (!resolvedUser) {
      return { error: "Couldn't find that Sleeper username. Double-check the spelling and try again.", result: null };
    }

    // A Sleeper username may only ever be linked to one Ball Knowledge account — claim it for
    // this account on first lookup, or refuse if a different account already holds it, so two
    // accounts can never both end up tied to the same Sleeper identity.
    const linkOutcome = await linkPlatformAccountOrDetectConflict({
      prisma,
      platform: "SLEEPER",
      externalId: resolvedUser.externalUserId,
      userId: session.user.id,
    });
    if (linkOutcome.status === "conflict") {
      return {
        error: "This Sleeper username is already linked to a different Ball Knowledge account.",
        result: null,
      };
    }

    const { season } = await getCurrentNflState();
    const leagues = await getSleeperUserLeagues({ externalUserId: resolvedUser.externalUserId, season });

    return {
      error: null,
      result: {
        sleeperUserId: resolvedUser.externalUserId,
        sleeperUsername: resolvedUser.displayName,
        leagues,
      },
    };
  } catch {
    return { error: "Couldn't look up Sleeper leagues right now. Try again in a moment.", result: null };
  }
}

export async function syncSelectedSleeperLeaguesAction(
  sleeperUserId: string,
  externalLeagueIds: string[],
): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/sign-in");
    return;
  }

  const syncedLeagueIds: string[] = [];
  for (const externalLeagueId of externalLeagueIds) {
    const { leagueId } = await syncSleeperLeague({
      leagueProvider: new SleeperProvider(),
      prisma,
      externalLeagueId,
      syncingUserId: session.user.id,
      autoClaimExternalUserId: sleeperUserId,
    });
    syncedLeagueIds.push(leagueId);
  }

  // The full Sleeper player list refresh (thousands of upserts) must not block the redirect —
  // it runs after the response is sent, gated by its own daily-staleness check either way.
  // Swallow (don't rethrow) a failure here: this is best-effort cache maintenance riding along
  // with the sync, not the sync itself (e.g. an unreachable Redis instance must never make the
  // league sync the user just watched succeed look broken).
  after(async () => {
    try {
      await refreshSleeperPlayerCrosswalkIfStale({ clock: createUpstashPlayerCrosswalkClock(), prisma });
    } catch (error) {
      console.error("Background player crosswalk refresh failed (league sync itself is unaffected):", error);
    }

    // After the refresh, so the check sees each player's current positions.
    for (const leagueId of syncedLeagueIds) {
      try {
        await checkLeagueLineups({ prisma, leagueId });
      } catch (error) {
        console.error(`Background lineup check failed for league ${leagueId} (league sync itself is unaffected):`, error);
      }
    }
  });

  redirect("/dashboard");
}
