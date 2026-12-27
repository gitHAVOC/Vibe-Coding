import test from "node:test";
import assert from "node:assert/strict";
import { io, type Socket } from "socket.io-client";
import { fixture } from "./helper.ts";

function next(socket: Socket, event: string): Promise<any> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Timed out: " + event)), 5000);
    socket.once(event, (data) => {
      clearTimeout(timer);
      resolve(data);
    });
  });
}

test("Room isolation, language, reconnect, independent consent, blocking and account enforcement", async (t) => {
  const { ctx, guest, close } = await fixture();
  const url = await ctx.app.listen({ host: "127.0.0.1", port: 0 });
  const sockets: Socket[] = [];
  t.after(async () => {
    sockets.forEach((s) => s.disconnect());
    await close();
  });
  function client(token: string) {
    const socket = io(url, {
      auth: { token },
      reconnection: false,
      forceNew: true,
      transports: ["websocket"],
    });
    sockets.push(socket);
    return socket;
  }
  const a = await guest({ account: true, topics: [1, 2, 3] }),
    b = await guest({ account: true, topics: [1, 2, 3] }),
    c = await guest({ language: "Hindi" });
  const x = client(a.token),
    y = client(b.token),
    z = client(c.token);
  await Promise.all(sockets.map((s) => next(s, "connect")));
  await next(client("invalid"), "connect_error");
  async function send(
    socket: Socket,
    event: string,
    payload: object,
    ok = true,
  ) {
    const result = await socket.timeout(4000).emitWithAck(event, payload);
    assert.equal(result.ok, ok, event + JSON.stringify(result));
  }
  const join = (s: Socket) => send(s, "queue:join", { mode: "random" });
  await send(x, "queue:join", { mode: "match" }, false);
  const first = next(x, "room:ready"),
    second = next(y, "room:ready");
  await Promise.all([join(x), join(y), join(z)]);
  const { roomId } = await first;
  assert.equal((await second).roomId, roomId);
  assert.deepEqual(ctx.stats(), { waiting: 1, rooms: 1 });
  await send(z, "chat:send", { roomId, text: "not a member" }, false);
  await send(z, "room:block", { roomId }, false);
  const msg = next(y, "chat:message");
  await send(x, "chat:send", { roomId, text: "private message" });
  assert.deepEqual(await msg, { roomId, text: "private message" });
  const left = next(x, "room:presence");
  y.disconnect();
  assert.equal((await left).connected, false);
  await send(x, "chat:send", { roomId, text: "offline" }, false);
  const returned = client(b.token);
  assert.equal((await next(returned, "room:ready")).roomId, roomId);
  const request = next(returned, "reveal:status");
  await send(x, "reveal:consent", { roomId, accept: true, detail: "nickname" });
  assert.equal((await request).detail, undefined);
  const accepted = next(x, "reveal:status");
  await send(returned, "reveal:consent", {
    roomId,
    accept: true,
    detail: "alias",
  });
  assert.equal((await accepted).detail, "alias");
  const friends = async () =>
    (
      await ctx.app.inject({
        method: "GET",
        url: "/api/friends",
        headers: a.headers,
      })
    ).json().friends;
  await send(x, "friend:consent", { roomId, accept: true });
  assert.equal((await friends()).length, 0);
  await send(returned, "friend:consent", { roomId, accept: true });
  assert.equal((await friends()).length, 1);
  await send(x, "room:skip", { roomId });
  await send(returned, "chat:send", { roomId, text: "stale" }, false);
  for (const { user } of [a, b]) {
    await ctx.db.query(
      `INSERT INTO meme_draws (user_id,meme_id,vote)
      SELECT $1,id,2 FROM memes WHERE language='English' AND state='approved'
      ORDER BY id LIMIT 10`,
      [user.id],
    );
  }
  const nextRoom = next(x, "room:ready");
  await Promise.all(
    [x, returned].map((socket) =>
      send(socket, "queue:join", { mode: "match" }),
    ),
  );
  const matched = await nextRoom;
  assert.notEqual(matched.roomId, roomId);
  assert.equal(matched.card.language, "English");
  assert.deepEqual(matched.interests, [1, 2, 3]);
  await send(returned, "chat:send", { roomId, text: "stale" }, false);
  // A block from a previous room also closes a new match with the same person.
  await send(x, "room:block", { roomId });
  assert.equal((await friends()).length, 0);
  await Promise.all([join(x), join(returned)]);
  await new Promise((r) => setTimeout(r, 1300));
  assert.deepEqual(ctx.stats(), { waiting: 3, rooms: 0 });
  ctx.kick(b.user.id);
  await send(x, "queue:leave", {});
  assert.deepEqual(ctx.stats(), { waiting: 1, rooms: 0 });
  assert.equal(
    (
      await ctx.db.query(
        "SELECT 1 FROM events WHERE meta::text LIKE '%private message%'",
      )
    ).rows.length,
    0,
  );
});
