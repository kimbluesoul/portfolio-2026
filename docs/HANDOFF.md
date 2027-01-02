# Handoff

> A status index, not a log (adopted 2026-11-05). Every agent reads it first and updates it when project state changes. Details live in specs, ADRs, ARCHITECTURE, and the PRs; link to them instead of copying them here. The M0–M2 implementation notes that used to be here are in the git history of this file (before PR #72). The text before the 2026-12-25 clean-up is in [`archive/HANDOFF-2026-12-25.md`](archive/HANDOFF-2026-12-25.md).

## 狀態卡
- 階段：M0 完成｜M1 完成｜M2 完成｜M3 完成｜M4 完成｜M5 完成｜R1 完成｜R2 完成｜R3 完成
- 現在：第二輪文案已合併（#197，PO 01-02），網站視為完成，沒有進行中的工作
- 在等：沒有。下次可能只改文字

## Status (2027-01-02)
- **Site-wide copy round 3** (PO 2027-01-02, branch `content/copy-round-3`, in PR): replaces 26 copy fields across 6 project files (`next.oneLiner` and `card.summary` / `seo.description`) and `src/content/resume.yaml`, and regenerates `public/files/Syuan-Ci-Resume.pdf` (v5) with the same wording as `resume.yaml`. For this copy, the YAML is newer than `docs/specs/*.md`.
- **Site-wide copy round 2** (PO 2026-12-29 & 2027-01-01, #197, merged 2027-01-02 Taipei, `8fde142`): replaces 69 copy fields across Home, About and all 7 case pages, replaces the three Home About paragraphs, and removes the 88Win CARD split-media caption (`note`). The About heading cap on desktop is now `12.5cqi` (PO option A), because its second line has 8 characters. `src/content/site.yaml` and `src/content/projects/*.yaml` stay newer than `docs/specs/*.md` and `docs/content/home-copy.md` for copy.
- **Site-wide copy and resume update** (PO 2026-12-29, #193, merged 2026-12-29, `d3d6b3d`): replaces 99 copy strings across Home and all 7 case pages, updates `/resume/` (two-paragraph rendering for summary / experience / App entries, adds 「AI 協作 Dashboard（自用工具）」 under personal projects and 「實機驗收」 under skills) and regenerates `public/files/Syuan-Ci-Resume.pdf` (v4). For the changed strings, `src/content/site.yaml`, `src/content/resume.yaml` and `src/content/projects/*.yaml` are newer than `docs/specs/*.md` and `docs/content/home-copy.md`: **for copy, the YAML wins**. Home About shows the same TOOLS / SKILLS tags as the resume (a unit test keeps them equal); the new tag spacing is in [`specs/resume.md`](specs/resume.md) and [`specs/home-stage.md`](specs/home-stage.md). About and the footer now lay out from the start on the stage (ARCHITECTURE v1.36).
- **「水退下去」 (R3)** (PO 2026-12-25, spec [`specs/water-drain.md`](specs/water-drain.md), ARCHITECTURE v1.33): opening a case from a work colour on Home drains the colour behind a wavy edge; returning raises it. Implementation #186 (Codex, then Antigravity), merged 2026-12-25 (`78c45ab`). **Accepted by the PO on 2026-12-29** (「水退下去看完了沒問題」).
- **Home stage 「換場」 (R3)** (PO 2026-12-24, spec [`specs/home-stage.md`](specs/home-stage.md), ARCHITECTURE v1.32): the Home work list becomes a full-screen stage, one colour per work. Implementation #181, merged 2026-12-25 (Taipei). iPad Safari fix #183, merged the same day (`a2897c5`): layout height `100svh` and paint height `100lvh` are separate, so the work colour reaches the bottom when the toolbar collapses.
- **「順著停」 (R3)** (PO 2026-12-25, spec [`specs/home-stage.md`](specs/home-stage.md) 「Where the scroll stops on touch devices」, ARCHITECTURE v1.35): on landscape touch devices the stage comes to rest on a work; desktop scrolling is unchanged. Implementation #191, merged 2026-12-25.
- **Work colour tone** (PO 2026-12-17, spec [`specs/work-tone.md`](specs/work-tone.md) #177, implementation #178 via the workbench, merged 2026-12-17): each case page uses its work's colour as the accent (header logo, active Work, eyebrows, accent words, Next arrow, link-card hover); FITZONE accent words get a yellow highlighter stroke; Home, About, Resume, 404 and every footer stay `#1F3BD6`. Tone hex values are primitives in `tokens.css`, mapped in `work-tones.css` under `data-work-tone`. Next arrows on hover / focus stay dark circle + white arrow on every work (PO, #178 fix round).
- **Daily log**: [`DEVLOG.md`](DEVLOG.md) (started 2026-11-28, with a review of 11-08 → 11-28).
- **Content**: 88Win's Promotion caption states the AI use (#90, PO 2026-11-06). The other case studies say nothing about AI, which is a PO decision; Home About mentions it once (#128).
- **Staging** (mirrors `main` on every merge): `https://staging-portfolio-2026.kimbluesoul.workers.dev/`
- **Production** (`https://portfolio-2026.kimbluesoul.workers.dev/`) is **live and current**. The content gate (option A, ADR-0011 amendment) opened once all media were delivered; every merge to `main` since then has deployed to production automatically (green Workers Builds checks from 2026-11-05 at the latest; verified after #76: all routes 200, unknown paths 404, the PDF served). A red Workers check on `main` is now a real failure.
- **Repository** is public since 2026-11-05 (ADR-0014 amendment).
- **Older entries** (Home fan, ambient layer, premium passes, copy passes, M1–M5 details): the archive file above.

## Open PRs
| PR | What | Waiting on |
|---|---|---|
| #198 | Dependabot: 9 non-major package updates. Do not merge while red: `pnpm check` crashes on mismatched `@emnapi` versions (checked 2027-01-02). The site does not need it | A green run |

## 下一個對話先做 (next conversation starts here)
**2026-12-29: the PO closed R3 and is satisfied with this version** (「R3收尾，我也覺得這次滿意了，下次可能再改字而已」). The site is done; no work is open. Do not propose new work unless the PO brings it.

1. **If the PO wants text changes:** the text is in `src/content/site.yaml` (Home), `src/content/projects/*.yaml` (cases) and `src/content/resume.yaml` (resume). List old → new for the PO first, then one brief. Check line counts at 1920 and 390. Home About tags must equal the resume's (a unit test checks it). A resume change also needs a new PDF.
2. **Not reported one by one when R3 was closed; act only if the PO sees a problem:** on the iPad, the portrait hero, the About jump, rotation, first entry into 88WIN and BACK TO TOP in landscape (#181); about 0.7 s between the tap and the water; one page drop with white at the top. Likely causes of a flash or jump: the first two #186 P2 rows in the Backlog. A card in the desktop hero fan keeps opening with a crossfade and no water (Claude's default, no objection from the PO).
3. The Figma Home frames still show the old list and the old 06 / 07 order; ask the PO before touching them.
4. Never confirmed since 2026-12-17: `/work/sss/` at 1920 shows its hero on production, and `hero-showcase.CxQT_Jri_Z1yWv4J.avif` is 77,491 bytes.

**Cloud sessions (PO 2026-12-15 moved to a claude.ai/code cloud chat).** A cloud session sees only what is in this repo. It does **not** have: the PO's global preferences, `CLAUDE.local.md` and `collab-kit/` (both excluded from git on the PO's PC), Claude's memory, the `%LOCALAPPDATA%/Temp/pf-backup` scripts / briefs / prototype sources, the PO's asset drive `E:portfolio-assets`, or Windows tools (ffmpeg, Edge for Lighthouse). So in a cloud session: (a) reply to the PO in **Traditional Chinese**, plain language, step-by-step UI instructions when they must act in GitHub / Cloudflare / Figma, and end with a short 「你接下來要做的」 list; (b) roles stay: PO = product / design and merges PRs; Claude = architect + reviewer; Codex or Antigravity = implementer (briefs are one quoted Chinese paragraph and name the model: Codex default Sol · 中, Antigravity default Gemini 4 Neon · Medium); the PO OKs every brief before it is sent; (c) ask product / visual questions with a recommended option first, never decide a UI question silently; one workstream at a time; (d) media work (new files under `/media` need a new `.vN` name, ARCHITECTURE §9.2) and real-phone / Lighthouse measuring stay on the PO's PC; (e) doc-only PRs can merge without waiting for CI; any PR that changes the site must be all green first, since every merge to `main` deploys production at once and `main` has no branch protection.

**Selected-works PDF** (Figma only): finished 2026-12-03, deliverable `Downloads/Syuan-Ci-Selected-Works-2026.pdf`. How it was made and shrunk: item 3 in the archive file.

## Next owner and next action
1. **Product Owner**: new content or design changes as they come; no milestone is open.
2. **Codex**: the backlog below, one task brief at a time, when the Product Owner wants it.
3. **Claude**: media PRs when the Product Owner delivers new files (always a new versioned filename, ARCHITECTURE §9.2).

## Blockers and decisions pending
| Item | Blocks | Owner |
|---|---|---|
| — | None | — |

## 下一次網站改版方向 (parking lot, PO 2026-12-10)
Not started; no brief, no Figma yet. Recorded so the next redesign starts from the PO's own words.
1. **更有個性**: a stronger, more personal visual identity than the current calm system.
2. **更有動態**: more motion across the site (beyond the Home ambient layer #134 and the page transitions #123 / #124).
3. **作品色調** (done 2026-12-17: spec #177, implementation #178, option A): opening a work switches the page to that work's colour tone (e.g. DURO orange `#F07C1E`, FITZONE yellow `#F5C400`, as in the 2026 selected-works PDF).
**PO clarified (2026-12-10): the real goal is 「更專業的感覺」.** Reference: https://www.aja-creative.com/case (AJA Creative, a UX agency). What makes it feel professional, from Claude's look: (a) each case headline states the client's business problem / outcome (「品牌｜翻轉悠久品牌形象，定義與時俱進的溝通策略」), not just the project name; (b) an industry label above each title (金融與保險, 交通與運輸) and service tags below (EXPERIENCE / STRATEGY / RESEARCH / BRANDING); (c) a strict 3-column grid with thin vertical column lines and lots of white space; (d) uniform device mockups (laptop + phone) as card images; (e) restrained motion (scroll reveals, a highlight sweep on key words); (f) each case opens a separate microsite in the client's own colours (where the per-work colour tone comes from). So "personality / motion" should serve "professional": structure and copy first, motion restrained.
**2026-12-15 (PO): direction = 混合版**, built as R1–R3. The exploration notes and Figma node list are in the archive file.

How to start: Figma exploration first, then a quick Artifact prototype for the motion / colour switch for the PO to feel (see memory "prototype before motion spec"), then the architecture check (per-work theme tokens, contrast / accessibility of each tone, View Transitions).

## Backlog (non-blocking review findings)
| Source | Item |
|---|---|
| #197 P3 | `.detail-card-split-lead` in `case.css` (two places) has a `gap` with no effect now that the caption is gone; remove it the next time this card changes, keep the top padding |
| #193 P3 | Splitting text into paragraphs on a blank line is written three times (`ResumeOverview.astro`, `EntrySection.astro`, `ResumeAbout.astro`); share it the next time resume paragraphs change |
| #186 P2 | The drain has no end state held (`BaseLayout.astro`): Home could flash in the last frame. Theoretical, not seen; hold the end state if the PO sees it |
| #186 P2 | The restored scroll position is held only until the transition ends: on a slow phone, Safari may still jump to the top of the work when the page loads later. Hold until load, release when the visitor scrolls |
| #186 P2 | The 1600 × 900 case in `page-transitions.spec.ts` sometimes passes only on retry. Find the cause |
| #186 P3 | 「No water」 tests for the fan and About run at desktop width only; add 820 and 390, and browser Back to the hero after opening from the fan |
| #186 P3 | The inline transition script is hard to read and 19 bytes under its 2,560-byte limit; consider readable source minified at build |
| #183 P3 | Toolbar collapsed: the first frame of a work change may show a 2–10 px corner of the next card at the bottom (calculated, not seen by the PO on the iPad). If it shows, start the card below the paint height; resting positions stay |
| #183 P3 | `--stage-layout-height` / `--stage-paint-height` are set on `html:has(work-stage)`; Firefox 114 has no `:has()`. Define them on the Home `html` instead |
| #183 P3 | Remove the two `console.info` calls in `tests/e2e/home-stage.spec.ts` |
| #183 P3 | Docs (Claude): the `<work-stage>` row in ARCHITECTURE does not mention the layout / paint height split |
| #181 P2 | About jump on Home: clicking About while Chromium is still scrolling smoothly to HUIFA can overshoot by a few px. Stop the running scroll first and add a test |
| #181 P2 | E2E cases that passed only on retry: WebKit long jump (Contact → BACK TO TOP) and first entry into 88Win, WebKit 360 px `/404/` overflow, Chromium landscape 88Win size. Find the cause if they recur; the WebKit ones could be a real iPad problem |
| #181 P2 | Reloading at About or the footer may flash the hero first |
| #181 P2 | Rotating the iPad inside a case page, then browser Back, may land on another work |
| #181 P2 | Landscape: the wave appears at full height within one frame when About starts to rise |
| #181 P2 | A tilted card may snap upright on page load or window resize |
| #181 P2 | CI does not keep the Home LCP value (Lighthouse reports are not uploaded) |
| #181 P3 | iPad Safari may change its height in several steps while rotating, leaving a block off the top edge; a phone crossing 768 px on rotation does not keep its work |
| #181 P3 | Landscape browsers without AVIF fall back to the phone image on the stage; `data-stage-jump` is removed too early on rapid jumps; the header fade relies on the global reduced-motion rule |
| #181 P3 | Hand-entered `--advance` widths and the 16.25rem footer height; no tests for "touch never tilts" and "the pointer loop stops" |
| #181 P3 | Retake the outdated screenshots `hero-tablet.jpg`, `about-desktop.jpg`, `about-mobile.jpg` |
| #181 P3 | Docs (Claude): `home-stage.md` answer 3 still says 48 px from 48rem (now 40rem portrait), and the portrait hero cards reaching the screen top is not recorded; ARCHITECTURE lacks the Home inline script, `rel="expect"`, the landscape condition and the portrait tablet layout |
| 2026-12-17 incident P2 | Build check: after `astro build`, fail if any generated image in `dist/_astro` does not decode completely (a truncated AVIF from a stale Cloudflare build cache reached the previews and staging unnoticed) |
| #178 P2 | `tokens.css` DURO / JHANYU `hover` (`#D46300`, `#D25700`) reach only ~4.25 / ~3.9 : 1 against their dark `on`. No effect today (`--color-bg-brand-hover` is used only by `.resume-link:hover`, which is not on case pages); fix before any case-page button uses it |
| #178 P3 | `global.css`: `.accent` moved into the `tokens` layer so the FITZONE highlighter wins; add a comment, or later a `components` layer before `base` |
| #178 P3 | `work-tone.spec.ts`: the DURO footer test compares the `--color-bg-brand` string, not a computed colour of a footer element |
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
| #168 P3 | `ProjectCard.astro` (48rem and up): all six grid cards use `content-visibility: visible` so the fan hand-over can measure them; if the list grows, measure on demand instead |
| #168 UI question | Desktop fan: Tab from the `›` arrow jumps to the work list; PO to decide if focus order should change |
| #156 P3 | `page-transitions.spec.ts`: the 4x-CPU resume test waits a fixed 1500 ms for the fan to settle; wait on a fan "settled" state instead |
| #156 CI flaky | webkit-iphone tests passed only on retry at `24110a4`: About smooth scroll (`smoke.spec.ts:361`), hwa-fong mosaic edge 0.02 px (`:1549`), `/404/` 378 px wide at 360 (`:1764`). Watch; fix if they fail on `main` |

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
Redesign 2026-12 (PO 2026-12-17) = R1–R3, from the parking lot above.

| Milestone | State |
|---|---|
| M0 Bootstrap | Done (#2) |
| M1 Home | Done (#10) |
| M2 Case template + 88Win | Done (#14, follow-ups through #46) |
| M3 Remaining case studies | Done: pages #21, #31, #49–#53; media #54–#60, #66, #71; reveals #68; header #69 / #70 |
| M4 Resume | Done (#73 spec, #74 implementation, #75 polish) |
| M5 Launch hardening | Done: 404 and sitemap (M0–M1), share preview #85 / #86, JSON-LD #89; no custom domain (PO) |
| R1 首頁扇形 | 完成：phone vertical fan + desktop fan → list (#156, #168, merged 2026-12-16) |
| R2 作品色調 | 完成：spec #177, implementation #178 (merged 2026-12-17) |
| R3 個性與動態 | 完成（PO 2026-12-29 收尾）：Home 「換場」 (#181, #183) 「水退下去」 (#186) and 「順著停」 (#189, #191) merged 2026-12-25 |

## Workflow
Product Owner confirms the spec → Claude writes the task brief (AGENTS.md) → Codex implements, local gates green → PR (template: acceptance, not done, known limits, review focus) → 4 CI checks green → Claude reviews (P0–P3 + category) → one fix round → Claude re-reviews → Product Owner decides product / UI questions and merges.
