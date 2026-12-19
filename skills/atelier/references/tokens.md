# Tokens

Tokens are the page's vocabulary. Fill `assets/tokens.css` (or the project's theme) once, then use only tokens.

## Colour (from ref.json)

- `palette` is sorted by share. Largest light colour → `--color-bg`; the next tinted neutral (e.g. `#eae9e4`) → `--color-surface`; darkest → `--color-text` / `--color-inverse-bg`.
- `accent` → `--color-accent`. Hover: 6–8% darker. `--color-on-accent`: white if contrast ≥ 4.5:1, else near-black. If the accent fails 4.5:1 as text on bg, use it for fills only and darken a `--color-accent-text`.
- Muted text: a grey that still meets 4.5:1 on its background (#5f5f5f on white is the lightest safe value).
- Gradients seen in the image (hero glow, CTA band) are tokens too: `--gradient-cta: radial-gradient(...)` built from palette stops.
- Dark sections get their own pair (`--color-inverse-bg/text`), not ad-hoc values.

## Type

Families come from references/assets.md (identified, 1–2 families, self-hosted). Then sizes:
fit them from line **widths**, not ink heights (ink reads type ~10% small, and a wider or narrower
substitute face shifts every line break). For each role take one full line of the reference as it
breaks there, its width in design px from `measure.mjs`, and run:
`node scripts/measure.mjs --fit "Comprehensive, evidence-based=729" "functional medicine=485" --fonts fonts/fonts.css --family "Host Grotesk"`
It prints the size that sets each line that wide in your face. Snap to (px at the design width):

`12 · 14 · 16 · 18 · 20 · 24 · 28 · 32 · 40 · 48 · 56 · 64 · 72 · 80 · 96`

After the first verify, check line breaks in compare.png: a heading that wraps one word earlier than the reference is 2–4px too big, or its max-width is short. Desktop headings use `text-wrap: pretty` so the reference's breaks survive; ≤ 1024 balances (base.css).

**Go big.** Agents shrink type "to be safe"; the reference never does. Round every fit **up** to the next even px (49.4 → 50, 50.9 → 52), never down. Never size a heading down to fit a box you chose: widen the box (max-width = the reference's longest line). Hierarchy floors at ≥ 1440: display ≥ 3.5× body, h2 ≥ 2.75× body; at 375–480 the h1 is ≥ 40px and h2 ≥ 32px, and a heading may run 4–5 lines on a phone rather than shrink (verify.mjs warns below these).

**Fluid between steps.** Stepped tokens drop a heading by a whole step at 1439 vs 1440. Make display and h2 fluid from the design width down to 1024: `--text-h2: clamp(2.5rem, 0.75rem + 2.73vw, 3.125rem)` (min at 1024, max at the design width; slope = (max − min) / (W − 1024) × 100vw, intercept = max − slope × W). Below 1024 keep the steps.

Roles: `display` (hero h1, and every section h2 if they look the same size), `h2`, `h3`, `lead`, `body`, `small`. One size per role; if the reference shows 64 here and 60 there, that's one size. Display line-height 1.0–1.1, body 1.5–1.6. Weights: 3–4 in total.

## Space: 4px scale

`2 · 4 · 8 · 12 · 16 · 20 · 24 · 32 · 40 · 48 · 56 · 64 · 80 · 96 · 112 · 128 · 160` px. Nothing else (verify.mjs warns).
Read real gaps with `scripts/measure.mjs` (references/principles.md), never by eye.
- `--section-y`: the most common gap between sections, halved (each section pads top and bottom).
- `--gutter`: the left edge of the logo / first heading at the design width.
- `--gap-cards`: the gap between cards in the biggest card row (often 12–24px; measure it).

## Shape and depth

- Radius: measure the largest card radius → `--radius-card`; buttons usually smaller or pill (`999px`). Max two radii plus pill.
- Shadow: one card shadow, one raised (popovers). Soft and low-opacity; if the reference has none, use none.

## Snapping report

Anything you snapped more than 15% from what you measured goes in the final report.
