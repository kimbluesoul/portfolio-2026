# Case pages: each work in its own colour tone (option A 「點綴」)

Product Owner decisions 2026-12-17, after the prototype https://claude.ai/artifact/BYFiisENg1AYugDZBsht29 (source [`work-tone/prototype.src.html`](work-tone/prototype.src.html); the images are left out of the repo copy):
- **Option A 「點綴」**: on a case page only the brand accent changes to the work's colour. Backgrounds, layout, type, media and the dark footer stay as they are. Options B (tinted page background) and C (full-colour hero block) were rejected.
- **The header changes too**: the logo and the active 「Work」 item use the work's colour.
- **Next project arrow uses this work's colour**, not the next work's colour. A page has one tone.
- **Colours for SSS, AMD, HUIFA and JHANYU come from the PO** (2026-12-17; SSS uses the 寶舖 brand colour). DURO and FITZONE come from the 2026 selected-works PDF (Figma `853:202`, `858:146`); 88Win from its own swatch 「主色」 in `88win.yaml`.

This is the 「作品色調」 item of the parking lot in `HANDOFF.md` (PO 2026-12-10 / 12-15).

**Status: ready for implementation** (all colours in, 2026-12-17).

## Scope
- **In:** the seven case pages `/work/<slug>/`.
- **Unchanged:** Home, About, Resume, 404 and the footer on every page (they keep the site blue `#1F3BD6`). The Home ambient layer, fan and list keep the site blue.
- **Out of scope:** any copy, layout or media change; Figma frames (the PO decides later if the case frames are recoloured); a tinted background; dark mode (the site has none).

