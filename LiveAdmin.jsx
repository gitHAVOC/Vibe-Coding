import React, { useState, useEffect } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Stack } from "@astryxdesign/core/Stack";
import { Toggle } from "./Appearance";
import { api, signIn } from "./liveClient.js";
import wordmark from "./vibematch.svg?inline";

const date = (value) => (value ? new Date(value).toLocaleString() : "—");
const tabs = {
  analytics: "Analytics",
  health: "Connections",
  cases: "Moderation",
  memes: "Meme library",
  audit: "Audit log",
};
const labels = {
  dismiss: "Dismiss report",
  warn: "Warn",
  suspend: "Suspend",
  ban: "Propose permanent ban",
  confirm: "Confirm permanent ban",
  lift: "Lift restriction",
  shorten: "Shorten restriction",
  uphold: "Uphold restriction",
};
function Rows({ columns, rows }) {
  return (
    <section className="table">
      <table>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([key, ...cols]) => (
            <tr key={key}>
              {cols.map((v, i) => (
                <td key={columns[i]}>{v}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p>No records to display.</p>}
    </section>
  );
}
const topics = [
    "Relatable",
    "Bollywood",
    "Dark humor",
    "Gaming",
    "Corporate",
    "Cricket",
    "Sarcasm",
    "Relationships",
    "College",
    "Brainrot",
    "Animals",
    "Gym",
    "Food",
    "Finance",
    "Stand-up",
  ];
function GeminiSuggestion({ id }) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  async function suggest() {
    setPending(true);
    setMessage("");
    try {
      const { topic } = await api("/admin/memes/" + id + "/suggest", {});
      if (!Number.isInteger(topic) || !topics[topic]) throw Error();
      setMessage("Suggested topic · " + topics[topic]);
    } catch {
      setMessage("Gemini couldn’t suggest a topic. Please try again.");
    } finally {
      setPending(false);
    }
  }
  return (
    <div>
      <Button type="button" label={pending ? "Asking Gemini…" : "Suggest topic with Gemini"} onClick={suggest} isDisabled={pending} />
      <p role="status">{message || "Sends the title and caption to Gemini. No changes are saved."}</p>
    </div>
  );
}
function Library({ memes, busy, submit }) {
  const [search, filter] = useState("");
  const [selected, select] = useState("");
  const results = memes.filter((m) =>
    [
      m.language,
      m.title,
      m.state,
      m.caption,
      m.reports.length ? "reported" : "",
    ]
      .join(" ")
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  const item = results.find((m) => m.id === selected) ?? results[0];
  return (
    <Stack gap={3}>
      <details>
        <summary>Add a text card</summary>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const data = Object.fromEntries(new FormData(e.currentTarget));
            submit("/admin/memes", { ...data, topic: Number(data.topic) });
          }}
        >
          {["title", "caption", "creator", "permission", "source"].map(
            (field) => (
              <label key={field}>
                {field}
                <input name={field} required />
              </label>
            ),
          )}
          <label>
            Language
            <select name="language">
              <option>English</option>
              <option>Hindi</option>
              <option>Hinglish</option>
            </select>
          </label>
          <label>
            Topic
            <select name="topic">
              {topics.map((t, i) => (
                <option key={t} value={i}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <Button type="submit" label="Save for review" isDisabled={busy} />
        </form>
      </details>
      <label>
        Search cards
        <input
          type="search"
          placeholder="Topic text, language, status or reported"
          value={search}
          onChange={(e) => filter(e.target.value)}
        />
      </label>
      {item ? (
        <>
          <label>
            {results.length} cards
            <select value={item.id} onChange={(e) => select(e.target.value)}>
              {results.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.language} · {m.title}
                </option>
              ))}
            </select>
          </label>
          <h3>{item.title}</h3>
          <p>{item.caption}</p>
          <GeminiSuggestion key={item.id} id={item.id} />
          <p>
            {item.state} · {item.creator} · {item.permission} · {item.source}
          </p>
          {item.reports.map((reason, i) => (
            <p key={i}>Report · {reason}</p>
          ))}
          <form
            key={item.id}
            onSubmit={(e) => {
              e.preventDefault();
              submit(
                "/admin/memes/" + item.id,
                Object.fromEntries(new FormData(e.currentTarget)),
                "PATCH",
              );
            }}
          >
            <label>
              Decision
              <select name="state">
                <option value="quarantined">Quarantine</option>
                <option value="approved">Approve</option>
                <option value="retired">Retire</option>
              </select>
            </label>
            <label>
              Reason
              <input name="reason" required maxLength={500} />
            </label>
            <Button type="submit" label="Record decision" isDisabled={busy} />
          </form>
        </>
      ) : (
        <p>No cards found.</p>
      )}
    </Stack>
  );
}
function Analytics({ data }) {
  return (
    <>
      <section className="metrics">
        {Object.entries({
          Waiting: data.live.waiting,
          "Active chats": data.live.rooms,
          "Urgent reports": data.urgent,
          "Oldest pending appeal": date(data.oldest_appeal),
        }).map(([key, value]) => (
          <section key={key} className="panel">
            <small>{key}</small>
            <h3>{value}</h3>
          </section>
        ))}
      </section>
      <Rows
        columns={["Event", "Count", "People", "Median wait"]}
        rows={data.events.map((e) => [
          e.kind,
          e.kind,
          e.total,
          e.people,
          e.median_wait_ms == null ? "—" : Math.round(e.median_wait_ms) + " ms",
        ])}
      />
    </>
  );
}
function Connections({ data }) {
  return (
    <>
      <p>
        Database {data.database} · Accounts {data.accounts} · {data.sockets}{" "}
        sockets
      </p>
      <Rows
        columns={[
          "Operation",
          "Status",
          "Calls",
          "Server errors",
          "p95",
          "Last success",
        ]}
        rows={data.operations.map((o) => [
          o.operation,
          o.operation,
          o.status,
          o.calls,
          o.errors,
          o.p95 == null ? "—" : o.p95 + " ms",
          date(o.lastSuccess),
        ])}
      />
    </>
  );
}
function Appeal({ item, submit, busy }) {
  return (
    <section className="panel pad">
      <h3>
        {item.state} · {item.rule}
      </h3>
      <p>Case {item.id}</p>
      <p>{item.reason}</p>
      {item.started_at && (
        <p>
          Started {date(item.started_at)} ·{" "}
          {item.revoked_at
            ? "Lifted " + date(item.revoked_at)
            : item.expires_at
              ? "Expires " + date(item.expires_at)
              : "No expiry"}
        </p>
      )}
      {item.receipt && (
        <>
          <p>
            Appeal {item.status} · {date(item.submitted_at)}
          </p>
          <p>Receipt {item.receipt}</p>
        </>
      )}
      {item.decision && <p>{item.decision}</p>}
      {item.resolution !== item.decision && item.resolution && (
        <p>{item.resolution}</p>
      )}
      {item.active && !item.receipt && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit("/appeals/" + item.id, {
              reason: e.currentTarget.elements.reason.value.trim(),
            });
          }}
        >
          <label>
            Why should we review this restriction? Leave out private details.
            <textarea
              name="reason"
              required
              minLength={10}
              maxLength={1500}
              rows={4}
            />
          </label>
          <Button
            type="submit"
            isDisabled={busy}
            label="Submit appeal"
            variant="primary"
          />
        </form>
      )}
    </section>
  );
}
function Decision({ item, submit, busy, back }) {
  const choices =
    item.state === "reported"
      ? ["dismiss", "warn", "suspend", "ban"]
      : item.state === "confirm"
        ? ["confirm", "dismiss"]
        : item.status === "pending"
          ? ["lift", "shorten", "uphold"]
          : ["lift"];
  const [action, change] = useState(choices[0]);
  function decide(e) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    const body = {
      action,
      reason: fields.get("reason").trim(),
      confirmed: fields.has("confirmed"),
    };
    if (fields.has("rule")) body.rule = fields.get("rule").trim();
    if (fields.has("hours")) body.hours = Number(fields.get("hours"));
    submit("/admin/cases/" + item.id + "/decision", body);
  }
  return (
    <Stack gap={3}>
      <Button label="Back to reports" onClick={back} />
      <h3>Review · {item.state}</h3>
      <small>
        Case {item.id} · {date(item.created_at)}
      </small>
      <p>Reported reason · {item.reason}</p>
      {item.evidence && <p>Submitted evidence · {item.evidence}</p>}
      {item.explanation && (
        <p>
          {item.rule} · {item.explanation}
        </p>
      )}
      {item.appeal && <p>Appeal · {item.appeal}</p>}
      {!!item.history.length && (
        <details>
          <summary>Other cases for this user ({item.history.length})</summary>
          {item.history.map((h) => (
            <p key={h.id}>
              {h.state} · {date(h.created_at)} · {h.id}
            </p>
          ))}
        </details>
      )}
      <form onSubmit={decide}>
        <Stack gap={3}>
          <label>
            Decision{" "}
            <select value={action} onChange={(e) => change(e.target.value)}>
              {choices.map((c) => (
                <option key={c} value={c}>
                  {labels[c]}
                </option>
              ))}
            </select>
          </label>
          {["suspend", "warn", "ban"].includes(action) && (
            <label>
              Community rule <input name="rule" required maxLength={100} />
            </label>
          )}
          {["suspend", "shorten"].includes(action) && (
            <label>
              Hours from now{" "}
              <input name="hours" type="number" required min={1} max={8760} />
            </label>
          )}
          <label>
            Reason for the user. Protect the reporter’s identity.
            <textarea name="reason" required rows={3} maxLength={500} />
          </label>
          <label key={action}>
            <input type="checkbox" name="confirmed" required /> I confirm this
            decision.
          </label>
          <Button
            isDisabled={busy}
            type="submit"
            label={labels[action]}
            variant="primary"
          />
        </Stack>
      </form>
    </Stack>
  );
}

