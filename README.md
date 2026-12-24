# Vibe-Coding

## SameBrain · Product requirements and delivery plan

**Working title · v1.0 · 25 December 2026 · Proposed invite-only beta**

Two adults react to a few memes, meet someone who laughed at the same things and start a private text conversation. They can stay anonymous, skip, or agree to keep in touch. The first shared joke gives both people something to say.

**Repository status** — This README describes the planned product. The [unban request page](appeals/index.html) and its [local service](appeals/server.mjs) are the first runnable slice. The main app, admin dashboard and production integrations are still planned.

[Experience](#experience) · [Meme feed](#meme-feed) · [Matching](#matching) · [Admin dashboard](#admin-dashboard) · [User analytics](#user-analytics) · [Connections](#connections) · [Moderation and appeals](#moderation-and-appeals) · [Run the appeal page](#run-the-appeal-page) · [Architecture](#architecture) · [Delivery plan](#delivery-plan)

## Experience

Start with adults aged 18+ in India who want low-pressure conversation in English, Hindi or Hinglish. The first release focuses on friendship and casual conversation. Dating, video calls and payments can wait until we understand repeat use and moderation demand.

[Two Strangers](https://twostrangers.social/) inspired the quick guest entry. [Schmooze](https://schmooze.in/) inspired the meme-based introductions. Build independent interfaces, matching logic and content. SameBrain is a provisional brand.

| Screen | Main action | Essential states |
| --- | --- | --- |
| Welcome | Complete age and community checks, then choose Match My Vibe or Random Chat | Ineligible, verification pending, returning guest, restricted access |
| Interests | Pick three or more topics and one or more languages for personalised matching | Edit, skip to random, no content in selected language |
| Meme deck | React to ten cards using swipe or labelled buttons | Progress, undo last reaction, skip, report, unavailable card |
| Waiting | Find a compatible person while browsing more memes | Cancel, widen preferences, reconnect, nobody available |
| Conversation | Start with an approved shared meme and optional prompt | Typing, connected, reconnecting, partner left, skip, block, report |
| Connections | Both choose to stay connected, then sign in to save the friendship | Pending, accepted, declined, remove, block |
| Profile | Edit avatar, interests, languages, visibility and privacy | Guest, signed in, delete data, appeal status |
| Restricted access | Review the restriction and request a review | Active ban, pending appeal, restored, expired, upheld |

**Example first session** — A guest selects Corporate, Bollywood and Sarcasm. Both matched users liked a meeting meme. The chat opens with “What’s the shortest meeting you’ve ever survived?” Either person can send their own message, change the prompt or leave.

### Interaction and visual design

Use a mobile-first layout with Home, Memes, Chat, Friends and Profile. Desktop adds a secondary panel for shared interests and actions. Keep Report and Block reachable during a conversation and after disconnect. Provide keyboard controls, text alternatives, visible focus, reduced motion and a non-swipe action for every gesture.

Use warm cream (#FFF8EC), yellow (#FFD45A), purple (#BDA4FF), pink (#FF9FBD) and dark text (#28231F). Try Fredoka for headings and DM Sans for body text. Test contrast before finalising. Use a short single-column form for sensitive actions.

### Identity and consent

Start with an alias and avatar. Share only mutually selected, non-sensitive interests. Let each person explicitly select what to reveal and preview it. Declining a reveal keeps the chat anonymous. Friend requests and identity reveals require separate consent. Blocking cancels pending requests and prevents future pairing. Defer photo sharing until moderation is ready.

## Meme feed

| Collection | Interests |
| --- | --- |
| Everyday life | Relatable, Corporate, College, Relationships, Food, Gym, Finance |
| Culture and play | Bollywood, Cricket, Gaming, Animals, Stand-up |
| Humour styles | Sarcasm, Brainrot, Dark humour |
| Restricted | **NSFW (18+, optional)** |

**NSFW** is a separate, off-by-default preference for mature jokes and adult language. Keep it hidden until adult eligibility is verified. A guest age declaration alone does not unlock it. Keep the toggle disabled until age checks and a dedicated review queue work. Exclude explicit sexual imagery, exploitative material and sexual content involving minors. Dark humour never opts someone into NSFW.

Enforce eligibility and consent on the server for feeds, thumbnails, recommendations and shared cards. Use private storage for restricted media. Only offer a shared mature card if both people independently opted in. Never expose the preference in a profile, match reason, share card, notification or analytics export. Turning it off clears queued cards and stops further access. If verification fails, serve the standard collection only.

### Supply and personalisation

1. Seed 15 standard categories with about 50 approved items each. Start testing with a smaller balanced set. Track creator, permission, source, language, labels, review state and removal requests. Keep the restricted collection separate.
2. Accept original or authorised submissions into a private queue. Check rights, duplicates, language, safety and accessibility text before publication. AI may suggest labels. A reviewer approves publication. Avoid an Instagram or Reddit dependency.
3. Mix familiar topics with exploration. Start with 70% selected interests, 20% popular eligible items and 10% discovery. Redistribute empty buckets within eligible content. Avoid immediate repeats.
4. Record Like (+2), Love (+3), Dislike (−1) and Skip (neutral). Undo replaces the last signal. Use some common starter cards so new users have comparable reactions.
5. Review weekly by language and topic. Track hides, reports, stale items and low inventory alongside likes. Pause a reported item for urgent safety review when appropriate.

## Matching

Apply adult eligibility, active sanctions, blocks, language and mode compatibility first. Random Chat uses the same safeguards. A user's choice to wait longer never weakens them.

| Proposed signal | Weight |
| --- | ---: |
| Reactions to common cards | 40% |
| Similarity across humour categories | 30% |
| Shared interests | 15% |
| Explicitly selected cultural preferences | 10% |
| Interaction preferences | 5% |

Normalise each available signal to 0–1 and divide the weighted sum by the sum of available weights. Ignore missing signals and neutral skips. When overlap is weak, show shared interests instead of a percentage. Treat the score as a ranking experiment. Never infer sensitive traits or promise relationship compatibility.

During the first 10 seconds prioritise close matches, then widen the score range. At 30 seconds offer continued browsing or a switch to random matching. Reserve both users atomically, expire abandoned reservations and reject messages from a previous room after Skip. Keep the same room on a short reconnect. If the queue is thin, schedule group beta sessions.

## Admin dashboard

Open on **Overview** with a date range, comparison with the preceding equal period and a visible last refresh time. Show live waiting users, active conversations, unresolved urgent reports, oldest pending appeal and failing connections first. Each card opens its filtered detail view.

| Section | What the team can do |
| --- | --- |
| User analytics | Inspect acquisition, onboarding, match quality, engagement, retention and safety trends |
| Users | Search by internal ID or case reference, inspect account state and review sanction history |
| Reports | Prioritise by severity and age, assign reviewers, inspect limited evidence, dismiss or act |
| Bans and appeals | Filter active, expired and revoked bans, review appeals, change duration or restore access |
| Meme library | Upload, tag, approve, quarantine, retire and review permissions |
| API and connections | Check every configured dependency, run safe checks and see incident history |
| Audit log | Trace who changed what, when, why and which case was affected |

Separate analyst, content reviewer, moderator and administrator permissions. Analysts get aggregate data. Restrict moderation evidence to assigned reviewers. Require a reason and confirmation for sanctions, reversals and role changes. Record privileged access and changes. Never allow an administrator to review their own appeal.

## User analytics

**Primary measure** — The share of people who entered matchmaking and had at least one conversation where both participants sent three or more messages. This measures reciprocal participation. Pair it with reports, blocks and voluntary feedback to judge quality.

| View | Recommended metrics and definitions | Decision |
| --- | --- | --- |
| Audience | Live users with a recent heartbeat, unique daily, weekly and monthly active users, new vs returning, guest vs account | Choose beta hours and assess repeat use |
| Acquisition | Visits by referral source, eligible starts per visit, first successful match by source | Find channels that bring active participants |
| Onboarding funnel | Unique welcome visitors → eligible → interests saved → ten reactions → queued → matched → reciprocal chat | Find the largest drop-off. Split Random Chat into its own funnel |
| Matching | Matched queue attempts / all completed attempts, median and p95 wait, cancellations, timeouts, unmatched users by hour | Distinguish a small pool from a slow service |
| Conversation quality | Reciprocal chat rate, median duration, skips within 10 seconds, mutual saves / ended chats, optional ratings | Compare random and humour matching |
| Meme engagement | Reactions / impressions, likes and loves by topic, skip rate, repeat exposure, report rate and available inventory | Improve the starter deck |
| Retention | Day 1, 7 and 30 return rates by first active date, calculated only for cohorts old enough to return | Identify lasting value |
| Safety | Reports and blocks per 1,000 conversations, confirmed violations, repeat offenders, median review time and backlog by severity | Allocate moderator coverage |
| Appeals | Open requests, oldest pending case, median decision time, overturned bans / decided appeals, repeat violations following restoration | Review inconsistent enforcement |
| Reliability | Message delivery failures, disconnects, reconnect success and unavailable minutes by dependency | Relate product drop-offs to incidents |

Use line charts for trends, a funnel for onboarding, an hour-by-day heatmap for queue demand and a cohort table for retention. Offer Today, 7 days, 30 days and custom ranges in Asia/Kolkata. Filter by language, device class, mode, acquisition source and account type. Show counts beside percentages, suppress small segments and display “No data” for empty denominators.

**Instrumentation** — Track eligibility completed, interests saved, meme impression and reaction, queue joined and ended, match created, reciprocal threshold reached, chat ended, friend accepted, report filed, sanction changed and appeal decided. Include event ID, UTC timestamp, pseudonymous actor ID, session or attempt ID, mode and result where relevant. Deduplicate retries. Count guest browsers separately from verified accounts and disclose that clearing storage can inflate unique counts. Keep message text, appeal narratives, contact details, tokens and restricted preferences out of analytics.

### Beta hypotheses

For 100–200 invited testers, test whether at least 75% of eligible personalised starts finish onboarding, 70% of completed queue attempts match, median matched wait stays under 30 seconds during hosted sessions and 15% return on day 7. Review safety data alongside these targets. These are hypotheses, not observed results.

## Connections

Register **every internal API, external provider, webhook and background job** when introduced. Group operations by service and expand each row to inspect individual endpoints. Compare the registry with the route and integration inventory in CI. Unregistered operations should fail the coverage check.

Show two independent answers per row. **Connected** means reachable with valid credentials where applicable. **Working** means a representative operation recently succeeded. A valid connection with failed delivery is degraded or down. Never show green based only on the existence of an API key.

| Service or operation | Functional check | Fallback |
| --- | --- | --- |
| App API and authentication | Readiness response and isolated test session | Pause affected sign-ins |
| Age assurance | Provider test response and recent verification result freshness | Keep restricted access closed |
| PostgreSQL and Supabase Storage | Read a dedicated test row and fetch a small private fixture | Pause affected writes or media |
| Meme feed and matching queue | Verify eligible fixture results and a synthetic queue round trip | Keep browsing available if matching fails |
| Socket.IO and message relay | Two isolated test clients exchange and acknowledge a test event | Show reconnecting and preserve room state |
| Reports, bans and appeals | Validate case lookup and enforcement state against a test fixture | Restrict unsafe actions and expose support fallback |
| Optional Gemini and n8n | Check last successful tagging job and workflow heartbeat | Route to manual review |
| Analytics, email and future billing | Inspect test event delivery, webhook age and failure queue | Retry safely and alert the owner |

Each row shows environment, owner, enabled state, connection status, functional status, last checked, last success, latency p95, error rate, quota where available, sanitised error and incident history. Include Healthy, Degraded, Down, Stale, Unconfigured and Disabled states. Missing telemetry is unknown. Exclude disabled integrations from uptime.

Start with minute checks for core dependencies and five-minute checks for optional services. Flag stale after two missed intervals. Alert the owner after three consecutive failures and notify on recovery. Page immediately for failed enforcement. Add a rate-limited **Test connection** action with audit logging. Restrict tests to predefined server-side fixtures. Never contact real users, create charges, expose secrets or count test activity in product metrics.

## Moderation and appeals

A report opens a case. A reviewer decides whether to dismiss it, warn, temporarily suspend or ban. Report volume alone must never cause an automatic ban. Prioritise urgent safety issues, protect reporter identity and limit evidence access.

1. **Review** — Show the reason, incident time, relevant evidence, prior decisions and linked duplicate reports. Record the reviewer, rule, explanation, duration and expiry. A second reviewer should confirm permanent bans.
2. **Enforce** — Revoke active chat access, remove queue entries and deny new matches on the server. Preserve the restricted user's access to their notice and appeal. Show a public reason, case ID, start time, expiry and appeal action.
3. **Request review** — At /appeal, verify ownership through the restricted session or a private case link. Support guests without requiring a new profile. Accept an explanation and optional context. Warn against sharing personal details. Give a receipt and status. Allow one open appeal per ban.
4. **Decide** — An independent reviewer can lift, shorten or uphold the ban with an explanation. Check for other active sanctions before restoring access. Close obsolete requests when a timed ban expires. Retain the original decision in the audit history.
5. **Notify** — Show the outcome through the same private status page. An upheld ban shows its remaining duration. A restored user can rejoin after eligibility is checked. If an operator unbans directly, capture the reason and resolve any pending appeal.

| Test case | Expected result |
| --- | --- |
| Report received without a ban | User retains access, no appeal is created |
| Invalid link or different user's case | Generic unavailable state without private details |
| User submits twice or refreshes | One request, original receipt preserved |
| Reviewer upholds the decision | Restriction remains, explanation visible |
| Reviewer lifts the only active restriction | Access restored, case history retained |
| Another restriction is still active | No access until every applicable restriction clears |

## Run the appeal page

The [appeal form](appeals/index.html) runs with a local Node.js 24 service. It supports creating sample bans, filing one appeal per case, checking status, upholding a ban and unbanning. Use fictional data only. No packages or hosted services are needed.

From the repository root, create a sample case and start the server.

```sh
node appeals/server.mjs ban "Repeated spam"
node appeals/server.mjs serve
```

Open the private URL printed by the first command. Submit the form and save the case reference. In another terminal, run the following commands, replacing CASE_ID with the reference. Choose one decision.

```sh
node appeals/server.mjs pending
node appeals/server.mjs lift CASE_ID "Review complete. Your access has been restored."
# Alternative for another pending case
node appeals/server.mjs uphold CASE_ID "The restriction remains because of repeated spam."
```

Refresh the status page. Run `node --test appeals/test.mjs` to check the workflow. Local data stays in an ignored SQLite database. Anyone with local shell access can review cases. Keep private links confidential.

**Production boundary** — This standalone demo has one restriction per sample case. Its decisions update local records only. Before public use, integrate real accounts and guest sessions, authenticated moderator roles, secure link expiry and recovery, enforcement across all services, rate limits, expiry, multiple restrictions, notifications and retention controls. The dashboard and timed sanctions are roadmap items.

## Architecture

| Layer | Proposed choice | Responsibility |
| --- | --- | --- |
| Web | Next.js, TypeScript, Tailwind CSS, Motion | Responsive routes, accessible components and interaction states |
| Service | Node.js and Socket.IO | Authoritative sessions, matching, message routing and moderation |
| Data | Supabase PostgreSQL, Auth and private Storage | Account access, friendships, approved media and moderation records |
| Queue | In-memory for a single beta instance, shared queue before scaling horizontally | Reservations, presence and reconnect windows |
| Optional automation | Gemini for draft tags and n8n for workflow orchestration | Editorial assistance with a manual fallback |

Use guest sessions for immediate chat and accounts for durable connections. Separate identity records, reaction history, queue attempts, rooms, reports, sanctions, appeals, admin actions and health samples. Keep anonymous chat ephemeral by default. Explain what evidence a report submits and minimise retention. Define deletion and evidence retention periods before inviting users. Review access controls, data handling and local requirements before launch.

Start with free tiers where suitable. Track bandwidth, media storage, moderation hours, age checks, concurrent connections and provider quotas. Budget for hosting and trust operations before expanding. Keep the beta free. Consider cosmetic themes and optional games only after retention is established. Safety controls and appeals always stay free.

## Delivery plan

| Milestone | Owner | Acceptance check |
| --- | --- | --- |
| 1. Validate | Product and design | Test the first-session prototype with adults, confirm naming and review safety policy |
| 2. Seed and design | Design and editorial | Prepare authorised starters in each language, test mobile layouts, empty states and accessibility |
| 3. Build the core | Engineering | Two isolated browsers can match, chat, skip and reconnect without crossing rooms |
| 4. Make it operable | Engineering and moderation | Exercise report, ban, appeal, reversal and expiry end to end. Simulate an outage and verify dashboard alerts |
| 5. Run the beta | Whole team | Host scheduled sessions, reconcile funnel counts, review feedback and safety incidents weekly |
| 6. Decide what to expand | Product | Compare reciprocal chats and safety outcomes across modes before adding features |

**First release** — Guest access, standard meme interests, ten-card deck, random and compatible matching, text chat, consent-based friend saves, reporting, appeals, analytics and dependency monitoring. Keep NSFW behind a disabled feature flag until eligibility, moderation and exclusion tests pass.

**Later experiments** — Humour DNA share cards with a privacy preview, original meme battles, Would You Rather, daily challenges, creator submissions and optional suggested openers. Defer unrestricted media, voice, video, dating-specific matching and subscriptions.

**Recommendation** — Validate one complete interaction before adding new modes. If wait times are high, concentrate beta hours. If users match but leave immediately, improve shared prompts. If reports rise, pause expansion and review the affected experience.
