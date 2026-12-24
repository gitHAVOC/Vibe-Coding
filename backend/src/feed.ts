import { signedImage } from "./providers.ts";
import { type Ctx, type DB, type User, fail } from "./core.ts";
import { z } from "zod";
import type { FastifyRequest } from "fastify";

const words = (max: number) => z.string().trim().min(1).max(max);
const entry = z.strictObject({
  title: words(120),
  caption: words(280),
  language: z.enum(["English", "Hindi", "Hinglish"]),
  topic: z.int().min(0).max(14),
  creator: words(120),
  permission: words(300),
  source: words(500),
});
const review = z.strictObject({
  state: z.enum(["approved", "quarantined", "retired"]),
  reason: words(500),
});
const vote = { like: 2, love: 3, pass: -1, skip: 0 };
const reaction = z.strictObject({
  id: z.uuid(),
  action: z.enum(["like", "love", "pass", "skip", "undo"]),
});
type Card = Pick<
  z.infer<typeof entry>,
  "title" | "caption" | "topic" | "language"
> & { id: string };

export async function ready(db: DB, id: string) {
  const { rows } = await db.query(
    `select count(*)::int n from meme_draws d
    join users u on u.id=d.user_id join memes m on m.id=d.meme_id
    where user_id=$1 and current_deck and vote is not null and cardinality(u.topics)>=3
    and m.language=u.language and m.state='approved'`,
    [id],
  );
  return rows[0].n === 10;
}

export async function shared(db: DB, a: User, b: User): Promise<Card | null> {
  const { rows } = await db.query<Card>(
    `select id,topic,title,caption,language from memes m
    join meme_draws x on x.meme_id=m.id join meme_draws y on y.meme_id=m.id
    where x.user_id=$1 and y.user_id=$2 and x.vote>0 and y.vote>0 and state='approved'
    and language=$3 and language=$4 order by x.vote+y.vote desc,m.id limit 1`,
    [a.id, b.id, a.language, b.language],
  );
  return rows[0] ?? null;
}

export async function score(db: DB, a: User, b: User): Promise<number | null> {
  // Neutral skips and absent preference fields have no weight. Never infer culture.
  const { rows } = await db.query(
    `select d.user_id,d.meme_id,m.topic,d.vote from meme_draws d
    join memes m on d.meme_id=m.id where user_id in ($1,$2) and vote<>0
    and m.state='approved' and m.language=$3`,
    [a.id, b.id, a.language],
  );
  let sum = 0,
    weights = 0;
  function include(value: number, weight: number) {
    sum += value * weight;
    weights += weight;
  }
  for (const [key, weight] of [
    ["meme_id", 40],
    ["topic", 30],
  ] as const) {
    const groups = new Map<string | number, [number, number, number, number]>();
    for (const row of rows) {
      const pair = groups.get(row[key]) ?? [0, 0, 0, 0];
      const i = row.user_id === a.id ? 0 : 2;
      pair[i] += row.vote;
      pair[i + 1]++;
      groups.set(row[key], pair);
    }
    const overlap = [...groups.values()].filter(([, n, , m]) => n && m);
    if (overlap.length)
      include(
        overlap.reduce(
          (s, [x, n, y, m]) => s + 1 - Math.abs(x / n - y / m) / 4,
          0,
        ) / overlap.length,
        weight,
      );
  }
  if (a.topics.length && b.topics.length)
    include(
      a.topics.filter((t) => b.topics.includes(t)).length /
        new Set([...a.topics, ...b.topics]).size,
      15,
    );
  if (a.culture && b.culture) include(Number(a.culture === b.culture), 10);
  if (a.pace && b.pace) include(Number(a.pace === b.pace), 5);
  return weights ? sum / weights : null;
}

async function draw(db: DB, user: User) {
  // Never expose rights metadata; prefer unseen cards before repeating a small inventory.
  await db.query("select id from users where id=$1 for update", [user.id]);
  const { rows } = await db.query<
    Card & {
      image_path: string | null;
      likes: number;
      seen: boolean;
      recent: boolean;
    }
  >(
    `
    select m.id,m.topic,m.title,m.caption,m.language,m.image_path,
      (select count(*)::int from meme_draws where meme_id=m.id and vote>0) likes,
      d.user_id is not null seen, coalesce(d.current_deck,false) recent
    from memes m left join meme_draws d on m.id=d.meme_id and d.user_id=$1
    where m.language=$2 and state='approved'
    and not exists(select 1 from meme_reports where user_id=$1 and meme_id=m.id)
    order by d.drawn_at nulls first, random()`,
    [user.id, user.language],
  );
  if (rows.length < 10)
    fail(409, "Not enough available cards in this language");
  const chosen = new Set<(typeof rows)[number]>();
  const preferred = (m: Card) => user.topics.includes(m.topic);
  const pool = rows.filter((m) => !m.seen);
  const older = rows.filter((m) => !m.recent);
  const candidates =
    pool.length >= 10 ? pool : older.length >= 10 ? older : rows;
  candidates
    .filter(preferred)
    .slice(0, 7)
    .forEach((m) => chosen.add(m));
  candidates
    .filter((m) => !chosen.has(m))
    .sort((a, b) => b.likes - a.likes || a.id.localeCompare(b.id))
    .slice(0, 2)
    .forEach((m) => chosen.add(m));
  for (const m of [...candidates.filter((m) => !preferred(m)), ...candidates]) {
    if (chosen.size === 10) break;
    chosen.add(m);
  }
  const cards = [...chosen].map(
    ({ id, topic, title, caption, language, image_path }) => ({
      image_path,
      id,
      topic,
      title,
      caption,
      language,
    }),
  );
  await db.query(
    "update meme_draws set current_deck=false where user_id=$1 and current_deck",
    [user.id],
  );
  await db.query(
    `insert into meme_draws(user_id,meme_id) select $1,unnest($2::text[])
    on conflict(user_id,meme_id) do update set current_deck=true,drawn_at=now(),vote=null,reacted_at=null`,
    [user.id, cards.map((c) => c.id)],
  );
  return { cards };
}

