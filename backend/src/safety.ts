import { randomUUID } from "node:crypto";
import { z } from "zod";
import { type Ctx, type DB, fail } from "./core.ts";

const text = (max: number, min = 1) =>
  z
    .string()
    .trim()
    .min(min)
    .max(max)
    .refine((s) => !s.includes("\0"));
const params = z.object({ id: text(100) });
const report = z.strictObject({
  roomId: text(100),
  reason: text(300),
  evidence: text(1500).optional(),
  urgent: z.boolean().default(false),
});
const decision = z.strictObject({
  action: z.enum([
    "dismiss",
    "warn",
    "suspend",
    "ban",
    "confirm",
    "lift",
    "shorten",
    "uphold",
  ]),
  reason: text(500),
  confirmed: z.literal(true),
  rule: text(100).optional(),
  hours: z.number().int().min(1).max(8760).optional(),
});

const active =
  "s.revoked_at IS NULL AND (s.expires_at IS NULL OR s.expires_at > now())";
export async function allowed(db: DB, id: string): Promise<boolean> {
  const result = await db.query(
    `SELECT 1 FROM sanctions s WHERE s.user_id=$1 AND ${active} LIMIT 1`,
    [id],
  );
  return !result.rows.length;
}

// Enforcement always uses the clock. Materialising expiry makes stale appeals
// disappear from the moderation queue even without a subsequent user request.
async function expire(db: DB) {
  await db.query(`UPDATE appeals a SET status='expired', decided_at=now()
    FROM sanctions s WHERE s.case_id=a.case_id AND a.status='pending' AND s.expires_at<=now()`);
}
async function log(
  db: DB,
  actor: string,
  action: string,
  id?: string,
  reason?: string,
) {
  await db.query(
    "INSERT INTO moderation_log(actor_id,action,case_id,reason) VALUES($1,$2,$3,$4)",
    [actor, action, id ?? null, reason ?? null],
  );
}

const summary = `SELECT r.id,r.target_id,r.urgent,r.assignee,r.created_at,
  CASE WHEN r.state IN ('banned','suspended') AND s.expires_at<=now()
    THEN 'expired' ELSE r.state END AS state,
  s.started_at,s.expires_at,s.revoked_at,s.resolution,a.status AS appeal_status,
  a.created_at AS appealed_at
  FROM reports r LEFT JOIN sanctions s ON s.case_id=r.id
  LEFT JOIN appeals a ON a.case_id=r.id`;

// Serialise all transitions on the same case, including a user's appeal.
async function lockCase(tx: DB, id: string) {
  // A join evaluated before waiting for the lock could still contain an old
  // sanction or appeal. Read those rows in a fresh READ COMMITTED snapshot.
  await tx.query("SELECT id FROM reports WHERE id=$1 FOR UPDATE", [id]);
  const [item] = (
    await tx.query(
      `SELECT r.*,a.status AS appeal_status,
    s.expires_at, (s.case_id IS NOT NULL AND ${active}) AS active
    FROM reports r LEFT JOIN sanctions s ON s.case_id=r.id
    LEFT JOIN appeals a ON a.case_id=r.id WHERE r.id=$1`,
      [id],
    )
  ).rows;
  if (!item) fail(404, "Case unavailable");
  return item;
}

function canReview(
  item: {
    target_id: string;
    reporter_id: string;
    reviewer: string | null;
    confirmer: string | null;
    assignee: string | null;
  },
  actor: string,
) {
  if (
    [item.target_id, item.reporter_id, item.reviewer, item.confirmer].includes(
      actor,
    )
  )
    fail(403, "Independent reviewer required");
  if (item.assignee && item.assignee !== actor)
    fail(409, "Assigned to another reviewer");
}

