import { test } from "node:test";
import assert from "node:assert/strict";
import { fixture } from "./helper.ts";
import { notifyWorkflow, signedImage } from "../src/providers.ts";
test("private image signing, optional tag suggestions and minimal webhook payload", async (t) => {
  const { ctx, close, guest } = await fixture();
  t.after(close);
  const admin = await guest({ admin: true });
  const {
    rows: [card],
  } = await ctx.db.query("select id from memes limit 1");
  const path = "/api/admin/memes/" + card.id + "/suggest";
  const previous = { ...process.env };
  t.after(() => {
    process.env = previous;
  });
  Object.assign(process.env, {
    SUPABASE_URL: "https://storage.invalid",
    SUPABASE_SECRET_KEY: "sb_secret_test",
    SUPABASE_BUCKET: "vibematch",
    N8N_WEBHOOK_URL: "https://workflow.invalid",
    N8N_WEBHOOK_SECRET: "test",
    GEMINI_MODEL: "gemini-test",
    GEMINI_API_KEY: "test",
  });
  const calls: string[] = [];
  t.mock.method(
    globalThis,
    "fetch",
    async (url: string, options: RequestInit) => {
      calls.push(url);
      if (url.startsWith("https://workflow.invalid")) {
        assert.deepEqual(Object.keys(JSON.parse(String(options.body))).sort(), [
          "at",
          "kind",
        ]);
        return Response.json({});
      }
      if (url.includes("storage.invalid"))
        return Response.json({
          signedURL: "/object/sign/vibematch/test.png?token=temp",
        });
      return Response.json({
        candidates: [{ content: { parts: [{ text: "6" }] } }],
      });
    },
  );
  const post = (headers: Record<string, string>) =>
    ctx.app.inject({ method: "POST", url: path, headers, payload: {} });
  assert.equal((await post((await guest()).headers)).statusCode, 403);
  assert.equal((await post(admin.headers)).json().topic, 6);
  await notifyWorkflow("report");
  assert.match(
    await signedImage("test.png"),
    /storage.invalid\/storage\/v1\/object\/sign/,
  );
  assert.equal(calls.length, 3);
});
