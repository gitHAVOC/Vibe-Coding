import { chromium } from "playwright-core";
import { fixture } from "./helper.ts";
import { serveWeb } from "../src/web.ts";
import assert from "node:assert/strict";
const { ctx, guest, close } = await fixture();
const errors = [];
let browser;
try {
  await serveWeb(ctx.app);
  const url = await ctx.app.listen({ host: "127.0.0.1", port: 0 });
  browser = await chromium.launch({ channel: "chrome", headless: true });
  async function page(token) {
    const p = await browser.newPage();
    p.setDefaultTimeout(7000);
    p.on("pageerror", (e) => errors.push(e.message));
    if (token)
      await p.addInitScript(
        (v) => sessionStorage.setItem("vm.session", v),
        token,
      );
    await p.goto(url);
    return p;
  }
  const btn = (p, name) => p.getByRole("button", { name, exact: true });
  const [a, b] = await Promise.all([
    page((await guest({ account: true })).token),
    page((await guest({ account: true })).token),
  ]);
  await Promise.all(
    [a, b].map(async (p) => {
      for (const text of ["Relatable", "Bollywood", "Gaming"])
        await p.locator(".chips button").filter({ hasText: text }).click();
      await btn(p, "Find My Vibe").click();
      await p.getByText("I’m 18 or older").click();
      for (let i = 1; i <= 10; i++) {
        await p.getByText(i + " / 10", { exact: true }).waitFor();
        await btn(p, "Like").click();
      }
      await btn(p, "Find a match").click();
      await p
        .getByLabel("Message", { exact: true })
        .waitFor({ timeout: 18000 });
    }),
  );
  await a.getByLabel("Message", { exact: true }).fill("Hello VibeMatch");
  await a.getByLabel("Send message").click();
  await b.getByText("Hello VibeMatch").waitFor();
  await btn(b, "Report").click();
  await b.getByText("Spam", { exact: true }).click();
  await b.getByText("Report sent", { exact: true }).waitFor();
  console.log("Two decks, matching, messaging and report passed");
  async function review(action) {
    const admin = await page((await guest({ admin: true })).token);
    await admin.goto(url + "/#admin");
    await admin.getByText("Active chats", { exact: true }).waitFor();
    await btn(admin, "Connections").click();
    await admin.getByText("POST /api/feed", { exact: true }).waitFor();
    await btn(admin, "Meme library").click();
    await admin.getByText("Add a text card").waitFor();
    await admin.route("**/api/admin/memes/*/suggest", (route) =>
      route.fulfill({ json: { topic: 0 } }),
    );
    await btn(admin, "Suggest topic with Gemini").click();
    await admin.getByText("Suggested topic · Relatable").waitFor();
    await admin.route("**/api/admin/memes/*/suggest", (route) =>
      route.fulfill({ status: 502, json: { error: "Unavailable" } }),
    );
    await btn(admin, "Suggest topic with Gemini").click();
    await admin.getByText(/Gemini couldn’t suggest/).waitFor();
    await btn(admin, "Moderation").click();
    await btn(admin, "Claim").click();
    await admin.locator("form select").selectOption(action);
    if (action === "suspend") {
      await admin.locator("[name=rule]").fill("No spam");
      await admin.locator("[name=hours]").fill("1");
    }
    await admin.locator("[name=reason]").fill("Test moderation decision");
    await admin.locator("[name=confirmed]").check();
    await admin.locator("form button[type=submit]").click();
    await admin.getByText(/Decision saved/).waitFor();
    await admin.close();
  }
  await review("suspend");
  await a.goto(url + "/#appeal");
  await a.locator("textarea").fill("Please review my restriction.");
  await btn(a, "Submit appeal").click();
  await a.getByText(/Appeal submitted/).waitFor();
  await review("lift");
  await btn(a, "Refresh").click();
  await a.getByText(/Appeal lifted/).waitFor();
  await b.goto(url + "/#admin");
  await b.getByText("Admin only").waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Moderator suspension, private appeal, independent reversal and guest exclusion passed",
  );
} finally {
  await browser?.close();
  await close();
}
