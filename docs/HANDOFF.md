# Handoff

> A status index, not a log (adopted 2026-11-05). Every agent reads it first and updates it when project state changes. Details live in specs, ADRs, ARCHITECTURE, and the PRs; link to them instead of copying them here. The M0–M2 implementation notes that used to be here are in the git history of this file (before PR #72).

## Status (2026-12-02)
- **Home ambient layer** (PO 2026-12-02, spec #133, implementation #134): soft colour wash plus five slowly turning orbit lines behind the Home hero, preset 「輕柔」 from the prototype. After the PO preview check: wash patches fade fully at their edges (closest-side), orbits rotate as HTML layers (no SVG repaint), lines 0.14 / dots 0.30. Home only; reduced motion keeps it still.
- **Positioning copy** (PO 2026-11-30 → 12-01): 88Win Overview rewritten as problem → rebuild → result with real numbers (#126: 6 brand templates, a new brand in about a week instead of a month); resume trimmed (#127). #128 updated the Home introduction, FOCUS (adds 設計系統) and About (three paragraphs; the third says the PO designed the site and built it with AI), and added the device trade-off and fewer revision rounds to 88Win. Claude updated Figma `803:1799` / `803:1883` / `360:251` / `475:953`. The job title stays UI designer; "product" shows through the system work, not the title (PO).
- **Home premium pass B** (PO 2026-11-30, spec #123, implementation #124): clicking a Home card morphs its media into the case hero (800 ms); Back and the 「← 所有作品」 links play it in reverse; every other navigation is a 280 ms crossfade; reduced motion and Firefox switch instantly. Native cross-document View Transitions, no library.
- **Home premium pass A** (PO 2026-11-30, spec #119 / #121, implementation #120): larger Home display type. The PO found the Figma 142 / 96 px too large on the preview and picked option C: Home headline 104 px, About heading 70 px at 1920; 390 stays 42 / 35. Claude updated Figma `803:1799` to 104 / 70 the same day.
- **Daily log**: [`DEVLOG.md`](DEVLOG.md) (started 2026-11-28, with a review of 11-08 → 11-28).
- **Since 2026-11-17**: JHANYU Demo card copy says the demo was not made in Figma and may no longer open (#115, PO); its 390 link cards keep natural heights (#116, PO). The home / resume / 404 share card is v2, OG option A (#117, Figma 789:1831, home.v2.png), live on production.
- **Home opening** (PO 2026-11-10, spec #112, implementation #113): the 「瞬間」 loop in the home headline and the featured-card scroll reveal; the hero's "SELECTED WORK ↓" cue is gone, with the card position unchanged.
- **Milestone**: **M1–M5 are done** (2026-11-06). M5 shipped the share preview (#85 / #86, checked on Facebook and LINE) and JSON-LD (#89, Google Rich Results Test: crawled, no errors; Person / WebSite / CreativeWork are not rich-result types, so "no items detected" is expected). The PO decided against a custom domain.
- **Content**: 88Win's Promotion caption states the AI use (#90, PO 2026-11-06). The other case studies say nothing about AI, which is a PO decision; Home About mentions it once (#128).
- **Content**: no pending media and no `TODO(CONTENT)` remain.
- **Content**: the case-copy pass with the PO is complete for all seven projects (#100, #104, #105, #107, #108, #109, #110). Figma Motion on HUIFA and JHANYU now shows the two steps the site has; the third step is hidden.
- **Architecture**: ARCHITECTURE v1.22 records `<featured-reveal>` (#113). v1.21 records the mosaic `content-visibility` exception (#104). v1.20 records critical / deferred font faces (#101). v1.17 records the share preview and the cache-header fix (#86); v1.16 records `<scroll-restore>` (#81), the media manifest (#79) and CSS browser targets (#83).
- **PO requests 2026-11-07** (#96–#98): 88Win Mobile captions centred; order AMD 05 / HUIFA 06 / JHANYU 07 (JHANYU year 2024); site icons (favicon); the 88Win CARD note is HTML text (Details `split`, ARCHITECTURE v1.19).
- **2026-11-08**: 88Win copy update (#100, PO; Figma `360:251` / `475:953` updated by Claude). It pushed the phone LCP over 2500 ms, so #101 now loads non-hero CJK faces after `load` (ADR-0012 amendment, ARCHITECTURE v1.20): 88Win LCP 2488 → 2337 ms.
- **404 page** redesigned (Figma `728:1945`, spec [`specs/404.md`](specs/404.md) #92, implementation #93). The 390 layout is a proportional proposal; the PO checks it on the live site.
- **Since 2026-11-05**: the backlog PRs A–C (#79, #80, #83) and the scroll-restore fix (#81) are merged, plus smooth anchor scrolling (#84, PO request). #88 made every test scroll explicit, because #84 had made `main` CI flaky.
- **Staging** (mirrors `main` on every merge): `https://staging-portfolio-2026.kimbluesoul.workers.dev/`
- **Production** (`https://portfolio-2026.kimbluesoul.workers.dev/`) is **live and current**. The content gate (option A, ADR-0011 amendment) opened once all media were delivered; every merge to `main` since then has deployed to production automatically (green Workers Builds checks from 2026-11-05 at the latest; verified after #76: all routes 200, unknown paths 404, the PDF served). A red Workers check on `main` is now a real failure.
- **Repository** is public since 2026-11-05 (ADR-0014 amendment).

## Open PRs
| PR | What | Waiting on |
|---|---|---|
| — | None | — |

## 下一個對話先做 (next conversation starts here)
1. **Home premium pass is done** (a: #119–#122 display type; b: #123 / #124 page transitions) **the positioning copy is done** (#126–#128) and **the Home ambient layer is done** (#133 / #134, see Status). Rejected: smooth-scroll library (ADR-0007), cursor follower. No open work: treat the site as done unless the Product Owner brings a new goal or content.
2. Optional: the backlog below, one Codex brief at a time, only if the Product Owner wants it.

## Next owner and next action
1. **Product Owner**: new content or design changes as they come; no milestone is open.
2. **Codex**: the backlog below, one task brief at a time, when the Product Owner wants it.
3. **Claude**: media PRs when the Product Owner delivers new files (always a new versioned filename, ARCHITECTURE §9.2).

## Blockers and decisions pending
| Item | Blocks | Owner |
|---|---|---|
| — | None | — |

## Backlog (non-blocking review findings)
| Source | Item |
|---|---|
| #93 P3 | `global.css`: the shared brand button is still named `.resume-link` although the 404 "Return Home" uses it too; give it a generic name |
| #93 P3 | `404.astro`: the viewport layout uses `body:has(.not-found-page)`; `:has()` needs Firefox 121 while `cssTarget` is Firefox 114. Older Firefox falls back to the normal layout (footer below the fold) |
| #93 P3 | `smoke.spec.ts`: the 404 layout test covers 1920 only; add 390 × 844 (no vertical scroll, footer bottom = 844) |
| #98 P3 | `DETAIL_SPLIT_SLOTS` mobile `sizes` is a fixed `310px`; on phones wider than 390 the image renders wider. No visible loss while the source is 620 w; follow the real width if a wider source is added |
| #94 P3 | `.stylelintrc.json` only extends `stylelint.config.mjs`: point `stylelint-guards.test.ts` at the `.mjs`, delete the shim, update the ARCHITECTURE §tree line, and assert each rule's message |
| #110 P3 | `smoke.spec.ts`: the HUIFA Interaction & Motion comment still says Figma 792; the frame is 690 since the two-step sync. The gate value is unaffected |
| #113 P3 | `ProjectCard.astro`: the composite media markup exists twice (featured and non-featured branches); a media change has to be made in both |
| #113 P3 | `ProjectCard.astro`: the featured background renders at window width (100vw) while its `sizes` describes the card width, about 11 % upscaled at DPR 1 (ARCHITECTURE §9.1). No visible loss on the soft abstract image today |
| #124 P2 | `global.css` top `:root`: `--motion-duration-page-media` / `--motion-ease-page-media` belong in `tokens.css` with the other `--motion-*` tokens |
| #124 P3 | `BaseLayout.astro`: the page-transition head script is one minified line; add a short comment naming `pageswap` / `pagereveal` and the URL rule |
| #124 P3 | `page-transitions.spec.ts`: the first test reads the hero's `case-media` name after the URL change; on a slow runner the 800 ms transition may already be over. If it flakes, record the name inside the pagereveal probe |
| #113 P3 | `featured-reveal.ts`: finds the hero by the `.hero` class and owns the headline's off-screen observer; a data attribute and a separate small element would keep the boundaries clearer |
| #134 P3 | `HomeHero.astro` `.ambient-hero-box`: the orbit centre is 68 % of the viewport width, the spec says 68 % of the hero box (about 35 px further right at 1920). PO accepted the look; align only if the PO asks |
| #134 P3 | `featured-reveal.ts`: the ambient pause follows the headline leaving the screen, not the whole hero; the lower part of the layer may be visible while paused. Not noticeable at these speeds |

## Recorded decisions
Decisions live where they apply. Start here:
- Architecture: [`ARCHITECTURE.md`](ARCHITECTURE.md) (status line lists every version) and [`ADR/`](../ADR/README.md).
- Design: [`DESIGN_SYSTEM.md`](DESIGN_SYSTEM.md) (typography, header, motion).
- Product questions Q1–Q11: ARCHITECTURE §17.
- Media and per-project assets: [`ASSETS.md`](ASSETS.md). Page specs: [`specs/`](specs/README.md).
- Process: roles and review format in `CLAUDE.md`; task brief, fix rounds and the architecture fast lane in `AGENTS.md`.

## Operational notes
- Workers Builds: build `pnpm build`, deploy `npx wrangler deploy`, root `/`, Node 24, pnpm 11.25.0. Retrying an old failed build reuses its old settings, so validate settings with a new commit.
- Production guard: the build fails on pending media or `TODO(CONTENT)` when `WORKERS_CI_BRANCH === 'main'`.
- CSP: Astro's hashed meta CSP owns the resource directives; `_headers` holds only `frame-ancestors`, `base-uri`, `object-src`, `form-action`.
- Local E2E: run `CI=true pnpm test:e2e`, otherwise Playwright reuses a stale `astro preview` on port 4321.

## Milestone tracker
| Milestone | State |
|---|---|
| M0 Bootstrap | Done (#2) |
| M1 Home | Done (#10) |
| M2 Case template + 88Win | Done (#14, follow-ups through #46) |
| M3 Remaining case studies | Done: pages #21, #31, #49–#53; media #54–#60, #66, #71; reveals #68; header #69 / #70 |
| M4 Resume | Done (#73 spec, #74 implementation, #75 polish) |
| M5 Launch hardening | Done: 404 and sitemap (M0–M1), share preview #85 / #86, JSON-LD #89; no custom domain (PO) |

## Workflow
Product Owner confirms the spec → Claude writes the task brief (AGENTS.md) → Codex implements, local gates green → PR (template: acceptance, not done, known limits, review focus) → 4 CI checks green → Claude reviews (P0–P3 + category) → one fix round → Claude re-reviews → Product Owner decides product / UI questions and merges.