export async function register(ctx: Ctx) {
  const { app, db } = ctx;
  await expire(db);
  const timer = setInterval(
    () => expire(db).catch(() => app.log.error("Appeal expiry failed")),
    60000,
  );
  timer.unref();
  app.addHook("onClose", async () => {
    clearInterval(timer);
  });

  app.post("/api/reports", async (req) => {
    const { id } = await ctx.user(req);
    const { roomId, reason, urgent, evidence } = report.parse(req.body);
    const result = await db.query(
      `INSERT INTO reports
      (id,room_id,reporter_id,target_id,reason,urgent,evidence)
      SELECT $1,id,$2,CASE WHEN a=$2 THEN b ELSE a END,$3,$4,$5 FROM rooms
      WHERE id=$6 AND $2 IN (a,b) ON CONFLICT(room_id,reporter_id) DO NOTHING RETURNING id`,
      [randomUUID(), id, reason, urgent, evidence ?? null, roomId],
    );
    if (!result.rows.length) fail(404, "Room unavailable or already reported");
    await ctx.event("report", id);
    return result.rows[0];
  });

  app.get("/api/appeals", async (req) => {
    const { id } = await ctx.user(req);
    await expire(db);
    return (
      await db.query(
        `SELECT r.id,r.rule,r.explanation AS reason,
      CASE WHEN r.state IN ('banned','suspended') AND s.expires_at<=now()
        THEN 'expired' ELSE r.state END AS state,
      s.started_at,s.expires_at,s.revoked_at,s.resolution,
      (s.case_id IS NOT NULL AND ${active}) AS active,
      a.receipt,a.created_at AS submitted_at,a.status,a.decision,a.decided_at
      FROM reports r LEFT JOIN sanctions s ON s.case_id=r.id
      LEFT JOIN appeals a ON a.case_id=r.id
      WHERE r.target_id=$1 AND (s.case_id IS NOT NULL OR r.state='warned')
      ORDER BY r.created_at DESC`,
        [id],
      )
    ).rows;
  });

  app.post("/api/appeals/:id", async (req) => {
    const user = await ctx.user(req);
    const { id } = params.parse(req.params);
    const { reason } = z
      .strictObject({ reason: text(1500, 10) })
      .parse(req.body);
    return db.tx(async (tx) => {
      const item = await lockCase(tx, id);
      if (item.target_id !== user.id || !item.active)
        fail(404, "Case unavailable");
      const result = await tx.query(
        `INSERT INTO appeals(case_id,receipt,explanation)
        VALUES ($1,$2,$3) ON CONFLICT(case_id) DO NOTHING RETURNING receipt,status`,
        [id, randomUUID(), reason],
      );
      if (!result.rows.length) fail(409, "Appeal already submitted");
      await tx.query("UPDATE reports SET assignee=NULL WHERE id=$1", [id]);
      return result.rows[0];
    });
  });

  app.get("/api/admin/cases", async (req) => {
    const actor = await ctx.admin(req);
    const { userId, state, offset } = z
      .object({
        userId: text(100).optional(),
        state: text(20).optional(),
        offset: z.coerce.number().int().min(0).max(1000000).default(0),
      })
      .parse(req.query);
    await expire(db);
    await log(db, actor.id, "list");
    return (
      await db.query(
        `SELECT * FROM (${summary}) q
      WHERE ($1::text IS NULL OR target_id=$1)
      AND ($2::text IS NULL OR state=$2 OR appeal_status=$2)
      ORDER BY urgent DESC, created_at, id LIMIT 100 OFFSET $3`,
        [userId ?? null, state ?? null, offset],
      )
    ).rows;
  });

  app.post("/api/admin/cases/:id/claim", async (req) => {
    const { id } = params.parse(req.params);
    const actor = await ctx.admin(req);
    return db.tx(async (tx) => {
      const item = await lockCase(tx, id);
      // A reviewer who goes offline must not lock the queue indefinitely.
      // Only another claim can transfer responsibility, under the same row lock.
      if (item.assignee && item.assignee !== actor.id) {
        const recent = await tx.query(
          `SELECT 1 FROM moderation_log WHERE case_id=$1 AND actor_id=$2
           AND action='claim' AND created_at>now()-interval '30 minutes' LIMIT 1`,
          [id, item.assignee],
        );
        if (!recent.rows.length) item.assignee = null;
      }
      canReview(item, actor.id);
      if (!item.active && !["reported", "confirm"].includes(item.state))
        fail(409, "Case closed");
      await tx.query("UPDATE reports SET assignee=$1 WHERE id=$2", [
        actor.id,
        id,
      ]);
      await log(tx, actor.id, "claim", id);
      return { id };
    });
  });

  app.get("/api/admin/cases/:id", async (req) => {
    const { id } = params.parse(req.params);
    const actor = await ctx.admin(req);
    return db.tx(async (tx) => {
      const item = await lockCase(tx, id);
      if (item.assignee !== actor.id) fail(403, "Claim this case first");
      await log(tx, actor.id, "view", id);
      const [details] = (
        await tx.query(
          `SELECT r.id,r.reason,r.evidence,r.created_at,r.rule,
        r.explanation,r.state,r.target_id,a.explanation AS appeal,a.status
        FROM reports r LEFT JOIN appeals a ON a.case_id=r.id WHERE r.id=$1`,
          [id],
        )
      ).rows;
      const history = (
        await tx.query(
          `${summary} WHERE r.target_id=$1 AND r.id<>$2
        ORDER BY r.created_at DESC LIMIT 50`,
          [item.target_id, id],
        )
      ).rows;
      return { ...details, history };
    });
  });

  app.post("/api/admin/cases/:id/decision", async (req) => {
    const actor = await ctx.admin(req);
    const { id } = params.parse(req.params);
    const { action, reason, rule, hours } = decision.parse(req.body);
    const target = await db.tx(async (tx) => {
      const item = await lockCase(tx, id);
      canReview(item, actor.id);
      if (item.assignee !== actor.id) fail(403, "Claim this case first");
      const conflict = () => fail(409, "Decision not available");
      if (action === "lift" || action === "shorten" || action === "uphold") {
        if (
          !item.active ||
          (action !== "lift" && item.appeal_status !== "pending")
        )
          conflict();
        if (action === "shorten") {
          if (!hours) fail(400, "Specify remaining hours");
          const result = await tx.query(
            `UPDATE sanctions SET expires_at=now()+$1*interval '1 hour',
            resolution=$2 WHERE case_id=$3 AND (expires_at IS NULL OR expires_at>now()+$1*interval '1 hour')
            RETURNING case_id`,
            [hours, reason, id],
          );
          if (!result.rows.length) conflict();
        } else if (action === "lift") {
          await tx.query(
            "UPDATE sanctions SET revoked_at=now(),resolution=$1 WHERE case_id=$2",
            [reason, id],
          );
        }
        const status = {
          lift: "lifted",
          shorten: "shortened",
          uphold: "upheld",
        }[action];
        await tx.query(
          `UPDATE appeals SET status=$1,decision=$2,decided_at=now(),reviewer=$3
          WHERE case_id=$4 AND status='pending'`,
          [status, reason, actor.id, id],
        );
        await tx.query(
          "UPDATE reports SET state=$1,assignee=NULL WHERE id=$2",
          [
            action === "lift"
              ? "lifted"
              : action === "shorten"
                ? "suspended"
                : item.state,
            id,
          ],
        );
      } else {
        const confirming = item.state === "confirm";
        if (
          confirming
            ? !["confirm", "dismiss"].includes(action)
            : item.state !== "reported" || action === "confirm"
        )
          conflict();
        if (!confirming && action !== "dismiss" && !rule)
          fail(400, "Specify the rule");
        if (action === "suspend" && !hours)
          fail(400, "Specify suspension hours");
        const state = {
          dismiss: "dismissed",
          warn: "warned",
          suspend: "suspended",
          ban: "confirm",
          confirm: "banned",
        }[action];
        await tx.query(
          `UPDATE reports SET state=$1,assignee=NULL,reviewer=coalesce(reviewer,$2),
          confirmer=$3,rule=coalesce(rule,$4),explanation=coalesce(explanation,$5) WHERE id=$6`,
          [
            state,
            actor.id,
            confirming ? actor.id : null,
            rule ?? null,
            reason,
            id,
          ],
        );
        if (action === "suspend" || action === "confirm") {
          await tx.query(
            `INSERT INTO sanctions(case_id,user_id,expires_at)
            VALUES($1,$2,now()+$3*interval '1 hour')`,
            [id, item.target_id, action === "suspend" ? hours : null],
          );
        }
      }
      await log(tx, actor.id, action, id, reason);
      return item.target_id;
    });
    if (action === "suspend" || action === "confirm") ctx.kick(target);
    return { id, action, restricted: !(await allowed(db, target)) };
  });

  app.get("/api/admin/audit", async (req) => {
    const actor = await ctx.admin(req);
    await log(db, actor.id, "audit");
    return (
      await db.query("SELECT * FROM moderation_log ORDER BY id DESC LIMIT 200")
    ).rows;
  });
}
