# VibeMatch backend

This branch runs one Fastify and Socket.IO process. The existing React app uses live data when opened through this server. The standalone dist/VibeMatch.html file and Vite's own dev server remain simulated demos.

## Local run

Use Node.js 24 and npm. From the Vibe-Coding repository root run

```sh
npm ci
npm run build
cd backend
npm ci
npm start
```

Open http://127.0.0.1:8787/ in two separate browsers or isolated profiles. Choose Random chat in both, accept the adult and community prompt and use the same language. For ranked matching, select at least three interests and rate ten cards in each browser. A real second user is required. The queue widens after ten seconds and offers random chat after thirty. Cancellation removes the queue entry. A brief connection interruption allows fifteen seconds to resume the room.

The default server listens on loopback. Local PGlite persists in backend/.beta-db, outside version control. Use one process per database. SQL migrations are versioned and checked on startup. Add a numbered migration instead of changing applied files. Restart after rebuilding the frontend.

## Verification

From backend run

```sh
npm run check
npm test
npm run test:browser
```

The Chrome test requires a locally installed Chrome and the built frontend. It runs on an ephemeral loopback port with a separate in-memory database and two test-only moderator identities. Neither the test helper nor its accounts are exposed through the application. Tests cover both queues, room isolation, reconnects, blocks, role checks, reaction scoring, reports, appeal duplication and independent review.

## Configuration

Use process environment variables, or run node --env-file=.env src/server.ts from backend. Never commit credentials.

| Variable | Purpose |
| --- | --- |
| PORT | Defaults to 8787 |
| APP_ORIGIN | Exact browser origin without trailing slash. Use HTTPS in production |
| DATABASE_URL | PostgreSQL direct or session connection for the private vibematch schema. The migration role needs permission to create it. Keep this schema out of the public Data API |
| SUPABASE_URL | HTTPS project URL |
| SUPABASE_PUBLISHABLE_KEY | Browser-safe sb_publishable_ key only |
| ADMIN_IDS | Comma-separated Supabase Auth user UUIDs. No default admins |
| NODE_ENV | production requires external configuration, a non-anonymous account and server-controlled app_metadata.adult_verified=true |

For invited accounts use Settings → Sign in. The browser submits credentials to the configured Supabase Auth endpoint. The backend verifies the access token before issuing a separate 12-hour session. Local guest access uses a declaration only. It must not be used as an age verification or ban-evasion control on the public internet. Guest access is unavailable in production until stronger checks exist. Guest activity is not merged into accounts. Sign in before matching to save friends. Account permissions are assigned server-side.

## API map

Requests use JSON and Authorization Bearer session tokens. Browser session storage is scoped to the current tab. Closing the tab can lose guest access to appeals.

| Path | Behavior |
| --- | --- |
| GET /health | Database round trip |
| POST, DELETE /api/sessions | Start or end a session. POST requires adult and community true, optional Supabase bearer |
| GET, PATCH /api/me | Profile and eligibility. Submit the complete editable profile on update |
| POST /api/feed, /api/reactions | Draw ten text cards, record like, love, pass, skip or undo |
| POST /api/memes/:id/report | Hide and flag a card |
| GET /api/friends, DELETE /api/friends/:id | Accepted connections and removal |
| POST /api/reports | Participant-only room reports. The UI sends the reason without chat text |
| GET /api/appeals, POST /api/appeals/:id | Private notices, receipts and appeal submission |
| /api/admin/analytics, /health, /users/:id | Admin-prefixed event totals, live counts, operation metrics and user lookup |
| /api/admin/memes | List and create cards. PATCH by ID for review |
| /api/admin/cases | List, claim, inspect and decide. GET /api/admin/audit returns the review log |

Socket.IO authenticates with auth.token. Join with queue:join and mode match or random. Await room:ready. Scope chat:send, chat:typing, room:skip, room:block, friend:consent and reveal:consent to the current roomId. Never reuse a previous room ID. Chat text is not stored. The server scores common reactions, category similarity, interest overlap and explicitly selected cultural and conversation preferences with weights 40/30/15/10/5, renormalising absent signals.

Open /#admin for analytics, connection metrics, moderation, meme review and audit. Users open /#appeal in their existing session. A permanent ban needs two independent moderators and a third uninvolved reviewer for an appeal. A suspension appeal needs a separate reviewer. Reports alone do not ban anyone.

## Before a public beta

- Exercise hosted Postgres and Supabase with real invited test accounts, TLS, proxy configuration and the actual age assurance provider. Run only a single instance until shared reservations and presence are implemented.
- Separate moderator, analyst and editor permissions. Add account deletion, durable guest appeal recovery and a reviewed evidence retention policy. Analytics expire after 30 days. Case records and room metadata currently persist.
- Replace sample text inventory with rights-cleared production content. Image storage, restricted content, automated tagging and workflow integrations are disabled or absent.
- Add provider probes, history, alerting, load tests and operational review. The connections page currently shows observed HTTP calls, recent latency and last success for this process. Configured does not imply working.
- Typing and mutual reveal events are available at the socket layer only. The current interface does not provide those controls. No payments, unrestricted media, video or dating-specific filters.
