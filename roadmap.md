# Ball Knowledge — Project Roadmap

**Purpose of this document:** the phased build plan for Ball Knowledge, a fantasy football team-management PWA. It is the source of truth for *what* to build. Each phase is shippable and testable on its own before moving to the next.

---

## 1. Product summary

Connect your fantasy league, see how good your team is compared with the rest of the league, and get clear next steps to improve it.

The app:
1. Syncs a user's leagues (rosters, scoring settings, members), from Sleeper first and other platforms later
2. Values and ranks every player under that league's own scoring and lineup slots
3. Grades and ranks each team against the others in its league, showing its strongest and weakest positions
4. Recommends moves that improve the team: waiver pickups (with who to drop) and trades
5. Analyzes any trade the user enters, for both sides, with plain-language reasons
6. Helps with weekly start/sit decisions
7. Supports redraft and dynasty leagues; dynasty leagues get both a this-season and a long-term view

The app advises. It never makes a move, sends a trade or changes a lineup on the user's platform.

**Who it's for:** a personal project today, built so it could be released commercially (Phase 13).

**History:** the app began as a trade analyzer. It became a broader team-management tool on 2026-12-28, when the phases after Phase 3 were rewritten and renumbered (see the table at the start of section 5).

**Architecture priorities** (data reliability first) are in `CLAUDE.md` and apply to every phase.

---

## 2. Tech stack

| Layer | Choice | Notes |
|---|---|---|
| Frontend | Next.js (React, TypeScript) | SSR for shareable trade pages, PWA-friendly |
| Styling | Tailwind CSS | |
| Backend | Node.js/TypeScript, colocated in Next.js API routes or a separate Nest/Express service if it outgrows API routes | One language across stack |
| Database | PostgreSQL | Relational fit for league → team → roster → player |
| ORM | Prisma | Type-safe, migration-friendly, pairs well with TDD |
| Cache | Redis | Player projections, league rankings, refresh timestamps |
| Auth | Auth.js (NextAuth) | Google OAuth + email/magic link |
| PWA | Web app manifest via Next.js metadata API + `workbox-build` | Service worker (`public/sw.js`) is generated from `public/sw-src.js` by a plain postbuild script calling `workbox-build`'s `injectManifest` directly — not a next.config bundler plugin. `next-pwa` is unmaintained (last published 2022) and, like `@serwist/next`, hooks `next.config`'s `webpack()` function, which hard-errors under Next.js 16's Turbopack-by-default build. `@serwist/turbopack` is a newer, less-proven alternative. Decided in Phase 0; see that phase's PR for the full comparison. |
| Testing | Vitest (unit/integration), Playwright (e2e) | See section 7. Playwright is installed, but no e2e tests exist yet |
| NFL calendar and bye weeks | ESPN's free public API (planned) | No key needed. Replaces Sleeper's week lookup and the hand-kept bye-week table; Phase 3, step 2 |
| Background jobs | Upstash QStash (planned) | Scheduled, retried refresh jobs; Phase 3, step 4 |
| Player projections | Sleeper's weekly projections endpoint | Free, no API key, no per-position cap — undocumented and licensed for non-commercial use only; revisit (a commercial Sleeper license, or a paid provider like SportsData.io/Fantasy Nerds) before the app leaves personal/non-commercial use — see note below |
| Deployment | Vercel (frontend/API) + managed Postgres (Supabase/Neon/RDS) + managed Redis | |

**Projections provider decision (actual, as of Phase 3):** use Sleeper's own weekly projections endpoint (`https://api.sleeper.app/projections/nfl/{season}/{week}`) — undocumented, but free, no API key, and returns every fantasy-relevant player for a given week in one call, matching this app's own canonical stat keys with no translation needed. It's licensed for non-commercial use only and could change or disappear without notice since it isn't part of Sleeper's official documented API; fine for personal league use, but revisit (a commercial Sleeper license, or a swap to a paid provider such as SportsData.io or Fantasy Nerds) before this app takes on any commercial dimension (Phase 13). The `ProjectionsProvider` interface (`src/lib/projections/ProjectionsProvider.ts`) exists specifically so that swap doesn't touch the valuation engine itself — `SleeperProjectionsProvider` is just today's implementation of it.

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

