# Fantasy Football Trade Analyzer — Project Roadmap

**Purpose of this document:** a complete, phased build plan for a fantasy football trade analyzer PWA. This is written to be handed directly to a coding agent (e.g. Claude Code) as the source of truth for the build. Each phase is scoped to be shippable and testable on its own before moving to the next.

---

## 1. Product summary

A progressive web app that lets a fantasy football league:
1. Sync league data (rosters, scoring settings, members) from Sleeper and ESPN
2. Evaluate proposed trades with a scoring-settings-aware, roster-context-aware valuation engine
3. Get a 0–100 trade grade with a plain-language, template-generated rationale
4. Support both redraft and dynasty league modes
5. Log in via Google OAuth or email

**Direction change (decided 2026-12-28):** the app is growing from a trade evaluator into a broader decision-making tool for managing a fantasy team. Trade evaluation stays a core feature, alongside views that help a manager decide what to do next: a waiver-wire page with the same values and ranks, suggested players to add, and suggested trade offers. The phases below still apply; the new views are tracked in the architecture to-do list under Phase 3 and will be given phases of their own as they're scheduled.

---

## 2. Tech stack

| Layer | Choice | Notes |
|---|---|---|
| Frontend | Next.js (React, TypeScript) | SSR for shareable trade pages, PWA-friendly |
| Styling | Tailwind CSS | |
| Backend | Node.js/TypeScript, colocated in Next.js API routes or a separate Nest/Express service if it outgrows API routes | One language across stack |
| Database | PostgreSQL | Relational fit for league → team → roster → player |
| ORM | Prisma | Type-safe, migration-friendly, pairs well with TDD |
| Cache | Redis | Player data, league data, computed valuations |
| Auth | Auth.js (NextAuth) | Google OAuth + email/magic link |
| PWA | Web app manifest via Next.js metadata API + `workbox-build` | Service worker (`public/sw.js`) is generated from `public/sw-src.js` by a plain postbuild script calling `workbox-build`'s `injectManifest` directly — not a next.config bundler plugin. `next-pwa` is unmaintained (last published 2022) and, like `@serwist/next`, hooks `next.config`'s `webpack()` function, which hard-errors under Next.js 16's Turbopack-by-default build. `@serwist/turbopack` is a newer, less-proven alternative. Decided in Phase 0; see that phase's PR for the full comparison. |
| Testing | Vitest (unit/integration), Playwright (e2e) | See section 5 |
| Player projections | Sleeper's weekly projections endpoint | Free, no API key, no per-position cap — undocumented and licensed for non-commercial use only; revisit (a commercial Sleeper license, or a paid provider like SportsData.io/Fantasy Nerds) before the app leaves personal/non-commercial use — see note below |
| Deployment | Vercel (frontend/API) + managed Postgres (Supabase/Neon/RDS) + managed Redis | |

**Projections provider decision (actual, as of Phase 3):** use Sleeper's own weekly projections endpoint (`https://api.sleeper.app/projections/nfl/{season}/{week}`) — undocumented, but free, no API key, and returns every fantasy-relevant player for a given week in one call, matching this app's own canonical stat keys with no translation needed. It's licensed for non-commercial use only and could change or disappear without notice since it isn't part of Sleeper's official documented API; fine for personal league use, but revisit (a commercial Sleeper license, or a swap to a paid provider such as SportsData.io or Fantasy Nerds) before this app takes on any commercial dimension. The `ProjectionsProvider` interface (`src/lib/projections/ProjectionsProvider.ts`) exists specifically so that swap doesn't touch the valuation engine itself — `SleeperProjectionsProvider` is just today's implementation of it.

