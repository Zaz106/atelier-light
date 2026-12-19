# Verify loop

```
node scripts/verify.mjs --page <url|file> --ref .atelier/ref/ref.png --set quick    # each loop
node scripts/verify.mjs --page <url|file> --ref .atelier/ref/ref.png --set core     # before done
```

Frameworks: run the dev server and pass its URL. Static: pass the file path. Needs Playwright (`npm i -D playwright && npx playwright install chromium` if missing).

## The loop

1. Run verify. Read `report.md`.
2. Fix FAILs, top to bottom (overflow first: it hides other problems).
3. Open `contact.png`. Look for: a section that breaks at one width only, cut-off text, uneven gutters, cards that don't peek on mobile, a hero h1 that falls below the fold.
4. Open `compare.png`. Sections that are much taller or shorter than the reference (lines drift apart), wrong tones (⚠), missing elements.
5. Change the code, run again. Stop when PASS and the images look right, or after 5 loops: report the rest.

## What the checks mean

| Check | Fix |
|---|---|
| content wider than the screen | never acceptable. `100vw` widths (include the scrollbar: use `100%`), fixed widths, long words (`overflow-wrap: anywhere` on headings at ≤ 480), negative margins without a clipping parent. Shots run with real scrollbars, like Windows. |
| stray horizontal scroller | an element with `overflow-x: auto` that overflows and isn't a swipe row: fix the overflow or make it `[data-swipe]` |
| timid type | a heading below the floors in tokens.md ("Go big"). Re-fit it against the reference (`measure.mjs --fit`); if the fit agrees, the reference really is that small: note it and move on. Never fix it by shrinking body text. |
| row overflows but has no drag or arrows | desktop users need `data-drag` and `[data-prev]/[data-next]` (patterns.md) |
| placeholder/drawn images left | replace with real assets (assets.md) |
| spacing values off the 4px scale | snap margins, paddings and gaps to 2, 4, 8, 12, 16, 20, 24, 32 … |
| font not loaded / too many families | self-host with `assets.mjs font`; keep to 1–2 families |
| N cards in a row but not a swipe row | apply the swipe row (patterns.md) at ≤ 768 |
| swipe row without dots / dots gap | add `.dots[data-dots]` after the track; gap 0.5rem |
| cards stacked, very tall | 3+ stacked cards on mobile: swipe row unless the reference stacks them |
| tap targets under 40x40 | padding or `min-height: 2.75rem`; for icon buttons `inline-size/block-size: 2.75rem` |
| text under 12px | raise to 12 (labels) or 14 (body) |
| h1 below the first screen | reduce hero padding/min-height at that size |
| h2 not on the gutter | the section's container is missing or has extra padding |
| hN in many sizes | use the type role classes |
| images without width/height | add them (or `aspect-ratio`) to stop layout shift |
| menu doesn't open | `aria-expanded` and `aria-controls` wired, panel `id` matches, panel visible when `[data-open]` |
| infinite animations in reduced motion | stop them under `prefers-reduced-motion` |
| similarity / tone Δ | coarse signal only: compare.png shows which section drifts |

Spacing detail: `measure.mjs --page <page> --selector .section` prints the same table as `measure.mjs` on the reference band; compare the gap column line by line.

Shots render with `prefers-reduced-motion: reduce` so reveals don't hide content. Check hover and focus by hand once: `page.hover()` / `page.keyboard.press('Tab')` in a short Playwright snippet if needed.
