# VibeMatch cloud setup

The frontend builds at repository root. Railway runs the backend directory with a single replica. Set VITE_API_ORIGIN in Vercel to the HTTPS API origin and APP_ORIGIN in Railway to the HTTPS frontend origin, both without trailing slashes. Only public values belong in Vite settings. Production sign-in requires invited accounts with server-controlled app_metadata.adult_verified set to true. Set ADMIN_IDS to a comma-separated list of authorized Supabase user UUIDs.

Use the project connection dialog to supply DATABASE_URL through Railway service variables. Use a TLS connection with session support and permission to access the private vibematch schema. Do not expose this schema in the Data API. The server checks migration digests before serving /health. Back up the database before migrations. Avoid overlapping replicas since room state is local.

The optional REDIS_URL uses rediss. Every 15 seconds one process writes online and waiting internal IDs to vibematch:presence with a 45-second expiry. This is a snapshot only. Shared atomic reservations and multi-server routing remain unimplemented.

Create a private Supabase Storage bucket named vibematch with PNG only and a 2 MiB object limit. Configure SUPABASE_SECRET_KEY on Railway only. Admin POST /api/admin/memes/:id/image accepts a JSON png field with plain base64 for pending or quarantined cards. Only use trusted, reviewed assets. Approved cards receive 15-minute signed URLs. No file picker is included yet.

For optional Gemini suggestions configure GEMINI_API_KEY and GEMINI_MODEL on Railway. An admin POST to /api/admin/memes/:id/suggest sends that card's title and caption to Gemini for a draft topic index. It never publishes cards or sends chat history.

Import n8n-workflow.json into n8n. Attach a Header Auth credential named X-VibeMatch-Secret with the same value as N8N_WEBHOOK_SECRET. Activate and set N8N_WEBHOOK_URL to the production HTTPS webhook. The starter workflow checks the event kind and returns metadata only. Add a destination for notifications. No automatic bans or external notifications are configured. Delivery is best effort.
