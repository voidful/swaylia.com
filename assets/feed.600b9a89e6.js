// 語漪動態牆。一屏一張；收藏和推薦只存在訪客自己的瀏覽器裡。
(async () => {
  const $ = (s, r = document) => r.querySelector(s);
  const el = (tag, props = {}, ...kids) => {
    const n = Object.assign(document.createElement(tag), props);
    n.append(...kids.filter((k) => k != null));
    return n;
  };
  const icon = (d) => {
    const t = document.createElement("template");
    t.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
    return t.content.firstChild;
  };
  const ICON = {
    seal: '<rect x="4.5" y="4.5" width="15" height="15" rx="2.4"/><path d="M9 9h6M12 9v7M9 16h6"/>',
    more: '<path d="M5.5 12h.01M12 12h.01M18.5 12h.01" stroke-width="3"/>',
    share: '<path d="M12 14.5v-11m0 0L8 7.4m4-3.9 4 3.9M7.5 11H6.3A1.8 1.8 0 0 0 4.5 12.8v5.4A1.8 1.8 0 0 0 6.3 20h11.4a1.8 1.8 0 0 0 1.8-1.8v-5.4a1.8 1.8 0 0 0-1.8-1.8h-1.2"/>',
  };
  const SITE = "https://swaylia.com";
  const page = document.documentElement.dataset;
  // The site serves pictures as files; a preview may hand them over another way.
  const load = (node, path) => {
    if (window.feedMedia) window.feedMedia(path).then((url) => { node.src = url; });
    else node.src = path;
    return node;
  };
  // Event names only. What a visitor types never goes in here.
  const tell = (name, params) => window.gtag && window.gtag("event", name, params);
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const saver = navigator.connection && navigator.connection.saveData;
  const feed = $("#main");
  // A page in a sandbox may refuse to change its address.
  const address = (to) => { try { history.replaceState(null, "", to); } catch {} };
  const query = new URLSearchParams(location.search);

  // ---- Memory, on this device only ----
  const KEY = "swaylia-feed";
  let mind = { kept: [], seen: [], taste: {}, saved: {}, mine: {}, hidden: [] };
  try { mind = { ...mind, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch {}
  const remember = () => { try { localStorage.setItem(KEY, JSON.stringify(mind)); } catch {} };
  const lean = (card, by) => {
    for (const t of card.themes) mind.taste[t] = Math.max(-2, Math.min(6, (mind.taste[t] || 0) + by));
    remember();
  };

  const { themes, days, cards } = await (await fetch(page.cards)).json();
  const byId = new Map(cards.map((c) => [c.id, c]));

  // ---- 大家寫的: words only, drawn here with the look of the card they came from ----
  const API = page.api;
  const call = window.feedApi || (async (path, { method = "GET", data, key } = {}) => {
    const res = await fetch(API + path, { method, headers: { ...(data && { "content-type": "application/json" }), ...(key && { authorization: `Bearer ${key}` }) }, body: data && JSON.stringify(data) });
    const answer = res.status === 204 ? {} : await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(answer.error || "down"), { code: answer.error || "down" });
    return answer;
  });
  // The key that lets this browser, and no other, delete what it posted.
  const secret = () => {
    if (!mind.secret) { mind.secret = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replaceAll("+", "-").replaceAll("/", "_").replace("=", ""); remember(); }
    return mind.secret;
  };
  const adopt = (post) => {
    // A post from the app has no card on this wall: it brings its own look.
    const from = byId.get(post.card) || null;
    if (!from && !post.payload) return null;
    const id = `p-${post.id}`;
    const own = mind.mine[post.id];
    const card = { ...(byId.get(id) || {}), id, post: post.id, line: post.text, by: post.name || "無名", from, payload: post.payload, look: from?.look, themes: from?.themes || [], lang: "zh-Hant", edge: from ? `#${new URLSearchParams(from.look).get("ground")}` : "#ede5d4", state: post.state || "shown", own: Boolean(own) };
    byId.set(id, card);
    return card;
  };
  for (const post of Object.values(mind.saved)) adopt(post);
  for (const post of Object.values(mind.mine)) adopt(post);
  // Posts are drawn by the same code as the app's share links, so they move like the app's own.
  const HOLD = 2.2; // a moment when every motion shows the whole sentence
  let motion = null;
  const engine = () => (motion ||= import(page.engine));
  const show = async (box, post, time = HOLD) => {
    const turn = box.turn = (box.turn || 0) + 1; // a later call on the same box wins
    const parts = await engine().catch(() => null);
    if (!parts) { box.classList.add("plain"); box.textContent = post.text; return null; } // words first, motion second
    const { readPost, Poster, loadFonts, webPost, writePost } = parts;
    const made = await readPost(post.payload || await writePost(webPost(post)));
    if (!box.isConnected || turn !== box.turn) return null;
    // The place is 4:5; a post of another shape stands in the middle of it, whole.
    const frame = el("div", { className: "frame" });
    const poster = new Poster(made, frame);
    const room = Math.round(box.clientWidth) || 300;
    box.style.background = frame.style.background;
    box.replaceChildren(frame);
    poster.quality = 0.8;
    poster.resize(Math.round(Math.min(room, room * 1.25 * poster.aspect)));
    poster.render(time);
    loadFonts(made, made.layers.filter((l) => l.style).map((l) => l.style)).then(() => box.poster === poster && poster.fontsChanged());
    return (box.poster = poster);
  };
  const run = (box) => {
    const from = performance.now();
    let drawn = 0, slow = 0;
    const step = (at) => {
      if (box.running !== step || !box.isConnected) return;
      requestAnimationFrame(step);
      if (at - drawn < 30) return; // 30 a second is enough here
      drawn = at;
      const p = box.poster;
      if (!p) return;
      const start = performance.now();
      p.render(HOLD + (at - from) / 1000);
      // A slow phone gets fewer pixels, not fewer frames.
      slow = performance.now() - start > 20 ? slow + 1 : Math.max(0, slow - 0.5);
      if (slow > 12 && p.quality > 0.45) { p.quality *= 0.75; p.resize(); slow = 0; }
    };
    box.running = step;
    requestAnimationFrame(step);
  };
  const halt = (box) => { if (box) box.running = null; };
  const asPost = (card) => ({ text: card.line, payload: card.payload });
  const crowd = { list: [], next: "", busy: null, down: false };
  const gather = () => {
    if (crowd.next === null) return Promise.resolve();
    return (crowd.busy ||= call(`/posts${crowd.next ? `?before=${crowd.next}` : ""}`).then((got) => {
      crowd.down = false;
      crowd.next = got.next;
      for (const post of got.posts) { const c = adopt(post); if (c && !mind.hidden.includes(post.id) && !crowd.list.includes(c)) crowd.list.push(c); }
    }).catch(() => { crowd.down = true; }).finally(() => { crowd.busy = null; }));
  };

  // ---- Colour: the whole screen takes the card's ground ----
  const light = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const inkOn = (hex) => (light(hex) > 0.19 ? "#1d1b16" : "#fbf4e4");
  const wear = (c) => {
    document.body.style.setProperty("--bg", c);
    document.body.style.setProperty("--on", inkOn(c));
    $('meta[name="theme-color"]').content = c;
  };

  // ---- 接下句: verses whose two halves match in length ----
  const halves = (c) => {
    if (c.lang !== "zh-Hant") return null;
    const p = c.line.split(/[，；？！。]/).filter(Boolean);
    return p.length === 2 && p[0].length === p[1].length && [5, 7].includes(p[0].length) ? p : null;
  };
  const verses = cards.filter(halves);

  // ---- What comes next ----
  const now = new Date();
  const day = Math.floor((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
  const today = byId.get(days[`${now.getMonth() + 1}-${now.getDate()}`]) || cards[(day * 37) % cards.length];
  let topic = null;
  let left = [];
  let count = 0;
  let last = null;
  const refill = () => {
    const pool = cards.filter((c) => !topic || c.themes.includes(topic));
    const fresh = pool.filter((c) => !mind.seen.includes(c.id));
    left = fresh.length || topic ? (topic ? [...pool] : fresh) : [...pool];
  };
  const score = (c) => {
    let s = Math.random() * 3;
    for (const t of c.themes) s += (mind.taste[t] || 0) * 0.5;
    if (c.clip) s += count < 6 ? 2.5 : 0.8;
    if (last) {
      if (c.edge === last.edge) s -= 2.5;
      if (Math.abs(light(c.edge) - light(last.edge)) < 0.08) s -= 1;
      if (c.by === last.by) s -= 3;
      if (c.lang !== "zh-Hant" && last.lang !== "zh-Hant") s -= 3;
    }
    if (c.lang !== "zh-Hant" && count < 3) s -= 3;
    return s;
  };
  const take = (card) => {
    const pick = card || left.map((c) => [score(c), c]).sort((a, b) => b[0] - a[0])[0]?.[1];
    if (!pick) return null;
    left = left.filter((c) => c !== pick);
    last = pick;
    count += 1;
    return pick;
  };

  // ---- Sharing ----
  const toast = $(".toast");
  let fading;
  const say = (text) => {
    toast.textContent = text;
    toast.classList.add("on");
    clearTimeout(fading);
    fading = setTimeout(() => toast.classList.remove("on"), 1900);
  };
  const share = async (text, url) => {
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) return await navigator.share({ text, url });
      await navigator.clipboard.writeText(`${text}\n${url}`);
      say("已複製，可以貼給朋友");
    } catch (e) {
      if (e.name !== "AbortError") say("這個瀏覽器不能分享，請複製網址");
    }
  };
  const tagged = (path, medium) => `${SITE}${path}${path.includes("?") ? "&" : "?"}utm_source=share&utm_medium=${medium}&utm_campaign=feed`;

  // A visitor's post is counted under the card it came from.
  const idOf = (card) => (card.post ? card.from?.id || "app" : card.id);

  // ---- 收藏章 ----
  const stamp = (card, art, button, on) => {
    const kept = mind.kept.includes(card.id);
    const want = on ?? !kept;
    if (want === kept) return;
    if (card.post) { if (want) mind.saved[card.post] = { id: card.post, text: card.line, name: card.by === "無名" ? "" : card.by, card: card.from?.id || "", payload: card.payload }; else delete mind.saved[card.post]; }
    mind.kept = want ? [card.id, ...mind.kept] : mind.kept.filter((id) => id !== card.id);
    lean(card, want ? 1.5 : -1.5);
    const seal = $(".seal", art);
    seal.hidden = !want;
    if (want) { seal.classList.remove("hit"); void seal.offsetWidth; seal.classList.add("hit"); }
    button.setAttribute("aria-pressed", String(want));
    button.lastChild.textContent = want ? "已收藏" : "收藏";
    tell(want ? "feed_keep" : "feed_unkeep", { card_id: idOf(card) });
  };

  // ---- One card ----
  const picture = (card, eager) => {
    const art = el("div", { className: "art" });
    if (card.post) { art.append(el("div", { className: "live", role: "img", ariaLabel: card.line })); }
    else art.append(load(el("img", { alt: `${card.line}（${card.by}）`, width: 720, height: 900, decoding: "async", loading: eager ? "eager" : "lazy", draggable: false }), card.img));
    art.append(el("span", { className: "seal", hidden: !mind.kept.includes(card.id), textContent: "藏", ariaHidden: "true" }));
    return art;
  };
  const actions = (card, art) => {
    const keep = el("button", { type: "button", className: "keep" }, icon(ICON.seal), el("span", { textContent: mind.kept.includes(card.id) ? "已收藏" : "收藏" }));
    keep.setAttribute("aria-pressed", String(mind.kept.includes(card.id)));
    keep.onclick = () => stamp(card, art, keep);
    const mine = el("button", { type: "button", className: "main", textContent: "換成我的話" });
    mine.onclick = () => compose(card);
    const pass = el("button", { type: "button", ariaLabel: "分享" }, icon(ICON.share), el("span", { className: "word", textContent: "分享" }));
    pass.onclick = () => { tell("feed_share", { card_id: idOf(card) }); share(`${card.line}\n${card.by}`, card.post ? tagged(`/feed/?post=${card.post}`, "post") : tagged(`/wall/${card.id}/`, "card")); };
    if (card.post && card.state !== "shown") pass.hidden = true;
    let tapped = 0;
    art.addEventListener("click", (e) => {
      if (e.timeStamp - tapped < 320) stamp(card, art, keep, true);
      tapped = e.timeStamp;
    });
    const row = el("div", { className: "act" }, mine, keep, pass);
    if (card.post) {
      const more = el("button", { type: "button", ariaLabel: card.own ? "刪除這則投稿" : "檢舉這則投稿" }, icon(ICON.more), el("span", { className: "word", textContent: card.own ? "刪除" : "檢舉" }));
      more.onclick = () => (card.own ? askErase(card) : askReport(card));
      row.append(more);
    }
    return row;
  };
  const paint = (node, ground) => {
    node.style.setProperty("--c", ground);
    node.style.setProperty("--t", inkOn(ground));
    node.ground = ground;
  };
  const cardSlide = (card, first) => {
    const s = el("article", { className: "s" });
    paint(s, card.edge);
    s.card = card;
    const art = picture(card, true);
    const info = el("div", { className: "info" });
    if (first && card === today) info.append(el("p", { className: "day", textContent: `${now.getMonth() + 1} 月 ${now.getDate()} 日，今天這一張` }, el("span", { className: "cue", textContent: "往上滑，下一張" })));
    if (card.post && card.state !== "shown") info.append(el("p", { className: "day", textContent: card.state === "refused" ? "這則沒有通過審核，只有你看得到" : "審核中，現在只有你看得到" }));
    info.append(el("p", { className: "by", textContent: card.by }));
    if (card.post) {
      if (card.from) {
        const origin = el("button", { type: "button", className: "more", textContent: `改自「${card.from.line.replace(/\n/g, "")}」` });
        origin.onclick = () => open(null, card.from);
        info.append(origin);
      }
    } else info.append(el("p", { className: "mean", textContent: card.mean || card.line, lang: "zh-Hant" }));
    if (card.note) {
      const note = el("p", { className: "note", textContent: card.note });
      if (matchMedia("(min-width: 860px)").matches) info.append(note);
      else {
        const more = el("button", { type: "button", className: "more", textContent: "還有一段小故事" });
        more.onclick = () => { more.replaceWith(note); lean(card, 0.5); tell("feed_note", { card_id: card.id }); };
        info.append(more);
      }
    }
    info.append(actions(card, art));
    if (first) {
      if (matchMedia("(min-width: 860px)").matches) info.append(el("p", { className: "hint", textContent: "按 ↓ 看下一張，按 S 收藏" }));
    }
    s.append(art, info);
    s.setAttribute("aria-label", `${card.line}（${card.by}）`);
    return s;
  };

  // ---- 接下句 ----
  const quizSlide = (card) => {
    const [head, tail] = halves(card);
    const s = el("article", { className: "s quiz" });
    paint(s, card.edge);
    s.quiz = card;
    const others = verses.filter((c) => c !== card && halves(c)[1].length === tail.length && c.by !== card.by).sort(() => Math.random() - 0.5).slice(0, 2).map((c) => halves(c)[1]);
    const choices = [tail, ...others].sort(() => Math.random() - 0.5);
    const long = tail.length > 5 ? " long" : "";
    const blanks = [...tail].map(() => el("i"));
    const verse = el("p", { className: "verse" + long }, `${head}，`, el("br"), ...blanks);
    const opts = el("div", { className: "opts" });
    const box = el("div", { className: "q" }, el("h2", { textContent: "下一句是哪一句？" }), verse, opts);
    const answer = (picked, button) => {
      if (opts.done) return;
      opts.done = true;
      const right = picked === tail;
      for (const b of opts.children) if (b.textContent === tail) b.dataset.ok = "yes";
      if (!right) button.dataset.ok = "no";
      [...tail].forEach((ch, i) => setTimeout(() => { blanks[i].textContent = ch; blanks[i].className = "in"; }, calm ? 0 : 90 * i));
      tell("feed_quiz", { card_id: card.id, right });
      if (right) lean(card, 0.5);
      setTimeout(() => {
        const art = picture(card, true);
        const info = el("div", { className: "info" },
          el("p", { className: "day", textContent: right ? "接對了" : "差一點，原句是這一句" }),
          el("p", { className: "by", textContent: card.by }),
          el("p", { className: "mean", textContent: card.mean }));
        const row = actions(card, art);
        const ask = el("button", { type: "button", className: "main", textContent: "拿去考朋友" });
        ask.onclick = () => { tell("feed_challenge", { card_id: card.id }); share(`「${head}，」下一句是什麼？`, tagged(`/feed/?q=${card.id}`, "quiz")); };
        row.replaceChild(ask, row.firstChild);
        info.append(row);
        s.className = "s";
        s.card = card;
        s.replaceChildren(art, info);
        if (s === current) play(s);
      }, calm ? 500 : 90 * tail.length + 900);
    };
    for (const c of choices) {
      const b = el("button", { type: "button", textContent: c });
      b.onclick = () => answer(c, b);
      opts.append(b);
    }
    s.append(box);
    s.setAttribute("aria-label", `接下句：${head}`);
    return s;
  };

  const endSlide = () => {
    const s = el("article", { className: "s quiz" });
    paint(s, "#e8291c");
    const n = topic ? cards.filter((c) => c.themes.includes(topic)).length : cards.length;
    const mine = el("button", { type: "button", className: "go main", textContent: "寫下你的一句" });
    mine.onclick = () => compose(byId.get(mind.kept[0]) || today);
    const again = el("button", { type: "button", className: "go", textContent: topic ? "看全部主題" : "再看一輪" });
    again.onclick = () => { mind.seen = []; remember(); open(null); };
    s.append(el("div", { className: "q" }, el("p", { className: "verse long", textContent: "輪到你了" }), el("div", { className: "after" }, el("p", { textContent: `${topic ? themes[topic] + "主題的 " : ""}${n} 張都看完了。` }), el("div", { className: "act" }, mine, again))));
    return s;
  };

  // ---- Endless feed ----
  let place = "all";
  let queue = [];
  const used = new Set();
  const line = () => { for (const c of crowd.list) if (!used.has(c.id) && (!topic || c.themes.includes(topic))) { used.add(c.id); queue.push(c); } };
  const more = () => gather().then(() => { const was = queue.length; line(); if (place === "crowd" && !ended && (queue.length > was || crowd.next === null || crowd.down) && feed.children.length < 3) grow(3); });
  const crowdEnd = () => {
    const s = el("article", { className: "s quiz" });
    paint(s, "#e8291c");
    const write = el("button", { type: "button", className: "go main", textContent: "寫下你的一句" });
    write.onclick = () => compose(byId.get(mind.kept.find((id) => !id.startsWith("p-"))) || today);
    const empty = !crowd.list.length;
    s.append(el("div", { className: "q" }, el("p", { className: "verse long", textContent: crowd.down ? "暫時讀不到" : empty ? "第一句等你寫" : "輪到你了" }), el("div", { className: "after" }, el("p", { textContent: crowd.down ? "大家的投稿現在讀不到。你可以晚點再來。" : empty ? "還沒有人投稿。挑一張喜歡的，換成你的話。" : "大家的投稿都看完了。" }), el("div", { className: "act" }, write))));
    return s;
  };
  let ended = false;
  let turns = 0;
  const grow = (n = 3) => {
    while (n-- && !ended) {
      turns += 1;
      if (turns % 6 === 4) {
        const pool = left.filter(halves);
        const v = pool[Math.floor(Math.random() * pool.length)];
        if (v) { take(v); add(quizSlide(v)); continue; }
      }
      if (place === "crowd") {
        const post = queue.shift();
        if (post) { add(cardSlide(post)); if (queue.length < 3) more(); continue; }
        if (crowd.next && !crowd.down) { more(); return; }
        ended = true; add(crowdEnd()); continue;
      }
      if (turns % 5 === 3 && queue.length) { add(cardSlide(queue.shift())); if (queue.length < 3) more(); continue; }
      const card = take();
      if (card) add(cardSlide(card));
      else { ended = true; add(endSlide()); }
    }
  };
  let current = null;
  let since = 0;
  let playing = null;
  const rest = () => {
    if (!playing) return;
    if (playing.poster) halt(playing);
    else { playing.pause(); playing.classList.remove("on"); }
    playing = null;
  };
  const play = (s) => {
    rest();
    if (s?.card?.post) {
      const box = $(".live", s);
      if (!box.poster) return show(box, asPost(s.card)).then((p) => p && s === current && play(s));
      if (calm || saver || !box.poster.moves) return;
      playing = box;
      return run(box);
    }
    if (!s?.card?.clip || calm || saver) return;
    const art = $(".art", s);
    let v = $("video", art);
    if (!v) {
      v = el("video", { muted: true, playsInline: true, loop: !s.card.once, preload: "auto", tabIndex: -1, ariaHidden: "true" });
      load(v, s.card.clip);
      v.disableRemotePlayback = true;
      $("img", art).after(v);
    }
    playing = v;
    if (v.readyState) v.currentTime = 0;
    else if (!v.src) return v.addEventListener("loadeddata", () => s === current && play(s), { once: true });
    v.play().then(() => playing === v && v.classList.add("on")).catch(() => {});
  };
  const enter = (s) => {
    if (s === current) return;
    if (current?.card) {
      const spent = (performance.now() - since) / 1000;
      if (spent > 7) lean(current.card, 0.5);
      if (spent < 1.2) lean(current.card, -0.25);
    }
    current = s;
    since = performance.now();
    wear(s.ground);
    play(s);
    if (s.card) {
      if (!s.card.post && !mind.seen.includes(s.card.id)) { mind.seen.push(s.card.id); remember(); }
      if (view === "you" || view === "crowd") address(s.card.post ? (s.card.state === "shown" ? `?post=${s.card.post}` : location.pathname) : `?${topic ? `topic=${topic}&` : ""}card=${s.card.id}`);
      tell("feed_view", { card_id: idOf(s.card), kind: s.card.post ? "post" : "card" });
    }
    const at = [...feed.children].indexOf(s);
    // Phones allow only so many canvases and players, so the far ones are let go.
    [...feed.children].forEach((other, i) => {
      const far = Math.abs(i - at) > 2;
      const box = $(".live", other), video = $("video", other);
      if (box && far) { box.replaceChildren(); box.poster = null; }
      if (box && !far && !box.poster) show(box, asPost(other.card));
      if (video && far) video.remove();
    });
    if (at > 0) for (const cue of feed.querySelectorAll(".cue")) cue.hidden = true;
    if (feed.children.length - at < 4) grow();
  };
  const watch = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) enter(e.target);
  }, { threshold: 0.6 });
  const add = (s) => { feed.append(s); watch.observe(s); };

  // ---- Views ----
  let view = "you";
  const tabs = [...document.querySelectorAll("[data-tab]")];
  const mark = (name) => { view = name; for (const t of tabs) t.setAttribute("aria-current", String(t.dataset.tab === name)); };
  const clear = () => { rest(); watch.disconnect(); feed.replaceChildren(); current = null; ended = false; turns = 0; place = "all"; queue = []; used.clear(); last = null; count = 0; scrollTo(0, 0); };
  const open = (theme, first) => {
    mark("you");
    clear();
    topic = theme;
    tabs[0].textContent = theme ? themes[theme] : "為你";
    refill();
    const start = first || (theme ? null : today);
    const card = first?.post ? first : take(start);
    used.add(card.id);
    line();
    add(cardSlide(card, true));
    turns = 1;
    grow(3);
  };
  const showCrowd = (first) => {
    clear();
    mark("crowd");
    topic = null;
    tabs[0].textContent = "為你";
    place = "crowd";
    const own = Object.values(mind.mine).map(adopt).filter((c) => c && c.state !== "shown");
    for (const c of first ? [first, ...own] : own) if (!used.has(c.id)) { used.add(c.id); queue.push(c); }
    line();
    if (queue.length) grow(3); else more();
  };
  const plain = (title, text, list) => {
    clear();
    wear("#ede5d4");
    address(location.pathname);
    feed.append(el("section", { className: "page" }, el("div", {}, el("h1", { textContent: title }), el("p", { textContent: text }), list)));
  };
  const showTopics = () => {
    mark("topics");
    const list = el("ul", { className: "grid" });
    const shown = new Set();
    for (const [slug, name] of Object.entries(themes)) {
      const mine = cards.filter((c) => c.themes.includes(slug));
      const face = mine.find((c) => !shown.has(c.id)) || mine[0];
      shown.add(face.id);
      const b = el("button", { type: "button" }, load(el("img", { alt: "", loading: "lazy" }), face.small), el("b", { textContent: `${name}，${mine.length} 張` }));
      b.onclick = () => { mind.taste[slug] = (mind.taste[slug] || 0) + 0.5; remember(); open(slug); };
      list.append(el("li", {}, b));
    }
    plain("今天想看什麼", "選一個主題，只看這一類。", list);
  };
  const liveBox = (id) => { const box = el("div", { className: "live" }); box.dataset.id = id; return box; };
  const showKept = () => {
    mark("kept");
    const list = el("ul", { className: "grid" });
    for (const id of mind.kept) {
      const card = byId.get(id);
      if (!card) continue;
      const b = el("button", { type: "button", ariaLabel: card.line }, card.post ? liveBox(id) : load(el("img", { alt: "", loading: "lazy" }), card.small), el("span", { className: "seal", textContent: "藏", ariaHidden: "true" }));
      b.onclick = () => open(null, card);
      list.append(el("li", {}, b));
    }
    if (mind.kept.length) {
      plain("我的收藏", "收藏只存在這個瀏覽器裡。「為你」也只在這裡計算，不會送出去。", list);
      for (const id of mind.kept) if (byId.get(id)?.post) show($(`[data-id="${id}"]`, list), asPost(byId.get(id)));
      return;
    }
    const back = el("button", { type: "button", className: "go main", textContent: "去找第一張" });
    back.style.cssText = "--t:#211f1a;--c:#fbf6ea";
    back.onclick = () => open(null);
    plain("還沒有收藏", "看到喜歡的，連點兩下，就會蓋上你的收藏章。", back);
  };
  tabs[0].onclick = () => open(null);
  tabs[1].onclick = () => showCrowd();
  tabs[2].onclick = showTopics;
  tabs[3].onclick = showKept;

  // ---- 換成我的話 ----
  const sheet = $("#compose");
  const mine = $("#mine");
  const face = $(".try");
  const penname = $("#penname");
  const agree = $("#agree");
  const send = $("#send");
  const trouble = $("#trouble");
  let model = null;
  let cut = 0;
  let drawing;
  const shuffle = () => { cut = Math.floor(Math.random() * 10000); };
  $("#again").onclick = () => { shuffle(); draw(); };
  const draw = () => {
    const text = mine.value.trim() || model.line;
    clearTimeout(drawing);
    drawing = setTimeout(() => sheet.open && show(face, { text, name: penname.value.trim(), look: model.look, cut }).then((p) => p && !calm && run(face)), face.poster ? 160 : 0);
    send.disabled = !mine.value.trim() || !agree.checked;
    const by = mine.value.trim() ? "" : `&by=${encodeURIComponent(model.by)}`;
    $("#finish").href = `/studio/#say=${encodeURIComponent(text)}${by}&${model.look}&from=feed`;
  };
  const compose = (card) => {
    model = card.post ? card.from || today : card;
    shuffle();
    mine.value = "";
    trouble.textContent = "";
    agree.checked = false;
    rest();
    sheet.showModal();
    draw();
    mine.focus();
    tell("feed_remix_open", { card_id: model.id });
  };
  const WRONG = {
    too_short: "再多寫一點，至少兩個字。", too_long: "太長了，最多 60 個字、4 行。", name_too_long: "筆名最多 12 個字。", no_words: "請寫一句話。",
    link: "投稿不能放網址。", contact: "投稿不能放電話、信箱或帳號。", repeated: "同一個字重複太多次了。", agree: "請先勾選同意。",
    slow_down: "今天的投稿次數用完了，明天再來。", full: "現在收不下新的投稿，請晚點再來。", blocked: "這個瀏覽器不能再投稿。",
  };
  send.onclick = async () => {
    send.disabled = true;
    trouble.textContent = "";
    try {
      const made = await call("/posts", { method: "POST", key: secret(), data: { text: mine.value, name: penname.value, card: model.id, look: model.look, cut, agree: agree.checked } });
      mind.mine[made.id] = { id: made.id, text: made.text, name: made.name, card: made.card, payload: made.payload, state: made.state };
      remember();
      tell("feed_post", { card_id: model.id });
      sheet.close();
      showCrowd(adopt(mind.mine[made.id]));
      say("收到了，審核通過就會公開");
    } catch (e) {
      trouble.textContent = WRONG[e.code] || "沒有送出去，你的字還在。請再試一次。";
      send.disabled = false;
    }
  };
  agree.addEventListener("change", draw);

  // ---- 檢舉與刪除 ----
  const ask = $("#ask");
  const question = (title, text, options, act) => {
    $("h2", ask).textContent = title;
    $(".why", ask).textContent = text;
    $(".pick", ask).replaceChildren(...options.map(([value, label]) => {
      const b = el("button", { type: "button", className: "go", textContent: label });
      b.onclick = async () => {
        for (const x of $(".pick", ask).children) x.disabled = true;
        try { await act(value); ask.close(); } catch { $(".why", ask).textContent = "沒有成功，請再試一次。"; for (const x of $(".pick", ask).children) x.disabled = false; }
      };
      return b;
    }));
    rest();
    ask.showModal();
  };
  const drop = (card) => {
    crowd.list = crowd.list.filter((c) => c !== card);
    mind.kept = mind.kept.filter((id) => id !== card.id);
    delete mind.saved[card.post];
    delete mind.mine[card.post];
    remember();
    const s = [...feed.children].find((x) => x.card === card);
    const next = s?.nextElementSibling;
    if (next) next.scrollIntoView({ behavior: "instant" });
    s?.remove();
    if (!feed.children.length) showCrowd();
  };
  function askReport(card) {
    question("檢舉這則投稿", "你不會再看到它。選一個原因，我們會重新審核。", [["abuse", "仇恨或攻擊"], ["sexual", "色情"], ["violence", "暴力或自傷"], ["private", "公開了別人的個資"], ["copyright", "侵害著作權"], ["spam", "廣告"], ["other", "其他"]], async (why) => {
      await call(`/posts/${card.post}/report`, { method: "POST", data: { why } }).catch((e) => { if (e.code !== "gone") throw e; });
      mind.hidden.push(card.post);
      drop(card);
      say("謝謝，我們會重新審核");
    });
  }
  function askErase(card) {
    question("刪除這則投稿？", "刪除後不能復原。公開的那一份也會一起消失。", [["yes", "刪除"]], async () => {
      await call(`/posts/${card.post}`, { method: "DELETE", key: secret() }).catch((e) => { if (e.code !== "not_found") throw e; });
      drop(card);
      say("已經刪除");
    });
  }
  ask.addEventListener("click", (e) => { if (e.target === ask) ask.close(); });
  ask.addEventListener("close", () => current && play(current));
  mine.addEventListener("input", draw);
  $("#finish").addEventListener("click", () => tell("studio_open", { from: "feed", card_id: model.id }));
  sheet.addEventListener("click", (e) => { if (e.target === sheet) sheet.close(); });
  penname.addEventListener("input", draw);
  sheet.addEventListener("close", () => { halt(face); if (current) play(current); });

  // ---- Keys ----
  addEventListener("keydown", (e) => {
    if (sheet.open || ask.open || e.metaKey || e.ctrlKey || e.altKey || !["you", "crowd"].includes(view)) return;
    const step = { ArrowDown: 1, j: 1, ArrowUp: -1, k: -1 }[e.key];
    if (step) {
      const next = feed.children[[...feed.children].indexOf(current) + step];
      if (next) { e.preventDefault(); next.scrollIntoView({ behavior: calm ? "instant" : "smooth" }); }
    }
    if (e.key === "s" || e.key === "S") $(".keep", current)?.click();
  });
  document.addEventListener("visibilitychange", () => (document.hidden ? rest() : current && play(current)));

  // ---- Start: a shared question, a shared card, a topic, or today's card ----
  const asked = byId.get(query.get("q"));
  if (asked && halves(asked)) {
    clear();
    refill();
    take(asked);
    add(quizSlide(asked));
    turns = 1;
    grow(3);
  } else if (/^\w{8}$/.test(query.get("post") || "")) {
    const id = query.get("post");
    const got = await call(`/posts/${id}`, { key: mind.mine[id] && secret() }).then(adopt).catch(() => null);
    open(null, got);
    if (!got) say("這則投稿已經不在了");
  } else open(themes[query.get("topic")] ? query.get("topic") : null, byId.get(query.get("card")));
  more();
  // What its writer has deleted leaves this browser too.
  for (const post of Object.values(mind.saved).slice(0, 20)) call(`/posts/${post.id}`).catch((e) => {
    if (e.code !== "gone") return;
    delete mind.saved[post.id];
    mind.kept = mind.kept.filter((id) => id !== `p-${post.id}`);
    remember();
  });
  // Has a waiting post been decided since the last visit?
  for (const post of Object.values(mind.mine)) if (post.state === "waiting") call(`/posts/${post.id}`, { key: secret() }).then((now) => { post.state = now.state; if (now.state === "shown") say("你的投稿公開了"); remember(); adopt(post); }).catch((e) => { if (e.code === "gone" || e.code === "not_found") { post.state = "refused"; remember(); adopt(post); } });
})();
