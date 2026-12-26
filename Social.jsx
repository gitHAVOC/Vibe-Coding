import React, { useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { api } from "./liveClient";

const pending = "vm.google.pending";
async function googleClient() {
  const { url, key } = await api("/account-config");
  return createClient(url, key, { auth: {
    flowType: "pkce", storage: sessionStorage, storageKey: "vm.google",
    autoRefreshToken: false, detectSessionInUrl: false,
  }});
}

async function readDetails(token) {
  if (!token) return {};
  const res = await fetch("https://people.googleapis.com/v1/people/me?personFields=birthdays,genders", {
    headers: { Authorization: "Bearer " + token }, signal: AbortSignal.timeout(8000)
  });
  if (!res.ok) return {};
  const data = await res.json();
  const primary = list => list?.find(x => x.metadata?.primary) ?? list?.[0];
  const birth = primary(data.birthdays)?.date;
  let age;
  if (birth?.year && birth.month && birth.day) {
    const now = new Date();
    age = now.getFullYear() - birth.year -
      Number(now.getMonth() + 1 < birth.month ||
        (now.getMonth() + 1 === birth.month && now.getDate() < birth.day));
  }
  return { age, gender: primary(data.genders)?.formattedValue || primary(data.genders)?.value };
}

export async function finishGoogle(profile) {
  const code = new URLSearchParams(location.search).get("code");
  const intent = JSON.parse(sessionStorage.getItem(pending) || "null");
  if (!code || !intent) return null;
  sessionStorage.removeItem(pending);
  history.replaceState(null, "", location.pathname);
  if (Date.now() - intent.time > 900000) throw Error("Google sign-in expired. Please start again.");
  const client = await googleClient();
  try {
    const { data, error } = await client.auth.exchangeCodeForSession(code);
    if (error || !data.session) throw Error("Google sign-in failed. Please try again.");
    const { user, provider_token, access_token } = data.session;
    const identity = user.identities?.find(i => i.provider === "google")?.identity_data;
    const name = identity?.full_name || identity?.name;
    const details = intent.extra ? await readDetails(provider_token).catch(() => ({})) : {};
    if (details.age < 18) throw Error("VibeMatch is available to adults aged 18 and over.");
    const { token } = await api("/sessions", {
      ...profile, adult: true, community: true,
    }, "POST", access_token);
    sessionStorage.setItem("vm.session", token);
    return { name, ...details, extra: intent.extra };
  } finally {
    sessionStorage.removeItem("vm.google");
    sessionStorage.removeItem("vm.google-code-verifier");
  }
}

export default function GoogleSignIn() {
  const [message, setMessage] = useState("");
  const [extra, setExtra] = useState(false);
  return <section aria-label="Google sign in">
    <button type="button" className="secondary" onClick={async e => {
      const consent = e.currentTarget.form.elements.namedItem("adultConsent");
      if (!consent.reportValidity()) return;
      setMessage("Opening Google…");
      try {
        const client = await googleClient();
        sessionStorage.setItem(pending, JSON.stringify({ time: Date.now(), extra }));
        const scopes = extra ? "https://www.googleapis.com/auth/user.birthday.read https://www.googleapis.com/auth/user.gender.read" : "";
        const { error } = await client.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + "/", scopes } });
        if (error) throw error;
      } catch {
        sessionStorage.removeItem(pending);
        setMessage("Could not open Google. Please try again.");
      }
    }}>Continue with Google</button>
    <label><input type="checkbox" checked={extra} onChange={e => setExtra(e.target.checked)} /> Also request my birthday and gender from Google (optional)</label>
    <p>We use your Google name and email for sign-in. Your chat nickname stays separate. Birthday is used to calculate age. Age and gender appear only in your private sign-in summary.</p>
    {message && <p role="status">{message}</p>}
  </section>;
}
