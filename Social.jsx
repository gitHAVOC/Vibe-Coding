import React, { useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { googleProfile } from "./googleProfile.js";
import { api } from "./liveClient";

const pending = "vm.google.pending";
async function googleClient() {
  const { url, key } = await api("/account-config");
  return createClient(url, key, { auth: {
    flowType: "pkce", storage: sessionStorage, storageKey: "vm.google",
    autoRefreshToken: false, detectSessionInUrl: false,
  }});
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
    const { user, access_token } = data.session;
    const { token, user: account } = await api("/sessions", {
      ...profile, adult: true, community: true,
    }, "POST", access_token);
    sessionStorage.setItem("vm.session", token);
    const result = googleProfile(user, account, profile.alias);
    sessionStorage.setItem("vm.googleProfile", JSON.stringify(result));
    return result;
  } finally {
    sessionStorage.removeItem("vm.google");
    sessionStorage.removeItem("vm.google-code-verifier");
  }
}

export default function GoogleSignIn() {
  const [message, setMessage] = useState("");
  return <section aria-label="Google sign in">
    <button type="button" className="secondary" onClick={async e => {
      const consent = e.currentTarget.form.elements.namedItem("adultConsent");
      if (!consent.reportValidity()) return;
      setMessage("Opening Google…");
      try {
        const client = await googleClient();
        sessionStorage.setItem(pending, JSON.stringify({ time: Date.now() }));
        const { error } = await client.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + "/" } });
        if (error) throw error;
      } catch {
        sessionStorage.removeItem(pending);
        setMessage("Could not open Google. Please try again.");
      }
    }}>Continue with Google</button>
    {message && <p role="status">{message}</p>}
  </section>;
}
