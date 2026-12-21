// Atelier behaviours: swipe rows (dots, drag, arrows, progress, focus), infinite loops and
// marquees, vertical tickers, chat sequences, count-ups, scroll-scrubbed text, tabs (with
// autoplay), dropdowns, header states, mute toggles, mobile menu, reveal on scroll.
// No dependencies. references/behaviours.md says which cue in a still image calls for which.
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

  // ---- v2 behaviours --------------------------------------------------------------------
  // Shared: run cb while el is on screen (IntersectionObserver), and a pause control for
  // anything that moves on its own for more than 5s (WCAG 2.2.2). If the wrap has no
  // [data-motion-toggle], a visually hidden one is added that shows on keyboard focus.
  const onScreen = (el, cb, margin = "0px") => {
    if (!("IntersectionObserver" in window)) { cb(true); return; }
    new IntersectionObserver((es) => es.forEach((e) => cb(e.isIntersecting)), { rootMargin: margin }).observe(el);
  };
  const motionToggle = (el, setPaused) => {
    const wrap = el.closest("[data-motion-wrap], .swipeWrap, section") || el.parentElement;
    let b = wrap.querySelector("[data-motion-toggle]");
    if (!b) {
      b = document.createElement("button");
      b.type = "button";
      b.className = "motionToggle";
      b.setAttribute("data-motion-toggle", "");
      el.before(b);
    }
    if (!b.hasAttribute("aria-label") && !b.textContent.trim()) b.setAttribute("aria-label", "Pause motion");
    b.setAttribute("aria-pressed", "false");
    b.addEventListener("click", () => { const p = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", String(p)); setPaused(p); });
  };
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  const cloneOf = (n) => {
    const c = n.cloneNode(true);
    c.setAttribute("aria-hidden", "true");
    c.setAttribute("inert", "");
    c.removeAttribute("id");
    c.querySelectorAll("[id]").forEach((x) => x.removeAttribute("id"));
    c.dataset.clone = "";
    return c;
  };

  // Infinite loop: [data-loop] clips; its first child is the track; the track's children are
  // the items. Items are cloned until the track is seamless at any width.
  //   data-speed="32"      px per second of drift (0 = still). Negative drifts right.
  //   data-offset="0.5"    start shifted left by this many item widths (match the reference frame)
  //   data-center          rest with an item centred in the window (a centred slider); arrows, dots,
  //                        drag and resize keep it centred. Overrides data-offset.
  //   data-drag            mouse/touch drag with momentum (touch keeps vertical page scroll)
  //   data-snap            settle on an item edge after drag or arrows (sliders, not marquees)
  //   data-autoplay="5000" step one item every N ms (a paging slider, not a drift)
  //   [data-prev]/[data-next] in the same .swipeWrap step one item, forever, both ways
  //   [data-dots] in the same .swipeWrap: one dot per real item
  // Drift and autoplay pause on hover, focus, off screen, hidden tab and reduced motion.
  document.querySelectorAll("[data-loop]").forEach((vp) => {
    const track = vp.firstElementChild;
    if (!track) return;
    const wrap = vp.closest(".swipeWrap") || vp.parentElement;
    const items = [...track.children];
    const n = items.length;
    const speed0 = reduce ? 0 : parseFloat(vp.dataset.speed || "0");
    const autoplay = reduce ? 0 : parseInt(vp.dataset.autoplay || "0", 10);
    const snap = vp.hasAttribute("data-snap");
    let setW = 0, step = 0, base = 0, x = 0, v = 0, speed = speed0, hover = false, focus = false, paused = false, visible = true;
    let tween = null, drag = null, last = 0, sinceUser = 0;
    const measure = () => {
      track.querySelectorAll("[data-clone]").forEach((c) => c.remove());
      const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
      const w = items.reduce((a, it) => a + it.getBoundingClientRect().width, 0) + gap * n;
      setW = w;
      step = items[0].getBoundingClientRect().width + gap;
      base = vp.hasAttribute("data-center") ? -(vp.clientWidth - items[0].getBoundingClientRect().width) / 2 : parseFloat(vp.dataset.offset || "0") * step;
      const copies = Math.max(1, Math.ceil((vp.clientWidth + step) / Math.max(1, w)));
      for (let k = 0; k < copies; k++) items.forEach((it) => track.append(cloneOf(it)));
    };
    const mod = (a) => ((a % setW) + setW) % setW;
    const render = () => { track.style.transform = `translate3d(${-mod(x).toFixed(2)}px,0,0)`; dots(); };
    const dotsBox = wrap.querySelector("[data-dots]");
    let dotBtns = [];
    if (dotsBox) {
      dotsBox.setAttribute("role", "group");
      dotsBox.setAttribute("aria-label", "Choose slide");
      dotBtns = items.map((_, i) => {
        const b = document.createElement("button");
        b.type = "button";
        b.setAttribute("aria-label", `Slide ${i + 1} of ${n}`);
        b.addEventListener("click", () => { sinceUser = 0; const cur = Math.round((x - base) / step); const d = ((i - (((cur % n) + n) % n)) + n) % n; go((d > n / 2 ? d - n : d)); });
        dotsBox.append(b);
        return b;
      });
    }
    let lastDot = -1;
    function dots() {
      if (!dotBtns.length || !step) return;
      const i = ((Math.round((x - base) / step) % n) + n) % n;
      if (i === lastDot) return;
      lastDot = i;
      dotBtns.forEach((b, k) => b.setAttribute("aria-current", String(k === i)));
    }
    const to = (target, ms = 650) => { tween = { from: x, to: target, t0: performance.now(), ms: reduce ? 1 : ms }; wake(); };
    const go = (d) => { const b = tween ? tween.to : x; to(Math.round((b - base) / step) * step + base + d * step); };
    const settle = () => { if (snap && step) to(Math.round((x + v * 0.25 - base) / step) * step + base, 500); v = 0; };
    let raf = 0;
    const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
    function tick(now) {
      raf = 0;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      sinceUser += dt * 1000;
      const still = hover || focus || paused || !visible;
      speed += ((still ? 0 : speed0) - speed) * Math.min(1, dt * 4);
      if (tween) {
        const t = Math.min(1, (now - tween.t0) / tween.ms);
        x = tween.from + (tween.to - tween.from) * ease(t);
        if (t === 1) tween = null;
      } else if (!drag) {
        if (Math.abs(v) > 5) { x += v * dt; v *= Math.pow(0.04, dt); if (Math.abs(v) <= 5) settle(); }
        else x += speed * dt;
      }
      render();
      if (autoplay && !still && !drag && !tween && sinceUser > autoplay) { sinceUser = 0; go(speed0 < 0 ? -1 : 1); }
      if (tween || drag || Math.abs(v) > 5 || Math.abs(speed) > 0.5 || (!still && (speed0 || autoplay))) raf = requestAnimationFrame(tick);
    }
    measure();
    x = base;
    render();
    if (speed0 || autoplay) motionToggle(vp, (p) => { paused = p; wake(); });
    vp.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { hover = true; } });
    vp.addEventListener("pointerleave", () => { hover = false; wake(); });
    vp.addEventListener("focusin", () => { focus = true; });
    vp.addEventListener("focusout", () => { focus = false; wake(); });
    onScreen(vp, (on) => { visible = on; if (on) wake(); }, "100px");
    document.addEventListener("visibilitychange", () => { if (!document.hidden) wake(); });
    wrap.querySelector("[data-prev]")?.addEventListener("click", () => { sinceUser = 0; go(-1); });
    wrap.querySelector("[data-next]")?.addEventListener("click", () => { sinceUser = 0; go(1); });
    if (snap || wrap.querySelector("[data-next]")) {
      if (!vp.hasAttribute("tabindex")) vp.tabIndex = 0;
      vp.addEventListener("keydown", (e) => { if (e.key === "ArrowRight") { e.preventDefault(); go(1); } if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); } });
    }
    if (vp.hasAttribute("data-drag")) {
      let moved = false;
      vp.addEventListener("pointerdown", (e) => {
        if (e.button !== 0) return;
        drag = null; moved = false; tween = null;
        const d = { id: e.pointerId, x0: e.clientX, y0: e.clientY, s0: x, lx: e.clientX, lt: performance.now(), on: false };
        const move = (ev) => {
          if (ev.pointerId !== d.id) return;
          const dx = ev.clientX - d.x0, dy = ev.clientY - d.y0;
          if (!d.on) {
            if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 6) { cleanup(); return; }
            if (Math.abs(dx) < 5) return;
            d.on = true; moved = true; drag = d; vp.classList.add("isDragging"); vp.setPointerCapture(d.id); wake();
          }
          const t = performance.now();
          v = -((ev.clientX - d.lx) / Math.max(1, t - d.lt)) * 1000;
          d.lx = ev.clientX; d.lt = t;
          x = d.s0 - dx;
        };
        const up = (ev) => {
          if (ev.pointerId !== d.id) return;
          cleanup();
          if (!d.on) return;
          drag = null; sinceUser = 0;
          vp.classList.remove("isDragging");
          if (performance.now() - d.lt > 80) v = 0;
          v = Math.max(-4000, Math.min(4000, v));
          if (snap) settle();
          wake();
        };
        const cleanup = () => { vp.removeEventListener("pointermove", move); vp.removeEventListener("pointerup", up); vp.removeEventListener("pointercancel", up); };
        vp.addEventListener("pointermove", move);
        vp.addEventListener("pointerup", up);
        vp.addEventListener("pointercancel", up);
      });
      vp.addEventListener("click", (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
      vp.addEventListener("dragstart", (e) => e.preventDefault());
    }
    let w0 = vp.clientWidth;
    new ResizeObserver(() => {
      if (vp.clientWidth === w0) return;
      w0 = vp.clientWidth;
      const k = step ? (x - base) / step : 0;
      measure();
      x = base + k * step;
      render();
      wake();
    }).observe(vp);
    addEventListener("load", () => { const k = step ? (x - base) / step : 0; measure(); x = base + k * step; render(); }, { once: true });
    wake();
  });

  // Vertical ticker: [data-ticker] clips a column of items (its first child is the list).
  // Every data-interval ms (default 2400) the list moves up one item and the item in the
  // middle of the window gets .isActive. Starts with data-start="n" active (the reference frame).
  document.querySelectorAll("[data-ticker]").forEach((vp) => {
    const list = vp.firstElementChild;
    const items = [...list.children];
    const n = items.length;
    if (n < 2) return;
    items.forEach((it) => list.append(cloneOf(it)));
    items.slice().reverse().forEach((it) => list.prepend(cloneOf(it)));
    const all = () => [...list.children];
    let i = n + Math.min(n - 1, +(vp.dataset.start || 0));
    const ms = parseInt(vp.dataset.interval || "2400", 10);
    const place = (animate) => {
      const el = all()[i];
      const y = el.offsetTop + el.offsetHeight / 2 - vp.clientHeight / 2;
      list.style.transition = animate && !reduce ? "" : "none";
      list.style.transform = `translate3d(0,${-y}px,0)`;
      all().forEach((c, k) => c.classList.toggle("isActive", k === i));
      if (!animate) { list.offsetHeight; list.style.transition = ""; }
    };
    place(false);
    list.addEventListener("transitionend", (e) => {
      if (e.target !== list) return;
      if (i >= 2 * n) { i -= n; place(false); }
    });
    if (reduce) return;
    let hover = false, visible = false, paused = false;
    vp.addEventListener("pointerenter", () => { hover = true; });
    vp.addEventListener("pointerleave", () => { hover = false; });
    onScreen(vp, (on) => { visible = on; });
    motionToggle(vp, (p) => { paused = p; });
    setInterval(() => { if (!hover && visible && !paused && !document.hidden) { i++; place(true); } }, ms);
    new ResizeObserver(() => place(false)).observe(vp);
  });

  // Sequence: [data-sequence] shows its children one after another when it scrolls into view
  // (chat bubbles, steps, a typing indicator). The finished state is the reference frame, so
  // without JS or with reduced motion everything is simply visible. data-step="900" ms between
  // children; data-repeat="5000" replays after that many ms on screen.
  document.querySelectorAll("[data-sequence]").forEach((box) => {
    if (reduce) return;
    const kids = [...box.children];
    const step = parseInt(box.dataset.step || "900", 10);
    const again = parseInt(box.dataset.repeat || "0", 10);
    let timers = [], visible = false, playing = false;
    const play = () => {
      playing = true;
      box.classList.add("isPlaying");
      kids.forEach((k) => k.classList.remove("isOn"));
      timers = kids.map((k, i) => setTimeout(() => k.classList.add("isOn"), 300 + i * step));
      if (again) timers.push(setTimeout(() => { if (visible) { kids.forEach((k) => k.classList.remove("isOn")); timers.push(setTimeout(play, 500)); } else playing = false; }, 300 + kids.length * step + again));
    };
    onScreen(box, (on) => { visible = on; if (on && !playing) play(); }, "-10% 0px");
  });

  // Count-up: [data-count] animates every number in its text from 0 when it scrolls into view
  // ("24h", "3-5", "$1.2M", "98%"). The text in the HTML is the final value.
  document.querySelectorAll("[data-count]").forEach((el) => {
    if (reduce) return;
    const final = el.textContent;
    const nums = [...final.matchAll(/\d+(?:[.,]\d+)?/g)].map((m) => m[0]);
    if (!nums.length) return;
    const dec = nums.map((s) => (s.split(/[.,]/)[1] || "").length);
    const val = nums.map((s) => parseFloat(s.replace(",", ".")));
    const ms = parseInt(el.dataset.count || "1600", 10) || 1600;
    let done = false;
    onScreen(el, (on) => {
      if (!on || done) return;
      done = true;
      const t0 = performance.now();
      const f = (now) => {
        const t = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(2, -10 * t);
        let k = 0;
        el.textContent = final.replace(/\d+(?:[.,]\d+)?/g, () => { const i = k++; return (val[i] * (t === 1 ? 1 : e)).toFixed(dec[i]); });
        if (t < 1) requestAnimationFrame(f); else el.textContent = final;
      };
      requestAnimationFrame(f);
    }, "-15% 0px");
  });

  // Scrub: [data-scrub] gives each child --p (0 -> 1) as it travels up through the screen, for
  // lines that brighten, fill or slide as you scroll. CSS reads var(--p, 1): without JS and with
  // reduced motion every line shows its finished state (the reference frame).
  document.querySelectorAll("[data-scrub]").forEach((box) => {
    if (reduce) return;
    const kids = [...box.children];
    const from = parseFloat(box.dataset.from || "0.85"), span = parseFloat(box.dataset.span || "0.3");
    let t = 0;
    const set = () => {
      t = 0;
      const vh = innerHeight;
      kids.forEach((k) => { const r = k.getBoundingClientRect(); const p = (vh * from - (r.top + r.height / 2)) / (vh * span); k.style.setProperty("--p", Math.max(0, Math.min(1, p)).toFixed(3)); });
    };
    box.classList.add("isScrubbing");
    addEventListener("scroll", () => { if (!t) t = requestAnimationFrame(set); }, { passive: true });
    addEventListener("resize", set);
    set();
  });

  // Dropdowns: [data-dropdown] > button[aria-expanded][aria-controls] + panel. Opens on hover
  // (fine pointers), click, Enter/Space; Escape and a click outside close it.
  document.querySelectorAll("[data-dropdown]").forEach((dd) => {
    const btn = dd.querySelector("button[aria-controls]");
    const panel = btn && document.getElementById(btn.getAttribute("aria-controls"));
    if (!panel) return;
    let t;
    const set = (open) => { clearTimeout(t); btn.setAttribute("aria-expanded", String(open)); dd.classList.toggle("isOpen", open); };
    btn.addEventListener("click", () => set(btn.getAttribute("aria-expanded") !== "true"));
    if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
      dd.addEventListener("pointerenter", () => set(true));
      dd.addEventListener("pointerleave", () => { t = setTimeout(() => set(false), 150); });
    }
    dd.addEventListener("keydown", (e) => { if (e.key === "Escape") { set(false); btn.focus(); } });
    document.addEventListener("click", (e) => { if (!dd.contains(e.target)) set(false); });
    dd.addEventListener("focusout", (e) => { if (!dd.contains(e.relatedTarget)) set(false); });
  });

  // Header: [data-header] gets .isScrolled past 8px; data-header="hide" also slides it away
  // while scrolling down and back on any scroll up.
  document.querySelectorAll("[data-header]").forEach((h) => {
    let y0 = scrollY, t = 0;
    const hide = h.dataset.header === "hide";
    const set = () => {
      t = 0;
      const y = scrollY;
      h.classList.toggle("isScrolled", y > 8);
      if (hide && !document.querySelector("[data-menu][aria-expanded='true']")) h.classList.toggle("isHidden", y > y0 && y > h.offsetHeight * 2);
      y0 = y;
    };
    addEventListener("scroll", () => { if (!t) t = requestAnimationFrame(set); }, { passive: true });
    h.addEventListener("focusin", () => h.classList.remove("isHidden"));
    set();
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
    box.querySelector("[data-tab-prev]")?.addEventListener("click", () => { stop(); select(cur - 1); });
    box.querySelector("[data-tab-next]")?.addEventListener("click", () => { stop(); select(cur + 1); });
    select(cur);
    // data-autoplay="6000": advance on a timer while on screen and not hovered; any click on a
    // tab stops it for good. The active tab gets .isTiming and --tab-duration for a progress bar.
    const ms = reduce ? 0 : parseInt(box.dataset.autoplay || "0", 10);
    let timer = 0, hover = false, visible = false, stopped = !ms;
    function stop() { stopped = true; clearTimeout(timer); tabs.forEach((t) => t.classList.remove("isTiming")); }
    const arm = () => {
      clearTimeout(timer);
      tabs.forEach((t) => t.classList.remove("isTiming"));
      if (stopped || hover || !visible) return;
      void tabs[cur].offsetWidth;
      tabs[cur].classList.add("isTiming");
      timer = setTimeout(() => { select(cur + 1); arm(); }, ms);
    };
    if (ms) {
      box.style.setProperty("--tab-duration", ms + "ms");
      tabs.forEach((t) => t.addEventListener("click", stop));
      box.addEventListener("pointerenter", () => { hover = true; arm(); });
      box.addEventListener("pointerleave", () => { hover = false; arm(); });
      onScreen(box, (on) => { visible = on; arm(); });
    }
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

  // Reveal: [data-reveal] rises in once when it enters. Stagger with style="--i:1".
  // Anything already on screen at load is shown as is: the first screen never animates in by
  // scroll (that is [data-load]'s job), so it is there at first paint.
  if (!reduce && "IntersectionObserver" in window) {
    document.querySelectorAll("[data-reveal]").forEach((el) => { if (el.getBoundingClientRect().top < innerHeight) el.classList.add("isIn"); });
    document.documentElement.classList.add("reveal");
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("isIn"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -10% 0px" });
    document.querySelectorAll("[data-reveal]:not(.isIn)").forEach((el) => io.observe(el));
  }
})();
