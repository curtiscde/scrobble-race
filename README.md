# Scrobble Race

An animated bar-chart race of a Last.fm user's listening history. Type any Last.fm username and watch their top artists fight it out, month by month, from 2011 (or whenever the account was created) to today.

- **Three modes:** a rolling 12-month window, cumulative totals, or each period on its own.
- **Controls:** play/pause, scrub the timeline, change speed, refresh recent plays, clear the cache, change username.
- **Cached in the browser:** the full history (about four samples a month) is fetched once and kept in `localStorage`, so later visits load instantly. Refresh only re-fetches the latest periods.

The Last.fm API key stays on the server. The browser calls the app's own `/api/lastfm` route, which adds the key and forwards the request to Last.fm, so visitors never see, enter or store a key.

Built with Next.js 16 (App Router), React 19 and TypeScript, and hosted on Netlify. See [SPEC.md](SPEC.md) for the design and decisions.

## Local setup

You need Node 24 (see `.nvmrc`) and a Last.fm API key, which you can create at <https://www.last.fm/api/account/create>.

```sh
npm ci
cp .env.example .env.local   # then set LASTFM_API_KEY in .env.local
npm run dev                  # http://localhost:3000
```

`.env.local` is gitignored. Never commit the key.

## Commands

| Command                  | What it does                                                        |
| ------------------------ | ------------------------------------------------------------------- |
| `npm run dev`            | Dev server; reads `LASTFM_API_KEY` from `.env.local`                |
| `npm run build`          | Production build                                                    |
| `npm run start`          | Serve the production build                                          |
| `npm run lint`           | ESLint                                                              |
| `npm run format`         | Prettier, writing changes                                           |
| `npm run format:check`   | Prettier, check only                                                |
| `npm run typecheck`      | `tsc --noEmit`                                                      |
| `npm test`               | Jest                                                                |
| `npm test -- --coverage` | Jest with coverage (at least 90% of lines in `lib/` and `app/api/`) |

CI (GitHub Actions) runs lint, format check, typecheck and tests with coverage on every pull request.

## Deploying to Netlify

Netlify detects Next.js and builds it with its built-in adapter. `netlify.toml` sets the build command and pins Node 24.

1. Connect the repository to a Netlify site.
2. Under **Site configuration → Environment variables**, add `LASTFM_API_KEY`.
3. Deploy. Pull requests get deploy previews automatically.

## The API route

`GET /api/lastfm?method=<m>&user=<u>[&from=<unix>&to=<unix>]` proxies two Last.fm methods: `user.getinfo` and `user.getweeklyartistchart`. Input is validated before anything is sent to Last.fm, and invalid requests get a 400. Weekly charts for periods that ended more than 24 hours ago are cached by the CDN for a year; everything else for 5 minutes. Errors are never cached. The full contract is in [SPEC.md](SPEC.md#api-route-contract).

### Known risk: the route is open

Anyone can call `/api/lastfm` for any username, so other people could use the route, and with it your Last.fm API key's quota. There is no rate limiting yet. It's mitigated by:

- the method allow-list and input validation
- long CDN caching for finished periods, so repeat requests rarely reach Last.fm

If Last.fm starts throttling the key, rate limiting the route is the first follow-up. It needs persistent storage, which V1 deliberately avoids.
