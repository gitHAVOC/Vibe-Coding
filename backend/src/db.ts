import { readFile, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import type { DB } from "./core.ts";
import { Pool } from "pg";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";

type Runner = { query(sql: string, args?: any[]): Promise<{ rows: any[] }> };
function wrap(client: Runner): DB {
  return {
    async query(sql, params = []) {
      return { rows: (await client.query(sql, params)).rows };
    },
    async tx() {
      throw Error("Nested transaction");
    },
  };
}
export async function database(url?: string, dir?: string) {
  let hasLedger = false;
  let db: DB,
    close: () => Promise<void>,
    exec: (sql: string) => Promise<unknown>;
  if (url) {
    const connection = new URL(url);
    if (connection.hostname.endsWith(".supabase.co") && !connection.searchParams.has("sslrootcert")) {
      connection.searchParams.set("sslmode", "verify-full");
      connection.searchParams.set("sslrootcert", fileURLToPath(new URL("../supabase-ca.crt", import.meta.url)));
    }
    const pool = new Pool({
      connectionString: connection.href,
      options: "-c search_path=vibematch",
      max: 8,
      connectionTimeoutMillis: 5000,
    });
    pool.on("error", () => console.error("Database connection interrupted"));
    // A provisioned database only needs runtime access to the app schema.
    const existing = await pool.query("SELECT to_regclass('vibematch.migrations') AS ledger");
    hasLedger = Boolean(existing.rows[0].ledger);
    if (!hasLedger) {
      await pool.query("CREATE SCHEMA IF NOT EXISTS vibematch");
    }
    db = wrap(pool);
    db.tx = async (fn) => {
      const c = await pool.connect();
      try {
        await c.query("BEGIN");
        const out = await fn(wrap(c));
        await c.query("COMMIT");
        return out;
      } catch (err) {
        await c.query("ROLLBACK");
        throw err;
      } finally {
        c.release();
      }
    };
    close = () => pool.end();
    exec = (sql) => pool.query(sql);
  } else {
    const pg = new PGlite(dir);
    await pg.waitReady;
    db = wrap(pg);
    db.tx = (fn) => pg.transaction((t) => fn(wrap(t)));
    close = () => pg.close();
    exec = (sql) => pg.exec(sql);
  }
  try {
    if (!hasLedger) await exec(
      "CREATE TABLE IF NOT EXISTS migrations(name text PRIMARY KEY, digest text NOT NULL)",
    );
    const root = new URL("../migrations/", import.meta.url);
    for (const name of (await readdir(root))
      .filter((x) => /^\d+_\w+\.sql$/.test(x))
      .sort()) {
      const sql = (await readFile(new URL(name, root), "utf8")).replaceAll(
        "\r\n",
        "\n",
      );
      const digest = createHash("sha256").update(sql).digest("hex");
      const prior = (
        await db.query("SELECT digest FROM migrations WHERE name=$1", [name])
      ).rows[0];
      if (prior) {
        if (prior.digest !== digest) throw Error("Migration changed: " + name);
        continue;
      }
      await exec(
        `BEGIN;\n${sql}\nINSERT INTO migrations VALUES ('${name}','${digest}'); COMMIT;`,
      );
    }
    return { db, close };
  } catch (e) {
    await close();
    throw e;
  }
}