export async function register(ctx: Ctx) {
  const { app, db } = ctx;
  async function member(req: FastifyRequest) {
    const user = await ctx.user(req);
    if (!(await ctx.eligible(user.id))) fail(403, "Access restricted");
    return user;
  }
  app.post("/api/feed", async (req) => {
    const u = await member(req);
    const deck = await db.tx((q) => draw(q, u));
    await ctx.event("deck_drawn", u.id, { count: deck.cards.length });
    return {
      cards: await Promise.all(
        deck.cards.map(async ({ image_path, ...card }) =>
          image_path
            ? {
                ...card,
                image: await signedImage(image_path).catch(() => null),
              }
            : card,
        ),
      ),
    };
  });
  app.post("/api/reactions", async (req) => {
    const u = await member(req);
    const { id, action } = reaction.parse(req.body);
    const undo = action === "undo";
    const changed = await db.tx(async (q) => {
      await q.query("select id from users where id=$1 for update", [u.id]);
      const { rows } = await q.query(
        `update meme_draws d set vote=$3,
        reacted_at=case when $3::int is null then null else clock_timestamp() end
        from memes m where d.user_id=$1 and d.meme_id=$2 and d.current_deck
        and m.id=d.meme_id and m.state='approved' and m.language=$4
        and not exists(select 1 from meme_reports where user_id=$1 and meme_id=$2)
        and (case when $3::int is null then d.meme_id=(
          select meme_id from meme_draws where user_id=$1 and current_deck and reacted_at is not null
          order by reacted_at desc limit 1) else d.vote is null end) returning m.topic`,
        [u.id, id, undo ? null : vote[action], u.language],
      );
      return rows[0];
    });
    if (!changed) fail(409, "Card unavailable or reaction already recorded");
    await ctx.event("reaction", u.id, { action, topic: changed.topic });
    return { ok: true };
  });
  app.post("/api/memes/:id/report", async (req) => {
    const u = await member(req);
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    const { reason } = z.strictObject({ reason: words(500) }).parse(req.body);
    await db.tx(async (q) => {
      const changed = await q.query(
        `update meme_draws set vote=0,reacted_at=null
        where user_id=$1 and meme_id=$2 and current_deck returning meme_id`,
        [u.id, id],
      );
      if (!changed.rows.length) fail(404, "Card unavailable");
      await q.query(
        "insert into meme_reports(user_id,meme_id,reason) values($1,$2,$3) on conflict do nothing",
        [u.id, id, reason],
      );
    });
    await ctx.event("meme_report", u.id);
    return { ok: true };
  });
  app.get("/api/admin/memes", async (req) => {
    const admin = await ctx.admin(req);
    await ctx.event("library_view", admin.id);
    const { rows } =
      await db.query(`select m.*,array(select reason from meme_reports r where r.meme_id=m.id) reports
      from memes m order by created_at desc`);
    return { memes: rows };
  });
  app.post("/api/admin/memes", async (req) => {
    const admin = await ctx.admin(req);
    const m = entry.parse(req.body);
    const { rows } = await db.query(
      `insert into memes(title,caption,topic,language,creator,permission,source)
      values($1,$2,$3,$4,$5,$6,$7) on conflict do nothing returning id`,
      [
        m.title,
        m.caption,
        m.topic,
        m.language,
        m.creator,
        m.permission,
        m.source,
      ],
    );
    if (!rows.length) fail(409, "Duplicate card");
    await ctx.event("meme_created", admin.id, { id: rows[0].id });
    return rows[0];
  });
  app.patch("/api/admin/memes/:id", async (req) => {
    const admin = await ctx.admin(req);
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    const { state, reason } = review.parse(req.body);
    await db.tx(async (q) => {
      const changed = await q.query(
        "update memes set state=$2 where id=$1 returning id",
        [id, state],
      );
      if (!changed.rows.length) fail(404, "Card unavailable");
      await q.query(
        "insert into meme_reviews(meme_id,reviewer,state,reason) values($1,$2,$3,$4)",
        [id, admin.id, state, reason],
      );
    });
    await ctx.event("meme_reviewed", admin.id, { id, state });
    return { ok: true };
  });
}
