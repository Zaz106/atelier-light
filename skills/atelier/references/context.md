# Context: build into the user's site, not next to it

Spend at most a few reads here. Goal: know what to reuse.

## Find out (stop when you know)

| Look at | Tells you |
|---|---|
| `package.json` deps | Framework (next, astro, nuxt, sveltekit, vite+react/vue), styling (tailwindcss, styled-components, sass), UI kit (shadcn via `components.json`, radix, mui) |
| `tailwind.config.*` or `@theme` in the main CSS | Existing colours, fonts, spacing, breakpoints |
| `:root { --… }` in global CSS | Existing tokens |
| `components/`, `src/components/ui/` | Button, Card, Header, Footer you must reuse |
| Layout file (`app/layout.*`, `src/layouts/*`, `index.html`) | Fonts loaded, header/footer already present |
| One existing page | Naming, file layout, how sections are written |

Use `grep -l` and `ls` over reading whole files.

## Decide

- **Project exists**: write the page where its pages live, in its language. Reuse its header, footer, buttons and tokens; add only the tokens the reference needs and the project lacks. Map the breakpoint ladder onto its system (Tailwind: set `screens` to the ladder with `max-width`, or use `max-*` variants; keep existing ones if the project already depends on them and say so).
- **The reference and the project disagree** (e.g. different accent): the reference wins for this page's content; the project wins for shared chrome (header, footer, buttons) unless the user asked for a redesign. Note it in the report.
- **No project**: create `index.html`, copy `assets/base.css`, `assets/tokens.css`, `assets/atelier.js` next to it, start from `templates/page.html`.

## Port the assets

`assets/base.css` holds patterns, not a framework. In Tailwind, express the same rules with utilities or a small `@layer components` block (the swipe row and dots need the CSS as written). In React/Vue, the behaviours in `atelier.js` become small hooks or components; keep the same ARIA.
