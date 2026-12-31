// The home page's scroll scene: follows the page's own scrolling and never
// steers it. Places are worked out here from one number, how far the section
// has been read; the changes of layout run by themselves once reached.
const make = document.getElementById("make");
const live = matchMedia("(scripting: enabled) and (prefers-reduced-motion: no-preference) and (min-height: 540px)");
const tallScreen = matchMedia("(max-width: 820px), (max-aspect-ratio: 1/1)"); // as in making.css
const root = document.documentElement;
const { sentence, slot, shuffle, rooms, shape, cut: outline, layouts, hand } = JSON.parse(make.querySelector(".make-data").textContent);
const $ = (name) => make.querySelector(name);
const [run, pin, set, phone, card, clip, photo, words, tap] = [".make-run", ".make-pin", ".make-set", ".mk-phone", ".mk-card", ".mk-clip", ".mk-photo", ".mk-words", ".mk-tap"].map($);
const pages = [...make.querySelectorAll(".mk-page")];
const steps = [...make.querySelectorAll(".make-steps li")];
const sides = [...make.querySelectorAll(".mk-side")];
const panels = [...make.querySelectorAll(".mk-panel")];
const cut = $(".mk-cut");
card.firstElementChild.style.background = rooms[0].page;
const FILTERS = { cyanotype: "contrast(1.28) saturate(0.38) hue-rotate(194deg)", sunset: "contrast(1.1) saturate(1.12) hue-rotate(-13deg)", xerox: "brightness(1.06) contrast(1.72) saturate(0)" };

const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
// How far `p` is from `a` to `b`, eased; and a value on the way.
const part = (p, a, b) => ease(Math.min(1, Math.max(0, (p - a) / (b - a))));
const mix = (a, b, t) => a + (b - a) * t;

// ---- Places, measured once per size of the screen ----------------------------------

let at = null;
function measure() {
  const W = set.clientWidth, H = set.clientHeight;
  const small = tallScreen.matches; // the caption above the scene, not beside it
  const top = small ? steps.reduce((h, li) => Math.max(h, li.offsetHeight), 0) + 92 : 76;
  // On a wide screen the captions keep the left, and the scene has the rest.
  const left = small ? 0 : steps[0].getBoundingClientRect().right + 36;
  const room = { left, x: (left + W) / 2, y: (top + H) / 2, h: H - top, w: W - left };
  const pw = Math.min((room.h - (small ? 12 : 40)) / 2.13, small ? Math.min(W * 0.72, 480) : 380);
  const cw = Math.min((room.h - 90) / 1.25, small ? Math.min(W * 0.8, 640) : Math.min(470, room.w * 0.62));
  const ph = pw * 0.938 * (2622 / 1206) + pw * 0.062;
  const screen = pw * 0.938;
  at = { W, H, small, room, pw, ph, cw, ch: cw * 1.25 };
  at.phone = { x: room.x - pw / 2, y: room.y - ph / 2 };
  at.slot = { x: at.phone.x + pw * 0.031 + slot.x * screen, y: at.phone.y + pw * 0.031 + slot.y * screen * (2622 / 1206), s: (slot.w * screen) / cw };
  at.big = { x: room.x - cw / 2, y: room.y - at.ch / 2 - (small ? 0 : 8) };
  make.style.setProperty("--pw", `${pw}px`);
  make.style.setProperty("--cw", `${cw}px`);
  tap.style.left = `${pw * 0.031 + shuffle.x * screen}px`;
  tap.style.top = `${pw * 0.031 + shuffle.y * screen * (2622 / 1206)}px`;
  // The three sizes at the end, none in front of another: side by side with
  // their feet level, or on a phone the post below the other two.
  const wide = { story: 0.66, square: 0.78 };
  const spots = {};
  if (small) {
    const u = Math.min((room.h - 104) / 2.19, W * 0.62);
    const tall = 0.8 * wide.story * u * (16 / 9), row = 0.8 * u * (wide.story + wide.square) + 34;
    const y = top + (room.h - (tall + 1.25 * u + 78)) / 2 + 24;
    at.post = { s: u / cw, x: W / 2, y: y + tall + 26 + 0.625 * u };
    spots.story = { s: (0.8 * u) / cw, x: W / 2 - row / 2 + 0.4 * wide.story * u, y: y + tall / 2 };
    spots.square = { s: (0.8 * u) / cw, x: W / 2 + row / 2 - 0.4 * wide.square * u, y: y + tall - 0.4 * wide.square * u };
  } else {
    const gap = Math.max(18, room.w * 0.03);
    const u = Math.min(0.86 * cw, (room.w - 2 * gap - 56) / (1 + wide.story + wide.square));
    const x = room.left + (room.w - 20 - (u * (1 + wide.story + wide.square) + 2 * gap)) / 2, foot = room.y + 0.625 * u - 8;
    spots.story = { s: u / cw, x: x + (wide.story * u) / 2, y: foot - (wide.story * u * 8) / 9 };
    at.post = { s: u / cw, x: x + wide.story * u + gap + u / 2, y: foot - 0.625 * u };
    spots.square = { s: u / cw, x: x + (wide.story + 1) * u + 2 * gap + (wide.square * u) / 2, y: foot - (wide.square * u) / 2 };
  }
  for (const side of sides) {
    const w = cw * wide[side.dataset.size];
    side.style.setProperty("--w", `${w}px`);
    side.w = w;
    side.h = w * hand[side.dataset.size].tall;
    side.spot = spots[side.dataset.size];
  }
  posters.forEach((poster, i) => poster?.resize(cw));
  state = -1;
}

