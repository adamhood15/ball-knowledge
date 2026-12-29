import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const BULK_PROJECTIONS_IMPORT = {
  name: "@/lib/projections/sleeper/SleeperProjectionsProvider",
  importNames: ["SleeperProjectionsProvider"],
  message:
    "SleeperProjectionsProvider returns the whole league's projections for a week, uncached. Use createSleeperPlayerProjectionsLookup() from @/lib/projections/CachedPlayerProjectionsLookup instead, which caches per-player.",
};

// Upstash bills by the command and refuses everything once the monthly plan is used up, which once
// took every player value off the site. getRedis() keeps the app under that limit; a client made
// anywhere else would bypass it.
const DIRECT_REDIS_IMPORT = {
  name: "@upstash/redis",
  message: "Use getRedis() from @/lib/cache/redisClient instead, which enforces the app's Redis command budget.",
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
  // SleeperProjectionsProvider returns every player in the league for one week. A roster only
  // ever needs ~15-20 of them, so anything outside the caching layer that imports it directly
  // risks re-fetching (or re-caching) the whole league just to resolve a handful of players —
  // which once made every roster-page navigation take ~11 seconds (see CachedPlayerProjectionsLookup).
  // Only the cache wrapper and the provider's own test are allowed to touch it directly; every
  // other call site should depend on createSleeperPlayerProjectionsLookup()/PlayerProjectionsLookup.
  //
  // One deliberate exception: refreshLeaguePositionRankings genuinely needs every player's
  // projections (it ranks the whole NFL at each position). It only ever runs out of band via
  // after(), never on a request path, and it caches only a few hundred numbers per league rather
  // than the bulk payload — the bulk read never reaches a page render.
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: { "no-restricted-imports": ["error", { paths: [BULK_PROJECTIONS_IMPORT, DIRECT_REDIS_IMPORT] }] },
  },
  {
    files: [
      "src/lib/projections/CachedPlayerProjectionsLookup.ts",
      "src/lib/projections/sleeper/SleeperProjectionsProvider.test.ts",
      "src/lib/leagueSync/positionRankings/refreshLeaguePositionRankings.ts",
    ],
    rules: { "no-restricted-imports": ["error", { paths: [DIRECT_REDIS_IMPORT] }] },
  },
  {
    files: ["src/lib/cache/redisClient.ts"],
    rules: { "no-restricted-imports": ["error", { paths: [BULK_PROJECTIONS_IMPORT] }] },
  },
]);

export default eslintConfig;
