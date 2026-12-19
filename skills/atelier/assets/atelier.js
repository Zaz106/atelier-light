// Atelier behaviours: swipe rows (dots, drag, arrows, progress, focus), tabs, mute toggles,
// mobile menu, reveal on scroll. No dependencies.
// Load with <script src="atelier.js" defer></script>. Each part is opt-in by data attribute.
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Swipe rows: [data-swipe] with a sibling [data-dots].
  document.querySelectorAll("[data-swipe]").forEach((row) => {
    const dots = row.parentElement.querySelector("[data-dots]");
    if (!dots) return;
    const cards = [...row.children];
    dots.setAttribute("role", "group");
    dots.setAttribute("aria-label", "Choose slide");
    const btns = cards.map((card, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.setAttribute("aria-label", `Slide ${i + 1} of ${cards.length}`);
      b.addEventListener("click", () => card.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest", inline: i === 0 ? "start" : i === cards.length - 1 ? "end" : "center" }));
      dots.append(b);
      return b;
    });
    const set = (i) => btns.forEach((b, k) => b.setAttribute("aria-current", String(k === i)));
    set(0);
    let t;
    row.addEventListener("scroll", () => {
      cancelAnimationFrame(t);
      t = requestAnimationFrame(() => {
        const mid = row.getBoundingClientRect().left + row.clientWidth / 2;
        let best = 0, d = Infinity;
        cards.forEach((c, k) => { const r = c.getBoundingClientRect(); const x = Math.abs(r.left + r.width / 2 - mid); if (x < d) { d = x; best = k; } });
        if (row.scrollLeft < 4) best = 0;
        if (row.scrollLeft + row.clientWidth >= row.scrollWidth - 4) best = cards.length - 1;
        set(best);
      });
    }, { passive: true });
  });

  // Drag to scroll with a mouse ([data-drag]), arrows ([data-prev]/[data-next] in the same .swipeWrap),
  // and arrow keys when the track has focus. Touch keeps native swiping.
  document.querySelectorAll("[data-swipe]").forEach((row) => {
    const wrap = row.closest(".swipeWrap") || row.parentElement;
    const prev = wrap.querySelector("[data-prev]"), next = wrap.querySelector("[data-next]");
    const step = () => (row.children[0]?.getBoundingClientRect().width || row.clientWidth * 0.8) + parseFloat(getComputedStyle(row).columnGap || 0);
    const go = (dir) => row.scrollBy({ left: dir * step(), behavior: reduce ? "auto" : "smooth" });
    const sync = () => {
      const max = row.scrollWidth - row.clientWidth - 2;
      if (prev) prev.disabled = row.scrollLeft <= 2;
      if (next) next.disabled = row.scrollLeft >= max;
    };
    prev?.addEventListener("click", () => go(-1));
    next?.addEventListener("click", () => go(1));
    row.addEventListener("scroll", sync, { passive: true });
    addEventListener("resize", sync);
    sync();
    if (!row.hasAttribute("tabindex")) row.tabIndex = 0;
    row.addEventListener("keydown", (e) => { if (e.key === "ArrowRight") { e.preventDefault(); go(1); } if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); } });
    if (!row.hasAttribute("data-drag")) return;
    let x0 = 0, s0 = 0, moved = false, id = null;
    row.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      id = e.pointerId; x0 = e.clientX; s0 = row.scrollLeft; moved = false;
    });
    row.addEventListener("pointermove", (e) => {
      if (e.pointerId !== id) return;
      const dx = e.clientX - x0;
      if (!moved && Math.abs(dx) > 4) { moved = true; row.classList.add("isDragging"); row.setPointerCapture(id); }
      if (moved) row.scrollLeft = s0 - dx;
    });
    const end = (e) => {
      if (e.pointerId !== id) return;
      id = null;
      if (!moved) return;
      row.classList.remove("isDragging");
      // Snap to the nearest card after the drag (scroll-snap is off while dragging).
      const cards = [...row.children], left = row.getBoundingClientRect().left + parseFloat(getComputedStyle(row).scrollPaddingLeft || 0);
      const near = cards.reduce((a, c) => (Math.abs(c.getBoundingClientRect().left - left) < Math.abs(a.getBoundingClientRect().left - left) ? c : a), cards[0]);
      const d = near.getBoundingClientRect().left - left;
      if (Math.abs(d) >= 1) row.scrollTo({ left: Math.round(row.scrollLeft + d), behavior: reduce ? "auto" : "smooth" });
    };
    row.addEventListener("pointerup", end);
    row.addEventListener("pointercancel", end);
    // A drag must not click the card link underneath.
    row.addEventListener("click", (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
  });

  // Progress line: [data-progress] in the .swipeWrap gets --progress (0-1) and --visible (share shown).
  document.querySelectorAll("[data-swipe]").forEach((row) => {
    const bar = (row.closest(".swipeWrap") || row.parentElement).querySelector("[data-progress]");
    if (!bar) return;
    const set = () => {
      const max = row.scrollWidth - row.clientWidth;
      bar.style.setProperty("--visible", String(Math.min(1, row.clientWidth / row.scrollWidth)));
      bar.style.setProperty("--progress", String(max > 0 ? row.scrollLeft / max : 0));
    };
    row.addEventListener("scroll", set, { passive: true });
    addEventListener("resize", set);
    set();
  });

  // Focus carousel: [data-swipe][data-focus] marks the card nearest the centre .isActive
  // (aria-current="true"); clicking a side card brings it to the centre. Start with data-start="n".
  document.querySelectorAll("[data-swipe][data-focus]").forEach((row) => {
    const cards = [...row.children];
    // Absolute, rounded target: a sub-pixel scrollBy makes mandatory snap jump to the next card.
    const centre = (c, smooth) => {
      const d = c.getBoundingClientRect().left + c.offsetWidth / 2 - (row.getBoundingClientRect().left + row.clientWidth / 2);
      if (Math.abs(d) >= 1) row.scrollTo({ left: Math.round(row.scrollLeft + d), behavior: smooth && !reduce ? "smooth" : "auto" });
    };
    let active = -1, t;
    const pick = () => {
      const mid = row.getBoundingClientRect().left + row.clientWidth / 2;
      let best = 0, d = Infinity;
      cards.forEach((c, k) => { const r = c.getBoundingClientRect(); const x = Math.abs(r.left + r.width / 2 - mid); if (x < d) { d = x; best = k; } });
      if (best === active) return;
      active = best;
      cards.forEach((c, k) => { c.classList.toggle("isActive", k === best); c.setAttribute("aria-current", String(k === best)); });
      row.dispatchEvent(new CustomEvent("focuschange", { detail: { index: best } }));
    };
    row.addEventListener("scroll", () => { cancelAnimationFrame(t); t = requestAnimationFrame(pick); }, { passive: true });
    row.addEventListener("click", (e) => {
      const c = e.target.closest("[data-swipe] > *");
      if (c && !c.classList.contains("isActive")) { e.preventDefault(); user = true; want = cards.indexOf(c); centre(c, true); }
    });
    // "want" is the card that should be centred: data-start until the user moves the row.
    // Layout changes (fonts, images, rotation, the mobile viewport settling) re-centre it.
    let want = Math.min(cards.length - 1, +row.dataset.start || 0), user = false;
    const mark = () => { user = true; };
    ["pointerdown", "wheel", "keydown", "touchstart"].forEach((t) => row.addEventListener(t, mark, { passive: true }));
    (row.closest(".swipeWrap") || row.parentElement).querySelectorAll("[data-prev], [data-next], [data-dots]").forEach((b) => b.addEventListener("click", mark));
    row.addEventListener("focuschange", (e) => { if (user) want = e.detail.index; });
    const settle = () => { centre(cards[want], false); pick(); };
    requestAnimationFrame(settle);
    let w = 0;
    new ResizeObserver(() => { if (row.clientWidth !== w) { w = row.clientWidth; requestAnimationFrame(settle); } }).observe(row);
    addEventListener("load", settle, { once: true });
  });

  // Tabs: [data-tabs] holds [role=tab] buttons (aria-controls -> [role=tabpanel]). Optional:
  // [data-tab-prev]/[data-tab-next] step through, [data-tab-label] shows the current tab's name,
  // [data-tab-media] > * show the matching picture (.isActive). Arrow keys move along the tablist.
  document.querySelectorAll("[data-tabs]").forEach((box) => {
    const tabs = [...box.querySelectorAll('[role="tab"]')];
    const label = box.querySelector("[data-tab-label]");
    const media = box.querySelector("[data-tab-media]");
    let cur = Math.max(0, tabs.findIndex((t) => t.getAttribute("aria-selected") === "true"));
    const select = (i, focus) => {
      cur = (i + tabs.length) % tabs.length;
      tabs.forEach((t, k) => {
        const on = k === cur;
        t.setAttribute("aria-selected", String(on));
        t.tabIndex = on ? 0 : -1;
        document.getElementById(t.getAttribute("aria-controls"))?.toggleAttribute("hidden", !on);
      });
      if (label) label.textContent = tabs[cur].dataset.label || tabs[cur].textContent.trim();
      if (media) [...media.children].forEach((m, k) => m.classList.toggle("isActive", k === cur));
      if (focus) tabs[cur].focus();
    };
    tabs.forEach((t, k) => {
      t.addEventListener("click", () => select(k));
      t.addEventListener("keydown", (e) => {
        const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (d) { e.preventDefault(); select(cur + d, true); }
      });
    });
    box.querySelector("[data-tab-prev]")?.addEventListener("click", () => select(cur - 1));
    box.querySelector("[data-tab-next]")?.addEventListener("click", () => select(cur + 1));
    select(cur);
  });

  // Mute toggle for autoplaying video cards: button[data-mute] beside a <video muted>.
  document.querySelectorAll("button[data-mute]").forEach((b) => {
    const v = b.parentElement.querySelector("video");
    if (!v) { b.hidden = true; return; }
    b.setAttribute("aria-pressed", "true");
    b.addEventListener("click", () => { v.muted = !v.muted; b.setAttribute("aria-pressed", String(v.muted)); });
  });

  // Menu: header button[aria-controls][aria-expanded] toggles the panel; Escape and links close it.
  document.querySelectorAll("button[data-menu][aria-controls]").forEach((btn) => {
    const panel = document.getElementById(btn.getAttribute("aria-controls"));
    if (!panel) return;
    const toggle = (open) => {
      btn.setAttribute("aria-expanded", String(open));
      panel.toggleAttribute("data-open", open);
      document.documentElement.style.overflow = open ? "hidden" : "";
      if (open) panel.querySelector("a, button")?.focus();
    };
    btn.addEventListener("click", () => toggle(btn.getAttribute("aria-expanded") !== "true"));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && btn.getAttribute("aria-expanded") === "true") { toggle(false); btn.focus(); } });
    panel.addEventListener("click", (e) => { if (e.target.closest("a")) toggle(false); });
    matchMedia("(min-width: 1025px)").addEventListener("change", (m) => m.matches && toggle(false));
  });

  // Reveal: [data-reveal] fades up once when it enters. Stagger with style="--i:1".
  if (!reduce && "IntersectionObserver" in window) {
    document.documentElement.classList.add("reveal");
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("isIn"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -10% 0px" });
    document.querySelectorAll("[data-reveal]").forEach((el) => io.observe(el));
  }
})();