// The photo's box on the card, in the card's own pixels.
function box({ x, y, w, r = 0, mask = "natural", across = shape }) {
  const wide = w * at.cw;
  const high = mask === "circle" ? wide : mask === "arch" ? wide * 1.22 : wide / across;
  const radius = mask === "circle" ? "50%" : mask === "arch" ? `${wide / 2}px ${wide / 2}px 4px 4px` : mask === "rounded" ? `${wide * 0.09}px` : "0px";
  return { left: x * at.cw - wide / 2, top: y * at.ch - high / 2, wide, high, r, radius };
}
function lay(b, o = 1) {
  Object.assign(photo.style, { width: `${b.wide}px`, height: `${b.high}px`, borderRadius: b.radius, transform: `translate(${b.left}px, ${b.top}px) rotate(${b.r}deg)`, opacity: o });
}

// ---- One look at the scene -----------------------------------------------------------

const SETS = [1.22, 1.68, 2.12]; // where the second and third layouts and the hand-set post begin
const TELLS = [1.1, 2.04, 3.12]; // where each caption takes over
let state = -1;
let told = -1;
let slip = null; // the paper slip's own size, before scaling
const count = (marks, p) => marks.filter((mark) => p >= mark).length;

function change(next) {
  const first = state < 0;
  const forward = next > state;
  state = next;
  pages.forEach((page, i) => page.classList.toggle("is-up", i <= state));
  panels.forEach((panel, i) => panel.classList.toggle("is-up", i < state));
  make.style.setProperty("--mk-room", rooms[state].room);
  make.style.setProperty("--mk-ink", rooms[state].ink);
  paint();
  const last = state === 3;
  photo.classList.toggle("is-cut", last);
  $(".mk-shot").style.filter = last ? "" : (FILTERS[layouts[state].photo.filter] ?? "");
  if (state > 0) {
    photo.classList.remove("is-free"); // the loose print's shadow, when the first step was skipped
    photo.classList.add("is-set");
    clip.classList.add("is-in");
    if (last) lay(box({ x: hand.portrait.photo[0], y: hand.portrait.photo[1], w: hand.portrait.photo[2], across: outline }));
    else lay(box(layouts[state].photo), 0.9);
  }
  if (!first && forward && !last) {
    tap.classList.remove("is-on");
    void tap.offsetWidth;
    tap.classList.add("is-on");
  }
  play();
}

