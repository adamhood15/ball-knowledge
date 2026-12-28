import { describe, expect, it, vi } from "vitest";
import weekSixFixture from "./__fixtures__/projections-week6.json";
import weekSixteenKickerDefenseTeFixture from "./__fixtures__/projections-week16-kicker-defense-te.json";
import weekSixteenIdpFixture from "./__fixtures__/projections-week16-idp.json";
import { SleeperProjectionsProvider } from "@/lib/projections/sleeper/SleeperProjectionsProvider";

function fakeFetch(response: unknown) {
  return vi.fn(async () => ({
    ok: true,
    status: 200,
    json: async () => response,
  })) as unknown as typeof fetch;
}

describe("SleeperProjectionsProvider", () => {
  it("requests the given season and week with no API key required", async () => {
    const fetchImpl = fakeFetch(weekSixFixture);
    const provider = new SleeperProjectionsProvider(fetchImpl);

    await provider.getWeeklyProjections("2026", 6);

    expect(fetchImpl).toHaveBeenCalledWith(
      "https://api.sleeper.app/projections/nfl/2026/6?season_type=regular",
    );
  });

  it("returns one projection per fantasy-relevant player, individual defensive players included", async () => {
    const fetchImpl = fakeFetch(weekSixFixture);
    const provider = new SleeperProjectionsProvider(fetchImpl);

    const projections = await provider.getWeeklyProjections("2026", 6);

    expect(projections).toHaveLength(6);
    expect(projections.find((projection) => projection.externalPlayerId === "6000")?.position).toBe("LB");
  });

  describe("individual defensive players (recorded week 16)", () => {
    async function weekSixteenIdpProjections() {
      const provider = new SleeperProjectionsProvider(fakeFetch(weekSixteenIdpFixture));
      return provider.getWeeklyProjections("2026", 16);
    }

    it("groups each defender under the DL/LB/DB position their league slot uses, and still drops offensive linemen", async () => {
      const projections = await weekSixteenIdpProjections();

      const positionByPlayerId = Object.fromEntries(
        projections.map((projection) => [projection.externalPlayerId, projection.position]),
      );
      // Ty Hamilton (DT) and Trey Hendrickson (DE) -> DL; Nakobe Dean (LB); Kyle Hamilton (DB).
      expect(positionByPlayerId).toEqual({ "12676": "DL", "4135": "DL", "8267": "LB", "8339": "DB" });
    });

    it("keeps a defender's projected tackles, sacks and turnovers under the same keys league scoring uses", async () => {
      const projections = await weekSixteenIdpProjections();
      const linebacker = projections.find((projection) => projection.externalPlayerId === "8267")!;

      expect(linebacker.statLine).toMatchObject({
        idp_tkl_solo: 5.16,
        idp_tkl_ast: 5.16,
        idp_sack: 0.24,
        idp_qb_hit: 0.49,
        idp_tkl_loss: 0.67,
        idp_pass_def: 0.12,
        idp_int: 0.06,
        idp_ff: 0.24,
        idp_fum_rec: 0.06,
      });
    });
  });

  it("includes a fullback under RB, the position Sleeper lets him start at", async () => {
    const fullbackEntry = {
      player_id: "1379",
      player: { first_name: "Kyle", last_name: "Juszczyk", position: "FB", fantasy_positions: ["RB"], team: "SF" },
      stats: { rush_yd: 4 },
    };
    const provider = new SleeperProjectionsProvider(fakeFetch([fullbackEntry]));

    const [fullbackProjection] = await provider.getWeeklyProjections("2026", 16);

    expect(fullbackProjection).toMatchObject({ externalPlayerId: "1379", position: "RB" });
  });

  it("carries every position a player can start at, so he can be ranked for each of them", async () => {
    const dualEligibleEntry = {
      player_id: "4040",
      player: { first_name: "Danielle", last_name: "Hunter", position: "DE", fantasy_positions: ["DL", "LB"], team: "HOU" },
      stats: { idp_sack: 0.6 },
    };
    const provider = new SleeperProjectionsProvider(fakeFetch([dualEligibleEntry]));

    const [defenderProjection] = await provider.getWeeklyProjections("2026", 16);

    expect(defenderProjection).toMatchObject({ position: "DL", eligiblePositions: ["DL", "LB"] });
  });

  it("maps a player's raw weekly stats into the canonical stat-line keys", async () => {
    const fetchImpl = fakeFetch(weekSixFixture);
    const provider = new SleeperProjectionsProvider(fetchImpl);

    const projections = await provider.getWeeklyProjections("2026", 6);
    const qb = projections.find((p) => p.externalPlayerId === "4046")!;

    expect(qb.position).toBe("QB");
    expect(qb.nflTeam).toBe("BUF");
    expect(qb.week).toBe(6);
    expect(qb.statLine).toEqual({
      pass_yd: 250.5,
      pass_td: 1.8,
      pass_int: 0.6,
      rush_yd: 20.1,
      rush_td: 0.2,
      fum_lost: 0.1,
      rec: 0,
      rec_yd: 0,
      rec_td: 0,
    });
  });

  it("builds a player's display name from first and last name", async () => {
    const fetchImpl = fakeFetch(weekSixFixture);
    const provider = new SleeperProjectionsProvider(fetchImpl);

    const projections = await provider.getWeeklyProjections("2026", 6);
    const rb = projections.find((p) => p.externalPlayerId === "7564")!;

    expect(rb.name).toBe("Test RunningBack");
  });

  it("keeps Sleeper's own DEF position code as-is (no translation needed)", async () => {
    const fetchImpl = fakeFetch(weekSixFixture);
    const provider = new SleeperProjectionsProvider(fetchImpl);

    const projections = await provider.getWeeklyProjections("2026", 6);
    const def = projections.find((p) => p.externalPlayerId === "SEA")!;

    expect(def.position).toBe("DEF");
  });

  it("marks a player with an IR injury status as OUT risk", async () => {
    const fetchImpl = fakeFetch(weekSixFixture);
    const provider = new SleeperProjectionsProvider(fetchImpl);

    const projections = await provider.getWeeklyProjections("2026", 6);
    const wr = projections.find((p) => p.externalPlayerId === "9509")!;

    expect(wr.injuryRisk).toBe("OUT");
  });

  it("marks a player with a Questionable injury status as QUESTIONABLE risk", async () => {
    const fetchImpl = fakeFetch(weekSixFixture);
    const provider = new SleeperProjectionsProvider(fetchImpl);

    const projections = await provider.getWeeklyProjections("2026", 6);
    const rb = projections.find((p) => p.externalPlayerId === "7564")!;

    expect(rb.injuryRisk).toBe("QUESTIONABLE");
  });

  it("marks a player with no injury status as HEALTHY", async () => {
    const fetchImpl = fakeFetch(weekSixFixture);
    const provider = new SleeperProjectionsProvider(fetchImpl);

    const projections = await provider.getWeeklyProjections("2026", 6);
    const qb = projections.find((p) => p.externalPlayerId === "4046")!;

    expect(qb.injuryRisk).toBe("HEALTHY");
  });

  it("gives every projection a variance in [0, 1]", async () => {
    const fetchImpl = fakeFetch(weekSixFixture);
    const provider = new SleeperProjectionsProvider(fetchImpl);

    const projections = await provider.getWeeklyProjections("2026", 6);

    for (const projection of projections) {
      expect(projection.variance).toBeGreaterThanOrEqual(0);
      expect(projection.variance).toBeLessThanOrEqual(1);
    }
  });

  describe("keeps every stat a league could score, not just offensive ones (recorded week 16)", () => {
    async function weekSixteenProjectionFor(externalPlayerId: string) {
      const provider = new SleeperProjectionsProvider(fakeFetch(weekSixteenKickerDefenseTeFixture));
      const projections = await provider.getWeeklyProjections("2026", 16);
      return projections.find((projection) => projection.externalPlayerId === externalPlayerId)!;
    }

    it("keeps a kicker's field goals by distance and extra points", async () => {
      const kicker = await weekSixteenProjectionFor("11786");

      expect(kicker.statLine).toMatchObject({
        fgm_20_29: 0.38,
        fgm_30_39: 0.57,
        fgm_40_49: 0.51,
        fgm_50p: 0.51,
        xpm: 3.36,
        xpmiss: 0.16,
      });
    });

    it("derives a kicker's total missed field goals as attempts minus makes, since Sleeper doesn't project it", async () => {
      const kicker = await weekSixteenProjectionFor("11786");

      // fga 2.88 - fgm 2.48. Sleeper's own per-distance miss buckets (fgmiss_30_39 etc.) only sum
      // to 0.25 because short-range misses aren't bucketed, so they'd undercount.
      expect(kicker.statLine.fgmiss).toBeCloseTo(0.4, 5);
    });

    it("keeps a defense's stats, including the single points-allowed tier Sleeper flags as projected", async () => {
      const defense = await weekSixteenProjectionFor("MIN");

      expect(defense.statLine).toMatchObject({
        sack: 2.73,
        int: 0.81,
        fum_rec: 0.62,
        ff: 0.87,
        def_td: 0.12,
        blk_kick: 0.06,
        pts_allow_14_20: 1,
        yds_allow_300_349: 1,
      });
    });

    it("keeps a TE's bonus_rec_te stat so a Sleeper league's TE premium scores without special handling", async () => {
      const tightEnd = await weekSixteenProjectionFor("11604");

      expect(tightEnd.statLine.bonus_rec_te).toBe(5.83);
      expect(tightEnd.statLine.rec_2pt).toBe(0.03);
    });

    it("drops Sleeper's own pre-computed point totals and draft rankings, which aren't stats a league scores", async () => {
      const tightEnd = await weekSixteenProjectionFor("11604");

      for (const nonStatKey of ["pts_ppr", "pts_half_ppr", "pts_std", "adp_dd_ppr", "pos_adp_dd_ppr", "gp"]) {
        expect(tightEnd.statLine).not.toHaveProperty(nonStatKey);
      }
    });
  });

  it("throws a descriptive error when Sleeper responds with a non-OK status", async () => {
    const fetchImpl = vi.fn(async () => ({ ok: false, status: 503 })) as unknown as typeof fetch;
    const provider = new SleeperProjectionsProvider(fetchImpl);

    await expect(provider.getWeeklyProjections("2026", 6)).rejects.toThrow(/Sleeper .* request failed/);
  });
});
