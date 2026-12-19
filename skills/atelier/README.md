# Atelier Lite

The free edition of Atelier: one image or Figma link in, the same page out, as responsive HTML/CSS
built in the context of your site and checked with Playwright at 8 screen sizes.

Lite has the full workflow, all 11 reference guides (breakpoints, patterns, tokens, principles,
components, motion), the base CSS/JS kit and the `verify.mjs` loop.

**Atelier Pro** adds the tools that make a build match its reference:
- `assets.mjs`: finds real photos (Pexels, Unsplash, Wikimedia), customer logos, social icons and
  fonts, then crops them, compresses them to WebP and credits each one.
- `measure.mjs`: reads the reference's real gaps, edges and column widths, and sets type sizes from
  line widths (`--fit`).

## Install

```
mkdir -p ~/.claude/skills && unzip atelier-lite-v1.0.0.zip -d ~/.claude/skills/
```

Claude.ai / Claude desktop: Settings > Capabilities > Skills > Upload skill, and choose the zip.

Needs Node 18+ and Playwright: `npm i -D playwright && npx playwright install chromium`.

Licence: MIT (LICENSE.md).
