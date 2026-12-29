# Home work stage 「換場」 (R3)

Product Owner decision 2026-12-24: direction **A 「換場」** from the prototype https://claude.ai/artifact/PcvbndLdYSU6pCuQYxLUdQ (「A很棒欸....請這樣做」). The work list below the hero becomes a full-screen stage: every work fills the screen with its own colour, its name is set as large as the screen allows, and the next colour rises like water while the cards turn like the hero fan.

There is no Figma frame. The approved prototype is the visual source: maths in [`home-stage/prototype.src.html`](home-stage/prototype.src.html) (part A only; part B was not chosen), reference images `home-stage/ref-*.jpg`. The numbers below are measured from it. **Where this sheet and the prototype differ, this sheet wins.**

**Status: ready for implementation.**

## Product Owner answers (2026-12-24)
1. **Phone (below 48rem): full-screen colour blocks with normal scrolling.** No pinning, no wave, no card rotation.
2. **Cards play today's video when the stage stands still**; while moving they show the still image. 88Win uses its desktop (PC) video only.
3. **Work order: JHANYU and HUIFA swap** → 05 AMD, 06 JHANYU, 07 HUIFA, so two blues never follow each other.
4. **Introduction, contact and resume stay.** The whole About section (heading, three paragraphs, Tools, Skills, 「View Resume」) and the whole footer (Email, LinkedIn, VIEW RESUME, BACK TO TOP) stay exactly as on `main`, as do the header links Work / About / Contact. The prototype's last screen was only a placeholder and is not built. **Updated 2026-12-29 (PO, #193):** the About paragraphs changed, and Tools / Skills show the same tags as `/resume/`. Edge to edge: tag row → tag row 12 px; TOOLS → SKILLS 24 px at 1920, 28 px at 390; from 64rem each label is centred on its first tag row.

## Product Owner answers during review (2026-12-24, PR #181)
1. **Low windows:** card and name shrink together so the name always stays clear of the header. 1920 × 1080 keeps the numbers below.
2. **Tall windows:** when the screen is taller than About plus footer, the extra height goes below About's content, so the footer ends at the bottom of the screen.
3. **Phone and portrait tablet:** a jump to About shows the light header at once. Below 64rem About gets extra white space above it (28 px on phones, 48 px from 48rem) so its eyebrow clears the header.
4. **HUIFA → About:** the wave is white (`--color-bg-surface`), one surface with About.
5. **Hero tilt:** the hero's centre card tilts with the pointer, as in the prototype. This was missing from the first version of this sheet.
6. **Portrait tablet:** a tablet held upright uses the phone layout, enlarged: phone hero and colour blocks, no stage. See 「Portrait tablet」.

## Scope
- **In:** Home between the hero and About; the way the desktop fan leaves the hero; the header's look over the stage; the work order; where the case pages' 「← 所有作品」 links land.
- **Removed from Home:** the 88Win featured card, the two-column card grid, and their tags. The tags stay in the content files.
- **Unchanged:** the hero at scroll 0 at every width (type, fan, arrows, caption, ambient layer), except the pointer tilt of the centre card at 48rem and up, the phone hero, About, footer, every case page's layout, Resume, 404.
- **Out of scope:** Figma, a big signature at the end (direction B), any effect on case pages.

## One markup, two presentations
`#work` holds seven `<article id="work-<slug>">` in site order. Each has: the work name (`h2`, `fan.title` shown in capitals through CSS), the Chinese name (`nameZh`), a short text (`card.stageSummary`, new field, copy below), the media (still image + video), and one link to the case page.

| Presentation | When |
|---|---|
| **Blocks** (base CSS) | Phones and portrait tablets; and at any width without JavaScript or with reduced motion |
| **Stage** (enhancement) | 48rem and up in landscape, JavaScript on, no reduced motion |

### Copy (`card.stageSummary`, verbatim from the approved prototype)
| Slug | Text |
|---|---|
| `88win` | 一套撐起 6 個品牌模板；新品牌從約一個月縮短到一週完成換皮與套圖。 |
| `hwa-fong` | 以「DURO for Durability」為核心，呈現可靠的品牌形象與完整產品線。 |
| `fitzone` | 從介面設計到 Motion 都一起處理，最後也真的落地到正式網站。 |
| `sss` | 把一張主視覺拆開讓它動起來，讓建築展變得想看、也想互動。 |
| `amd` | 客群在海外，以英文開版；重新設計產品區與描線產品圖。 |
| `jhanyu` | 把 Logo 的斜角與品牌橘做成大面積色塊，連接線帶著視線走。 |
| `huifa` | 從品牌 Logo 的開場開始，設計全站的捲動與轉場。 |

