# Motion

Atelier's own motion system: a few set durations and easings, one profile per site, one reveal style, a quiet hover set, reduced motion everywhere. It exists so a rebuild feels finished without moving more than its reference would. Behaviours the still points at (loops, tickers, sequences) come from references/behaviours.md first; this file is everything else, and the ceiling for all of it. `verify.mjs` checks it (the Motion block in report.md).

Motion never hides content: the markup is the reference frame, and the build's first frame must match it.

## 1. Pick the profile (intake, one line in page.plan.md)

Read it off the reference, not off taste. Write `motion: <profile>` in the plan and set `<html data-motion="…">`. tokens.css holds the values.

| Profile | When the reference looks like | Durations fast / base / slow | Rise | Stagger | Hover |
|---|---|---|---|---|---|
| `crisp` (default) | SaaS, product, clinic, law, finance, most corporate sites | 160 / 260 / 700ms | 1rem | 70ms | lift 4px, zoom 1.04 |
| `calm` | luxury, editorial, hospitality, wine, architecture: serif display, big photos, lots of air | 200 / 360 / 1000ms | 1.5rem | 100ms | no lift, zoom 1.03 |
| `lively` | playful brands: flat bright colours, illustrations, chunky borders and offset shadows, stickers | 140 / 240 / 560ms | 1.25rem | 50ms | lift 6px, zoom 1.05, `--ease-pop` on small icons only |

Mixed signals: pick `crisp`. A design file that states motion (Figma prototype, Smart Animate, a screen recording, the live site) overrides the profile: measure its durations and easings and put them in the tokens.

## 2. Tokens (tokens.css)

| Token | Use for | Never for |
|---|---|---|
| `--ease` | changes in place: hover colours, tabs, accordions, toggles | things arriving |
| `--ease-out` | arriving: reveals, load-in, menus and dropdowns opening | things leaving |
| `--ease-in` | leaving: menus closing, toasts out, at 0.75x the open duration | anything on screen that stays |
| `--ease-move` | an element travelling across the screen: slider steps, indicator sliding between tabs | hovers |
| `linear` | loops, progress bars, scrub | anything that starts and stops |
| `--dur-fast` | hover, press, colour, focus | |
| `--dur-base` | menus, dropdowns, accordions, tabs, header states | |
| `--dur-slow` | reveals, load-in, image zoom on hover | anything the user waits on |

Exits run at about 0.75x of the entrance. Bigger travel takes a little longer than small (a full-screen menu: `--dur-base` × 1.4). Nothing that responds to a click or hover takes longer than `--dur-base`.

## 3. Arriving: one load-in, one reveal style

**Load-in (the hero only).** `data-load` on the hero's content wrapper: its children (eyebrow, h1, lead, buttons, media) rise in once on page load, `--stagger` apart, 5 steps at most, finished within 1.5s. CSS only, so it runs without JS and is skipped under reduced motion. One `data-load` per page. Use it when the reference is a marketing page with a clear hero; skip it for content-heavy pages where people come to read.

**Reveal on scroll (below the first screen).** `data-reveal` on blocks, not lines: a section's heading group, a card grid, an image. Siblings stagger with `style="--i:n"` (n = 0–4; the cascade stays under 500ms). One style per page:

| `data-reveal` | What it does | Profile |
|---|---|---|
| (empty) | rise by `--rise` + fade | crisp, lively |
| `fade` | fade only | calm, dense pages |
| `clip` | image uncovers top to bottom (images only, alongside either of the above) | calm, photo-led pages |

Anything already on screen at load shows at once (atelier.js), so the first screen is complete at first paint. At most ~8 reveals per section; a page where every paragraph floats in reads as a template.

## 4. Responding: hover and press

Pointer devices only (`(hover: hover) and (pointer: fine)`); touch gets the pressed state. Add with `data-hover` (space separated):

| `data-hover` | Effect | Where |
|---|---|---|
| `lift` | `translateY(var(--lift))` + shadow, `--dur-base` | whole clickable cards |
| `zoom` | the image inside scales to `--zoom` within its frame, `--dur-slow` | cards and tiles with a photo |
| `nudge` | the last icon (arrow) moves 0.25rem | links and buttons with an arrow |

Buttons change colour (`--dur-fast`), never size; `.btn:active` presses to 0.98. Links: colour or underline. Icon buttons: background tint. Nothing grows more than 5%, lifts more than 0.5rem, or rotates unless the reference's icon says so (a `+` turning into `×` is fine).

## 5. Rules (verify.mjs warns on each)

- Animate `opacity`, `transform`, `clip-path` and colours. Never `transition: all`, never layout properties (`width`, `height`, `top`, `margin`, `padding`, `font-size`); accordions use `grid-template-rows`.
- Nothing over 1s except loops. No linear easing on anything that starts and stops.
- No decoration that never stops (pulsing badges, floating blobs, spinning stars) unless the reference shows it, and then it pauses off screen.
- At most two things moving on their own within one screen. The reference decides which.
- `prefers-reduced-motion: reduce`: every transition is instant, loops and tickers stand still, reveals and load-in are skipped (base.css and atelier.js do this; custom code must check the media query).
- Anything that moves by itself for more than 5s can be paused (atelier.js adds the control) and pauses on hover, focus and off screen.
- Speeds in px per second, not seconds per loop.
- No parallax on text, no scroll-jacking, no cursor followers, no typing effects, no page transitions unless the reference shows them.

## Defaults for components

| What | How |
|---|---|
| Header | background/blur fades in (`--dur-base`, `--ease`) after scrolling past the hero; hides on scroll down only if the reference's header is tall |
| Menu panel | opens `--dur-base` `--ease-out` (fade + 0.5rem slide), closes 0.75x `--ease-in`; links stagger 40ms |
| Dropdown | `--dur-fast` fade + 0.25rem drop |
| Accordion | `grid-template-rows` 0fr → 1fr, `--dur-base` `--ease`; the `+` rotates 45° |
| Tabs | panel cross-fades `--dur-base`; the indicator slides with `--ease-move` |
| Swipe row | native scroll snap; dots and arrows scroll smoothly; mouse drag follows the pointer and snaps on release |
| Logos marquee | `data-loop`, 30–40 px/s, eases to a stop on hover |
| Cards cut by both edges | `data-loop`, 20–32 px/s, drag with momentum |
| Slider arrows | one card per click, 650ms `--ease-out`, loops forever |
| Ticker | step every 2–3s, 800ms `--ease-out`, lit item fades in 300ms |
| Chat / steps | `data-sequence`, 700–1000ms apart, replay after 5s+ |
| Stats | `data-count`, once, 1.2–1.8s ease-out |
| Lines over a photo | `data-scrub`, 0.22 → 1 opacity with scroll |