function draw() {
  const { W, H, small, room, cw, ch } = at;
  const p = Math.min(4, Math.max(0, (-run.getBoundingClientRect().top / (run.offsetHeight - pin.offsetHeight)) * 4));
  const next = count(SETS, p);
  if (next !== state) change(next);
  const tell = count(TELLS, p);
  if (tell !== told) {
    told = tell;
    steps.forEach((li, i) => {
      li.classList.toggle("is-now", i === tell);
      li.classList.toggle("is-past", i < tell);
    });
  }

  // The phone stands by, then falls away behind the card that leaves it.
  const rise = part(p, 0, 0.5), leap = part(p, 2.12, 2.75), fan = part(p, 3.12, 3.7);
  const lean = mix(small ? 10 : 20, 0, rise) + mix(0, small ? 26 : 34, leap);
  phone.style.transform = `translate3d(${at.phone.x + leap * (small ? W * 0.3 : W * 0.16)}px, ${at.phone.y + mix(small ? 90 : 60, 0, rise) + leap * H * 0.1}px, ${mix(-160, 0, rise) - leap * 420}px) translate(${at.pw / 2}px, ${at.ph / 2}px) rotateY(${lean}deg) translate(${-at.pw / 2}px, ${-at.ph / 2}px)`;
  phone.style.opacity = 1 - part(p, 3.05, 3.4);

  // The card sits in the editor until it is worth taking out.
  const s = mix(mix(at.slot.s, 1, leap), at.post.s, fan);
  const swing = Math.sin(leap * Math.PI) * (small ? -16 : -24);
  const x = mix(at.slot.x + (cw * at.slot.s) / 2, mix(room.x, at.post.x, fan), leap);
  const y = mix(at.slot.y + (ch * at.slot.s) / 2 + mix(small ? 90 : 60, 0, rise), mix(at.big.y + ch / 2, at.post.y, fan), leap);
  // While it stands in the phone it leans with the phone.
  if (rise < 1) card.style.transform = `${phone.style.transform} translate3d(${at.slot.x - at.phone.x}px, ${at.slot.y - at.phone.y}px, 2px) scale(${at.slot.s})`;
  else card.style.transform = `translate3d(${x}px, ${y}px, ${Math.sin(leap * Math.PI) * 180}px) rotateY(${swing}deg) scale(${s}) translate(${-cw / 2}px, ${-ch / 2}px)`;
  card.style.setProperty("--tag", part(p, 3.5, 3.75));
  card.style.setProperty("--k", s);
  pages[0].style.opacity = part(p, 0.6, 0.74);

  // The photo and the words come in from outside the phone.
  const into = part(p, 0.18, 0.72);
  if (state === 0) {
    photo.classList.remove("is-set");
    clip.classList.remove("is-in");
    const b = box(layouts[0].photo);
    const wide = (small ? Math.min(W * 0.44, at.pw * 0.75) : Math.min(330, room.w * 0.36)) / at.slot.s;
    const from = { wide, high: wide / shape, cx: ((small ? W * 0.29 : room.x - at.pw * 0.5) - at.slot.x) / at.slot.s, cy: (room.y - room.h * (small ? 0.12 : 0.1) - at.slot.y) / at.slot.s };
    const to = { cx: b.left + b.wide / 2, cy: b.top + b.high / 2 };
    const arc = Math.sin(into * Math.PI) * 60 / at.slot.s;
    const now = { wide: mix(from.wide, b.wide, into), high: mix(from.high, b.high, into) };
    lay({ ...now, left: mix(from.cx, to.cx, into) - now.wide / 2, top: mix(from.cy, to.cy, into) - now.high / 2 - arc, r: mix(-7, b.r, into), radius: `${mix(0, b.wide * 0.09, into)}px` }, mix(1, 0.9, into));
    photo.classList.toggle("is-free", into < 1);
    $(".mk-shot").style.filter = into > 0.6 ? FILTERS[layouts[0].photo.filter] : "";
  }
  slip ??= { w: words.offsetWidth, h: words.offsetHeight };
  const size = Math.min(W < 700 ? 34 : 46, ((small ? W * 0.44 : 230) / slip.w) * 100, ((room.h * 0.3) / slip.h) * 100);
  const landed = (layouts[0].recipe.l.find((l) => l.m).fs * cw * at.slot.s) / 100;
  const put = part(p, 0.24, 0.74);
  const lead = layouts[0].recipe.l.find((l) => l.m).p;
  const wx = mix(small ? W * 0.97 - (slip.w * size) / 100 : room.x + at.pw * 0.2, at.slot.x + (lead[0] - 0.2) * cw * at.slot.s, put);
  const wy = mix(room.y + room.h * (small ? 0.2 : 0.16), at.slot.y + (lead[1] - 0.1) * ch * at.slot.s, put);
  words.style.transform = `translate3d(${wx}px, ${wy}px, 40px) rotate(${mix(3, -0.8, put)}deg) scale(${mix(size / 100, landed, put)})`;
  words.style.setProperty("--slip", 1 - part(p, 0.4, 0.66));
  words.style.opacity = 1 - part(p, 0.64, 0.74);

  // The other sizes come out from behind it.
  sides.forEach((side, i) => {
    const way = i ? 1 : -1;
    const { spot } = side;
    const sx = mix(room.x, spot.x, fan), sy = mix(at.big.y + ch / 2, spot.y, fan);
    side.style.transform = `translate3d(${sx}px, ${sy}px, ${(fan - 1) * 160}px) rotateY(${way * -26 * Math.sin(fan * Math.PI)}deg) scale(${spot.s}) translate(${-side.w / 2}px, ${-side.h / 2}px)`;
    side.style.opacity = fan > 0.02 ? 1 : 0;
    side.style.setProperty("--tag", part(p, 3.5, 3.75));
    side.style.setProperty("--k", spot.s);
  });
}

