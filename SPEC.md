# Spec: Scrobble Race on Next.js — V1

Status: implemented (2026-12-31); approved 2026-12-19. Two success criteria still need the owner's manual check (marked below). Decisions came from a grilling round, numbered Q1–Q12 and recorded in [Decisions](#decisions).

## Objective

Scrobble Race is currently one static `index.html` (about 570 lines of inline CSS and JS). Each visitor pastes their own Last.fm API key, which is kept in `localStorage` and sent from the browser straight to `ws.audioscrobbler.com`.

V1 moves the Last.fm API key **server-side**, so visitors never see, enter or store a key. To do that we will:

1. Convert the app to **Next.js** (App Router), hosted on **Netlify**.
2. Have the browser call the app's **own API route**. The route adds the key (from a Netlify environment variable) and forwards the request to Last.fm.
3. Port the JavaScript to **TypeScript** (strict mode).
4. Add **Jest** with unit tests, plus GitHub Actions CI.
5. Deliver the work as **small PRs, one at a time**, that the owner reviews personally.

**User-visible behaviour after V1:** the visitor types any Last.fm username and the race plays. There is no API-key field. Everything else stays as it is today: the three modes (rolling 12 months, cumulative, per period), the speed slider, scrubbing, play/pause, refresh, clearing the cache, and the `localStorage` data cache. Only the wording that mentions keys changes.

## Decisions

| #   | Decision                                                                                                                                                                                            |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q1  | **Open API route.** Any username can be used. The setup screen keeps a username field.                                                                                                              |
| Q2  | **The legacy page is deleted** in PR 4 (nobody uses it), and a temporary progress page takes over `/` until the React UI arrives. The legacy code survives in git history as the porting reference. |
| Q3  | **One PR at a time.** Each PR targets `main`, and the next one opens after the previous one merges.                                                                                                 |
| Q4  | **ESLint + Prettier.** Prettier defaults plus `eslint-config-prettier`.                                                                                                                             |
| Q5  | **GitHub Actions CI** runs lint, type check and tests on every PR.                                                                                                                                  |
| Q6  | **The race animation keeps working directly on the page.** A `requestAnimationFrame` hook updates the bars through refs, and the frame calculation is a tested pure function.                       |
| Q7  | **Node 24 LTS**, pinned in `.nvmrc`, `package.json` `engines` and `netlify.toml`.                                                                                                                   |
| Q8  | **CDN cache headers on the route.** Finished periods are cached for a year, everything else for 5 minutes.                                                                                          |
| Q9  | **No rate limiting in V1.** The risk is noted in the README, and rate limiting is the first follow-up if Last.fm throttles the key.                                                                 |
| Q10 | **PR 0 is this spec plus `tasks/`**, on branch `store-lastfm-api-server-side`. Each code PR after it gets a fresh branch off `main`.                                                                |
| Q11 | **No `localStorage` migration.** The old version was never used, so the cache format and storage keys are free to change.                                                                           |
| Q12 | **Wording-only UI changes** where text mentions keys. No layout or style changes.                                                                                                                   |

## Tech Stack

- Next.js 16 (App Router) and React 19
- TypeScript in `strict` mode
- Jest 30 via `next/jest` (SWC transform), `jest-environment-jsdom` and `@testing-library/react`
- ESLint (`eslint-config-next`) and Prettier (`eslint-config-prettier`)
- Node 24 LTS
- Netlify with its built-in Next.js support (OpenNext adapter, detected automatically). The secret `LASTFM_API_KEY` is set in Netlify's environment variables.
- GitHub Actions for CI

## Commands

```
Install:    npm ci
Dev:        npm run dev                  # next dev, reads LASTFM_API_KEY from .env.local
Build:      npm run build                # next build
Start:      npm run start
Lint:       npm run lint                 # eslint .
Format:     npm run format               # prettier --write .
Typecheck:  npm run typecheck            # tsc --noEmit
Test:       npm test                     # jest
Coverage:   npm test -- --coverage
```

## Project Structure

```
app/
  layout.tsx                 → <html>, fonts (next/font/google), global CSS
  page.tsx                   → renders <ScrobbleRace /> (client component)
  globals.css                → the existing styles, moved over
  api/lastfm/route.ts        → GET proxy: validates input, adds api_key, sets cache headers
lib/
  race/constants.ts          → START_YEAR, STEP, WINDOW, CAP, PALETTE, MONTHS
  race/periods.ts            → periodStarts, makeBuckets
  race/frames.ts             → buildFrames, snapshot
  race/interpolate.ts        → computeRows(frames, frameIdx) → rows to draw (pure)
  race/color.ts              → createColorMap, shade
  race/speed.ts              → sliderToSpeed, speedToSlider, monthsPerSecond
  cache.ts                   → toCache / assemble / loadCache / saveCache (storage injected)
  lastfm/types.ts            → response types for the two methods
  lastfm/validate.ts         → route input validation (pure)
  lastfm/client.ts           → browser side: calls /api/lastfm, retries, fetchCounts concurrency
components/
  ScrobbleRace.tsx           → state machine: setup | loading | race | error | empty
  Setup.tsx, Loading.tsx, ErrorPanel.tsx, RaceView.tsx
  useRaceAnimation.ts        → rAF loop plus the code that writes the bars to the page (refs)
*.test.ts(x)                 → Jest tests, colocated with the code they test
.github/workflows/ci.yml     → lint, typecheck, test
.env.example                 → LASTFM_API_KEY=
netlify.toml                 → build command, NODE_VERSION
```

## Code Style

Pure, typed functions in `lib/` with no DOM access:

