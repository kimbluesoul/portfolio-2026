# Home ↔ case page: the colour drains like water （水退下去）

Product Owner decision 2026-12-25, after the prototype https://claude.ai/artifact/4hTEbiJg98nmX7RHNa8tum (source [`water-drain/prototype.src.html`](water-drain/prototype.src.html), images left out): **preset 「輕柔」**, on large screens and on phones. That preset has **no film** of water behind the edge. This sheet extends [`page-transitions.md`](page-transitions.md); everything it does not mention stays as written there.

Reference images (real page transitions on the live pages, 1600 × 900 and 390 × 844): [`ref-1`](water-drain/ref-1-drain-1600.jpg) draining, [`ref-2`](water-drain/ref-2-rise-1600.jpg) rising, [`ref-3`](water-drain/ref-3-drain-390.jpg) phone.

## What the visitor sees
1. **Work → case page.** Whatever is on the screen (work colour, name, text, header) drains downwards behind a wavy edge and uncovers the case page, which stands still underneath. The name and text sink a little with the water.
2. **Case page → the same work on Home** (both 「← 所有作品」 links, or browser Back): the same motion backwards. The water rises from the bottom over the case page.
3. **The card is not part of the water.** It keeps today's `case-media` morph (800 ms, same easing) and always lies above it.
4. **No whole-page crossfade** in these two cases. The water edge is the only change between the pages.

### When it plays
| Navigation | Transition |
|---|---|
| Home, screen on a work colour → `/work/<slug>/` | water drains |
| `/work/<slug>/` → Home, landing on a work colour | water rises |
| Home hero (fan) or About on screen ↔ case page | as today: morph + 280 ms crossfade |
| Any other navigation | as today |
| Reduced motion, Firefox | instant, as today |

「On a work colour」 means:
- Landscape from 48rem (stage): the header has a non-empty `data-stage-tone` (the hero and About set it to an empty string).
- Everywhere else (blocks): the vertical centre of the viewport lies inside one of the `#work-<slug>` articles. Two work colours may be on the screen; both drain together.

## Numbers
| | Large screens | Phones |
|---|---|---|
| When | stage, and portrait from 40rem | everything else |
| Duration `D` | **1100 ms** | **900 ms** |
| Wave height `A0` | **30 px × k** | **15 px** |
| Scale `k` | stage: `min(vw / 1920, vh / 1000)`; portrait: `vw / 820` | — |
| Ripple speed | 2 | 2 |
| Text carried | 20 % | 20 % |

With `x` = elapsed / `D` (0 → 1), and `w`, `h` = the size of the snapshot (the computed width and height of the animated `::view-transition-…(root)` pseudo-element, not `innerHeight`):

| Part | Rule |
|---|---|
| Progress | `f = x² (3 − 2x)` |
| Wave height | `A = A0 × sin(π x)^0.6` |
| Edge | `y = −1.6 A + (h + 3.2 A) × f` |
| Ripple time | `t = 2 × x × D / 1000` |
| Wave | 13 points, `k` = 0 … 12, across `w`: `y(k) = y + A × (sin(0.75 k + 1.7 t) + 0.5 sin(1.35 k − 1.1 t))`, joined by the same smooth cubics as `wave()` in `work-stage.ts` |
| Water | everything **below** the edge, down to `h + 4` |
| Carry | the whole snapshot moves down by `c = 0.2 × max(0, y − 1.5 A)`. The clip belongs to the same element, so subtract `c` from every `y(k)` |

`c` uses `y − 1.5 A` (the prototype used `y`) so that the moved snapshot never shows its own straight top edge above a wave crest. The difference is at most 9 px.

Rising uses the same keyframes with the direction reversed. Easing is `linear`, because `f` already contains it.

## How it is built (ARCHITECTURE v1.33)
No new library, no canvas, no extra element.

- **Water layer:** draining animates `::view-transition-old(root)`, raised above the new page. Rising animates `::view-transition-new(root)`, which is already on top. The other root snapshot stands still: no opacity change, `mix-blend-mode: normal`.
- **Keyframes:** built once per navigation, 33 keyframes of `clip-path: path()` and `transform` with the same path commands, and run with `documentElement.animate(…, { pseudoElement })` after `viewTransition.ready`. No frame loop.
- **State:** `data-water="drain" | "rise"` on `<html>`, set in `pagereveal` and removed when `viewTransition.finished` settles, also on failure. The CSS in `global.css` depends on it. Without it, today's transition runs.
- **Old page → new page:** the case page cannot see what Home showed. On `pageswap` Home writes one `sessionStorage` entry (work slug and `scrollY`) when the navigation qualifies, and deletes a stale entry when it does not. The case page keeps the entry for Back. Storage may throw: then today's transition runs.
- **Blocks, going back:** at `pagereveal` a freshly loaded Home is still at scroll 0, so the browser would show the hero. Before the check, Home scrolls instantly to `#work-<slug>` (link) or to the stored `scrollY` (Back, same slug). The stage already does this itself.
- **Script:** `pagereveal` comes before deferred modules, so the code stays in small classic inline scripts in `<head>`, hashed by Astro's CSP. Limit 2.5 KB in total for page transitions (was 1 KB), on Home and case pages only.
- **If the article is not parsed yet** at `pagereveal`, today's transition runs. Do not delay the first paint for it.

## Acceptance
1. Work → case at 1600 × 900, 820 × 1180 and 390 × 844: with every view-transition animation set to 50 %, the top of the screen shows the case page, the area under the edge shows the work colour, and the edge is not straight.
2. 「← 所有作品」 and Back at the same three sizes: the same picture in reverse, ending on the same work with no jump afterwards (article top within ± 1 px of the target).
3. Durations as in the table; the card still takes 800 ms and lies above the water in both directions.
4. No 280 ms crossfade is visible: at 50 % neither page is transparent.
5. From the hero fan, from About, and between case pages: no `data-water`, transition as before.
6. After every transition: no `data-water`, no `view-transition-name`, page usable.
7. Reduced motion: no transition and no `data-water`.
8. No strip of the other page at the bottom or sides, also with a scrollbar.
9. The existing page-transition and CSP tests pass, with zero console errors.
10. Lighthouse budgets and the phone LCP gate are unchanged.
11. The PO checks smoothness on a real iPhone and iPad.

## Known limits (accepted)
- At 1920 × 1080 the case hero starts at y 986, so on large screens the card mostly sinks towards the bottom edge together with the water. The PO saw this in the prototype.
- The page takes no clicks until the transition ends: 1100 ms instead of 800 ms on large screens.
- Playwright cannot judge how smooth it is on a device.

## Out of scope
Next Project → next case, the hero fan's transition, the stage's own scroll wave, Figma.
