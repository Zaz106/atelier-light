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

- **The workflow:** reads your project and the image, builds, checks, fixes, then reports. No invented logos, no gradient blobs where photos should be.
- **`verify.mjs`:** checks the page at 8 screen sizes for sideways scrolling, broken images, tiny tap targets, broken menus and rows that should move but don't.
- **`match.mjs`:** scores how close the build looks to your image, section by section, and names what differs most.
- **`ref.mjs`:** reads the palette, accent colour, sections and design width from the image.
- **Movement:** spots the loops, sliders and count-ups a still image only hints at, and builds them with full reduced-motion support.
- **12 reference guides** and a base CSS and JS kit.

## Atelier Pro

This planner landing page was built with Pro from one phone screenshot. It scored an 83% visual match at 1440px, with section heights within 1%.

<p align="center"><img src="brand/media/nura-compare.webp" alt="A planner landing page screenshot next to the page Atelier Pro built from it" width="100%"></p>

Pro finds real photos, customer logos, icons and fonts, and credits each one. It also measures the image's real gaps, edges and type sizes, so headings come out as big as the design's.

**[Get Atelier Pro on Agensi](https://www.agensi.io/skills/atelier-screenshot-to-website)** ($2).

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
