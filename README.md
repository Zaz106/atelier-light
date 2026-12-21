<p align="center"><img src="brand/media/social-1280x640.png" alt="Atelier: one screenshot in, the same site out" width="100%"></p>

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

- **The workflow** (`skills/atelier/SKILL.md`): context, intake, behaviours, assets, tokens, build, verify, report. It builds what it's given: no invented logos, and no gradient blobs where photos should be.
- **12 reference guides:** breakpoints (2560 to 360), responsive patterns (swipe rows with dots, drag and arrows, focus carousel, tabs, accordion, statement sections), behaviours, tokens on a 4px scale, design principles, components, motion, and how to fill gaps.
- **Behaviours, not just the frame:** a screenshot is one frame of a moving page. Cards cut off by the screen edge, a clipped list with one item lit, big stats: Lite reads those cues and builds the loop, marquee, ticker, slider or count-up they point to (`references/behaviours.md`, all in `atelier.js`).
- **Its own motion system** (`references/motion.md`): one profile per site (calm, crisp or lively), durations and easings as tokens, one reveal style, quiet hovers, full reduced-motion support.
- **`ref.mjs`:** reads the reference image's palette, accent colour, sections and design width.
- **`verify.mjs`:** the check loop. It fails on sideways scrolling, broken images, missing fonts, unusable rows, cut-off rows that don't move, tiny tap targets and broken menus. It runs every loop and ticker to prove it moves, warns on spacing off the 4px scale, headings that are too small and overdone motion, and writes a contact sheet of every screen size.
- **`match.mjs`:** scores how close the build looks to your reference, section by section (structural similarity on 16px cells, photos left out), and names the elements that differ most.
- **A base CSS/JS kit** (`assets/`) and a page template.

## Atelier Pro

Pro adds the tools that make a build match its reference. This planner landing page was built with Pro from one phone screenshot (83% visual match at 1440, section heights within 1%):

<p align="center"><img src="brand/media/nura-compare.webp" alt="A planner landing page screenshot next to the page Atelier Pro built from it" width="100%"></p>


- **`assets.mjs`** finds real photos (Pexels, Unsplash, Wikimedia), real customer logos, social icons and fonts. It crops them, compresses them to WebP with srcset, and credits every one.
- **`measure.mjs`** reads the reference's real gaps, edges and column widths, and sets type sizes from line widths (`--fit`), so headings come out as big as the design's.

**[Get Atelier Pro on Agensi](https://www.agensi.io/skills/atelier-screenshot-to-website)** ($5).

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
