# Responsive patterns

Pick one per section in page.plan.md. The pattern name is the decision; the CSS is in `assets/base.css`.

## Never scroll sideways

No section, component or page may scroll sideways or show a horizontal scrollbar unless the reference asks for a visible scroller. Causes to avoid: `100vw` widths (they include the vertical scrollbar), fixed widths, negative margins without a clipping parent, long words. Bleeding a row to the screen edge: `margin-right: calc(50% - 50vw)` is wrong; put the row in a full-width wrapper with `overflow: hidden` (or `clip`) and pad its start to the gutter. verify.mjs runs with real scrollbars and fails any overflow.

## Swipe row (3+ cards in a row)

At ≤ 768 any row of three or more cards becomes a horizontal snap carousel. Desktop stays a grid.
- Cards 85% of the screen so the next one peeks. Gap 0.75rem. Dots below, centred, **0.5rem apart edge to edge** (the gap you see, not the flex gap between padded buttons: size each button to its dot and widen the tap area with `::after`), active dot elongates.
- The track has the page gutter as `padding-inline` and `scroll-padding-inline`, and a negative margin so it runs edge to edge. First card snaps `start` (lines up with the gutter, like every other left edge on the page), last snaps `end` (right gutter), the ones between snap `center`. So a card at rest is centred, but the row never starts or ends centred.
- Markup: `.swipeWrap > .swipe[data-swipe] > cards` plus `.dots[data-dots]` (atelier.js builds the dot buttons).
- Nested (a swipe row inside a padded panel): bleed the panel to the screen edge on mobile, or the cards end up ~55% wide. The track's negative margin must equal its own parent's padding, not the page gutter.
- A later desktop rule for the same track (`grid-auto-columns`) silently beats the mobile one: scope desktop-only columns with `min-width`.
- Desktop: when a row is wider than the screen (cards bleeding off the right edge, more cards than fit), it must still be usable with a mouse: `data-drag` on the track (click-drag to scroll, snaps on release) and prev/next buttons (`[data-prev]`, `[data-next]`, 44px, disabled at the ends) beside the heading or under the row. Keyboard: the track is focusable (`tabindex="0"`, `aria-label`) and arrow keys scroll it. Touch gets native swipe.
- Markup with controls: `.swipeWrap > .swipeBar > button[data-prev] + button[data-next]` and `.swipe[data-swipe][data-drag]`, dots as before.
- 2 cards: stack instead. 6+ small items (logos, chips): wrap into a grid or marquee, not a swipe row.

## Navigation

- ≥ 1025: inline links, actions right. Over a hero image: transparent, light text; it turns solid after scrolling past the hero (add `.isScrolled` on scroll > 8px) if the reference shows a sticky header.
- ≤ 1024: logo left, menu button right (`button[data-menu][aria-controls][aria-expanded]`, 44×44, icon swaps to ×). Panel: full screen, links large, primary action at the bottom. Escape and link click close it; body doesn't scroll behind it.

## Split (text | figure)

- 1920: two columns, the reference's ratio (often 5/7 or 1/1), top- or centre-aligned as shown.
- ≤ 1440: figure `flex: 0 1 45%` shrinks first.
- ≤ 1024: stack: eyebrow, heading, text, figure, button last. Figure centred, full width.
- Heading left + text right (intro split): at ≤ 1024 the text drops under the heading, same left edge.

## Hero over image

A real photo, `object-fit: cover`, `object-position` on the subject. A gradient scrim that fades to 0 opacity only where text sits (contrast 4.5:1 on the text area), never a solid band. Text block bottom-left as shown. At ≤ 1024, side cards go under the h1; at ≤ 480 the image can crop to a tighter focal point (`object-position`).

## Logo row

1920: one row, evenly spaced, grey (`filter: grayscale(1); opacity: .6` only for placeholder logos). ≤ 768: 3 × 2 grid or a slow marquee (pause on hover, stopped in reduced motion). Never a swipe row with dots. Logos cut or faded at the ends, or more than fit: a marquee at every width (`.loop.loopFade[data-loop][data-speed="36"]`, gap ≈ 2× logo height).

## Loop (seamless drift or infinite slider)

Anything cut off by the screen edges, or a slider that should never end. `.loop[data-loop]` (clips) `> .loopTrack` (flex row) `> items`. atelier.js clones the items (`aria-hidden`, `inert`) and wraps the position, so there's no gap or jump at any width. Options in behaviours.md: `data-speed` (px/s drift), `data-offset` (match the frame: `0.5` = half a card off the left), `data-drag`, `data-snap`, `data-autoplay`, `[data-prev]/[data-next]` and `[data-dots]` in the same `.swipeWrap`.
- Full-bleed (hero cards, case studies): the `.loop` is a direct child of the section, outside `.container`. Card widths in `rem` from the reference (they don't shrink with the screen; fewer show on smaller screens). ≤ 768: cards ~75–85% of the screen, same loop.
- Window = container (cards cut at the gutter): the `.loop` sits inside `.container`. Card width as a share of the window so the cut matches the frame. Size cards in container units (`container-type: inline-size` on the `.loop`, `width: calc((100cqw - 3 * var(--gap-cards)) / 3.32)`), never % of the track. ≤ 768: `80cqw`, dots under it, arrows hidden.
- Bleeds right only (window starts on the gutter, runs off the right edge): put the `.loop` in a full-width section and give it `margin-left: max(var(--gutter), calc((100% - var(--container)) / 2 + var(--gutter)))`. Cards then slide out at the gutter line, as the reference implies. Never pad the track: it breaks the wrap.
- Phones, container window: bleed the window to the screen edges with `margin-inline: calc(var(--gutter) * -1); padding-inline: var(--gutter)` so the next card peeks past the gutter.
- Never add `[data-swipe]` to a loop: it's its own scroller.

## Stats / numbers

4 → 2 × 2 at ≤ 768, 3 → stacked rows with a divider at ≤ 480. Numbers keep `font-variant-numeric: tabular-nums`.

## Product UI / dashboard panel

Rebuild it as HTML/CSS at the reference's proportions (it's part of the look), simplified: real text where readable, skeleton lines where not. At ≤ 1024 scale it inside its frame (`aspect-ratio` + container units on the panel only) or show a cropped, scrollable version (`overflow-x: auto` inside a rounded frame). Never shrink its text below 11px.

