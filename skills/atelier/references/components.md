# Components

Reuse the project's component first. Otherwise build these, with every state, even if the image shows one.

| Component | Must have |
|---|---|
| Button | `<button>` or `<a>`; hover, active (1px press), focus-visible, disabled; 2 sizes; icon + label gap 0.5rem; min 44px tall on touch |
| Link | underline or colour change on hover; visible focus; external links `rel="noopener"` |
| Header | `<header>` with `<nav aria-label="Main">`; skip link to `#main`; menu button ≤ 1024 (patterns.md) |
| Image card (text on photo) | text where the reference puts it (often a label top-left and a title bottom-left); each on its own gradient scrim fading to transparent (`linear-gradient(to bottom, rgb(0 0 0 / .55), transparent 40%)` top, the reverse at the bottom); never a solid strip; hover zooms the image ≤ 1.04 |
| Card | one link per card (the heading's link stretched with `::after { inset: 0 }`), not a link wrapping blocks; hover lift ≤ 2px or image zoom ≤ 1.04 |
| Image | `<img alt width height loading="lazy" decoding="async">`; first hero image `fetchpriority="high"`, not lazy; `object-fit: cover` in a ratio box |
| Swipe row | patterns.md; dots are buttons with `aria-label` "Slide n of N" and `aria-current` |
| Loop / marquee | `.loop[data-loop] > .loopTrack`; clones aria-hidden + inert (atelier.js); pause on hover/focus; pause control; reduced motion still |
| Ticker | `.ticker[data-ticker] > ul > li`; `.isActive` style; window height set in CSS |
| Nav dropdown | `[data-dropdown] > button[aria-expanded][aria-controls] + [id]` panel; hover, click, Escape, click outside |
| Tabs | `role=tablist/tab/tabpanel`, arrow keys move, only the active tab in the tab order |
| Accordion / FAQ | `<details><summary>` or button + `aria-expanded` + region; animate height with `grid-template-rows: 0fr → 1fr` |
| Form field | visible `<label>`, `autocomplete`, error text tied with `aria-describedby`, `:user-invalid` styles |
| Newsletter | `<form>`, email input with label, button; success and error states (inline text, `aria-live="polite"`) |
| Stat | number + label in one element, `tabular-nums`; count-up only if the reference implies motion and never in reduced motion |
| Logo | the user's or site's file, else the brand name as text (assets.md); `<img alt="Brand">`; header logo links home |
| Footer | `<footer>`; link columns as `<nav aria-label>` + `<ul>` |
| Icons | one set only (Lucide by default, or the project's): stroke 1.5–2, `aria-hidden="true"` unless it's the only label |

## Markup habits

- Landmarks: `header`, `main#main`, `section[aria-labelledby]` per section, `footer`.
- Class names: follow the project. Standalone: one block class per section (`.hero`, `.features`), camelCase children (`.heroTitle`).
- Section structure: `<section class="section features"><div class="container">…</div></section>`. Full-bleed media sits outside `.container`.
- Content comes first in the source in reading order; reorder visually with grid only when the reference demands it.
