![Atelier: one image in, the same page out](docs/banner.png)

# Atelier Lite

A free Claude skill that recreates a web page **exactly as shown** in one image or Figma link. It writes responsive HTML/CSS that fits your project, then checks the page with Playwright at 8 screen sizes before handing it over.

```
you:    [drop landing-page.png] build this
agent:  reads your project → reads the image → builds → verify loop at 8 sizes → report
```

## With and without the skill

Same image, same agent, one prompt each. The middle column had Atelier; the right one didn't.

![Reference, with Atelier, without Atelier: SaaS landing page](docs/compare-saas.webp)

![Reference, with Atelier, without Atelier: health education site](docs/compare-health.webp)

## What's in Lite

- **The workflow** (`skills/atelier/SKILL.md`): context, intake, assets, tokens, build, verify, report. It builds what it's given: no invented logos, and no gradient blobs where photos should be.
- **11 reference guides:** breakpoints (2560 to 360), responsive patterns (swipe rows with dots, drag and arrows, focus carousel, tabs, accordion, statement sections), tokens on a 4px scale, design principles, components, motion, and how to fill gaps.
- **`ref.mjs`:** reads the reference image's palette, accent colour, sections and design width.
- **`verify.mjs`:** the check loop. It fails on sideways scrolling, broken images, missing fonts, unusable rows, tiny tap targets and broken menus. It warns on spacing off the 4px scale and on headings that are too small, and writes a contact sheet of every screen size plus a side-by-side with your reference.
- **A base CSS/JS kit** (`assets/`) and a page template.

## Atelier Pro

Pro adds the tools that make a build match its reference:

- **`assets.mjs`** finds real photos (Pexels, Unsplash, Wikimedia), real customer logos, social icons and fonts. It crops them, compresses them to WebP with srcset, and credits every one.
- **`measure.mjs`** reads the reference's real gaps, edges and column widths, and sets type sizes from line widths (`--fit`), so headings come out as big as the design's.

Pro is $5 on Agensi.

## Install

**Any agent (skills CLI):**
```
npx skills add Zaz106/atelier-light
```

**Claude Code (plugin):**
```
/plugin marketplace add Zaz106/atelier-light
/plugin install atelier-lite@atelier-lite
```

**Claude Code (manual):** `cp -r skills/atelier ~/.claude/skills/`

**Claude.ai / Claude desktop:** zip `skills/atelier`, then go to Settings > Capabilities > Skills > Upload skill.

**Other agents** (Cursor, Codex, Gemini CLI): point them at `skills/atelier/SKILL.md`.

Needs Node 18+ and Playwright: `npm i -D playwright && npx playwright install chromium`.

## Licence

MIT. See `LICENSE`.
