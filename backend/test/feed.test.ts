import { test } from "node:test";
import assert from "node:assert/strict";
import { ready, score, shared } from "../src/feed.ts";
import { fixture } from "./helper.ts";

test("Eligible decks, validated reactions, undo, safety reports and editorial review", async (t) => {
  const { ctx, guest, close } = await fixture();
  t.after(close);
  const { app, db } = ctx;
  const topics = [1, 3, 4];
  const a = await guest({ topics, language: "Hindi" });
  const b = await guest({ topics, language: "Hindi" });
  const admin = await guest({ admin: true });
  const post = (url: string, payload: object, headers = a.headers) =>
    app.inject({ method: "POST", url, headers, payload });
  const feed = async (headers = a.headers) => {
    const res = await post("/api/feed", {}, headers);
    assert.equal(res.statusCode, 200, res.body);
    return res.json().cards as {
      id: string;
      language: string;
      topic: number;
    }[];
  };
  assert.equal(
    await score(
      db,
      { ...a.user, culture: "Indian", pace: "Short" },
      { ...b.user, culture: "Global", pace: "Long" },
    ),
    0.5,
  );
  const deck = await feed();
  assert.equal(new Set(deck.map((m) => m.id)).size, 10);
  assert.ok(deck.every((m) => m.language === "Hindi" && m.topic <= 14));
  assert.ok(deck.filter((m) => topics.includes(m.topic)).length >= 7);
  const reaction = (id: string, action: string, headers = a.headers) =>
    post("/api/reactions", { id, action }, headers);
  assert.equal((await reaction(deck[0].id, "like", b.headers)).statusCode, 409);
  for (const { id } of deck) {
    const res = await reaction(id, "love");
    assert.equal(res.statusCode, 200, res.body);
  }
  const last = deck[9].id;
  assert.equal((await reaction(last, "like")).statusCode, 409);
  assert.equal(await ready(db, a.user.id), true);
  assert.equal((await reaction(deck[3].id, "undo")).statusCode, 409);
  assert.equal((await reaction(last, "undo")).statusCode, 200);
  assert.equal(await ready(db, a.user.id), false);
  assert.equal((await reaction(last, "skip")).statusCode, 200);
  assert.equal(await ready(db, a.user.id), true);
  const second = await feed(b.headers);
  const common = second.find(
    (m) => m.id !== last && deck.some((c) => c.id === m.id),
  );
  assert.ok(common);
  assert.equal((await reaction(common.id, "love", b.headers)).statusCode, 200);
  assert.equal(await score(db, a.user, b.user), 1);
  assert.equal((await shared(db, a.user, b.user))?.id, common.id);
  assert.equal(
    (await post("/api/memes/" + common.id + "/report", { reason: "Duplicate" }))
      .statusCode,
    200,
  );
  assert.equal(await shared(db, a.user, b.user), null);
  assert.equal((await reaction(common.id, "undo")).statusCode, 409);
  let previous = deck;
  for (let i = 0; i < 6; i++) {
    const next = await feed();
    assert.ok(
      next.every(
        (m) => m.id !== common.id && !previous.some((c) => c.id === m.id),
      ),
    );
    previous = next;
  }
  const url = "/api/admin/memes";
  const card = {
    topic: 0,
    language: "English",
    title: "New card",
    caption: "A caption",
    creator: "Staff",
    permission: "Original",
    source: "Test",
  };
  assert.equal((await post(url, card)).statusCode, 403);
  assert.equal(
    (await post(url, { ...card, topic: 15 }, admin.headers)).statusCode,
    400,
  );
  const draft = await post(url, card, admin.headers);
  assert.equal(draft.statusCode, 200, draft.body);
  assert.equal((await post(url, card, admin.headers)).statusCode, 409);
  const library = await app.inject({ url, headers: admin.headers });
  assert.equal(
    library.json().memes.find((m: { id: string }) => m.id === draft.json().id)
      .state,
    "pending",
  );
  for (const state of ["approved", "quarantined", "retired"]) {
    const res = await app.inject({
      method: "PATCH",
      url: url + "/" + draft.json().id,
      headers: admin.headers,
      payload: { state, reason: "Checked title and source" },
    });
    assert.equal(res.statusCode, 200, res.body);
  }
  assert.equal(
    (
      await db.query("select * from meme_reviews where meme_id=$1", [
        draft.json().id,
      ])
    ).rows.length,
    3,
  );
});
