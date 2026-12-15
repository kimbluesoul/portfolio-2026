# Home ambient layer: soft wash + orbit lines

Product Owner decision 2026-12-02, after the prototype https://claude.ai/artifact/AnLdToVas5rCjbCJNLsChP. The PO picked the **「輕柔」** preset (wash 55 %, lines 35 %, speed 30, glass card **off**). Reference mood: lysdesign.work, borrowed as atmosphere only. Layout, copy, type, the 「瞬間」 loop, the featured reveal and every card stay as they are.

There is no Figma frame for this layer. This sheet is the contract; the prototype is the visual reference.

## What it is
A decorative layer behind the Home hero, made of two parts:
1. **Wash**: three soft colour patches that drift very slowly.
2. **Orbits**: five thin ellipses around one centre, each turning slowly; three of them carry a small dot that travels along the ellipse.

Home only. Case pages, Resume and 404 do not get it.

## Placement
| Rule | Value |
|---|---|
| Width | Full bleed (viewport width), not the 1728 content width. Must not create horizontal scroll at any width ≥ 360. |
| Top | Starts at the top of the page, so it also sits behind the header. |
| Bottom | Fades to transparent (mask) over its last 30 %, ending at the top edge of the featured card. No visible band edge. |
| Stacking | Behind all hero text and the header; `pointer-events: none`; `aria-hidden="true"`; not focusable. |
| Featured reveal | When `<featured-reveal>` fades and lifts the hero (opacity → 0.45, −28 px), the layer fades with it. Simplest: it lives inside `.hero` or under the same element the fade is written to. |
| Layout | Absolutely positioned. Hero height, the 390 height gates and CLS must not change. |

## Wash
Painted with `radial-gradient(closest-side, colour 0%, color-mix(in srgb, colour 50%, transparent) 45%, transparent 100%)` (no `filter: blur`). The `closest-side` sizing makes every patch reach full transparency at its box edge at every viewport width. Over `--color-bg-canvas` (`#f3f3f3`), the whole wash layer has **opacity 0.47**.

| Patch | Colour | Size (of the layer box) | Centre (of the layer box) | Drift period |
|---|---|---|---|---|
| A | `#c9d3ff` | 55 % × 60 % | 72 %, 25 % | 26 s |
| B | `#e4d9ff` | 45 % × 55 % | 18 %, 58 % | 32 s, reverse |
| C | `#d6ecff` | 40 % × 45 % | 75 %, 78 % | 38 s |

Each patch is an ellipse that is solid at its centre, passes through a 50 % colour mix at 45 %, and reaches full transparency at its closest box edge. Drift: `transform: translate(4%, 6%) scale(1.08)` and back (`alternate`, `ease-in-out`, infinite).

## Orbits
Centre: **68 % across, 45 % down** the hero box (to the right of the headline, so lines pass behind the text but never sit densely on it). Size base `B = max(viewport width, 700 px)`. At 390 the same rule applies; the right part of the rings simply leaves the screen.

| Ring | Radius x | Radius y | Start tilt | Turn direction | One full turn | Dot |
|---|---|---|---|---|---|---|
| 1 | 0.42 B | 0.20 B | −16° | clockwise | 262 s | yes, starts at 0° |
| 2 | 0.36 B | 0.27 B | +20° | counter-clockwise | 218 s | yes, starts at 120° |
| 3 | 0.48 B | 0.14 B | +5° | clockwise | 187 s | yes, starts at 240° |
| 4 | 0.30 B | 0.30 B | 0° | counter-clockwise | 164 s | no |
| 5 | 0.52 B | 0.24 B | −34° | clockwise | 145 s | no |

- Line: 1 px, colour `--blue-600` (`#1f3bd6`) at **opacity 0.14**.
- Dot: 5.2 px diameter, `--blue-600` at **opacity 0.30**. Besides turning with its ring, each dot travels once around its ellipse every **71 s**, in the ring's direction.
- The ellipses must stay true ellipses (no visible wobble or pulse).

## Motion rules (ARCHITECTURE §8)
- CSS only. No canvas, no new script, no animation library. Each orbit is a B × B HTML `div` that rotates with `transform`; its inline SVG ellipse stays still and does not use `vector-effect`. Each dot uses nested HTML `div`s: the outer radius is `(a + b) / 2` and turns once every 71 s in the ring direction; the inner radius is `(a - b) / 2` and turns twice as fast in the opposite direction relative to the outer layer. Animate `transform` (and nothing else), and add `will-change: transform` to every moving element.
- First paint shows the layer already at its start pose; nothing fades in on load, and the layer must never delay or become the LCP element.
- `prefers-reduced-motion: reduce`: layer visible, every animation off (start pose).
- Pause all its animations while the hero is off screen, using the signal `<featured-reveal>` already keeps for the 「瞬間」 loop (extend it to the hero if needed).

## Tokens
Add the colours and the two opacities above to `src/styles/tokens.css` as named tokens; components use tokens only.

## Gates
- Home LCP, CLS and page weight budgets unchanged (§13). The layer adds no image or font request.
- E2E (new `tests/e2e/home-ambient.spec.ts` or inside `home-opening.spec.ts`): the layer exists on `/` only, is `aria-hidden`, has `pointer-events: none`; with reduced motion its animations are not running; `document.documentElement.scrollWidth` equals the viewport width at 360 and 1920; hero height unchanged against the current gate.
- PO preview check at 1920 and 390 on the branch preview, compared with the prototype 「輕柔」 preset.
