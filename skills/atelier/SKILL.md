---
name: atelier
description: Recreate a web page exactly as shown in a screenshot, design image or Figma link, as responsive production code that fits the user's project, with real images, logos and fonts, verified with Playwright at every screen size. Use when asked to build, clone, recreate or implement a page or section from an image, mockup or Figma frame.
---

> **Atelier Lite.** `scripts/assets.mjs` and `scripts/measure.mjs` are in Atelier Pro only.
> Where this skill runs them, do this instead:
> - **Measure** (intake, tokens, build): read gaps, edges and column widths off `ref.png` at the design
>   width, snap them to the 4px scale, and size type so each heading breaks where the reference's does.
> - **Assets**: use the files the user gave. For photos, web search `<subject, setting, light> site:pexels.com`
>   and download the image yourself, then save it as WebP with width/height set. Logos: the brand's own
>   file, or the name as text. Fonts: Google Fonts, self-hosted.
> Everything else, the `verify.mjs` loop included, works as written.


# Atelier: image or Figma → the same page, working everywhere

This skill **builds what it is given**, not what it imagines. The reference decides layout, proportions, spacing, colour, type and content. You only fill what a still image cannot show (other widths, other states, unreadable text) and you fill it with real things: real photos, real logos, real fonts. Then you prove it at every screen size with Playwright.

## Never

- Draw stand-ins: no gradient "photos", SVG blobs, grey boxes, invented logo marks. Find the real asset or use text (logos only).
- Add sections, decoration or brand elements the reference doesn't have.
- Let anything scroll sideways or show a horizontal scrollbar, unless the reference shows a scroller.
- Ship a frozen frame: a row cut off by the screen, a highlighted item in a clipped list, typing dots, big stats. Those are behaviours the still is pointing at; build them (references/behaviours.md).
- Put text on a photo over a solid band: scrims fade to transparent.
- Use the AI-default fonts (Inter, Instrument Serif, Playfair, Fraunces, Space Grotesk, Poppins) unless the reference really uses them.

## Budget

- Look at the reference once via `overview.png`; open a `band-NN.png` only while building that band.
- Read numbers before images: `ref.json`, `measure.mjs` output, `report.md`. Then one `contact.png` per loop.
- Load a reference file when its step says so, once. Iterate with `--set quick`; `--set core` once at the end. Stop after 5 loops and report.

## Workflow

```
- [ ] 1 Context   read the project: stack, tokens, components, fonts, assets
- [ ] 2 Intake    ref.mjs; measure.mjs per band; behaviour pass; write page.plan.md
- [ ] 3 Assets    photos, logos, fonts: real, WebP, credited
- [ ] 4 Tokens    from ref.json + measurements, on the 4px scale
- [ ] 5 Build     section by section at the design width, then every breakpoint
- [ ] 6 Verify    verify.mjs loop until PASS and it looks right
- [ ] 7 Report    built, found, inferred, snapped, warnings
```

**1 Context.** [references/context.md](references/context.md). Reuse the project's stack, tokens, components and assets. No project → standalone HTML/CSS/JS from `assets/` and `templates/page.html`.

**2 Intake.** `node scripts/ref.mjs <image> --out .atelier/ref` (palette, accent, bands, scale, low-res flag). Then `node scripts/measure.mjs .atelier/ref/ref.png --band N` for each band: real gaps, edges, column widths. Then the **behaviour pass**: the image is one frame of a moving page, so for every band ask what is cut off and by what, whether there is a control, whether one item differs from its siblings, and what is caught mid-change; pick the behaviour from [references/behaviours.md](references/behaviours.md) (ref.mjs's `edges:` line starts you off). Pick the motion profile from the reference ([references/motion.md](references/motion.md): calm, crisp or lively). Write `.atelier/page.plan.md` per [references/intake.md](references/intake.md), one `behaviour:` line per moving section and a `motion:` line. Figma links: the Figma path there (Figma prototypes and Smart Animate state the behaviour outright: read them).

**3 Assets.** [references/assets.md](references/assets.md) with `scripts/assets.mjs`: `image` / `sheet` / `pick` for photos, `logo` for logos, `icon` for social glyphs, `font` for self-hosted fonts, `webp` for anything the user gave.

**4 Tokens.** [references/tokens.md](references/tokens.md). Type sizes from line widths with `measure.mjs --fit`, never from ink height. Every colour, font, radius, shadow, duration and space is a token; spaces on the 4px scale.

**5 Build.** Read [references/breakpoints.md](references/breakpoints.md), [references/patterns.md](references/patterns.md) and [references/principles.md](references/principles.md) before the first section; build each section's behaviour with the section, never "later" (atelier.js: `data-loop`, `data-ticker`, `data-sequence`, `data-count`, `data-scrub`, `data-tabs data-autoplay`, `data-dropdown`, `data-header`), and make its first frame match the reference; [references/components.md](references/components.md) as needed; motion only from [references/motion.md](references/motion.md) (the profile's tokens, one reveal style, `data-load` for the hero, `data-hover` for cards), nothing more than the reference would have; [references/gaps.md](references/gaps.md) where the reference is silent. After each section, `measure.mjs --page <page> --selector <section>` and compare its gaps with the reference's.

**6 Verify.** `node scripts/verify.mjs --page <url|file> --ref .atelier/ref/ref.png --design-width <W> --set quick`. Fix every FAIL, fix or justify every warn, look at `contact.png` and `compare.png`. With a reference, the **visual match** scores every section's pixels and every box's size against it: open the `match-NN.png` close-ups and fix what they show (off-size buttons, a heading wrapping on another word, a column out of place) until each section is at the bar. Finish with `--set core`. [references/verify.md](references/verify.md).

**7 Report.** Sections built and their visual match; each behaviour and the cue it came from; the motion profile; assets and sources (CREDITS.md); logos set as text; font matches; copy written for unreadable text and hidden states (`data-copy="draft"`); values snapped > 15%; verify result and remaining warnings.

## Rules

- Fit the project first: its framework, styling, components and naming win over `assets/`.
- Breakpoints `1600 / 1440 / 1280 / 1024 / 768 / 480 / 360`, `max-width`, desktop first. Above the design width the page scales.
- Sizes in `rem`; spacing on `2 · 4 · 8 · 12 · 16 · 20 · 24 · 32 …`. One section padding, one gutter, one size per heading level, two button sizes.
- 3+ cards in a row → swipe row at ≤ 768 (snap, peek, edge cards on the gutters, dots 0.5rem apart edge to edge). Any row wider than the screen on desktop gets mouse drag and arrows.
- Statement sections (hero, results/CTA band) are `100svh` on desktop; content-height below 1025.
- Cut by both screen edges with no arrows → seamless drifting loop. Cut with arrows → slider that loops. Clipped list with one item lit → ticker. Behaviours keep working on phones (touch drag), pause on hover, focus and off screen, and stop under reduced motion.
- One `h1`, landmarks, real buttons and links, `alt` + width + height on images, `:focus-visible`, 4.5:1 contrast, reduced motion.
- Motion: one profile, one reveal style, hovers that lift ≤ 0.5rem and buttons that change colour, not size. Nothing moves that the reference doesn't point to.
- Done = `verify.mjs --set core` PASS (its Behaviours and Motion blocks included), every section at the visual match bar or its gap explained (renamed brand, drafted copy), and you have looked at the images.
