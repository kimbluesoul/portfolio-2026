# Home hero, desktop: fan that straightens into the work list (48rem and up)

Product Owner decisions 2026-12-16: scope = hero fan **and** the scroll change into the new list (Figma A → B → C on page 「首頁改版 · 混合版（草稿）」 `873:2`); the PO's own frame **`895:228` 「E 首屏 · 扇形 1921」** for the hero; the fan rotates like the phone fan but with little text; the card stacking stays as drawn in E (the lower card covers the upper one, the centre card is **not** raised); the caption names the **centre** card. Feel approved in the prototype https://claude.ai/artifact/Gn2wSSh5AMLVWjQBEVuCW4 (PO 2026-12-16 「可以，寫規格」). Figma wins over this sheet; raise any difference in the PR.

**Status: ready for implementation** (PO answers 2026-12-16 at the end of this sheet; ARCHITECTURE v1.29). **Round 2 (PO preview check 2026-12-16, ARCHITECTURE v1.30)** changes three things, already written into the tables below; where they differ from Figma E / C, this sheet wins:
1. **Type block, caption and arrows 120 px higher** at 1920 (type block top y 380 → 260, caption 816 → 696, arrows 809 → 689). The PO found the block too low.
2. **The list is today's list.** The three-column Figma C list is dropped: below the hero Home shows the work list exactly as on `main` today (88Win featured card with its full composition, then the two-column cards, same media, info, hover and spacing), so no media is cropped. The fan cards straighten into those cards.
3. **Fan cards are 760 × 384 (1920 : 970)** with the new `fan-card-desktop.jpg` (asset PR #170): each homepage at full width, top kept, only the bottom cut, so nothing is cropped left or right. All seven use HUIFA's one-screen ratio (PO).

> **2026-12-24:** the scroll change into the work list and the list itself are superseded by [`home-stage.md`](home-stage.md). The hero (poses, arrows, keys, caption, type block) stays valid.

## Scope
- **48rem and up only.** Below 48rem the phone hero of [`home-vfan.md`](home-vfan.md) (round 10) is unchanged.
- **Release:** merges together with the phone fan (#156), so production never shows a new phone hero next to the old desktop hero. The implementation branch starts from `feat/home-vfan-390-reapply` (#156's branch); the PR states its base.
- **Replaces at 48rem and up:** the current headline block, the 「瞬間」 loop, and the `<featured-reveal>` grow (ARCHITECTURE v1.22) on Home. Their content stays in `site.yaml`; nothing is deleted. Exactly one `h1` at any width (the new type block, as on the phone).
- **Keeps:** the Home ambient layer (#134) behind the hero, the page transitions (#123 / #124 card → case morph from the list cards), every case page.
- **Out of scope:** the phone list (`873:174`), the per-work colour tone (parking lot), any copy change.

## Scaling
All numbers below are px in the **1920-wide design**. At 48rem and up every hero / morph / list position and size scales linearly with the viewport width (`value × 100vw / 1920`), as in the prototype. The hero box is the first screen (Figma frame 1920 × 1080). Type sizes scale the same way unless an existing token already clamps them; the PR lists which.

## Hero (Figma E `895:228`)
| Part | Value at 1920 |
|---|---|
| Type block | Figma `895:236` at (96, 380), **round 2: (96, 260)**: 「UI/UX designer,」 (Instrument Serif italic), 「SYUAN CI」 (Instrument Sans 700, text-brand), 「周泫淇」, 「介面設計・設計系統・互動設計・動態設計」 (text-secondary). Same copy as the phone `h1` block. Measured 2026-12-16 (block origin = (96, 380) in Figma, line-height normal; offsets below are relative to the block): 「UI/UX designer,」 100 px, tracking −1 px, top 0, #111; 「SYUAN CI」 160 px, tracking −5.6 px, top 110, left −7 (optical), text-brand; 「周泫淇」 Noto Sans TC 700 40 px, top 304, #111; tagline Noto Sans TC 400 22 px, top 364, text-secondary. Use the existing tokens for these colours. |
| Caption | `895:261`: 「01 — 88Win」, Instrument Sans 700 28 px, text-primary, at (96, 816) in Figma, **round 2: (96, 696)**. Names the **centre** card (slot 0). On change: fade out 140 ms, swap text, fade in 140 ms (reduced motion: swap only). No subtitle, no dots. |
| Arrows | `895:252` `‹` at (398, 809) and `895:255` `›` at (466, 809) in Figma, **round 2: y 689**, 48 × 48 white circles with the phone round 4 shadow; icon text-primary. `‹` = previous work, `›` = next work. Never disabled (the fan loops). Pressed: opacity 0.7, 120 ms. Absent without JS. |
| Top fade | `895:235`: 280 px gradient from the canvas colour to transparent, under the navigation, above the cards. |
| Cards | **Round 2: 760 × 384** (Figma E draws 760 × 475), radius 20, image `fan-card-desktop.jpg` of each work (1520 × 768, asset PR #170; the phone keeps `fan-card.jpg`), same ratio as the card so nothing is cropped. Slot centres below are unchanged. Shadow: `0 4px 10px rgb(20 23 36 / 0.08), 0 40px 80px -10px rgb(20 23 36 / 0.20)`. |

### Fan slots
Each card has a continuous slot `s` (0 = centre). Centre, rotation and opacity come from these keyframes with a **linear blend** between neighbours (same model as the phone, ARCHITECTURE `<work-fan>`). Rotation positive = clockwise.

| Slot | Card centre (x, y) | Rotate | Opacity | Source |
|---|---|---|---|---|
| −3 | 1520, −130 | 39° | 0 | extrapolated, invisible |
| −2 | 1430, 130 | 26° | 1 | `895:230` |
| −1 | 1370, 380 | 13° | 1 | `895:231` |
| 0 (centre) | 1330, 630 | 0° | 1 | `895:232` |
| +1 | 1360, 880 | −13° | 1 | `895:233` |
| +2 | 1420, 1130 | −26° | 1 | `895:234` |
| +3 | 1510, 1390 | −39° | 0 | extrapolated, invisible |

- **Loop and start:** 7 works in site order (01 88Win, 02 DURO, 03 FITZONE, 04 SSS, 05 AMD, 06 HUIFA, 07 JHANYU). Start: 01 centre; 07 at −1, 06 at −2; 02 at +1, 03 at +2; 04 and 05 at ±3. `›` moves the +1 card to the centre.
- **Stacking (PO 2026-12-16):** the higher slot is on top (+2 over +1 over 0 over −1 over −2), as drawn in E. The centre card is not raised.
- Cards beyond ±2.5 do not take pointer input and are not focusable.

### Interaction (hero, scroll progress 0)
| Input | Behaviour |
|---|---|
| `‹` / `›` | One step, 800 ms ease-out cubic (`1 − (1 − t)³`); a new input starts from wherever the fan is. |
| Click centre card | Opens that work's case page (normal link, View Transition as today). |
| Click a visible side card (±1, ±2) | Rotates that card to the centre (no navigation). |
| Keyboard | Focus on the fan: ← previous, → next, Enter opens the centre work. Tab reaches the centre card, then `‹`, then `›`. |
| Horizontal trackpad swipe over the fan | One step per gesture, `preventDefault` on horizontal wheel events only (as on the phone). Vertical wheel scrolls the page. |
| Pointer drag | Not required on desktop. |
| Reduced motion | Steps jump, caption swaps without fade. |

## Scroll change: fan → list (Figma B `873:113`, C `873:40`)
Progress `p = clamp(scrollY / (1100 × vw / 1920), 0, 1)`, eased with in-out cubic `e`.

| Part | Behaviour |
|---|---|
| Cards | Each card goes from its current fan pose (pinned to the screen) to its own list card's media box (round 2: today's list, measured at runtime, not constants): position, size and rotation (→ 0°) blend by `e`; opacity blends to 1 (the ±3 cards fade in on the way). Whatever work is in the centre when scrolling starts, every card ends in **its own** list cell (88Win always the full-width row). |
| Type block + caption + arrows | Opacity `1 − p / 0.45` (0 from p 0.45), the type block rises 40 px by p 1. Arrows and keys do nothing while `p > 0`. |
| List heading and card info (round 2: today's) | Opacity `(p − 0.8) / 0.2`: invisible before p 0.8, fully shown at p 1. |
| After p = 1 | The list is a normal part of the page and scrolls normally. |
| Scrolling back up | Exactly reverses (the fan returns to the pose it had). |

### List layout (round 2)
The work list section directly below the hero is **today's `#work` section from `main`, unchanged**: same `ProjectCard` markup and CSS at 48rem and up as below 48rem, the 88Win featured card with its full composition (background, PC and phone layers, not cropped), then the two-column cards in site order (at 1920 each media box is 836 wide at today's ratio). Same heading, info copy, spacing, videos (ADR-0013) and hover (today's card lift **and** media zoom, active only at p = 1). The 88Win featured card does **not** grow (the `<featured-reveal>` grow stays removed). Figma C `873:40` is superseded.

## Architecture (Architect, to be added to ARCHITECTURE §7 with the brief)
- **One element owns the desktop hero:** extend `<work-fan>` with a desktop pose table (its module stays the single source for both tables; an E2E checks the CSS start poses against them). The scroll change lives in the same element or a sibling that reads the fan's continuous position; no second source of card state.
- `<featured-reveal>` does no work on Home at 48rem and up after this change; remove what only served the desktop grow, and keep the phone rules of round 10.
- **Only `transform` and `opacity` per frame** (ARCHITECTURE §8). Size change = uniform `scale` on the card so it **covers** its list media box; **round 2:** the card ratio (1920 : 970) differs from the list boxes, so every card uses `clip-path: inset()` for the difference (cut the bottom first; trim the sides equally only if the box is narrower than 1920 : 970), as the old grow did. The moving card fades out over the real list media from p 0.8, so the clip only has to be right at the end. No `width` / `height` / `top` / `left` writes per frame; one `requestAnimationFrame` per frame while scrolling or stepping.
- The list cells are the real links (one link per work in the accessibility tree). The moving fan cards are the visual layer: before p 1 they are the links for the hero; the PR states how the hand-over avoids duplicate links and focus loss.
- **No JS:** the hero shows the start pose from CSS, the list shows normally below it, no scroll change; every card is a plain link. **Reduced motion:** no scroll change either (hero scrolls away, list is static); the fan steps jump.
- At 48rem and up no phone-only image is downloaded twice; the PR lists the network log at 1920.
- Performance gates unchanged (Lighthouse CI on Home; LCP must not get worse than `main`). The hero LCP is the centre card image: `fetchpriority="high"` on it only.

## Accessibility
- Arrows are `<button>`s with labels 「上一件作品」 / 「下一件作品」; the caption is `aria-live="polite"`.
- Invisible cards (opacity 0) are `aria-hidden` and not focusable; focus never lands on a card that is moving off screen.
- Visible focus ring on cards and arrows (existing focus token).
- axe: no new violations at 1920 and 1280.

## Acceptance (E2E at 1920 × 1080 unless noted)
- Start: centre card is 88Win at centre (1330, 630) ± 2 px, 760 × 384, rotation 0; type block top at y 260 ± 2 px; −1 card centre (1370, 380), 13°; caption 「01 — 88Win」; one `h1`.
- `›` once: after 800 ms DURO is at the centre and the caption reads 「02 — DURO」; `‹` from 01 goes to 07 JHANYU.
- Stacking: the +1 card paints above the centre card where they overlap.
- Click on the −1 card rotates it to the centre and does not navigate; click on the centre card navigates to its case.
- Scroll to `p = 1`: every moving card covers its list media box ± 2 px (after its clip) with rotation 0, and is invisible; type block opacity 0; list info opacity 1.
- Scroll back to 0: fan pose restored.
- Reduced motion and no JS: no scroll change, list static, all seven links work.
- 390 × 844: the phone hero of `home-vfan.md` unchanged (existing tests stay green).
- 1280 × 800: layout scales, nothing overlaps the navigation, no horizontal scroll.

## Product Owner answers (2026-12-16, the PO took Claude's recommendation on all three)
1. **List card media = (b), today's media.** Each list cell shows the media it has today (poster image, then video per ADR-0013; 88Win keeps its featured composition; **round 2:** not cropped, see 「List layout (round 2)」). Only the moving fan layer uses `fan-card.jpg`. Hand-over: from p 0.8 to 1 the list media fades in (same curve as the list info) while the moving card fades out over it; at p 1 only the list cell is visible. Scrolling back reverses it. List videos follow ADR-0013 as today (load after `load`, play when in view); none plays while `p < 1`.
2. **768–1279 = scale.** No separate tablet layout: hero and list scale with the viewport width as in 「Scaling」. The PR adds a 1024 × 768 screenshot; the PO checks it on an iPad before merge.
3. **List hover = keep today's card hover** (round 2: lift and media zoom, exactly as on `main`) on the list cells, active only at p = 1. The moving fan cards have no hover zoom (pointer cursor only).
