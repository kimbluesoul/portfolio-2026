# Home hero, phone: vertical fan (390)

Product Owner decisions 2026-12-15: direction 混合版 (HANDOFF 「下一次網站改版方向」), the PO's own frame **`885:2147` 「B 首屏 · 扇形」** for the phone hero, the swipe rules tested in the prototype https://claude.ai/artifact/Y184ebgZXumkS7Xj8eTUVM (closed; the real build is the test). Answers to the open questions (2026-12-15): phone first, desktop later (see Scope); card images = each work's homepage first screen from Figma, full width, never cut at the sides, rounded corners; the intro line and the three credentials leave the phone hero; tapping the main card opens that work.

Figma reference at 1×: [`home-vfan/figma-mobile.jpg`](home-vfan/figma-mobile.jpg). Figma wins over this sheet; raise any difference in the PR.

## Scope
- **Below 48rem only** (the site's layout switch point, ARCHITECTURE §10).  **Release (PO 2026-12-15):** the phone PR stays on its branch preview and merges together with the desktop fan, so production never shows a new phone hero next to the old desktop hero. At 48rem and up the Home hero stays exactly as it is today: same markup, copy, height and gates. The desktop fan (`873:16`) is a later, separate spec.
- Home only. Everything after the hero (the featured card and `<featured-reveal>`, the card grid, About, footer) is unchanged. The live ambient layer (#134) stays behind the new hero.
- **Out of scope:** desktop fan and the scroll morph into the list (the phone scroll transition into the featured card is in scope since round 8, see below); the 390 list redesign (`873:174`); per-work colour tones; a View Transition morph from a fan card into the case hero (fan cards carry no `data-vt-*` attribute in this PR); autoplay (never: WCAG 2.2.2).

## Page-level
| Item | Value |
|---|---|
| Hero box | Starts at the header's bottom edge, ends at page y **844** at 390 × 844 (Figma frame height), so the hero fills the first screen and the featured card starts below the fold. The hero height is a fixed px value at every width below 48rem (not `svh`). |
| Background | `--color-bg-canvas` + the ambient layer. **Round 2 (PO 2026-12-15):** below 48rem the orbit **lines** drop to opacity **0.08** (new token `--opacity-home-ambient-orbit-line-mobile`); the orbit dots (0.30), the wash and every value at 48rem and up stay as they are. (Figma's frame fill `#e9eaee` is the PDF cover colour; the live site keeps its canvas. PO confirmed 2026-12-15.) |
| Horizontal | Type block: left edges as listed, measured from the viewport's left edge. Fan, caption, dots and 「Selected Work ↓」 are **centred on the viewport**; every x below is given at 390 and as an offset from the centre line (195). No horizontal page scroll at 360. |
| Clipping | The fan layer clips at the hero box (sides and bottom), like the Figma `Fan` frame. Cards may overlap the type block area; the type block stays above them. |
| Text colours | The site tokens from #136: `--color-text-primary` (Figma still shows `#111`), `--color-text-secondary` (Figma `#5c5c5c`), `--color-text-brand` (`#1f3bd6`, same in both). |

All y values are **page coordinates at 390 × 844, scroll 0** (Figma frame y; the Figma header is 66.2 tall). If the live phone header has a different height, keep the page y values below and report the header bottom in the PR.

## Copy and type (render order)
| # | Element | Copy (verbatim) | Figma | Font | Size / line height | Tracking | Colour | Box top-left at 390 |
|---|---|---|---|---|---|---|---|---|
| 1 | Display line 1 | `UI/UX designer,` | `885:2148` | Instrument Serif Italic 400 | 40 px / normal | −0.4 px (−1 %) | text-primary | x 24, y 110 |
| 2 | Display line 2 | `SYUAN CI` | `885:2149` | Instrument Sans 700 | 64 px / normal | −2.24 px (−3.5 %) | text-brand | x 21, y 152 |
| 3 | Name | `周泫淇` | `885:2150` | Noto Sans TC 700 | 22 px / normal | 0 | text-primary | x 24, y 236 |
| 4 | Focus line | `介面設計・設計系統・互動設計・動態設計` | `885:2151` | Noto Sans TC 400 | 14 px / normal | 0 | text-secondary | x 24, y 272 |
| 5 | Caption title | per work, see Works table (`01 — 88Win`) | `885:2181` | Instrument Sans 700 | 20 px / normal | 0 | text-primary | x 45 (= main card left), y **535** (Figma 649) |
| 6 | Caption label | per work (`線上娛樂城・PC / H5 / App`) | `885:2182` | Noto Sans TC 400 | 14 px / normal | 0 | text-secondary | baseline-aligned with 5; gap 5 right edge → 6 left edge **10 px** |
| 7 | Dots | 7 dots | `885:2183` | — | active 20 × 6, others 6 × 6, radius 3, gap 8 | — | active text-brand, others `#c7c9d1` (new token) | group 104 × 6 at y **585** (Figma 699), centred (x 143 at 390) |
| 7b | Prev / next arrows (round 2, PO 2026-12-15) | `‹` `›` | — (not in Figma yet; check on the branch preview) | inline SVG chevron, 16 × 16, stroke 1.5, round caps | — | — | icon text-brand; circle fill `--color-bg-surface` (white), **no border**, shadow `0 2px 8px rgb(20 23 36 / 12%), 0 1px 2px rgb(20 23 36 / 8%)` (round 4, PO 2026-12-15: option A) | two buttons on the dots row: hit area 44 × 44, visible circle 36, centre y **588** (= dots centre); left button centre x **113** (centre − 82), right **277** (centre + 82), i.e. 16 px from the dots group to each visible circle |
| 8 | Scroll cue | `Selected Work ↓` | `885:2180` | Instrument Sans 700 (arrow from the existing arrows face) | 14 px / normal | 0 | text-brand | centred, y **676** (Figma 721; does not move with the fan group; round 6) |

- Lines 1 + 2 form the phone **`h1`**, read as 「UI/UX designer, SYUAN CI」. Exactly one `h1` is exposed at any width: below 48rem the current headline block is `display: none`; at 48rem and up the new block is `display: none`.
- The current eyebrow, headline, introduction and credentials are not shown below 48rem (PO 2026-12-15). Their content stays in `site.yaml`; nothing is deleted.
- New copy goes to `site.yaml` (`hero.mobile`: `display` = lines 1 / 2, `name`, `focus`, `cue`). Instrument Serif Italic is used only for line 1.
- Scroll cue: a link to `#work`.

## Works (caption text and card order)
Order = the site's `order` field, so the numbers always match the list below the hero. Caption = `NN — <fan title>` + label. New per-project content field `fan: { title, label, image }` (required).

| Order | Slug | Caption title | Caption label | Card image source (Figma page `360:2`) |
|---|---|---|---|---|
| 01 | 88win | `01 — 88Win` | `線上娛樂城・PC / H5 / App` (Figma) | `360:272` |
| 02 | hwa-fong | `02 — DURO` | `華豐輪胎・品牌網站` | `360:1763` |
| 03 | fitzone | `03 — FITZONE` | `健身房・品牌網站` | `360:1537` |
| 04 | sss | `04 — SSS` | `超透明提案・活動頁面` | `360:1811` |
| 05 | amd | `05 — AMD` | `康健生醫・企業網站` | `360:2237` |
| 06 | huifa | `06 — HUIFA` | `匯發營造・企業網站` | `360:2446` |
| 07 | jhanyu | `07 — JHANYU` | `展裕建設・企業網站` | `360:2026` |

Labels 02–07 come from the prototype the PO reviewed (only 01 exists in Figma). The prototype numbered JHANYU 05 / AMD 06 / HUIFA 07; the site order is AMD 5, HUIFA 6, JHANYU 7, and the site order wins. PO confirmed the labels and the numbering 2026-12-15.

## Media
- One image per work: `src/assets/projects/<slug>/fan-card.jpg`, **1152 × 582** JPG q90 (ratio 1920 : 970; 1152 is the widest size every source supports). Full width, top never cut, only the bottom cut; HUIFA is its whole first screen. Content = the top of the work's full homepage screenshot, **full page width, cut only at the bottom** (PO: never cut at the sides). Delivered by Claude's asset-only PR first; the implementation PR only wires them.
- Rendered with `ResponsivePicture` and a `MediaSlot` `{ width: 300 }` → files of exactly 300 and 600 px wide, `sizes="300px"`. source ratio = slot ratio, so nothing is cropped in CSS.
- The main card at first load (01) is `loading="eager" fetchpriority="high"`; the other six are `loading="lazy" decoding="async"`.
- **At 48rem and up, no fan image may be downloaded** (check the network log at 1920). The PR states how (for example a `<source media="(min-width: 48rem)">` pointing at an empty image, if the CSP allows it, or rendering the eager attributes only for the phone).
- `alt=""` on card images: each card's link carries the name (see Accessibility).

## Fan geometry
Card: **300 × 152** (ratio 1920 : 970, PO 2026-12-15: every card takes the HUIFA homepage ratio, because that page does not scroll; Figma still shows 300 × 188), radius **10**, image clipped to the radius. Shadow on every card: `0 16px 32px -6px rgb(20 23 36 / 0.18), 0 2px 6px 0 rgb(20 23 36 / 0.08)` (Figma `#1417242e`, `#14172414`). Card opacity applies to the whole card including its shadow.

**Caption position (PO 2026-12-15):** with the shorter card the gap from the main card bottom (616) to the caption would grow from 15 to 33 px, so the card centres stay and the caption, dots and cue move **up 18 px**: caption 631, dots 681, cue 703 (Figma still shows 649 / 699 / 721). The gap is back to Figma's 15 px.

**Round 5 position (PO 2026-12-15, tuned in a mock after a real-phone check):** the main card still sat too low. Every card centre, the caption, dots and arrows move **up another 56 px** together (x, rotation, sizes and gaps unchanged); the scroll cue does **not** move with them and goes to y **712**, near the bottom of the first screen. The card above (slot −1) fades to opacity **0.15** (was 0.35) so it stays quiet where it now reaches the name / focus lines (its top corner is about y 263; the focus line ends about y 292). Results: main card top 368, caption 535, dots 585, arrows centre y 588, cue 712. The type block and the hero box (bottom 844) do not move.

**Round 6 cue (PO 2026-12-15):** in the PO's iPhone screenshot Safari's bottom toolbar starts at about page y 712, so a cue at 712 sits under it. The cue moves to y **676** (bottom about 693, about 20 px clear of the toolbar). Nothing else moves. The round 5 text above that says 712 is superseded.

**Round 7 fade (PO 2026-12-15, after a real-phone check):** the cards above and below were still too strong. PO picked option C of four (compared on the branch preview at 390 × 844): slot −1 **0.10** (was 0.15), +1 **0.08** (was 0.10), ±2 **0.03** (was 0.05). Only these four opacity keyframes change; positions, rotation, ±3 (0), the linear blend, shadow and everything else stay. The round 5 text above that says 0.15 is superseded.

**Arrow buttons, round 4 (PO 2026-12-15, after a real-phone check):** the outline-only circles were too faint on the hero background, so the visible 36 px circle becomes a white button with a soft shadow, matching the white fan cards (PO picked option A of four: white + shadow, white + grey border, pale blue, solid brand blue). Values in row 7b. Pressed (`:active` / `[data-pressed]`): opacity 0.7 and only the small shadow layer (`0 1px 2px rgb(20 23 36 / 8%)`), 120 ms. Hit area, positions, icon and focus ring do not change.

**Round 2 position (PO 2026-12-15, after a real-phone check):** the whole fan group sits too low and the cue runs into Safari's bottom toolbar, so every card centre, the caption, dots, arrows and cue move **up 40 px** together (x, rotation, opacity, sizes and gaps unchanged). (Superseded by round 5 below; the numbers in this spec are the round 5 values.) The type block and the hero box (bottom 844) do not move.

Each card has a continuous slot position `s` (0 = main). Its card **centre**, rotation and opacity come from these keyframes and a **linear blend** between neighbouring keyframes. Rotation positive = clockwise.

| Slot | Centre x at 390 (offset from 195) | Centre y (page) | Rotate | Opacity | Source |
|---|---|---|---|---|---|
| −3 | 300 (+105) | 99 | 38° | 0 | extrapolated, invisible |
| −2 | 252.2 (+57.2) | 231.7 | 24° | **0.03** (round 7; Figma 0.05) | `885:2192` |
| −1 (previous work, above) | 205 (+10) | 364 | 10° | **0.10** (round 7; round 5 0.15; Figma 0.35) | `885:2153` |
| 0 (main) | 195 (0) | 444 | 0° | 1 | `885:2156` (box 45, 368 at 300 × 152) |
| +1 (next work, below) | 200 (+5) | 564 | −5° | **0.08** (round 7; Figma 0.10) | `885:2155` |
| +2 | 215 (+20) | 664 | −10° | **0.03** (round 7; Figma 0.05) | `885:2154` |
| +3 | 230 (+35) | 764 | −15° | 0 | extrapolated, invisible |

- **Loop:** 7 works fill slots −3 … +3. `s = wrap(index − position)` into (−3.5, 3.5]; beyond ±3 the ±3 keyframe applies (opacity 0), so the wrap jump is invisible.
- **Start:** 01 main; 07 above (−1), 06 (−2), 05 (−3); 02 below (+1), 03 (+2), 04 (+3).
- **Stacking:** nearest the centre on top (smaller `|s|`); at equal distance the card below (`s > 0`) is on top (Figma layer order).
- Only `transform` and `opacity` change (ARCHITECTURE §8). Non-main cards (`|s| ≥ 0.5`) do not receive pointer hover styles.

## Interaction
| Input | Behaviour |
|---|---|
| Horizontal drag (touch / pen / mouse) | The fan follows the finger: **130 px = one slot**, clamped to ±1 slot. **Finger left = previous work** (the card above drops into place); **finger right = next work** (the card below rises). |
| Release | Moves **exactly one work** in the drag direction if moved > 0.25 slot (32.5 px) **or** release speed > 0.3 px/ms; otherwise snaps back. Never two works from one swipe. |
| Vertical drag | Scrolls the page (`touch-action: pan-y` on the fan). A gesture is horizontal only when its first 10 px move more in x than in y. |
| Tap main card / caption | Opens that work's case page (normal link navigation). |
| Tap a visible non-main card | Goes to that work (no navigation). |
| After a drag | The `click` that follows a drag never navigates. `pointercancel` never counts as a tap. |
| Keyboard (focus on the fan) | ← and ↑ previous, → and ↓ next; Enter opens the main card's work. |
| Two-finger trackpad swipe | Fingers left = previous, right = next; one step per gesture; horizontal wheel events over the fan call `preventDefault` (blocks the browser's back swipe), vertical ones do not. |
| Arrows `‹` / `›` (round 2) | `‹` = previous work (same as finger left), `›` = next (finger right). One step per tap, same 800 ms tween; the fan loops, so neither button is ever disabled. Pressed state: icon and circle to text-brand at 0.7 for 120 ms. |
| Dots | Position indicator only, not buttons (7 dots at a 14 px pitch are below the 24 px target size, WCAG 2.5.8). Active = the main work. Width / colour change: 250 ms. |

Motion:
- One step (or a tap on a card two slots away): **800 ms**, ease-out cubic (`1 − (1 − t)³`), from the current position to the target. A new input during a step starts from wherever the fan is.
- Caption: when the main work changes, fade out 140 ms, swap text and link, fade in 140 ms.
- **Reduced motion:** steps jump with no tween, caption swaps with no fade; drag still follows the finger.
- **No JS:** the start pose is server-rendered by CSS (01 main); every card is a plain link to its case; no dots state change.

## Scroll transition: fan → featured card (round 8)
PO decision 2026-12-15, after feeling the prototype https://claude.ai/artifact/F5q9TJg3QU95mm32GBJ5rR (source `pf-backup/scroll-proto/scroll.src.html`): **every work morphs** (prototype option 「一律變形」, PO later the same day; it replaces the first pick 「自動」). Scrolling down moves and grows the main card, whichever work it is, into the featured card. The featured slot always shows 01 88Win, so for any other work the picture changes to the 88Win picture halfway through the morph (PO accepted this; the alternatives "land on the work's own list card", "turn the fan back to 88Win first" and "make the featured slot follow the main work" were rejected).

Scope: below 48rem only, with JS and without reduced motion (the same gate as `<featured-reveal>`). The transition is **scroll-linked**: it follows `scrollY` and plays backwards when the user scrolls up; there is no time-based animation. At scroll 0 everything is exactly as in the sections above.

**Distance.** `D` = the scroll at which `<featured-reveal>` reaches full size (its grow distance; **530** at 390 × 844, measured on the #139 preview). Use the measured value, not a constant. `p = clamp(scrollY / D, 0, 1)`; `e` = ease-in-out cubic of `p` (`p < 0.5 ? 4p³ : 1 − (−2p + 2)³ / 2`). `smoother(x)` = the smootherstep already in `featured-reveal.ts`.

**Fan parts**
| Part | Value |
|---|---|
| Fan cards other than the main card | opacity × `1 − smoother(clamp(scrollY / (0.45 D)))` (gone at 239 px) |
| Caption, dots, arrows, scroll cue | opacity `1 − smoother(clamp(scrollY / 160))` |
| Fan input (swipe, arrows, keys, wheel) | ignored while `scrollY > 0.1 D` (53 px); a step already running finishes first. The moving card shows the main work at each frame (the target index during a step). |
| Hero fade from `<featured-reveal>` | unchanged (opacity `1 − 0.55 × progress`, −28 px); the morph layer below is **not** faded by it |

**Morph (every work)**
| Part | Value |
|---|---|
| Start rect | the main card's rect at the current scroll (300 × 152, top 368 at scroll 0; it scrolls with the page and includes the hero's −28 px shift) |
| End rect | the featured window's **visible** rect at the current scroll (its `clip-path` box: 350 × 200 at progress 0, 390 × 388 at progress 1) |
| Moving card | rect = `lerp(start, end, e)`; corner radius 10 → 0; card shadow alpha × `(1 − e)` |
| Picture inside | layer 1 = **the main work's** fan image (88Win, DURO, …), covering the rect, top-anchored, opacity 1 while `e < 0.6`, 0 from `e` 0.6 (layer 2 covers it fully by then; PO 2026-12-15 short cross-fade, was 1 until `e` 0.8 then a fade). Layer 2 (on top) = the featured card's own picture (PC poster + phone poster, same layout as the featured stage), centred in the rect, scale `lerp(rectWidth / 350, stageScale, e)`, opacity `smoother(clamp((e − 0.45) / 0.15))` (PO 2026-12-15 short cross-fade, about 80 px of scroll at 390 × 844; was `(e − 0.3) / 0.45`). For 88Win both layers show the same work; for every other work this is the picture change. |
| Real main fan card | opacity 0 while `0 < p < 1` (the moving card stands in for it) |
| Real featured window | opacity 0 while `0 < p < 1`, 1 at `p ≥ 1`; at `p = 1` the moving card equals the window exactly, so the swap is invisible. The featured videos play as today once the window is shown. |

**Architecture.** `<featured-reveal>` owns the transition (it already reads scroll and drives the featured window); it reads `<work-fan>`'s `data-index` and main card and writes the fan's scroll state; `<work-fan>` keeps owning swipes and steps and ignores input as stated above. The moving card is one extra element in the Home markup below 48rem (`aria-hidden="true"`, hidden until used), outside the fan's clipping layer. Only `transform`, `opacity` and `clip-path` change per frame (ARCHITECTURE §8). It reuses the image URLs already on the page (the seven fan cards and the featured posters; a fan image not yet loaded may load when the morph starts), so it adds no new file; at 48rem and up it downloads nothing. No library.

**Acceptance (390 × 844, E2E in `tests/e2e/home-fan.spec.ts`)**
- `data-index` 0, scroll `D / 2`: the moving card is visible, its rect lies strictly between the start and end rects; the real main card and the featured window have opacity 0.
- `data-index` 0, scroll `D`: the moving card is hidden, the featured window opacity 1, and the window's visible rect equals the morph end rect (±1 px).
- `data-index` 1 (DURO), scroll `D / 2`: the moving card is visible and its layer 1 shows the DURO fan image; at scroll `D` the featured window (88Win) opacity is 1 and the moving card is hidden.
- Scroll back to 0: the start pose matches the fan table again (no leftover transform or opacity).
- Reduced motion and 1920: no moving card, nothing changes from `main`.
- PO acceptance on a real phone: scroll down and up with 88Win and with another work as the main card (the picture change halfway is expected).

## Architecture (summary; full rules in ARCHITECTURE §7 v1.24)
- New custom element **`<work-fan>`** in `src/elements/work-fan.ts`, loaded only by the Home hero. No library, no framework (ADR-0003). One `requestAnimationFrame` loop that runs only while a step or drag is active; it writes `transform` / `opacity` per card through CSS custom properties or `style.transform` (the CSP allows CSSOM writes; inline `style` **attributes** in markup stay forbidden).
- The keyframes table lives in one place in the TypeScript module. The no-JS start pose in CSS must equal the module's pose at position 0 (an E2E checks it).
- Exposes `data-index` (main work, 0-based) and `data-moving` for tests.
- Pauses nothing else: the ambient layer keeps following the headline observer in `<featured-reveal>`, which must observe the **visible** headline (the phone `h1` below 48rem). Mark both headlines with `data-hero-headline` and observe the one that is displayed.
- Fonts: **Instrument Serif Italic 400, Latin subset only**, self-hosted through `@fontsource/instrument-serif` the same way Instrument Sans is (ADR-0008); `font-display: swap`; no preload. This is the PR's only new package.
- Budgets (ARCHITECTURE §13) unchanged: Home LCP ≤ 2.5 s (lab, mobile), CLS ≤ 0.05, first-party JS ≤ 15 KB gzip per page, font transfer on `/` ≤ 250 KB, image ≤ 800 KB before scroll.

## Accessibility
- The fan is a `<div>` with `role="group"`, `aria-roledescription="carousel"`, `aria-label="精選作品"`.
- Each card is an `<a href="/work/<slug>/">` whose accessible name is the caption text (`01 — 88Win 線上娛樂城・PC / H5 / App`, visually hidden text inside the link). All seven links stay in the accessibility tree in site order, so screen reader users get the full list.
- Roving tabindex: only the main card's link is in the tab order (`tabindex="0"`, others `-1`); arrow keys move the main work and focus with it. Focus ring: the site's focus style on the main card (radius 10).
- The visible caption is `aria-hidden="true"`; its link has `tabindex="-1"` (the card link already carries the name and target).
- Dots: `aria-hidden="true"`.
- Arrows: `<button type="button">` with `aria-label` 「上一件作品」 / 「下一件作品」, in the tab order after the main card link; focus stays on the button after a step. Rendered `hidden` and shown only once `<work-fan>` is upgraded (no JS = no arrows). Hit area 44 × 44 (WCAG 2.5.8) and a single-pointer alternative to dragging (WCAG 2.5.7).
- No live region: the focused link announces the new work.

## Acceptance
- **390 × 844 measurement table** (computed values, pasted into the PR before review, page coordinates at scroll 0):

| Element | Check |
|---|---|
| Header bottom | report |
| Display line 1 / 2, name, focus line | box left and top as in the Copy table (±1 px); font family, weight, size, tracking |
| Main card | 300 × 152, left 45, top 368, radius 10, opacity 1 |
| Card above (−1) / below (+1) | centre (205, 364) / (200, 564) ±1; rotate 10° / −5°; opacity 0.10 / 0.08 (round 7) |
| Cards −2 / +2 | centre (252.2, 231.7) / (215, 664) ±1; rotate 24° / −10°; opacity 0.03 (round 7) |
| Caption | title left 45, top 535; label gap 10 |
| Dots | group 104 × 6, top 585, centred |
| Scroll cue | top 676, centred |
| Hero bottom | 844 |
| Featured card top | > 844 (below the fold) |

- **360:** no horizontal scroll; main card centred (left 30).
- **1920:** Home hero pixel-identical to `main` (existing gates pass unchanged); no fan image requested.
- **E2E** (new `tests/e2e/home-fan.spec.ts`, 390 × 844 with touch):
  - swipe left 60 px → previous (01 → 07); swipe right 60 px → next; a 20 px drag snaps back; a 300 px drag moves one work only; a short fast flick (> 0.3 px/ms, < 32 px) moves one work;
  - a vertical swipe scrolls the page and does not move the fan;
  - (round 2) tapping `›` moves one work forward and `‹` one back, from 07 `›` wraps to 01; both buttons are 44 × 44 at centre y 588 and absent without JS; below 48rem the orbit line opacity computes to 0.08, at 1920 to 0.14;
  - tap the card below → it becomes main, URL unchanged; tap the main card → navigates to its case;
  - `pointercancel` mid-drag → snaps back, no navigation;
  - keyboard: focus the main card, → / ← change `data-index`, Enter navigates;
  - reduced motion: one step finishes within one frame;
  - JS disabled: start pose matches the table, all seven links present;
  - exactly one visible `h1` at 390 and at 1920; axe passes at 390.
- **Lighthouse** (CI): Home mobile LCP ≤ 2.5 s, CLS ≤ 0.05, font and image budgets pass.
- **PO acceptance:** the PO swipes both ways on the branch preview on their own phone.
