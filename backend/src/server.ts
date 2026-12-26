import { build } from "./app.ts";
import { serveWeb } from "./web.ts";
import { fileURLToPath } from "node:url";
const port = Number(process.env.PORT ?? 8787);
const prod = process.env.NODE_ENV === "production";
const origin = process.env.APP_ORIGIN ?? "http://127.0.0.1:" + port;
if (
  prod &&
  (!origin.startsWith("https://") ||
    !process.env.DATABASE_URL ||
    !process.env.SUPABASE_URL ||
    !process.env.SUPABASE_PUBLISHABLE_KEY)
)
  throw Error("Configure HTTPS origin, database and Supabase first");
const { app, db } = await build({
  url: process.env.DATABASE_URL,
  dir: fileURLToPath(new URL("../.beta-db", import.meta.url)),
  origin,
});
await serveWeb(app);
const clean = async () => {
  await db.query(
    "DELETE FROM events WHERE created_at<now()-interval '30 days'",
  );
  await db.query("DELETE FROM sessions WHERE expires_at<now()");
};
const timer = setInterval(
  () => clean().catch(() => console.error("Cleanup failed")),
  3600000,
).unref();
app.addHook("onClose", async () => {
  clearInterval(timer);
});
for (const sig of ["SIGTERM", "SIGINT"])
  process.once(sig, () => void app.close());
console.log(
  "VibeMatch",
  await app.listen({ host: prod ? "0.0.0.0" : "127.0.0.1", port }),
);