Link label: 「看作品」, accessible name 「看作品：<fan.title> <nameZh>」.

### Colours
Background = `--tone-<slug>-fill`, all text on it = `--tone-<slug>-on` (both exist in `tokens.css`). The button is inverted: background `on`, text `fill`. Map them once per work in `work-tones.css` under a `data-stage-tone` attribute as `--stage-bg` / `--stage-on`. No new hex value.

## Stage geometry (48rem and up)
`--stage-layout-height` is `100svh`. Use this layout height for `vh` in the geometry below, including `s = min(viewport width / 1920, layout height / 1000)`. `vw` is the viewport width. `--stage-paint-height` is `100lvh`. Use it for the pin, its clip and the panel backgrounds. The column 「at 1920 × 1080」 is what to measure (there `s` = 1).

| Element | Rule | At 1920 × 1080 |
|---|---|---|
| Stage | Pinned, 100vw × paint height, clipped | 1920 × 1080 |
| Name | Instrument Sans 700, line-height 1, letter-spacing −0.045em, centred. Font size = the smallest of: the size at which the name is `vw − 160 s` wide, `470 s`, `0.46 vh`. Text box top = card top − `0.74` × font size | 470 px, top 31.4 (FITZONE 442.2 px, top 52.0) |
| Card | `1000 s` × `505.3 s` (1520 : 768), centre x `0.5 vw`, centre y `0.585 vh`, radius `20 s`, in front of the name (it covers the name's lower edge) | left 460, top 379.2, 1000 × 505.3 |
| Card shadow | `0 36s 80s −16s rgb(10 14 30 / 42%)`, `0 4s 14s rgb(10 14 30 / 14%)` | |
| Chinese name | 700, `max(18px, 28 s)`, line-height 1.35; left edge `96 s` from the screen's left edge, column `340 s` wide | 28 px, left 96 |
| Short text | 400, `max(14px, 19 s)`, line-height 1.75, `14 s` below the Chinese name; its bottom edge is `84 s` above the layout bottom | 19 px, bottom at y 996 |
| Button 「看作品」 | 700, `max(15px, 20 s)`; height `max(44px, 60 s)`, side padding `30 s`, fully round; right edge `96 s` from the screen's right edge, bottom edge `84 s` above the layout bottom | 120 × 60, right edge x 1824, bottom y 996 |
| Index | The seven names in capitals, right-aligned, right edge `96 s` from the screen's right edge, vertical centre at `0.62 vh`; row height `max(28px, 40 s)`. Current work 700, `max(15px, 24 s)`; others 600, `max(13px, 18 s)`, opacity **0.88** (the prototype's 0.5 fails contrast; 0.88 is the lowest value that passes on every colour) | 280 high, y 529.6–809.6 |

Below 1280 px wide or 700 px high, nothing in this table may overlap the header or another text; if it does, reduce the card first and say so in the PR.

On the pinned landscape hero, the fan clip uses the paint height and the ambient clip and fade extend by the difference between the two heights. The fan and ambient elements keep their positions. On tablets, the normal-flow About minimum height uses the paint height so its wrapper can reach the top even with the toolbar collapsed.

## Stage motion
Work scroll distances use `step = 1.15 × layout height`. Card and fan stage poses also use the layout height. `pos` is the one source of state: −1 = hero, 0 = 88Win … 6 = HUIFA. Collapsing the toolbar preserves the layout height and the current scroll position.

