# Filling the gaps

The skill recreates what it is given; it does not design. "Gaps" are only what a still image cannot show (other states, other widths) and what it shows too small to read. Fill those so the page reads as if the same designer made all of it. Never add sections, decorations or brand elements the reference doesn't have. Don't ask the user; list everything in the report.

| Missing | Fill with |
|---|---|
| Unreadable text (low-res, tiny) | Copy that fits the page's subject and that section's role, at the same length and line count. Specific and plausible, never lorem ipsum. Keep every readable word exactly. |
| Hidden states (other tabs, accordion answers, carousel cards off screen) | Copy that fits, marked `data-copy="draft"` on the element. verify.mjs counts them; list them in the report for the user to replace. Facts you can't know (accreditation, prices) say what goes there instead of inventing it. |
| Photos | Real photos found online (references/assets.md). Never drawn or generated stand-ins. |
| The page's own logo | The user's file or the site's. Otherwise the brand name as text. |
| Other logos | Found online (assets.md); unidentifiable ones as text. Never boxes or invented marks. |
| Product UI / screenshots | Rebuilt in HTML/CSS (patterns.md), skeleton lines only where the text is unreadable. |
| Icons | Lucide (or the project's set) matching shape and weight. |
| Hover / focus / active / disabled | components.md states, in the page's accent. |
| Mobile and tablet layout | The plan's pattern per section (patterns.md, breakpoints.md). |
| Mobile menu | Full-screen panel, same links as desktop, primary action last. |
| Rows that overflow | Swipe, drag, arrows and dots (patterns.md): usable on touch and with a mouse. |
| Motion and interaction | The behaviour the cues point to (behaviours.md): loops, tickers, sequences, count-ups, dropdowns. Items the loop reveals that the frame doesn't show (the 5th card) get draft copy and real photos. |
| Form states | Inline success and error text, `aria-live="polite"`. |
| Page cut off at the bottom | End with a footer in the same style; don't invent sections. |
| Meta | `<title>`, description, `lang`, favicon, Open Graph title and description. |

When the reference and good practice disagree (tiny tap targets, 3:1 grey text, a solid band behind text on a photo), keep the look and fix the practice: bigger hit area, slightly darker grey, a fading scrim. Note it.
