# Assets: real images, real logos, real fonts

The skill builds what it is given. It never draws stand-ins: no gradient "photos", no SVG blobs, no invented logo marks, no grey boxes. A good real image that is 80% right beats a drawing that is 100% the right colour.

Order for every asset: **1 what the user gave → 2 what the site already has → 3 found online → 4 text** (logos only). Script: `scripts/assets.mjs`. Behind a proxy on Node 22+: `NODE_USE_ENV_PROXY=1`.

## Photos and illustrations

1. Describe what the reference shows in 4–8 words: subject, setting, light, mood ("man in dark sweater at laptop, warm dim office").
2. `node scripts/assets.mjs image "<description>" --orientation landscape` searches Pexels and Unsplash (with `PEXELS_API_KEY` / `UNSPLASH_ACCESS_KEY`), then keyless Openverse and Wikimedia Commons, and writes `candidates.png`.
   If it prints NONE (no keys, rate limits): use your web search, e.g. `<description> site:pexels.com`, take the number at the end of each `pexels.com/photo/...-<id>/` URL, and run `assets.mjs sheet pexels:<id> pexels:<id> ...` (also `commons:<File.jpg>` or plain URLs).
3. Open `candidates.png` once (`sheet` also takes your own `img/*.webp` files: use it to check crops before building). It shows the real aspect ratio. Pick on: subject and pose, **light and mood** (overcast vs golden hour, muted vs saturated: a right subject in the wrong light reads as off), orientation, room for text where the reference puts text. Close the last gap with a light CSS filter (`saturate`, `brightness`) on the image, not a heavier scrim.
4. `node scripts/assets.mjs pick <n> --to img/hero.webp --width 2560 --aspect 16/10 --focus 0.6,0.45` → WebP plus a half-size `-1x` copy and a `CREDITS.md` line. Widths: hero 2560, half-width figures 1600, cards 900–1200, avatars 160.
5. Use the printed `srcset`. Hero: `fetchpriority="high"`, never lazy. Everything else: `loading="lazy" decoding="async"`, width and height set.

**Figma input: the file is the source.** Its illustrations, icons, logos and photos are the real assets: export them (`download_assets`: SVG for vector art, the raw image fills for photos, PNG at 2x for flattened art) instead of searching for look-alikes. Mark exported illustrations `data-art` on the `<img>` so verify knows they're the design's own art, not drawn stand-ins (and that a crop by their card is intended). The Figma Starter plan caps MCP calls: pull one `get_design_context` per section and one `download_assets` per section node (it returns every raw image and SVG under it), not one call per image.

Abstract backgrounds (gradients, glows) that are clearly CSS in the reference stay CSS. Product UI stays HTML (patterns.md). Everything photographic is a real photo.

## Logos

- **The page's own brand**: use the file the user gave or the site has. None given: **set the brand name as text** in the heading font, at the logo's size and weight. Never draw a mark, never use an icon as a logo.
- **Customer, partner, press, certification logos**: identify each (read it from the reference; low-res: search "<company> customers" or the brand's site), then `node scripts/assets.mjs logo "<Brand>" --to img/logos/<brand>.svg [--site https://brand.com]` (Wikimedia Commons wordmark → the brand's own header → Simple Icons). Show them in one treatment: same height (optically), `filter: grayscale(1)` and an opacity that keeps 3:1 contrast if the reference is grey.
- **Social and small UI glyphs** (Instagram, LinkedIn, YouTube in a footer): `node scripts/assets.mjs icon "LinkedIn" --to img/social/linkedin.svg` gets the monochrome Simple Icons glyph (falls back to an older release for brands it dropped). Never a full-colour logo in a row of glyphs. Show it as a mask so it takes the link colour: `<span class="icon" style="--icon:url(img/social/x.svg)">` with `background: currentColor; mask: var(--icon) center / contain no-repeat`.
- A logo you cannot identify or find: its name as text in the row's style. List it in the report.

## Fonts

1. Identify the real families. Known brand: web search "<brand> font" or fetch its site and read `font-family` / `@font-face`. Otherwise judge by shape (contrast, x-height, terminals, width).
2. Free (Google Fonts, Fontshare): use that exact family. Paid: the closest free match by shape. A substitute with a bigger x-height reads larger at the same size: size buttons, nav and labels to the reference's **box** (measured width and height), and drop the font size until the label fits it. **One or two families**, three to four weights in total. A text wordmark may use a third face for the logo only (verify counts families on text, so keep it to the logo element). Then fit sizes from line widths (tokens.md).
3. Self-host: `node scripts/assets.mjs font "Geist" --weights 400,500` → `fonts/*.woff2` + `fonts/fonts.css`; preload the display face.
4. Never reach for the usual AI defaults (Inter, Instrument Serif, Playfair Display, Fraunces, Space Grotesk, Poppins, DM Sans) unless the reference really uses them.

| Looks like | Free matches to try |
|---|---|
| High-contrast editorial serif (Exposure, Tiempos, GT Super) | Newsreader (light, display opsz), Source Serif 4 Display, Libre Caslon Display |
| Sharp modern serif (Canela, Reckless) | Gloock, Young Serif, Bodoni Moda |
| Neo-grotesk (Neue Haas, Helvetica, Söhne) | Geist, Host Grotesk, Schibsted Grotesk, Inter Tight |
| Geometric (Circular, Futura, Avenir) | Figtree, Outfit, Urbanist, Jost |
| Humanist (Gill, Frutiger) | Hanken Grotesk, Albert Sans |
| Mono labels | Geist Mono, JetBrains Mono, IBM Plex Mono |

## Report

List every asset with its source (`CREDITS.md`), every logo set as text, and the font substitutions.
