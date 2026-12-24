import { test } from "node:test";
import assert from "node:assert/strict";
import { fixture } from "./helper.ts";
test("age and policy gates, guest sessions, analytics, role checks and logout", async (t) => {
  const { guest, ctx, close } = await fixture();
  t.after(close);
  const start = (payload: object) =>
    ctx.app.inject({ method: "POST", url: "/api/sessions", payload });
  const profile = { adult: true, community: true, topics: [1, 2, 3] };
  for (const bad of [
    { adult: false },
    { community: false },
    { topics: [3, 3] },
    { topics: [15] },
    { admin: true },
  ]) {
    assert.equal((await start({ ...profile, ...bad })).statusCode, 400);
  }
  const res = await start(profile);
  assert.equal(res.statusCode, 200);
  const { token, user } = res.json();
  const headers = { authorization: "Bearer " + token };
  assert.equal(user.admin, false);
  const me = () => ctx.app.inject({ url: "/api/me", headers });
  assert.equal((await me()).json().eligible, true);
  const admin = await guest({ admin: true });
  for (const url of [
    "/api/admin/health",
    "/api/admin/analytics",
    "/api/admin/users/" + user.id,
  ]) {
    assert.equal((await ctx.app.inject({ url, headers })).statusCode, 403);
    const ok = await ctx.app.inject({ url, headers: admin.headers });
    assert.equal(ok.statusCode, 200, ok.body);
    assert.ok(!ok.body.includes(token));
  }
  await ctx.app.inject({ method: "DELETE", url: "/api/sessions", headers });
  assert.equal((await me()).statusCode, 401);
});
