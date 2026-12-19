# Principles (check every section against these)

Condensed from the design principles kit. They decide the details the reference doesn't show.

## Spacing: the 4px scale

`2 · 4 · 8 · 12 · 16 · 20 · 24 · 32 · 40 · 48 · 56 · 64 · 80 · 96 · 112 · 128 · 160` px (`0.125 … 10rem`).
- Measure, don't guess: `scripts/measure.mjs` on the reference band and on your build, then compare the gap columns. Eyebrow → heading, heading → body, image → title, title → text, card → card.
- **Proximity**: space inside a group is clearly smaller than space between groups (label 8 → heading 20 → next block 48). Inside a component smaller than around it.
- Section padding: one value per page (80–128px desktop, 48–64px mobile).
- Use `gap` in grid/flex, not margins on items.

## Type

- Roles, not sizes: display, h2, h3, lead, body, small. 3–4 sizes per page. A clear jump between levels (ratio ~1.25–1.333).
- Line height: headings 1.05–1.2, body 1.5–1.7. Paragraphs max ~65ch. Headings `text-wrap: balance`, no one-word last lines.
- Body 16px; mobile body never below 16px in inputs (iOS zoom).

## Scale with confidence

A recreation that plays safe looks amateur next to its reference. Match the reference's scale, not a comfortable default:
- Headings as big as the reference (`measure.mjs --fit`); one big moment per section.
- Full width when the reference is full width: no 1200px container on a 1440 design with 32px gutters.
- Statement sections fill the screen; images bleed where the reference bleeds.
- Whitespace as generous as measured. Cutting a 160px gap to 96px "to tighten it" is a bug.
- Big numbers, big wordmarks, big buttons where the reference has them (a 72px-tall box button stays 72px).

## Hierarchy and emphasis

- One focal point per view: the headline and one primary CTA win the squint test.
- One primary CTA style, in the accent, used for nothing else. Secondary = outline or text. Labels are verbs ("Book a demo").
- 3–5 colours, one accent. Restraint reads as premium.

## Alignment

- Every section's content shares the page gutter. Left-align body text; centre only short headings.
- Same radius and shadow everywhere (1–2 radii + pill, 2–3 elevations).

## Images

- Same ratio inside one component (all cards 4:5, or all 10:7). Never stretch: crop (`object-fit: cover`).
- Text on images sits on a **gradient scrim** that fades to 0 opacity (`linear-gradient(to top, rgb(0 0 0 / .65), transparent 55%)`), never a solid band or hard edge.
- WebP, ~2× display size, lazy below the fold, width and height always.

## Interaction (Fitts, Hick, Jakob)

- Tap targets ≥ 44px with ≥ 8px between them. Whole cards clickable.
- 4–6 nav links. Logo top left links home. Current page `aria-current="page"`.
- Anything that scrolls sideways is operable everywhere: touch swipe, mouse drag, arrows or dots, keyboard.
- Every state designed: hover, focus-visible, active, disabled, loading, error, success.

## Motion

Hover/press 100–200ms, small reveals 200–300ms, panels 300–500ms. Ease-out entering. 12–24px travel. `transform`/`opacity` only. Never block reading.

## Premium checklist (before done)

No lorem ipsum, no placeholders, no drawn stand-ins · 2 fonts · consistent radius/shadow · real logos or text · gradient scrims · favicon, title, description, OG · images compressed · headings in order, one h1 · contrast 4.5:1.