// ---- The header stands in the same room --------------------------------------------------

const theme = document.querySelector('meta[name="theme-color"]');
const canvas = "#ede5d4";
let inside = false;
function paint() {
  root.classList.toggle("in-make", inside);
  if (!inside) return;
  const { room, ink } = rooms[Math.max(0, state)];
  root.style.setProperty("--mk-room", room);
  root.style.setProperty("--mk-ink", ink);
  theme.content = room;
}

// ---- Drawing it live ------------------------------------------------------------------------

// Ours are the app's own pictures; the moving one, and every page with a
// visitor's sentence, is drawn here.
const stage = document.getElementById("stage");
const posters = new Array(4).fill(null);
let engine = null;
let dressed = null;
let near = false;
const said = () => stage?.dataset.said || sentence;

function tellWords() {
  const text = said();
  // At most six letters a line, broken after a comma or a space where one is near.
  const lines = [];
  for (let rest = text.trim(); rest; ) {
    const near = Math.max(rest.slice(0, 7).search(/[，、。！？,.!?\s][^，、。！？,.!?\s]*$/), -1) + 1;
    const even = Math.ceil(rest.length / Math.ceil(rest.length / 6));
    const cut = rest.length <= 6 ? rest.length : near > 1 ? near : /^[\x20-\x7e]+$/.test(rest) ? Math.max(1, rest.indexOf(" ", 6)) || rest.length : even;
    lines.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  words.textContent = lines.join("\n");
  slip = null;
}

async function dress() {
  tellWords();
  if (!near || dressed === said()) return;
  const text = (dressed = said());
  const plain = text === sentence;
  const { Poster, parsePost, compose, loadFonts, layerPose } = await import(stage.dataset.engine);
  pose = layerPose;
  for (const [i, version] of [...layouts, hand.portrait].entries()) {
    const holder = pages[i].querySelector(".live");
    if (plain && i < 3) {
      holder.classList.remove("is-on");
      posters[i] = null;
      continue;
    }
    const sheet = document.createElement("div");
    const poster = new Poster(parsePost(plain ? version.recipe : compose(version, text)), sheet);
    poster.resize(at?.cw ?? 300);
    await loadFonts(poster, false);
    if (text !== said()) return;
    poster.fontsChanged();
    holder.replaceChildren(sheet);
    holder.classList.add("is-on");
    posters[i] = poster;
  }
  for (const side of sides) {
    side.querySelector(".live")?.remove();
    side.poster = null;
    if (plain) continue;
    const version = hand[side.dataset.size];
    const holder = Object.assign(document.createElement("div"), { className: "live is-on" });
    const sheet = document.createElement("div");
    side.poster = new Poster(parsePost(compose(version, text)), sheet);
    side.poster.resize(side.w ?? 200);
    await loadFonts(side.poster, false);
    side.poster.fontsChanged();
    const dog = cut.cloneNode();
    const [px, py, pw] = version.photo;
    Object.assign(dog.style, { position: "absolute", width: `${pw * 100}%`, left: `${(px - pw / 2) * 100}%`, top: `${(py - pw / outline / version.tall / 2) * 100}%`, height: "auto", maxWidth: "none" });
    side.dog = dog;
    holder.append(sheet, dog);
    side.querySelector(".mk-face").append(holder);
  }
  play();
}

// ---- Time ---------------------------------------------------------------------------------------

let pose = null;
let ticking = false;
let began = 0;
function tilt(el, w, h, W, H, time) {
  if (pose) el.style.transform = `rotate(${pose("swing", { time, speed: 1, amount: 0.3, W, H, w, h }).rotate.toFixed(3)}deg)`;
}
function play() {
  const on = inside && !document.hidden;
  for (const side of sides) {
    const film = side.querySelector("video");
    const wanted = on && state === 3 && !side.poster;
    if (wanted && !film.src) film.src = film.dataset.src;
    if (wanted) film.play().catch(() => {});
    else if (!film.paused) film.pause();
  }
  if (!on || state !== 3 || ticking) return;
  ticking = true;
  began = performance.now();
  const tick = (now) => {
    if (!inside || document.hidden || state !== 3) return void (ticking = false);
    const time = Math.max(0, now - began) / 1000;
    posters[3]?.render(time);
    tilt(cut, 0, 0, at.cw, at.ch, time * 0.5);
    for (const side of sides) {
      side.poster?.render(time);
      if (side.dog) tilt(side.dog, 0, 0, side.w, side.h, time * 0.5);
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// ---- Following the page -------------------------------------------------------------------------------

let asked = false;
const follow = () => {
  if (asked || !at) return;
  asked = true;
  requestAnimationFrame(() => {
    asked = false;
    draw();
  });
};
function start() {
  measure();
  draw();
  set.classList.add("is-laid");
}
let close = false;
let moved = scrollY > 0;
function approach() {
  near = close && moved && live.matches;
  if (!near) return;
  for (const img of make.querySelectorAll(".make-set img[data-src]")) {
    img.src = img.dataset.src;
    img.removeAttribute("data-src");
  }
  for (const film of make.querySelectorAll("video[data-poster]")) film.poster = film.dataset.poster;
  if (!at) start();
  dress().catch(() => {});
}
new IntersectionObserver(([entry]) => {
  close = entry.isIntersecting;
  approach();
}, { rootMargin: "70% 0px" }).observe(make);
// On a tall screen it is in sight before anyone scrolls.
const loaded = new Promise((done) => (document.readyState === "complete" ? done() : addEventListener("load", done, { once: true })));
new IntersectionObserver(async ([entry], seen) => {
  if (!entry.isIntersecting) return;
  seen.disconnect();
  await loaded;
  moved = true;
  approach();
}).observe(pin);
addEventListener("scroll", () => {
  moved = true;
  approach();
}, { passive: true, once: true });
new IntersectionObserver(([entry]) => {
  inside = entry.isIntersecting && live.matches;
  paint();
  if (!inside && !root.classList.contains("in-stage")) theme.content = canvas;
  play();
}, { rootMargin: "0px 0px -90% 0px" }).observe(make);
addEventListener("scroll", () => near && follow(), { passive: true });
let last = "";
new ResizeObserver(() => {
  const now = `${set.clientWidth} ${set.clientHeight}`;
  if (!at || !live.matches || now === last) return;
  last = now;
  start();
}).observe(set);
document.addEventListener("visibilitychange", play);
document.addEventListener("said", () => {
  if (near) dress().catch(() => {});
});
tellWords();
