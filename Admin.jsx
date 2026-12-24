import { Toggle } from "./Appearance";
import { Button } from "@astryxdesign/core/Button";
import { Stack } from "@astryxdesign/core/Stack";
import React, { useState, useEffect } from "react";
import {
  BarChart3,
  Plug,
  Shield,
  ArrowLeft,
  ArrowRight,
  RefreshCw,
} from "lucide-react";
const samples = [
  ["Panda", "Repeated messages", "Reported"],
  ["Orbit", "Spam", "Banned"],
  [
    "Lemon",
    "Harassment",
    "Appealed",
    "I think the conversation was misread. Please review the exchange.",
  ],
  ["Sunny", "Unwanted contact", "Restricted"],
].map(([user, reason, state, appeal], i) => ({
  id: "SB-10" + i,
  user,
  reason,
  state,
  appeal,
  history: [],
}));
const systems = [
  ["Authentication", "Connected", "Healthy", "82 ms"],
  ["Database", "Connected", "Healthy", "31 ms"],
  ["Meme storage", "Connected", "Healthy", "104 ms"],
  ["Matchmaking", "Connected", "Healthy", "64 ms"],
  ["Chat relay", "Connected", "Degraded", "920 ms"],
  ["Report queue", "Connected", "Healthy", "127 ms"],
  ["Email notifications", "Disconnected", "Down", "—"],
  ["Age assurance", "Unconfigured", "Disabled", "—"],
  ["AI tagging", "Unconfigured", "Disabled", "—"],
  ["Automation", "Unconfigured", "Disabled", "—"],
];
const periods = [
  {
    values: ["1,284", "72%", "18s", "36%", "5,402", "14%", "9", "3"],
    series: [54, 64, 48, 82, 75, 86, 95],
  },
  {
    values: ["3,150", "67%", "23s", "32%", "19,850", "12%", "41", "12"],
    series: [34, 49, 40, 71, 69, 84, 92],
  },
];
const labels = [
  "Active users",
  "Matched attempts",
  "Median wait",
  "Reciprocal chats",
  "Meme reactions",
  "Day 7 retention",
  "Reports",
  "Appeals",
];
function Analytics() {
  const [range, set] = useState(0);
  const data = periods[range];
  return (
    <>
      <div className="row">
        <h2>User analytics</h2>
        <select
          aria-label="Date range"
          value={range}
          onChange={(e) => set(+e.target.value)}
        >
          <option value="0">Last 7 days</option>
          <option value="1">Last 28 days</option>
        </select>
      </div>
      <div className="metrics">
        {labels.map((label, i) => (
          <section className="panel" key={label}>
            <small>{label}</small>
            <h2>{data.values[i]}</h2>
          </section>
        ))}
      </div>
      <section className="panel pad">
        <h2>People joining the queue</h2>
        <p>{range ? "Four-day totals" : "Daily totals"} · Sample data</p>
        <div className="bars">
          {data.series.map((v, i) => (
            <div key={i} style={{ height: v + "%" }}>
              <b>{v * (range ? 4 : 1)}</b>
              <small>Day {1 + i * (range ? 4 : 1)}</small>
            </div>
          ))}
        </div>
      </section>
      <p>
        Reciprocal chats count matches where both people sent at least three
        messages.
      </p>
    </>
  );
}
function Systems() {
  const [checked, set] = useState("");
  return (
    <section className="panel pad">
      <div className="row">
        <h2>Connections</h2>
        <Button
          label="Refresh"
          icon={<RefreshCw size={18} />}
          onClick={() => set(new Date().toLocaleTimeString())}
        />
      </div>
      <p>
        Sample readings only. Live checks require a backend.{" "}
        {checked && "Sample reloaded at " + checked}
      </p>
      <div className="table">
        <table>
          <thead>
            <tr>
              {["Service", "Connection", "Operation", "Latency"].map((t) => (
                <th key={t}>{t}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {systems.map(([name, access, status, time]) => (
              <tr key={name}>
                <td>{name}</td>
                <td>{access}</td>
                <td>
                  <b className={status}>{status}</b>
                </td>
                <td>{time}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
export default function Admin({ route }) {
  const [tab, set] = useState("Analytics");
  const [cases, load] = useState(
    () => JSON.parse(storage.getItem("sb.cases") || "null") || samples,
  );
  const [selected, choose] = useState("");
  const [action, act] = useState("");
  const isAppeal = route.startsWith("#appeal");
  const item = cases.find(
    (c) => c.id === (isAppeal ? route.split("/")[1] || "SB-101" : selected),
  );
  useEffect(() => {
    choose("");
    act("");
    if (!isAppeal && route.includes("review")) set("Moderation");
  }, [route]);
  function update(e) {
    e.preventDefault();
    const reason = e.currentTarget.elements.namedItem("reason").value.trim();
    if (!reason) return;
    const state = isAppeal ? "Appealed" : action;
    const changed = cases.map((c) =>
      c !== item
        ? c
        : {
            ...c,
            state,
            history: [...c.history, { state, reason }],
            ...(isAppeal ? { appeal: reason } : { note: reason }),
          },
    );
    storage.setItem("sb.cases", JSON.stringify(changed));
    load(changed);
    act("");
  }
  return (
    <main className="wrap admin">
      <div className="row">
        <a href="#" className="logo">
          <img src="/logo.svg" alt="" />
          SameBrain
        </a>
        <Stack direction="horizontal" vAlign="center" gap={3}>
          <Toggle />
          <Button href="#" label="Back to app" />
        </Stack>
      </div>
      <p>
        Local demo · Fictional accounts and metrics · Changes apply only in this
        browser.
      </p>
      {!isAppeal && (
        <section className="adminNav">
          {Object.entries({
            Analytics: BarChart3,
            Connections: Plug,
            Moderation: Shield,
          }).map(([t, Icon]) => (
            <Button
              key={t}
              variant={tab === t ? "primary" : "secondary"}
              icon={<Icon size={18} />}
              label={t}
              size="lg"
              onClick={() => {
                set(t);
                choose("");
                act("");
              }}
            />
          ))}
        </section>
      )}
      {!isAppeal && tab === "Analytics" ? (
        <Analytics />
      ) : !isAppeal && tab === "Connections" ? (
        <Systems />
      ) : (
        <section className="panel pad">
          {!item ? (
            isAppeal ? (
              <h2>Case unavailable</h2>
            ) : (
              <>
                <div className="row">
                  <h2>Reports & appeals</h2>
                  <button
                    onClick={() => {
                      load(samples);
                      storage.removeItem("sb.cases");
                    }}
                  >
                    Reset demo
                  </button>
                </div>
                {cases.map((c) => (
                  <button
                    className="case"
                    key={c.id}
                    onClick={() => choose(c.id)}
                  >
                    {c.user}
                    <small>{c.reason}</small>
                    <b>{c.state}</b>
                    <ArrowRight size={18} />
                  </button>
                ))}
              </>
            )
          ) : (
            <>
              {!isAppeal && (
                <button
                  onClick={() => {
                    choose("");
                    act("");
                  }}
                >
                  <ArrowLeft /> All cases
                </button>
              )}
              <p>
                {item.id} · {item.user}
              </p>
              <h2>{isAppeal ? "Ban review" : item.reason}</h2>
              <p>
                Status · <b>{item.state}</b>
              </p>
              {isAppeal && <p>Reason · {item.reason}</p>}
              {item.appeal && <p>Appeal · {item.appeal}</p>}
              {item.note && <p>Reviewer note · {item.note}</p>}
              {!isAppeal && (
                <>
                  {item.state === "Banned" && (
                    <a href={"#appeal/" + item.id}>Open user appeal form →</a>
                  )}
                  <div className="tabs">
                    {(item.state === "Reported"
                      ? ["Banned", "Dismissed"]
                      : item.state === "Appealed"
                        ? ["Restored", "Upheld"]
                        : ["Restricted", "Banned", "Upheld"].includes(
                              item.state,
                            )
                          ? ["Restored"]
                          : []
                    ).map((a) => (
                      <button
                        key={a}
                        className="secondary"
                        onClick={() => act(a)}
                      >
                        {
                          {
                            Banned: "Ban user",
                            Dismissed: "Dismiss report",
                            Restored: "Unban user",
                            Upheld: "Uphold ban",
                          }[a]
                        }
                      </button>
                    ))}
                  </div>
                </>
              )}
              {(isAppeal ? item.state === "Banned" : action) && (
                <form onSubmit={update}>
                  <label>
                    {isAppeal
                      ? "Why should we review this ban? Leave out private details."
                      : "Explain your decision to the user."}
                    <textarea
                      name="reason"
                      required
                      minLength={10}
                      maxLength={1500}
                      rows="4"
                    />
                  </label>
                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    label={isAppeal ? "Submit appeal" : "Confirm · " + action}
                  />
                </form>
              )}
              {isAppeal ? (
                <p>
                  <a href="#admin/review">View moderator demo →</a>
                </p>
              ) : (
                item.history.map((h, i) => (
                  <p key={i}>
                    {h.state} · {h.reason}
                  </p>
                ))
              )}
            </>
          )}
        </section>
      )}
    </main>
  );
}
import { storage } from "./storage.js";
