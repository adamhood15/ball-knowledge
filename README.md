<p align="center">
  <img src="public/logo/ball-knowledge-logo-256x256.png" alt="Ball Knowledge logo" width="128" height="128" />
</p>

<h1 align="center">Ball Knowledge</h1>

<p align="center"><strong>A fantasy football tool that shows how good your team is and how to improve it, built as an installable PWA.</strong></p>

---

## What it is

Ball Knowledge connects to your fantasy league and works from *that league's*
own rules and rosters, not a generic ranking. It's being built to:

- Value and rank every player under your league's scoring and lineup slots
  (PPR, TE premium, superflex, individual defensive players and so on)
- Grade your team against the others in your league, and show where it's
  strong and where it's thin
- Recommend waiver pickups and trades that would improve it
- Analyze any trade you enter, for both sides
- Help with weekly start/sit decisions
- Show both a this-season and a long-term view in dynasty leagues

It began as a trade analyzer and has grown into a team-management tool.
The product spec and full phased build plan live in [`roadmap.md`](roadmap.md).
This README describes what currently exists and runs.

## Current state

The project is being built phase-by-phase per `roadmap.md`. As of this
writing:

- **Phase 0 — Foundation**: done. Next.js + TypeScript scaffold, PWA manifest
  and service worker shell, Postgres/Prisma schema, Auth.js login.
- **Phase 1 — Sleeper integration**: done. Link leagues by Sleeper username or
  league ID, and see every team's roster and the league's real scoring settings.
- **Phase 2 — League setup and team ownership**: done. Redraft/dynasty mode is
  detected, your own team is claimed automatically, and leagues show standings
  and read-only settings.
- **Phase 3 — Player values and data foundation**: in progress. Players show a
  real rest-of-season value under the league's scoring, colored by their rank at
  their position, kickers, defenses and individual defensive players included.
  Season length, automatic refresh and the app's own player IDs are still to come.
- **Trade builder**: the screens for picking players work, but grading isn't
  built yet.

Team grades, waiver suggestions, trade suggestions and start/sit aren't built
yet. See `roadmap.md` section 5 for the full list and order.

## Screenshots

All captured live from the running app, dark mode, mobile viewport.

| Sign in | Dashboard (empty) | Dashboard (with a league) |
|---|---|---|
| ![Sign in](docs/design/screenshots/sign-in.png) | ![Dashboard empty state](docs/design/screenshots/dashboard-empty.png) | ![Dashboard with a league card](docs/design/screenshots/dashboard-with-league.png) |

| League standings |
|---|
| ![League standings](docs/design/screenshots/league-standings.png) |

More screenshots and the full visual-language rationale behind them (color
semantics, shadow/state rules, typography) live in [`design.md`](design.md).

## Tech stack

