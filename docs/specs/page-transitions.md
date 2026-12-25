# Page transitions (home premium pass B)

**Extended 2026-12-25:** when Home shows a work colour, the whole-page crossfade of rows 1 and 2 is replaced by [`water-drain.md`](water-drain.md). The media morph below is unchanged.

Product Owner decisions 2026-11-30, after the prototype https://claude.ai/artifact/11VcAMeJ3tVmSpbBBAHga6 (toggle 「點擊轉場」). No Figma frame: motion is specified here, and the prototype is the visual reference.

## What the visitor sees
1. **Home card → case page.** Clicking a Home project card moves the card's media box to the case page's hero showcase box: position and size morph, the old picture crossfades into the new one. The rest of the page crossfades.
2. **Case page → Home** (browser Back, the hero 「← 所有作品」, the lower 「← 所有作品」, or the header Work link): the reverse. The hero showcase shrinks back into that project's Home card.
   Rule by URL: rows 1 and 2 apply to any navigation between `/` (with or without `#work`) and `/work/<slug>/`, whatever link or button started it.
3. **Every other same-site navigation** (resume, Next Project, 404, case → case, Home → Home): a plain whole-page crossfade. No element morphs.
4. **Reduced motion:** no transition at all, every navigation is an instant switch (already in `global.css`).
5. **Browsers without cross-document View Transitions** (Firefox today): instant switch, nothing else changes.

## Numbers (PO: prototype values)
| Part | Duration | Easing | Token (new) |
|---|---|---|---|
| Morphing media box (`case-media`) | 800ms | `cubic-bezier(0.7, 0, 0.2, 1)` | `--motion-duration-page-media`, `--motion-ease-page-media` |
| Whole-page crossfade (`root`) | 280ms | `--motion-ease-standard` | reuse `--motion-duration-base` |

- The media box never distorts: when the card and the hero have different aspect ratios, both pictures fill the morphing box like `object-fit: cover`, clipped to the box.
- Same at 390 and 1920.

## Which elements
| Page | Element that carries the shared name | Marker |
|---|---|---|
| Home | the card's `.media` box (featured card: `[data-featured-frame]`) | `data-vt-media` on that element, `data-vt-slug="<project id>"` on the card |
| Case page | `.hero-showcase` | `data-vt-media` |

Only **one** element on each page has `view-transition-name: case-media`, and only during a qualifying navigation (rows 1 and 2 above). Nothing carries the name at rest, so no page ever has a duplicate name and other navigations stay a plain crossfade.

## Acceptance
- Chromium E2E: card → case gives a transition whose new page names the hero showcase; Back from the case page names the matching Home card; reduced motion gives no transition; no element keeps the name after the transition ends; a Home → resume navigation names nothing.
- The existing CSP E2E (all routes, `_headers` applied) stays green with zero console errors.
- PR body: one mid-transition screenshot (about 50 %) of card → case at 1920 and at 390.
- Phone LCP gate on `/work/88win/` unchanged (≤ 2500 ms). Lighthouse loads pages directly, so a transition never runs there.

## Known limits (accepted)
- If the case hero image has not loaded when the new page first paints, the box morphs into the hero background and the image appears when it arrives.
- Back to `/#work` from the lower link lands on the anchor; if the card is outside the viewport the box flies from or to off screen.

## Out of scope
Next Project card → next case morph, header or footer staying fixed during the crossfade, any animation library, Safari-specific fallbacks.
