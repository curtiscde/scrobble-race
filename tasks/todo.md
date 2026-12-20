# Todo: Scrobble Race on Next.js — V1

One task = one PR against `main`. Open the next one only after the previous one merges. See [plan.md](plan.md).

- [ ] **PR 0: Spec and plan**
  - Acceptance: `SPEC.md`, `tasks/plan.md` and `tasks/todo.md` reviewed and merged.
  - Verify: you approve the PR.
  - Files: `SPEC.md`, `tasks/plan.md`, `tasks/todo.md`

- [ ] **PR 1: Next.js + TypeScript scaffold**
  - Acceptance:
    - `npm run build`, `lint` and `typecheck` pass.
    - `/` redirects to `/legacy/`, which serves the unchanged legacy app.
    - Prettier is configured.
    - Node 24 is pinned in `.nvmrc`, `engines` and `netlify.toml`.
    - `.gitignore` covers `.next`, `node_modules` and `.env*.local`.
  - Verify: `npm ci && npm run build && npm run lint && npm run typecheck`, then `npm run dev` and open `/`. Check the Netlify deploy preview, if the site is connected.
  - Files: `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `.prettierrc`, `.nvmrc`, `netlify.toml`, `.gitignore`, `app/layout.tsx`, `app/page.tsx`, `public/legacy/index.html` (moved)

- [ ] **PR 2: Jest + CI**
  - Acceptance:
    - `npm test` runs Jest via `next/jest`.
    - Coverage is collected from `lib/**` and `app/api/**`.
    - `lib/race/speed.ts` is ported, with tests.
    - CI runs `npm ci`, `lint`, `typecheck` and `test` on PRs and passes.
  - Verify: `npm test -- --coverage`, and CI is green on the PR.
  - Files: `jest.config.ts`, `jest.setup.ts`, `package.json`, `lib/race/speed.ts`, `lib/race/speed.test.ts`, `.github/workflows/ci.yml`

- [ ] **PR 3: Race logic in TypeScript**
  - Acceptance:
    - `constants`, `periods`, `frames`, `interpolate` (`computeRows`) and `color` are ported with strict types.
    - Tests cover all three modes, skipping empty leading periods, the rolling window boundary, the top-40 cut-off, UTC month bucketing, interpolation blending, the top-10 cut-off and opacity rules, `shade` clamping, and colours staying stable per name.
    - Coverage of `lib/race` is at least 90%.
  - Verify: `npm test -- --coverage`
  - Files: `lib/race/constants.ts`, `periods.ts`, `frames.ts`, `interpolate.ts`, `color.ts`, plus colocated `*.test.ts`

- [ ] **PR 4: `/api/lastfm` route**
  - Acceptance:
    - The route meets the spec's API Route Contract: allow-listed methods, username and `from`/`to` validation, missing key gives 500, Last.fm errors give 502, `Cache-Control` rules as specified, errors are `no-store`.
    - `api_key` never appears in any response.
    - `.env.example` is added.
    - The legacy page is deleted, and `/` shows a temporary progress page with a form that calls `/api/lastfm`.
  - Verify: `npm test`, then locally `curl "localhost:3000/api/lastfm?method=user.getinfo&user=<you>"` with `.env.local` set. **Manual step for you:** set `LASTFM_API_KEY` in Netlify and check the preview with `curl`.
  - Files: `lib/lastfm/types.ts`, `lib/lastfm/validate.ts`, `lib/lastfm/validate.test.ts`, `app/api/lastfm/route.ts`, `app/api/lastfm/route.test.ts`, `.env.example`

- [ ] **PR 5: Browser client + cache**
  - Acceptance:
    - `client.ts` calls `/api/lastfm` (never Last.fm directly). It retries up to 3 times with backoff, runs 5 requests at a time, normalises a single artist object into an array and merges duplicate names.
    - `getAccount` and `fetchCounts` keep the legacy semantics.
    - `cache.ts` round-trips data, rejects a wrong version or step, and reports a failed save. Storage is injected.
  - Verify: `npm test -- --coverage` (fake `fetch` and fake timers)
  - Files: `lib/lastfm/client.ts`, `lib/lastfm/client.test.ts`, `lib/cache.ts`, `lib/cache.test.ts`

- [ ] **PR 6: React UI (split into 6a and 6b if it goes over ~450 lines)**
  - Acceptance:
    - `/` renders the app.
    - The stages are setup (username only), loading with progress, race, error and empty.
    - All controls work: play/pause, scrub, mode, speed, refresh, clear cache, change username.
    - The animation runs through `useRaceAnimation` using refs and `computeRows`, and respects reduced motion as the CSS does.
    - Wording is updated per Q12.
    - The temporary progress page is replaced.
    - Light component tests cover setup validation and switching between states.
  - Verify:
    - Manual check on a real username against the legacy code in git history.
    - DevTools network requests contain no `api_key`, and `grep -r api_key .next/static` finds nothing.
    - Netlify deploy preview.
  - Files: `app/page.tsx`, `app/layout.tsx`, `app/globals.css`, `components/ScrobbleRace.tsx`, `Setup.tsx`, `Loading.tsx`, `ErrorPanel.tsx`, `RaceView.tsx`, `useRaceAnimation.ts`, `components/*.test.tsx`

- [ ] **PR 7: Docs and cleanup**
  - Acceptance:
    - README covers what the app is, local setup (`.env.local`), commands, Netlify deploy and the env var, and the open-route risk (Q9).
    - `SPEC.md` Status is set to implemented.
    - All success criteria are ticked.
  - Verify: read the README, then do a fresh clone, `npm ci && npm run dev`.
  - Files: `README.md`, `SPEC.md`, `tasks/todo.md`