**History:** the original plan (v1) was the FantasyPros public API — free for personal/non-commercial use, requires requesting an API key, returns real rankings/projections rather than raw historical stats. It was dropped during Phase 3 implementation: the free tier caps every projections response at the top 10 players per position (nowhere near a real league's rosterable pool), and a week-specific query (`?week=N`) returned zero players on that key, so there was no way to pull real per-week projections at all. `FantasyProsProvider` and its fixtures were built, then deleted in commit `2855c82` in favor of `SleeperProjectionsProvider`.

---

## 3. Design direction

**Governing principle: retro skin, modern UX.** The visual language (color, typography, motion, chrome effects) is arcade/VHS/synthwave. The underlying interaction patterns, information hierarchy, accessibility, and responsive behavior stay fully modern — this is a modern app wearing a retro aesthetic, not a literal recreation of 90s software. Never let a period-accurate visual choice compromise usability; when the two conflict, usability wins and the retro treatment gets dialed back for that element.

**Two modes, one structure.** Dark mode ("neon cabinet") is the primary, fully-specified direction: near-black background, glowing magenta card border, a perspective-tilted cyan grid at the base of key cards, a subtle scanline texture, and chrome-gradient text (gold → magenta → cyan) reserved for high-impact numbers like the trade grade. Light mode is not a separate aesthetic — it's the same structure (same grid, same scanlines, same chrome-gradient technique on the grade number) with every color re-tuned for contrast against a pale background rather than literally inverted RGB values, since a literal inversion of light-on-dark colors goes muddy on white.

Reference palette (validated in the design mockup, adjust as needed once real content is in place):

| Token | Dark mode | Light mode |
|---|---|---|
| Background | `#0c0620` | `#f5f1ff` |
| Card border / accent | `#ff2fb0` (magenta glow) | `#d6157e` (deeper magenta, lighter glow) |
| Secondary accent | `#00fff0` / `#7ef4ff` (cyan) | `#067a72` / `#067a86` (dark teal) |
| Grade gradient stops | `#ffe98a → #ff2fb0 → #7ef4ff` | `#b8860b → #d6157e → #067a86` |
| Body text | `#e6e1f5` | `#1a1030` |
| Muted text | `#a99fd1` | `#5c4f80` |

Typography: **Orbitron** for display numbers and headers (used with restraint — the trade grade, the app wordmark), **VT323** for small arcade-flavored accent labels (eyebrows, tags), and a clean modern sans (e.g. Space Grotesk) for all body text and data-dense UI. Never set stat tables, rosters, or long-form rationale text in a display or monospace-arcade face — those stay in the plain sans for legibility.

**Reserve retro effects for a handful of moments**, not the whole UI: the trade grade reveal, the app header/wordmark, and confirmation moments (e.g. a trade proposal being sent) are where glow, the grid motif, and scanlines earn their place. Rosters, scoring settings tables, and the trade builder itself should carry the same color and type language but stay closer to a plain, high-contrast card treatment — dense data is exactly where heavy chrome effects hurt readability most.

**Other decisions carried over from earlier discussion:**
- Player headshots: source from Sleeper's free image CDN (`sleepercdn.com`), keyed off the player IDs already pulled during roster sync — no additional integration cost for leagues on Sleeper.
- Accessibility: validate WCAG AA contrast on both modes before finalizing exact hex values, especially for grade color-coding (a low grade vs. a high grade should be distinguishable by more than hue alone).
- Progressive disclosure: lead with the grade as the clear focal point on any trade result; expand supporting detail (component breakdown, both-sides rationale, balancing suggestions) rather than surfacing all of it at once.
- Mobile-first: since this ships as a PWA, test the heaviest retro-styled component (the grade reveal card) at mobile width before finalizing effect intensity — glow and grid effects that work at desktop scale can overwhelm a 375px screen.

---

## 4. Data model (core entities)

```
User            — id, email, name, auth provider links
LinkedCredential— userId, platform (sleeper/espn), externalId, encryptedCookie? (ESPN only)
League          — id, platform, externalLeagueId, name, mode (redraft/dynasty), scoringSettings (jsonb),
                   rosterConstruction (jsonb), createdByUserId (the commissioner who first synced it)
Team            — id, leagueId, ownerId (User), externalTeamId
Roster          — teamId, snapshotAt, players[] (denormalized snapshot per sync)
Player          — canonicalId (Sleeper-anchored), name, position, nflTeam, byeWeek, platformIdCrosswalk (jsonb)
Projection      — playerId, week/season, statLine (jsonb), variance, injuryRisk
DraftPick       — id, leagueId, ownerTeamId, season, round, originalTeamId (dynasty only)
```

`scoringSettings` and `rosterConstruction` are JSON blobs because scoring stat categories and starting lineup slot configurations vary in shape across leagues, platforms, and phases — don't force a rigid relational schema on data that's inherently flexible. `rosterConstruction` should be a list of starting slots and counts (e.g. `{ QB: 2, RB: 2, WR: 2, FLEX: 2, TE: 1, BENCH: 6 }` for a two-QB, double-flex league) rather than hardcoded columns — every downstream module that reasons about starting lineups (positional need, scarcity, the lineup optimizer) must read from this config rather than assuming a standard 1QB/2RB/2WR/1TE/1FLEX layout.

**Trade evaluation is stateless** (decided 2026-10-23: the app is an evaluation tool only — it never delivers a trade to another user or executes anything on Sleeper/ESPN, so an earlier plan to let users send/accept/reject/counter trades in-app, with a `TradeProposal` status workflow and notifications, was dropped before being built). The trade comparison endpoint (Phase 6) returns a typed result — grade, `componentBreakdown` (jsonb-shaped, but part of the API response type, not a persisted column), rationale per team — directly to the UI. Nothing about a hypothetical trade is persisted: no `TradeProposal`, `TradeGrade`, or `Notification` entity, no accept/reject/counter workflow, no delivery to another user. Evaluating a trade is just running the valuation engine against two hypothetical post-trade rosters and showing the result once; if the user wants to actually make the trade, they do it on Sleeper/ESPN directly, since neither platform's API lets a third party execute a trade on a user's behalf regardless.

---

## 5. Feature phases

Each phase below is a milestone: build it, test it, ship it, then move on. Do not start a phase's implementation before its tests are written (see section 5 — this applies to every phase equally).

### Phase 0 — Foundation
- Next.js + TypeScript project scaffold, PWA manifest + service worker shell (no offline logic yet, just installability)
- Postgres + Prisma schema for `User`, `League`, `Team`, `Roster`, `Player`
- Auth.js with Google OAuth + email magic link
- CI pipeline: lint, typecheck, test on every PR

**Definition of done:** a user can install the app, log in with Google, and see an empty dashboard.

### Phase 1 — Sleeper integration (read-only)
- `LeagueProvider` interface: `getRosters()`, `getScoringSettings()`, `getLeagueMembers()`
- `SleeperProvider` implementation against the public Sleeper API (no auth required)
- League sync flow: user pastes a Sleeper league ID → pulls rosters, scoring settings, members → stores snapshot
- Player ID crosswalk table seeded from Sleeper's player list (cache daily, per Sleeper's guidance — refresh this endpoint at most once per day)