## Focus carousel (one card centred and highlighted, neighbours faded)

`.swipe[data-swipe][data-focus][data-drag][data-start="2"]`: atelier.js keeps the card nearest the centre `.isActive` (`aria-current`), clicking a side card brings it to the centre, and it re-centres after fonts, images or rotation change widths. Track `padding-inline: calc(50% - activeWidth / 2)`, every card `scroll-snap-align: center`. Parts that belong to the active card only (a tag above, a details card below) live inside each card and show with `.isActive`; side cards fade (`opacity`), never `display: none`. This row is a carousel at every width, so it doesn't take the phone swipe-row rules: undo base.css's ≤ 768 padding and start/end snaps, cards 75% of the screen at ≤ 480. Dots still go under it.

## Ticker (vertical list, one item lit)

`.ticker[data-ticker][data-start="n"] > ul.tickerTrack > li`: set the window height in CSS so items are cut at the top and bottom as in the reference; `.isActive` styles the lit item (white card, full opacity), the rest are dimmer. Mobile: same, window ~22rem tall.

## Tabs, pills, filters

- Tab sets: `[data-tabs]` with `[role=tablist] > button[role=tab][aria-controls]` and `[role=tabpanel]` (`hidden` when off). Optional `[data-tab-prev]`/`[data-tab-next]`, a `[data-tab-label]` that shows the current name (a "‹ Clinical Mentorship ›" pill), and `[data-tab-media] > img` whose `.isActive` matches the tab (a thumbnail strip beside a big picture: the thumbnails are the tabs). Arrow keys move along the tablist. Panels the reference doesn't show get draft copy (gaps.md).
- ≤ 768 filter pills: a horizontal scroll row (no dots, fade at the edge) or a `<select>` when there are 6+.

Auto-advancing tabs (a list beside a picture with one item lit and no arrows): `[data-tabs][data-autoplay="6000"]`, `.tabBar` inside each tab for the progress line.

## Chat / conversation panel

Rebuild bubbles, avatar labels, typing dots and the input as HTML on the reference's backdrop. `[data-sequence][data-step="900"][data-repeat="6000"]` plays it in; the markup is the reference's end frame. Typing dots: three spans with a staggered `@keyframes` pulse. The input is decorative unless the reference makes it a real form: `aria-hidden` the fake input and keep it out of the tab order.

## Stats band

`[data-count]` on each number (count-up once). Rows with a label left and a big number right keep their dividers; ≤ 768 the number drops under the label.

## Accordion / FAQ

`<details name="faq"><summary>Question <span class="plus"></span></summary><p>Answer</p></details>`: no JS, one open at a time through the shared `name`, `+` rotates 45° on `[open]`. Animate height with `interpolate-size: allow-keywords` and `::details-content` (browsers without it just open instantly). Hit area: the whole summary row, ≥ 44px tall on touch.

## Progress line under a row

`[data-progress] > span` inside the `.swipeWrap`: atelier.js sets `--visible` (share of the row on screen) and `--progress` (0–1). Width `calc(var(--visible) * 100%)`, moved with `translateX`. Pair it with the prev/next arrows; hide both on phones where dots take over.

## Video testimonial cards

Rebuild the frame (card, name chip with avatar, role). No video given: a real photo of a person speaking, and no play/mute control (a control that does nothing is a fake). With video: `<video muted playsinline loop autoplay poster>` and `button[data-mute]` beside it (atelier.js wires `aria-pressed`).

## Testimonial / quote

Image + quote side by side → stack at ≤ 1024, image first, max 28rem wide.

## Statement sections (100vh)

Big single-message sections (hero, results/CTA band, a full-bleed image section) fill the screen on desktop so they own the view: `min-height: 100vh; min-height: 100svh` at ≥ 1025, content laid out with flex (heading top, stats bottom). Cap with `max-height`-free content: if the content is taller, the section grows. Below 1025 they size to content (can be taller than the screen).

## CTA band

Full-bleed colour or gradient, heading + text left, actions right. ≤ 1024: stack, actions under the text, left-aligned; ≤ 480 actions full width.

## Footer

Brand + newsletter row, link columns, legal row. 4–5 columns → 2 at ≤ 768 (or accordions with `<details>` if there are 6+ long columns). Legal row stacks at ≤ 480.

## Forms

Inputs ≥ 2.75rem tall, labels visible (or `srOnly` with a placeholder only in inline newsletter fields). Inline input + button → stacked full width at ≤ 480.

## Tables / comparison

≤ 768: each row becomes a card, or the table scrolls inside its own frame with the first column sticky.
