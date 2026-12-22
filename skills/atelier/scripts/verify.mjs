#!/usr/bin/env node
/*
 * verify.mjs: one pass of the build -> check loop. Run it after every change.
 *
 *   node verify.mjs --page <file|url> [--ref .atelier/ref/ref.png] [--set quick|core|full]
 *                   [--sizes 1920x950,390x844] [--out .atelier/verify] [--sections "header,main>section,footer"]
 *
 * Writes to --out:
 *   report.md      PASS/FAIL per check per size, the worst offenders only (read this first)
 *   contact.png    every size side by side, scaled down: one image for the whole page at every width
 *   compare.png    reference | build at the reference's width, section lines drawn (with --ref)
 *   WxH.png        full-page shot per size (open one only when report.md points at it)
 *   menu-WxH.png   the mobile menu opened, at the smallest size with a menu button
 * Behaviours (loops, tickers, autoplay tabs, count-ups, sequences) run once with motion on at the
 * widest size; --plan (default .atelier/page.plan.md) behaviour: lines must name attributes on the page.
 * A cut-off row passes only if it is a known slider/loop or clicking its own arrows changes the cards.
 * Motion (motion.mjs): first screen visible at once, one reveal style, no overdone hovers or transitions.
 * With --ref, match.mjs scores each section's pixels against the reference and measures boxes:
 *   match-NN.png   reference | build close-ups of the weakest sections, differing cells tinted
 *   match.json     per-section scores, regions, box sizes and words
 * Exit 1 when any FAIL. Warnings don't fail the run but should be fixed or explained.
 */
import { mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs, launch, serve, parseSizes, SIZE_SETS, workbench, bufToDataUrl, dataUrl, fromDataUrl } from "./lib.mjs";
import { MATCH_FN, COLLECT_FN } from "./match.mjs";
import { checkMotion } from "./motion.mjs";

const args = parseArgs();
if (!args.page) {
  console.error("Usage: node verify.mjs --page <file|url> [--ref ref.png] [--set quick|core|full] [--out .atelier/verify]");
  process.exit(2);
}
const out = args.out || ".atelier/verify";
mkdirSync(out, { recursive: true });
const sizes = parseSizes(args.sizes || SIZE_SETS[args.set || "core"] || SIZE_SETS.core);
const sectionSel = args.sections || "body > header, main > section, main > *, body > section, body > footer, main ~ footer";
const server = await serve(args.page);
const url = server.url;
const designW = parseInt(args["design-width"] || "1920", 10);
const MATCH_WARN = parseInt(args["match-warn"] || "85", 10); // per-section visual match bar, % (15 lower for low-res refs)

// A hand-written slider: find the controls of the cut-off box, click them for real (a covered or dead
// arrow must not pass) and see whether an image or card in the box moved, faded or changed its picture.
const sliders = new Map(); // box label -> what worked
async function clickThrough(page, i) {
  const names = await page.evaluate((i) => {
    const box = document.querySelector(`[data-verify-cut="${i}"]`);
    const seen = (e) => { const s = getComputedStyle(e), b = e.getBoundingClientRect(); return s.visibility !== "hidden" && s.display !== "none" && b.width > 0 && b.height > 0; };
    const name = (e) => (e.getAttribute("aria-label") || e.title || e.textContent || "").trim().replace(/\s+/g, " ").slice(0, 30);
    const hint = (e) => `${name(e)} ${e.getAttribute("class") || ""} ${e.id}`.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]/g, " ").toLowerCase();
    const drives = (e) => { const t = document.getElementById(e.getAttribute("aria-controls") || ""); return !!t && (box.contains(t) || t.contains(box)); };
    const rank = (e) => { const h = hint(e); return /\bnext\b|[›→»]/.test(h) ? 0 : /\bprev(ious)?\b|[‹←«]/.test(h) ? 1 : drives(e) ? 2 : /\b(arrow|slide|dot)s?\b/.test(h) ? 3 : 9; };
    const scope = box.closest("section, article, [role=region]") || box.parentElement || box;
    const list = [...new Set([...box.querySelectorAll("button, [role=button]"), ...scope.querySelectorAll("button, [role=button]")])]
      .filter((e) => seen(e) && !e.disabled && e.getAttribute("aria-disabled") !== "true" && !(e.form && e.type === "submit") && rank(e) < 9)
      .sort((a, b) => rank(a) - rank(b)).slice(0, 4);
    list.forEach((e, k) => e.setAttribute("data-verify-ctl", `${i}-${k}`));
    const things = [...new Set([...box.querySelectorAll("img, video, picture"), ...box.querySelectorAll(":scope > *, :scope > * > *")])];
    (window.__cut ||= {})[i] = () => {
      const b = box.getBoundingClientRect();
      return things.map((e) => {
        const r = e.getBoundingClientRect(), s = getComputedStyle(e);
        const shown = r.width >= 40 && r.height >= 40 && s.visibility !== "hidden" && +s.opacity > 0.05 && r.right > b.left && r.left < b.right && r.bottom > b.top && r.top < b.bottom;
        return shown ? { x: r.left - b.left, y: r.top - b.top, o: +s.opacity, z: s.zIndex, src: (e.currentSrc || "") + s.backgroundImage } : null;
      });
    };
    return list.map((e) => name(e) || e.className || "button");
  }, i);
  const look = () => page.evaluate((i) => window.__cut[i](), i);
  const differs = (a, b) => a.some((p, j) => { const q = b[j]; return !p !== !q || (p && (Math.abs(p.x - q.x) > 8 || Math.abs(p.y - q.y) > 8 || Math.abs(p.o - q.o) > 0.2 || p.z !== q.z || p.src !== q.src)); });
  const tried = [];
  for (let k = 0; k < names.length; k++) {
    tried.push(names[k]);
    const before = await look();
    // Moves on its own (autoplay)? Then it isn't frozen, and a change after a click proves nothing.
    await page.waitForTimeout(400);
    if (differs(before, await look())) return { self: true, tried };
    if (!(await page.click(`[data-verify-ctl="${i}-${k}"]`, { timeout: 1500 }).then(() => true, () => false))) continue;
    await page.waitForTimeout(700);
    if (differs(before, await look())) return { moved: names[k], tried };
  }
  return { moved: null, tried };
}

const browser = await launch();
const results = [];
const shots = [];

