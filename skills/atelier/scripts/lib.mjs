// Shared helpers for the Atelier scripts. Only dependency: playwright.
import { existsSync, readFileSync } from "node:fs";
import { resolve, extname } from "node:path";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";

export function parseArgs(argv = process.argv.slice(2)) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith("--")) out[key] = true;
      else out[key] = argv[++i];
    } else out._.push(a);
  }
  return out;
}

const GUESSES = [
  "/opt/pw-browsers/chromium",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/usr/bin/google-chrome",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
];

async function loadPlaywright() {
  try {
    return await import("playwright");
  } catch {
    try {
      return await import("@playwright/test");
    } catch {}
    try {
      // Global installs and parent node_modules: resolve the CommonJS way.
      return createRequire(resolve(process.cwd(), "x.js"))("playwright");
    } catch {
      console.error("Playwright not found. Run: npm i -D playwright && npx playwright install chromium");
      process.exit(2);
    }
  }
}

// Headless Chromium hides scrollbars by default, which hides the classic "100vw + scrollbar"
// sideways scroll that Windows users see. Keep real scrollbars so shots match a desktop browser.
const OPTS = { ignoreDefaultArgs: ["--hide-scrollbars"] };
export async function launch() {
  const { chromium } = await loadPlaywright();
  if (process.env.CHROME_PATH) return chromium.launch({ ...OPTS, executablePath: process.env.CHROME_PATH });
  try {
    return await chromium.launch(OPTS);
  } catch (err) {
    const found = GUESSES.find((p) => existsSync(p));
    if (found) return chromium.launch({ ...OPTS, executablePath: found, args: ["--no-sandbox"] });
    throw err;
  }
}

export function toUrl(target) {
  if (/^(https?|file):/.test(target)) return target;
  return pathToFileURL(resolve(target)).href;
}

// Local files are served over http from their folder: file:// blocks fonts (CORS), modules and fetch.
const TYPES = { html: "text/html", css: "text/css", js: "text/javascript", mjs: "text/javascript", json: "application/json", svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", avif: "image/avif", gif: "image/gif", woff2: "font/woff2", woff: "font/woff", ico: "image/x-icon", mp4: "video/mp4" };
export async function serve(target) {
  if (/^https?:/.test(target)) return { url: target, close: () => {} };
  const { createServer } = await import("node:http");
  const { dirname: dn, join: jn, normalize } = await import("node:path");
  const file = resolve(target.replace(/^file:\/\//, ""));
  const root = dn(file);
  const server = createServer((req, res) => {
    const path = normalize(decodeURIComponent(req.url.split("?")[0])).replace(/^(\.\.[\/\\])+/, "");
    let f = jn(root, path);
    if (f.endsWith("/") || f === root) f = jn(f, "index.html");
    try {
      const body = readFileSync(f);
      res.writeHead(200, { "Content-Type": TYPES[extname(f).slice(1).toLowerCase()] || "application/octet-stream" });
      res.end(body);
    } catch { res.writeHead(404); res.end("not found"); }
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  const name = file.slice(root.length + 1);
  return { url: `http://127.0.0.1:${server.address().port}/${name}`, close: () => server.close() };
}

export function dataUrl(file) {
  const ext = extname(file).slice(1).toLowerCase();
  const mime = ext === "jpg" || ext === "jpeg" ? "image/jpeg" : ext === "webp" ? "image/webp" : "image/png";
  return `data:${mime};base64,${readFileSync(file).toString("base64")}`;
}

export function bufToDataUrl(buf, mime = "image/png") {
  return `data:${mime};base64,${buf.toString("base64")}`;
}

export function fromDataUrl(url) {
  return Buffer.from(url.split(",")[1], "base64");
}

// A blank page used as a canvas workbench (image analysis, diffs, contact sheets).
export async function workbench(browser) {
  const page = await browser.newPage();
  await page.setContent("<html><body></body></html>");
  await page.evaluate(() => {
    window.loadImg = (src) =>
      new Promise((ok, fail) => {
        const i = new Image();
        i.onload = () => ok(i);
        i.onerror = fail;
        i.src = src;
      });
  });
  return page;
}

export function parseSizes(s) {
  return String(s)
    .split(",")
    .map((x) => x.trim().split("x").map((n) => parseInt(n, 10)))
    .filter(([w, h]) => w && h);
}

// The breakpoint ladder the skill builds to (max-width, desktop first). Keep in sync with references/breakpoints.md.
export const BREAKPOINTS = [1600, 1440, 1280, 1024, 768, 480, 360];

export const SIZE_SETS = {
  quick: "1920x950,1024x768,390x844",
  core: "2560x1310,1920x950,1440x800,1280x720,1024x768,768x1024,390x844,360x740",
  full: "3840x2030,2560x1310,1920x950,1600x900,1440x800,1366x650,1280x720,1024x768,834x1112,768x1024,600x960,480x900,430x932,390x844,360x740,320x568",
};
