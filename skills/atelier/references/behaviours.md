# Behaviours: reading motion and interaction from a still

A screenshot is **one frame** of a page that moves. The designer left evidence of every behaviour in that frame: something cut off, a control, one item that looks different, something half-way through a change. Read that evidence for every section before you build, write the behaviour into page.plan.md, and build it so that **the first frame of the build is the reference**.

This is where agents lose the most: they build the frame and stop, so a row that should loop is a static row with a card chopped off, a ticker is a frozen list, a chat panel is a picture of a chat. A section is not done until its behaviour is built.

## The behaviour pass (intake step, every section)

Ask four questions of each band. `ref.mjs` prints an `edges:` cue per band to start you off.

1. **What is cut off, and by what?** The screen edge on both sides, the screen edge on one side, the content edge (container/gutter), the top and bottom of a panel, or nothing.
2. **Is there a control?** Arrows, dots, a counter (1/6), play, tabs, `+`, a chevron, a toggle, a handle.
3. **Is one item different from its siblings?** White among grey, larger, centred and sharp while others fade, underlined, coloured.
4. **Is something caught mid-change?** Typing dots, a half-filled bar, a half-visible line, a fading edge, a cursor, a blur on one side.

Then pick from the table. No cue → no motion beyond motion.md's defaults. **Never invent behaviour the frame doesn't point to**, and never leave out one it does.

## Cue → behaviour

| Cue in the still | Behaviour | Build |
|---|---|---|
| Row of cards/images cut by **both** screen edges, no arrows | Continuous drift, seamless loop | `.loop[data-loop][data-speed="28"][data-drag]` |
| Logos in a row, cut or faded at both ends (or more logos than fit) | Logo marquee | `.loop.loopFade[data-loop][data-speed="36"]` |
| Big words in one line cut by both edges | Text marquee | `.loop[data-loop][data-speed="60"]`, `aria-hidden` clones are automatic |
| Cards cut by both edges **and** arrows/dots | Infinite slider (arrows never disable) | `.loop[data-loop][data-snap][data-drag]` + `[data-prev]/[data-next]` |
| Cards cut by **one** screen edge (right), arrows near the heading | Slider that starts on the gutter and bleeds right; loops if there are 5+ cards or the brief says infinite | finite: `.bleedRight .swipe[data-drag]` (patterns.md); infinite: loop with `data-snap` and padding-left on the gutter |
| Cards cut at the **content edge** (gutter), arrows | Slider whose window is the container | `.container > .loop[data-loop][data-snap][data-drag]` |
| Cards cut on both edges in a dark/feature band, a heading + "see all" button | Slow drift with drag (case studies, work) | loop, `data-speed="20"`, hover reveals the card's text |
| Vertical list clipped at the top and bottom of a panel, one item highlighted | Vertical ticker: list steps up, the middle item lights | `.ticker[data-ticker][data-start="n"]` |
| List of items beside an image/panel, one item highlighted, no arrows | Auto-advancing tabs | `[data-tabs][data-autoplay="6000"]` + `.tabBar` |
| Tabs/pills with one active and a thin bar under it part-filled | Auto-advancing tabs with progress | same, the bar is `.tabBar` |
| One card centred and sharp, neighbours smaller or faded | Focus carousel | `.swipe[data-swipe][data-focus]` (patterns.md) |
| Chat bubbles, typing dots (•••), an input with a send button | Conversation plays in when seen, then repeats | `[data-sequence][data-step="900"][data-repeat="6000"]` |
| Steps or a checklist with ticks on some items | Steps tick in on scroll | `[data-sequence]` |
| Big numbers with units (24h, 98%, 3x, $2M) in a stats block | Count up once on view | `[data-count]` on each number |
| A stack of large lines (industries, values) over a photo or dark band | Lines brighten as they scroll past | `[data-scrub]` on the stack |
| Paragraph with some words dark and the rest pale | Text fills as you scroll | `[data-scrub]` on word spans |
| Nav link with a chevron (Pages ▾) | Dropdown menu | `[data-dropdown]` |
| Announcement bar above a light header | Header sticks, bar scrolls away; header gains a border when scrolled | `position: sticky` + `[data-header]` |
| Header over a hero, very long page | Header hides on scroll down, returns on scroll up | `[data-header="hide"]` |
| Rows with `+` / chevrons | Accordion | `<details name>` (patterns.md) |
| Play button on a photo/card | Video: plays inline muted, or opens a dialog | `<video>` / `<dialog>`; no video given → no play button (a fake control) |
| Cards in a row with one wider than the rest | Hover/focus expands a card, others shrink | CSS `flex-grow` on `:hover, :focus-within` |
| Cards overlapping like a deck, offset downwards | Cards stack while scrolling | `position: sticky; top: calc(6rem + n * 1rem)` per card |
| Inset image with a margin, next to a full-bleed one; or a photo with rounded corners at the top of a dark band | Image grows to full bleed on scroll | `[data-scrub]` driving `clip-path: inset()` |
| Image split with a vertical handle | Before/after compare | `<input type="range">` over two images, `clip-path` |
| Monthly / yearly switch with prices | Toggle swaps prices | radio pair + `:has()` or two `[data-price]` spans |
| Map/logo grid where one tile is highlighted | Hover highlight only | CSS |

