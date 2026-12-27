import GoogleSignIn, { finishGoogle } from "./Social";
import { live, api, useLive, signIn, resendConfirmation } from "./liveClient.js";
import LiveAdmin from "./LiveAdmin.jsx";
import wordmark from "./vibematch.svg?inline";
import "./layers.css";
import "@astryxdesign/core/reset.css";
import "@astryxdesign/core/astryx.css";
import { Appearance, Toggle, ModePicker } from "./Appearance";
import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Stack } from "@astryxdesign/core/Stack";
import VibeGlow from "./VibeGlow";
import React, { useState, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/roboto-condensed";
import {
  Smile,
  MessageCircle,
  Users,
  Settings,
  Menu,
  Plus,
  UserRound,
  ArrowRight,
  ArrowLeft,
  Check,
  Heart,
  X,
  Flag,
  Send,
  UserPlus,
  Ban,
  RotateCcw,
  Globe,
  Lock,
  Shuffle,
  Trash2,
  FastForward,
  ThumbsUp,
} from "lucide-react";
import "./style.css";
import Admin from "./Admin.jsx";

const categories = [
  "😂 Relatable",
  "🎬 Bollywood",
  "💀 Dark humor",
  "🎮 Gaming",
  "💻 Corporate",
  "🏏 Cricket",
  "🙄 Sarcasm",
  "💕 Relationships",
  "🎓 College",
  "🤡 Brainrot",
  "🐶 Animals",
  "🏋️ Gym",
  "🍕 Food",
  "💸 Finance",
  "🎤 Stand-up",
];
const jokes = [
  [
    "😴",
    "Me setting an alarm for 6 AM",
    "Also me at 6 AM negotiating with myself like a lawyer.",
  ],
  [
    "🕺",
    "My life has no plot",
    "But the background music in my headphones is incredible.",
  ],
  [
    "🪦",
    "My sleep schedule passed away",
    "The funeral is at 3 AM. I’ll be up.",
  ],
  [
    "🧙‍♂️",
    "Spent two hours creating my character",
    "Skipped the entire intro to save time.",
  ],
  [
    "🫡",
    "“Let’s take this offline”",
    "Finally. A meeting with a happy ending.",
  ],
  [
    "🏏",
    "India needs 18 off 6",
    "Dad won’t let me move because this seat is lucky.",
  ],
  [
    "🙃",
    "I love being left on read",
    "It gives me so much time to develop new theories.",
  ],
  [
    "📱",
    "My love language?",
    "Sending you 37 reels and asking which one you liked.",
  ],
  ["📚", "Group project update", "We have successfully named the group."],
  [
    "🧠",
    "One brain cell left",
    "And it’s playing the same seven seconds of a song.",
  ],
  ["🐈", "Bought the cat a luxury bed", "Five stars for the cardboard box."],
  ["💪", "I did one push-up", "Checking the mirror for results as we speak."],
  [
    "🍟",
    "“I’m not hungry”",
    "A legally binding claim that does not apply to your fries.",
  ],
  ["💸", "Salary credited at 9:00", "A beautiful memory by 9:04."],
  [
    "🎤",
    "I tried an open mic",
    "Apparently my best material is still in the group chat.",
  ],
];
const people = ["Mango", "Pixel", "Waffle", "Peach", "Noodle", "Kiwi"];
const prompts = [
  "Which film dialogue does your group quote way too often?",
  "What’s the funniest excuse you’ve used to get out of a plan?",
  "Which emoji sums up your week?",
  "What tiny thing instantly improves your day?",
];
const avatars = ["🙂", "😎", "🤠", "🐼", "😸", "🐥"];
function useSaved(key, initial) {
  const [v, set] = useState(
    () => JSON.parse(storage.getItem("sb." + key) ?? "null") ?? initial,
  );
  useEffect(() => {
    storage.setItem("sb." + key, JSON.stringify(v));
  }, [v]);
  return [v, set];
}
function Modal({ title, close, children }) {
  const ref = useRef();
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      aria-label={title}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <article>
        <div className="row">
          <h2>{title}</h2>
          <IconButton label="Close" onClick={close} icon={<X size={18} />} />
        </div>
        {children}
      </article>
    </dialog>
  );
}
function readConfirmation() {
  if (!live) return "";
  const params = new URLSearchParams(location.hash.slice(1));
  if (!params.has("access_token") && !params.has("error")) return "";
  history.replaceState(null, "", location.pathname + location.search);
  return params.has("error")
    ? "This link expired or was already used. Try signing in first. If needed, request a fresh link below."
    : "Email confirmation complete. Sign in to continue.";
}
const confirmation = readConfirmation();
const minimumInterests = 3;
const interestPrompt = "Pick at least 3 interests";
const signInPrompt = "Pick at least 3 interests to sign in";
function App() {
  const [page, go] = useState("Home"),
    [next, setNext] = useState("");
  const [savedTopics, pick] = useSaved("topics", []);
  const likes = [...new Set(Array.isArray(savedTopics) ? savedTopics : [])]
    .filter(i => Number.isInteger(i) && i >= 0 && i < categories.length);
  const ready = likes.length >= minimumInterests;
  const loginStep = ready ? "Sign in" : signInPrompt;
  const [modal, show] = useState(() =>
    confirmation || (live && location.hash === "#signin") ? loginStep : "",
  );
  const [language, lang] = useSaved("language", "English"),
    [avatar, setAv] = useSaved("avatar", 0),
    [browserName, rename] = useSaved("name", "Guest");
  const [googleSummary, setGoogleSummary] = useState(() => {
    if (!live || !sessionStorage.getItem("vm.session")) return null;
    try { return JSON.parse(sessionStorage.getItem("vm.googleProfile")); }
    catch { return null; }
  });
  const google = live && sessionStorage.getItem("vm.session") && googleSummary;
  const name = google?.display || browserName;
  const [friends, save] = useSaved("friends", []),
    [blocked, block] = useSaved("blocked", []),
    [reports, record] = useSaved("reports", []);
  const [adult, confirm] = useState(false),
    [deck, deal] = useState([]),
    [votes, vote] = useState([]),
    [partner, pair] = useState(""),
    [messages, write] = useState([]),
    [prompt, ask] = useState(0);
  const [notice, notify] = useState(""),
    [waiting, wait] = useState(false),
    [mode, setMode] = useState(""),
    [draft, setDraft] = useState("");
  const gesture = useRef(),
    last = useRef(),
    timer = useRef();
  useEffect(() => {
    if (notice) {
      let id = setTimeout(() => notify(""), 2600);
      return () => clearTimeout(id);
    }
  }, [notice]);
  useEffect(() => {
    last.current?.scrollIntoView({ block: "nearest" });
  }, [messages, page]);
  const close = () => show("");
  const [culture, changeCulture] = useSaved("culture", "");
  const [pace, changePace] = useSaved("pace", "");
  const profileData = {
    alias: google?.alias || browserName,
    avatar,
    language,
    topics: likes,
    culture: culture || null,
    pace: pace || null,
  };
  useEffect(() => {
    if (!live || !new URLSearchParams(location.search).has("code")) return;
    if (!ready) {
      sessionStorage.removeItem("vm.google.pending");
      sessionStorage.removeItem("vm.google-code-verifier");
      history.replaceState(null, "", location.pathname);
      setAuthNote("Please sign in again after choosing your interests.");
      show(signInPrompt);
      return;
    }
    finishGoogle({ ...profileData, alias: browserName }).then(result => {
      if (!result) return;
      confirm(true);
      setGoogleSummary(result);
      show("Signed in with Google");
    }).catch(e => {
      setAuthNote(e.message); show(loginStep);
    });
  }, []);
  const net = useLive({
    profile: profileData,
    notify,
    go,
    pair,
    write,
    wait,
    show,
    setMode,
  });
  function navigate(p) {
    if (live && p !== "Chat") net.leave();
    go(p);
    close();
    window.scrollTo(0, 0);
  }
  const [authNote, setAuthNote] = useState(confirmation);
  const [afterLogin, resumeLogin] = useState("");
  function enter(action) {
    setNext(action);
    if (!ready) return show(interestPrompt);
    if (!adult) show("Welcome to VibeMatch");
    else start(action);
  }
  function start(action) {
    close();
    if (!ready) {
      setNext(action);
      show(interestPrompt);
      return;
    }
    if (live) {
      if (action === "resume") return navigate("Chat");
      net.leave();
      return net.run(async () => {
        if (action === "match" || action === "friends") {
          let account = false;
          if (sessionStorage.getItem("vm.session")) {
            try {
              account = (await api("/me")).user.account;
            } catch (err) {
              if (sessionStorage.getItem("vm.session")) throw err;
            }
          }
          if (!account) {
            resumeLogin(action);
            setAuthNote("");
            return show(loginStep);
          }
        }
        await net.prepare();
        if (action === "random") return net.join("random");
        if (action === "friends") {
          await net.list();
          return navigate("Friends");
        }
        const { cards } = await api("/feed", {});
        deal(cards);
        vote([]);
        setMode(action);
        navigate("Memes");
      });
    }
    if (action === "random") return find("random");
    if (action === "friends") return navigate("Friends");
    if (action === "resume") return navigate("Chat");
    const mix = (items) =>
      items
        .map((i) => [Math.random(), i])
        .sort((a, b) => a[0] - b[0])
        .map((x) => x[1]);
    const available = categories
      .map((_, i) => i)
      .filter((i) => !reports.includes("meme" + i));
    deal(
      [
        ...mix(available.filter((i) => likes.includes(i))),
        ...mix(available.filter((i) => !likes.includes(i))),
      ].slice(0, 10),
    );
    vote([]);
    setMode(action);
    navigate("Memes");
  }
  function openChat(person) {
    clearTimeout(timer.current);
    pair(person);
    write([]);
    setDraft("");
    ask(people.indexOf(person) % prompts.length);
    navigate("Chat");
  }
  function find(kind) {
    if (live)
      return net.run(async () => {
        if (net.room) await net.emit("room:skip", { roomId: net.room.roomId });
        net.join(kind);
      });
    setMode(kind);
    navigate("Waiting");
    wait(true);
  }
  const firstLike = deck[votes.findIndex((x) => x === "like" || x === "love")];
  useEffect(() => {
    if (live || page !== "Waiting" || !waiting) return;
    const pool = people.filter((p) => !blocked.includes(p) && p !== partner);
    const id = setTimeout(() => {
      wait(false);
      if (pool.length)
        openChat(
          pool[
            (mode === "match"
              ? (firstLike ?? 0)
              : Math.floor(Math.random() * pool.length)) % pool.length
          ],
        );
    }, 1600);
    return () => clearTimeout(id);
  }, [page, waiting]);
  const card = deck[votes.length];
  const current = live ? card?.topic : card;
  function react(action) {
    if (live)
      return net.run(async () => {
        const id = action === "undo" ? deck[votes.length - 1]?.id : card?.id;
        if (!id) return;
        await api("/reactions", { id, action });
        vote(action === "undo" ? votes.slice(0, -1) : [...votes, action]);
      });
    if (current !== undefined) vote([...votes, action]);
  }
  useEffect(() => {
    function key(e) {
      if (modal || page !== "Memes" || e.repeat) return;
      const choice = { ArrowLeft: "pass", ArrowRight: "like", ArrowUp: "love" }[
        e.key
      ];
      if (choice) {
        e.preventDefault();
        react(choice);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  function send(e) {
    e.preventDefault();
    if (!draft.trim()) return;
    if (live)
      return net.run(async () => {
        const text = draft.trim();
        await net.emit("chat:send", { roomId: net.room.roomId, text });
        write((m) => [...m, { text, me: true }]);
        setDraft((d) => (d === draft ? "" : d));
      });
    write((m) => [...m, { text: draft.trim(), me: true }]);
    setDraft("");
    clearTimeout(timer.current);
    timer.current = setTimeout(
      () =>
        write((m) => [
          ...m,
          {
            text: [
              "😂 Okay, you got me there.",
              "That deserves a meme of its own.",
              "Haha! What else makes you laugh?",
            ][Math.floor(m.length / 2) % 3],
          },
        ]),
      750,
    );
  }
  function toggle(i) {
    pick(likes.includes(i) ? likes.filter((t) => t !== i) : [...likes, i]);
  }
  const chips = (all = false) => (
    <div className="chips">
      {categories.slice(0, all ? categories.length : 9).map((item, i) => {
        const [emoji, ...words] = categories[i].split(" ");
        return (
          <button
            key={i}
            aria-pressed={likes.includes(i)}
            onClick={() => toggle(i)}
          >
            <span>{emoji}</span>
            {words.join(" ")}
            {all && likes.includes(i) && <Check size={16} />}
          </button>
        );
      })}
      {!all && (
        <button className="more" onClick={() => show(topicTitle)}>
          <Plus size={17} />
          View all
        </button>
      )}
      {all && (
        <button disabled>
          <Lock size={16} />
          NSFW · 18+
        </button>
      )}
    </div>
  );
  const prefs = (
    <label className="language">
      <Globe size={20} /> Chat language
      <select value={language} onChange={(e) => lang(e.target.value)}>
        {["English", "Hindi", "Hinglish"].map((l) => (
          <option key={l}>{l}</option>
        ))}
      </select>
    </label>
  );
  const menu = { Memes: Smile, Chat: MessageCircle, Friends: Users };
  const navItems = Object.entries(menu).map(([p, Icon]) => (
    <button
      key={p}
      aria-current={page === p ? "page" : undefined}
      onClick={() => {
        close();
        if (p === "Friends") enter("friends");
        if (p === "Chat") partner ? enter("resume") : enter("random");
        if (p === "Memes") !live && deck.length ? navigate(p) : enter("browse");
      }}
    >
      <Icon size={20} />
      {p === "Chat" && !partner ? "Random chat" : p}
    </button>
  ));
  const topicTitle = "Your interests";
  const profile = modal === "Your profile";
  const report = modal === "Report chat" || modal === "Report meme";
  return (
    <>
      {page === "Home" && <VibeGlow />}
      <header>
        <section className="bar">
          <button
            className="menuTrigger"
            aria-label="Menu"
            onClick={() => show("Menu")}
          >
            <Menu />
          </button>
          <nav aria-label="Main">{navItems}</nav>
          <button
            className="logo"
            aria-label="VibeMatch home"
            onClick={() => navigate("Home")}
          >
            <img className="wordmark" src={wordmark} alt="VibeMatch" />
          </button>
          <div className="actions">
            <Stack direction="horizontal" gap={1} vAlign="center">
              <Toggle />
              <IconButton
                label="Settings"
                size="lg"
                icon={<Settings size={20} />}
                onClick={() => show("Settings")}
              />
            </Stack>{" "}
            <button
              className="user"
              aria-label="Your profile"
              onClick={() => show("Your profile")}
            >
              {avatar ? <b>{avatars[avatar]}</b> : <UserRound size={19} />}
              <strong>{name === "Guest" ? "Profile" : name}</strong>
            </button>
          </div>
        </section>
      </header>
      <main className={page === "Home" ? "landing" : "wrap"}>
        {page === "Home" ? (
          <>
            <section className="hero">
              <section className="copy">
                <h1>
                  Same humor. <em>Same vibe.</em>
                </h1>
                <p>
                  Discover people who laugh at the same stupid things you do.
                </p>
              </section>
              <section className="topics" aria-label="Choose interests">
                <p aria-live="polite">
                  {ready
                    ? likes.length + " interests selected"
                    : "Pick at least 3 interests" +
                      (likes.length ? " · " + likes.length + " selected" : "")}
                </p>
                {chips()}
              </section>
              <section className="start">
                <button className="primary find" onClick={() => enter("match")}>
                  Find My Vibe <ArrowRight size={22} />
                </button>
                <button className="secondary" onClick={() => enter("random")}>
                  Random chat
                </button>
              </section>
              <p className="guide">
                Swipe through 10 memes <ArrowRight size={15} /> Match on humor{" "}
                <ArrowRight size={15} /> Chat anonymously
              </p>
            </section>
            <footer>
              <span>© VibeMatch · 18+</span>
              {live && <a href="/privacy.html">Privacy</a>}
              <button onClick={() => enter("browse")}>Explore memes</button>
              <button onClick={() => show("Community guidelines")}>
                Community guidelines
              </button>
              {live ? (
                <a href="#appeal">Appeals</a>
              ) : (
                <button onClick={() => show("About this preview")}>
                  About this preview
                </button>
              )}
            </footer>
          </>
        ) : (
          <section className="workspace">
            <div className="row">
              <button className="link" onClick={() => navigate("Home")}>
                <ArrowLeft size={18} /> Home
              </button>
              <small>{live ? "Live session" : "Local preview"}</small>
            </div>
            {page === "Memes" &&
              (current !== undefined ? (
                <>
                  <div className="row">
                    <h2>Rate the meme</h2>
                    <b>
                      {votes.length + 1} / {deck.length}
                    </b>
                  </div>
                  <progress value={votes.length + 1} max={deck.length} />
                  <div
                    className="meme panel"
                    style={{
                      background: ["#ffdf82", "#cab1ff", "#ffb4cc", "#aeebd4"][
                        current % 4
                      ],
                    }}
                    onPointerDown={(e) => {
                      gesture.current = [e.clientX, e.clientY];
                      e.currentTarget.setPointerCapture(e.pointerId);
                    }}
                    onPointerUp={(e) => {
                      if (!gesture.current) return;
                      const dx = e.clientX - gesture.current[0],
                        dy = e.clientY - gesture.current[1];
                      gesture.current = null;
                      if (Math.abs(dx) > 60) react(dx > 0 ? "like" : "pass");
                      else if (dy < -60) react("love");
                    }}
                  >
                    <small>{categories[current]}</small>
                    <h2>{live ? card.title : jokes[current][1]}</h2>
                    {live && card.image ? (
                      <img
                        src={card.image}
                        alt={card.title}
                        style={{ maxHeight: "24vh", maxWidth: "100%" }}
                      />
                    ) : (
                      <strong>{jokes[current][0]}</strong>
                    )}
                    <h2>{live ? card.caption : jokes[current][2]}</h2>
                  </div>
                  <div className="buttons ratings">
                    <button className="secondary" onClick={() => react("pass")}>
                      <X />
                      Pass
                    </button>
                    <button
                      className="secondary pink"
                      onClick={() => react("love")}
                    >
                      <Heart />
                      Love
                    </button>
                    <button className="primary" onClick={() => react("like")}>
                      <ThumbsUp />
                      Like
                    </button>
                  </div>
                  <div className="row">
                    <button
                      disabled={!votes.length || votes.at(-1) === "report"}
                      onClick={() =>
                        live ? react("undo") : vote(votes.slice(0, -1))
                      }
                    >
                      <RotateCcw />
                      Undo
                    </button>
                    <button onClick={() => show("Report meme")}>
                      <Flag />
                      Report
                    </button>
                  </div>
                </>
              ) : (
                <div className="panel center">
                  <h2>
                    {votes.length ? "That’s your deck!" : "No more cards"}
                  </h2>
                  <p>
                    {votes.filter((x) => ["like", "love"].includes(x)).length}{" "}
                    likes and loves · {language}
                  </p>
                  <button
                    className="primary"
                    onClick={() =>
                      mode === "browse" ? enter("match") : find("match")
                    }
                  >
                    {mode === "browse" ? "Find My Vibe" : "Find a match"}
                    <ArrowRight />
                  </button>
                  <button onClick={() => start("browse")}>Browse again</button>
                </div>
              ))}
            {page === "Waiting" && (
              <div className="panel center">
                <img width="105" src="/logo.svg" alt="" />
                <h2>
                  {live
                    ? waiting
                      ? "Finding your match…"
                      : "Queue unavailable"
                    : waiting
                      ? "Finding a demo match…"
                      : "No new demo matches"}
                </h2>
                <p>
                  {live
                    ? language + " · Waiting for another person"
                    : waiting
                      ? language + " · Simulated pairing"
                      : "Manage blocked profiles in Settings."}
                </p>
                {live && net.offer && mode === "match" && (
                  <button onClick={() => net.join("random")}>
                    Switch to random chat
                  </button>
                )}
                <button className="secondary" onClick={() => navigate("Home")}>
                  {waiting ? "Cancel" : "Back home"}
                </button>
              </div>
            )}
            {page === "Chat" && (
              <section className="chat panel">
                <div className="row">
                  <h2>
                    {avatars[live ? net.room?.avatar : people.indexOf(partner)]}{" "}
                    {partner}
                  </h2>
                  <button
                    onClick={() => show("Friend request")}
                    disabled={
                      live ? net.room?.friend : friends.includes(partner)
                    }
                  >
                    <UserPlus />
                    {(live ? net.room?.friend : friends.includes(partner))
                      ? "Friends"
                      : "Connect"}
                  </button>
                </div>
                <small>
                  {live ? "Private chat" : "Demo partner · Scripted replies"} ·{" "}
                  {language}
                </small>
                <div className="log" aria-live="polite">
                  <div className="prompt">
                    <button
                      aria-label="Change prompt"
                      onClick={() => ask((prompt + 1) % prompts.length)}
                    >
                      <Shuffle />
                    </button>
                    {live && net.room?.card && (
                      <p>
                        {net.room.card.title} — {net.room.card.caption}
                      </p>
                    )}
                    {!live && mode === "match" && firstLike !== undefined && (
                      <b>{categories[firstLike]} · </b>
                    )}{" "}
                    {prompts[prompt]}
                  </div>
                  {messages.map((m, i) => (
                    <p key={i} className={m.me ? "me" : ""}>
                      {m.text}
                    </p>
                  ))}
                  <div ref={last} />
                </div>
                <form onSubmit={send}>
                  <input
                    aria-label="Message"
                    value={draft}
                    maxLength={500}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Write a message…"
                  />
                  <button
                    className="circle yellow"
                    aria-label="Send message"
                    disabled={!draft.trim()}
                  >
                    <Send />
                  </button>
                </form>
                <div className="row tools">
                  <button onClick={() => show("Report chat")}>
                    <Flag />
                    Report
                  </button>
                  <button onClick={() => show("Block user")}>
                    <Ban />
                    Block
                  </button>
                  <button onClick={() => find("random")}>
                    Skip
                    <FastForward />
                  </button>
                </div>
              </section>
            )}
            {page === "Friends" && (
              <div className="panel center">
                <Users size={44} />
                <h2>Friends</h2>
                {live ? (
                  <>
                    {net.friends.length ? (
                      net.friends.map((f) => (
                        <div key={f.id}>
                          {f.alias}{" "}
                          <button
                            onClick={() =>
                              net.run(async () => {
                                await api(
                                  "/friends/" + f.id,
                                  undefined,
                                  "DELETE",
                                );
                                await net.list();
                              })
                            }
                          >
                            Remove
                          </button>
                        </div>
                      ))
                    ) : (
                      <p>
                        No saved friends yet. Both people must sign in to save a
                        connection.
                      </p>
                    )}
                  </>
                ) : friends.length ? (
                  friends.map((p) => (
                    <div className="row friend" key={p}>
                      <button
                        onClick={() => {
                          setMode("friend");
                          openChat(p);
                        }}
                      >
                        {p}
                        <MessageCircle />
                      </button>
                      <button
                        aria-label={"Remove " + p}
                        onClick={() => save(friends.filter((f) => f !== p))}
                      >
                        <Trash2 />
                      </button>
                    </div>
                  ))
                ) : (
                  <>
                    <p>Connect during a demo chat to see a friend here.</p>
                    <button className="primary" onClick={() => enter("random")}>
                      Start a chat
                    </button>
                  </>
                )}
              </div>
            )}
          </section>
        )}
      </main>
      {modal && (
        <Modal title={modal} close={close}>
          {modal === "Menu" && (
            <section className="menuList">
              {navItems}
              <button onClick={() => show("Settings")}>
                <Settings size={20} /> Settings
              </button>
              <button onClick={() => show("Your profile")}>
                <UserRound size={20} /> Profile
              </button>
            </section>
          )}
          {googleSummary && modal === "Signed in with Google" && (
            <section>
              <p>Google name · {googleSummary.name || "Unavailable"}</p>
              <p>{googleSummary.display !== googleSummary.alias
                ? "Your Google name is private. Save it in Profile to use it in chat."
                : "Chat nickname · " + googleSummary.alias}</p>
              <button className="primary" onClick={() => location.reload()}>Continue</button>
            </section>
          )}
          {live && ready && modal === "Sign in" && (
            <form className="memberLogin"
              onSubmit={(e) => {
                e.preventDefault();
                const data = new FormData(e.currentTarget);
                const signup = e.nativeEvent.submitter?.value === "signup";
                net.run(async () => {
                  setAuthNote("Please wait…");
                  try {
                    const signed = await signIn(
                      { ...profileData, alias: browserName },
                      {
                        email: data.get("email"),
                        password: data.get("password"),
                      },
                      signup,
                    );
                    if (!signed)
                      return setAuthNote(
                        "Confirm your email using the link in your inbox, then return here and sign in.",
                      );
                    setGoogleSummary(null);
                    confirm(true);
                    close();
                    setAuthNote("");
                    if (afterLogin) setTimeout(() => start(afterLogin), 0);
                    else location.reload();
                  } catch (e) {
                    setAuthNote(e.message);
                  }
                });
              }}
            >
              <p>
                Sign in or create an account to match and save friends. Random
                Chat is open to guests.
              </p>
              <label>
                <input type="checkbox" name="adultConsent" required /> I’m at least 18 and agree to
                the community guidelines.
              </label>
              <GoogleSignIn />
              <input required name="email" type="email" placeholder="Email" />
              <input
                required
                name="password"
                type="password"
                placeholder="Password"
              />
              {authNote && <p role="status">{authNote}</p>}
              <button className="primary" type="submit">
                Sign in
              </button>
              <button className="secondary" type="submit" value="signup">
                Create account
              </button>
              <button type="button" onClick={async (e) => {
                const email = e.currentTarget.form.elements.namedItem("email");
                if (!email.reportValidity()) return;
                setAuthNote("Requesting a new link…");
                try {
                  await resendConfirmation(email.value.trim());
                  setAuthNote("If confirmation is pending, check your inbox for the newest link. Already confirmed? Sign in.");
                } catch (err) { setAuthNote(err.message); }
              }}>Resend confirmation email</button>
              <button type="button" onClick={() => enter("random")}>
                Continue to Random Chat
              </button>
            </form>
          )}
          {modal === "Welcome to VibeMatch" && (
            <>
              <p>
                {live
                  ? "You may meet real people in this 18+ chat."
                  : "This is an 18+ preview with fictional matches and scripted replies."}{" "}
                Be respectful and keep personal information private.
              </p>
              <p>By continuing, you confirm you’re at least 18.</p>
              <button
                className="primary full"
                onClick={() => {
                  confirm(true);
                  start(next);
                }}
              >
                I’m 18 or older <ArrowRight />
              </button>
              <Stack paddingBlockStart={3}>
                <Button
                  label="Go back"
                  variant="ghost"
                  width="100%"
                  onClick={close}
                />
              </Stack>
            </>
          )}
          {(modal === topicTitle || modal === interestPrompt || modal === signInPrompt) && (
            <>
              <p aria-live="polite">
                {ready ? likes.length + " interests selected" :
                  likes.length + " of " + minimumInterests + " selected · Pick " +
                  (minimumInterests - likes.length) + " more to continue"}
              </p>
              {chips(true)}
              <small>NSFW stays locked in this preview.</small>
              {prefs}
              <button
                className="primary full"
                disabled={!ready}
                onClick={() => {
                  if (!ready) return;
                  if (modal === topicTitle) return close();
                  if (modal === signInPrompt) return show("Sign in");
                  enter(next);
                }}
              >
                {modal === topicTitle ? "Done" : modal === signInPrompt ? "Continue to sign in" : "Continue"} <ArrowRight />
              </button>
            </>
          )}
          {profile && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const form = e.currentTarget.elements;
                const alias = form.namedItem("nickname").value.trim() || "Guest";
                const face = Number(form.namedItem("face").value);
                if (google) {
                  return net.run(async () => {
                    await api("/me", { ...profileData, alias, avatar: face }, "PATCH");
                    const updated = { ...google, alias, display: alias };
                    sessionStorage.setItem("vm.googleProfile", JSON.stringify(updated));
                    setGoogleSummary(updated);
                    setAv(face);
                    close();
                  });
                }
                rename(alias);
                setAv(face);
                close();
              }}
            >
              <p>{google
                ? "Choose a nickname and avatar. Your saved nickname is visible in chat."
                : "Choose a nickname and avatar for this browser."}</p>
              <input
                name="nickname"
                defaultValue={name}
                maxLength={google ? 24 : 14}
                aria-label="Nickname"
              />
              <div className="faces">
                {avatars.map((a, i) => (
                  <label key={a}>
                    <input
                      type="radio"
                      name="face"
                      value={i}
                      defaultChecked={avatar === i}
                    />
                    {a}
                  </label>
                ))}
              </div>
              <Button
                type="submit"
                label="Save profile"
                size="lg"
                variant="primary"
                width="100%"
              />
            </form>
          )}
          {modal === "Settings" && (
            <>
              <ModePicker />
              {live && (
                <>
                  <label className="language">
                    Meme references
                    <select
                      value={culture}
                      onChange={(e) => changeCulture(e.target.value)}
                    >
                      <option value="">No preference</option>
                      <option>Indian</option>
                      <option>Global</option>
                      <option>Mixed</option>
                    </select>
                  </label>
                  <label className="language">
                    Conversation length
                    <select
                      value={pace}
                      onChange={(e) => changePace(e.target.value)}
                    >
                      <option value="">No preference</option>
                      <option>Short</option>
                      <option>Long</option>
                    </select>
                  </label>
                </>
              )}
              {prefs}
              <Button
                label="Edit interests"
                width="100%"
                onClick={() => show(topicTitle)}
              />{" "}
              {live ? (
                <>
                  <button
                    onClick={() => {
                      resumeLogin("");
                      setAuthNote("");
                      show(loginStep);
                    }}
                  >
                    Sign in
                  </button>
                  <button
                    onClick={() =>
                      net.run(async () => {
                        await api("/sessions", undefined, "DELETE");
                        sessionStorage.removeItem("vm.session");
                        sessionStorage.removeItem("vm.googleProfile");
                        location.reload();
                      })
                    }
                  >
                    End session
                  </button>
                </>
              ) : (
                <p>Blocked profiles ({blocked.length})</p>
              )}
              {!live &&
                blocked.map((b) => (
                  <div className="row" key={b}>
                    {b}
                    <button
                      onClick={() => block(blocked.filter((x) => x !== b))}
                    >
                      Unblock
                    </button>
                  </div>
                ))}
              <Button
                label="Done"
                variant="primary"
                size="lg"
                width="100%"
                onClick={close}
              />
            </>
          )}
          {modal === "Friend request" && (
            <>
              <p>
                {live
                  ? "Both people must agree and sign in to save a connection."
                  : "Simulate a mutual friend request on this device?"}
              </p>
              <button
                className="primary full"
                onClick={() => {
                  if (live)
                    return net.run(async () => {
                      await net.emit("friend:consent", {
                        roomId: net.room.roomId,
                        accept: true,
                      });
                      close();
                    });
                  save([...friends, partner]);
                  close();
                }}
              >
                {live ? "Request connection" : "Simulate acceptance"}
              </button>
            </>
          )}
          {modal === "Block user" && (
            <>
              <p>End this chat and prevent future matches with {partner}?</p>
              <button
                className="primary full"
                onClick={() => {
                  if (live)
                    return net.run(() =>
                      net.emit("room:block", { roomId: net.room.roomId }),
                    );
                  block([...blocked, partner]);
                  save(friends.filter((p) => p !== partner));
                  pair("");
                  navigate("Home");
                }}
              >
                Block {partner}
              </button>
            </>
          )}
          {report && (
            <>
              <p>
                Choose a reason.{" "}
                {live
                  ? "Your report goes to moderators without the chat transcript."
                  : "Reports stay on this device during the preview."}
              </p>
              {["Spam", "Harassment", "Inappropriate content"].map((r) => (
                <button
                  key={r}
                  className="secondary full"
                  onClick={() => {
                    if (live)
                      return net.run(async () => {
                        if (modal === "Report meme") {
                          await api("/memes/" + card.id + "/report", {
                            reason: r,
                          });
                          vote([...votes, "report"]);
                        } else
                          await api("/reports", {
                            roomId: net.room.roomId,
                            reason: r,
                          });
                        notify("Report sent");
                        close();
                      });
                    record([
                      ...reports,
                      modal === "Report meme"
                        ? "meme" + current
                        : partner + " " + r,
                    ]);
                    if (modal === "Report meme")
                      deal(deck.filter((i) => i !== current));
                    notify("Report saved locally");
                    close();
                  }}
                >
                  {r}
                </button>
              ))}
            </>
          )}
          {modal === "Community guidelines" && (
            <p>
              Adults only. Respect boundaries, avoid sharing private details,
              and never pressure someone to reveal who they are. Block or report
              abusive behaviour.
            </p>
          )}
          {modal === "About this preview" && (
            <p>
              VibeMatch is a frontend prototype. Matches, replies and friend
              approvals are simulated. Preferences stay in your browser. The
              demo uses English sample content.
            </p>
          )}
        </Modal>
      )}
      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
    </>
  );
}
const root = createRoot(document.getElementById("root"));
function render() {
  const route = window.location.hash;
  root.render(
    <Appearance>
      {route.startsWith("#admin") || route.startsWith("#appeal") ? (
        live ? (
          <LiveAdmin route={route} />
        ) : (
          <Admin route={route} />
        )
      ) : (
        <App />
      )}
    </Appearance>,
  );
}
window.addEventListener("hashchange", render);
render();
import { storage } from "./storage.js";
