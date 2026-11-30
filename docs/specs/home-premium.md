# Home premium pass A: larger display type

Product Owner decision 2026-11-30, after the prototype https://claude.ai/artifact/11VcAMeJ3tVmSpbBBAHga6. This sheet covers **PR A (type only)**. The card-to-case View Transition is PR B and gets its own brief.

Figma (page 「Portfolio｜整理版」), source of truth:
- Desktop 1920: `803:1799` (hero `803:1801`, About `803:1854`)
- Mobile 390: `803:1883` (hero `803:1885`, About `803:2070`)
- The older frames `360:3` / `474:1057` stay as history. Hidden layers are rejected ideas: ignore them, in particular the 「Selected Work」 heading blocks `805:2007` / `805:2010`.

No reference images ship with this sheet; the measurement table below is the contract.

## What changes
Only three text styles on Home and the spacing that depends on them. Copy, line breaks, colours of the headline, the 「瞬間」 loop, the featured reveal, cards, About lists, footer: unchanged.

| Element | Now (live, 1920 / 390) | New (1920 / 390) | Figma |
|---|---|---|---|
| Hero 「HELLO, I'M SYUAN CI」 (`.hero-eyebrow`) | Instrument Sans 600, 64 / 26 px, lh 1.2, `#111` | **Label**: Instrument Sans **500**, **14 / 12 px**, lh 1.2, letter-spacing **0.14em**, colour `--color-text-secondary` (`#5c5c5c`) | `803:1803`, `803:1887` |
| Hero headline `h1#home-heading` | Noto Sans TC 700, 64 / 30 px, lh 1.32, max-width 1080 px | Noto Sans TC 700, **142 / 42 px**, lh **1.12**, letter-spacing **−0.035em**, **no max-width** (full content width, 1728 at 1920) | `803:1804`, `803:1888` |
| About heading `h2#about-heading` | Noto Sans TC 700, 52 / 30 px, lh 1.32 | Noto Sans TC 700, **96 / 35 px**, lh **1.12**, letter-spacing **−0.035em** | `803:1858`, `803:2073` |

Line breaks: both headings keep their single authored `<br>` (after 「，」). The hero headline is **2 lines** at desktop widths and **wraps naturally to 3 lines** at 390 (「設計畫面，」 / 「也設計畫面之間的」 / 「瞬間。」 or wherever the browser breaks; the PO approved a natural wrap). The About heading is **2 lines** at every width.

## Tokens (`src/styles/tokens.css`)
Change the existing three tokens; add two. No other file defines these sizes.

| Token | New value | Check |
|---|---|---|
| `--font-size-home-eyebrow` | `clamp(0.75rem, 0.718rem + 0.131vw, 0.875rem)` | 12 px at 390, 14 px at ≥ 1920 |
| `--font-size-home-display` | `clamp(2.625rem, 7.396vw, 8.875rem)` | 42 px up to ≈ 568 px wide, 142 px at 1920. Proportional to the viewport (not a 390→1920 line) so line 2 「也設計畫面之間的瞬間。」 always fits on one line above 568 px: its length is ≈ 0.785 × viewport, the content width is ≥ 0.9 × viewport |
| `--font-size-about-display` | `clamp(2.1875rem, 1.216rem + 3.987vw, 6rem)` | 35 px at 390, 96 px at 1920 |
| `--line-height-home-display` (new) | `1.12` | used by both headings |
| `--letter-spacing-home-display` (new) | `-0.035em` | used by both headings |
| `--letter-spacing-home-label` (new) | `0.14em` | hero label only; the existing `--letter-spacing-label` (0.12em) stays for the other labels |

## Layout changes

### Hero (`src/components/home/HomeHero.astro`)
| Item | Now | New | Figma |
|---|---|---|---|
| Section padding | 390: 36 top / 48 bottom; desktop: 96 top / ≈ 98.8 bottom | **unchanged** | — |
| Stack gap label → headline → introduction (`.hero-copy` gap) | 28 px at every width | **390: 14 px** (label bottom 15 → headline top 29; headline bottom 170 → intro top 184). **Desktop (≥ 48rem): 28 px, unchanged** (Figma 26, the existing accepted difference) | `803:1886`, `803:1802` |
| `h1` max-width | 67.5rem | remove | `803:1804` is 1728 wide |
| Introduction, credentials, divider | — | unchanged | — |

Add the new 390 gap as a token, e.g. `--space-home-hero-stack-mobile: 0.875rem`, or use `--space-3-5` if you add one; do not hard-code px in the component.

