import cors from "@fastify/cors";
import { integrations, notifyWorkflow } from "./providers.ts";
import Fastify from "fastify";
import rateLimit from "@fastify/rate-limit";
import { Server } from "socket.io";
import { ZodError } from "zod";
import { type Ctx, fail } from "./core.ts";
import { database } from "./db.ts";
import { authenticate, routes } from "./auth.ts";
import * as feed from "./feed.ts";
import * as safety from "./safety.ts";
import * as live from "./live.ts";
import { monitor } from "./monitor.ts";
export async function build(
  options: {
    testing?: boolean;
    url?: string;
    dir?: string;
    origin?: string;
  } = {},
): Promise<Ctx> {
  const app = Fastify({ bodyLimit: 16384, requestTimeout: 15000 });
  const { db, close } = await database(options.url, options.dir);
  app.addHook("onClose", async () => close());
  const trusted = (origin?: string) =>
    !origin || !options.origin || origin === options.origin;
  if (options.origin)
    await app.register(cors, {
      origin: options.origin,
      methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Authorization", "Content-Type"],
    });
  const io = new Server(app.server, {
    cors: { origin: options.origin ?? false },
    maxHttpBufferSize: 8192,
    allowRequest: (req, cb) => cb(null, trusted(req.headers.origin)),
  });
  app.addHook("preClose", async () => {
    io.disconnectSockets(true);
    io.engine.close();
  });
  app.addHook("onRequest", async (req, res) => {
    if (!trusted(req.headers.origin)) fail(403, "Origin not allowed");
    res.header("X-Content-Type-Options", "nosniff");
    if (req.url.startsWith("/api/")) res.header("Cache-Control", "no-store");
  });
  app.setErrorHandler((e: any, req, reply) => {
    if (e instanceof ZodError)
      return reply.code(400).send({ error: "Invalid input" });
    if (e.statusCode >= 400 && e.statusCode < 500)
      return reply.code(e.statusCode).send({ error: e.message });
    console.error("Request failed", req.routeOptions.url, e.code ?? e.name);
    return reply.code(500).send({ error: "Service unavailable" });
  });
  await app.register(rateLimit, {
    global: !options.testing,
    max: 180,
    timeWindow: "1 minute",
  });
  const ctx: Ctx = {
    app,
    io,
    db,
    authenticate: (token) => authenticate(db, token, options.testing),
    user: (req) =>
      ctx.authenticate(
        req.headers.authorization?.match(/^Bearer (\S+)$/)?.[1] ?? "",
      ),
    async admin(req) {
      const u = await ctx.user(req);
      if (!u.admin || !(await ctx.eligible(u.id))) fail(403, "Admin only");
      return u;
    },
    async event(kind, id, meta = {}) {
      await db.query(
        "INSERT INTO events(kind,user_id,meta) VALUES ($1,$2,$3)",
        [kind, id, JSON.stringify(meta)],
      );
      if (
        !options.testing &&
        ["meme_created", "meme_reviewed", "meme_report", "report"].includes(
          kind,
        )
      )
        void notifyWorkflow(kind).catch(() =>
          console.warn("Workflow delivery failed"),
        );
    },
    kick() {},
    stats: () => ({ waiting: 0, rooms: 0 }),
    async eligible(id) {
      return (
        !!(
          await db.query(
            "SELECT 1 FROM sessions WHERE user_id=$1 AND expires_at>now() LIMIT 1",
            [id],
          )
        ).rows.length && (await safety.allowed(db, id))
      );
    },
  };
  monitor(ctx);
  routes(ctx);
  integrations(ctx);
  await feed.register(ctx);
  await safety.register(ctx);
  await live.register(ctx, options.testing);
  return ctx;
}