| Part | Rule |
|---|---|
| Scroll → target | `raw = clamp(scrollY / step − 1, −1, 6)`. With `i = floor(raw)`, `f = raw − i`, hold `H` = 0.34 (0.04 when `i` = −1): target = `i + ease(clamp((f − H) / (1 − H), 0, 1))`, `ease` = in-out cubic. So each work stands still for 34 % of a step |
| Smoothing | `pos` follows the target: `pos += (target − pos) × (1 − 0.84^(dt / 16.67))`, `dt` in ms (the prototype's 0.16 per frame at 60 Hz, the same speed on a 120 Hz screen). It snaps when the difference is below 0.0004 and the frame loop stops |
| Colour | Panel `i + 1` lies over panel `i` and is clipped by a wave whose path and travel use the paint height. With `f` = the fractional part of `pos`: edge height `y = mix(paint height + 1.6 A, −1.6 A, f)` |
| Wave | 13 points across the width, `y(k) = y + A × (sin(0.75 k + 1.7 t) + 0.5 sin(1.35 k − 1.1 t))`, `t` in seconds, joined by smooth cubic curves (`wave()` in the source). `A = sin(π f) × (26 s + min(80 s, 2600 s × v))`, `v` = smoothed change of `pos` per 16.67 ms: a faster scroll makes a higher wave |
| Text | Stays in place; the wave uncovers it. The incoming name's letters rise `170 s` → 0 one after another: letter `j` uses `ease(clamp((f − 0.25 − 0.035 j) / 0.5, 0, 1))`. The outgoing name moves up `90 s × f` |
| Cards | With `d` = work index − `pos`: rotation `−13° × d`; centre x = `0.5 vw + (−24 s when d > 0, +26 s when d < 0) × abs(d)`; centre y = `0.585 vh + d × g`, `g` = half card height + `0.5 vh` + `120 s` for `d > 0`, and `0.585 vh` + half card height + `0.16` × card width for `d < 0`. A later card is in front. When a work stands still no other card is visible |
| Hero → 88Win (`pos` −1 → 0) | `h = ease(pos + 1)` blends every fan card from its hero pose to its stage pose (position, rotation, size 760 → 1000), while 88Win's blue rises over the hero. If another work is in the fan's centre, the fan turns back to 88Win on the way (its index × `1 − h`, the shorter way round). Arrows and keys do nothing while `h > 0` |
| Pointer (hover-capable, fine pointer only) | The centre card tilts up to 9° sideways and 7° up / down (perspective 1500 px) and the name shifts up to 10 px / 6 px the other way; both follow the pointer with 0.08 per 60 Hz frame. Never while `abs(d) > 0.6`. **Hero too (PO 2026-12-24):** the fan's centre card, whichever work it is, tilts by the same rule from scroll 0 and through the change into 88Win, without a jump at the hand-over. The pointer's place in the whole window counts, not only over the card. The other fan cards, the hero text and the caption do not move. Touch input never tilts |
| HUIFA → About | After HUIFA's hold the stage stays pinned while **today's About section** scrolls up over it at normal scroll speed. About's top edge is the same wave (`A` = `26 s`, white like About: `--color-bg-surface`), so the light colour returns like every other colour did. Then the page scrolls normally to the footer. No blank screen in between |

About starts after `7 × step + 0.34 × step`. The pin stays fixed for one more paint height while About's wave covers it. The stage wrapper is `7.34 × step + 2 × paint height` tall, with About overlapping it by one paint height.

### Taps while the stage moves (PO 2026-12-25, 「看得到就點得到」)
**Why:** the first version switched a work off for touch and mouse as soon as the stage left its hold. Measured on production at 1180 × 820 and 1024 × 768: a tap worked in only 34 % of each step, and a card 8 px from its resting place looked ready but did nothing. The scroll, the hold and the motion stay exactly as they are; only what can be tapped changes. (Where the scroll comes to rest on touch devices: next section.)

| Part | Rule |
|---|---|
| Card | Every visible card opens **its own** work, at every scroll position, also while the stage is still catching up with the scroll. Where two cards overlap, the one in front wins |
| Button 「看作品」 | One button area is active at a time. It opens the work whose colour is behind the button's centre point: the incoming work once the wave has passed that point, else the outgoing one. The text on the screen and the target always match |
| Hero → 88Win (`0 < h < 1`) | Every visible fan card opens its own work with one tap. It no longer turns to the centre first; at `h` = 0 today's behaviour stays (a side card turns to the centre). Arrows, keys and sideways wheel stay off while `h > 0` |
| HUIFA → About | HUIFA's card and button stay active until About covers them. A tap on About's surface never reaches the stage |
| Index | Unchanged. It lies in front of the cards |
| Keyboard | Unchanged: only a work in its hold, or the hero at `h` = 0, has a tab stop. While moving, no card is in the tab order and none keeps focus |
| Page transition | The tapped card is the one that morphs into the case hero, also from the fan. Whether the water drains follows [`water-drain.md`](water-drain.md) unchanged |
| Browser Back | After a work was opened while the stage was moving, Back lands on **that work standing still** (middle of its hold). Opened from a hold or from the hero at `h` = 0: the exact earlier position, as today. Opening in a new tab changes nothing in the current page |

Known limit: while iPad Safari is still coasting after a swipe, the first touch only stops the scrolling. That is the system's behaviour; the next tap opens the work.

### Where the scroll stops on touch devices (PO 2026-12-25, 「順著停」)
**Why:** the PO's iPad recording shows a work standing still, then the last swipe momentum carrying it out of its hold; the stage stops between two colours. The PO tried three versions in the prototype https://claude.ai/artifact/CfZeAwLu1yHqrt3xGxmprw and chose **「順著停」, touch devices only**. The other version, moving to the nearest work after the scroll has ended, still skipped works and was rejected.

| Part | Rule |
|---|---|
| When | The stage media query **and** `(hover: none) and (pointer: coarse)`. Mouse, trackpad, blocks, phones, portrait tablets, reduced motion and no JavaScript: no snapping, exactly as before |
| How | Native CSS on the root: `scroll-snap-type: y mandatory`. No script moves the page after a swipe, and no `scroll-snap-stop`: a hard swipe may pass several works |
| Stops | Nine, all `scroll-snap-align: start`, measured from the top of the page: the hero at 0; the middle of each work's hold at `(k + 1.17) × step`, `k` = 0 … 6; About where it fully covers the stage, at `7.34 × step + paint height` |
| About and footer | The last stop is **one snap area that reaches from there to the end of the page**. Inside it the page scrolls and stops freely, to the last pixel. A stop on the footer itself is wrong: measured, it makes the space between About and the footer unreachable |
| Index item next to the current work | Under this condition it uses the browser's own smooth scrolling (`behavior: 'smooth'`) to the hold instead of the 800 ms frame loop, which mandatory snapping turns into a sudden jump. Elsewhere the 800 ms stay |
| Other jumps | Same targets as today, but never beyond the last scroll position. Measured at 1024 × 768: Contact, tapped inside About, asked for a position past the end and was pulled back to About's top |

Everything else (step, hold, easing, smoothing, wave, poses, taps) is unchanged. Measured with these rules injected into staging, emulated touch in Edge, 1180 × 820 and 1024 × 768. Real iPad momentum is the PO's check.

### Jumps
Full-screen colours must never flash past. **Any jump that would cross more than one work** (header Work / About / Contact, BACK TO TOP, index items, Home links with a `#`) does not scroll smoothly: it switches to the target at once with a 280 ms crossfade (`document.startViewTransition` where it exists, else instantly). An index item next to the current work scrolls there in 800 ms (touch devices: see 「Where the scroll stops on touch devices」). This replaces smooth anchor scrolling on Home at 48rem and up only.

- `#work` = 88Win standing still. `#work-<slug>` = that work standing still (middle of its hold).
- Index items are links to `#work-<slug>`; the current one has `aria-current="true"`.
- The case pages' two 「← 所有作品」 links go to `/#work-<own slug>`, so the visitor returns to the work they came from and the reverse media morph still plays. Labels unchanged.

### Video
- The still image is `fan-card-desktop.jpg` (1520 × 768), already in the repo. The video is the work's current card video; for 88Win `card-pc.v2.mp4`.
- When `|target − pos| < 0.002` and a work is in its hold, its video plays once from 0 and fades in over the still image (250 ms). It stays on its last frame. When the stage moves on, it pauses and the still image fades back (250 ms); the card itself never changes size.
- Fit: `cover`, `top center`. The 1280 × 616 videos lose 25 px left and right at 1920, the 1280 × 708 ones lose their bottom 48 px. **The PO checks this on the preview.**
- Load rules of ADR-0013 stay: nothing before the window `load` event, then only the current and the next work. Reduced motion or Save-Data: still images only.

## Header over the stage
- While the stage is pinned the header has **no background** and no blur. The logo takes the `on` colour of the work whose colour is behind the logo's centre line, and changes when the wave passes it (250 ms ease-out). Over the hero and About it is the site blue.
- The white nav pill stays as it is. When About has fully covered the stage, today's scrolled header returns.

## Blocks (below 48rem)
Each article is one colour block, at least `100svh` high, full width, no gap between blocks, normal page scrolling, no reveal animation. Numbers at 390 × 844:

| Element | Value |
|---|---|
| Padding | 96 px top, 24 px left and right, 40 px bottom; content centred vertically |
| Name | 700, letter-spacing −0.045em, line-height 1; font size fills the 342 px column, at most 170 px; left-aligned |
| Name → card | 32 px |
| Card | 342 × 173 (1520 : 768), radius 12 px, `fan-card.jpg`, the video plays once when in view as today (ADR-0013); 88Win shows the PC video |
| Card → Chinese name | 40 px |
| Chinese name | 700, 22 px, line-height 1.35 |
| Chinese name → short text | 10 px |
| Short text | 400, 16 px, line-height 1.75 |
| Short text → button | 24 px |
| Button | 700, 16 px, 48 px high, 24 px side padding, fully round |
| Header | Over a block: background = that block's colour at 85 % with today's 12 px blur, logo in its `on` colour, 250 ms |

No index on phones. The same block layout serves wider screens without JavaScript or with reduced motion: content column at most 1000 px, centred, name at most 300 px.

## Portrait tablet

| Layout | When | Home shows |
|---|---|---|
| Portrait tablet (new) | `(width >= 40rem) and (orientation: portrait)` | Phone hero and blocks, sizes from sections 2 and 3 |
| Wide | `(width >= 48rem) and (orientation: landscape)` | As now: desktop hero, and the stage (blocks without JavaScript or with reduced motion) |
| Phone | everything else | As now |

### Hero

Units: `H = max(100svh, 125vw)`, `u = H / 1180`. Page left edge = `var(--layout-page-gutter)` (5vw). All y values are from the top of the screen, header included. The hero ends at y = `H`.

| Element | Rule | At 820 × 1180 |
|---|---|---|
| 「UI/UX designer,」 | text box top `128 u`, size `70 u`, left = page edge | 128, 70 px, x 41 |
| 「SYUAN CI」 | text box top `202 u`, size `118 u`, left = page edge − `5 u` (optical, as on phones) | 202, 118 px, x 36 |
| 周泫淇 | top `352 u`, size `34 u`, left = page edge | 352, 34 px |
| Focus line | top `408 u`, size `21 u`, left = page edge | 408, 21 px |
| Centre card | left = page edge, width `90vw`, ratio 1520 : 768, top `480 u`, radius `18 u` | x 41, y 480, 738 × 373 |
| Caption | left = page edge, text box top = card bottom + `29 u`; title `32 u`, label `21 u`, gap `16 u` | 882 |
| Arrows | hit area 64 × 64 px, circle 56 px, icon 22 px; top = card bottom + `99 u`; centres 128 px left and right of the screen's centre | 952 |
| Dots | vertical centre = the arrows' centre; 9 px, active 32 × 9 px, gap 12 px | |
| 「Selected Work ↓」 | centred, top = card bottom + `233 u`, size 21 px | 1086 |

Fan poses: card centre relative to the resting centre card, in `u`. Angles, opacities and layer order are those of the phone table.

| Slot | x | y |
|---|---|---|
| −3 | 224 | −735 |
| −2 | 122 | −452 |
| −1 | 21 | −170 |
| 0 | 0 | 0 |
| 1 | 11 | 256 |
| 2 | 43 | 469 |
| 3 | 75 | 682 |

### Blocks

Same `H` and `u`. Each block is at least `100svh` high, content centred vertically, left and right padding = `var(--layout-page-gutter)`.

| Element | Rule | At 820 × 1180 |
|---|---|---|
| Padding top / bottom | `max(96px, 110 u)` / `48 u` | 110 / 48 |
| Name | fills the column, at most `270 u`; otherwise as on phones | 88WIN 242 px, SSS 270 px |
| Name → card | `48 u` | 48 |
| Card | `90vw`, 1520 : 768, radius `20 u` | 738 × 373 |
| Card → Chinese name | `56 u` | 56 |
| Chinese name | `36 u`, line-height 1.35 | 36 px |
| Chinese name → short text | `14 u` | 14 |
| Short text | `max(16px, 22 u)`, line-height 1.75 | 22 px |
| Short text → button | `36 u` | 36 |
| Button | height `max(48px, 64 u)`, text `max(16px, 22 u)`, side padding `34 u` | 64 high, 22 px |

## Work order
`order`: `jhanyu` 6, `huifa` 7. Hero eyebrows: JHANYU `CASE STUDY 06 · 企業網站`, HUIFA `CASE STUDY 07 · 企業網站`. The Next chain becomes AMD → JHANYU → HUIFA → 88Win, and the hero fan order follows. JHANYU 2024 / HUIFA 2024–2025 stay.

## Accessibility and performance
- One `h1`; the seven names are `h2`. Letters that are split for motion are hidden from screen readers and the heading keeps its full text.
- Only the standing work's links can take keyboard focus (touch and mouse: see 「Taps while the stage moves」). Tab order in the stage: card and button are **one** link target (the card is not a second tab stop), then the index. Focus on an index item never scrolls by itself.
- Every text on every tone ≥ 4.5 : 1, inactive index items included.
- `clip-path` is allowed on **one** panel per frame (ARCHITECTURE §8, v1.32); everything else moves with `transform` and `opacity`. At most two panels and two cards are painted while moving; the rest are `visibility: hidden`.
- No library, no `<canvas>`. Home stays within 15 KB gzip JavaScript and all Lighthouse budgets; LCP not worse than `main`.

## Acceptance
Paste the measured table in the PR (1920 × 1080 and 390 × 844).
1. Each work standing still at 1920 × 1080: card, name (size and top), text column, button and index match the table ± 2 px; panel background = the work's `fill`; no other card visible.
2. Hero at scroll 0, before the pointer moves: identical to `main` at 1920 and 390, apart from the new order of JHANYU and HUIFA in the fan. With a mouse at 1920, only the centre card tilts.
3. Half-way between two works: both colours visible, the edge is not straight, the incoming name is cut by the wave.
4. Start scrolling with DURO in the fan's centre: 88Win still arrives first.
5. **About and footer:** after HUIFA the About heading, three paragraphs, Tools, Skills and 「View Resume」 (→ `/resume/`) are all visible; then the footer with Email, LinkedIn, VIEW RESUME and BACK TO TOP. Copy as in `src/content/site.yaml`.
6. Header About, Contact, Work and BACK TO TOP land correctly from every work, and **no other work's colour is painted on the way** (record the painted works during the jump).
7. Case → 「← 所有作品」 and browser Back return to the same work, standing still, with the media morph. A reload in the middle of the stage shows the same work without a flash of the hero.
8. A video plays only while its work stands still; no video request before `load`; after `load` only the current and next work.
9. No JavaScript, and reduced motion, at 1920: seven blocks, all links work, nothing is pinned.
10. 390 and 360: seven blocks, no horizontal scroll, nothing pinned, hero as on `main`.
11. 1280 × 720, 1024 × 768 and 2560 × 1440: no overlap, no horizontal scroll.
12. Order: AMD 05, JHANYU 06, HUIFA 07 in the hero fan, stage, index, eyebrows and Next links.
13. axe: no violations on Home at rest in the hero, in one dark and one light work, and in About.
14. Screenshots in `docs/screenshots/home-stage/`: 1920 (hero, seven works, one mid-change, About) and 390 (hero, two blocks, About).
15. The PO checks on the preview: the feel of the scroll, the video crop, and an iPad.
16. Taps, with touch at 1180 × 820 and 1024 × 768: at `scrollY / step` = 0.5 and at every 0.05 from 1.00 to 3.00, plus 7.10 and 7.60, a tap on the centre of each visible card (when that point is on the screen and nothing covers it) and on the visible button opens the matching work. No position has a visible card or button that does nothing.
17. A work opened at `scrollY / step` = 1.90 (DURO incoming): Back shows DURO standing still, with no jump afterwards.
18. Keyboard, in the middle of a change: Tab reaches no card.
19. Touch, 1180 × 820 and 1024 × 768: asked to rest at `scrollY / step` = 0.70, 1.60, 1.70 and 3.90, the page rests on a stop (± 1 px) and that work has `data-standing` (the hero at 0). From HUIFA's stop a position halfway to About ends on HUIFA or About, never between.
20. Touch, 1024 × 768: inside About, positions 40, 120 and 200 px below its stop are kept (± 1 px) and the last scroll position is reachable. Header Contact from the hero, from About's top and from the middle of About always ends at the same position as on `main`.
21. Touch: tapping the index item next to the current work passes through positions between the two and ends standing still, forwards and backwards. A reload in About keeps its position; Back from a case shows its work standing still.
22. Without touch at the same sizes, and with touch in portrait or with reduced motion: computed `scroll-snap-type` of the root is `none`.
