// The home page's stage: turns the ring of versions, lends the page the colour
// of the one in front, and, once the page is up, draws that one live. A
// visitor's sentence is set in all of them here in the browser and sent nowhere.
const stage = document.getElementById("stage");
const ring = stage.querySelector(".ring");
const cards = [...ring.children];
const versions = JSON.parse(stage.querySelector(".stage-data").textContent);
const say = document.getElementById("say");
const online = stage.querySelector(".online");
const root = document.documentElement;
const theme = document.querySelector('meta[name="theme-color"]');
const canvas = theme.content;
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const n = cards.length;
const step = 360 / n;
const ours = cards[0].querySelector("img").alt;

let turn = 0; // versions passed, either way
let text = ours;
let seen = true;
const at = (k = turn) => ((k % n) + n) % n;

// ---- The room ------------------------------------------------------------------

function paint() {
  const { room, ink, on } = cards[at()].dataset;
  root.style.setProperty("--room", room);
  root.style.setProperty("--stage-ink", ink);
  root.style.setProperty("--stage-on", on);
  theme.content = root.classList.contains("in-stage") ? room : canvas;
  cards.forEach((card, i) => (i === at() ? card.removeAttribute("aria-hidden") : card.setAttribute("aria-hidden", "true")));
}

function go(to) {
  turn = to;
  ring.style.setProperty("--turn", `${-turn * step}deg`);
  paint();
  hand();
  show();
}

paint();
for (const name of ["--room", "--stage-ink", "--stage-on"]) stage.style.removeProperty(name);
new IntersectionObserver(([entry]) => {
  root.classList.toggle("in-stage", entry.isIntersecting);
  paint();
}, { rootMargin: "0px 0px -82% 0px" }).observe(stage);
new IntersectionObserver(([entry]) => {
  seen = entry.isIntersecting;
  play();
}, { threshold: 0.15 }).observe(ring);

// ---- Drawing the versions live ------------------------------------------------------

let loading = null;
const engine = () => (loading ??= import(stage.dataset.engine));
const live = new Array(n).fill(null);
let playing = null;

// The editor opens on the card in front: its words and its look, all behind the
// "#", which no browser sends to a server.
const tell = (name, params) => window.gtag?.("event", name, { placement: "hero", style: versions[at()].id, ...params });
const hand = () => (online.href = `/studio/#say=${encodeURIComponent(text)}&${versions[at()].look}&from=hero`);

async function dress(i) {
  const wanted = text;
  if (live[i]?.text === wanted) return live[i];
  const { Poster, parsePost, compose, loadFonts } = await engine();
  const plain = wanted === ours;
  const holder = document.createElement("div");
  const poster = new Poster(parsePost(plain ? versions[i].recipe : compose(versions[i], wanted)), holder);
  poster.resize(cards[i].offsetWidth);
  await loadFonts(poster, plain);
  if (text !== wanted) return null;
  poster.fontsChanged();
  const box = cards[i].querySelector(".live");
  box.replaceChildren(holder);
  box.classList.add("is-on");
  return (live[i] = { text: wanted, poster });
}

