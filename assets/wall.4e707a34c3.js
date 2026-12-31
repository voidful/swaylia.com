// 作品牆: swipe the deck, turn a card over, hand it on.
(() => {
  const tell = (name, params) => {
    if (window.gtag) window.gtag("event", name, params);
  };
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const turn = (slot, button, to) => {
    const card = slot.querySelector(".postcard");
    const turned = card.classList.toggle("turned", to);
    if (button) button.setAttribute("aria-pressed", String(turned));
    if (turned) tell("postcard_turn", { card_id: slot.id || slot.parentElement.id });
    return turned;
  };

  // On a phone the share sheet can put the picture in Photos or straight into a
  // story; elsewhere the link downloads it.
  const save = (link) => link.addEventListener("click", async (event) => {
    tell("postcard_save", { card_id: link.download.replace(/^swaylia-|\.jpg$/g, "") });
    if (!navigator.canShare || !matchMedia("(pointer: coarse)").matches) return;
    if (!navigator.canShare({ files: [new File([], "card.jpg", { type: "image/jpeg" })] })) return;
    event.preventDefault();
    try {
      const picture = await (await fetch(link.href)).blob();
      await navigator.share({ files: [new File([picture], link.download, { type: "image/jpeg" })] });
    } catch (error) {
      if (error.name !== "AbortError") location.href = link.href;
    }
  });
  for (const link of document.querySelectorAll("a[data-save]")) save(link);

  // ---- Motion ----
  // The card in view plays its clip on top of its picture. Nothing is fetched
  // until then, and only one card moves at a time.
  const still = calm || (navigator.connection && navigator.connection.saveData);
  let playing = null;
  const rest = () => {
    if (!playing) return;
    playing.pause();
    playing.classList.remove("playing");
    playing = null;
  };
  const play = (slot) => {
    if (still || !slot.dataset.clip) return rest();
    let video = slot.querySelector(".front video");
    if (video && video === playing) return;
    rest();
    if (!video) {
      video = document.createElement("video");
      video.muted = true;
      video.playsInline = true;
      video.disableRemotePlayback = true;
      video.loop = !("once" in slot.dataset);
      video.tabIndex = -1;
      video.setAttribute("aria-hidden", "true");
      video.src = slot.dataset.clip;
      slot.querySelector(".front").append(video);
    }
    playing = video;
    video.currentTime = 0;
    video.play().then(() => { if (playing === video) video.classList.add("playing"); }).catch(() => {});
  };
  const whileSeen = (element, seen) => {
    new IntersectionObserver(([entry]) => seen(entry.isIntersecting), { threshold: 0.4 }).observe(element);
  };

  // ---- One postcard's own page ----
  const art = document.querySelector(".one-art");
  if (art) {
    const slot = art.querySelector(".slot");
    const button = art.querySelector("[data-flip]");
    whileSeen(slot, (seen) => (seen ? play(slot) : rest()));
    button.hidden = false;
    button.addEventListener("click", () => turn(slot, button));
    let from = null;
    art.addEventListener("pointerdown", (event) => { from = { x: event.clientX, y: event.clientY }; });
    slot.addEventListener("click", (event) => {
      if (event.target.closest("a")) return;
      const moved = from ? Math.hypot(event.clientX - from.x, event.clientY - from.y) : 0;
      if (moved < 8) turn(slot, button);
    });
    const go = (way) => document.querySelector(`.steps-bar a[rel="${way}"]`).click();
    slot.addEventListener("pointerup", (event) => {
      if (!from || event.pointerType === "mouse") return;
      const x = event.clientX - from.x;
      if (Math.abs(x) > 56 && Math.abs(x) > 2 * Math.abs(event.clientY - from.y)) go(x < 0 ? "next" : "prev");
    });
    document.addEventListener("keydown", (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === "ArrowRight") go("next");
      if (event.key === "ArrowLeft") go("prev");
    });
  }

  // On a phone the row of themes opens with this page's theme in view.
  const theme = document.querySelector(".themes [aria-current]");
  if (theme) {
    const row = theme.closest("ul");
    const [at, box] = [theme.getBoundingClientRect(), row.getBoundingClientRect()];
    if (at.right > box.right) row.scrollLeft += at.left - box.left - (box.width - at.width) / 2;
  }

  // ---- The deck ----
  const deck = document.querySelector(".deck");
  if (!deck) return;
  const table = document.querySelector(".table");
  const bar = document.querySelector(".deck-bar");
  const slots = [...deck.querySelectorAll(".slot")];
  const flip = bar.querySelector("[data-flip]");
  const saver = bar.querySelector("[data-save]");
  const sharer = bar.querySelector("[data-share-card]");
  const count = bar.querySelector(".count b");
  const maker = bar.querySelector("[data-make]");
  const steps = [...bar.querySelectorAll(".step")];
  let current = -1;
  bar.hidden = false;

  const stride = () => (slots.length > 1 ? slots[1].offsetLeft - slots[0].offsetLeft : deck.clientWidth);
  const nearest = () => Math.max(0, Math.min(slots.length - 1, Math.round(deck.scrollLeft / stride())));
  const show = (index, smooth = true) => {
    const at = Math.max(0, Math.min(slots.length - 1, index));
    deck.scrollTo({ left: at * stride(), behavior: smooth && !calm ? "smooth" : "instant" });
  };

  // The browser fetches lazy pictures in a sideways list only once they show.
  const ready = (index) => {
    for (const slot of slots.slice(Math.max(0, index - 2), index + 4)) {
      for (const image of slot.querySelectorAll('img[loading="lazy"]')) image.loading = "eager";
    }
  };

  const settle = () => {
    const index = nearest();
    if (index === current) return;
    if (slots[current]) {
      turn(slots[current], null, false);
      slots[current].querySelector(".front").tabIndex = -1;
    }
    current = index;
    const slot = slots[index];
    ready(index);
    slot.querySelector(".front").tabIndex = 0;
    table.style.backgroundColor = slot.dataset.tint;
    flip.setAttribute("aria-pressed", "false");
    count.textContent = index + 1;
    saver.href = slot.dataset.image;
    saver.download = `swaylia-${slot.id}.jpg`;
    if (maker) {
      const words = slot.querySelector(".back .line").textContent;
      maker.href = `/studio/#say=${encodeURIComponent(words)}&by=${encodeURIComponent(slot.dataset.by)}&${slot.dataset.look}&from=wall`;
      maker.dataset.make = slot.id;
    }
    steps[0].disabled = index === 0;
    steps[1].disabled = index === slots.length - 1;
  };

  // Remember the card in the address, so coming back or sharing it lands there.
  let resting = 0;
  let arriving = false;
  let seen = false;
  let stopped = 0;
  const move = () => (seen ? play(slots[current]) : rest());
  whileSeen(deck, (now) => { seen = now; move(); });
  deck.addEventListener("scroll", () => {
    settle();
    clearTimeout(stopped);
    stopped = setTimeout(move, 150);
    clearTimeout(resting);
    resting = setTimeout(() => {
      if (!arriving) history.replaceState(null, "", `#${slots[current].id}`);
      arriving = false;
    }, 400);
  }, { passive: true });

  for (const slot of slots) slot.querySelector(".front").tabIndex = -1;
  const linked = slots.findIndex((slot) => slot.id === location.hash.slice(1));
  if (linked > 0) {
    arriving = true;
    show(linked, false);
  }
  settle();
  addEventListener("hashchange", () => {
    const index = slots.findIndex((slot) => slot.id === location.hash.slice(1));
    if (index >= 0) show(index);
  });
  addEventListener("resize", () => show(current, false));

  // Drag with a mouse the way a finger swipes.
  let drag = null;
  deck.addEventListener("dragstart", (event) => event.preventDefault());
  let dragged = false;
  deck.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "mouse" || event.button) return;
    drag = { x: event.clientX, left: deck.scrollLeft, last: event.clientX, time: event.timeStamp, speed: 0, far: false };
  });
  addEventListener("pointermove", (event) => {
    if (!drag) return;
    const dx = event.clientX - drag.x;
    if (!drag.far && Math.abs(dx) < 6) return;
    drag.far = true;
    deck.classList.add("dragging");
    drag.speed = (event.clientX - drag.last) / Math.max(1, event.timeStamp - drag.time);
    drag.last = event.clientX;
    drag.time = event.timeStamp;
    deck.scrollLeft = drag.left - dx;
  });
  addEventListener("pointerup", () => {
    if (!drag) return;
    const { far, speed, left } = drag;
    drag = null;
    if (!far) return;
    const start = Math.round(left / stride());
    const flung = Math.abs(speed) > 0.35 ? start - Math.sign(speed) : nearest();
    show(flung === start ? nearest() : flung);
    // Snapping would jump there at once; let the glide finish first.
    setTimeout(() => deck.classList.remove("dragging"), calm ? 0 : 480);
    dragged = true;
    setTimeout(() => (dragged = false), 50);
  });

  // A tap turns the middle card; a tap on a neighbour brings it to the middle.
  // Opening a card in a new tab, or with the keyboard, still goes to its page.
  deck.addEventListener("click", (event) => {
    if (dragged) return void event.preventDefault();
    const slot = event.target.closest(".slot");
    if (!slot || event.metaKey || event.ctrlKey || event.shiftKey || event.detail === 0) return;
    if (event.target.closest(".back a")) return;
    event.preventDefault();
    const index = slots.indexOf(slot);
    if (index === current) turn(slot, flip);
    else show(index);
  });

  flip.addEventListener("click", () => turn(slots[current], flip));
  for (const step of steps) step.addEventListener("click", () => show(current + Number(step.dataset.step)));
  deck.addEventListener("keydown", (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === "ArrowRight") show(current + 1);
    else if (event.key === "ArrowLeft") show(current - 1);
    else if (event.key === "Home") show(0);
    else if (event.key === "End") show(slots.length - 1);
    else if (event.key === " " && event.target === deck) turn(slots[current], flip);
    else return;
    event.preventDefault();
  });

  const label = sharer.querySelector("span");
  const words = label.textContent;
  sharer.addEventListener("click", async () => {
    const slot = slots[current];
    const url = slot.querySelector(".front").href;
    tell("postcard_share", { card_id: slot.id });
    try {
      if (navigator.share) return void (await navigator.share({ url, title: slot.dataset.title }));
      await navigator.clipboard.writeText(url);
      label.textContent = sharer.dataset.copied;
      setTimeout(() => (label.textContent = words), 2000);
    } catch (_) { /* closed without sharing */ }
  });
})();
