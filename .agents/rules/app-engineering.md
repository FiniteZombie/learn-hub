# app engineering rules

Applies to `src/app/`, `src/blocks/`, `src/audio/`, `src/engine/`, `src/db/`, `src/feedback/`, and `tests/smoke/`.

## portrait-first mobile ergonomics

- **Target device:** Pixel 11 Pro portrait (411×816 CSS px standalone WebAPK, DPR 2.625). Every layout must also fit at **360×800 px** with zero horizontal or vertical overflow.
- **Viewport & safe areas:** use `100dvh` (never `100vh`), `viewport-fit=cover`, and pad layouts with `env(safe-area-inset-*)`. Portrait lock via manifest `"orientation": "portrait"`.
- **Thumb reach:** primary actions (`check`, `continue`, `play`) sit in the bottom third. Instructions and read-only previews sit at the top.
- **Touch targets:** minimum `48×48` CSS px.
- **Android long-press controls:** call `preventDefault()` on `contextmenu`, and apply `user-select: none`, `-webkit-touch-callout: none`, and `touch-action: manipulation`.

## accessibility and style

- **Never rely on red vs green alone.** Use blue/cyan = good, red = bad, yellow = warning, gray/white = neutral. Pair every state color with shape, size, or brightness (e.g. missing = dashed outline, extra = `×`).
- **Lowercase UI labels** unless a brief specifies otherwise.
- **Cohesive visual direction:** `learn-hub` uses an OLED cyberpunk synth-city aesthetic (`Tron: Legacy × ReBoot`: dark OLED neon glow with rhythmic energy in dark mode; crisp sunlit architectural contrast in light mode; see `docs/specs/` for approved surface specs). Commit to one cohesive visual metaphor per surface—never mash up unrelated themes. Mark any remaining temporary look/copy choices in `changes/<slug>.yaml` under `placeholders`.
- **Visual hierarchy & space budget:** screen space must be earned by utility—primary interactive elements and high-frequency surfaces take the most room. Never shrink primary content to fit decorative sidebars or gimmicky chrome (e.g. side equalizer bars).
- **Purposeful animation & depth:** thematic glow, 2.5D depth, and motion are encouraged when they live on or beneath primary elements and emphasize real state/hierarchy (e.g. height and lit tiers for mastery, glow pools and beams for active/due targets, flowing multi-lane circuit buses for unlocked paths)—never strip personality into sterile flat boxes, and always disable animations under `prefers-reduced-motion: reduce`.
- **Legible portrait geometry:** keep 2.5D perspective immediately readable for vertical phone scrolling (symmetric head-on facades rather than ambiguous skewed side flaps), with horizontal, un-skewed text (`>= 12 px`).
- **Token-only colors in `src/app/styles.css`:** define every `#hex`, `rgb()`, and `rgba()` literal (including shadows, glass fills, and `drop-shadow()` filters) as CSS custom properties inside `:root, [data-theme='dark']` and `[data-theme='light']` at the top of `src/app/styles.css`—never inline color literals in component rules below `.celebration-overlay {` (enforced by `tests/unit/fanfare.test.ts` and required for dark/light theme parity).
- **Vite 8 LightningCSS vendor-prefix order:** always declare vendor-prefixed properties *before* standard properties (e.g. `-webkit-backdrop-filter` before `backdrop-filter`), because Vite 8's LightningCSS minifier drops an earlier standard declaration when a prefixed duplicate follows it.

## interactive blocks

- Every block lives under `src/blocks/<blockType>/` and registers against `src/contract/blocks.ts`.
- Every interactive block emits the uniform result `{ passed, attempts, diagnosticTag? }`.
- Wrong answers reveal the answer after 3 tries and count as failed.
- Add or update a `#/dev/playground` fixture with throwaway data for every new or modified block.
- Verify mobile layout with Playwright screenshots at `pixel-11-pro` (411×816) and `narrow-360` (360×800). Place new feature/block Playwright specs under `tests/e2e/` (`tests/smoke/` is protected by `CODEOWNERS`).

## audio engine (v1)

- **Lookahead clock:** ~25 ms timer scheduling ~100 ms ahead on `AudioContext.currentTime`; compute swing and velocity on audio time.
- **Playhead:** `requestAnimationFrame` loop reading scheduled step times and toggling CSS classes outside React state.
- **Synthesis only:** core 808-style `kick`, `snare`, `hat`, and `clap` plus at most 2–3 Phase 1 RFC-approved pure-synth expansion voices (≤ 7 voices total, e.g. `open_hat`, `shaker`/`rim`, `tom`) via oscillators, noise buffers created at `context.sampleRate`, and envelopes. Velocity maps to gain, decay, and directional lowpass/bandpass brightness (never scale a highpass cutoff upward or slide a narrow resonant bandpass off a fixed tonal overtone on accents, and scale saturation/pitch-snap/attack transients with velocity so `X` vs `x` stays legible on phone speakers) so accents cut clearly and ghost notes sound duller as well as quieter. Supports seamless 2-bar phrase playback (bar 1 context groove into bar 2 editable variation/fill) and clean audio-time BPM/swing updates.
- **Android Chrome lifecycle:** create `AudioContext` on first tap; call `resume()` in every play handler; on `visibilitychange` hidden, stop transport and `suspend()` (never auto-resume); treat any non-`running` state (including `interrupted`) as stopped; re-anchor restart to `currentTime + epsilon` to avoid catch-up bursts; hold screen Wake Lock while playing.

## storage, offline pwa, and feedback

- Use IndexedDB via `idb` for progress, feedback outbox, and settings; call `navigator.storage.persist()` on first launch.
- Configure `vite-plugin-pwa` with `registerType: 'prompt'` so updates never reload an active lesson.
- Keep all gamification tuning constants in one config file under `src/engine/`.
- Feedback uploads go to the `feedback` branch (`inbox/<date>-<id>/feedback.json` + images) via the GitHub Contents API with the owner's fine-grained PAT. Leave the "crop status bar" toggle off by default (configurable in settings).
- Track sent -> shipped status by matching `feedbackIds` against compiled `whats-new.json`.
- Serve design-first UX review prototypes from `public/prototypes/<slug>/` (`index.html`, `option-*.html`, `previews/*.png`), excluded from Workbox `globIgnores` and `navigateFallbackDenylist` in `vite.config.ts` so the installed PWA stays lean and GitHub Pages links (`https://finitezombie.github.io/learn-hub/prototypes/<slug>/index.html`) are never intercepted by `index.html`.

## dependencies

- Install only packages listed in `.github/dependency-allowlist.json`. If a new package is needed mid-build, stop that work, open a `dep-request` PR editing only `.github/dependency-allowlist.json`, label the implementation issue `blocked`, and move to other work.

## safety invariants vs. continuous improvement (kaizen)

- **Non-negotiable app safety invariants:** `360×800` and `411×816` portrait layout with zero overflow and `>= 48 px` touch targets, colorblind-safe states (never red vs green alone), protected paths (`tests/smoke/**`, `playwright.config.ts`, `.github/**`), allowlist-only dependencies, spoiler-free playground fixtures/PR notes/changelogs, and green `npm run check` plus Playwright verification.
- **Mutable workflow machinery:** playground fixtures (`#/dev/playground`), `tests/e2e/` helpers, `.agents/rules/`, skills, `scripts/workflows/*`, and docs (`docs/dev-playbook.md`, architecture docs) may be improved **inline in the same PR** whenever you hit friction or discover a cleaner pattern. Reserve `needs-you` issues strictly for real owner product/UX or dependency trade-offs (and keep `dep-request` PRs allowlist-only).
