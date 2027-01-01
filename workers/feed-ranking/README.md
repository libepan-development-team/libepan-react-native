# Libepan feed-ranking Worker

Feed ranking and trend computation run in the cloud, not on device.
This Worker hosts the shared pure engine (`src/services/ranking/engine.ts`
in the app repository) behind two JSON endpoints:

| Endpoint | Body | Response |
| --- | --- | --- |
| `GET /health` | — | `{ ok: true }` |
| `POST /rank` | `RankRequest` (candidates + per-profile signals) | `RankResponse` (ordered post IDs + internal scores) |
| `POST /trending` | `TrendRequest` (tagged items + topic weights) | `TrendResponse` |

Invalid input returns `400`. Scores are internal and must never be shown
in the UI; there is deliberately no algorithm-customization surface.

## Deploy

```sh
cd workers/feed-ranking
npm install
npx wrangler login   # once, uses your Cloudflare account
npm run deploy       # wrangler deploy
```

No account IDs or tokens are stored in this repository (it is public);
wrangler keeps credentials in your local login.

Then point the app at the deployed Worker via `.env` (see `.env.example`):

```sh
EXPO_PUBLIC_RANKING_API_URL=https://libepan-feed-ranking.<your-account>.workers.dev
```

`EXPO_PUBLIC_` variables are embedded in the client bundle, so this URL
is public configuration only — never put secrets in it. While the
variable is unset, the app uses a mock-cloud adapter that runs the
identical engine behind an async boundary, so behavior does not change
when the endpoint goes live. If the endpoint errors or times out, the
client falls back to the local engine, then to chronology, so the feed
never goes empty.

Local development: `npm run dev` (wrangler dev), then set
`EXPO_PUBLIC_RANKING_API_URL=http://localhost:8787` for the web build.

## Before production

The current contract has the client supply candidates and signal
summaries, which is fine for the mock phase but **not** trustworthy in
production. Before real launch:

1. Fetch candidates and per-profile signals server-side (Supabase /
   Postgres) inside this Worker; accept only an authenticated profile ID
   plus pagination parameters from the client.
2. Require authentication (verify the Supabase JWT) and authorize that
   the caller owns the profile being ranked for.
3. Restrict CORS `access-control-allow-origin` to the app's own origins
   (it is `*` for the mock phase) and add rate limiting.
4. Keep safety filtering (blocked / muted / banned authors) server-side
   so excluded content can never re-enter through ranking.
5. Persist learned signals server-side per profile; the client summary
   is a stand-in for that store.
