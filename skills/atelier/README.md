# Atelier Lite

The free edition of Atelier: one image or Figma link in, the same page out, as responsive HTML/CSS
built in the context of your site and checked with Playwright at 8 screen sizes.

Lite has the full workflow, all 12 reference guides (breakpoints, patterns, behaviours, tokens,
principles, components, motion), the base CSS/JS kit with loops, marquees and tickers, the
`verify.mjs` loop and the `match.mjs` visual match score.

**Atelier Pro** adds the tools that make a build match its reference:
- `assets.mjs`: finds real photos (Pexels, Unsplash, Wikimedia), customer logos, social icons and
  fonts, then crops them, compresses them to WebP and credits each one.
- `measure.mjs`: reads the reference's real gaps, edges and column widths, and sets type sizes from
  line widths (`--fit`).

Get Pro: https://www.agensi.io/skills/atelier-screenshot-to-website

## Install

```
mkdir -p ~/.claude/skills && unzip atelier-lite-v2.1.2.zip -d ~/.claude/skills/
```

Claude.ai / Claude desktop: Settings > Capabilities > Skills > Upload skill, and choose the zip.

Needs Node 18+ and Playwright: `npm i -D playwright && npx playwright install chromium`.

Licence: MIT (LICENSE.md).
