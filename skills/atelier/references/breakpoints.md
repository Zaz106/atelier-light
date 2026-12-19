# Breakpoints

Design width 1920 × 950 (a maximised 1080p browser). Desktop first, `max-width`, this list only:

**1600 / 1440 / 1280 / 1024 / 768 / 480 / 360**

A page may add one extra stack point (e.g. 600) for one layout; say so in the report. Put each media query directly under the rule it changes, or step tokens in `tokens.css`.

## What changes where

| At | Change |
|---|---|
| > 1920 | Nothing new. `html { font-size: min(0.83334vw, 1.6842vh) }` scales the 1920 layout (in base.css). Any `px` size won't grow: that's how to spot one. Images shown > 960px wide need a 2x source. |
| ≤ 1600 | Fixed container (1550) → full width with 4rem gutters. Display type steps down. |
| ≤ 1440 | Display and h2 step down so 1920 line breaks survive on 1366–1536 laptops. In splits, the figure shrinks before the text (`flex: 0 1 45%`). |
| ≤ 1280 | 4-card rows → 2 × 2. Dense diagrams/product UI scale inside their column. Gutter 3rem. |
| ≤ 1024 | Nav → menu button + full-screen panel. Splits stack: eyebrow, heading, text, figure, button last. Gutter 2rem. Hover-only reveals get a visible fallback. |
| ≤ 768 | 3+ cards → swipe row. 2-card rows → stack. Stats 4 → 2 × 2. Footer columns 4 → 2. |
| ≤ 480 | Mobile type and spacing. Gutter 1.25rem. Big buttons → full width where they're the section's only action. Forced `<br>` in headings hidden (`br { display: none }` inside headings). |
| ≤ 360 | Display × 0.9, gutter 1rem. Nothing scrolls sideways except swipe rows. |

## Design width

Default 1920. Many Figma pages are 1440 (or 1280). Signs: `verify.mjs` says most sections are the same factor off the reference and suggests a width. Then make that width the base: tokens hold its values, and the scaling rule starts above it, e.g. for 1440: `@media (min-width: 1441px) { html { font-size: min(1.1111vw, 2vh) } }` (16 ÷ W × 100 vw; 16 ÷ (typical window height) × 100 vh). Drop the tiers above the base. Compare with `--design-width W`.

## Height rules

- The hero's h1 is fully on the first screen at every size; cap tall heroes with `min-height: min(100svh, 62rem)` (with a `100vh` fallback line before it).
- Things that must fit "in view" (a video, a product panel) use `max-height: calc(100svh - header - space)`.

## Check sizes (verify.mjs)

- `quick` 1920x950, 1024x768, 390x844 (every loop)
- `core` 2560x1310, 1920x950, 1440x800, 1280x720, 1024x768, 768x1024, 390x844, 360x740 (before done)
- `full` adds 4K, 1600, 1366, 834, 600, 480, 430, 320 (layout hand-off)
