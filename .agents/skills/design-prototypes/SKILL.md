---
name: design-prototypes
description: Build, verify, and publish side-by-side interactive HTML UX prototypes under public/prototypes/<slug>/ for GitHub Issue owner review (Stage 1) and implement the selected direction cleanly in a fresh session (Stage 2). Use when an issue or owner request asks for interactive design options before editing src/app/.
---
# design-prototypes

Two-stage workflow for exploratory UI changes on `learn-hub` so the owner can compare live mobile prototypes on GitHub Pages and pick (or refine) one before any live `src/app/` code changes.

## stage 1 — prototype exploration (do not edit `src/app/`)

1. **Scope & guardrails:**
   - Keep `src/app/**`, `curricula/**`, and protected paths (`tests/smoke/**`, `playwright.config.ts`, `.github/**`) untouched.
   - Zero new npm dependencies; prototypes must be self-contained HTML/CSS/JS with zero external URLs or CDN assets.
   - Never include real lesson answers, target drum step patterns, or solution strings in prototype copy.
2. **Confirm PWA / Service Worker isolation (`vite.config.ts`):**
   - Ensure `VitePWA({ workbox: { ... } })` includes both:
     - `globIgnores: ['prototypes/**']` (prevents bloating installed phone PWA precache), and
     - `navigateFallbackDenylist: [/\/prototypes(?:\/|$)/]` (prevents an installed PWA Service Worker from hijacking `/learn-hub/prototypes/...` with `index.html`).
3. **Author `public/prototypes/<slug>/`:**
   - Create `index.html` (comparison hub with option cards, thumbnail previews, comparison matrix, and link back to Issue `#<N>`) plus 2–3 genuinely distinct `option-a.html`, `option-b.html`, `option-c.html` interactive prototypes.
   - Match the current app's visual system (OLED cyberpunk synth-city dark mode default + light theme toggle, lowercase UI labels, colorblind-safe states paired with shape/stroke/glyph, `prefers-reduced-motion: reduce` support, `>= 48 px` touch targets, `>= 12 px` readable text, zero overflow at `411×816` and `360×800`).
   - Default to the realistic scenario from the owner's feedback/screenshots, and include a collapsible demo toolbar (scenarios, dark/light toggle, option links) that hides completely when `?clean=1` is passed.
4. **Capture previews, inspect visually & add e2e coverage:**
   - Build (`npm run build`) and capture crisp `411×816` (DPR 2) PNG previews under `public/prototypes/<slug>/previews/` using `?clean=1` against `./node_modules/.bin/vite preview` spawned directly (not via `npx`, and always terminated in `finally` so Vite 8's `vite:command-lock` never blocks subsequent Playwright runs; use a distinct `PLAYWRIGHT_PORT` if running in parallel).
   - Visually inspect every generated PNG with `view_file` to catch clipped text, weak hierarchy, or element overlap.
   - Add or extend `tests/e2e/prototypes.spec.ts` to verify all prototype pages across `pixel-11-pro` (`411×816`) and `narrow-360` (`360×800`) for zero console/page errors, zero document overflow, `>= 47.5 px` interactive controls, key interaction invariants, and built `dist/sw.js` exclusion of `prototypes/`.
5. **Ship Stage 1 PR & post structured issue comments:**
   - Add `changes/<slug>-prototypes.yaml` (`date`, UTC `timestamp`, lowercase spoiler-free `summary`, `feedbackIds`, `placeholders: []`).
   - Run `npm run check && npm run build && npx playwright test` (full suite).
   - Open PR with **`Refs #<N>`** (never `Closes #<N>` — keep the issue open!) and enable `gh pr merge <PR> -R FiniteZombie/learn-hub --auto --squash --delete-branch`.
   - Post **1 hub/workflow comment + 1 comment per option** on Issue `#<N>`, each ending with `<!-- agent:prototype-explorer -->`:
     - Live GitHub Pages link (`https://finitezombie.github.io/learn-hub/prototypes/<slug>/option-X.html`, noting ~1–2 min deploy after PR merges).
     - Embedded `main` preview PNGs (`https://github.com/FiniteZombie/learn-hub/blob/main/public/prototypes/<slug>/previews/<file>.png?raw=true`).
     - Concise layout hierarchy, interaction behavior, pros/trade-offs, and simple pick instructions (reply `"option A"`, `"option B"`, `"option C"`, `"this one"`, or a trait mix/refinement).
   - Label the issue `needs-you`: `gh issue edit <N> -R FiniteZombie/learn-hub --add-label needs-you`.

## stage 2 — post-selection implementation (fresh session)

1. **Start fresh for context efficiency:** run Stage 2 in a **new single-agent Orchestrator session** on updated `main` (not inside the exploration `/swarm` thread) since live UI implementation touches one tightly coupled surface (`src/app/`).
2. **Read the full issue thread:** run `gh issue view <N> -R FiniteZombie/learn-hub --comments` and inspect the referenced `public/prototypes/<slug>/` files on `main`.
3. **Iterate or implement:**
   - If the owner asked for prototype refinements before coding, update `public/prototypes/<slug>/` + previews + comments, keep `needs-you`, and ship another `Refs #<N>` PR.
   - Once the owner has picked a direction, remove `needs-you` (if still present), implement the chosen design in `src/app/` preserving all protected smoke/e2e invariants and relevant `docs/specs/*.md`, add `changes/<slug>.yaml`, run `npm run check && npm run build && npx playwright test`, and capture & inspect dark/light screenshots at `411×816` and `360×800` in scratch storage (spawning `./node_modules/.bin/vite preview` directly and terminating it in `finally`) to verify visual polish (blur, contrast, disabled fills, non-overlap) before opening an auto-merge PR with `Closes #<N>`.
