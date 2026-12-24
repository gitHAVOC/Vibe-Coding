import "./layers.css";
import "@astryxdesign/core/reset.css";
import "@astryxdesign/core/astryx.css";
import { Appearance, Toggle, ModePicker } from "./Appearance";
import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Stack } from "@astryxdesign/core/Stack";
import React, { useState, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/roboto-condensed";
import {
  Smile,
  MessageCircle,
  Users,
  Settings,
  Menu,
  ArrowDown,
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
  "🫠 Sarcasm",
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
function App() {
  const [page, go] = useState("Home"),
    [modal, show] = useState(""),
    [next, setNext] = useState("");
  const [likes, pick] = useSaved("topics", []),
    [language, lang] = useSaved("language", "English"),
    [avatar, setAv] = useSaved("avatar", 0),
    [name, rename] = useSaved("name", "Guest");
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
  function navigate(p) {
    go(p);
    close();
    window.scrollTo(0, 0);
  }
  function enter(action) {
    setNext(action);
    if (!adult) show("Welcome to VibeMatch");
    else start(action);
  }
  function start(action) {
    close();
    if (action === "match" && likes.length < 3) {
      show("Pick at least 3 interests");
      return;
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
    setMode(kind);
    navigate("Waiting");
    wait(true);
  }
  const firstLike = deck[votes.findIndex((x) => x === "like" || x === "love")];
  useEffect(() => {
    if (page !== "Waiting" || !waiting) return;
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
  const current = deck[votes.length];
  function react(action) {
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
      {(all
        ? categories
        : [
            ...likes,
            ...categories.map((_, i) => i).filter((i) => !likes.includes(i)),
          ].slice(0, 10)
      ).map((item, k) => {
        const i = all ? k : item,
          [emoji, ...words] = categories[i].split(" ");
        return (
          <button
            key={i}
            aria-pressed={likes.includes(i)}
            onClick={() => toggle(i)}
          >
            <span>{emoji}</span>
            {words.join(" ")}
            {likes.includes(i) && <Check size={16} />}
          </button>
        );
      })}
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
        if (p === "Memes") deck.length ? navigate(p) : enter("browse");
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
      <header className={page === "Home" ? "overlay" : ""}>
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
            VibeMatch
            <img src="/logo.svg" alt="💜" />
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
              <img
                className="scene"
                src="/together.png"
                fetchPriority="high"
                alt="Two people sharing a laugh at an outdoor café"
              />
              <section className="copy">
                <h1>
                  Same humor.
                  <br />
                  Same vibe.
                </h1>
                <p>
                  Discover people who laugh at the same stupid things you do.
                </p>
                <button className="find" onClick={() => enter("match")}>
                  Find My Vibe <ArrowRight size={23} />
                </button>
              </section>
              <button
                className="scrollTo"
                aria-label="Explore interests"
                onClick={() =>
                  document
                    .getElementById("interests")
                    .scrollIntoView({
                      behavior: window.matchMedia(
                        "(prefers-reduced-motion: reduce)",
                      ).matches
                        ? "instant"
                        : "smooth",
                    })
                }
              >
                <ArrowDown size={26} />
              </button>
            </section>
            <section className="interests" id="interests">
              <section>
                <small>01 / Your interests</small>
                <h2>What makes you laugh?</h2>
                <p>
                  Choose at least three interests. We’ll start your meme deck
                  with the things you find funny.
                </p>
                <button className="link" onClick={() => show(topicTitle)}>
                  View all interests <ArrowRight size={18} />
                </button>
              </section>
              <section>
                {chips()}
                <button className="primary" onClick={() => enter("match")}>
                  Find My Vibe <ArrowRight size={19} />
                </button>
              </section>
            </section>
            <section className="steps">
              <section>
                <small>02 / Your sense of humor</small>
                <h2>Swipe through ten memes.</h2>
                <p>
                  Pass, like or love each one. Your reactions help us find
                  someone who gets the joke.
                </p>
                <button className="link" onClick={() => enter("browse")}>
                  Explore memes <ArrowRight size={18} />
                </button>
              </section>
              <section>
                <small>03 / Your first chat</small>
                <h2>Start with a shared laugh.</h2>
                <p>
                  Chat under a nickname. If you both want to stay in touch, add
                  each other as friends.
                </p>
                <button className="link" onClick={() => enter("random")}>
                  Try random chat <ArrowRight size={18} />
                </button>
              </section>
            </section>
            <footer>
              <span>© VibeMatch · 18+</span>
              <button onClick={() => show("Community guidelines")}>
                Community guidelines
              </button>
              <button onClick={() => show("About this preview")}>
                About this preview
              </button>
            </footer>
          </>
        ) : (
          <section className="workspace">
            <div className="row">
              <button className="link" onClick={() => navigate("Home")}>
                <ArrowLeft size={18} /> Home
              </button>
              <small>Local preview</small>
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
                    <h2>{jokes[current][1]}</h2>
                    <strong>{jokes[current][0]}</strong>
                    <h2>{jokes[current][2]}</h2>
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
                      disabled={!votes.length}
                      onClick={() => vote(votes.slice(0, -1))}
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
                    {votes.filter((x) => x !== "pass").length} likes and loves ·{" "}
                    {language}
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
                  {waiting ? "Finding a demo match…" : "No new demo matches"}
                </h2>
                <p>
                  {waiting
                    ? language + " · Simulated pairing"
                    : "Manage blocked profiles in Settings."}
                </p>
                <button className="secondary" onClick={() => navigate("Home")}>
                  {waiting ? "Cancel" : "Back home"}
                </button>
              </div>
            )}
            {page === "Chat" && (
              <section className="chat panel">
                <div className="row">
                  <h2>
                    {avatars[people.indexOf(partner)]} {partner}
                  </h2>
                  <button
                    onClick={() => show("Friend request")}
                    disabled={friends.includes(partner)}
                  >
                    <UserPlus />
                    {friends.includes(partner) ? "Friends" : "Connect"}
                  </button>
                </div>
                <small>Demo partner · Scripted replies · {language}</small>
                <div className="log" aria-live="polite">
                  <div className="prompt">
                    <button
                      aria-label="Change prompt"
                      onClick={() => ask((prompt + 1) % prompts.length)}
                    >
                      <Shuffle />
                    </button>
                    {mode === "match" && firstLike !== undefined && (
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
                {friends.length ? (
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
          {modal === "Welcome to VibeMatch" && (
            <>
              <p>
                This is an 18+ preview with fictional matches and scripted
                replies. Be respectful and keep personal information private.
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
          {(modal === topicTitle || modal.startsWith("Pick")) && (
            <>
              <p>
                {likes.length} selected · Choose at least 3 for vibe matching.
              </p>
              {chips(true)}
              <small>NSFW stays locked in this preview.</small>
              {prefs}
              <button
                className="primary full"
                disabled={modal !== topicTitle && likes.length < 3}
                onClick={() =>
                  modal === topicTitle ? close() : start("match")
                }
              >
                {modal === topicTitle ? "Done" : "Start swiping"} <ArrowRight />
              </button>
            </>
          )}
          {profile && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                rename(
                  e.currentTarget.elements.namedItem("nickname").value.trim() ||
                    "Guest",
                );
                setAv(Number(e.currentTarget.elements.namedItem("face").value));
                close();
              }}
            >
              <p>Choose a nickname and avatar for this browser.</p>
              <input
                name="nickname"
                defaultValue={name}
                maxLength={14}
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
              {prefs}
              <Button
                label="Edit interests"
                width="100%"
                onClick={() => show(topicTitle)}
              />{" "}
              <p>Blocked profiles ({blocked.length})</p>
              {blocked.map((b) => (
                <div className="row" key={b}>
                  {b}
                  <button onClick={() => block(blocked.filter((x) => x !== b))}>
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
                Simulate a mutual friend request with {partner}? This connection
                stays on this device.
              </p>
              <button
                className="primary full"
                onClick={() => {
                  save([...friends, partner]);
                  close();
                }}
              >
                Simulate acceptance
              </button>
            </>
          )}
          {modal === "Block user" && (
            <>
              <p>
                End this chat and prevent future demo matches with {partner}?
              </p>
              <button
                className="primary full"
                onClick={() => {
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
                Choose a reason. Reports stay on this device during the preview.
              </p>
              {["Spam", "Harassment", "Inappropriate content"].map((r) => (
                <button
                  key={r}
                  className="secondary full"
                  onClick={() => {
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
        <Admin route={route} />
      ) : (
        <App />
      )}
    </Appearance>,
  );
}
window.addEventListener("hashchange", render);
render();
import { storage } from "./storage.js";
