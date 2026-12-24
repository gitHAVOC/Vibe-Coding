import test from "node:test";
import assert from "node:assert/strict";
import { fixture } from "./helper.ts";
import { allowed } from "../src/safety.ts";

test("Private reports, independent review, concurrent appeals, multiple sanctions and expiry", async (t) => {
  const { ctx, guest, close } = await fixture();
  t.after(close);
  const reporter = await guest(),
    target = await guest();
  const mod = await guest({ admin: true }),
    peer = await guest({ admin: true }),
    other = await guest({ admin: true });
  const call = async (
    actor: typeof mod,
    url: string,
    body?: object,
    expected = 200,
  ) => {
    const res = await ctx.app.inject({
      method: body ? "POST" : "GET",
      url: "/api/" + url,
      headers: actor.headers,
      payload: body,
    });
    assert.equal(res.statusCode, expected, url + " " + res.body);
    return res.json();
  };
  const claim = (actor: typeof mod, id: string, code = 200) =>
    call(actor, "admin/cases/" + id + "/claim", {}, code);
  const decide = (actor: typeof mod, id: string, action: string, code = 200) =>
    call(
      actor,
      "admin/cases/" + id + "/decision",
      {
        action,
        rule: "abuse",
        reason: "Repeated spam",
        confirmed: true,
        hours: action === "shorten" ? 1 : 24,
      },
      code,
    );
  async function openCase(roomId: string) {
    await ctx.db.query("INSERT INTO rooms(id,a,b) VALUES($1,$2,$3)", [
      roomId,
      reporter.user.id,
      target.user.id,
    ]);
    const { id } = await call(reporter, "reports", {
      roomId,
      reason: "spam",
      evidence: "private context",
    });
    await claim(mod, id);
    return id;
  }
  const a = await openCase("first");
  assert.equal(await allowed(ctx.db, target.user.id), true);
  await call(reporter, "admin/cases", undefined, 403);
  await call(peer, "reports", { roomId: "first", reason: "spam" }, 404);
  assert.equal((await call(mod, "admin/cases?state=reported"))[0].id, a);
  await call(peer, "admin/cases/" + a, undefined, 403);
  await claim(peer, a, 409);
  assert.equal(
    (await call(mod, "admin/cases/" + a)).evidence,
    "private context",
  );
  await decide(mod, a, "ban");
  assert.equal(await allowed(ctx.db, target.user.id), true);
  await claim(mod, a, 403);
  await claim(peer, a);
  await decide(peer, a, "confirm");
  assert.equal(await allowed(ctx.db, target.user.id), false);
  const reason = { reason: "Please review my restriction" };
  await call(reporter, "appeals/" + a, reason, 404);
  const both = await Promise.all(
    [0, 1].map(() =>
      ctx.app.inject({
        url: "/api/appeals/" + a,
        method: "POST",
        headers: target.headers,
        payload: reason,
      }),
    ),
  );
  assert.deepEqual(both.map((r) => r.statusCode).sort(), [200, 409]);
  const [notice] = await call(target, "appeals");
  assert.equal(
    notice.receipt,
    both.find((r) => r.statusCode === 200)!.json().receipt,
  );
  assert.ok(!JSON.stringify(notice).includes("private context"));
  await claim(peer, a, 403);
  await claim(other, a);
  const b = await openCase("second");
  await decide(mod, b, "suspend");
  assert.equal((await decide(other, a, "lift")).restricted, true);
  await call(target, "appeals/" + b, reason);
  await claim(peer, b);
  await decide(peer, b, "shorten");
  assert.equal(await allowed(ctx.db, target.user.id), false);
  const c = await openCase("third");
  await decide(mod, c, "suspend");
  await call(target, "appeals/" + c, reason);
  await ctx.db.query(
    "UPDATE sanctions SET started_at=now()-interval '2 hours',expires_at=now()-interval '1 hour' WHERE user_id=$1 AND revoked_at IS NULL",
    [target.user.id],
  );
  assert.equal(await allowed(ctx.db, target.user.id), true);
  const notices = await call(target, "appeals");
  assert.equal(
    notices.find((x: { id: string }) => x.id === c).status,
    "expired",
  );
  const d = await openCase("fourth");
  await decide(mod, d, "suspend");
  await call(target, "appeals/" + d, reason);
  await claim(peer, d);
  assert.equal((await decide(peer, d, "uphold")).restricted, true);
  await claim(other, d);
  assert.equal((await decide(other, d, "lift")).restricted, false);
  const latest = (await call(target, "appeals")).find(
    (x: { id: string }) => x.id === d,
  );
  assert.equal(latest.status, "upheld");
  assert.equal(latest.state, "lifted");
  assert.ok(
    (await call(other, "admin/audit")).some(
      (x: { action: string }) => x.action === "lift",
    ),
  );
});