for (const [w, h] of sizes) {
  // Phones and tablets: touch + mobile viewport (overlay scrollbars, no hover), like the real devices.
  const touch = w <= 1024;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, reducedMotion: "reduce", isMobile: touch, hasTouch: touch });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(`js: ${e.message.split("\n")[0]}`));
  page.on("console", (m) => m.type() === "error" && errors.push(`console: ${m.text().slice(0, 140)}`));
  page.on("requestfailed", (r) => errors.push(`failed: ${r.url().split("/").slice(-2).join("/")}`));
  page.on("response", (r) => r.status() >= 400 && errors.push(`${r.status()}: ${r.url().split("/").slice(-2).join("/")}`));
  await page.goto(url, { waitUntil: "networkidle" }).catch((e) => errors.push(`load: ${e.message}`));
  await page.evaluate(() => document.fonts && document.fonts.ready).catch(() => {});
  // Lazy images in swipe rows never load in a still shot: load them all so missing files still fail.
  await page.evaluate(() => document.querySelectorAll("img[loading=lazy]").forEach((i) => (i.loading = "eager")));
  await page.waitForLoadState("networkidle").catch(() => {});
  // Reveal-on-scroll content must be visible in the shot: scroll through once, then back to top.
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += innerHeight * 0.8) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); }
    scrollTo(0, 0);
  });
  await page.waitForTimeout(150);

  const r = await page.evaluate(({ w, h, designW }) => {
    const fails = [], warns = [];
    const label = (el) => {
      const c = typeof el.className === "string" ? el.className.trim().split(/\s+/).filter(Boolean).slice(0, 2).join(".") : "";
      const t = (el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 18);
      return el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + (c ? "." + c : "") + (t && !c && !el.id ? ` "${t}"` : "");
    };
    const vis = (el) => {
      const s = getComputedStyle(el), b = el.getBoundingClientRect();
      return s.display !== "none" && s.visibility !== "hidden" && +s.opacity > 0.01 && b.width > 0 && b.height > 0;
    };
    const scroller = (el) => {
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        const o = getComputedStyle(p).overflowX;
        if (["auto", "scroll", "hidden", "clip"].includes(o)) return p;
      }
      return null;
    };
    const all = [...document.body.querySelectorAll("*")].filter((e) => !e.closest("svg") || e.tagName === "svg");

    // 1. Horizontal overflow. Never acceptable: not on the page, not inside a section, not hidden by
    //    overflow-x: clip on body (that hides the bug, not the cause). Only a deliberate scroller may be wider.
    const docW = document.documentElement.clientWidth;
    const pageScrolls = document.documentElement.scrollWidth > docW + 1;
    const sticking = all.filter((e) => {
      if (!vis(e) || scroller(e)) return false;
      const b = e.getBoundingClientRect();
      if (b.right <= docW + 1 && b.left >= -1) return false;
      return !e.parentElement || e.parentElement.getBoundingClientRect().right <= docW + 1 || e.parentElement === document.body;
    });
    if (pageScrolls || sticking.length) {
      const culprits = (sticking.length ? sticking : all.filter((e) => vis(e) && e.getBoundingClientRect().right > docW + 1)).slice(0, 4).map((e) => `${label(e)} (${Math.round(e.getBoundingClientRect().left)}..${Math.round(e.getBoundingClientRect().right)})`);
      fails.push(`content wider than the screen (${docW}px)${pageScrolls ? ", page scrolls sideways" : ""}: ${culprits.join(", ")}. Check 100vw widths (they include the scrollbar), fixed widths, negative margins`);
    }
    // Stray scrollbars: an element that scrolls sideways but isn't a swipe row or marked [data-scroll].
    for (const e of all) {
      const cs = getComputedStyle(e);
      if (!vis(e) || !["auto", "scroll"].includes(cs.overflowX) || e.scrollWidth <= e.clientWidth + 1) continue;
      if (e.matches("[data-swipe], [data-scroll], pre, code, textarea, table, [role=tablist]")) continue;
      fails.push(`stray horizontal scroller (scrollbar on screen): ${label(e)}. Make it a swipe row ([data-swipe]) or stop the overflow`);
    }
    // 2. Text size and overflowing text.
    const tiny = new Set();
    for (const e of all) {
      if (!vis(e) || !e.childNodes.length) continue;
      const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (!own) continue;
      const fs = parseFloat(getComputedStyle(e).fontSize);
      if (fs < 12) tiny.add(`${label(e)} ${fs}px`);
      if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX === "visible" && e.clientWidth > 0 && !/inline/.test(getComputedStyle(e).display))
        warns.push(`text wider than its box: ${e.parentElement ? label(e.parentElement) + " > " : ""}${label(e)}`);
    }
    if (tiny.size) warns.push(`text under 12px: ${[...tiny].slice(0, 4).join(", ")}${tiny.size > 4 ? ` (+${tiny.size - 4})` : ""}`);
    // 3. Tap targets on touch sizes.
    if (w <= 1024) {
      const small = [...document.querySelectorAll("a, button, input, select, textarea, [role=button], [tabindex]:not([tabindex='-1'])")]
        .filter((e) => vis(e) && !e.closest("p, li p, nav[aria-label=breadcrumb]") && getComputedStyle(e).display !== "inline")
        .filter((e) => { const b = e.getBoundingClientRect(); return b.width > 2 && b.height > 2 && (b.width < 40 || b.height < 40); })
        .filter((e) => !(e.type === "checkbox" || e.type === "radio"));
      // Carousel dots are allowed to look small if their hit area (padding) is >= 24px.
      const real = small.filter((e) => !(e.closest("[data-dots]") && e.getBoundingClientRect().height >= 24));
      if (real.length) warns.push(`tap targets under 40x40: ${real.slice(0, 4).map((e) => { const b = e.getBoundingClientRect(); return `${label(e)} ${Math.round(b.width)}x${Math.round(b.height)}`; }).join(", ")}${real.length > 4 ? ` (+${real.length - 4})` : ""}`);
    }
    // 4. h1 on the first screen, exactly one h1.
    const h1s = [...document.querySelectorAll("h1")].filter(vis);
    if (h1s.length !== 1) fails.push(`${h1s.length} visible h1 (need 1)`);
    else if (h1s[0].getBoundingClientRect().bottom > h) warns.push(`h1 ends below the first screen (${Math.round(h1s[0].getBoundingClientRect().bottom)} > ${h})`);
    // 4b. Timid type: agents shrink headings "to be safe". Floors from references/tokens.md.
    {
      const px = (e) => parseFloat(getComputedStyle(e).fontSize);
      const body = px(document.body) || 16;
      const h2s = [...document.querySelectorAll("h2")].filter(vis);
      const h2max = h2s.length ? Math.max(...h2s.map(px)) : 0;
      if (h1s.length === 1) {
        const h1 = px(h1s[0]);
        if (w >= 1440 && h1 < body * 3.5) warns.push(`timid type: h1 ${h1}px is ${(h1 / body).toFixed(2)}x body (want >= 3.5x at desktop): check it against the reference with measure.mjs --fit`);
        if (w > 360 && w <= 480 && h1 < 40) warns.push(`timid type: h1 ${h1}px on a phone (want >= 40px; let it run more lines)`);
      }
      if (h2max) {
        if (w >= 1440 && h2max < body * 2.75) warns.push(`timid type: largest h2 ${h2max}px is ${(h2max / body).toFixed(2)}x body (want >= 2.75x at desktop)`);
        if (w > 360 && w <= 480 && h2max < 32) warns.push(`timid type: largest h2 ${h2max}px on a phone (want >= 32px)`);
      }
    }
    // 5. Images.
    for (const img of document.images) {
      if (!vis(img)) continue;
      if (!img.complete || !img.naturalWidth) fails.push(`image failed: ${img.getAttribute("src")?.slice(0, 60)}`);
      if (!img.hasAttribute("alt")) fails.push(`image without alt: ${img.getAttribute("src")?.slice(0, 60)}`);
      if (!img.getAttribute("width") && !img.style.aspectRatio && getComputedStyle(img).aspectRatio === "auto") warns.push(`image without width/height or aspect-ratio (layout shift): ${img.getAttribute("src")?.slice(0, 50)}`);
    }
    // 6. Card rows: 3+ similar siblings side by side.
    const groups = [];
    for (const p of all) {
      if (!vis(p) || p.closest("header nav, footer, [data-loop], [data-ticker]")) continue;
      const kids = [...p.children].filter(vis);
      if (kids.length < 3) continue;
      const key = (k) => k.tagName + "|" + (typeof k.className === "string" ? k.className.split(/\s+/)[0] : "");
      const cardLike = (k) => { const cs = getComputedStyle(k); return cs.backgroundColor !== "rgba(0, 0, 0, 0)" || cs.boxShadow !== "none" || k.querySelector("img, picture, video") || ["Top", "Right", "Bottom", "Left"].every((sd) => parseFloat(cs["border" + sd + "Width"]) > 0); };
      const same = kids.filter((k) => key(k) === key(kids[0]) && cardLike(k));
      if (same.length < 3) continue;
      const b0 = same[0].getBoundingClientRect();
      if (b0.height < 120 || b0.width < 120) continue; // icons, logos, chips are not cards
      const row = same.every((k) => Math.abs(k.getBoundingClientRect().top - b0.top) < 4);
      groups.push({ p, same, row, label: label(p) });
    }
    if (w <= 768) {
      for (const g of groups) {
        const s = getComputedStyle(g.p);
        const isSwipe = ["auto", "scroll"].includes(s.overflowX) && s.scrollSnapType.includes("x");
        if (g.row && !isSwipe) fails.push(`${g.same.length} cards in a row but not a swipe row: ${g.label}`);
        if (!g.row && !isSwipe && g.same.length >= 3)
          warns.push(`${g.same.length} cards stacked (${Math.round(g.p.getBoundingClientRect().height)}px tall): use the swipe row unless the reference stacks them: ${g.label}`);
        if (isSwipe) {
          const gap = parseFloat(s.columnGap) || 0;
          const first = g.same[0].getBoundingClientRect();
          const pad = parseFloat(s.paddingLeft) || parseFloat(s.scrollPaddingLeft) || 0;
          const wrap = g.p.parentElement;
          const dots = (wrap && wrap.querySelector("[data-dots]")) || g.p.parentElement?.parentElement?.querySelector("[data-dots]");
          if (!dots) fails.push(`swipe row without dots: ${g.label}`);
          else {
            // The gap you see, dot edge to dot edge: padded 24px buttons around 8px dots read as ~24px apart.
            const ink = [...dots.children].slice(0, 3).map((d) => { const r = d.getBoundingClientRect(), a = getComputedStyle(d, "::before"); const iw = a.content !== "none" && parseFloat(a.width) ? parseFloat(a.width) : r.width; return { l: r.left + (r.width - iw) / 2, r: r.left + (r.width + iw) / 2 }; });
            const seen = ink.length > 1 ? Math.min(...ink.slice(1).map((d, i) => d.l - ink[i].r)) : 8;
            if (Math.abs(seen - 8) > 1.5) warns.push(`dots ${Math.round(seen)}px apart edge to edge (want 0.5rem: size the buttons to the dot, widen the tap area with ::after): ${g.label}`);
          }
          if (first.width < w * (w <= 480 ? 0.6 : 0.3)) fails.push(`swipe cards are only ${Math.round(first.width)}px wide at ${w}: a later rule or nested padding shrinks them (aim 80-88% of the screen): ${g.label}`);
          if (first.width > w * 0.92) warns.push(`swipe cards are ${Math.round(first.width)}px wide: next card must peek (aim 80-88% of the screen): ${g.label}`);
          if (pad < 8) warns.push(`swipe row has no inline padding: first card should start on the page gutter: ${g.label}`);
          if (!s.scrollSnapType) warns.push(`no scroll-snap: ${g.label}`);
          void gap;
        }
      }
    }
    // 6b. Rows that overflow on desktop must be usable with a mouse: drag, arrows or dots.
    if (w > 1024) for (const e of document.querySelectorAll("[data-swipe]")) {
      if (!vis(e) || e.scrollWidth <= e.clientWidth + 1) continue;
      const wrap = e.closest(".swipeWrap") || e.parentElement;
      const controls = wrap.querySelector("[data-prev], [data-next]");
      if (!controls && !e.hasAttribute("data-drag")) fails.push(`row overflows at ${w}px but has no drag or arrows: ${label(e)} (add data-drag and prev/next buttons)`);
    }
    const cutRows = [];
    // 6b2. A still row that is cut off: cards clipped by an overflow-hidden box with nothing that
    //      moves them is the commonest miss (behaviours.md). A cut row is a carousel or a loop.
    for (const box of all) {
      if (!vis(box) || box === document.body) continue;
      const ox = getComputedStyle(box).overflowX;
      if (!["hidden", "clip"].includes(ox) || box.matches("[data-loop], [data-ticker], [data-swipe]") || box.querySelector("[data-loop], [data-ticker], [data-swipe]") || box.closest("[data-loop], [data-ticker], [data-swipe]")) continue;
      const b = box.getBoundingClientRect();
      if (b.width < 300) continue;
      const cut = [...box.querySelectorAll(":scope > *, :scope > * > *")].filter((k) => {
        if (!vis(k) || k.matches("[data-art]")) return false;
        const r = k.getBoundingClientRect();
        return r.width >= 120 && r.height >= 120 && r.width < b.width * 0.95 && (r.right > b.right + 16 || r.left < b.left - 16);
      });
      // Hand-written sliders have none of our attributes: remember the box, its arrows are clicked below.
      if (cut.length) { box.setAttribute("data-verify-cut", cutRows.length); cutRows.push({ box: label(box), cards: cut.slice(0, 2).map(label).join(", ") }); }
    }
    // 6b3. Self-moving content must stand still in reduced motion (checked again after a wait below).
    // 6c. Placeholders and drawn stand-ins.
    const ph = [...document.querySelectorAll("[data-placeholder], img[src$='.svg']:not([src*='logo']):not([data-icon]):not([data-art])")].filter(vis).filter((e) => e.matches("[data-placeholder]") || e.getBoundingClientRect().width > 200);
    if (ph.length) fails.push(`${ph.length} placeholder/drawn images left (${ph.slice(0, 3).map((e) => e.getAttribute("src") || label(e)).join(", ")}): use real assets (references/assets.md)`);
    // 6d. Spacing on the 4px grid (margins, paddings, gaps of visible blocks, in CSS px at this size).
    // Only where 1rem = 16px (at or below the design width), so scaled pages above it don't false-alarm.
    if (w <= designW && w >= 1280 && getComputedStyle(document.documentElement).fontSize === "16px") {
      const off = new Map();
      for (const e of all) {
        if (!vis(e) || e.closest("svg")) continue;
        const cs = getComputedStyle(e);
        for (const prop of ["marginTop", "marginBottom", "paddingTop", "paddingBottom", "paddingLeft", "rowGap", "columnGap"]) {
          const v = parseFloat(cs[prop]);
          if (prop.startsWith("margin") && v > 64) continue; // large margins are usually auto
          if (cs.display.includes("grid") && prop.endsWith("Gap") && cs.gridTemplateColumns.includes("px") && v > 64) continue;
          if (v > 0 && v < 400 && Math.abs(v / 4 - Math.round(v / 4)) > 0.02 && v !== 1 && v !== 2) off.set(`${label(e)} ${prop} ${+v.toFixed(1)}px`, 1);
        }
      }
      if (off.size) warns.push(`${off.size} spacing values off the 4px scale (2, 4, 8, 12, 16, 20, 24...): ${[...off.keys()].slice(0, 4).join(", ")}`);
    }
    // 6e. Fonts: two families at most, and the declared ones actually loaded.
    const fams = new Set(all.filter(vis).map((e) => getComputedStyle(e).fontFamily.split(",")[0].replace(/["']/g, "").trim()));
    // A text wordmark may have its own face: it doesn't count towards the page's 1-2 families.
    const textFams = new Set(all.filter((e) => vis(e) && !e.closest(".logo, [data-logo]")).map((e) => getComputedStyle(e).fontFamily.split(",")[0].replace(/["']/g, "").trim()));
    if (textFams.size > 2) warns.push(`${textFams.size} font families in use (${[...textFams].join(", ")}): keep to 1-2 (a .logo wordmark may add one)`);
    for (const f of fams) if (document.fonts && !document.fonts.check(`16px "${f}"`) ) fails.push(`font "${f}" is declared but not loaded (falling back)`);
    // 7. Gutters: content left edges should line up with the header's first item.
    const logo = document.querySelector("header a, header img, header svg");
    if (logo && vis(logo)) {
      const L = Math.round(logo.getBoundingClientRect().left);
      const off = [...document.querySelectorAll("main h2")].filter(vis).map((e) => ({ e, x: Math.round(e.getBoundingClientRect().left) }))
        .filter(({ e, x }) => Math.abs(x - L) > 2 && getComputedStyle(e).textAlign !== "center" && Math.abs(x + e.getBoundingClientRect().width / 2 - w / 2) > 4 && x < w * 0.4); // headings set in the right half on purpose are fine
      if (off.length) warns.push(`h2 not on the gutter (${L}px): ${off.slice(0, 3).map(({ e, x }) => `${label(e)} @${x}`).join(", ")}`);
    }
    // 8. Consistency: heading sizes per level.
    for (const tag of ["h2", "h3"]) {
      const sz = new Set([...document.querySelectorAll("main " + tag)].filter(vis).map((e) => getComputedStyle(e).fontSize));
      if (sz.size > 2) warns.push(`${tag} in ${sz.size} sizes: ${[...sz].join(", ")}`);
    }
    // 9. Motion: nothing left running in reduced motion.
    const running = document.getAnimations().filter((a) => a.playState === "running" && a.effect?.getTiming().iterations === Infinity);
    if (running.length) warns.push(`${running.length} infinite animations still run with prefers-reduced-motion`);
    // 10. Interactive basics.
    const unnamed = [...document.querySelectorAll("button, a[href]")].filter((e) => vis(e) && !e.textContent.trim() && !e.getAttribute("aria-label") && !e.querySelector("img[alt]:not([alt=''])") && !e.getAttribute("title"));
    if (unnamed.length) fails.push(`buttons/links without a name: ${unnamed.slice(0, 3).map(label).join(", ")}`);
    const menuBtn = [...document.querySelectorAll("header button[data-menu], header button[aria-expanded]")].find(vis);
    return { fails: [...new Set(fails)], warns: [...new Set(warns)], height: document.documentElement.scrollHeight, hasMenu: !!menuBtn, cutRows };
  }, { w, h, designW });

  // Reduced motion: loops and tickers must not move on their own.
  {
    const pos = () => page.evaluate(() => [...document.querySelectorAll("[data-loop] > *, [data-ticker] > *")].map((t) => getComputedStyle(t).transform));
    const a = await pos(); await page.waitForTimeout(700); const b = await pos();
    if (a.some((t, i) => t !== b[i])) r.fails.push("a loop or ticker moves on its own with prefers-reduced-motion: atelier.js stops them; custom code must check the media query");
  }
  const buf = await page.screenshot({ fullPage: true });
  writeFileSync(join(out, `${w}x${h}.png`), buf);
  shots.push({ w, h, buf });

  // Mobile menu: open it, check it shows, Escape closes it.
  if (r.hasMenu && w <= 1024) {
    const btn = page.locator("header button[data-menu]:visible, header button[aria-expanded]:visible").first();
    await btn.click().catch(() => {});
    await page.waitForTimeout(400);
    const open = await btn.getAttribute("aria-expanded");
    const id = await btn.getAttribute("aria-controls");
    const panelVis = id ? await page.locator(`#${id}`).isVisible().catch(() => false) : true;
    if (open !== "true" || !panelVis) r.fails.push(`menu button doesn't open its panel (aria-expanded=${open}, #${id} visible=${panelVis})`);
    if (w === Math.min(...sizes.map((s) => s[0]))) writeFileSync(join(out, `menu-${w}x${h}.png`), await page.screenshot());
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
    if ((await btn.getAttribute("aria-expanded")) === "true") r.warns.push("Escape doesn't close the menu");
  }
  // Cut-off rows: a slider only if clicking one of its controls changes what the box shows.
  // Last, because it changes the page.
  for (let i = 0; i < r.cutRows.length; i++) {
    const { box, cards } = r.cutRows[i], got = await clickThrough(page, i);
    if (got.self) sliders.set(box, `slider ${box}: moves on its own (arrows not tested)`);
    else if (got.moved) sliders.set(box, `slider ${box}: "${got.moved}" changes the photo or card`);
    else r.fails.push(got.tried.length
      ? `the arrows of ${box} do nothing: clicked ${got.tried.map((t) => `"${t}"`).join(", ")} and the same cards stayed cut off: ${cards}`
      : `cards cut off by ${box} but nothing moves them: a cut row is a slider or a loop (references/behaviours.md): ${cards}`);
  }
  r.fails.push(...[...new Set(errors)].slice(0, 5));
  results.push({ w, h, ...r });
  await ctx.close();
}

// Behaviours (references/behaviours.md): run each once with motion on, at the widest size.
const behaviour = [];
{
  const [bw, bh] = sizes.reduce((a, b) => (b[0] > a[0] ? b : a));
  const ctx = await browser.newContext({ viewport: { width: bw, height: bh }, reducedMotion: "no-preference" });
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: "networkidle" }).catch(() => {});
  await page.evaluate(() => document.fonts && document.fonts.ready).catch(() => {});
  const note = (ok, msg) => behaviour.push(`${ok ? "ok  " : "FAIL"} ${msg}`);
  const count = await page.evaluate(() => ({
    loops: document.querySelectorAll("[data-loop]").length, tickers: document.querySelectorAll("[data-ticker]:not([data-clone] *)").length,
    counts: document.querySelectorAll("[data-count]:not([data-clone] *)").length, seqs: document.querySelectorAll("[data-sequence]:not([data-clone] *)").length,
    tabs: document.querySelectorAll("[data-tabs][data-autoplay]").length, scrubs: document.querySelectorAll("[data-scrub]").length,
  }));
  const into = (sel, i) => page.evaluate(({ sel, i }) => { const e = document.querySelectorAll(sel)[i]; e.scrollIntoView({ block: "center" }); }, { sel, i });
  for (let i = 0; i < count.loops; i++) {
    await into("[data-loop]", i);
    await page.waitForTimeout(300);
    const st = () => page.evaluate((i) => {
      const vp = document.querySelectorAll("[data-loop]")[i], tr = vp.firstElementChild;
      const v = vp.getBoundingClientRect(), t = tr.getBoundingClientRect();
      const name = [...vp.classList].find((c) => c !== "loop") || "loop";
      return { name, x: t.left, covers: t.left <= v.left + 1 && t.right >= v.right - 1, speed: parseFloat(vp.dataset.speed || "0"), auto: +(vp.dataset.autoplay || 0), clones: tr.querySelectorAll("[data-clone]").length, hiddenClones: tr.querySelectorAll("[data-clone][aria-hidden=true]").length, next: !!(vp.closest(".swipeWrap") || vp.parentElement).querySelector("[data-next]") };
    }, i);
    const a = await st();
    if (!a.clones) { note(false, `loop .${a.name}: no clones, so it can't be seamless (is atelier.js loaded?)`); continue; }
    if (a.clones !== a.hiddenClones) note(false, `loop .${a.name}: clones must be aria-hidden`);
    if (a.speed) {
      await page.waitForTimeout(900);
      const b = await st();
      note(Math.abs(b.x - a.x) > 5, `loop .${a.name} drifts (${Math.round(Math.abs(b.x - a.x))}px in 0.9s)`);
      note(a.covers && b.covers, `loop .${a.name} has no gap at the ends`);
    }
    if (a.next) {
      const wrapSel = await page.evaluate((i) => { const vp = document.querySelectorAll("[data-loop]")[i]; const n = (vp.closest(".swipeWrap") || vp.parentElement).querySelector("[data-next]"); n.setAttribute("data-verify-next", i); return `[data-verify-next="${i}"]`; }, i);
      const n0 = await page.evaluate((i) => document.querySelectorAll("[data-loop]")[i].firstElementChild.querySelectorAll(":scope > :not([data-clone])").length, i);
      for (let k = 0; k <= n0; k++) { await page.click(wrapSel).catch(() => {}); await page.waitForTimeout(700); }
      const c = await st();
      const dis = await page.$eval(wrapSel, (b) => b.disabled).catch(() => true);
      note(!dis && c.covers, `loop .${a.name}: next goes round past the last card without a gap (${n0 + 1} clicks)`);
    }
  }
  for (let i = 0; i < count.tickers; i++) {
    await into("[data-ticker]:not([data-clone] *)", i);
    const act = () => page.evaluate((i) => { const l = document.querySelectorAll("[data-ticker]:not([data-clone] *)")[i].firstElementChild; return [...l.children].findIndex((c) => c.classList.contains("isActive")); }, i);
    const a = await act();
    await page.waitForTimeout(parseInt(await page.evaluate((i) => document.querySelectorAll("[data-ticker]:not([data-clone] *)")[i].dataset.interval || "2400", i), 10) + 1200);
    const b = await act();
    note(a >= 0 && b >= 0 && a !== b, `ticker ${i + 1} steps (active ${a} → ${b})`);
  }
  for (let i = 0; i < count.tabs; i++) {
    await into("[data-tabs][data-autoplay]", i);
    const sel = () => page.evaluate((i) => [...document.querySelectorAll("[data-tabs][data-autoplay]")[i].querySelectorAll("[role=tab]")].findIndex((t) => t.getAttribute("aria-selected") === "true"), i);
    const a = await sel();
    await page.waitForTimeout(parseInt(await page.evaluate((i) => document.querySelectorAll("[data-tabs][data-autoplay]")[i].dataset.autoplay, i), 10) + 1000);
    note(a !== (await sel()), `autoplay tabs ${i + 1} advance`);
  }
  for (let i = 0; i < count.counts; i++) {
    const want = await page.evaluate((i) => document.querySelectorAll("[data-count]:not([data-clone] *)")[i].textContent, i);
    await into("[data-count]:not([data-clone] *)", i);
    await page.waitForTimeout(2200);
    const got = await page.evaluate((i) => document.querySelectorAll("[data-count]:not([data-clone] *)")[i].textContent, i);
    if (got !== want) note(false, `count-up ${i + 1} ends on "${got}", not "${want}"`);
  }
  if (count.counts) note(!behaviour.some((l) => l.includes("count-up")), `${count.counts} count-ups end on their HTML value`);
  for (let i = 0; i < count.seqs; i++) {
    await into("[data-sequence]:not([data-clone] *)", i);
    const n = await page.evaluate((i) => { const b = document.querySelectorAll("[data-sequence]:not([data-clone] *)")[i]; return b.children.length * parseInt(b.dataset.step || "900", 10) + 1200; }, i);
    await page.waitForTimeout(n);
    const ok = await page.evaluate((i) => [...document.querySelectorAll("[data-sequence]:not([data-clone] *)")[i].children].every((c) => +getComputedStyle(c).opacity > 0.9), i);
    note(ok, `sequence ${i + 1} plays to its last frame (the reference)`);
  }
  // Plan coverage: every data-… named on a behaviour: line in page.plan.md must be on the page.
  const planFile = args.plan || ".atelier/page.plan.md";
  if (existsSync(planFile)) {
    const attrs = [...new Set(readFileSync(planFile, "utf8").split("\n").filter((l) => /behaviou?r:/i.test(l)).flatMap((l) => l.match(/data-[a-z-]+/g) || []))];
    for (const at of attrs) note(await page.evaluate((at) => !!document.querySelector(`[${at}]`), at), `plan names ${at}: on the page`);
    if (!attrs.length) behaviour.push("warn page.plan.md has no behaviour: lines naming data-… attributes (references/behaviours.md)");
  }
  for (const line of sliders.values()) note(true, line);
  void count.scrubs;
  await ctx.close();
}

// Motion (references/motion.md): quiet and consistent, checked with motion on at the widest size.
const motion = await checkMotion(browser, url, sizes.reduce((a, b) => (b[0] > a[0] ? b : a)));

// Contact sheet and reference compare, drawn on a canvas.
const bench = await workbench(browser);
const colW = 260;
const contact = await bench.evaluate(async ({ shots, colW }) => {
  const imgs = await Promise.all(shots.map((s) => loadImg(s.src)));
  const maxH = 3200;
  const hs = imgs.map((i) => Math.min(maxH, Math.round(i.naturalHeight * (colW / i.naturalWidth))));
  const c = document.createElement("canvas");
  c.width = imgs.length * (colW + 12) + 12; c.height = Math.max(...hs) + 34;
  const g = c.getContext("2d");
  g.fillStyle = "#e8e8e8"; g.fillRect(0, 0, c.width, c.height);
  g.font = "bold 14px sans-serif"; g.fillStyle = "#111";
  imgs.forEach((im, k) => {
    const x = 12 + k * (colW + 12);
    g.fillText(shots[k].label, x, 20);
    const sh = im.naturalHeight * (hs[k] / Math.min(maxH, im.naturalHeight * (colW / im.naturalWidth))) ;
    g.drawImage(im, 0, 0, im.naturalWidth, Math.min(im.naturalHeight, maxH * im.naturalWidth / colW), x, 28, colW, hs[k]);
    void sh;
  });
  return c.toDataURL("image/png");
}, { shots: shots.map((s) => ({ src: bufToDataUrl(s.buf), label: `${s.w}x${s.h}` })), colW });
writeFileSync(join(out, "contact.png"), fromDataUrl(contact));

let compareLines = [];
let matchSummary = null;
if (args.ref && existsSync(args.ref)) {
  // Compare at the reference's design width (1920 by default), whatever set was asked for: "quick" has
  // no 1440, and 1024 against a 1440 design says nothing. With --sizes, at the nearest size given.
  const refW = parseInt(args["design-width"] || "1920", 10);
  const near = shots.reduce((a, b) => (Math.abs(b.w - refW) < Math.abs(a.w - refW) ? b : a));
  const shot = args.sizes ? near : { w: refW, h: near.w === refW ? near.h : 900 };
  const ctx = await browser.newContext({ viewport: { width: shot.w, height: shot.h }, reducedMotion: "reduce" });
  const p = await ctx.newPage();
  await p.goto(url, { waitUntil: "networkidle" });
  // Lay the page out at exactly the design width with no scrollbar, as a design frame is: a 1440
  // frame vs 1425px of content skews every box, and a full-page shot drops the scrollbar anyway.
  await p.addStyleTag({ content: "html { scrollbar-width: none !important; } ::-webkit-scrollbar { width: 0 !important; height: 0 !important; }" });
  await p.evaluate(() => document.fonts && document.fonts.ready).catch(() => {});
  await p.evaluate(() => document.querySelectorAll("img[loading=lazy]").forEach((i) => (i.loading = "eager")));
  await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += innerHeight * 0.8) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); } scrollTo(0, 0); });
  await p.waitForLoadState("networkidle").catch(() => {});
  await p.waitForTimeout(150);
  const secs = await p.$$eval(sectionSel, (els) => {
    const seen = new Set();
    const generic = /^(section|container|wrapper|block)$/i;
    const list = els.filter((e) => { if (seen.has(e)) return false; seen.add(e); const r = e.getBoundingClientRect(); return r.height > 20; })
      .filter((e, _, arr) => !arr.some((o) => o !== e && o.contains(e)))
      .map((e) => {
        const r = e.getBoundingClientRect();
        const c = (typeof e.className === "string" ? e.className.split(/\s+/) : []).find((x) => x && !generic.test(x));
        return { name: e.id || (c ? e.tagName.toLowerCase() + "." + c : e.tagName.toLowerCase()), y: r.top + scrollY, h: r.height };
      })
      .sort((a, b) => a.y - b.y);
    // Drop overlays (a header sitting on the hero): anything mostly inside a taller neighbour.
    return list.filter((a) => !list.some((b) => b !== a && b.h > a.h && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > a.h * 0.5));
  });
  const pageInfo = await p.evaluate(COLLECT_FN);
  const matchBuf = await p.screenshot({ fullPage: true, clip: { x: 0, y: 0, width: shot.w, height: await p.evaluate(() => document.documentElement.scrollHeight) } });
  await ctx.close();
  const cmp = await bench.evaluate(async ({ ref, build, buildW, secs }) => {
    const [ri, bi] = await Promise.all([loadImg(ref), loadImg(build)]);
    // Work at a small, shared width: robust to low-res refs and cheap to look at.
    const W = Math.min(480, ri.naturalWidth);
    const rh = Math.round(ri.naturalHeight * (W / ri.naturalWidth));
    const bh = Math.round(bi.naturalHeight * (W / bi.naturalWidth));
    const k = W / buildW;
    const c = document.createElement("canvas");
    c.width = W * 2 + 16; c.height = Math.max(rh, bh) + 24;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
    g.font = "bold 12px sans-serif"; g.fillStyle = "#111";
    g.fillText("reference", 4, 14); g.fillText("build", W + 20, 14);
    g.drawImage(ri, 0, 24, W, rh); g.drawImage(bi, W + 16, 24, W, bh);
    // Per section: find where it sits in the reference. Each section is reduced to a row signature
    // (mean colour of left/middle/right thirds per row) and matched against reference windows of
    // 0.5x-2x its height, searching forward from the previous match. Robust to drift and to low-res refs.
    const refData = g.getImageData(0, 24, W, rh).data, bData = g.getImageData(W + 16, 24, W, bh).data;
    const sig = (data, H) => { const out = new Float32Array(H * 9); for (let y = 0; y < H; y++) for (let t = 0; t < 3; t++) { let a = 0, b2 = 0, c2 = 0, n = 0; for (let x = Math.floor(t * W / 3); x < Math.floor((t + 1) * W / 3); x += 2) { const i = (y * W + x) * 4; a += data[i]; b2 += data[i + 1]; c2 += data[i + 2]; n++; } out[y * 9 + t * 3] = a / n; out[y * 9 + t * 3 + 1] = b2 / n; out[y * 9 + t * 3 + 2] = c2 / n; } return out; };
    const RS = sig(refData, rh), BS = sig(bData, bh);
    const N = 32;
    const score = (y0, L, ry0, RL) => { let s = 0; for (let k = 0; k < N; k++) { const by = Math.min(bh - 1, Math.floor(y0 + (k + 0.5) * L / N)), ry = Math.min(rh - 1, Math.floor(ry0 + (k + 0.5) * RL / N)); for (let j = 0; j < 9; j++) s += Math.abs(BS[by * 9 + j] - RS[ry * 9 + j]); } return 1 - s / (N * 9 * 255); };
    const avg = (S, y0, y1) => { const a = [0, 0, 0]; let n = 0; for (let y = Math.max(0, y0); y < y1; y++) { for (let t = 0; t < 3; t++) { a[0] += S[y * 9 + t * 3]; a[1] += S[y * 9 + t * 3 + 1]; a[2] += S[y * 9 + t * 3 + 2]; n++; } } return n ? a.map((v) => v / n) : [0, 0, 0]; };
    const total = secs.reduce((m, s) => Math.max(m, s.y + s.h), 0) * k;
    const ratio = rh / Math.max(total, 1);
    let cursor = 0;
    const rows = [];
    secs.forEach((s, idx) => {
      const y0 = Math.round(s.y * k), L = Math.max(4, Math.round(s.h * k));
      let best = { sc: -1, ry0: cursor, RL: L * ratio };
      // Leave room for the sections still to come (at half their expected height).
      const rest = secs.slice(idx + 1).reduce((m, t) => m + t.h * k * ratio * 0.5, 0);
      const lo = Math.max(0, cursor - Math.round(rh * 0.02)), hi = Math.max(lo, Math.min(rh - 4 - Math.round(rest), cursor + Math.round(rh * 0.08)));
      for (let f = 0.5; f <= 2.01; f += 0.05) {
        const RL = Math.round(L * ratio * f);
        if (RL < 4 || lo + RL > rh - rest + L * ratio * 0.5) continue;
        for (let ry0 = lo; ry0 <= hi && ry0 + RL <= rh; ry0 += 1) {
          const sc = score(y0, L, ry0, RL) - Math.abs(Math.log(f)) * 0.01; // small prior towards the expected height
          if (sc > best.sc) best = { sc, ry0, RL };
        }
      }
      if (idx === secs.length - 1) best.RL = Math.max(4, rh - best.ry0); // last section runs to the end
      best.ry0 = Math.min(best.ry0, rh - 4); best.RL = Math.max(4, Math.min(best.RL, rh - best.ry0));
      cursor = best.ry0 + best.RL;
      g.fillStyle = "rgba(255,0,80,.85)"; g.fillRect(W + 16, 24 + y0, W, 1); g.fillRect(0, 24 + best.ry0, W, 1);
      g.font = "bold 10px sans-serif"; g.fillText(String(idx + 1), W + 18, 24 + y0 + 11); g.fillText(String(idx + 1), 2, 24 + best.ry0 + 11);
      const ca = avg(BS, y0, y0 + L), cb = avg(RS, best.ry0, best.ry0 + best.RL);
      rows.push({ name: s.name, y: s.y, h: s.h, ry0f: best.ry0 / rh, RLf: best.RL / rh, buildH: Math.round(s.h), refH: Math.round(best.RL / k), sim: Math.round(100 * score(y0, L, best.ry0, best.RL)), tone: Math.round(Math.hypot(ca[0] - cb[0], ca[1] - cb[1], ca[2] - cb[2])) });
    });
    return { url: c.toDataURL("image/png"), rows, heightRatio: +(bh / rh).toFixed(2), W, bh };
  }, { ref: dataUrl(args.ref), build: bufToDataUrl(matchBuf), buildW: shot.w, secs });
  // Pixel match per section (match.mjs): structure score, where it differs, box sizes.
  const refUrl = dataUrl(args.ref), buildUrl = bufToDataUrl(matchBuf);
  const m = await bench.evaluate(MATCH_FN, { ref: refUrl, build: buildUrl, buildW: shot.w, secs: cmp.rows.map(({ name, y, h, ry0f, RLf }) => ({ name, y, h, ry0f, RLf })), ...pageInfo, maxW: 1200 });
  cmp.rows.forEach((r, i) => { r.match = m.rows[i].score; r.regions = m.rows[i].regions; r.refH0 = r.refH; r.refH = m.rows[i].refH; });
  const bar = m.lowRes ? MATCH_WARN - 15 : MATCH_WARN;
  // Tint the cells that differ on the build side of compare.png.
  cmp.url = await bench.evaluate(async ({ url, heat, W, bh }) => {
    const im = await loadImg(url), c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight;
    const g = c.getContext("2d"); g.drawImage(im, 0, 0); g.fillStyle = "rgba(255,0,80,.35)";
    for (const h of heat) g.fillRect(W + 16 + h.x * W, 24 + h.y * bh, Math.max(1, h.s * W), Math.max(1, h.s * W));
    return c.toDataURL("image/png");
  }, { url: cmp.url, heat: m.heat, W: cmp.W, bh: cmp.bh });
  writeFileSync(join(out, "compare.png"), fromDataUrl(cmp.url));
  if (process.env.ATELIER_DEBUG) writeFileSync(join(out, "match-build.png"), matchBuf);
  writeFileSync(join(out, "match.json"), JSON.stringify({ rows: m.rows, boxes: m.boxes, words: m.words, moving: m.moving }, null, 1));
  m.crops.forEach((c, i) => writeFileSync(join(out, `match-${String(i + 1).padStart(2, "0")}.png`), fromDataUrl(c.url)));
  const offBoxes = m.boxes.filter((b) => b.w && (Math.abs(b.w / b.rw - 1) > 0.08 || Math.abs(b.h / b.rh - 1) > 0.08) && Math.max(Math.abs(b.w - b.rw), Math.abs(b.h - b.rh)) >= 4);
  const wrongWords = m.words.filter((q) => q.wrong);
  const okBoxes = m.boxes.filter((b) => b.w).length;
  const scored = cmp.rows.filter((r) => r.match != null);
  const pageMatch = Math.round(scored.reduce((a, r) => a + r.match * r.buildH, 0) / Math.max(1, scored.reduce((a, r) => a + r.buildH, 0)));
  const lowSecs = scored.filter((r) => r.match < bar);
  matchSummary = { moving: m.moving || [], pageMatch, offBoxes, okBoxes, crops: m.crops.length, rows: cmp.rows, bar, lowRes: m.lowRes, wrongWords, wordCheck: m.wordCheck, wordN: m.words.length, warnN: lowSecs.length + offBoxes.length + wrongWords.length };
  compareLines = [
    `## Compare at ${shot.w}px vs reference`,
    `page height vs reference: x${cmp.heightRatio} ${Math.abs(cmp.heightRatio - 1) > 0.08 ? "WARN (sections too tall/short, see compare.png)" : "ok"}`,
    "",
    "Section heights in build px; ref = the matching stretch of the reference at the same width.",
    "| # | section | build | ref | ratio | match | tone Δ |",
    "|---|---|---|---|---|---|---|",
    ...cmp.rows.map((r, i) => { const q = r.buildH / Math.max(1, r.refH); return `| ${i + 1} | ${r.name} | ${r.buildH} | ${r.refH} | ${q.toFixed(2)}${q < 0.92 || q > 1.08 ? " ⚠" : ""} | ${r.match == null ? "photo" : `${r.match}%${r.match < matchSummary.bar ? " ⚠" : ""}`} | ${r.tone}${r.tone > 40 ? " ⚠" : ""} |`; }),
    ...(() => {
      const qs = cmp.rows.map((r) => r.buildH / Math.max(1, r.refH)).sort((a, b) => a - b);
      const med = qs[Math.floor(qs.length / 2)];
      if (med > 0.85 && med < 1.15) return [];
      const guess = Math.round((shot.w * med) / 16) * 16;
      return ["", `Most sections are x${med.toFixed(2)} the reference. Either the reference was designed ~${guess}px wide (re-run with --design-width ${guess} --sizes ${guess}x900 to compare there) or vertical spacing is off by that factor across the page.`];
    })(),
    "",
    "",
    `Visual match: ${matchSummary.pageMatch}% for the page; the bar is ${matchSummary.bar}% per section${matchSummary.lowRes ? " (lowered: the reference is low-res, so text is mush in it)" : ""}. Match is pixel structure (SSIM on 16px cells, each may slide 2px, up to 8px on big type, so height drift counts in the ratio column, not here). Photos are left out (stand-ins can't match); "photo" = too little else to score.`,
    ...cmp.rows.filter((r) => r.match != null && r.match < matchSummary.bar && r.regions.length).flatMap((r) => [`- ${r.name} ${r.match}%: differs most at ${r.regions.map((g) => `${g.label || "?"} (x ${g.x}, y ${g.y} in the section, ${g.w}x${g.h})`).join("; ")}`]),
    ...(matchSummary.moving.length ? [`Moving rows lined up with the reference's frame before scoring: ${matchSummary.moving.map((v) => `${v.label} (${v.section}) slid ${v.dx}px`).join("; ")}.`] : []),
    ...(matchSummary.crops ? [`Close-ups of the ${matchSummary.crops} weakest section(s): match-01.png… (reference | build, differing cells tinted, off-size boxes outlined). Open them before changing code.`] : []),
    "",
    `### Boxes vs reference (${matchSummary.okBoxes} found in both, ${matchSummary.offBoxes.length} off by more than 8%${matchSummary.lowRes ? "; approximate, low-res reference" : ""})`,
    "Each box's edges found in the reference by the same scan as in the build. Size the box to the reference (padding, min-height), not the font.",
    ...(matchSummary.offBoxes.length ? ["| box | section | build | ref | x |", "|---|---|---|---|---|", ...matchSummary.offBoxes.slice(0, 12).map((b) => `| ${b.label} | ${b.section} | ${b.w}x${b.h} | ${b.bigger ? "≥" : ""}${b.axes.includes("w") ? b.rw : "?"}x${b.axes.includes("h") ? b.rh : "?"} | ${[b.axes.includes("w") ? `w x${(b.w / b.rw).toFixed(2)}` : "", b.axes.includes("h") ? `h x${(b.h / b.rh).toFixed(2)}` : "", b.dx ? `${b.dx > 0 ? "+" : ""}${b.dx}px across` : ""].filter(Boolean).join(", ")} |`)] : ["All boxes found in the reference are within 8% of its size."]),
    "",
    `### Words vs reference`,
    ...(matchSummary.wordCheck === "low-res" ? ["Not checked: the reference is too low-res to read words in. Compare the copy by eye."]
      : matchSummary.wordCheck === "none" ? ["Not checked: no words clear of photos and moving rows."]
      : matchSummary.wordCheck === "unclear" ? ["Not checked: too little of the text lines up. Fix the font, sizes or layout above first."]
      : [`${matchSummary.wordN} words checked (3+ letters, not on photos or in moving rows), ${matchSummary.wrongWords.length} look different in the reference. Short or similar words (meets/makes) can slip through.`,
        ...(matchSummary.wrongWords.length ? ["Read each one in the reference: a different word, a typo, or type in another size or font.", ...matchSummary.wrongWords.slice(0, 15).map((q) => `- warn "${q.text}" in ${q.section} (x ${q.x}, y ${q.y} in the section, ${q.size}px)`), ...(matchSummary.wrongWords.length > 15 ? [`- (+${matchSummary.wrongWords.length - 15}): that many is usually the font, not the copy`] : [])] : [])]),
  ];
}
await browser.close();
server.close();

