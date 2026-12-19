#!/usr/bin/env node
/*
 * ref.mjs: read a reference image once, so the agent doesn't have to stare at it repeatedly.
 *
 *   node ref.mjs <image> [--out .atelier/ref] [--design-width 1920]
 *
 * Writes to --out:
 *   ref.json       size, scale to the design width, palette, section bands (y, height, background)
 *   overview.png   the reference, small, with numbered band lines: look at this first
 *   band-NN.png    each band, sized for reading (open only the one you are building)
 *   ref.png        the reference as PNG at its own size (verify.mjs compares against it)
 * Prints a short summary. Low-resolution references (< 1000px wide) are flagged:
 * treat them as a layout and colour reference and write copy that fits the context.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs, launch, workbench, dataUrl, fromDataUrl } from "./lib.mjs";

const args = parseArgs();
const file = args._[0];
if (!file) {
  console.error("Usage: node ref.mjs <image.png|jpg> [--out .atelier/ref] [--design-width 1920]");
  process.exit(2);
}
const out = args.out || ".atelier/ref";
const designWidth = parseInt(args["design-width"] || "1920", 10);
mkdirSync(out, { recursive: true });

const browser = await launch();
const page = await workbench(browser);
const res = await page.evaluate(
  async ({ src, designWidth }) => {
    const img = await loadImg(src);
    const W = img.naturalWidth, H = img.naturalHeight;
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, W, H).data;
    const px = (x, y) => { const i = (y * W + x) * 4; return [d[i], d[i + 1], d[i + 2]]; };
    const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const hex = (c) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");

    // Row profile: edge background colour and row "busyness".
    const edgeXs = [];
    for (let f = 0.005; f <= 0.03; f += 0.005) { edgeXs.push(Math.floor(W * f)); edgeXs.push(Math.floor(W * (1 - f))); }
    const rows = [];
    for (let y = 0; y < H; y++) {
      const bg = [0, 0, 0];
      for (const x of edgeXs) { const p = px(x, y); bg[0] += p[0]; bg[1] += p[1]; bg[2] += p[2]; }
      bg[0] /= edgeXs.length; bg[1] /= edgeXs.length; bg[2] /= edgeXs.length;
      let busy = 0;
      const step = Math.max(1, Math.floor(W / 200));
      for (let x = 0; x < W; x += step) if (dist(px(x, y), bg) > 28) busy++;
      rows.push({ bg, busy: busy / Math.ceil(W / step) });
    }
    // Bands: split where the edge background changes for good, or at a long empty gap.
    const minRun = Math.max(2, Math.round(H * 0.002));
    const gapMin = Math.max(6, Math.round(W * 0.06));
    const cuts = [0];
    let runStart = -1;
    for (let y = 1; y < H; y++) {
      const changed = dist(rows[y].bg, rows[cuts[cuts.length - 1] + 1 < H ? Math.min(H - 1, y - 1) : y].bg) > 24;
      if (changed) {
        let stable = true;
        for (let k = 1; k <= minRun && y + k < H; k++) if (dist(rows[y + k].bg, rows[y].bg) > 12) stable = false;
        if (stable && y - cuts[cuts.length - 1] > H * 0.01) cuts.push(y);
      }
      const empty = rows[y].busy < 0.004;
      if (empty && runStart < 0) runStart = y;
      if (!empty && runStart >= 0) {
        if (y - runStart >= gapMin && runStart - cuts[cuts.length - 1] > H * 0.015) cuts.push(Math.round((runStart + y) / 2));
        runStart = -1;
      }
    }
    cuts.push(H);
    const bands = [];
    for (let i = 0; i < cuts.length - 1; i++) {
      const y = cuts[i], h = cuts[i + 1] - cuts[i];
      if (h < H * 0.008 && bands.length) { bands[bands.length - 1].h += h; continue; }
      bands.push({ y, h, bg: hex(rows[Math.min(H - 1, y + Math.floor(h / 2))].bg) });
    }

    // Palette: 4-bit quantised histogram, merged by distance.
    const hist = new Map();
    const stepP = Math.max(1, Math.floor(Math.sqrt((W * H) / 250000)));
    let n = 0;
    for (let y = 0; y < H; y += stepP) for (let x = 0; x < W; x += stepP) {
      const p = px(x, y);
      const k = (p[0] >> 4) << 8 | (p[1] >> 4) << 4 | (p[2] >> 4);
      const e = hist.get(k) || { c: [0, 0, 0], n: 0 };
      e.c[0] += p[0]; e.c[1] += p[1]; e.c[2] += p[2]; e.n++;
      hist.set(k, e); n++;
    }
    const sw = [...hist.values()].map((e) => ({ c: e.c.map((v) => v / e.n), n: e.n })).sort((a, b) => b.n - a.n);
    const merged = [];
    for (const s of sw) {
      const m = merged.find((t) => dist(t.c, s.c) < 30);
      if (m) m.n += s.n; else merged.push({ ...s });
    }
    const sat = (c) => { const mx = Math.max(...c), mn = Math.min(...c); return mx ? (mx - mn) / mx : 0; };
    const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    const palette = merged.slice(0, 14).map((s) => ({ hex: hex(s.c), share: +(100 * s.n / n).toFixed(1), sat: +sat(s.c).toFixed(2), lum: Math.round(lum(s.c)) }));
    const accent = merged.filter((s) => sat(s.c) > 0.45 && lum(s.c) > 60 && s.n / n > 0.002).sort((a, b) => b.n - a.n)[0];

    // Overview with band lines, max 600 px tall-side friendly.
    const ow = Math.min(W, 360), os = ow / W;
    const o = document.createElement("canvas");
    o.width = ow; o.height = Math.round(H * os);
    const og = o.getContext("2d");
    og.drawImage(img, 0, 0, o.width, o.height);
    og.font = "bold 11px sans-serif";
    bands.forEach((b, i) => {
      const y = Math.round(b.y * os);
      og.fillStyle = "rgba(255,0,80,.9)"; og.fillRect(0, y, o.width, 1);
      og.fillRect(0, y, 22, 14); og.fillStyle = "#fff"; og.fillText(String(i + 1).padStart(2, "0"), 3, y + 11);
    });

    // Band crops, sized for reading: upscale small refs to 1200 wide, cap large ones at 1440.
    const target = W < 1200 ? 1200 : Math.min(W, 1440), bs = target / W;
    const crops = bands.map((b) => {
      const k = document.createElement("canvas");
      k.width = Math.round(W * bs); k.height = Math.max(1, Math.round(b.h * bs));
      const kg = k.getContext("2d");
      kg.imageSmoothingQuality = "high";
      kg.drawImage(img, 0, b.y, W, b.h, 0, 0, k.width, k.height);
      return k.toDataURL("image/png");
    });
    const full = document.createElement("canvas");
    full.width = W; full.height = H; full.getContext("2d").drawImage(img, 0, 0);

    const scale = designWidth / W;
    return {
      width: W, height: H, scaleToDesign: +scale.toFixed(3), lowRes: W < 1000,
      designHeight: Math.round(H * scale),
      bands: bands.map((b, i) => ({ n: i + 1, y: b.y, h: b.h, designY: Math.round(b.y * scale), designH: Math.round(b.h * scale), bg: b.bg })),
      palette, accent: accent ? hex(accent.c) : null,
      overview: o.toDataURL("image/png"), crops, full: full.toDataURL("image/png"),
    };
  },
  { src: dataUrl(file), designWidth }
);
await browser.close();

writeFileSync(join(out, "overview.png"), fromDataUrl(res.overview));
writeFileSync(join(out, "ref.png"), fromDataUrl(res.full));
res.crops.forEach((c, i) => writeFileSync(join(out, `band-${String(i + 1).padStart(2, "0")}.png`), fromDataUrl(c)));
const { overview, crops, full, ...meta } = res;
meta.source = file;
writeFileSync(join(out, "ref.json"), JSON.stringify(meta, null, 2));

const lines = [
  `ref ${meta.width}x${meta.height}  x${meta.scaleToDesign} to ${designWidth}  (${meta.designHeight}px tall at design width)`,
  meta.lowRes ? "LOW-RES: layout + colour reference only. Small text is unreadable: write copy that fits the context, don't guess letters." : "",
  `accent ${meta.accent || "none found"}`,
  `palette ${meta.palette.slice(0, 8).map((p) => `${p.hex} ${p.share}%`).join("  ")}`,
  `bands (design px): ${meta.bands.map((b) => `${b.n}:${b.designY}+${b.designH} ${b.bg}`).join("  ")}`,
  `wrote ${out}/overview.png, band-01..${String(meta.bands.length).padStart(2, "0")}.png, ref.json`,
].filter(Boolean);
console.log(lines.join("\n"));
