# Intake: from reference to plan

## Inputs

- **Image** (PNG/JPG/WebP, whole page or one section). Run `ref.mjs`. Design width is 1920 unless the image is clearly a phone (≤ 500 wide and tall → design width 390; build mobile first in that case and invent desktop with the patterns).
- **Figma link**. If a Figma MCP is available: `get_screenshot` of the frame (save it, run `ref.mjs` on it), then `get_design_context` for structure and text, `get_variable_defs` for tokens. Treat Figma values as measurements to snap, not a spec. No Figma MCP: ask once for a PNG export at 1x; carry on with any screenshot the user has.
- **Live URL**. Screenshot it with Playwright at the page's design width (`page.screenshot({fullPage:true})`) and treat it as an image. Rebuild; don't copy their code or assets. Live pages hide a lot from a headless capture (web-font kits, animation scripts, text that only appears on scroll), so also read the live DOM in a real browser: each section's top and height, each element's box (`getBoundingClientRect`), font family, size, weight and colour, and screenshot the page at several scroll positions to see pinned, revealed and parallax states. Build to those boxes: they are measurements, not guesses.

## Reading the image

`ref.mjs` gives bands, palette, accent and the design-width scale. Bands are a hint: merge or split them to match real sections.
- Measure at design width: `design px = image px × scaleToDesign`. Snap everything (references/tokens.md).
- **Low-res** (flagged): you get layout, proportions and colour; not text or fine detail. Don't guess letters. Write copy that fits the page's subject, at the same length and line count as the blurred text.
- Logos and photos: identify what they are (whose logo, what the photo shows) so step 3 can find the real ones.
- Spacing: run `measure.mjs --band N` per band and write the gaps you'll use into the plan (snapped to 4px).
- Design width: 1920 unless the measurements say otherwise (a 1440 Figma frame is common: gutters ~128px, cards ~390px). `verify.mjs` also flags a uniform height mismatch.

## page.plan.md

One block per section, top to bottom. Keep it under ~60 lines. Example:

```
page: AI customer service platform landing, light, serif display + sans body, accent #ea6712
fonts: display serif (Instrument Serif), body Inter
motion: crisp (product site, sans, no editorial photography); hero data-load; data-reveal rise; cards data-hover="lift zoom"
01 header   overlay on hero, logo | 5 links | login + small light button     ≤1024 menu button
02 hero     full-bleed photo, h1 3 lines bottom-left, 1 button; glass card bottom-right  ≤1024 card under h1
            behaviour: none (no cut, no control)
03 logos    6 logos one row, grey                                            ≤768 3x2 grid
04 features eyebrow + h2 (2 lines); 3 image cards with title + text           ≤768 swipe row
            behaviour: 4th card cut at the gutter + arrows → data-loop data-snap data-drag, arrows loop
05 platform split heading/text; big product UI panel; 3 small cards           ≤1024 stack; ≤768 panel scrolls inside
...
footer     logo + newsletter; 4 link columns; legal row                      ≤768 2 cols
```

Each line names the behaviour (references/behaviours.md: the cue you saw → the build, with the `data-…` attribute; verify.mjs checks those attributes exist and run), layout at the design width, measured gaps, the components inside, the assets it needs (photo description, logo names), and the mobile pattern (patterns.md). Anything the image can't show gets a `gap:` note. Add a `fonts:` line (identified families), a `motion:` line (profile and why, from references/motion.md) and an `assets:` line.
