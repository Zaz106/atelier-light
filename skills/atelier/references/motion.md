# Motion

A still image can't show motion, so add the quiet default unless the reference says more. Motion is polish, never required to read the page.

## Defaults

| What | How |
|---|---|
| Section content | `data-reveal` fade-up 1rem, 700ms, `--ease-out`, once, stagger siblings 70ms with `style="--i:n"` (max 4 steps) |
| Hover | 160ms colour/background; cards lift ≤ 2px or image scale ≤ 1.04 over 500ms |
| Header | background/blur fades in 200ms after scrolling past the hero |
| Menu panel | fade + 0.5rem slide, 250ms; links stagger 40ms |
| Accordion | height via `grid-template-rows`, 250ms |
| Swipe row | native scroll snap; dots and arrows scroll smoothly; mouse drag follows the pointer and snaps on release |
| Logos marquee | 40s linear loop, paused on hover, off in reduced motion |

## Rules

- Animate `opacity` and `transform` only (plus colours). No layout properties, no `width`/`top` loops.
- Hero content is visible at first paint: no reveal on anything above the fold.
- Content must be visible without JS: the hidden state only applies under `.reveal` that JS adds.
- `prefers-reduced-motion: reduce` turns everything into instant changes (base.css does this). No infinite animation keeps running.
- No parallax on text, no scroll-jacking, no cursor followers, no typing effects unless the reference shows them.
