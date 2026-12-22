# Verify loop

```
node scripts/verify.mjs --page <url|file> --ref .atelier/ref/ref.png --design-width <W> --set quick    # each loop
node scripts/verify.mjs --page <url|file> --ref .atelier/ref/ref.png --design-width <W> --set core     # before done
```

Frameworks: run the dev server and pass its URL. Static: pass the file path. Needs Playwright (`npm i -D playwright && npx playwright install chromium` if missing).

## The loop

1. Run verify. Read `report.md`.
2. Fix FAILs, top to bottom (overflow first: it hides other problems).
3. Open `contact.png`. Look for: a section that breaks at one width only, cut-off text, uneven gutters, cards that don't peek on mobile, a hero h1 that falls below the fold.
4. Read the **Compare** block, then open `compare.png` and every `match-NN.png` it names. Fix, in this order: sections taller or shorter than the reference (ratio ⚠), boxes off by more than 8% (Boxes table), then words that read differently (Words list), then each section under the match bar at the places it lists.
5. Change the code, run again. Stop when PASS, every section is at the match bar or its gap is explained, and the images look right; or after 5 loops: report the rest.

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
| swipe row without dots / dots apart | add `.dots[data-dots]` after the track; dots 0.5rem apart edge to edge (buttons as wide as the dot, tap area via `::after`) |
| cards stacked, very tall | 3+ stacked cards on mobile: swipe row unless the reference stacks them |
| tap targets under 40x40 | padding or `min-height: 2.75rem`; for icon buttons `inline-size/block-size: 2.75rem` |
| text under 12px | raise to 12 (labels) or 14 (body) |
| h1 below the first screen | reduce hero padding/min-height at that size |
| h2 not on the gutter | the section's container is missing or has extra padding |
| hN in many sizes | use the type role classes |
| images without width/height | add them (or `aspect-ratio`) to stop layout shift |
| menu doesn't open | `aria-expanded` and `aria-controls` wired, panel `id` matches, panel visible when `[data-open]` |
| infinite animations in reduced motion | stop them under `prefers-reduced-motion` |
| cards cut off … but nothing moves them | the classic frozen frame: make it a loop or slider (behaviours.md) |
| the arrows of … do nothing | a hand-written slider whose arrows were clicked and nothing in the box moved, faded or changed: the script isn't running, the button isn't wired, or something covers it |
| loop doesn't drift / has a gap / next stops at the end | `data-speed` set? atelier.js loaded after the markup? track is the loop's first child, items are flex `none`? |
| ticker doesn't step, tabs don't advance | `data-interval` / `data-autoplay`, and the element is on screen (they pause off screen) |
| count-up ends on the wrong text | the HTML must hold the final value; one number per `[data-count]` element is safest |
| plan names data-… not on the page | a behaviour in page.plan.md wasn't built |
| moves with reduced motion | custom animation code must check `prefers-reduced-motion` |
| section ratio ⚠ (build vs ref height off by more than 8%) | vertical spacing or type size: `measure.mjs` on that band and on the build, gap by gap |
| match ⚠ (under the bar) | open its `match-NN.png`: tinted cells are where the build differs. The lines under the table name the element there. Usual causes: a heading that wraps on a different word (max-width), an element in the wrong column or offset, an icon in the wrong style, a missing divider |
| box off by more than 8% | size the box to the reference: padding and `min-height` for buttons and inputs, width for cards. With a substitute font, keep the box and shrink the label (assets.md), never the other way round |
| word looks different | read it in the reference: a wrong or misspelt word, or type in another size or font. If the copy is right and the font is a stand-in, say so and move on |
| tone Δ ⚠ | a background or a large fill in the wrong colour |
| hidden on the first screen until scrolled | atelier.js not loaded, or custom reveal code: the first screen is complete at first paint (motion.md) |
| transition: all / layout properties animated | name the properties; animate transform and opacity |
| transitions over 1s, linear movement | `--dur-slow` at most; `--ease` / `--ease-out` |
| infinite animation outside loops/tickers | remove it unless the reference shows it |
| N reveal styles / reveal travels Npx / stagger reaches Nms / N reveals in a section | one style per page, `--rise` 1–1.5rem, `--i` 0–4, reveal blocks not lines |
| N things move on their own within one screen | keep the ones the reference shows, at most two per screen |
| hover overdone | `data-hover` with the profile's `--lift` and `--zoom`; buttons change colour, not size |

Spacing detail: `measure.mjs --page <page> --selector .section` prints the same table as `measure.mjs` on the reference band; compare the gap column line by line.

Shots render with `prefers-reduced-motion: reduce` so reveals don't hide content. Check hover and focus by hand once: `page.hover()` / `page.keyboard.press('Tab')` in a short Playwright snippet if needed.

## Visual match (with `--ref`)

The heights and spacing checks say whether the page has the right rhythm; the match says whether it looks the same. Both run, at the design width, with the page laid out at exactly that width (no scrollbar), like the design frame.

- **match %** per section: structural similarity (SSIM) on 16px cells of the reference stretch and the build section, each cell allowed to slide 2px, or 5% of the letter size on big type (8px at most), where a stand-in font's strokes sit a few px off. 100% is the same picture. Photos are left out, of the score and of lining the two pages up, because stand-in stock photos can never match; a section that is mostly photo shows `photo`. Bar: 85% (70% when the reference is low-res, where text is mush). Renamed brands and drafted copy cost a few points: say so in the report rather than chase them.
- **where it differs**: up to three regions per weak section, named by the element under them, in section coordinates.
- **Boxes vs reference**: every button, input, card and chip with a visible edge is found in the reference by the same edge scan as in the build, so the sizes compare like for like. A side that touches a photo or another box is read from inside the box outwards. `≥` means the reference box is at least that big. `?` means that side couldn't be measured.
- **Words vs reference**: one wrong word barely moves a section's score, so each word is also looked up on its own, at its place and a few lines around it (a line may wrap elsewhere). It lists the ones that look different. Not checked: words under 3 letters, on photos or in moving rows, `data-copy` text, and low-res references. Similar words (meets/makes) can slip through, and text missing from the build shows in the section score, not here.
- **match-NN.png**: reference | build for the weakest sections, differing cells tinted, off-size boxes outlined. `match.json` has every number.

Sources of false alarms: a loop or slider caught at a different offset than the reference (match the frame with `data-offset`), dynamic text (dates, counts), and references that are not at the design width (run `ref.mjs --design-width`).