**Definition of done:** a user links a Sleeper league and sees all team rosters and the league's actual scoring settings in the UI.

**Phase 1 refinements (post-review, before merge):** real usage against the PR turned up gaps the original scope missed. Folded into Phase 1 rather than treated as scope creep, since they're corrections to what "sees all team rosters and scoring settings" should actually mean, not new features:
- **Sync performance**: the initial implementation blocked the sync action on a full ~12k-player crosswalk refresh (Sleeper's entire player list) before redirecting to the league page. The crosswalk refresh must not block the user-visible sync — defer it to run after the response (e.g. Next.js `after()`), so syncing a league only waits on the three fast per-league Sleeper calls (league info, rosters, members).
- **Sync loading state**: swap the sync form out for a loading indicator while the sync is pending, rather than just disabling the submit button.
- **Team ownership (narrow slice of Phase 2's ownership work, pulled forward)**: the syncing user needs a way to tell the app which of the synced rosters is their own team (`Team.ownerId` on one roster, one claimed team per user per league). This is deliberately scoped small — just the syncing user identifying their own team — not full league-wide ownership assignment for every teammate, which stays in Phase 2 as planned.
- **Roster slot data model**: `LeagueProviderRosterPlayer` needs to carry which specific starting slot a player occupies (e.g. `"QB"`, `"RB"`, `"FLEX"`), not just an `isStarter` boolean — derived by pairing Sleeper's per-roster `starters[]` array with the league's non-bench `roster_positions[]` prefix, in order. Without this, the UI has no way to display rosters in the league's actual configured slot order.
- **Roster display order**: starters must always render in the league's configured slot order (e.g. QB, RB, RB, WR, WR, TE, FLEX, FLEX, DEF, then bench), not in whatever order the platform happens to return them.
- **Roster table format**: two columns — slot (or, for bench rows, the player's real position) on the left, player name on the right — with a "Bench" separator row between starters and bench players.
- **Player names must always resolve** — a roster view can never show "Unknown player." The routine daily crosswalk refresh is staleness-gated per Sleeper's guidance, but any roster-display code path additionally checks whether its specific players are missing from the crosswalk and forces a targeted refresh if so, bypassing the daily gate only when data is verifiably incomplete.
- **Full post-sync flow**: login → paste league ID → loading indicator (in place of the form, not just a disabled button) until team names are pulled — the full player crosswalk continues in the background and never blocks this — → "Select Your Team": every synced team as a square 1:1 card (Sleeper avatar + team name, hover glow per the design system) → clicking a card claims that team and immediately shows its roster.
- **In-league navigation**: once inside a synced league, a top nav exposes **My Team** (the select/own-roster view above), **League** (a single-column list of every team; clicking one shows *only* that team's roster, with a "Trade" action underneath it when it isn't your own team), and **Scoring Settings**. A fourth nav slot, **Trade**, is reserved for a future direct entry point but the actual trade flow is reached from a team's roster page for now. The trade builder screen itself is a static UI shell pulled forward from Phase 6 — see that phase's note for exactly what is and isn't wired up yet.
- **Scoring settings placement**: not shown inline on the main league page; moved to its own linked sub-page (`/leagues/[leagueId]/scoring`) so the roster view isn't dominated by a long stat table.
- **Scoring settings labels**: stat categories must use human-readable labels (e.g. "Block Kick", not `blk_kick`), not Sleeper's raw internal stat codes. Point values are rounded to the nearest hundredth for display, since raw platform settings can carry floating-point noise (e.g. `0.03999999910593033`).
- **Scoring settings order**: grouped by category — QB/passing stats first, then RB/rushing, then WR/receiving, then defense/DST, then special teams/kicking — rather than whatever order the platform's raw JSON happens to have.

### Phase 2 — League setup and team ownership
- **League mode — auto-detected from the platform**: `SleeperProvider` reads league type off Sleeper's `settings.type` field (0 = redraft, 1 = keeper, 2 = dynasty) during sync and stores it on `League.mode` automatically, no user input required. Display the current mode in a small card next to the league name wherever the league name appears.
- **`/leagues/[leagueId]/settings` is display-only.** It shows the league's current scoring settings and roster construction as read-only tables — no edit controls, no save actions. A league's settings come from its platform and are refreshed on re-sync. If in-place editing of an existing league's settings is wanted later, that's new, explicitly-scoped work — not an assumed extension of this page.
- **Roster card UI overhaul**: replace the current barren roster table rows with richer player cards — a square player headshot (Sleeper CDN, per section 3) in a bordered box matching the retro design system, the player's NFL team as a 2-3 letter abbreviation (already shipped in Phase 1), bye week, and a color-coded value score (green = high, yellow = medium, red = low). Bye week and value score are **placeholder/dummy data** at this stage — real bye weeks land with the `Player` data pull, and the real value score is Phase 3's league-adjusted, risk-adjusted projected value. Wire both up to real data as those land; until then the dummy values must be visually obvious as placeholders in code (e.g. clearly named mock data, not silently indistinguishable from real output).
- **League standings on the League tab**: show team records (wins/losses/ties, points for/against) using roster data already pulled during Sleeper sync — no new data dependency. (A second, value-based *power ranking* is planned as a Phase 6 follow-on once the valuation engine can actually rank teams by roster value — see that phase.)
- **Team ownership auto-matching**: when a user syncs a Sleeper league, whichever roster's platform owner id matches their own linked Sleeper account (`LinkedCredential`) is claimed as theirs automatically (`Team.ownerId`). Every other roster in the league stays unclaimed until whoever actually owns it also signs in and syncs that same league.

**Definition of done:** `/leagues/[leagueId]/settings` shows the current scoring settings and roster construction as read-only, with no edit controls present. A synced league shows its redraft/dynasty mode automatically, displayed next to the league name. Roster pages show headshot, team abbreviation, bye week, and a color-coded value score per player (bye week and value score using clearly-marked placeholder data). The League tab shows win-loss standings. Syncing a league auto-claims the syncing user's own roster via their linked Sleeper account, and roster views correctly distinguish "my team" from every other team in the league.

### Phase 3 — Valuation engine, stages 1–3
Build in this order, each with its own test suite:
1. **Raw projections ingestion** — pull each remaining week's real per-player stat-line projection and injury risk from Sleeper's weekly projections endpoint (see section 2's provider decision), behind a `ProjectionsProvider` interface so a different provider can be swapped in later without touching the rest of the engine
2. **Scoring adjustment** — convert raw stat projections into league-specific fantasy points using the league's `scoringSettings`
3. **Risk & availability adjustment** — bye-week-aware "usable games remaining" calculation over the league's own season window. Injury availability comes from the projections themselves (see below), not a separate discount.

**Definition of done:** given a player and a league, the engine returns a single league-adjusted, risk-adjusted projected value, with unit tests covering PPR, Half-PPR, and Standard scoring explicitly (not just PPR vs standard), TE premium, kicker and defense/DST scoring against the league's own kicking/defense settings, bye-week-passed vs not-passed, a season window that ends at the league's championship week rather than NFL week 18, and an explicit test confirming the engine applies **no additional injury discount** on top of the projections. Provider integration tests run against recorded Sleeper projections fixture responses, not live calls, consistent with the fixture-based testing approach in section 6.

**Phase 3 revisions (decided 2026-12-23, after running the engine against a real league):**
- **No separate injury discount.** Sleeper's weekly projections already zero out a player for the weeks they're expected to miss (verified live: every Out/PUP/Suspended player and ~96% of IR players project 0 for the current week, and some IR players project non-zero again in later weeks as they're expected back). The original flat multiplier (Questionable ×0.9, Out ×0.65 on the whole remaining season) double-counted injuries, so it's removed.
- **Score every projected stat the league scores.** The scoring stage originally read only 9 offensive stat categories, so kickers and defenses were always worth 0 and 32 of a real league's 42 non-zero scoring rules were ignored. Sleeper's projections use the same stat keys as league scoring settings (including pre-flagged points-allowed/yards-allowed tiers), so every projected stat is scored against the matching league setting; a league with no kicking/defense settings naturally gives those positions 0.
- **Season window from the league's schedule.** Remaining weeks run through the league's championship week (derived from its Sleeper playoff settings), not a fixed NFL week 18.
- **Bye weeks from Sleeper's schedule endpoint** (`/schedule/nfl/regular/{season}`, a team's bye is the regular-season week it has no game) instead of a hand-maintained table. Same undocumented/non-commercial caveat as the projections endpoint.
- **Fresh player data on app open.** Injury statuses refresh from the weekly projections feed (which carries each player's current status) when the app opens, at most every ~15 minutes, shared across users — the full ~5MB player list stays on Sleeper's once-a-day guidance. This sits behind a subscribable player-update source interface so a real push feed (Sleeper has no webhooks or streaming API; a paid provider might) can replace polling later without touching consumers.
- **Individual defensive players (IDP), added 2026-12-24.** Leagues with IDP slots (DL, LB, DB, IDP_FLEX) value, rank and tier their defenders like any other position. Sleeper's weekly projections already include IDPs with `idp_*` stats that match league scoring keys, so no extra endpoint is needed; Sleeper's detailed positions (DE/DT/NT, OLB/ILB, CB/S/SS/FS) are grouped into the DL/LB/DB positions league slots use. Whether a league uses IDPs falls out of its own lineup slots and scoring — no per-league switch.
- **Labeled components and a real value badge.** Each stage returns labeled `{ component, impact, direction, magnitude }` objects now rather than waiting for Phase 6, and the roster's colored value badge is driven by the real projected value instead of placeholder data.

**Provider history:** this phase originally planned to use the FantasyPros public API (see section 2's original decision). That didn't hold up on the free tier — every response capped at the top 10 players per position, and week-specific queries (`?week=N`) returned no data at all — so there was no way to get real per-week projections for a full league's rosterable pool. `FantasyProsProvider` was built, then replaced with `SleeperProjectionsProvider` (commit `2855c82`): Sleeper's own undocumented weekly projections endpoint, free, no API key, no per-position cap, and returns real data for any specific week. See section 2 for the licensing caveat (non-commercial use only) that comes with that swap.

**Next steps (agreed order, 2026-12-28).** Each is its own branch and stops for review before the next:
1. Position and lineup-slot registry, with slot-driven rankings (single `SUPER_FLEX` name, read Sleeper's `fantasy_positions`, every Sleeper slot type, slot adapters per platform).
2. Season window through the league's championship week, with the NFL calendar and bye weeks from ESPN behind `NflCalendarProvider`.
3. Cache versioning (deploy-scoped keys plus shape checks on read).
4. Background jobs on Upstash QStash, with a development fallback, and fresh player data on app open.
5. The app's own player IDs (one column per platform) and the stat vocabulary, with shared adapter contract tests.
6. The valuation output contract, carrying both rest-of-season and dynasty values.
7. Dynasty value.
Then: waiver-wire page, add suggestions, trade-offer suggestions. Rank numbering stays at 3× starters until reviewed against real rankings.

**Architecture decisions (decided 2026-12-28) — details of the steps above:**
- **Own player IDs.** The app issues its own player ID, independent of Sleeper, ESPN or any other source. Each platform's ID is its own unique, indexed column on `Player` (`sleeperId`, `espnId`, later `yahooId` — one column per platform, added when the platform is), replacing the `platformIdCrosswalk` JSON; roster snapshots, caches and valuations store only the app's ID. Replaces using Sleeper's `player_id` as `Player.canonicalId`.
- **App stat vocabulary.** Sleeper's stat names are the app's canonical stat keys; every other projections/stats provider translates into them inside its own adapter.
- **Shared adapter contract tests.** One test suite every `LeagueProvider` / `ProjectionsProvider` implementation must pass against its own recorded fixtures.
- **Single position and lineup-slot registry.** One module defines the app's positions and lineup slots (eligibility, display order, colors); every consumer reads from it. Platform vocabulary (Sleeper's `SUPER_FLEX`, ESPN slot IDs) is translated in each adapter; a league's own slots and a player's own eligible positions come from the synced platform data, not code.
- **Slot-driven rankings.** A league's ranking lists come from its own lineup slots: a list per position it has a slot for, and a list per flex-type slot (FLEX, SUPER_FLEX, IDP_FLEX…) holding every eligible player. Replaces the special-cased IDP rule. Only slots the league actually has get lists. A flex list's starter count scales with the league (teams × eligible starting slots); ranks are numbered to 3× starters and anyone below shows as unranked. Player cards show both the position rank and the flex rank, each color-coded (to be revisited after seeing it).
- **Every slot type, handled from the start (do early).** The registry covers each of Sleeper's lineup slot types — QB, RB, WR, TE, K, DEF, DL, LB, DB, FLEX (RB/WR/TE), WRRB_FLEX (RB/WR), REC_FLEX (WR/TE), SUPER_FLEX (QB/RB/WR/TE), IDP_FLEX (DL/LB/DB), BN/IR/TAXI — and every consumer (starter counts, ranking lists, badges, custom leagues) reads it, instead of only the starter count knowing the narrower flex types as today.
- **Sleeper's slot names are the app's slot names** (`SUPER_FLEX`, not `SUPERFLEX`); custom leagues use them directly, and every other platform's slot vocabulary is translated in its adapter from the outset. What each slot accepts isn't in Sleeper's API, so the registry defines it, unknown slot names are flagged rather than guessed, and each sync checks real lineups against the registry and logs any player in a slot the registry says he can't fill.
- **NFL calendar from ESPN's free public API**, not Sleeper: current season and week, the week calendar, and each team's bye week, behind an `NflCalendarProvider` interface. League-specific settings (playoff weeks) still come from each league's own platform.
- **Two values in dynasty leagues.** Every player has a rest-of-season value; dynasty leagues also get a long-term dynasty value. Redraft leagues never show the dynasty value; dynasty leagues show both on the same player card — no win-now/future toggle, since a forgotten toggle would silently mislead.
- **Waiver-wire page (to do, part of the direction change above).** A page to browse unrostered players with the same value badges and position/flex ranks, so a manager with injured starters can find a fill-in. Rankings already cover free agents; there's just no screen that lists them.
- **Background jobs via Upstash QStash.** Scheduled, retried refresh jobs call protected job routes, built as they would be without rate limits; development uses a gentler fallback so local work doesn't burn through Sleeper's limits. Pages read caches, with the current on-demand refresh kept as a fallback.
- **Cache versioning:** cache keys are scoped to the deployment (fresh caches each deploy), and every cached entry is checked against its expected shape on read, with a mismatch treated as a miss.

### Phase 4 — Roster context module (Stage 4, part 1)
- Replacement value calculator: for a given roster, compute each starter's marginal value over next-best bench option at the same position, with "starter" determined by the league's actual `rosterConstruction` slots — not a hardcoded position layout
- Positional need / roster construction analysis: compare roster depth per position against the league's configured starting requirements, classify surplus/adequate/thin per position, correctly handling multi-slot positions (e.g. a two-QB league's QB need is assessed against 2 starting slots, not 1) and flex-eligible slots
- Positional scarcity: waiver-wire replacement level per position, computed league-wide from all synced rosters (requires Phase 1/2's full roster pull), adjusted for how many slots at that position the league actually starts

**Pulled forward (built 2026-12-23, during the Phase 3 revisions):** league-wide positional scarcity / replacement level, in the form of per-league position rankings. Every NFL player (free agents included) is ranked at their position by rest-of-season projected points per week under the league's scoring; league-wide starters per position are counted from `rosterConstruction` × team count, with each FLEX/SUPER_FLEX/REC_FLEX/WRRB_FLEX spot going to the best-projected eligible player (`countLeagueStartersByPosition`, tested against both a 1-QB and a superflex fixture). The roster value badge is colored by the resulting six-tier scale (blue top 5 → dark green → light green → yellow ≈ waiver level → orange → red; see design.md). Rankings are rebuilt out of band via `after()` and cached per league per week as a small table, never the bulk projections. Phase 4's replacement value calculator and positional need analysis should build on `leaguePositionRankings` and `countLeagueStartersByPosition` rather than re-deriving replacement level.

**Definition of done:** given a full league snapshot, the engine can answer "what does losing player X cost this specific team" and "how scarce is position Y in this league right now," with tests covering surplus and scarce scenarios, and explicit test fixtures for both a standard 1QB league and a two-QB or superflex league to confirm scarcity/need shift correctly with roster construction.

### Phase 5 — Lineup optimizer (Stage 4, part 2)
- Weekly optimal lineup solver: given a roster, position eligibility, the league's `rosterConstruction` slots (including multi-QB and multi-flex slots), and bye weeks, compute the point-maximizing starting lineup for a given week — the solver must be generic over the slot configuration, not hardcoded to a standard layout
- Season-long optimizer: run the weekly solver across all remaining weeks to get total optimized points
- Trade lineup-impact calculator: run the optimizer on a roster before and after a hypothetical trade, output the delta

**Definition of done:** the "4th RB never starts" scenario is covered by an explicit test — verify that adding a redundant positional asset to an already-deep roster produces a near-zero lineup-impact delta — with the same test repeated against a two-QB/superflex fixture to confirm a redundant QB behaves the same way in a league where QB depth is actually valuable.

### Phase 6 — Trade comparison, grading, and rationale
- Trade comparison endpoint: run both sides of a proposed trade through Stages 1–5, output market value delta and team-specific marginal value delta for each team. Must support multi-player trades — up to 5 players (or player/pick combinations) per side, not just 1-for-1 — with the lineup optimizer and replacement-value calculations run against the full post-trade roster for each team, not evaluated player-by-player in isolation (a 5-for-5 trade's value isn't the sum of five independent 1-for-1 comparisons, since removing and adding multiple players at the same position simultaneously changes replacement value and lineup slots differently than one at a time).
- Grade formula: weighted composite (lineup delta, positional need fit, risk change, market fairness) mapped to a 0–100 scale via a calibrated bounded curve
- **Revisit Phase 3's heuristic variance-by-position values** (`BASE_VARIANCE_BY_POSITION` in `heuristicVariance.ts`) as part of this calibration pass. Those numbers (QB 0.15, RB 0.3, WR 0.25, TE 0.3, K 0.2) were invented placeholders based on general fantasy-football intuition, not derived from any real data — in particular, kickers are conventionally considered *high*-variance (dependent on field position/game script) and 0.2 likely undersells that. Now that real trade grades exist to sanity-check against, tune these against actual output rather than guesswork.
- Structured component objects: every module above must return labeled `{ component, impact, direction, magnitude }` objects, not just raw numbers — this is what the rationale generator consumes. For multi-player trades, components should be attributable to individual assets where possible (so a 5-for-5 rationale can still call out "Lamb projects for +4.8 PPG over your current WR2" for one specific player within the larger trade) rather than only summarizing the trade as a whole.
- Template-based rationale generator: sorts structured components by magnitude, filters below a "not worth mentioning" threshold, maps each to a template string. No LLM calls in this path.
- **Rationale for both sides of the trade, not just the user's team.** Since the engine already computes grade + component breakdown per team (not just the requesting user's team), the rationale generator should run for both teams involved and the UI should let the user view the other team's rationale alongside their own — this is meant to help the user make their pitch when proposing a trade to a leaguemate directly on Sleeper/ESPN (the app evaluates, it never sends anything — see section 4's stateless-evaluation note), so it should read as a case *for* the trade from that team's perspective, not just a mirrored version of the user's own bullets.
- Trade builder UI: pick two teams, select up to 5 assets (players and/or picks) per side, see the grade and rationale for both sides side by side
- **Value-based power rankings on the League tab**: now that team-level roster valuation exists, add a ranking of teams by aggregate roster value alongside the win-loss standings shipped in Phase 2 — a second, separate ranking, not a replacement for the record-based one.

**Definition of done:** submitting a trade returns a 0–100 grade for each team, an adjusted PPG delta, and an ordered list of plain-language rationale bullets for both teams involved, each numerically traceable back to that team's own component breakdown. Explicit test coverage must include 1-for-1, uneven trades (e.g. 2-for-1), and the maximum 5-for-5 case, confirming the engine evaluates each team's full resulting roster rather than treating a multi-player trade as several independent 1-for-1 comparisons.

**Static UI shell pulled forward to Phase 1:** `/leagues/[leagueId]/trade/[opponentTeamId]` already exists as a visual-only shell — two-column player-select grid (my roster vs. the opponent's, `PlayerSelectCard`s color-coded by position, checkbox-style multi-select), a sticky footer that appears once any player is selected ("N player(s) selected" → "View Proposal"), and an expanding proposal panel listing the selected assets per side with an "Analyze Trade" button. None of it is wired to real valuation — no grading, no rationale, no asset-count cap. When this phase actually starts: swap the "Analyze Trade" button over to the real comparison endpoint, enforce the 5-asset-per-side cap, and add draft-pick assets alongside players once Phase 7 exists. The comparison result stays ephemeral client/response state — no persistence, per section 4's stateless-evaluation note.

### Phase 7 — Dynasty mode

**Re-sequenced (decided 2026-12-23):** dynasty value is a core feature for the app's primary use case, so everything in this phase except the trade-grading/rationale integration is built **immediately after the Phase 3 revisions**, ahead of Phases 4–6 — it builds on Phase 3's corrected redraft value and has no dependency on Phases 4–6. The last bullet below (dynasty components in trade grades and rationale) still waits for Phase 6. The long-term player rating is its own system, driven by the player's **age** and **current situation** (team, depth-chart role, experience — exact inputs to be confirmed before that work starts).
- Draft pick modeling: `DraftPick` entity, pick value curve by round and years-out
- Age-curve-adjusted long-term player value
- Contention window parameter per team (manual toggle or record-derived)
- Dynasty-weighted valuation: blend redraft value and long-term value per the contention weight
- Trade grading and rationale extended to surface dynasty-specific components (e.g. "this trade shifts your roster 1.5 years younger"), including for both teams per the Phase 6 both-sides rationale feature

**Definition of done:** the same trade evaluated in redraft mode vs dynasty mode for a rebuilding team produces meaningfully different grades, verified by test cases with an explicit rebuilding-team fixture.

### Phase 8 — PWA hardening
- Full offline behavior: cached rosters viewable offline, clear "last synced at X" state when offline, no stale-data-presented-as-live
- Cache strategy tuning: network-first for live data, cache-first for static assets, stale-while-revalidate for daily-refresh player metadata
- Install prompt UX for Chrome/Edge (`beforeinstallprompt`) and a manual instruction banner for iOS Safari

**Definition of done:** the app passes a Lighthouse PWA audit and behaves predictably (not silently stale) when offline.

### Phase 9 — ESPN integration
- `EspnProvider` implementing the same `LeagueProvider` interface
- Public league support (no auth) first
- Private league support: UI flow for a user to input their `SWID`/`espn_s2` cookie values, with clear instructions; encrypt at rest (application-level encryption, not just hashing, since the plaintext is needed for API calls)

**Definition of done:** a user can link a public or private ESPN league with the same downstream valuation/trade experience as Sleeper.

### Phase 10 — Trade balancing suggestions
- Balance suggestion engine: given a proposed trade with a lopsided grade for one team, search that team's roster (and, in dynasty mode, their draft picks) for additional assets that would close the gap toward a fair grade for both sides
- Approach: for the disadvantaged team, evaluate the trade with each candidate "sweetener" from the *advantaged* team's roster added, and re-run the Phase 6 comparison; rank candidates by how close the resulting grade lands to a fair-trade threshold (e.g. within a configurable band around 50) without overcorrecting into unfairness for the other side
- Prioritize the disadvantaged team's realistic asks — surplus-position or bench-tier assets from the advantaged team's roster should generally rank ahead of that team's clear starters, since those are more likely to actually be accepted, even if a starter would mathematically balance the grade faster. Surface both the "minimal add" and, where useful, a couple of alternative options rather than a single fixed suggestion.
- Reuse the Phase 6 comparison and rationale generator entirely — a suggestion is really just "re-run trade comparison with one more asset added," so this phase should not need new valuation math, only a search/ranking layer plus new UI to surface suggestions

**Definition of done:** given a trade that grades poorly for one team, the system returns at least one candidate addition from the other team's roster that brings the grade within the configured fairness band for both teams, with tests confirming suggestions are pulled only from assets the suggesting team actually owns and that a trade already within the fairness band returns no suggestions.

### Phase 11 — League-mate tendency profiles
- `OwnerTendency` entity: `teamId`, `tag` (e.g. "favors Cowboys players", "reluctant to trade RBs", "buy-low seller"), `note`, created/owned by the user who entered it — these are subjective, user-submitted observations about a specific leaguemate, not derived from any objective data source, and should be scoped private to the user who created them rather than shared league-wide
- **Keep this layer strictly separate from the objective grade.** The 0–100 grade from Phase 6 must stay driven only by scoring settings, projections, and roster context — it should never be adjusted by a tendency tag, or the grade stops meaning "is this fair" and starts meaning "will this person say yes," which is a different question and would undermine trust in the core number
- New secondary output — **predicted receptiveness** — computed only for display alongside the objective grade, not blended into it: for a tagged tendency like "favors Cowboys players," apply a configurable perceived-value multiplier to matching players (by NFL team, in this example) when generating that team's rationale and when ranking Phase 10 balancing suggestions, so a Cowboys player is more likely to surface as a suggested sweetener to that manager even if an objectively equivalent non-Cowboys player exists
- UI: an optional, clearly-labeled "notes on this manager" section per opposing team, off by default, that only affects the rationale/suggestion phrasing shown to the user — never the grade itself

**Definition of done:** the same trade produces an identical objective grade for a team regardless of whether a tendency tag is set for them, while the balancing-suggestion ranking (Phase 10) and rationale wording visibly shift when a tag is present, verified by a test that asserts grade equality and suggestion-ranking difference across the tagged/untagged cases.

### Phase 12 (future, not in this build) — Playoff odds simulation
Deferred per prior discussion. Monte Carlo season simulation, run nightly per team plus on-demand for trade deltas. Do not start this without a dedicated design pass — it has different infrastructure needs (simulation queue, materially higher compute) than everything above.

### Phase 13 (future, not in this build) — Player detail panel with news
Deferred, not yet scheduled into the build order — noted here now per the human's request so it isn't lost, same treatment as Phase 12.
- Clicking a player anywhere they appear as a card (roster views, trade builder) opens an info panel with that player's details plus relevant recent news
- **Open dependency: news source is not yet decided.** Nothing in the current stack (section 2) provides player news — Sleeper's projections endpoint covers projections only, not news. This needs the same kind of explicit provider decision made for projections in Phase 3 (evaluate options, note attribution/licensing constraints, pick one) before implementation starts, not an assumed default.
- Do not start this without first making that provider decision and confirming it with the human, consistent with AGENTS.md section 8 on third-party dependency commitments.

---

## 6. Engineering practices — instructions for the coding agent

Follow these for every phase and every feature within a phase, without exception:

### Test-driven development
- **Write the test before the implementation, always.** For every function, module, or endpoint: write a failing test that specifies the expected behavior, confirm it fails for the right reason, then write the minimum code to make it pass, then refactor with the test suite green.
- Every phase's "Definition of done" above includes explicit test scenarios — treat those as required test cases, not suggestions.
- Unit tests for pure logic (scoring math, replacement value, grade formula) should not hit the database or network — use fixtures and mocks.
- Integration tests for provider adapters (Sleeper, ESPN) should run against recorded fixture responses, not live API calls, so the suite is deterministic and doesn't get rate-limited or break when a season rolls over.
- Add a regression test any time a bug is fixed — the test should fail against the old code and pass against the fix.
- Target meaningful coverage on the valuation engine and grading logic specifically (this is the core value proposition of the app) even if peripheral UI code has lighter coverage.

### Code quality
- Favor clean, readable code over clever code. Prefer explicit names over abbreviations, small single-purpose functions over long ones.
- **Name variables for exactly what they hold, every time.** Avoid generic names (`data`, `value`, `item`, `temp`, `result`, `x`) whenever a more specific name is available — prefer `weeklyProjectedPointsByPlayer` over `data`, `replacementLevelPointsPerGame` over `value`, `startingLineupSlotsRemaining` over `count`. This applies to loop variables, intermediate calculation results, and function parameters alike, not just top-level state — a reviewer (human or agent) should be able to understand what a variable contains from its name alone, without tracing back to its assignment.
- DRY: shared logic (e.g. "compute usable games remaining," "map platform player ID to canonical ID") belongs in one place, imported everywhere it's needed — never copy-pasted across providers or modules.
- Keep the `LeagueProvider` interface as the single seam between platform-specific code and the rest of the app; platform quirks (ESPN's cookie auth, Sleeper's rate limits) stay inside their adapter and never leak into the valuation engine or UI.
- Keep the valuation engine's stages (projections → scoring adjustment → risk → team context → comparison) as separate, independently testable modules with clear input/output contracts, matching the phase breakdown above — resist the urge to collapse them into one large function for convenience.
- Type everything (TypeScript strict mode). No `any` in the valuation engine or provider adapters.
- Every module that returns a value used in the rationale (Phase 6) must return a structured, labeled object — never a bare number — so the rationale generator has something to consume.

### Process
- One phase at a time, in the order above (dependencies are ordered intentionally — e.g. Phase 4 requires Phase 1's league-wide roster data, Phase 6 requires Phases 3–5, Dynasty mode is sequenced at Phase 7, ahead of ESPN integration at Phase 9, since it extends the existing valuation engine rather than depending on a second platform integration, and Phase 10's balancing suggestions are sequenced after Dynasty specifically so they can search draft-pick assets as well as players once that's supported).
- Each phase ends with its own PR/review checkpoint against its "Definition of done" before moving to the next phase.
- Keep provider API credentials and encryption keys out of source control; use environment variables from the start (Phase 0).

---

## 7. Platform integration notes (context for whoever builds Phases 1 and 10)

- **Sleeper**: free, public, read-only REST API, no authentication for any endpoint. Rate limit is roughly 90 requests/minute per IP. The full player list endpoint is large (~5MB) and should be cached and refreshed at most once daily, per Sleeper's own guidance.
- **ESPN**: no official public API. Community-standard approach uses ESPN's internal fantasy endpoints. Public leagues need no auth. Private leagues require the user's `SWID` and `espn_s2` cookies, which can only be obtained by the user manually inspecting their browser cookies after logging into ESPN — this cannot be automated. Treat this as an unofficial integration that could break without notice.
- **NFL.com**: no meaningful public or community API exists. Out of scope for automated sync; if needed later, plan for manual roster entry as a fallback rather than scraping.
