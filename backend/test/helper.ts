import { build } from "../src/app.ts";
import { issue } from "../src/auth.ts";
import { randomUUID } from "node:crypto";
import type { User } from "../src/core.ts";
export async function fixture() {
  const ctx = await build({ testing: true });
  async function guest(opts: Partial<User> = {}) {
    const { account, admin, id, ...profile } = opts;
    const result = await ctx.db.tx((tx) =>
      issue(tx, profile, account || admin ? randomUUID() : null, !!admin),
    );
    return { ...result, headers: { authorization: "Bearer " + result.token } };
  }
  return { ctx, guest, close: () => ctx.app.close() };
}