| Layer | Choice | Notes |
|---|---|---|
| Frontend | [Next.js](https://nextjs.org) 16 (App Router), React 19, TypeScript | Server components + server actions throughout; SSR for shareable pages |
| Styling | Tailwind CSS v4 | Design tokens defined as CSS custom properties, mapped to utilities via `@theme inline` — see `design.md` |
| Database | PostgreSQL | via `pg` + Prisma's driver adapter |
| ORM | [Prisma](https://www.prisma.io) 7 | Client generated into `src/generated/prisma` on install |
| Cache | [Upstash Redis](https://upstash.com) | Player projections and league rankings |
| Auth | [Auth.js](https://authjs.dev) (NextAuth v5) | Google OAuth + email magic link (dev mode logs the link to the console instead of sending real mail) |
| PWA | Web app manifest via Next's metadata API + [`workbox-build`](https://developer.chrome.com/docs/workbox) | Service worker (`public/sw.js`) is generated from `public/sw-src.js` by a plain postbuild script (`scripts/build-service-worker.mjs`) calling Workbox's `injectManifest` directly, rather than a bundler plugin — see `roadmap.md` section 2 for why |
| League data | [Sleeper](https://sleeper.com) public API | Read-only, no auth required; `ESPN` is modeled in the schema for a later phase |
| Player projections | Sleeper's weekly projections endpoint | Free and keyless, but undocumented and for non-commercial use only — see `roadmap.md` section 2 |
| Testing | [Vitest](https://vitest.dev) (unit + integration), [Playwright](https://playwright.dev) (e2e, no tests yet) | Provider adapters are tested against recorded fixture responses (`__fixtures__/`), never live calls |
| Deployment target | Vercel + managed Postgres + managed Redis | Not yet deployed |

## Architecture

The codebase is organized around a few seams that are meant to stay stable
as the app grows (see [`CLAUDE.md`](CLAUDE.md) for the full conventions):

- **`LeagueProvider`** (`src/lib/providers/league/LeagueProvider.ts`) — the
  one interface platform-specific league code implements. `SleeperProvider`
  is the only implementation today; an `EspnProvider` lands in a later phase
  behind the same interface, so nothing outside `src/lib/providers/league/sleeper`
  needs to know which platform a league came from.
- **`ProjectionsProvider`** (`src/lib/projections/ProjectionsProvider.ts`) —
  the same pattern for player projections. `SleeperProjectionsProvider` is the only
  implementation today; swapping to a different projections source later
  shouldn't touch the valuation engine.
- **The valuation engine** (`src/lib/valuation/`) — kept as separate,
  independently-testable stages (projections → scoring adjustment → risk/
  availability → …) rather than one large function, matching the phase
  breakdown in `roadmap.md` section 5.
- **`src/lib/leagueSync/`** — turns a `LeagueProvider` snapshot into the app's own Prisma rows, and assembles the
  views (roster + projected value) the UI reads.

## Getting started

### Prerequisites

- Node.js 20+
- A PostgreSQL database
- (Optional for full functionality) an Upstash Redis database and Google OAuth
  credentials

### Environment variables

Copy these into a `.env.local` file at the repo root — see `CLAUDE.md` section 6.
None of these should ever be committed with real values.

```
DATABASE_URL
UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN
NEXTAUTH_SECRET
GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET
EMAIL_SERVER_HOST / EMAIL_SERVER_PORT / EMAIL_SERVER_USER / EMAIL_SERVER_PASSWORD / EMAIL_FROM   # production email sign-in
ESPN_CREDENTIAL_ENCRYPTION_KEY     # reserved for the ESPN phase
```

In development, email magic links are logged to the console
(`src/lib/dev-mail.ts`) instead of actually being sent, so a real SMTP
account isn't required to test sign-in locally.

### Install and run

```bash
npm install
npm run prisma:migrate   # applies the Prisma schema to DATABASE_URL
npm run dev              # starts the app at http://localhost:3000
```

### Other scripts

```bash
npm run build        # production build (also regenerates the service worker)
npm run lint          # ESLint
npm run typecheck     # tsc --noEmit, strict mode
npm test              # full unit + integration suite (Vitest)
npm run test:unit     # unit tests only
npm run test:integration  # integration tests only (needs the database in DATABASE_URL)
```

## Project structure

```
src/app/                    — Next.js routes (App Router)
src/components/              — UI components, organized by feature
src/lib/valuation/            — the valuation engine, one module per stage
src/lib/providers/league/     — LeagueProvider interface + SleeperProvider
src/lib/projections/          — ProjectionsProvider interface + SleeperProjectionsProvider
src/lib/leagueSync/           — turns provider data into app state + views
src/lib/trade/                — trade-builder support (player search, custom settings)
src/lib/leagueSettings/       — position and lineup-slot registry, scoring presets
prisma/                      — schema and migrations
docs/design/screenshots/     — screenshots referenced from this README and design.md
roadmap.md                   — product spec and phased build plan (source of truth for scope)
CLAUDE.md                    — process/workflow and code-style conventions for this repo
design.md                    — the visual design system (colors, type, shape/shadow rules)
```

## Testing philosophy

This project is built test-first (see `CLAUDE.md` section 2): a failing test
is written before the implementation it specifies, pure logic (scoring math,
valuation stages) is tested with fixtures and no network/database calls, and
provider adapters are tested against recorded fixture responses
(`__fixtures__/`) rather than live APIs, so the suite stays deterministic.