When two rows match, prefer the one that needs no timer. When cues conflict (arrows **and** both edges cut), the control wins: the user drives it, and it loops.

## How each must behave

**Loops (`[data-loop]`).** Seamless: atelier.js clones the items (`aria-hidden`, `inert`) until there is no gap at any width, and wraps the position. Speed is px per second so it reads the same on every screen: logos 30–40, image cards 20–32, big text 50–80. Match the reference frame with `data-offset` (item widths to shift left at load: `0.5` puts half a card off the left edge, like the still). Hover, keyboard focus, off-screen and hidden tabs pause it (it eases to a stop, never jerks). Reduced motion: no drift, still draggable. Drag has momentum; `data-snap` settles on a card edge. Mobile: the same loop, touch-draggable, vertical page scroll still works. Items keep their real size; never squeeze cards to fit.

**Sliders that loop.** Arrows step one card with a 650ms ease-out; they never disable. Dots (`[data-dots]`) show the real card, not the clone. Keyboard: the viewport is focusable and ← → step.

**Ticker (`[data-ticker]`).** Window height is set in CSS (as in the reference, with items cut at both ends). Interval 2–3s, move 800ms ease-out. The highlighted item in the reference is `data-start` so frame one matches. The active style (white card, full opacity) transitions in 300–400ms. Hover pauses.

**Tabs with autoplay.** 5–7s per tab; a click stops autoplay for good (the user took over); hover pauses; the media swaps with a cross-fade, not a cut.

**Sequence (`[data-sequence]`).** The reference shows the end state, so the end state is the markup. Bubbles arrive 700–1000ms apart; typing dots are their own child and pulse (CSS keyframes) while visible. Repeat only for decorative demos, with a pause of 5s+.

**Count-up (`[data-count]`).** Once, 1.2–1.8s, ease-out, starting when 15% in view. The HTML holds the final text; numbers keep `tabular-nums` so nothing shifts.

**Scrub (`[data-scrub]`).** Progress comes from scroll position, never time. Finished state = reference (all lines bright). Opacity floor 0.2–0.3 so text never disappears.

**Every self-moving thing** (drift, autoplay, ticker, repeat) has a pause control: a visible one if the design has one, otherwise atelier.js adds a hidden button that appears on keyboard focus. Nothing moves under `prefers-reduced-motion`.

## Write it down

In page.plan.md each section gets a `behaviour:` line naming the cue and the build, e.g.

```
02 hero cards   behaviour: cut by both edges, no arrows → loop drift 28px/s, drag, offset 0.45
04 problems     behaviour: cut at gutter + arrows → infinite slider, snap, drag; ≤768 same + dots
06 how we move  behaviour: list clipped top/bottom, one white → ticker 2.6s, start 3
```

verify.mjs reads these lines: every `data-…` named in a behaviour line must exist on the page, and it runs each behaviour once with motion on to check it moves, loops without a gap and stops under reduced motion.