**Reserve retro effects for a handful of moments**, not the whole UI: the grade reveal (team or trade), the app header/wordmark, and confirmation moments (e.g. a trade proposal being sent) are where glow, the grid motif, and scanlines earn their place. Rosters, scoring settings tables, and the trade builder itself should carry the same color and type language but stay closer to a plain, high-contrast card treatment — dense data is exactly where heavy chrome effects hurt readability most.

**Other decisions carried over from earlier discussion:**
- Player headshots: source from Sleeper's free image CDN (`sleepercdn.com`), keyed off the player IDs already pulled during roster sync — no additional integration cost for leagues on Sleeper.
- Accessibility: validate WCAG AA contrast on both modes before finalizing exact hex values, especially for grade color-coding (a low grade vs. a high grade should be distinguishable by more than hue alone).
- Progressive disclosure: lead with the grade as the clear focal point on the dashboard and on any trade result; expand supporting detail (component breakdown, both-sides rationale, balancing suggestions) rather than surfacing all of it at once.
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
Player          — id (the app's own), one column per platform ID (sleeperId, espnId…), name, position,
                   nflTeam, byeWeek, injuryStatus
                   [today: canonicalId is Sleeper's ID, plus platformIdCrosswalk (jsonb); Phase 3, step 5]
Projection      — not a table: weekly projections are cached per player in Redis
DraftPick       — id, leagueId, ownerTeamId, season, round, originalTeamId (dynasty only; Phase 4)
OwnerTendency   — teamId, tag, note, createdByUserId (private leaguemate notes; Phase 9)
```

`scoringSettings` and `rosterConstruction` are JSON blobs because scoring stat categories and starting lineup slot configurations vary in shape across leagues, platforms, and phases — don't force a rigid relational schema on data that's inherently flexible. `rosterConstruction` should be a list of starting slots and counts (e.g. `{ QB: 2, RB: 2, WR: 2, FLEX: 2, TE: 1, BENCH: 6 }` for a two-QB, double-flex league) rather than hardcoded columns — every downstream module that reasons about starting lineups (positional need, scarcity, the lineup optimizer) must read from this config rather than assuming a standard 1QB/2RB/2WR/1TE/1FLEX layout.

**Trade evaluation is stateless** (decided 2026-10-23: the app only advises — it never delivers a trade to another user or executes anything on Sleeper/ESPN, so an earlier plan to let users send/accept/reject/counter trades in-app, with a `TradeProposal` status workflow and notifications, was dropped before being built). The trade comparison endpoint (Phase 8) returns a typed result — grade, `componentBreakdown` (jsonb-shaped, but part of the API response type, not a persisted column), rationale per team — directly to the UI. Nothing about a hypothetical trade is persisted: no `TradeProposal`, `TradeGrade`, or `Notification` entity, no accept/reject/counter workflow, no delivery to another user. Evaluating a trade is just running the valuation engine against two hypothetical post-trade rosters and showing the result once; if the user wants to actually make the trade, they do it on Sleeper/ESPN directly, since neither platform's API lets a third party execute a trade on a user's behalf regardless.

---

## 5. Feature phases

Each phase is a milestone: build it, test it, ship it, then move on. Tests are written before the implementation, in every phase (section 7).

**Status**

| Phase | Status |
|---|---|
| 0 — Foundation | Done |
| 1 — Sleeper integration | Done |
| 2 — League setup and team ownership | Done |
| 3 — Player values and data foundation | **In progress** (see its step list) |
| 4 — Dynasty value | Next |
| 5 — Lineup calculator and roster strength | |
| 6 — Team grades and league dashboard | |
| 7 — Waiver wire | |
| 8 — Trade analyzer | |
| 9 — Trade suggestions | |
| 10 — Weekly start/sit | |
| 11 — Offline support and polish | |
| 12 — More platforms | |
| 13 — Ready for commercial release | |

**Old phase numbers.** Code comments and PRs from before 2026-12-28 use the old numbers:

| Old | Now |
|---|---|
| 4 Roster context, 5 Lineup optimizer | 5 |
| 6 Trade comparison and grading | 8 (power rankings: 6) |
| 7 Dynasty mode | 4 |
| 8 PWA hardening | 11 |
| 9 ESPN integration (10 in some older comments) | 12 |
| 10 Trade balancing, 11 League-mate profiles | 9 |
| 12 Playoff odds, 13 Player news | Later ideas |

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
- **Roster display**: grouped by position (QB, RB, WR, TE, K, DEF, DL, LB, DB), each group sorted by projected value, as compact player cards in two columns (one on mobile). This replaced a starters-then-bench table on 2026-12-23, because the app is about evaluating a roster, not setting a lineup.
- **Player names must always resolve** — a roster view can never show "Unknown player." The routine daily crosswalk refresh is staleness-gated per Sleeper's guidance, but any roster-display code path additionally checks whether its specific players are missing from the crosswalk and forces a targeted refresh if so, bypassing the daily gate only when data is verifiably incomplete.
- **Full post-sync flow**: login → paste league ID → loading indicator (in place of the form, not just a disabled button) until team names are pulled — the full player crosswalk continues in the background and never blocks this — → "Select Your Team": every synced team as a square 1:1 card (Sleeper avatar + team name, hover glow per the design system) → clicking a card claims that team and immediately shows its roster.
- **Navigation**: a bottom bar with a league switcher (showing the current team), a center **Trade** button to the trade builder, and **Account**. Inside a league, pages show the user's own team, every team with standings, a single team's roster (with a "Trade" action when it isn't the user's), and league settings.
- **Scoring settings placement**: not shown inline on the main league page; they live on `/leagues/[leagueId]/settings` with the roster construction.
- **Scoring settings labels**: stat categories must use human-readable labels (e.g. "Block Kick", not `blk_kick`), not Sleeper's raw internal stat codes. Point values are rounded to the nearest hundredth for display, since raw platform settings can carry floating-point noise (e.g. `0.03999999910593033`).
- **Scoring settings order**: grouped by category — QB/passing stats first, then RB/rushing, then WR/receiving, then defense/DST, then special teams/kicking — rather than whatever order the platform's raw JSON happens to have.

### Phase 2 — League setup and team ownership
- **League mode — auto-detected from the platform**: `SleeperProvider` reads league type off Sleeper's `settings.type` field (0 = redraft, 1 = keeper, 2 = dynasty) during sync and stores it on `League.mode` automatically, no user input required. Display the current mode in a small card next to the league name wherever the league name appears.
- **`/leagues/[leagueId]/settings` is display-only.** It shows the league's current scoring settings and roster construction as read-only tables — no edit controls, no save actions. A league's settings come from its platform and are refreshed on re-sync. If in-place editing of an existing league's settings is wanted later, that's new, explicitly-scoped work — not an assumed extension of this page.
- **Roster cards**: a square player headshot (Sleeper CDN, per section 3) in a bordered box, the NFL team abbreviation, bye week, injury status, and a color-coded value badge. Bye week and value began as placeholders here; both have been real data since Phase 3.
- **League standings on the League tab**: show team records (wins/losses/ties, points for/against) using roster data already pulled during Sleeper sync — no new data dependency. (A second ranking, by team grade, comes in Phase 6.)
- **Team ownership auto-matching**: when a user syncs a Sleeper league, whichever roster's platform owner id matches their own linked Sleeper account (`LinkedCredential`) is claimed as theirs automatically (`Team.ownerId`). Every other roster in the league stays unclaimed until whoever actually owns it also signs in and syncs that same league.

**Definition of done:** `/leagues/[leagueId]/settings` shows the current scoring settings and roster construction as read-only, with no edit controls present. A synced league shows its redraft/dynasty mode automatically, displayed next to the league name. Roster pages show headshot, team abbreviation, bye week, and a color-coded value score per player. The League tab shows win-loss standings. Syncing a league auto-claims the syncing user's own roster via their linked Sleeper account, and roster views correctly distinguish "my team" from every other team in the league.

### Phase 3 — Player values and data foundation
The valuation engine's first three stages, each with its own test suite:
1. **Raw projections ingestion** — pull each remaining week's real per-player stat-line projection and injury risk from Sleeper's weekly projections endpoint (see section 2's provider decision), behind a `ProjectionsProvider` interface so a different provider can be swapped in later without touching the rest of the engine
2. **Scoring adjustment** — convert raw stat projections into league-specific fantasy points using the league's `scoringSettings`
3. **Risk & availability adjustment** — bye-week-aware "usable games remaining" calculation over the league's own season window. Injury availability comes from the projections themselves (see below), not a separate discount.

**Definition of done:** given a player and a league, the engine returns a single league-adjusted, risk-adjusted projected value, with unit tests covering PPR, Half-PPR, and Standard scoring explicitly (not just PPR vs standard), TE premium, kicker and defense/DST scoring against the league's own kicking/defense settings, bye-week-passed vs not-passed, a season window that ends at the league's championship week rather than NFL week 18, and an explicit test confirming the engine applies **no additional injury discount** on top of the projections. Provider integration tests run against recorded Sleeper projections fixture responses, not live calls, consistent with the fixture-based testing approach in section 7. The six steps below are done as well.

**Phase 3 revisions (decided 2026-12-23, after running the engine against a real league).** Each is marked with whether it's built:
- **No separate injury discount.** *(Built.)* Sleeper's weekly projections already zero out a player for the weeks they're expected to miss (verified live: every Out/PUP/Suspended player and ~96% of IR players project 0 for the current week, and some IR players project non-zero again in later weeks as they're expected back). The original flat multiplier (Questionable ×0.9, Out ×0.65 on the whole remaining season) double-counted injuries, so it's removed.
- **Score every projected stat the league scores.** *(Built.)* The scoring stage originally read only 9 offensive stat categories, so kickers and defenses were always worth 0 and 32 of a real league's 42 non-zero scoring rules were ignored. Sleeper's projections use the same stat keys as league scoring settings (including pre-flagged points-allowed/yards-allowed tiers), so every projected stat is scored against the matching league setting; a league with no kicking/defense settings naturally gives those positions 0.
- **Season window from the league's schedule.** *(Not built: values still run through NFL week 18. Step 2.)* Remaining weeks run through the league's championship week (derived from its Sleeper playoff settings), not a fixed NFL week 18.
- **Bye weeks from a live source.** *(Not built: they still come from a hand-kept 2026 table. Step 2.)* A team's bye is the regular-season week it has no game, read from ESPN's NFL calendar.
- **Fresh player data on app open.** *(Not built: player details refresh only when a league is synced. Step 4.)* Injury statuses refresh from the weekly projections feed (which carries each player's current status) when the app opens, at most every ~15 minutes, shared across users — the full ~5MB player list stays on Sleeper's once-a-day guidance. This sits behind a subscribable player-update source interface so a real push feed (Sleeper has no webhooks or streaming API; a paid provider might) can replace polling later without touching consumers.
- **Individual defensive players (IDP), added 2026-12-24.** *(Built.)* Leagues with IDP slots (DL, LB, DB, IDP_FLEX) value, rank and tier their defenders like any other position. Sleeper's weekly projections already include IDPs with `idp_*` stats that match league scoring keys, so no extra endpoint is needed; Sleeper's detailed positions (DE/DT/NT, OLB/ILB, CB/S/SS/FS) are grouped into the DL/LB/DB positions league slots use. Whether a league uses IDPs falls out of its own lineup slots and scoring — no per-league switch.
- **Labeled components and a real value badge.** The badge shows the real projected value *(built)*. Each stage returns labeled `{ component, impact, direction, magnitude }` objects *(not built: step 6)*.

**Provider history:** this phase originally planned to use the FantasyPros public API (see section 2's original decision). That didn't hold up on the free tier — every response capped at the top 10 players per position, and week-specific queries (`?week=N`) returned no data at all — so there was no way to get real per-week projections for a full league's rosterable pool. `FantasyProsProvider` was built, then replaced with `SleeperProjectionsProvider` (commit `2855c82`): Sleeper's own undocumented weekly projections endpoint, free, no API key, no per-position cap, and returns real data for any specific week. See section 2 for the licensing caveat (non-commercial use only) that comes with that swap.

**Steps to finish Phase 3 (agreed order).** Each is its own branch or small set of PRs, and stops for review before the next:
1. **Position and lineup-slot registry, with slot-driven rankings**
   - [x] One registry for every position and slot, with `SUPER_FLEX` as the only superflex name (PR #12)
   - [ ] Sleeper adapter: read `fantasy_positions`, translate slot names, flag unknown slots, check real lineups on sync
   - [ ] Slot-driven ranking lists, replacing the IDP special case
   - [ ] Position rank and flex rank on player cards
2. [ ] **Season window** through the league's championship week, with the NFL calendar and bye weeks from ESPN behind `NflCalendarProvider`
3. [ ] **Cache versioning**: deploy-scoped keys plus shape checks on read
4. [ ] **Background refresh** on Upstash QStash, with a gentler development fallback: injury statuses and projections when the app opens, and **rosters, records and league settings**, which today update only when a league is synced by hand. Pages show when their data was last updated.
5. [ ] **The app's own player IDs** (one column per platform) and stat vocabulary, with shared adapter contract tests, including sample data from a second platform to catch hidden Sleeper assumptions
6. [ ] **Valuation output contract**: labeled components, carrying both rest-of-season and dynasty values

Rank numbering stays at 3× starters until reviewed against real rankings.

**Architecture decisions (decided 2026-12-28) — details of the steps above:**
- **Own player IDs.** The app issues its own player ID, independent of Sleeper, ESPN or any other source. Each platform's ID is its own unique, indexed column on `Player` (`sleeperId`, `espnId`, later `yahooId` — one column per platform, added when the platform is), replacing the `platformIdCrosswalk` JSON; roster snapshots, caches and valuations store only the app's ID. Replaces using Sleeper's `player_id` as `Player.canonicalId`.
- **App stat vocabulary.** Sleeper's stat names are the app's canonical stat keys; every other projections/stats provider translates into them inside its own adapter.
- **Shared adapter contract tests.** One test suite every `LeagueProvider` / `ProjectionsProvider` implementation must pass against its own recorded fixtures.
- **Single position and lineup-slot registry.** One module defines the app's positions and lineup slots (eligibility, display order, colors); every consumer reads from it. Platform vocabulary (Sleeper's `SUPER_FLEX`, ESPN slot IDs) is translated in each adapter; a league's own slots and a player's own eligible positions come from the synced platform data, not code.
- **Slot-driven rankings.** A league's ranking lists come from its own lineup slots: a list per position it has a slot for, and a list per flex-type slot (FLEX, SUPER_FLEX, IDP_FLEX…) holding every eligible player. Replaces the special-cased IDP rule. Only slots the league actually has get lists. A flex list's starter count scales with the league (teams × eligible starting slots); ranks are numbered to 3× starters and anyone below shows as unranked. Player cards show both the position rank and the flex rank, each color-coded (to be revisited after seeing it).
- **Every slot type, handled from the start (do early).** The registry covers each of Sleeper's lineup slot types — QB, RB, WR, TE, K, DEF, DL, LB, DB, FLEX (RB/WR/TE), WRRB_FLEX (RB/WR), REC_FLEX (WR/TE), SUPER_FLEX (QB/RB/WR/TE), IDP_FLEX (DL/LB/DB), BENCH/IR/TAXI — and every consumer (starter counts, ranking lists, badges, custom leagues) reads it.
- **Sleeper's slot names are the app's slot names** (`SUPER_FLEX`, not `SUPERFLEX`); custom leagues use them directly, and every other platform's slot vocabulary is translated in its adapter from the outset. The one exception is bench, stored as `BENCH` rather than Sleeper's `BN`. What each slot accepts isn't in Sleeper's API, so the registry defines it, unknown slot names are flagged rather than guessed, and each sync checks real lineups against the registry and logs any player in a slot the registry says he can't fill.
- **NFL calendar from ESPN's free public API**, not Sleeper: current season and week, the week calendar, and each team's bye week, behind an `NflCalendarProvider` interface. League-specific settings (playoff weeks) still come from each league's own platform.
- **Two values in dynasty leagues.** Every player has a rest-of-season value; dynasty leagues also get a long-term dynasty value. Redraft leagues never show the dynasty value; dynasty leagues show both on the same player card — no win-now/future toggle, since a forgotten toggle would silently mislead.
- **Background jobs via Upstash QStash.** Scheduled, retried refresh jobs call protected job routes, built as they would be without rate limits; development uses a gentler fallback so local work doesn't burn through Sleeper's limits. Pages read caches, with the current on-demand refresh kept as a fallback.
- **Cache versioning:** cache keys are scoped to the deployment (fresh caches each deploy), and every cached entry is checked against its expected shape on read, with a mismatch treated as a miss.

**Position rankings (built 2026-12-23).** Every NFL player (free agents included) is ranked at their position by rest-of-season projected points per week under the league's scoring; league-wide starters per position are counted from `rosterConstruction` × team count, with each FLEX/SUPER_FLEX/REC_FLEX/WRRB_FLEX spot going to the best-projected eligible player (`countLeagueStartersByPosition`, tested against both a 1-QB and a superflex fixture). The roster value badge is colored by the resulting six-tier scale (blue top 5 → dark green → light green → yellow ≈ waiver level → orange → red; see design.md). Rankings are rebuilt out of band via `after()` and cached per league per week as a small table, never the bulk projections. Phase 5's roster strength should build on these.

### Phase 4 — Dynasty value
A long-term value for every player, separate from the rest-of-season value. It is its own system, driven by the player's **age** and **current situation** (team, depth-chart role, experience).
- Long-term player value, adjusted by an age curve per position
- `DraftPick` entity, with a pick value curve by round and years out
- Dynasty rankings alongside the rest-of-season rankings, built from the same league slots
- Player cards in dynasty leagues show both values. Redraft leagues never show the dynasty value. There is no win-now/future switch: someone forgetting to change it would be silently misled.

**Confirm before starting:** the exact inputs and where they come from (section 6, open questions).

**Definition of done:** in a dynasty league, every rostered player shows a rest-of-season value and a dynasty value; a redraft league shows only the first. Tests cover a young player and an aging one with similar rest-of-season values ending up with clearly different dynasty values, and draft picks losing value by round and by years out.

### Phase 5 — Lineup calculator and roster strength
Everything after this phase depends on it: team grades, waiver suggestions, trades and start/sit all ask "how good is this roster?" and "how much better does this move make it?"
- **Weekly lineup calculator:** given a roster, player eligibility, the league's own slots and bye weeks, find the lineup that scores the most projected points. Generic over the slot configuration, never a hardcoded layout.
- **Season total:** run it for every remaining week through the league's championship week. Bye-week cover is credited here, because the backup starts that week.
- **Bench strength:** how well the roster is protected if a starter gets hurt. A backup counts for more when he is clearly better than what's on the waiver wire and covers a position where the team is thin.
- **Positional strength:** surplus, adequate or thin at each position, judged against the league's own slots and compared with the rest of the league.
- **Improvement measure:** compare a roster before and after a move, and return the lineup gain and the bench change as separate labeled components. The lineup gain matters most. How much the bench counts is tuned against real leagues.

Build on `leaguePositionRankings` and `countLeagueStartersByPosition` for waiver-level players rather than working that out again.

**Definition of done:** tests confirm that adding a redundant player at an already-deep position produces a near-zero lineup gain; that filling a hole produces a large one; that a useful backup improves bench strength while a surplus one doesn't; and that bye weeks are covered. Each is repeated against a two-QB or superflex fixture.

### Phase 6 — Team grades and league dashboard
The first screen when a user opens a league. It answers "how good is my team, and what should I do next?"
- **Team grade, compared with the other teams in the league**, from Phase 5's lineup and bench measures, plus the team's overall rank.
- **Dynasty leagues show two grades side by side:** this season and long term. Draft picks count toward the long-term grade. Redraft leagues show only the season grade.
- **Strongest and weakest positions**
- **Top three recommended moves**, ranked by projected improvement. Waiver moves fill this from Phase 7, and trades join in Phase 9; until then the space is left out, not filled with placeholders.
- The dashboard will grow. Build it from independent sections so more can be added without reworking it.
- The League tab gains a ranking by team grade, next to the win-loss standings and not replacing them.

**Definition of done:** opening a league shows the user's grade, rank, and strongest and weakest positions, all checked at 375px. Tests confirm that grades are relative to the league (the same roster grades differently in a strong and a weak league), and that redraft leagues show one grade and dynasty leagues two.

### Phase 7 — Waiver wire
- **Browse available players:** every unrostered player, with the same value badges and position/flex ranks as roster pages. Rankings already include free agents.
- **Add/drop suggestions**, ranked by Phase 5's improvement measure, such as "add Player A, drop Player B: +18 lineup points, stronger bench at receiver."
- When the roster is full, every suggestion names who to drop and counts what is lost as well as gained. With an open roster spot, no drop is suggested.
- In dynasty leagues, each suggestion shows its effect on this season and on the long term, and warns before suggesting a drop with strong long-term value.
- Suggestions feed the dashboard's top three moves.

**Definition of done:** the page lists only players unrostered in that league. Tests cover a full roster, an open spot, a drop that costs more than the add gains (never suggested), and the dynasty warning.

### Phase 8 — Trade analyzer
Grades any trade the user enters, fair or not.
- Compare both teams' full rosters before and after the trade, using Phase 5's measures. Up to 5 players or picks per side; a 5-for-5 is never treated as five separate 1-for-1 trades.
- **Grade:** a 0–100 score per team, from lineup gain, positional need, risk change and overall value fairness.
- **Check the variance guesses** in `heuristicVariance.ts` against real grades. They are football intuition, not derived from data.
- **Rationale for both sides:** plain-language reasons built from templates and the labeled components. No LLM calls. The other team's reasons read as the case *for* the trade from their side, so the user can make their pitch.
- In dynasty leagues, show the trade's effect on this season and on the long term.
- **Trade builder:** connect the existing screens to real results. `/trade/new` is a setup → player search → results flow for a synced league or custom settings, and `/leagues/[leagueId]/trade/[opponentTeamId]` compares two teams' rosters. Neither grades anything yet.
- Evaluation is stateless (section 4): nothing is saved, and nothing is sent to another user.

**Definition of done:** a trade returns a 0–100 grade for each team, the change in projected points, and ordered reasons for both teams, each traceable to that team's own numbers. Tests cover 1-for-1, 2-for-1 and 5-for-5 trades, and a dynasty trade that helps now and hurts later.

### Phase 9 — Trade suggestions
The app looks for trades worth offering, such as sending a surplus running back to a team that is thin there for a receiver the user needs.
- **Suggest trades where both teams come out better**, reasonably fair in overall value. Start with 1-for-1, then add larger trades.
- Every suggestion shows:
  - **Your gain:** how much your team improves over the rest of the season
  - **Their side:** whether it helps them, hurts them or changes little, and why
  - **Acceptance score:** 1–10, how likely the other manager is to say yes. It is an estimate from how much it helps them, how fair it is, and whether they'd give up a star. Never shown as a percentage unless real outcomes back it up.
- In dynasty leagues, each suggestion shows its effect on both this season and the long term. Which moves come first follows the team's two grades, and the app says why ("showing win-now moves because you're 2nd this season").
- **Balancing:** for a lopsided trade in the analyzer, suggest what to add to make it fair, preferring surplus and bench players over starters.
- **Private notes on leaguemates** (e.g. "favors Cowboys players"): optional, visible only to the user who wrote them. They can change the acceptance score and the order of suggestions, **never the trade grade**.
- Searching a whole league for trades is heavy work. It runs in the background, never while a page loads.
- Suggestions join the dashboard's top three moves.

**Definition of done:** tests confirm that suggested trades improve both teams, use only players each team owns, and include both teams' effects and an acceptance score; that a fair trade gets no balancing suggestion; and that a leaguemate note changes the acceptance score or order while the trade grade stays identical.

### Phase 10 — Weekly start/sit
- The user's best lineup for the week next to their current one, with each change and its gain, such as "start Player A over Player B: +3.2 points."
- Uses Phase 5's weekly calculator. No second lineup calculation.
- Shows current injury status, and when the data was last updated.

**Definition of done:** tests cover an already-best lineup (no changes suggested), a starter on bye, an injured starter, and flex slots. The app never changes a lineup on the platform; it only advises.

### Phase 11 — Offline support and polish
- Cached rosters viewable offline, with a clear "last synced at X" and no stale data presented as live
- Network-first for live data, cache-first for static assets, stale-while-revalidate for daily player details
- Install prompt for Chrome/Edge (`beforeinstallprompt`) and a manual instruction banner for iOS Safari

**Definition of done:** the app passes a Lighthouse PWA audit and behaves predictably (not silently stale) when offline.

### Phase 12 — More platforms
Each platform implements the same `LeagueProvider` interface and passes the shared adapter tests. Confirm the order before starting.
- **ESPN:** public leagues first, with no login. Private leagues need the user's `SWID`/`espn_s2` cookies, with clear instructions, encrypted at rest (application-level encryption, not hashing, since the plaintext is needed for API calls).
- **Yahoo:** research its official API, sign-in and terms before committing.
- **NFL.com:** only if a usable connection exists (section 8). Don't promise it to users.

**Definition of done:** a user can link a league from the new platform and get the same grades, rankings and suggestions as on Sleeper, with no changes outside that platform's adapter, sign-in and link screens.

### Phase 13 — Ready for commercial release
The app is a personal project today, built so it could be released commercially. Before charging anyone:
- Replace or license the projections source. Sleeper's projections endpoint is undocumented and licensed for non-commercial use only.
- Check the commercial terms of every other data source, including league data, headshots, team logos and the NFL calendar.
- Review security, privacy and account deletion for users' linked accounts.

**Definition of done:** every data source the released app uses has terms that allow commercial use, recorded in section 2.

### Later ideas (not scheduled)
- **"Never suggest dropping"** markers on players
- **An overall team grade that doesn't depend on the league**, as an extra beside the league-relative one
- **Playoff odds simulation.** Needs its own design pass first: a simulation queue and much more computing than anything above.
- **Player detail panel with news**, opened from any player card. Needs a news source decision first.

---

## 6. Open questions

Ask before starting the phase each one affects:
- **Dynasty inputs (Phase 4):** exactly which age, role and situation data, and from where?
- **Trade grade in dynasty leagues (Phase 8):** one 0–100 grade with both effects shown beside it, or two grades?
- **Platform order (Phase 12):** ESPN or Yahoo first?

---

## 7. Engineering practices — instructions for the coding agent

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
- Keep the `LeagueProvider` interface as the single seam between platform-specific code and the rest of the app; platform quirks (ESPN's cookie auth, Sleeper's rate limits, any platform's IDs, slot names and stat names) stay inside their adapter and never leak into the valuation engine or UI.
- Keep the valuation engine's stages (projections → scoring adjustment → risk → team context → comparison) as separate, independently testable modules with clear input/output contracts, matching the phase breakdown above — resist the urge to collapse them into one large function for convenience.
- Type everything (TypeScript strict mode). No `any` in the valuation engine or provider adapters.
- Every module that returns a value used in the rationale (Phase 8) must return a structured, labeled object — never a bare number — so the rationale generator has something to consume.

### Process
- One phase at a time, in the order above. The order follows real dependencies: values need reliable data (Phase 3), grades and suggestions need the lineup calculator (Phase 5), and trade suggestions need the trade analyzer (Phase 8).
- Each phase ends with its own PR/review checkpoint against its "Definition of done" before moving to the next phase.
- Keep provider API credentials and encryption keys out of source control; use environment variables from the start (Phase 0).

---

## 8. Platform integration notes

- **Sleeper**: free, public, read-only REST API, no authentication for any endpoint. Its docs say to stay under 1,000 requests a minute or risk an IP block. The full player list endpoint is large (~5MB) and should be cached and refreshed at most once daily, per Sleeper's own guidance.
- **ESPN**: no official public API. Community-standard approach uses ESPN's internal fantasy endpoints. Public leagues need no auth. Private leagues require the user's `SWID` and `espn_s2` cookies, which can only be obtained by the user manually inspecting their browser cookies after logging into ESPN — this cannot be automated. Treat this as an unofficial integration that could break without notice.
- **Yahoo**: not researched yet. Check its official API, sign-in and commercial terms before Phase 12.
- **NFL.com**: no meaningful public or community API exists. Out of scope for automated sync; if needed later, plan for manual roster entry as a fallback rather than scraping.
