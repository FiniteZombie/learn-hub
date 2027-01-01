---
name: design-prototypes
description: Explore interactive mobile HTML UX prototypes before editing src/app/ — using native Antigravity HTML Artifacts for live chats (Mode A, default) or public/prototypes/<slug>/ + GitHub Pages for async unattended issues (Mode B) — then implement cleanly in a fresh Stage 2 session.
---
# design-prototypes

Two-stage workflow for exploratory UI changes on `learn-hub` so the owner can tap real mobile screens and iterate before any live `src/app/` code changes.

## shared guardrails (both modes)

- Keep `src/app/**`, `curricula/**`, and protected paths (`tests/smoke/**`, `playwright.config.ts`, `.github/**`) untouched during Stage 1.
- Zero new npm dependencies; prototypes are self-contained HTML/CSS/SVG/JS with zero external URLs or CDN assets.
- Never include real lesson answers, target drum step patterns, or solution strings in prototype copy.
- Match `learn-hub` ergonomics: OLED cyberpunk dark default (+ optional light toggle), lowercase UI labels, colorblind-safe states (blue/cyan = good, red = bad, amber/yellow = warning, gray/white = neutral — never red vs. green alone, always paired with shape/stroke/extrusion/glyph), `prefers-reduced-motion: reduce`, `>= 48 px` touch targets, `>= 12 px` text, zero overflow at `411×816` and `360×800`.
- When exploring orthogonal dimensions (e.g., spatial layouts + visual themes), split them into separate prototypes so layout choices aren't confounded by palette choices. For theme explorations, preserve invariant functional grammar (height/pips/status cues) while varying **shape language** (node silhouettes, road/conduit geometry, background motifs) rather than doing palette swaps.

## stage 1a — interactive artifacts-first (default for live laptop & remote chats)

Use this whenever the owner is in a live Antigravity chat (zero git commits, zero PRs, zero GitHub Issues during exploration):

1. **Author into artifact scratch (zero repo writes):**
   - In `/swarm`, workers run on `inherit` workspace and write disjoint self-contained `.html` drafts into `<coordinator-artifact-dir>/scratch/`.
   - Use dual framing: on wide viewports (`> 480 px`, e.g. Antigravity's Side Pane), wrap the app in a centered `411×816` OLED phone frame (with a `360×800` toggle + external scenario/theme controls); on narrow viewports (`<= 480 px`) or `?clean=1`, hide desktop chrome and render full-bleed.
2. **Scratch Playwright verification (no committed test debt):**
   - Run a single `@verifier` worker with a scratch Node + Playwright script serving `<coordinator-artifact-dir>/scratch/` on an ephemeral localhost port (closed in `finally`) across `411×816` and `360×800` (`?clean=1`): verify zero console/page errors, zero horizontal overflow, and `>= 48 px` phone controls.
   - Save `411×816` OLED screenshots into the verifier's brain dir, flag them with `Screenshot: <path> | ...` for the Swarm Overview timeline, and have the coordinator inspect every PNG via `read_file` before publishing.
3. **Publish to Side Pane without burning tokens:**
   - For each verified `.html` file, register it in `<coordinator-artifact-dir>/` via a minimal `write_file` stub (`ArtifactMetadata: { UserFacing: true, RequestFeedback: false }`), copy the full scratch `.html` over it, and run a 1-line `edit_file` touch with `ArtifactMetadata` so the Side Pane loads the full interactive preview.
   - Present clickable links to each artifact, a concise trade-off comparison, and an optional 1-line local `node` static-server command (`0.0.0.0:4179`) for checking real OLED blacks and thumb reach on the Pixel 11 Pro over LAN.
4. **Iterate live in-chat:**
   - Keep builder workers and `@verifier` alive (`waiting`) so follow-up tweaks, remixes, and uploaded reference photos turn around in minutes.
5. **Lock-in handoff (only when the owner says to lock it in):**
   - Write the finalized spec to `docs/specs/<slug>.md`.
   - Copy **only the 1–2 final approved reference `.html` files** into `public/prototypes/<slug>/` (excluded from Workbox precache/fallback by `vite.config.ts`) and link them from `docs/specs/<slug>.md` so a fresh Stage 2 `/plan` session has exact visual references without abandoned-option or `prototypes.spec.ts` CI bloat.
   - Add `changes/<slug>-spec.yaml`, run `npm run check && npm run build` (verifying `dist/sw.js` excludes `prototypes/`), and open one auto-merge PR.

## stage 1b — async github pages review (unattended phone-flag / github issues only)

Use this **only** when running asynchronously from a GitHub Issue / phone feedback item with no live chat:

1. Confirm `vite.config.ts` keeps `globIgnores: ['prototypes/**']` and `navigateFallbackDenylist: [/\/prototypes(?:\/|$)/]`.
2. Author `public/prototypes/<slug>/index.html` + 2–3 distinct `option-*.html` files (collapsible demo toolbar hidden on `?clean=1`), build, capture & inspect `411×816` PNGs under `previews/` using `./node_modules/.bin/vite preview` (terminated in `finally`), and extend `tests/e2e/prototypes.spec.ts`.
3. Add `changes/<slug>-prototypes.yaml`, run `npm run check && npm run build && npx playwright test`, open an auto-merge PR with **`Refs #<N>`** (never `Closes`), post 1 hub + per-option preview comments ending in `<!-- agent:prototype-explorer -->`, and label `#<N>` `needs-you`.

## stage 2 — post-selection implementation (fresh session)

1. Run Stage 2 in a **new single-agent `Orchestrator` `/plan` session** on updated `main`.
2. Read `docs/specs/<slug>.md` and its linked `public/prototypes/<slug>/*.html` references (plus `gh issue view <N> -R FiniteZombie/learn-hub --comments` if originated from Mode B).
3. Implement in `src/app/` preserving all protected smoke/e2e invariants, add `changes/<slug>.yaml`, run `npm run check && npm run build && npx playwright test`, visually inspect `411×816` & `360×800` screenshots in scratch storage, and open an auto-merge PR (`Closes #<N>` if tracking an issue).
