import { mirror } from "./providers.ts";
import { randomUUID } from "node:crypto";
import type { Socket } from "socket.io";
import { z } from "zod";
import { type Ctx, type User, fail } from "./core.ts";
import { ready, score, shared } from "./feed.ts";

type Mode = "match" | "random";
type Entry = { user: User; mode: Mode; since: number; offered: boolean };
type Room = {
  id: string;
  members: [User, User];
  mode: Mode;
  friends: Set<string>;
  reveals: Map<string, string>;
  sent: Map<string, number>;
};
const scope = z.object({ roomId: z.string().uuid() });
const consent = scope.extend({ accept: z.boolean() });
const peer = (room: Room, id: string) =>
  room.members[room.members[0].id === id ? 1 : 0];

export async function register(ctx: Ctx, testing = false) {
  const { app, io, db } = ctx;
  const online = new Map<string, Socket>();
  const queue = new Map<string, Entry>();
  const rooms = new Map<string, Room>();
  if (!testing)
    await mirror(ctx, () => ({
      online: [...online.keys()],
      waiting: [...queue.keys()],
    }));
  const offline = new Map<string, number>();
  // Single-instance beta: serialize transitions, including awaits, so two concurrent
  // joins never reserve the same person. A restart closes all ephemeral rooms.
  await db.query("UPDATE rooms SET ended_at=now() WHERE ended_at IS NULL");
  let tail = Promise.resolve();
  function serial<T>(fn: () => Promise<T>) {
    const result = tail.then(fn);
    tail = result.then(
      () => {},
      () => {},
    );
    return result;
  }
  ctx.stats = () => ({ waiting: queue.size, rooms: rooms.size / 2 });
  const emit = (id: string, event: string, data: object) =>
    online.get(id)?.emit(event, data);
  const blocked = async (a: string, b: string) =>
    (
      await db.query(
        "SELECT 1 FROM blocks WHERE (owner=$1 AND target=$2) OR (owner=$2 AND target=$1)",
        [a, b],
      )
    ).rows.length > 0;
  const saved = async (a: string, b: string) =>
    (
      await db.query(
        "SELECT 1 FROM friendships WHERE a=$1 AND b=$2",
        [a, b].sort(),
      )
    ).rows.length > 0;
  async function finish(room: Room) {
    for (const { id } of room.members) {
      rooms.delete(id);
      offline.delete(id);
      emit(id, "room:end", { roomId: room.id });
    }
    await db.query("UPDATE rooms SET ended_at=now() WHERE id=$1", [room.id]);
  }
  ctx.kick = (id) => {
    online.get(id)?.disconnect(true);
    void serial(async () => {
      queue.delete(id);
      const room = rooms.get(id);
      if (room) await finish(room);
    }).catch(() => app.log.error("Could not finalize restricted room"));
  };
  async function authorized(socket: Socket) {
    const user = await ctx.authenticate(socket.handshake.auth.token);
    if (
      !socket.connected ||
      online.get(user.id) !== socket ||
      !(await ctx.eligible(user.id))
    )
      throw Error("Session unavailable");
    return user;
  }
  async function announce(room: Room, user: User) {
    const other = peer(room, user.id);
    emit(user.id, "room:ready", {
      roomId: room.id,
      alias: other.alias,
      avatar: other.avatar,
      mode: room.mode,
      interests: user.topics.filter((t) => other.topics.includes(t)),
      friend: await saved(user.id, other.id),
      card: room.mode === "match" ? await shared(db, user, other) : null,
    });
  }
  async function pair() {
    const now = Date.now();
    for (const [id, at] of offline) {
      const room = rooms.get(id);
      if (room && now - at >= 15000) await finish(room);
    }
    for (const [id, entry] of queue) {
      const socket = online.get(id);
      try {
        if (!socket) throw Error();
        entry.user = await authorized(socket);
        if (
          entry.mode === "match" &&
          (!entry.user.account ||
            entry.user.topics.length < 3 ||
            !(await ready(db, id)))
        )
          throw Error();
      } catch {
        queue.delete(id);
        emit(id, "queue:end", { reason: "ineligible" });
        continue;
      }
      if (!entry.offered && now - entry.since >= 30000) {
        entry.offered = true;
        emit(id, "queue:offer", {});
      }
    }
    const examined = new Set<string>();
    for (const [id, entry] of queue) {
      examined.add(id);
      let best: Entry | undefined,
        value = -1;
      for (const [uid, candidate] of queue) {
        if (
          examined.has(uid) ||
          entry.mode !== candidate.mode ||
          entry.user.language !== candidate.user.language
        )
          continue;
        if (await blocked(id, uid)) continue;
        const affinity =
          entry.mode === "match"
            ? ((await score(db, entry.user, candidate.user)) ?? 0)
            : Math.random();
        if (
          entry.mode === "match" &&
          affinity < 0.5 &&
          now - Math.min(entry.since, candidate.since) < 10000
        )
          continue;
        if (affinity > value) {
          best = candidate;
          value = affinity;
        }
      }
      if (!best) continue;
      const uid = best.user.id;
      const room: Room = {
        id: randomUUID(),
        members: [entry.user, best.user],
        mode: entry.mode,
        friends: new Set(),
        reveals: new Map(),
        sent: new Map(),
      };
      if (
        !(await ctx.eligible(id)) ||
        !(await ctx.eligible(uid)) ||
        !online.get(id)?.connected ||
        !online.get(uid)?.connected
      )
        continue;
      await db.query("INSERT INTO rooms (id,a,b,mode) VALUES ($1,$2,$3,$4)", [
        room.id,
        id,
        uid,
        entry.mode,
      ]);
      for (const member of room.members) {
        queue.delete(member.id);
        rooms.set(member.id, room);
      }
      try {
        for (const match of [entry, best]) {
          await announce(room, match.user);
          await ctx.event("match", match.user.id, {
            mode: entry.mode,
            waitMs: Date.now() - match.since,
          });
        }
      } catch (err) {
        await finish(room);
        throw err;
      }
    }
  }
  let busy = false;
  const tick = setInterval(() => {
    if (busy || (!offline.size && !queue.size)) return;
    busy = true;
    void serial(pair)
      .catch(() => app.log.error("Queue tick failed"))
      .finally(() => {
        busy = false;
      });
  }, 1000);
  tick.unref();
  app.addHook("onClose", async () => {
    clearInterval(tick);
    await tail;
  });

  app.get("/api/friends", async (req) => {
    const user = await ctx.user(req);
    if (!user.account || !(await ctx.eligible(user.id)))
      fail(403, "Account required");
    const { rows } = await db.query(
      `SELECT f.id,u.alias FROM friendships f JOIN users u
      ON u.id=CASE WHEN f.a=$1 THEN f.b ELSE f.a END WHERE f.a=$1 OR f.b=$1`,
      [user.id],
    );
    return { friends: rows };
  });
  app.delete<{ Params: { id: string } }>("/api/friends/:id", async (req) => {
    const user = await ctx.user(req);
    await serial(async () => {
      const { rows } = await db.query(
        "DELETE FROM friendships WHERE id=$1 AND (a=$2 OR b=$2) RETURNING a,b",
        [req.params.id, user.id],
      );
      const room = rooms.get(user.id);
      if (
        room &&
        rows.length &&
        room.members.every((m) => [rows[0].a, rows[0].b].includes(m.id))
      )
        room.friends.clear();
    });
    return { ok: true };
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (typeof token !== "string" || token.length > 8192) throw Error();
      const user = await ctx.authenticate(token);
      if (!(await ctx.eligible(user.id))) throw Error();
      socket.data.userId = user.id;
      next();
    } catch {
      next(Error("Session unavailable"));
    }
  });
  io.on("connection", (socket) => {
    const id: string = socket.data.userId;
    let windowStart = Date.now(),
      count = 0;
    void serial(async () => {
      if (!socket.connected) return;
      const old = online.get(id);
      online.set(id, socket);
      old?.disconnect(true);
      const user = await authorized(socket);
      const room = rooms.get(id);
      if (!room) return;
      if (
        Date.now() - (offline.get(id) ?? Date.now()) >= 15000 ||
        !(await ctx.eligible(peer(room, id).id))
      ) {
        await finish(room);
        return;
      }
      offline.delete(id);
      await announce(room, user);
      emit(peer(room, id).id, "room:presence", {
        roomId: room.id,
        connected: true,
      });
    }).catch(() => socket.disconnect(true));
    socket.on("disconnect", () => {
      void serial(async () => {
        if (online.get(id) !== socket) return;
        online.delete(id);
        queue.delete(id);
        const room = rooms.get(id);
        if (room) {
          offline.set(id, Date.now());
          emit(peer(room, id).id, "room:presence", {
            roomId: room.id,
            connected: false,
          });
        }
      });
    });

    function on<T>(
      name: string,
      schema: z.ZodType<T>,
      handler: (data: T, user: User) => Promise<void>,
    ) {
      socket.on(name, (payload, callback) => {
        const ack = typeof payload === "function" ? payload : callback;
        function result(error?: string) {
          const response = error ? { ok: false, error } : { ok: true };
          if (typeof ack === "function") ack(response);
          else if (error) socket.emit("live:error", { event: name, error });
        }
        if (Date.now() - windowStart > 10000) {
          windowStart = Date.now();
          count = 0;
        }
        if (++count > 60) return result("Rate limited");
        const data = schema.safeParse(
          typeof payload === "function" ? {} : (payload ?? {}),
        );
        if (!data.success) return result("Invalid request");
        void serial(async () => {
          const user = await authorized(socket);
          await handler(data.data, user);
        }).then(
          () => result(),
          () => result("Action unavailable"),
        );
      });
    }
    async function current(roomId: string) {
      const room = rooms.get(id);
      if (!room || room.id !== roomId) throw Error();
      const other = peer(room, id).id;
      if (!(await ctx.eligible(other)) || (await blocked(id, other))) {
        await finish(room);
        throw Error();
      }
      return room;
    }
    on(
      "queue:join",
      z.object({ mode: z.enum(["match", "random"]) }),
      async ({ mode }, user) => {
        if (rooms.has(id)) throw Error();
        if (mode === "match" && !user.account) throw Error("Account required");
        if (queue.get(id)?.mode === mode) return;
        if (
          mode === "match" &&
          (user.topics.length < 3 || !(await ready(db, id)))
        )
          throw Error();
        await ctx.event("queue_join", id, { mode });
        queue.set(id, { user, mode, since: Date.now(), offered: false });
        // Matching runs once per tick to batch joins and avoid repeated scans.
      },
    );
    on("queue:leave", z.object({}), async () => {
      if (queue.delete(id)) await ctx.event("queue_cancel", id);
    });
    on("room:skip", scope, async ({ roomId }) => {
      const room = await current(roomId);
      await finish(room);
      await ctx.event("skip", id, { mode: room.mode });
    });
    on("room:block", scope, async ({ roomId }) => {
      const { rows } = await db.query(
        "SELECT a,b FROM rooms WHERE id=$1 AND (a=$2 OR b=$2)",
        [roomId, id],
      );
      if (!rows.length) throw Error();
      const other = rows[0].a === id ? rows[0].b : rows[0].a;
      await db.tx(async (tx) => {
        await tx.query(
          "INSERT INTO blocks(owner,target) VALUES($1,$2) ON CONFLICT DO NOTHING",
          [id, other],
        );
        await tx.query(
          "DELETE FROM friendships WHERE a=$1 AND b=$2",
          [id, other].sort(),
        );
      });
      const room = rooms.get(id);
      if (room && peer(room, id).id === other) await finish(room);
      await ctx.event("block", id);
    });
    on(
      "chat:typing",
      scope.extend({ typing: z.boolean() }),
      async ({ roomId, typing }) => {
        const room = await current(roomId);
        emit(peer(room, id).id, "chat:typing", { roomId, typing });
      },
    );
    on(
      "chat:send",
      scope.extend({ text: z.string().trim().min(1).max(500) }),
      async ({ roomId, text }) => {
        const room = await current(roomId);
        const other = peer(room, id).id;
        const recipient = online.get(other);
        if (!recipient?.connected) throw Error();
        await authorized(recipient);
        recipient.emit("chat:message", { roomId, text });
        const sent = (room.sent.get(id) ?? 0) + 1;
        room.sent.set(id, sent);
        await ctx.event("chat_send", id, { mode: room.mode });
        if (sent === 3 && (room.sent.get(other) ?? 0) >= 3) {
          for (const m of room.members)
            await ctx.event("reciprocal", m.id, { mode: room.mode });
        }
      },
    );
    on("friend:consent", consent, async ({ roomId, accept }, user) => {
      const room = await current(roomId);
      const other = peer(room, id).id;
      if (accept && !online.get(other)?.connected) throw Error();
      if (!accept) room.friends.clear();
      else room.friends.add(id);
      let status = accept ? "pending" : "declined";
      if (room.friends.size === 2) {
        const recipient = online.get(other);
        if (!recipient) throw Error();
        const partner = await authorized(recipient);
        status = "signin";
        if (user.account && partner.account) {
          const { rows } = await db.query(
            "INSERT INTO friendships (id,a,b) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING id",
            [randomUUID(), ...[id, other].sort()],
          );
          status = "accepted";
          if (rows.length) await ctx.event("friend_accepted", id);
        }
      }
      for (const m of room.members)
        emit(m.id, "friend:status", { roomId, status });
    });
    on(
      "reveal:consent",
      consent.extend({ detail: z.string().trim().min(1).max(80).optional() }),
      async ({ roomId, accept, detail }) => {
        const room = await current(roomId);
        if (accept && !online.get(peer(room, id).id)?.connected) throw Error();
        if (!accept) room.reveals.clear();
        else if (!detail) throw Error();
        else room.reveals.set(id, detail);
        const mutual = room.reveals.size === 2;
        if (mutual) {
          const recipient = online.get(peer(room, id).id);
          if (!recipient) throw Error();
          await authorized(recipient);
        }
        for (const m of room.members)
          emit(m.id, "reveal:status", {
            roomId,
            status: mutual ? "accepted" : accept ? "pending" : "declined",
            detail: mutual ? room.reveals.get(peer(room, m.id).id) : undefined,
          });
        if (mutual) room.reveals.clear();
      },
    );
  });
}