export default function LiveAdmin({ route }) {
  return (
    <Workspace
      key={route}
      appeal={route.startsWith("#appeal")}
      review={route.includes("review")}
    />
  );
}

function Workspace({ appeal, review }) {
  const [tab, select] = useState(
    appeal ? "appeals" : review ? "cases" : "analytics",
  );
  const [days, range] = useState(7),
    [offset, page] = useState(0),
    [filter, filterBy] = useState("");
  const [data, setData] = useState(null),
    [error, setError] = useState(""),
    [detail, show] = useState(null);
  const [busy, lock] = useState(false),
    [version, refresh] = useState(0),
    [notice, setNotice] = useState("");
  const url = appeal
    ? "/appeals"
    : "/admin/" +
      tab +
      (tab === "analytics"
        ? "?days=" + days
        : tab === "cases"
          ? "?offset=" + offset + (filter ? "&state=" + filter : "")
          : "");
  useEffect(() => {
    let current = true;
    setData(null);
    setError("");
    show(null);
    api(url)
      .then((value) => {
        if (current) setData({ value, url, updated: Date.now() });
      })
      .catch((err) => {
        if (current) setError(err.message);
      });
    return () => {
      current = false;
    };
  }, [url, version]);
  const value = data?.url === url ? data.value : null;
  async function submit(path, body, method) {
    if (busy) return;
    lock(true);
    setError("");
    setNotice("");
    try {
      const result = await api(path, body, method);
      if (path.endsWith("/claim")) {
        show(await api("/admin/cases/" + result.id));
      } else {
        setNotice(
          tab === "memes"
            ? "Library updated"
            : appeal
              ? "Appeal submitted. Receipt " + result.receipt
              : "Decision saved. " +
                (result.restricted ? "The user is still restricted." : ""),
        );
        refresh((v) => v + 1);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      lock(false);
    }
  }
  return (
    <main className="wrap admin">
      <section className="row">
        <a href="#" className="logo">
          <img className="wordmark" src={wordmark} alt="VibeMatch" />
        </a>
        <Stack direction="horizontal" gap={3} vAlign="center">
          <Toggle />
          <Button href="#" label="Back to app" />
        </Stack>
      </section>
      {!appeal && ["Sign in again", "Admin only"].includes(error) ? (
        <form style={{maxWidth: 400, margin: "4rem auto", display: "grid", gap: 16}}
          onSubmit={async (event) => {
            event.preventDefault();
            const fields = new FormData(event.currentTarget);
            lock(true);
            setNotice("");
            try {
              await signIn({}, {email: fields.get("email"), password: fields.get("password")});
              refresh(v => v + 1);
            } catch (err) { setNotice(err.message); }
            finally { lock(false); }
          }}>
          <h2>Admin sign in</h2>
          <p>{error === "Admin only" ? "Admin only" : "Use your verified administrator account."}</p>
          <input required name="email" type="email" autoComplete="username" placeholder="Admin email" aria-label="Admin email" />
          <input required name="password" type="password" autoComplete="current-password" placeholder="Password" aria-label="Password" />
          <label><input type="checkbox" required /> I’m 18 or older and agree to the community guidelines.</label>
          <Button type="submit" label="Sign in" isDisabled={busy} />
          {notice && <p role="alert">{notice}</p>}
        </form>
      ) : <>
      {!appeal && (
        <section className="adminNav">
          {Object.entries(tabs).map(([id, title]) => (
            <Button
              isDisabled={busy}
              key={id}
              label={title}
              variant={tab === id ? "primary" : "secondary"}
              onClick={() => {
                setNotice("");
                select(id);
              }}
            />
          ))}
        </section>
      )}
      <Stack gap={3}>
        <section className="row">
          <h2>{appeal ? "Ban review" : tabs[tab]}</h2>
          {tab === "analytics" && (
            <select
              aria-label="Date range"
              value={days}
              onChange={(e) => range(Number(e.target.value))}
            >
              <option value="7">Last 7 days</option>
              <option value="28">Last 28 days</option>
            </select>
          )}
          <Button
            label="Refresh"
            isDisabled={busy}
            onClick={() => refresh((v) => v + 1)}
          />
        </section>
        {value && <small>Updated {date(data.updated)}</small>}
        {error && <p role="alert">{error}</p>}
        {notice && <p role="status">{notice}</p>}
        {!value && !error && <p role="status">Loading…</p>}
        {value &&
          appeal &&
          (!value.length ? (
            <p>No warnings or restrictions for this session.</p>
          ) : (
            value.map((item) => (
              <Appeal key={item.id} item={item} submit={submit} busy={busy} />
            ))
          ))}
        {value && !appeal && (
          <section className="panel pad">
            {tab === "memes" && (
              <Library memes={value.memes} busy={busy} submit={submit} />
            )}
            {tab === "analytics" && <Analytics data={value} />}
            {tab === "health" && <Connections data={value} />}
            {tab === "audit" && (
              <Rows
                columns={["When", "Reviewer", "Activity", "Case", "Reason"]}
                rows={value.map((a) => [
                  a.id,
                  date(a.created_at),
                  a.actor_id,
                  a.action,
                  a.case_id || "—",
                  a.reason || "—",
                ])}
              />
            )}
            {tab === "cases" &&
              (detail ? (
                <Decision
                  item={detail}
                  submit={submit}
                  busy={busy}
                  back={() => show(null)}
                />
              ) : (
                <Stack gap={3}>
                  <label>
                    Filter{" "}
                    <select
                      value={filter}
                      onChange={(e) => {
                        filterBy(e.target.value);
                        page(0);
                      }}
                    >
                      {[
                        "",
                        "reported",
                        "pending",
                        "confirm",
                        "banned",
                        "suspended",
                        "expired",
                        "lifted",
                      ].map((v) => (
                        <option key={v} value={v}>
                          {v || "All cases"}
                        </option>
                      ))}
                    </select>
                  </label>
                  <Rows
                    columns={["Case", "Reported", "Status", "Appeal", "Review"]}
                    rows={value.map((c) => [
                      c.id,
                      c.id,
                      date(c.created_at),
                      (c.urgent ? "Urgent · " : "") + c.state,
                      c.appeal_status || "—",
                      ["reported", "confirm", "suspended", "banned"].includes(
                        c.state,
                      ) ? (
                        <Button
                          isDisabled={busy}
                          label={c.assignee ? "Open" : "Claim"}
                          onClick={() =>
                            submit("/admin/cases/" + c.id + "/claim", {})
                          }
                        />
                      ) : (
                        "Closed"
                      ),
                    ])}
                  />
                  {offset > 0 && (
                    <Button
                      label="Previous"
                      onClick={() => page(offset - 100)}
                    />
                  )}
                  {value.length === 100 && (
                    <Button label="Next" onClick={() => page(offset + 100)} />
                  )}
                </Stack>
              ))}
          </section>
        )}
      </Stack>
      </>}
    </main>
  );
}
