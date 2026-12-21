// motion.mjs: is the motion on the page the quiet, consistent kind (references/motion.md)?
// Used by verify.mjs with motion on. Every finding is a warning: motion is taste, but overdone
// motion is the commonest way a faithful rebuild stops looking like its reference.
//
//   first screen   everything on it is visible at first paint (no scroll reveal above the fold)
//   reveals        one style per page, rise <= 2rem, <= 1s, stagger <= 500ms, not on every line
//   transitions    no `all`, no layout properties, nothing over 1s, no linear movement
//   decoration     no infinite animation outside loops, tickers and tab timers
//   hover          cards lift <= 8px and grow <= 5%, images zoom <= 8%, buttons grow <= 6%
//   self-moving    at most 2 things moving on their own within one screen
export async function checkMotion(browser, url, [w, h]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: "no-preference" });
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: "load" }).catch(() => {});
  // First paint: what is on the first screen must be there now, not after a scroll event.
  // (A [data-load] sequence is allowed: it plays by itself within a second.)
  await page.waitForTimeout(60);
  const first = await page.evaluate(() => [...document.querySelectorAll("[data-reveal]")]
    .filter((e) => { const r = e.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0 && r.width > 0; })
    .filter((e) => +getComputedStyle(e).opacity < 0.5 && !e.closest("[data-load]"))
    .map((e) => e.tagName.toLowerCase() + (e.className && typeof e.className === "string" ? "." + e.className.split(/\s+/)[0] : "")));
  await page.waitForLoadState("networkidle").catch(() => {});
  const warns = [], notes = [];
  if (first.length) warns.push(`hidden on the first screen until scrolled: ${first.slice(0, 3).join(", ")}${first.length > 3 ? ` (+${first.length - 3})` : ""}. Load atelier.js (it shows what's on screen at once) or use [data-load] for a hero entrance`);

  const r = await page.evaluate(() => {
    const out = { warns: [], notes: [] };
    const label = (el) => el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + (typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/)[0] : "");
    const ms = (v) => v.split(",").map((x) => (x.trim().endsWith("ms") ? parseFloat(x) : parseFloat(x) * 1000) || 0);
    const moving = (e) => e.closest("[data-loop], [data-ticker], [data-scrub], [data-sequence], [role=tab], .tabBar, [data-count]");
    const all = [...document.querySelectorAll("body *")].filter((e) => !e.closest("svg") || e.tagName === "svg");
    // Transitions.
    const allProp = new Set(), layout = new Set(), slow = new Set(), linear = new Set();
    const LAYOUT = /^(width|height|top|left|right|bottom|inset|margin|padding|max-height|max-width|min-height|font-size|line-height|gap)/;
    for (const e of all) {
      const cs = getComputedStyle(e);
      if (cs.transitionDuration === "0s" || moving(e)) continue;
      const props = cs.transitionProperty.split(",").map((x) => x.trim()), durs = ms(cs.transitionDuration), fns = cs.transitionTimingFunction.split(/,(?![^(]*\))/).map((x) => x.trim());
      props.forEach((p, i) => {
        const d = durs[i % durs.length], f = fns[i % fns.length];
        if (!d) return;
        if (p === "all") allProp.add(label(e));
        else if (LAYOUT.test(p)) layout.add(`${label(e)} (${p})`);
        if (d > 1000) slow.add(`${label(e)} ${p} ${d}ms`);
        if (f === "linear" && /transform|translate|scale/.test(p) && d >= 200) linear.add(label(e));
      });
    }
    const list = (s) => [...s].slice(0, 3).join(", ") + (s.size > 3 ? ` (+${s.size - 3})` : "");
    if (allProp.size) out.warns.push(`transition: all on ${list(allProp)}: name the properties (opacity, transform, colours), or layout changes animate too`);
    if (layout.size) out.warns.push(`layout properties animated on ${list(layout)}: animate transform/opacity (accordions: grid-template-rows)`);
    if (slow.size) out.warns.push(`transitions over 1s: ${list(slow)}: reveals top out at --dur-slow`);
    if (linear.size) out.warns.push(`linear easing on movement: ${list(linear)}: use var(--ease) or var(--ease-out); linear is for loops and progress bars`);
    // Decoration that never stops.
    const forever = document.getAnimations().filter((a) => a.effect && a.effect.getTiming().iterations === Infinity && a.effect.target && !moving(a.effect.target));
    if (forever.length) out.warns.push(`${forever.length} infinite animation(s) outside loops/tickers: ${[...new Set(forever.map((a) => label(a.effect.target)))].slice(0, 3).join(", ")}: decoration that never stops reads as noise; only when the reference shows it, and paused off screen`);
    // Reveals.
    const rev = [...document.querySelectorAll("[data-reveal]")];
    if (rev.length) {
      const styles = new Set(rev.filter((e) => !e.matches("img, picture, video, figure") || e.dataset.reveal !== "clip").map((e) => e.dataset.reveal || "rise"));
      if (styles.size > 1) out.warns.push(`${styles.size} reveal styles (${[...styles].join(", ")}): one per page (images may use clip)`);
      // Measure the hidden state on a probe: take one off screen and read its transform before .isIn.
      const probe = rev.find((e) => !e.classList.contains("isIn")) || rev[0];
      const was = probe.classList.contains("isIn"); probe.classList.remove("isIn");
      const cs = getComputedStyle(probe);
      const m = cs.transform !== "none" ? new DOMMatrixReadOnly(cs.transform) : null;
      const durs = ms(cs.transitionDuration), delays = rev.map((e) => Math.max(...ms(getComputedStyle(e).transitionDelay)));
      if (was) probe.classList.add("isIn");
      if (m && Math.abs(m.m42) > 32) out.warns.push(`reveal travels ${Math.round(Math.abs(m.m42))}px: keep --rise at 1-1.5rem (24px max), the content should settle, not fly in`);
      if (m && (m.a < 0.9 || m.a > 1.1)) out.warns.push(`reveal scales from ${m.a.toFixed(2)}: rise or fade, no zooms`);
      if (Math.max(...durs) > 1000) out.warns.push(`reveal lasts ${Math.max(...durs)}ms: 1s at most (--dur-slow)`);
      if (Math.max(...delays) > 500) out.warns.push(`reveal stagger reaches ${Math.max(...delays)}ms: keep the whole cascade under 500ms (4 steps)`);
      // Per section: reveal blocks, not every line.
      const secs = new Map();
      for (const e of rev) { const s = e.closest("section, header, footer") || document.body; secs.set(s, (secs.get(s) || 0) + 1); }
      const busy = [...secs].filter(([, n]) => n > 8);
      if (busy.length) out.warns.push(`${busy.map(([s, n]) => `${label(s)} has ${n} reveals`).join(", ")}: reveal the section's blocks (heading group, grid), not every line`);
    }
    // Load-in.
    for (const l of document.querySelectorAll("[data-load]")) {
      const kids = [...l.children];
      const end = Math.max(0, ...kids.map((k) => { const c = getComputedStyle(k); return Math.max(...ms(c.animationDelay)) + Math.max(...ms(c.animationDuration)); }));
      if (end > 1600) out.warns.push(`${label(l)} load-in takes ${end}ms to finish: under 1.5s, or the visitor waits for the hero`);
    }
    if (document.querySelectorAll("[data-load]").length > 1) out.warns.push(`${document.querySelectorAll("[data-load]").length} [data-load] groups: one entrance per page (the hero)`);
    // Self-moving things.
    // Self-moving things, counted per screen: two moving at once is the most an eye can follow.
    const selfEls = [...document.querySelectorAll("[data-loop][data-speed]:not([data-speed='0']), [data-loop][data-autoplay], [data-ticker], [data-tabs][data-autoplay], [data-sequence]")].filter((e) => !e.parentElement.closest("[data-loop], [data-ticker], [data-sequence]")).concat(forever.map((a) => a.effect.target));
    const self = selfEls.length;
    const ys = selfEls.map((e) => { const r = e.getBoundingClientRect(); return { y: r.top + scrollY, el: e }; }).sort((a, b) => a.y - b.y);
    let most = 0, at = null;
    ys.forEach((a, i) => { const n = ys.filter((b) => b.y >= a.y && b.y < a.y + innerHeight).length; if (n > most) { most = n; at = a.el; } });
    if (most > 2) out.warns.push(`${most} things move on their own within one screen (from ${label(at)}): two at most, or nothing reads as important; keep the ones the reference shows`);
    out.notes.push(`profile: ${document.documentElement.dataset.motion || "crisp (default)"}; ${rev.length} reveal(s), ${document.querySelectorAll("[data-load]").length} load-in, ${self} self-moving`);
    return out;
  });
  warns.push(...r.warns); notes.push(...r.notes);

  // Hover: hover real elements and measure what moves. Cards, linked images and buttons.
  if (w > 1024) {
    // Reveal everything first, so a reveal settling isn't read as a hover lift.
    await page.evaluate(() => document.querySelectorAll("[data-reveal]").forEach((e) => e.classList.add("isIn")));
    await page.waitForTimeout(1100);
    const targets = await page.evaluate(() => {
      const vis = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
      const pick = [...document.querySelectorAll("main a, main article, main li, main [class*=card], main [class*=Card], main button, main .btn, [data-hover]")]
        .filter((e) => vis(e) && !e.closest("[data-clone], [data-loop], [aria-hidden=true]"))
        .filter((e) => { const r = e.getBoundingClientRect(); return (r.width >= 120 && r.height >= 120) || e.matches("button, .btn, [class*=btn]"); });
      // One of each kind (tag + first class) keeps this fast.
      const seen = new Set(), out = [];
      for (const e of pick) { const key = e.tagName + "|" + (typeof e.className === "string" ? e.className.split(/\s+/)[0] : ""); if (seen.has(key)) continue; seen.add(key); e.setAttribute("data-hover-probe", out.length); out.push(key); if (out.length >= 14) break; }
      return out.length;
    });
    const big = [];
    for (let i = 0; i < targets; i++) {
      const sel = `[data-hover-probe="${i}"]`;
      const el = page.locator(sel);
      await el.scrollIntoViewIfNeeded().catch(() => {});
      await page.mouse.move(2, 2);
      await page.waitForTimeout(30);
      const before = await page.evaluate((sel) => { const e = document.querySelector(sel), r = e.getBoundingClientRect(), img = [...e.querySelectorAll("img")].find((i) => i.getBoundingClientRect().width >= 120); return { y: r.top, w: r.width, h: r.height, iw: img ? img.getBoundingClientRect().width : 0, btn: e.matches("button, .btn, [class*=btn]"), label: e.tagName.toLowerCase() + (typeof e.className === "string" && e.className ? "." + e.className.split(/\s+/)[0] : "") }; }, sel);
      const box = await el.boundingBox().catch(() => null);
      if (!box) continue;
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.waitForTimeout(40);
      await page.evaluate(() => Promise.race([Promise.all(document.getAnimations().filter((a) => a.effect && a.effect.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))), new Promise((r) => setTimeout(r, 1400))]));
      const after = await page.evaluate((sel) => { const e = document.querySelector(sel), r = e.getBoundingClientRect(), img = [...e.querySelectorAll("img")].find((i) => i.getBoundingClientRect().width >= 110); return { y: r.top, w: r.width, h: r.height, iw: img ? img.getBoundingClientRect().width : 0 }; }, sel);
      const lift = before.y - after.y, grow = after.w / before.w, zoom = before.iw ? after.iw / before.iw / grow : 1; // zoom inside the frame, not the card growing
      if (lift > 8.5) big.push(`${before.label} lifts ${Math.round(lift)}px`);
      if (grow > (before.btn ? 1.06 : 1.05)) big.push(`${before.label} grows x${grow.toFixed(2)}`);
      if (zoom > 1.08 && after.iw <= after.w * 1.2) big.push(`${before.label} image zooms x${zoom.toFixed(2)}`);
    }
    await page.mouse.move(2, 2);
    if (big.length) warns.push(`hover overdone: ${big.slice(0, 4).join(", ")}: lift <= 0.5rem, zoom <= --zoom, buttons change colour, not size`);
    notes.push(`hover probed on ${targets} element kind(s)`);
  }
  await ctx.close();
  return { warns, notes };
}
