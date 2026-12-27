import { io } from "socket.io-client";
const origin = import.meta.env.VITE_API_ORIGIN || "";
import { useState, useRef, useEffect } from "react";
export const live =
  !!origin || !!document.querySelector('meta[name="vm-live"]');
const key = "vm.session";
export async function api(
  path,
  body,
  method = body === undefined ? "GET" : "POST",
  token = sessionStorage.getItem(key),
) {
  const response = await fetch(origin + "/api" + path, {
    method,
    headers: {
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  const data = await response.json();
  if (!response.ok) {
    if (response.status === 401 && token === sessionStorage.getItem(key)) {
      sessionStorage.removeItem(key);
      sessionStorage.removeItem("vm.googleProfile");
    }
    throw Error(data.error || "Request failed");
  }
  return data;
}
export async function resendConfirmation(email) {
  const { url, key } = await api("/account-config");
  const res = await fetch(url + "/auth/v1/resend?redirect_to=" + encodeURIComponent(location.origin + "/"), {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json" },
    body: JSON.stringify({ type: "signup", email }),
  });
  if (!res.ok) throw Error("Couldn’t resend yet. Wait a minute and try again.");
}
export async function signIn(profile, credentials, signup = false) {
  let access = null;
  if (credentials) {
    const { url, key } = await api("/account-config");
    const path = signup
      ? "/auth/v1/signup?redirect_to=" +
        encodeURIComponent(location.origin + "/")
      : "/auth/v1/token?grant_type=password";
    const res = await fetch(url + path, {
      method: "POST",
      headers: { apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify(credentials),
    });
    if (!res.ok) {
      const problem = await res.json().catch(() => ({}));
      if (problem.error_code === "email_not_confirmed")
        throw Error("Please confirm your email or request a fresh link below.");
      if (res.status === 429) throw Error("Too many attempts. Please wait before trying again.");
      throw Error(
        signup
          ? "Could not create account. Check your email and password or try again later."
          : "Check your credentials and confirm your email before signing in.",
      );
    }
    access = (await res.json()).access_token;
    if (signup && !access) return false;
    if (!access) throw Error("Sign in failed");
  }
  const { token } = await api(
    "/sessions",
    { ...profile, adult: true, community: true },
    "POST",
    access,
  );
  sessionStorage.removeItem("vm.googleProfile");
  sessionStorage.setItem(key, token);
  return true;
}
export function useLive({
  profile,
  notify,
  go,
  pair,
  write,
  wait,
  show,
  setMode,
}) {
  const socket = useRef(),
    current = useRef(),
    joining = useRef(),
    busy = useRef(false);
  const [room, setRoom] = useState(null),
    [offer, setOffer] = useState(false),
    [friends, setFriends] = useState([]);
  function error(e) {
    notify(e.message || "Connection unavailable");
  }
  async function run(fn) {
    if (busy.current) return;
    busy.current = true;
    try {
      await fn();
    } catch (e) {
      error(e);
    } finally {
      busy.current = false;
    }
  }
  function ended() {
    current.current = null;
    setRoom(null);
    pair("");
    write([]);
    show("");
    go("Home");
  }
  async function prepare() {
    if (!sessionStorage.getItem(key)) await signIn(profile);
    else await api("/me", profile, "PATCH");

    if (socket.current?.auth.token !== sessionStorage.getItem(key)) {
      socket.current?.disconnect();
      socket.current = null;
    }
    if (socket.current) return;
    const s = io(origin || location.origin, {
      auth: { token: sessionStorage.getItem(key) },
      autoConnect: false,
    });
    socket.current = s;
    s.on("connect", () => {
      if (joining.current) join(joining.current);
    });
    s.on("connect_error", (e) => {
      if (!s.active) {
        joining.current = null;
        wait(false);
      }
      error(e);
    });
    s.on("queue:end", () => {
      joining.current = null;
      wait(false);
      notify("Please check your eligibility and preferences");
    });
    s.on("room:ready", (data) => {
      if (!joining.current && !current.current) {
        s.emit("room:skip", { roomId: data.roomId });
        return;
      }
      if (current.current !== data.roomId) write([]);
      joining.current = null;
      current.current = data.roomId;
      setRoom(data);
      setMode(data.mode);
      pair(data.alias);
      wait(false);
      show("");
      go("Chat");
    });
    s.on("chat:message", ({ roomId, text }) => {
      if (current.current === roomId) write((m) => [...m, { text }]);
    });
    s.on("room:end", ({ roomId }) => {
      if (current.current === roomId) {
        ended();
        notify("Chat ended");
      }
    });
    s.on("room:presence", ({ connected }) =>
      notify(connected ? "Partner returned" : "Partner reconnecting…"),
    );
    s.on("friend:status", ({ status }) => {
      if (status === "accepted") setRoom((r) => r && { ...r, friend: true });
      notify(
        status === "signin"
          ? "Both people must sign in to save friends"
          : "Friend request: " + status,
      );
    });
    s.on("queue:offer", () => setOffer(true));
    s.on("disconnect", (reason) => {
      if (reason === "io server disconnect") {
        socket.current = null;
        joining.current = null;
        ended();
        notify("Session ended. Check your appeal status.");
      } else notify("Reconnecting…");
    });
  }
  useEffect(() => () => socket.current?.disconnect(), []);
  async function emit(name, payload = {}) {
    const s = socket.current;
    if (!s?.connected) throw Error("Waiting for connection");
    const result = await s.timeout(7000).emitWithAck(name, payload);
    if (!result.ok) throw Error(result.error);
  }
  function join(mode) {
    joining.current = mode;
    setMode(mode);
    setOffer(false);
    go("Waiting");
    wait(true);
    if (!socket.current.connected) {
      socket.current.connect();
      return;
    }
    emit("queue:join", { mode }).catch((e) => {
      joining.current = null;
      wait(false);
      error(e);
    });
  }
  function leave() {
    if (joining.current) {
      joining.current = null;
      wait(false);
      if (socket.current?.connected) emit("queue:leave").catch(error);
    }
    if (current.current) {
      emit("room:skip", { roomId: current.current }).catch(error);
      ended();
    }
  }
  async function list() {
    setFriends((await api("/friends")).friends);
  }
  return { run, room, offer, friends, prepare, join, leave, emit, list };
}