## Tone table
`fill` = shapes, buttons, dots, the selection highlight. `text` = the colour for small text; it must reach **4.5 : 1 on `#FFFFFF`, `#F3F3F3` (canvas) and `#E6E6E6` (the header's active pill)**. `on` = text on a `fill` background, at least 4.5 : 1 against `fill`. `hover` = `fill` hover state (8 % darker in OKLCH lightness, measured once and written here). `soft` = text on a `fill` background in the link-card hover (replaces `--color-text-brand-soft`), at least 4.5 : 1 against `fill`.

| Work (slug) | fill | text | on | soft | hover | Source of `fill` |
|---|---|---|---|---|---|---|
| 88Win (`88win`) | `#0A6ABF` | `#085EAB` | `#FFFFFF` | `#DCEBF9` | `#0052A5` | `88win.yaml` swatch 主色 |
| DURO (`hwa-fong`) | `#F07C1E` | `#A04808` | `#1C2333` | `#1C2333` | `#D46300` | PDF `853:202` |
| FITZONE (`fitzone`) | `#F5C400` | `#7A5E00` | `#1C2333` | `#1C2333` | `#DAAA00` | PDF `858:146` |
| SSS (`sss`) | `#1E5D61` | `#1E5D61` | `#FFFFFF` | `#D6EAEB` | `#00474B` | PO 2026-12-17 (寶舖 brand colour) |
| AMD (`amd`) | `#172A88` | `#172A88` | `#FFFFFF` | `#DDE1F5` | `#0A0D6F` | PO 2026-12-17 |
| HUIFA (`huifa`) | `#014099` | `#014099` | `#FFFFFF` | `#D9E4F5` | `#00277F` | PO 2026-12-17 |
| JHANYU (`jhanyu`) | `#EE711D` | `#AC4900` | `#1C2333` | `#1C2333` | `#D25700` | PO 2026-12-17 |

Rules Claude used for the derived columns (the implementer copies the values and never computes them): `text` = `fill` if it passes, else the same hue darkened in OKLCH until it passes 4.5 : 1 on `#E6E6E6`; `on` = `#FFFFFF` if it passes 4.5 : 1 against `fill`, else `#1C2333`; `soft` = a light tint of the same hue if it passes against `fill`, else equal to `on`; `hover` = `fill` with OKLCH lightness − 0.08.

Measured contrast (WCAG 2.1). `text` on white / `#F3F3F3` / `#E6E6E6`: 88Win 6.56 / 5.92 / 5.26 (its swatch `#0A6ABF` gives only 4.40 on `#E6E6E6`, hence the darker `text`); DURO 6.13 / 5.53 / 4.91; FITZONE 6.12 / 5.52 / 4.91; SSS 7.52 / 6.77 / 6.02; AMD 12.19 / 10.98 / 9.76; HUIFA 9.57 / 8.62 / 7.67; JHANYU 5.66 / 5.11 / 4.54. `on` against `fill`: 88Win 5.49, DURO 5.69, FITZONE 9.55, SSS 7.52, AMD 12.19, HUIFA 9.57, JHANYU 5.24 (white gives only 2.99). `soft` against `fill`: 88Win 4.52, SSS 6.02, AMD 9.38, HUIFA 7.46.

## Architecture (ARCHITECTURE v1.31)
- The hex values of the tone table go into `src/styles/tokens.css` as primitives, five per work: `--tone-<slug>-fill`, `-text`, `-on`, `-soft`, `-hover` (Stylelint `color-no-hex` allows hex only in `tokens.css`; the lint config does not change). `src/styles/work-tones.css` holds one rule per work that only references them: `:root[data-work-tone='<slug>'] { --color-text-brand: var(--tone-<slug>-text); --color-bg-brand: var(--tone-<slug>-fill); --color-bg-brand-hover: var(--tone-<slug>-hover); --color-border-brand: var(--tone-<slug>-text); --color-text-on-brand: var(--tone-<slug>-on); --color-text-brand-soft: var(--tone-<slug>-soft); }`. Only these six tokens are redefined. `global.css` imports it right after `tokens.css`, in the same `tokens` layer. The attribute is `data-work-tone`, not `data-tone`, which the header already uses for its inverse state.
- The case route passes its slug to `BaseLayout`, which renders `data-work-tone="<slug>"` on `<html>` as a static attribute (no inline `style`, so the CSP is untouched). Other pages render no attribute and keep `tokens.css` values.
- The footer must not follow the tone: it keeps its own tokens; if any footer rule reads one of the six tokens, the footer root resets them to the `tokens.css` values.
- The highlighter rule is one class switch in `AccentText.astro` / `.accent`, driven by a `:root[data-work-tone='fitzone']` selector in `work-tones.css` (CSS only, no JS).
- No content-schema change: the slug is the key.

## What changes colour
Everything below already reads the brand tokens; the tone only redefines the tokens on the page, so no component needs a new colour rule except the highlighter case.

| Element | Token today | With the tone |
|---|---|---|
| Header logo, active 「Work」 text | `--color-text-brand` | `text` |
| Hero eyebrow 「CASE STUDY 0x · …」, section eyebrows, story titles, Details compare captions | `--color-text-brand` | `text` |
| Accent words `**…**` (hero headline, Overview heading, section headings) | `--color-text-brand` (`.accent-emphasis`, `.accent`) | `text`, except `mark` works (below) |
| Link cards hover / focus fill, Next arrow circle, carousel buttons, skip link, `::selection` | `--color-bg-brand` / `--color-text-on-brand` | `fill` / `on` |
| Link card description on hover | `--color-text-brand-soft` | `soft` |
| Button hover | `--color-bg-brand-hover` | `hover` |
| Focus ring | `--color-border-brand` | `text` (a focus ring needs 3 : 1, `text` always passes) |
| Plain links in case copy | `--color-text-brand` | `text` |

**Highlighter (`mark`) works: FITZONE only.** Its `fill` is too light for coloured words, so accent words stay `--color-text-primary` with a highlighter stroke of `fill` behind the lower 38 % of the line box (as in the prototype: `background-image: linear-gradient(fill, fill)`, `background-position: 0 88%`, `background-size: 100% 38%`, `background-repeat: no-repeat`, `box-decoration-break: clone` so wrapped lines each get a stroke). Any later work whose `fill` fails 3 : 1 on white uses the same rule.

**Not changed:** the footer (it keeps `--color-project-accent-soft` and `--color-text-brand-on-inverse-hover` in the site blue), the header's inverse tone over dark sections (`data-tone="inverse"` on the header, white logo), the Home 「瞬間」 stroke and glint (Home only).

## Page transitions
The tone belongs to the page, so it arrives with the page: Home → case morph (800 ms) and case → case (280 ms crossfade) need no extra motion; the header simply shows the new tone in the incoming snapshot. No colour animation on load. Reduced motion: unchanged.

## Acceptance
- On each of the seven case pages at 1920 and 390, every element in the table above shows the tone value (computed style); the PR pastes a table of computed `color` / `background-color` for: logo, active nav item, hero eyebrow, one accent word in the hero headline, Overview eyebrow, Next arrow circle, link card hover background (desktop only).
- FITZONE accent words: computed `color` = `#1C2333` and a `background-image` stroke in `#F5C400`.
- Home, About, Resume, 404 and every footer: computed brand colours still `#1F3BD6` (one E2E assertion per page type).
- A unit test reads the tone values and fails if any `text` is below 4.5 : 1 on `#FFFFFF`, `#F3F3F3` or `#E6E6E6`, or any `on` / `soft` is below 4.5 : 1 on its `fill`, or if a project has no tone.
- axe on every case page: no new colour-contrast violation.
- Lighthouse budgets unchanged (the change is CSS only, no JS).