### About (`src/components/home/AboutSection.astro`)
| Item | Now | New | Figma |
|---|---|---|---|
| 390 layout, label → heading gap (16), section padding | — | unchanged | `803:2071` |
| Desktop columns (≥ 64rem) | `37% 50%`, space-between | **`37.75% 50%`**, space-between (heading column 652 of 1728; body still starts at 50 %, x 960 at 1920) | `803:1856` 652 w, `803:1859` x 864 |
| Desktop heading size | token | `min(var(--font-size-about-display), 14.7cqi)` with the intro column as an inline-size container (ARCHITECTURE §10 already allows container queries). Reason: at 96 px each line is ≈ 648 px, which only just fits a 652 px column and would wrap at 1920 when a classic scrollbar takes 15 px, and at every narrower desktop. 14.7cqi keeps each authored line on one line in any column width; at 1920 it resolves to 95–96 px | — |
| Label → heading gap (desktop 20) | — | unchanged | `803:1856` |

## Acceptance

### Measurement table
Implementer fills it from the built page (computed styles, `getBoundingClientRect`, fonts loaded, reduced motion on so the featured runway does not move things) and pastes it into the PR. Review re-measures. Tolerance ±1 px unless noted.

| Check | 1920 × 1080 | 1440 × 900 | 390 × 844 |
|---|---|---|---|
| Label font-size / weight / letter-spacing / colour | 14 / 500 / 1.96 px / rgb(92, 92, 92) | 13.4 ±0.2 / same | 12 / 500 / 1.68 px / rgb(92, 92, 92) |
| Label height | 16.8 | — | 14.4 |
| `h1` font-size / line-height / letter-spacing | 142 (±0.5) / 159.04 / −4.97 px | 106.5 ±0.5 / 119.3 / −3.73 | 42 / 47.04 / −1.47 |
| `h1` line count (height ÷ line-height) | 2 | 2 | 3 |
| Label bottom → `h1` top | 28 | 28 | 14 |
| `h1` bottom → introduction top | 28 | 28 | 14 |
| Hero section height vs `main` | +95.3 (625.7 → 721.0) | measure, report | **+17.1 (511.9 → 529.0)** |
| Featured card media bottom (390) | — | — | ≤ 844 (expected ≈ 803, now 786), so it stays fully in the first viewport |
| About `h2` font-size / line-height | 95–96 / 1.12 × size | measure, report | 35 / 39.2 |
| About `h2` line count | 2 | 2 | 2 |
| About intro column width / content column left | 37.75 % of content / 50 % (x ≈ 952 with scrollbar, 960 without) | same rule | — |
| Horizontal scroll (`scrollWidth − clientWidth`) | 0 | 0 | 0 |

Also check 1024 × 768 and 768 × 1024: `h1` 2 lines, About `h2` 2 lines, no horizontal scroll. And 360 × 740: no horizontal scroll, `h1` fits the width (it may take 3 or 4 lines).

### Behaviour that stays
- 「瞬間」 loop: stroke and glint still line up with the word at the new size (the stroke is `em`-based; check visually at 1920 and 390 and attach a screenshot). Word colour stays rgb(31, 59, 214).
- Featured reveal: its runway and maths read layout at runtime; run `tests/e2e/home-opening.spec.ts` unchanged. If a value there is hard-coded from the old hero height, update only that value and say so in the PR.
- Header, cards, About lists, footer, reduced motion, no-JS page: unchanged.

### Performance and quality gates
- Lighthouse (home): performance ≥ 0.9, accessibility ≥ 0.95, CLS unchanged (~0). Report LCP for `/` at mobile. The `h1` is a likely LCP element; no new font file or weight may be added (Noto Sans TC 700 and Instrument Sans 500 are already loaded; check the network panel shows no new font request).
- axe passes on `/` at 1920 and 390 (label contrast `#5c5c5c` on the hero background is ≥ 4.5 : 1).

### Tests
Add to `tests/e2e/smoke.spec.ts` (chromium, fonts loaded, reduced motion):
- 390 × 844: label 12 px, `h1` 42 px and 3 lines, About `h2` 35 px and 2 lines, label→`h1` and `h1`→intro gaps 14 ±1, featured media bottom ≤ 844.
- 1920 × 1080: `h1` 142 ±0.5 px and 2 lines, About `h2` 2 lines and ≥ 94 px.
- 1024 × 768: `h1` and About `h2` 2 lines each.
The existing `preserves the explicit Figma heading breaks` test stays.

### Known existing differences (not in this PR)
At 390 the introduction renders at line-height 19.2 px (Figma 25) and the credentials block is 195 px tall (Figma 176). They predate this pass; do not change them here. Gates use the measured values.

### Out of scope
Copy, the 「瞬間」 loop timing, the featured reveal, card layout, case pages, the 404 / resume pages, the View Transition (PR B). Claude updates `DESIGN_SYSTEM.md` (type table rows 25–26 and the About row) after this merges.