const failN = results.reduce((n, r) => n + r.fails.length, 0) + behaviour.filter((l) => l.startsWith("FAIL")).length;
const warnN = results.reduce((n, r) => n + r.warns.length, 0) + motion.warns.length;
// Copy the agent had to write (hidden tab panels, accordion answers): marked data-copy="draft".
const draftN = /^https?:/.test(args.page) ? 0 : (readFileSync(args.page, "utf8").match(/data-copy="draft"/g) || []).length;
const draftLines = draftN ? [`Draft copy: ${draftN} element(s) marked data-copy="draft" (states the reference doesn't show). List them in the report for the user to replace.`, ""] : [];
const report = [
  `# verify ${args.page}`,
  `${failN ? "FAIL" : "PASS"}: ${failN} fail, ${warnN} warn across ${results.length} sizes. Look at contact.png${args.ref ? " and compare.png" : ""}.`,
  ...(matchSummary ? [`Visual match ${matchSummary.pageMatch}%: ${matchSummary.warnN ? `${matchSummary.warnN} section(s)/box(es)/word(s) off, see "Compare" below and match-NN.png` : `every section at the bar, every box within 8%${matchSummary.wordCheck === "ok" ? ", every checked word reads right" : ""}`}.`] : []),
  "",
  ...results.flatMap((r) => (r.fails.length || r.warns.length) ? [`## ${r.w}x${r.h} (${r.height}px tall)`, ...r.fails.map((f) => `- FAIL ${f}`), ...r.warns.map((x) => `- warn ${x}`), ""] : [`## ${r.w}x${r.h} ok`]),
  "",
  ...(behaviour.length ? ["## Behaviours (motion on, widest size)", ...behaviour.map((l) => `- ${l}`), ""] : []),
  "## Motion (motion on, widest size)", ...motion.warns.map((l) => `- warn ${l}`), ...motion.notes.map((l) => `- ${l}`), "",
  ...draftLines,
  ...compareLines,
];
writeFileSync(join(out, "report.md"), report.join("\n"));
console.log(report.join("\n"));
process.exit(failN ? 1 : 0);