```ts
export type Mode = 'rolling12' | 'cumulative' | 'period';

export interface Frame {
  y: number;
  mo: number;
  total: number;
  entries: { name: string; value: number }[];
}

export function buildFrames(
  buckets: Bucket[],
  counts: Map<string, number>[],
  mode: Mode,
): Frame[] {
  // ...
}
```

- Named exports only. Files are `camelCase.ts`, components are `PascalCase.tsx`.
- No `any`. Last.fm responses are typed and narrowed at the boundary (for example, a single `artist` arriving as an object instead of an array).
- Side effects (`fetch`, `localStorage`, `Date.now`, timers) are passed in as parameters or isolated in thin wrappers, so tests don't need global mocks.
- Prettier owns all formatting. Nobody argues about it in review.

## API Route Contract

`GET /api/lastfm?method=<m>&user=<u>[&from=<unix>&to=<unix>]`

| Input                              | Rule                                                                                                                              |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `method`                           | Must be `user.getinfo` or `user.getweeklyartistchart`, otherwise **400**                                                          |
| `user`                             | Required. Must match `^[A-Za-z][A-Za-z0-9_-]{1,14}$`, otherwise **400**                                                           |
| `from`, `to`                       | Required for the weekly chart. Must be non-negative integers with `from < to`, otherwise **400**. Not allowed for `user.getinfo`. |
| Key missing on the server          | **500** `{ error: "Server is not configured" }` (the server log names the missing env var)                                        |
| Last.fm returns `{error, message}` | **502** `{ error: "Last.fm: <message> (code N)" }`                                                                                |
| Network failure reaching Last.fm   | **502** `{ error: "Couldn't reach Last.fm" }`                                                                                     |

- On success, the response is the Last.fm JSON body, unchanged.
- `api_key` **never appears** in any response body, header, error message or client bundle.
- `Cache-Control` rules:
  - `user.getweeklyartistchart` where `to` is more than 24 hours in the past: `public, s-maxage=31536000, immutable`
  - everything else: `public, s-maxage=300`
  - errors: `no-store`

## Testing Strategy

- **Jest unit tests (the bulk):** `lib/race/*`, `lib/cache.ts`, `lib/lastfm/*`. They cover:
  - frames in all three modes
  - skipping empty leading periods
  - the rolling window boundary
  - the top-40 cut-off
  - period stepping
  - month and year bucketing in UTC
  - row interpolation: blending between frames, the top-10 cut-off, opacity by rank
  - round-tripping data through the cache, and rejecting stale or wrong-version cache data
  - the client's retry and concurrency behaviour (fake `fetch` and fake timers)
  - normalising a single artist returned as an object rather than an array
- **API route tests:** call the `GET` handler directly with a `Request` and a mocked upstream `fetch`. They cover:
  - every 400 rule
  - the missing-key 500
  - error pass-through
  - cache headers
  - an assertion that `api_key` never appears in the output
- **Component tests (light):** setup form validation and switching between states. The code that animates the bars is not tested in jsdom.
- **Coverage:** at least 90% of lines across `lib/` and `app/api/`. No threshold on components.
- **Manual check:** in the React UI PR, play a real username and compare against the legacy code (in git history) for the same user.

## Boundaries

- **Always:**
  - Run `npm run lint && npm run typecheck && npm test` before each commit.
  - Make one PR per task in `tasks/todo.md` and leave `main` building after every merge.
  - Validate all route input.
- **Ask first:**
  - Adding any runtime dependency beyond Next.js and React, or any dev dependency outside the stack above.
  - Changing how the UI looks.
  - Adding server-side storage or rate limiting.
  - Netlify configuration beyond the build command and Node version.
- **Never:**
  - Commit `LASTFM_API_KEY`, `.env.local` or a real key in test fixtures.
  - Read the key in client code or from a `NEXT_PUBLIC_*` variable.
  - Push directly to `main`.

## Success Criteria

- [x] No Last.fm API key appears in the browser: not in network requests, the JS bundle, `localStorage` or the UI. To check: in DevTools, filter network requests for `api_key`, and run `grep -r api_key .next/static`. Both should find nothing.
- [x] The setup screen asks only for a username.
- [ ] The ported `buildFrames` and `computeRows` match the legacy behaviour. Unit tests encode the legacy rules, and a manual check on a real username confirms it. _Unit tests done; manual comparison with the legacy page pending (owner)._
- [x] All existing controls work: play/pause, scrub, the three modes, speed, refresh, clear cache, change username.
- [x] `npm run build`, `lint`, `typecheck` and `test` all pass locally and in CI. Coverage in `lib/` and `app/api/` is at least 90%.
- [ ] The Netlify deploy preview works with `LASTFM_API_KEY` set. _Pending (owner)._
- [x] Invalid input to `/api/lastfm` gets a 400 and is never forwarded to Last.fm.
- [x] Finished weekly periods return `s-maxage=31536000`.
- [x] Delivered as the PR sequence in `tasks/plan.md`, each PR reviewable on its own.

## Out of Scope (Deferred)

- **Rate limiting on the route.** It needs persistent storage. It's the first follow-up if Last.fm throttles the key (Q9).
- **Server-side storage of chart data** (for example Netlify Blobs) beyond CDN headers.
- **Last.fm OAuth sign-in.** It isn't needed when we only read public data.
- **A "bring your own key" fallback.** It defeats the goal of V1.
- **End-to-end tests** (Playwright).
- **A React-first animation rewrite** (Q6).
- **A visual redesign, CSS modules or Tailwind.**

## Open Questions

None.
