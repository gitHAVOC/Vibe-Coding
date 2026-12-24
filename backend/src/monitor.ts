import type { Ctx } from "./core.ts";
import { z } from "zod";
export function monitor(ctx: Ctx) {
  const { app, db } = ctx;
  const checks = new Map<
    string,
    {
      calls: number;
      errors: number;
      failed: boolean;
      lastSuccess: number | null;
      latency: number[];
    }
  >();
  app.addHook("onRoute", (route) => {
    if (route.url.startsWith("/api/") && route.method !== "HEAD")
      checks.set(route.method + " " + route.url, {
        calls: 0,
        errors: 0,
        failed: false,
        lastSuccess: null,
        latency: [],
      });
  });
  app.addHook("onResponse", async (req, res) => {
    const check = checks.get(req.method + " " + req.routeOptions.url);
    if (!check) return;
    check.calls++;
    if (res.statusCode >= 500) {
      check.errors++;
      check.failed = true;
    }
    if (res.statusCode < 400) check.failed = false;
    if (res.statusCode < 400) check.lastSuccess = Date.now();
    check.latency.push(Math.round(res.elapsedTime));
    if (check.latency.length > 100) check.latency.shift();
  });
  app.get("/health", async () => {
    await db.query("SELECT 1");
    return { ok: true };
  });
  app.get("/api/admin/health", async (req) => {
    await ctx.admin(req);
    const operations = Array.from(checks, ([operation, c]) => {
      const sorted = c.latency.slice().sort((a, b) => a - b);
      return {
        operation,
        status: c.failed
          ? "Degraded"
          : !c.lastSuccess
            ? "Unknown"
            : Date.now() - c.lastSuccess > 900000
              ? "Stale"
              : "Working",
        calls: c.calls,
        errors: c.errors,
        lastSuccess: c.lastSuccess,
        p95: sorted[Math.ceil(sorted.length * 0.95) - 1] ?? null,
      };
    });
    return {
      operations,
      live: ctx.stats(),
      database: "connected",
      sockets: ctx.io.engine.clientsCount,
      accounts:
        process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY
          ? "configured"
          : "unconfigured",
    };
  });
  app.get("/api/admin/analytics", async (req) => {
    await ctx.admin(req);
    const days = z.coerce
      .number()
      .int()
      .min(1)
      .max(28)
      .default(7)
      .parse((req.query as any).days);
    const { rows } = await db.query(
      `SELECT kind,count(*)::int AS total,count(distinct user_id)::int AS people,
 percentile_cont(0.5) WITHIN GROUP (ORDER BY (meta->>'waitMs')::float) AS median_wait_ms
 FROM events WHERE created_at >= now()-$1::int*interval '1 day' GROUP BY kind ORDER BY kind`,
      [days],
    );
    const {
      rows: [summary],
    } = await db.query(`SELECT
 (SELECT count(*)::int FROM reports WHERE state='reported' AND urgent) AS urgent,
 (SELECT min(created_at) FROM appeals WHERE status='pending') AS oldest_appeal`);
    return { days, events: rows, live: ctx.stats(), ...summary };
  });
  app.get("/api/admin/users/:id", async (req) => {
    await ctx.admin(req);
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    const { rows } = await db.query(
      "SELECT id,alias,account,created_at FROM users WHERE id=$1",
      [id],
    );
    return { user: rows[0] ?? null };
  });
}
