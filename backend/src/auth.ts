import { randomBytes, randomUUID, createHash } from "node:crypto";
import { z } from "zod";
import { type DB, type Ctx, type User, fail } from "./core.ts";
const profile = z
  .object({
    alias: z.string().trim().min(1).max(24).default("Guest"),
    culture: z.enum(["Indian", "Global", "Mixed"]).nullish(),
    pace: z.enum(["Short", "Long"]).nullish(),
    avatar: z.int().min(0).max(15).default(0),
    language: z.enum(["English", "Hindi", "Hinglish"]).default("English"),
    topics: z
      .array(z.int().min(0).max(14))
      .max(15)
      .refine((a) => new Set(a).size === a.length)
      .default([]),
  })
  .strict();
const start = profile.extend({
  adult: z.literal(true),
  community: z.literal(true),
});
const fields = "id,alias,avatar,topics,language,account,admin,culture,pace";
export const digest = (s: string) =>
  createHash("sha256").update(s).digest("hex");
export async function issue(
  db: DB,
  input: unknown,
  subject: string | null = null,
  admin = false,
) {
  const p = profile.parse(input);
  const id = randomUUID(),
    token = randomBytes(32).toString("base64url");
  const {
    rows: [user],
  } = await db.query<User>(
    `INSERT INTO users(id,alias,avatar,topics,language,subject,account,admin,culture,pace)
 VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT(subject) DO UPDATE SET admin=excluded.admin RETURNING ${fields}`,
    [
      id,
      p.alias,
      p.avatar,
      p.topics,
      p.language,
      subject,
      !!subject,
      admin,
      p.culture ?? null,
      p.pace ?? null,
    ],
  );
  await db.query(
    "INSERT INTO sessions VALUES($1,$2,now()+interval '12 hours')",
    [digest(token), user.id],
  );
  return { token, user };
}
export async function authenticate(db: DB, token: string, testing = false) {
  if (typeof token !== "string" || token.length !== 43)
    fail(401, "Sign in again");
  const {
    rows: [u],
  } = await db.query<User>(
    `SELECT ${fields} FROM users JOIN sessions ON user_id=id WHERE digest=$1 AND expires_at>now()`,
    [digest(token)],
  );
  if (!u) fail(401, "Sign in again");
  if (
    u.admin &&
    !testing &&
    !process.env.ADMIN_IDS?.split(",").includes(
      (await db.query("SELECT subject FROM users WHERE id=$1", [u.id])).rows[0]
        ?.subject,
    )
  )
    u.admin = false;
  return u;
}
export function routes(ctx: Ctx) {
  const { app, db } = ctx;
  app.get("/api/account-config", async () => {
    const url = process.env.SUPABASE_URL,
      key = process.env.SUPABASE_PUBLISHABLE_KEY;
    if (!url?.startsWith("https://") || !key?.startsWith("sb_publishable_"))
      fail(503, "Account sign in is not configured");
    return { url: new URL(url).origin, key };
  });
  app.post(
    "/api/sessions",
    { config: { rateLimit: { max: 15, timeWindow: 60000 } } },
    async (req) => {
      const { adult, community, ...data } = start.parse(req.body);
      let subject: string | null = null,
        admin = false;
      if (req.headers.authorization) {
        const url = process.env.SUPABASE_URL,
          key = process.env.SUPABASE_PUBLISHABLE_KEY;
        if (!url?.startsWith("https://") || !key)
          fail(503, "Account login unavailable");
        const result = await fetch(new URL("/auth/v1/user", url), {
          headers: { apikey: key, Authorization: req.headers.authorization },
          signal: AbortSignal.timeout(5000),
          redirect: "error",
        });
        if (!result.ok) fail(401, "Invalid account session");
        const identity = (await result.json()) as any;
        if (
          !z.uuid().safeParse(identity.id).success ||
          identity.is_anonymous !== false
        )
          fail(401, "Verified account required");
        subject = String(identity.id);
        admin = !!process.env.ADMIN_IDS?.split(",").includes(subject);
        if (
          process.env.NODE_ENV === "production" &&
          identity.app_metadata?.adult_verified !== true
        )
          fail(403, "Adult verification required");
      } else if (process.env.NODE_ENV === "production")
        fail(403, "Verified account required");
      const result = await db.tx((tx) => issue(tx, data, subject, admin));
      await ctx.event("session", result.user.id);
      return result;
    },
  );
  app.get("/api/me", async (req) => {
    const user = await ctx.user(req);
    return { user, eligible: await ctx.eligible(user.id) };
  });
  app.patch("/api/me", async (req) => {
    const u = await ctx.user(req);
    if (!(await ctx.eligible(u.id))) fail(403, "Restricted");
    const p = profile.parse(req.body);
    await db.query(
      "UPDATE users SET alias=$2,avatar=$3,topics=$4,language=$5,culture=$6,pace=$7 WHERE id=$1",
      [
        u.id,
        p.alias,
        p.avatar,
        p.topics,
        p.language,
        p.culture ?? null,
        p.pace ?? null,
      ],
    );
    return { ok: true };
  });
  app.delete("/api/sessions", async (req) => {
    const user = await ctx.user(req);
    await db.query("DELETE FROM sessions WHERE digest=$1", [
      digest(req.headers.authorization!.slice(7)),
    ]);
    ctx.kick(user.id);
    return { ok: true };
  });
}