function play() {
  const now = live[at()];
  const on = now && now.text === text && seen && !document.hidden && !calm.matches;
  if (!on) return void (playing = null);
  if (playing?.poster === now.poster) return;
  if (playing) playing.poster.render(0);
  const late = turn ? (versions[at()].enters ?? 0) : 0; // the first one starts from its still
  const mine = (playing = { poster: now.poster, from: performance.now() - late * 1000 });
  const tick = (time) => {
    if (playing !== mine) return;
    mine.poster.render(Math.max(0, time - mine.from) / 1000);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

let round = 0;
async function show() {
  if (!loading) return;
  const mine = ++round;
  for (const other of live) if (other && other !== live[at()]) other.poster.render(0);
  await dress(at()).catch(() => null);
  if (mine !== round) return;
  play();
  // The rest follow, the nearest first, so the next turn finds them ready.
  if (text === ours && live.every((l) => !l || l.text === ours)) return void dress(at(turn + 1)).catch(() => null);
  for (const away of [1, -1, 2, -2, 3, -3, 4]) {
    await new Promise((done) => setTimeout(done, 16));
    if (mine !== round) return;
    await dress(at(turn + away)).catch(() => null);
  }
}

document.addEventListener("visibilitychange", play);
new ResizeObserver(() => live.forEach((l, i) => l?.poster.resize(cards[i].offsetWidth))).observe(cards[0]);

// ---- By itself, until someone takes over ---------------------------------------------

let left = calm.matches ? 0 : n;
const clock = setInterval(() => {
  if (!left) return clearInterval(clock);
  if (!seen || document.hidden || !loading) return;
  left -= 1;
  go(turn + 1);
}, 4800);
const takeOver = () => (left = 0);

// ---- The visitor's turn ------------------------------------------------------------------

const again = stage.querySelector(".again");
const next = () => {
  takeOver();
  go(turn + 1);
  tell("style_change");
};
again.addEventListener("click", next);
// With the keyboard up, an iPhone spends the first tap on closing it. Turn at
// once instead, and leave the keyboard where it is.
again.addEventListener("touchend", (event) => {
  if (document.activeElement !== say || !event.cancelable) return;
  event.preventDefault();
  next();
});

let typing = 0;
let typed = false; // counted once a visit; what was typed is not
function read() {
  takeOver();
  clearTimeout(typing);
  typing = setTimeout(() => {
    const said = say.value.replace(/\s+/g, " ").trim() || ours;
    if (said === text) return;
    text = said;
    stage.dataset.said = text === ours ? "" : text; // the scroll scene below shows it too
    document.dispatchEvent(new Event("said"));
    hand();
    if (!typed) tell("hero_type");
    typed = true;
    for (const card of cards) card.querySelector("img").alt = text;
    engine().then(show, () => {});
  }, 160);
}
// Half-typed Zhuyin or Pinyin is not a sentence yet.
say.addEventListener("input", (event) => event.isComposing || read());
say.addEventListener("compositionend", read);
// A phone's keyboard would push the card off the top. While it is up, the card
// is made to fit above the field, and the field clear of Safari's own bar,
// which swallows taps.
const view = window.visualViewport;
const BAR = 34; // Safari's folded address bar, which the viewport's height includes
const slide = (top) => scrollTo({ top, behavior: calm.matches ? "auto" : "smooth" });
let rested = 0; // where the page was before the keyboard
let moved = false;
function fit() {
  if (innerWidth > 820 || document.activeElement !== say) return;
  const below = say.form.getBoundingClientRect().bottom - ring.getBoundingClientRect().top - cards[0].offsetHeight;
  const width = Math.min(cards[0].offsetWidth, Math.max(140, (view.height - BAR - below - 4) * 0.8));
  stage.style.setProperty("--card", `${Math.floor(width)}px`);
  moved = true;
  slide(ring.getBoundingClientRect().top + scrollY - 4);
}
say.addEventListener("blur", () => {
  stage.style.removeProperty("--card");
  if (moved) setTimeout(slide, 120, rested);
  moved = false;
});
say.addEventListener("focus", () => {
  takeOver();
  engine().catch(() => {});
  rested = scrollY;
  view?.addEventListener("resize", () => setTimeout(fit, 60), { once: true });
});
say.form.addEventListener("submit", (event) => {
  event.preventDefault();
  say.blur();
});

// Drag the ring, or tap a card further back to bring it round.
let hold = null;
ring.addEventListener("pointerdown", (event) => {
  if (event.button) return;
  takeOver();
  hold = { id: event.pointerId, x: event.clientX, moved: 0, card: event.target.closest("li") };
});
ring.addEventListener("pointermove", (event) => {
  if (hold?.id !== event.pointerId) return;
  hold.moved = event.clientX - hold.x;
  if (!hold.held && Math.abs(hold.moved) > 6) {
    hold.held = true;
    ring.setPointerCapture(event.pointerId);
    ring.classList.add("is-held");
  }
  if (hold.held) ring.style.setProperty("--turn", `${-turn * step + (hold.moved / cards[0].offsetWidth) * step * 1.15}deg`);
});
const drop = (event) => {
  if (hold?.id !== event.pointerId) return;
  const { held, moved, card } = hold;
  hold = null;
  ring.classList.remove("is-held");
  if (held) {
    const share = moved / cards[0].offsetWidth;
    go(turn - (Math.abs(share) > 0.16 ? Math.sign(share) * Math.max(1, Math.round(Math.abs(share))) : 0));
    return void (Math.abs(share) > 0.16 && tell("style_change"));
  }
  if (event.type === "pointerup" && card) {
    const ahead = at(cards.indexOf(card) - turn);
    if (!ahead) return;
    go(turn + (ahead > n / 2 ? ahead - n : ahead));
    tell("style_change");
  }
};
ring.addEventListener("pointerup", drop);
ring.addEventListener("pointercancel", drop);

// A mouse leans the ring a little.
if (matchMedia("(hover: hover) and (pointer: fine)").matches && !calm.matches) {
  stage.addEventListener("pointermove", (event) => ring.style.setProperty("--lean", `${((0.5 - event.clientX / innerWidth) * 12).toFixed(2)}deg`));
  stage.addEventListener("pointerleave", () => ring.style.setProperty("--lean", "0deg"));
}

hand();
online.addEventListener("click", () => tell("studio_open"));

// The drawing code comes after everything the page needs, and only for a page
// that may move; otherwise it waits for a sentence.
const start = () => {
  if (calm.matches || navigator.connection?.saveData) return;
  (window.requestIdleCallback ?? ((f) => setTimeout(f, 400)))(() => engine().then(show, () => {}), { timeout: 2500 });
};
if (document.readyState === "complete") start();
else addEventListener("load", start, { once: true });
