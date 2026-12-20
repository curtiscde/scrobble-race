# Plan: Scrobble Race on Next.js — V1

Implements [SPEC.md](../SPEC.md). Each phase below is **one PR**, opened against `main` only after the previous one has merged (Q3). Every PR builds, lints and passes its tests on its own, and the site stays deployable after each merge.

## Approach

The risky part is the port itself: frame building, interpolation and animation have to behave exactly as they do today. The plan therefore **lifts and tests the pure logic first** (PRs 3–5). The React UI (PR 6) then only wires up code that's already tested.

PR 1 moved the legacy page to `public/legacy/index.html`, and the root page redirected to it. Nobody uses the legacy page, so PR 4 deletes it and puts a temporary progress page on `/`: what's built so far, plus a form that calls `/api/lastfm`. PR 6 replaces the progress page with the real app.

## Dependency graph

```
PR0 spec/plan
  └─ PR1 scaffold (Next, TS, ESLint+Prettier, Node 24, Netlify)
       └─ PR2 Jest + CI
            ├─ PR3 race logic (lib/race/*)
            │    └─ PR6 React UI ──┐
            ├─ PR4 API route       │
            │    └─ PR5 client + cache ─┘
            └──────────────────────────── PR7 docs and cleanup
```

PR 3 and PR 4 don't depend on each other. Because PRs go one at a time they will still land in sequence, but you can review them in either order.

## Phases

| PR  | Branch                         | What                                                                                                                                                    | Est. size (excl. moved CSS and lockfile) |
| --- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| 0   | `store-lastfm-api-server-side` | `SPEC.md`, `tasks/plan.md`, `tasks/todo.md`                                                                                                             | docs only                                |
| 1   | `nextjs-scaffold`              | Next 16 + TS strict, ESLint + Prettier, Node 24 pins, `netlify.toml`, legacy page moved to `public/legacy/`, root redirects to it                       | ~150                                     |
| 2   | `jest-and-ci`                  | Jest via `next/jest`, jsdom env, coverage config, first real test (`speed.ts`), GitHub Actions CI                                                       | ~150                                     |
| 3   | `race-logic`                   | `lib/race/{constants,periods,frames,interpolate,color}.ts` + tests                                                                                      | ~400                                     |
| 4   | `lastfm-api-route`             | `lib/lastfm/{types,validate}.ts`, `app/api/lastfm/route.ts`, cache headers + tests, `.env.example`; legacy page deleted, temporary progress page on `/` | ~300                                     |
| 5   | `lastfm-client-and-cache`      | `lib/lastfm/client.ts` (retries, concurrency, normalisation), `lib/cache.ts` + tests                                                                    | ~300                                     |
| 6   | `react-ui`                     | `app/` and `components/`, CSS into `globals.css`, `next/font`, wording updates (Q12), progress page replaced                                            | ~450                                     |
| 7   | `docs-and-cleanup`             | README (setup, env var, Netlify deploy, open-route risk from Q9), mark spec implemented                                                                 | ~80                                      |

PR 6 is the largest. If it goes over ~450 lines, split it into **6a** (static stages: setup, loading, error and empty, wired to the client) and **6b** (`RaceView` and `useRaceAnimation`).

## Checkpoints

- **After PR 2:** CI is green on a PR. From then on, every PR shows CI status before you review it.
- **After PR 4:** on the Netlify deploy preview, `curl "<preview>/api/lastfm?method=user.getinfo&user=<you>"` returns JSON, and the response contains no `api_key`. **Manual step for you:** connect the site to Netlify and set `LASTFM_API_KEY` before this checkpoint.
- **After PR 6:** manual check on a real username against the legacy code in git history, then the success criteria in the spec.

## Risks and mitigations

| Risk                                                                                               | Mitigation                                                                                                                                                                                          |
| -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TypeScript 7 (the new native compiler) may not support everything Next 16's TS integration expects | Try TS 7 in PR 1. If `next build` or the type check misbehaves, pin the latest 6.x and note why in the PR.                                                                                          |
| Behaviour drift in `buildFrames` or interpolation during the port                                  | Tests are written from the legacy code's rules (rolling window of 48 periods, top 40 per frame, top 16 candidates and top 10 shown, opacity 1 / 0.35 / 0). Manual check on a real username in PR 6. |
| `next/font` changes how fonts render compared with the Google Fonts `<link>`                       | Same families and weights. Visually compared in PR 6. Falling back to the `<link>` is a one-line change.                                                                                            |
| The route is open, so anyone can use your key (Q9)                                                 | Input validation, the method allow-list and long CDN caching for finished periods. README notes the risk. Rate limiting is deferred.                                                                |
| Netlify's runtime doesn't recognise Next 16 straight away                                          | The adapter is detected automatically; checked on PR 1's deploy preview.                                                                                                                            |
| The CDN caches an error response                                                                   | Errors send `no-store`, and route tests check it.                                                                                                                                                   |
