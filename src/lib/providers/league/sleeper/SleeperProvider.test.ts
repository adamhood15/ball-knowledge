import { describe, expect, it, vi } from "vitest";
import leagueFixture from "./__fixtures__/league.json";
import rostersFixture from "./__fixtures__/rosters.json";
import usersFixture from "./__fixtures__/users.json";
import { SleeperProvider } from "@/lib/providers/league/sleeper/SleeperProvider";

function fakeFetch(responsesByUrlSuffix: Record<string, unknown>) {
  return vi.fn(async (url: string) => {
    const matchingSuffix = Object.keys(responsesByUrlSuffix).find((suffix) => url.endsWith(suffix));
    if (!matchingSuffix) {
      throw new Error(`No fixture registered for fetched URL: ${url}`);
    }
    return {
      ok: true,
      status: 200,
      json: async () => responsesByUrlSuffix[matchingSuffix],
    } as Response;
  });
}

const LEAGUE_LINEUP_SLOTS = leagueFixture.roster_positions.map((slot) => (slot === "BN" ? "BENCH" : slot));

describe("SleeperProvider", () => {
  const leagueId = leagueFixture.league_id;

  it("getLeagueInfo returns league name, season, roster slots, and scoring settings", async () => {
    const fetchImpl = fakeFetch({ [`/league/${leagueId}`]: leagueFixture });
    const provider = new SleeperProvider(fetchImpl);

    const info = await provider.getLeagueInfo(leagueId);

    expect(info.externalLeagueId).toBe(leagueId);
    expect(info.name).toBe(leagueFixture.name);
    expect(info.season).toBe(leagueFixture.season);
    // The app's own slot names: Sleeper's "BN" is stored as "BENCH".
    const startingSlots = ["QB", "RB", "RB", "WR", "WR", "TE", "FLEX", "FLEX", "K", "DEF"];
    expect(info.lineupSlots).toEqual([...startingSlots, ...Array(10).fill("BENCH")]);
    expect(info.scoringSettings.rec).toBe(0.5);
  });

  it("getLeagueInfo maps Sleeper's settings.type 2 to DYNASTY", async () => {
    // The fixture is a real recorded dynasty league response (settings.type === 2).
    expect(leagueFixture.settings.type).toBe(2);
    const fetchImpl = fakeFetch({ [`/league/${leagueId}`]: leagueFixture });
    const provider = new SleeperProvider(fetchImpl);

    const info = await provider.getLeagueInfo(leagueId);

    expect(info.leagueMode).toBe("DYNASTY");
  });

  it("getLeagueInfo maps Sleeper's settings.type 0 (redraft) and 1 (keeper) to REDRAFT", async () => {
    for (const type of [0, 1]) {
      const redraftFixture = { ...leagueFixture, settings: { ...leagueFixture.settings, type } };
      const fetchImpl = fakeFetch({ [`/league/${leagueId}`]: redraftFixture });
      const provider = new SleeperProvider(fetchImpl);

      const info = await provider.getLeagueInfo(leagueId);

      expect(info.leagueMode).toBe("REDRAFT");
    }
  });

  it("getRosters assigns each starter its specific roster slot, in the league's slot order, with bench players trailing and null-slotted", async () => {
    const fetchImpl = fakeFetch({ [`/league/${leagueId}/rosters`]: rostersFixture });
    const provider = new SleeperProvider(fetchImpl);

    const rosters = await provider.getRosters(leagueId, LEAGUE_LINEUP_SLOTS);

    expect(rosters).toHaveLength(rostersFixture.length);
    const firstRoster = rosters[0]!;
    const firstFixtureRoster = rostersFixture[0]!;
    expect(firstRoster.externalTeamId).toBe(String(firstFixtureRoster.roster_id));
    expect(firstRoster.ownerExternalUserId).toBe(firstFixtureRoster.owner_id);
    expect(firstRoster.players).toHaveLength(firstFixtureRoster.players.length);

    const startingSlotLabels = LEAGUE_LINEUP_SLOTS.filter((slot) => slot !== "BENCH");
    const expectedSlotByPlayerId = new Map<string, string>();
    firstFixtureRoster.starters.forEach((playerId, index) => {
      if (playerId !== "0") expectedSlotByPlayerId.set(playerId, startingSlotLabels[index]!);
    });

    for (const player of firstRoster.players) {
      expect(player.rosterSlot).toBe(expectedSlotByPlayerId.get(player.canonicalPlayerId) ?? null);
    }

    const starterCanonicalIdsInOrder = firstRoster.players
      .filter((player) => player.rosterSlot !== null)
      .map((player) => player.canonicalPlayerId);
    expect(starterCanonicalIdsInOrder).toEqual([...expectedSlotByPlayerId.keys()]);
  });

  it("getRosters skips every reserve slot, not just the bench, when matching starters to slots", async () => {
    const roster = { ...rostersFixture[0]!, players: ["11", "22"], starters: ["11", "22"] };
    const provider = new SleeperProvider(fakeFetch({ [`/league/${leagueId}/rosters`]: [roster] }));

    const rosters = await provider.getRosters(leagueId, ["QB", "IR", "TAXI", "MYSTERY_FLEX", "BENCH"]);

    expect(rosters[0]!.players).toEqual([
      { canonicalPlayerId: "11", rosterSlot: "QB" },
      { canonicalPlayerId: "22", rosterSlot: "MYSTERY_FLEX" },
    ]);
  });

  it("getRosters leaves a starter's slot unknown and logs it, rather than guessing FLEX, when there are more starters than slots", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const roster = { ...rostersFixture[0]!, players: ["11", "22"], starters: ["11", "22"] };
    const provider = new SleeperProvider(fakeFetch({ [`/league/${leagueId}/rosters`]: [roster] }));

    const rosters = await provider.getRosters(leagueId, ["QB", "BENCH"]);

    expect(rosters[0]!.players).toEqual([
      { canonicalPlayerId: "11", rosterSlot: "QB" },
      { canonicalPlayerId: "22", rosterSlot: null },
    ]);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it("getRosters parses each team's win/loss/tie record and points for/against from Sleeper's settings", async () => {
    const rosterWithRecord = {
      ...rostersFixture[0]!,
      settings: {
        wins: 8,
        losses: 5,
        ties: 1,
        fpts: 1245,
        fpts_decimal: 67,
        fpts_against: 1180,
        fpts_against_decimal: 32,
        waiver_position: 9,
      },
    };
    const fetchImpl = fakeFetch({ [`/league/${leagueId}/rosters`]: [rosterWithRecord] });
    const provider = new SleeperProvider(fetchImpl);

    const rosters = await provider.getRosters(leagueId, LEAGUE_LINEUP_SLOTS);

    expect(rosters[0]!.record).toEqual({
      wins: 8,
      losses: 5,
      ties: 1,
      pointsFor: 1245.67,
      pointsAgainst: 1180.32,
      waiverPosition: 9,
    });
  });

  it("getRosters defaults a team's record to all zeros and a null waiver position when Sleeper omits settings fields", async () => {
    const rosterWithoutRecord = { ...rostersFixture[0]!, settings: {} };
    const fetchImpl = fakeFetch({ [`/league/${leagueId}/rosters`]: [rosterWithoutRecord] });
    const provider = new SleeperProvider(fetchImpl);

    const rosters = await provider.getRosters(leagueId, LEAGUE_LINEUP_SLOTS);

    expect(rosters[0]!.record).toEqual({
      wins: 0,
      losses: 0,
      ties: 0,
      pointsFor: 0,
      pointsAgainst: 0,
      waiverPosition: null,
    });
  });

  it("getScoringSettings returns the league's raw stat category point values", async () => {
    const fetchImpl = fakeFetch({ [`/league/${leagueId}`]: leagueFixture });
    const provider = new SleeperProvider(fetchImpl);

    const scoringSettings = await provider.getScoringSettings(leagueId);

    expect(scoringSettings).toEqual(leagueFixture.scoring_settings);
  });

  it("getLeagueMembers returns display name, team name, and avatar URL per user", async () => {
    const fetchImpl = fakeFetch({ [`/league/${leagueId}/users`]: usersFixture });
    const provider = new SleeperProvider(fetchImpl);

    const members = await provider.getLeagueMembers(leagueId);

    expect(members).toHaveLength(usersFixture.length);
    const memberWithTeamName = usersFixture.find((user) => user.metadata?.team_name);
    const found = members.find((member) => member.externalUserId === memberWithTeamName!.user_id);
    expect(found?.teamName).toBe(memberWithTeamName!.metadata.team_name);
    expect(found?.avatarUrl).toBe(`https://sleepercdn.com/avatars/${memberWithTeamName!.avatar}`);
  });

  it("throws a descriptive error when Sleeper responds with a non-OK status", async () => {
    const fetchImpl = vi.fn(async () => ({ ok: false, status: 404 }) as Response);
    const provider = new SleeperProvider(fetchImpl);

    await expect(provider.getLeagueInfo("nonexistent")).rejects.toThrow(/Sleeper API request failed/);
  });
});
