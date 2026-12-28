# learn-hub: human driver plan

Step-by-step runbook for building and running `learn-hub` with minimal supervision. Architecture and requirements live in `docs/personal_learning_engine_architecture_workflow_plan.md`—every prompt below points agents there so specs never live in two places.

## Operating rules

- **Hard reset every session.** Every numbered session below is a brand-new conversation. Never carry a chat across sessions.
- **No plan reviews, diff reviews, or content reviews.** Because `docs/personal_learning_engine_architecture_workflow_plan.md` is already the spec, skip `/grill-me` and `/plan`. Agents self-verify in CI/Playwright and auto-merge; you only step in for two 3-minute phone checks (end of Phase 0 and end of Phase 2), `dep-request` PR notifications, and `needs-you` issue questions.
- **Never read `curricula/<course>/lessons/`, `pools/`, or `research/`** so lessons aren't spoiled before you play them.
- **Models:**
  - Default single-thread execution: **`Orchestrator`** (`Gemini Neon (High)` planner + `Gemini Helium (High)` executor).
  - Multi-agent breadth (`/swarm`): select **`Gemini Carbon (High)`** as the session model so the coordinator and `@verifier` audit against the spec at Carbon depth, and tell the prompt to pin implementation workers to **`Gemini Helium (High)`** in isolated `share` worktrees.
  - Deep timing/state knots (`/boost`) and scripted pipelines (`/run-workflow`): **`Gemini Neon (High)`**.

---

## 0. One-time setup (~5 min, human clicks)

### Antigravity (Laptop App)
1. **Interface layout (`Ctrl + ,` → Preferences → General → Interface Layout):** make sure **Software Engineering** is selected (not *Knowledge Work*, which hides worktree selectors, subagent cards, and detailed permission rules).
2. **Orchestrator defaults (`Ctrl + ,` → Agent → Models → Orchestrator Settings):** set Orchestrator Model to **Gemini Neon (`High`)** and Executor Model to **Gemini Helium (`High`)**.
3. **Unattended permissions for `learn-hub`** (those old *Auto-Execution* / *Internet Access* dropdowns are now bundled into **Permission preset**):
   - **Easiest (scoped to `learn-hub` only):** click the **gear icon next to the `learn-hub` project** in the left sidebar (or use the permissions dropdown right inside the chat message box before sending) and set **Permission preset** to **`Turbo`**. That auto-approves terminal commands (`npm`, `git push`, `npx playwright`) and web access for `learn-hub` while keeping your global default untouched.
   - **Alternative (keep Terminal Sandbox on):** set **Permission preset** to **`Auto`**, then under **`Ctrl + ,` → Agent → Permissions** add **Allow** rules in **Network access rules → Read URLs** (`*`) and **Tool permissions → Terminal commands** (`regex:(npm|npx|node|git|gh)( .*)?` — `regex:` is required on Windows PowerShell).

### GitHub (`FiniteZombie/learn-hub`)
1. **Settings → General:** enable **Allow auto-merge** and **Automatically delete head branches**.
2. **Settings → Pages:** set Build and deployment source to **GitHub Actions**.
3. **Workflow labels:** ensure `content`, `widget-ux`, `idea`, `needs-you`, `blocked`, and `dep-request` exist alongside `bug` (`gh label create`).
4. **Fine-grained PAT** (GitHub → Settings → Developer settings → Fine-grained tokens):
   - Repository access: **Only select repositories → `FiniteZombie/learn-hub`**.
   - Permissions: **Contents: Read and write** (for the phone's feedback uploader). Keep this token handy to paste into the phone app at the end of Session 2.
   - *(Leave `main` branch protection **off** until Session 2 finishes pushing CI and `CODEOWNERS`, or Phase 0 agents will lock themselves out while bootstrapping `tests/smoke/` and `.github/`.)*

### Antigravity Remote (Web / Mobile)
1. At `antigravity.google.com` (or in the App composer under **Remote**), create a **Remote Project** named `learn-hub` and attach the `FiniteZombie/learn-hub` GitHub repo.
2. Under **Plugins**, add and authorize the **GitHub** plugin so cloud runs and scheduled automations can open issues, push branches, and enable PR auto-merge.
3. Under **Settings → Permissions → Remote**, confirm the preset is **Always proceed (Turbo)**.

---

## Session 1 — Phase 0A: foundation, contract, compiler & `.agents/`

Tightly coupled shared types and rules. Run in one thread first so parallel workers in Session 2 don't collide on `package.json` or invent competing Zod schemas.

- **Where:** Laptop (`d:\Dev\Git\learn-hub`)
- **Model:** `Orchestrator` (`Gemini Neon (High)` + `Gemini Helium (High)`)
- **Command:** `/goal`

```text
/goal Implement the Phase 0 foundation of docs/personal_learning_engine_architecture_workflow_plan.md in this repo:

1. Single-package TypeScript + Vite + React scaffold using ONLY the allowlisted packages in the doc (`react`, `react-dom`, `zod`, `idb`, `vite`, `vite-plugin-pwa`, `yaml`, `@playwright/test`, plus `typescript`, `@types/react`, `@types/react-dom` — use Node's built-in `node:test` so no extra test runner is needed; record this exact list in `.github/dependency-allowlist.json` and add a check script that fails if `package.json` drifts from it).
2. `src/contract/` Zod schemas with `.describe()` notes for the course/unit/lesson/step envelope, uniform block result `{ passed, attempts, diagnosticTag? }`, 16-step pattern string validator, `markdown_callout`, `multiple_choice`, `audio_ab_compare`, progress/outbox/settings storage, feedback payload, and `changes/<slug>.yaml`.
3. `scripts/compile-curriculum.ts` implementing all Section 4 checks (schema, stable unique IDs, acyclic `uses:`/`teaches:` graph, review pool presence, `curricula/ids.ledger.json` rename/retire enforcement, per-block sanity checks, per-item content hashes) emitting compiled `course.json`, plus a `changes/` compiler emitting `whats-new.json`, with automated tests covering valid and failing cases.
4. One minimal placeholder course/lesson/pool under `curricula/drum-sequencing/` and `changes/initial-loop.yaml` so both compilers run clean.
5. Agent support files from Sections 3 and 9: `AGENTS.md`, `.agents/environment.json`, `.agents/rules/app-engineering.md`, `.agents/rules/schema-governance.md`, `.agents/skills/curriculum-architect/` (`SKILL.md` + starter `PEDAGOGY_PLAYBOOK.md`), `.agents/skills/feedback-triage/SKILL.md`, and `rfcs/TEMPLATE.md`.

Do not stop until typecheck, unit tests, allowlist check, and curriculum/changes compilers all exit 0. Commit everything (including `docs/`) to `main` and push to `origin/main`.
```

- **Your job when done:** Nothing to review. Close the chat and start Session 2.

---

## Session 2 — Phase 0B: PWA shell, blocks, feedback, smoke tests & deploy

Now that `src/contract/` compiles, split the app across parallel workers in isolated worktrees, push `CODEOWNERS` last, and deploy to GitHub Pages.

- **Where:** Laptop (`d:\Dev\Git\learn-hub`)
- **Model:** `Gemini Carbon (High)` *(acts as coordinator + spec-auditing `@verifier`; workers pinned to Helium in the prompt)*
- **Command:** `/swarm`

```text
/swarm Complete Phase 0 of docs/personal_learning_engine_architecture_workflow_plan.md on top of the existing `src/contract/` and compiler. Give every editing worker its own `share` workspace and pin implementation workers to `Gemini Helium (High)`, keeping `@verifier` on `Gemini Carbon (High)`:

1. `@pwa-shell` (owns `src/db/`, `src/engine/`, `src/app/`, `public/`, `vite.config.ts`, `index.html`): IndexedDB (`idb`) for progress/outbox/settings + `navigator.storage.persist()`, minimal lesson runner + basic synth tone helper so `audio_ab_compare` plays offline, routes (home, lesson, settings with fine-grained PAT input, what's new), `vite-plugin-pwa` (`registerType: 'prompt'`), `manifest.webmanifest` (standalone, portrait, `share_target` POST for images), `100dvh` + `env(safe-area-inset-*)`, neutral placeholder theme respecting all colorblind and lowercase rules.
2. `@blocks` (owns `src/blocks/` and playground fixtures): implement `markdown_callout`, `multiple_choice`, and `audio_ab_compare` + `#/dev/playground` fixtures. Primary actions in the bottom third, >=48px touch targets, shape/size/brightness + blue/cyan/red/yellow state cues (never red vs green alone).
3. `@feedback` (owns `src/feedback/` and share-target SW handling): flag button on every step with quick tags/note/image picker, Android share-target image receiver, default-on canvas "crop status bar" toggle, auto-attached diagnostics (version, route, lesson/step ID, attempts, viewport, DPR, safe-area insets), offline IndexedDB outbox, GitHub Contents API uploader committing `inbox/<date>-<id>/` (`feedback.json` + images) to the `feedback` branch, and sent -> shipped status matching `whats-new.json`.
4. `@ci-and-smoke` (owns `tests/smoke/`, `playwright.config.ts`, `.github/workflows/`): Playwright config with `pixel-11-pro` (410x914, DPR 3.125, mobile/touch) and `narrow-360` horizontal-overflow checks; smoke tests verifying offline service-worker cold boot, playing the placeholder lesson to completion, and submitting feedback against a mocked GitHub API; workflows `ci.yml`, `deploy-pages.yml` (tagging green deploys), and `rollback.yml` (`workflow_dispatch` redeploying previous tag).

`@verifier` must merge all worker branches, run typecheck, unit tests, compiler, allowlist check, production build, and Playwright smoke tests across both viewports until green, audit the full diff against `docs/personal_learning_engine_architecture_workflow_plan.md`, create and push an unprotected `feedback` branch (`inbox/.gitkeep`, `processed/.gitkeep`) to `origin`, push `main`, and add `.github/CODEOWNERS` (`tests/smoke/**`, `.github/**`, `.github/CODEOWNERS` -> `@FiniteZombie`) in the FINAL commit pushed to `main`.
```

- **Your 3-minute hands-on check when done:**
  1. Wait for `deploy-pages.yml` to go green on GitHub, then add a **branch protection ruleset on `main`**: require a pull request (`0` general approvals), require `check` status checks to pass (with **Require branches to be up to date before merging** enabled), require review from Code Owners, and allow auto-merge. *(Leave `feedback` unprotected.)*
  2. On your Pixel in Chrome, open `https://finitezombie.github.io/learn-hub/`, install the app (**Add to Home screen / Install**), open **settings**, and paste your fine-grained PAT.
  3. Turn **Airplane Mode on**, force-close and reopen the WebAPK, and finish the placeholder lesson. Turn **Airplane Mode off**, take a screenshot, **Share → learn-hub**, type `"change the home header placeholder to 'ready to drum'"`, and send.

---

## Session 3 — Phase 0C: wire unattended triage & prove the phone loop

Sets up scheduled cloud triage (and optional nightly auto-fixing) so feedback turns into deployed updates while your laptop is closed.

- **Where:** Antigravity Web (`antigravity.google.com`, **Remote** → `learn-hub`)
- **Model:** `Gemini Neon (High)`
- **Command:** `/automation`

### 3A. Daily feedback triage (+ live test run on your screenshot)
```text
/automation Every day at 3:00am America/Los_Angeles, run the `.agents/skills/feedback-triage/SKILL.md` workflow on `FiniteZombie/learn-hub`: read unprocessed items under `inbox/` on the `feedback` branch, open or deduplicate GitHub Issues labeled `content`, `widget-ux`, `bug`, `idea`, or `needs-you` (linking screenshots and diagnostics), move processed items to `processed/` on `feedback`, and remove `blocked` from any open issues whose linked `dep-request` PR has merged (or handle closed/denied `dep-request` PRs). Let's run the guided test run right now on the item currently in `inbox/` so permissions are recorded.
```
When setup finishes, open the **Automations** dashboard and toggle the automation **On**.

### 3B. Prove the auto-merge fix loop (from Antigravity Mobile on your Pixel, or Web)
Open a fresh **Remote** chat in `learn-hub` on **`Orchestrator (Neon)`** and send:
```text
Pick up the open `widget-ux` GitHub Issue created by feedback triage (home header placeholder) on `FiniteZombie/learn-hub`, implement the fix on a branch with a `changes/<slug>.yaml` entry listing its `feedbackIds`, run all CI checks (`npm run check`, `npm run build`, and `npx playwright test`), open a PR to `main`, and enable auto-merge (`gh pr merge --auto --squash`).
```
Once it merges and deploys, reopen the WebAPK on your Pixel, accept the reload banner, and confirm your new entry appears in **what's new** (and marks the feedback item `shipped` in **settings**). **Phase 0 is complete.**

### 3C. Pre-Phase-1 CI, compiler & viewport hardening (one-time Laptop pass)
Right after 3B proves the loop, open a fresh **Laptop** chat in `d:\Dev\Git\learn-hub` on **`Orchestrator`** (`Gemini Neon (High)` + `Gemini Helium (High)`) to land the `CODEOWNERS`-protected smoke/CI/compiler upgrades before Phases 1–3:
```text
Implement the pre-Phase-1 hardening GitHub Issue on `FiniteZombie/learn-hub` (explicitly authorized to update `CODEOWNERS`-protected `tests/smoke/phase0.spec.ts`, `.github/workflows/deploy-pages.yml`, `.github/CODEOWNERS`, and `playwright.config.ts`). Verify `npm run check`, `npm run build`, and `npx playwright test` all pass locally across `pixel-11-pro` (411x816) and `narrow-360` (360x800), open a PR with a `changes/` entry closing the issue, wait for the `check` GitHub Action to turn green, and merge via `gh pr merge --squash --admin --delete-branch`.
```

*(Optional full autopilot: run `/automation` once more on Antigravity Web to schedule a daily 3:30am `--model=pro` job that picks up to 2 open issues not labeled `needs-you` or `blocked` and ships auto-merging PRs the exact same way.)*

---

## Session 4 — Phase 1A: pedagogy & drum sequencing research

Separates deep domain/teaching research from blueprint formatting so lessons teach real drum-machine musicianship instead of generic music-class trivia, while translating everything strictly into `learn-hub`'s non-real-time mechanics.

- **Where:** Laptop *(or Antigravity Web Remote)*
- **Model:** `Gemini Carbon (High)` *(coordinator/critic; workers use web search on Neon High)*
- **Command:** `/swarm`

```text
/swarm Research and compile the pedagogical and domain foundation for the drum sequencing course in `FiniteZombie/learn-hub`. Read `docs/personal_learning_engine_architecture_workflow_plan.md` (especially Section 1's fundamentals-first learning goals and Sections 4-7 constraints), `AGENTS.md`, and `src/contract/` first. Run three parallel research workers on `Gemini Neon (High)` using `search_web` (do NOT delegate to the network-disabled `research` subagent), and keep `@verifier` on `Gemini Carbon (High)`:

1. `@instructional-design`: Research mobile micro-learning and music/rhythm pedagogy (sound-before-symbol / ear-before-grid sequencing, cognitive load in 3-7 minute sessions, theory-backed internalization for live jamming and composing rather than rote memorization, staged ear-to-grid transcription—separating tempo/half-time/swing feel estimation from hit/velocity grid transcription so steps stay focused, teaching variations/fills in snappy 2-bar call-and-response loops, fading scaffolding from A/B discrimination -> diagnosis -> partial 1-bar/2-bar editing -> blank transcription, and spaced-repetition variation design). Distill concrete, course-agnostic authoring and anti-boredom rules into `.agents/skills/curriculum-architect/PEDAGOGY_PLAYBOOK.md`.
2. `@drum-taxonomy`: Research a fundamentals-first drum programming and ear-transcription syllabus from zero through solid intermediate level (targeting a tight 4-5 unit course where Units 1-3 nail core fundamentals and Unit 4+ applies them to genre skeletons): (a) core transferable fundamentals—pulse, downbeat/backbeat gravity, 16th-note subdivisions, syncopation, closed/open hat & shaker/percussion roles, velocity hierarchy & ghost snares, swing/pocket, 3+3+2 tresillo/clave cross-rhythms, progressive ear-to-grid transcription (tempo/swing feel + multi-track patterns), and 2-bar variations/turnaround fills; (b) honest, stripped-back pattern skeletons drawn from the owner's target genres—boom-bap/lofi hip-hop (J Dilla / MF DOOM / lofi hip-hop skeletons), punk/breakbeat/breakcore foundations (D-beat, skank drive, Amen/Think syncopation, 4-beat cell rearrangement), and Latin-infused grooves (tresillo, clave, dembow, Karen y Los Remedios-style psych-cumbia offbeats). Keep fundamentals primary and explicitly draw the boundary where a 16-step synth grid + global swing stops (no faking Dilla unquantized micro-timing, 32nd/64th-note tracker stutters, or acoustic drum nuance—name those honestly for the owner's solo DAW/hardware practice). Write `curricula/drum-sequencing/research/syllabus-and-concepts.md`.
3. `@mechanics-adapter`: Translate those concepts strictly into `learn-hub` engineering constraints (NO real-time tap-timing judgement, NO DAW micro-timing nudges, NO acoustic sample packs, NO open-ended rule/constraint grading DSLs—deterministic grading only, portrait `411x816` and `360x800` screen with `>=48px` buttons enforced by `tests/smoke/phase0.spec.ts`, 16-step `X`/`x`/`g`/`.` bar strings). Specifically design and evaluate: (a) reference-clip grid transcription (`play target` vs `play mine` with BPM/swing locked on `step_sequencer_16`), (b) how best to teach non-real-time BPM (including half-time/double-time traps) and swing ear-estimation *outside* `step_sequencer_16`—comparing existing `audio_ab_compare` + `multiple_choice` steps vs. a small dedicated feel-matcher block RFC so sliders never crowd the 4x4 grid, (c) 2-bar phrase-context playback (`bar 1 read-only base groove -> bar 2 editable variation/fill`) with deterministic grading + diagnostic listening steps for variations/fills, (d) at most 2-3 pure-synth expansion voices beyond `kick`/`snare`/`hat`/`clap` (total palette <= 7 voices, e.g. `open_hat`, `shaker`/`rim`, `tom`, while capping any single `step_sequencer_16` step at <= 4 active tracks with non-stacked `>=48px` selectors so `360x800` never overflows vertically), and (e) common beginner ear/grid traps for diagnostic distractors. Write `curricula/drum-sequencing/research/drills-and-block-needs.md`.

`@verifier` must audit all three docs against `docs/personal_learning_engine_architecture_workflow_plan.md` and `tests/smoke/phase0.spec.ts` ergonomics—enforcing fundamentals-first balance, deterministic grading, `<= 7` total pure-synth voices, `<= 4` active tracks per sequencer step, zero BPM/swing slider crowding on `step_sequencer_16`, and zero reliance on tap-timing, micro-timing nudges, or samples—then add a `changes/drum-pedagogy-research.yaml` entry, open a PR from a feature branch, run CI checks, and enable `gh pr merge --auto --squash`.
```

- **Your job when done:** **Don't read `curricula/drum-sequencing/research/`** (keeps groove drills unspoiled). Move straight to Session 5 once the PR auto-merges.

---

## Session 5 — Phase 1B: drum course blueprint & `RFC-001`

Uses the research docs to design the 4–5 unit fundamentals-first concept graph (detailing Units 1–3 first) and get `RFC-001` (`step_sequencer_16`, plus a lightweight feel-matcher RFC only if justified by `drills-and-block-needs.md`) written and adversarially approved by a separate Carbon agent.

- **Where:** Remote Agent (Antigravity Mobile or Web, `learn-hub` project)
- **Model:** `Gemini Carbon (High)`
- **Command:** `/swarm`

```text
/swarm Execute Phase 1 of `docs/personal_learning_engine_architecture_workflow_plan.md` on `FiniteZombie/learn-hub`:

1. `@architect` (on `Gemini Neon (High)`): Using `.agents/skills/curriculum-architect/SKILL.md`, `PEDAGOGY_PLAYBOOK.md`, `curricula/drum-sequencing/research/*`, `docs/personal_learning_engine_architecture_workflow_plan.md`, and `src/contract/`, write `curricula/drum-sequencing/blueprint.md` mapping the focused 4-5 unit fundamentals-first course arc and detailing Units 1-3 (concept graph, `teaches`/`uses` dependencies, lesson progression, review pool strategy), and write `rfcs/RFC-001-step-sequencer-16.md` (plus at most one lightweight tempo/swing feel-matcher RFC if justified by `drills-and-block-needs.md`) following `rfcs/TEMPLATE.md` with a mandatory `Dependencies` section. Lock in the final v1 pure-synth voice palette (<= 7 voices total, <= 4 active tracks per sequencer step), reference-clip grid transcription (`play target` vs `play mine`, keeping BPM/swing sliders OFF the 4x4 grid screen), 2-bar phrase-context playback (`bar 1 read-only groove -> bar 2 editable variation/fill`), and strictly deterministic grading.
2. `@rfc-auditor` (on `Gemini Carbon (High)`): Adversarially review `blueprint.md` and every RFC against `.agents/rules/app-engineering.md`, `.agents/rules/schema-governance.md`, `tests/smoke/phase0.spec.ts` (`>=48px` visible button height + lower-half primary CTA), and Sections 1 and 5-9 of the architecture plan — specifically verifying `411x816` (DPR `2.625`) and `360x800` vertical height math with zero overflow (non-stacked track selector + <= 4 active tracks + transport + 4x4 grid + bottom CTA), 350ms Android long-press touch/CSS rules, non-red/green velocity shapes, synth-only audio requirements, deterministic grading with unambiguous 3-try reveals, and zero unapproved dependencies. Send defects back to `@architect` on the board until every check passes, then mark the RFCs approved. If (and only if) an approved RFC requires a package outside `.github/dependency-allowlist.json`, open a separate `dep-request` PR per Section 9 (`@FiniteZombie`-mentioning the owner in the PR body).

Run CI checks locally, include `changes/phase-1-blueprint-rfc001.yaml`, open a PR to `main`, and enable `gh pr merge --auto --squash`.
```

- **Your job when done:** Nothing to review (unless you get a GitHub notification for a `dep-request` PR, which Phases 1–3 shouldn't need).

---

## Session 6 — Phase 2A: Web Audio lookahead clock & 808 synth

`src/audio/` is one tightly coupled timing/lifecycle state machine. `/boost` runs iterative implement → adversarial break → fix rounds so subtle Android background/resume bugs get caught before hitting your phone.

- **Where:** Laptop (`d:\Dev\Git\learn-hub`, pull `main` first)
- **Model:** `Gemini Neon (High)`
- **Command:** `/boost`

```text
/boost Implement Section 7 (`src/audio/`) of `docs/personal_learning_engine_architecture_workflow_plan.md` and any audio requirements in `rfcs/RFC-001-step-sequencer-16.md`:

- ~25ms timer scheduling ~100ms ahead on `AudioContext.currentTime`, computing swing and 3-tier velocity (`X`, `x`, `g`) on audio time, supporting seamless 2-bar phrase playback (bar 1 read-only context groove looping into bar 2 editable variation/fill) and clean live BPM/swing updates.
- Outside-React `requestAnimationFrame` playhead tracker that reads scheduled step timestamps and toggles DOM classes without React re-renders.
- Synthesized core 808-style `kick`, `snare`, `hat`, and `clap` plus the Phase 1 RFC-approved pure-synth expansion voices (<= 7 voices total, e.g. `open_hat`, `shaker`/`rim`, `tom`—oscillators, `context.sampleRate` noise buffers, envelopes, zero samples/dependencies) where velocity maps to gain AND filter/decay so ghost notes sound duller as well as quieter.
- Android Chrome lifecycle hardening: lazy context creation on first tap, `resume()` inside every play handler, `visibilitychange` -> stop transport + `suspend()` (never auto-resume), treat any non-`running` state (including `interrupted`) as stopped, re-anchor restart to `currentTime + epsilon` so resuming never fires a burst of catch-up notes, and hold/release a screen Wake Lock cleanly.
- Consolidate existing `src/engine/synth.ts` and `src/blocks/audioFallback.ts` into `src/audio/` so `audio_ab_compare`, the lesson runner, and `#/dev/playground` share one synth/clock implementation (eliminating duplicate `AudioContext`s and fallback swing/stop discrepancies).
- Add an interactive multi-track audio/lifecycle test fixture on `#/dev/playground` showing diagnostic counters (scheduled steps, audio state, wake-lock status, max jitter), and add thorough unit tests plus Playwright e2e tests under `tests/e2e/` (including simulated visibility hides/resumes confirming zero catch-up burst — do not touch `CODEOWNERS`-protected `tests/smoke/`).

Create a feature branch, add a `changes/phase-2a-audio-engine.yaml` entry, verify all CI checks pass, push, open a PR to `main`, and enable `gh pr merge --auto --squash`.
```

- **Your job when done:** Wait for the PR to auto-merge, then start Session 7.

---

## Session 7 — Phase 2B: `step_sequencer_16`, Leitner engine & progress backup

- **Where:** Laptop *(pull `main` first)* or Remote Agent (Web)
- **Model:** `Gemini Carbon (High)`
- **Command:** `/swarm`

```text
/swarm Implement the rest of Phase 2 of `docs/personal_learning_engine_architecture_workflow_plan.md` and `rfcs/RFC-001-step-sequencer-16.md` (plus any approved Phase 1 feel-matcher RFC). First have one worker or coordinator step update `src/contract/` with the new Zod schema(s) and synth voice enum so types are locked, then run three parallel workers in `share` workspaces on `Gemini Helium (High)` with `@verifier` on `Gemini Carbon (High)`:

1. `@sequencer` (owns `src/blocks/step_sequencer_16/`, any approved Phase 1 feel-matcher block, `#/dev/playground` fixtures, and compiler sanity checks): 4x4 focused track grid (beats x `1 e & a`, ~88px wide at 411x816, ~73px wide at 360x800, sized vertically so all chrome + `>=48px` visible buttons fit `360x800` and `411x816` with zero overflow) + compact <= 4-track overview & non-stacked track focus selector above, tap to toggle normal hit, ~350ms long-press velocity picker (`X`/`x`/`g`) with Android `contextmenu` / `user-select` / `-webkit-touch-callout` / `touch-action: manipulation` protections, shape+size+brightness velocity states, reference-clip grid transcription (`play target` vs `play mine`), 2-bar phrase-context playback (`bar 1 groove -> bar 2 variation/fill`), shape-based wrong-answer markers (missing = dashed outline, extra = `×`), 3-try reveal/fail rule, wired to `src/audio/`.
2. `@learning-engine` (owns `src/engine/` extending `src/engine/runner.ts`, plus single gamification config): "reviews due (n)" separate session first on home screen (keeping `start-lesson-cta` visible in the lower half of the home viewport when 0 reviews are due), deterministic `[hits]` / `[hits, velocity]` (+ tolerance-checked `swing` / `bpm` on dedicated feel-matching steps if approved) grading, Leitner boxes (1/3/7/16/35 days) with randomized variation ranges (`bpm`, `swing`, and `kits: ['808']`) from pools, concept-graph unlocks (every `uses:` concept in box >=2; clean teaching lesson -> box 2, with failures -> box 1; failed review can re-lock), XP/streak/daily goal/hearts (0 hearts blocks new lessons while passed reviews earn hearts back; daily refill; "answer seems wrong" flag refunds heart and skips until item content hash changes), ID ledger migration on load.
3. `@backup-and-polish` (owns `src/db/` export/import extending `src/db/index.ts`, and `src/app/` home/settings wiring): 1-tap JSON progress export/import via Android Web Share API / file fallback, last-export date in settings, weekly home-screen backup nudge.

`@verifier` must integrate all branches, verify unit tests, curriculum compiler, allowlist check, and Playwright tests under `tests/e2e/` + `tests/smoke/` across `pixel-11-pro` (411x816) and `narrow-360` (360x800) (putting new touch tap, 350ms long-press without contextmenu, and overflow specs in `tests/e2e/` without touching `tests/smoke/`), add `changes/phase-2b-sequencer-and-engine.yaml`, push a branch, open a PR to `main`, and enable `gh pr merge --auto --squash`.
```

- **Your 2-minute hands-on check on your Pixel (once deployed to the WebAPK):**
  1. Open `#/dev/playground` → tap **play** on `step_sequencer_16`, lock your phone screen (playback stops), unlock and tap **play** again (restarts cleanly on beat 1 with no burst of notes; diagnostic counter shows 0 catch-up bursts).
  2. Tap cells on/off and long-press (~350 ms) a cell (velocity picker opens smoothly with no Chrome text-selection bar).
  - *If audio voicing or touch timing feels off:* either tap **Flag** in-app and let a Remote Agent adjust it, or—if you want rapid 10-second live tweaks—run `npx vite --host` in a Laptop `Orchestrator` session and open the LAN URL on your Pixel.

---

## Session 8 — Phase 3: author Drum Unit 1 (reusable spoiler-free workflow)

Generates **and saves** `scripts/workflows/author-unit.py` so one command authors an entire unit across fresh per-lesson contexts (preventing repetitive LLM phrasing) and runs blind pedagogy critics without you ever reading a YAML file.

- **Where:** Laptop (`d:\Dev\Git\learn-hub`, pull `main` first)
- **Model:** `Gemini Neon (High)`
- **Command:** `/run-workflow`

```text
/run-workflow Save a reusable dynamic workflow script at `scripts/workflows/author-unit.py` (accepting `Args` `{"course": "drum-sequencing", "unit": 1}`) and run it now to ship Drum Sequencing Unit 1:

1. Phase `plan-unit`: One agent reads `curricula/<course>/blueprint.md`, `curricula/<course>/research/*`, `.agents/skills/curriculum-architect/PEDAGOGY_PLAYBOOK.md`, and `src/contract/`, updates `curricula/<course>/course.yaml` and `curricula/ids.ledger.json` for the target unit (retiring Phase 0's `placeholder-loop` and `pulse-check` under `retired` and removing their placeholder YAML files when shipping Unit 1), and returns the exact list of lessons and concept review pools to author with a self-contained brief for each.
2. Phase `author-yamls`: Use `parallel()` to run one fresh agent per lesson YAML and one fresh agent per concept pool YAML (using single-file validation `node scripts/compile-curriculum.ts --check-file <path>` rather than whole-course `compile-curriculum`, and returning `{ "path": ..., "content": ... }` via `finish`), then write all returned files into the main workspace.
3. Phase `blind-pedagogy-qa`: Run `npm run compile-curriculum` on the combined workspace, then use `with_budget(lambda: parallel(...), max_agents=30, max_seconds=900)` (with `model="flash"`) to have independent blind critic agents audit each lesson and pool against `PEDAGOGY_PLAYBOOK.md` and `research/*` (checking sound-before-symbol pacing, musical realism of drum patterns, distractor quality, variation ranges, and zero spoilers/contradictions), returning `{ "path": ..., "passed": bool, "defects": [...] }`. For any file with defects, run a targeted fixer agent and re-run `npm run compile-curriculum` until 100% pass.
4. Phase `ship-pr`: One final agent runs full CI checks (`typecheck`, unit tests, compiler, Playwright smoke tests), writes `changes/<course>-unit-<unit>.yaml`, creates a branch, pushes, opens a PR to `main`, and enables `gh pr merge --auto --squash`.
```

- **Your job when done:** Open the WebAPK on your Pixel, accept the update prompt, and start daily practice on Unit 1.

---

## Steady state & Phase 4 cheat sheet

### Day-to-day (100% from your Pixel)
- **Something feels off while playing:** tap **Flag** on the step (or take an Android screenshot → **Share → learn-hub**).
- **Let it fix itself overnight:** the 3:00am triage automation (and optional 3:30am builder automation) turns your flags into issues and auto-merged PRs, surfacing in **what's new** next time you open the app.
- **Want a fix right now from your couch:** open **Antigravity Mobile → Remote → `learn-hub`**:
  - *One issue:* select **`Orchestrator (Neon)`** → `"Fix open GitHub Issue #N with a changes/ entry, run CI checks, and open an auto-merge PR."`
  - *Batch of open issues:* run **`/swarm`** → `"/swarm Triage any items in origin/feedback inbox/ first, then assign one worker per open unblocked GitHub issue (skipping needs-you and blocked), verify CI + Playwright with @verifier, and open auto-merge PRs."`
- **Bad deploy reaches your phone:** GitHub mobile app → **Actions → `rollback.yml` → Run workflow**, then flag what broke in-app.

### Unlocking Drum Units 2+
When you're a couple lessons from finishing Unit 1, open a fresh Laptop chat on **`Gemini Neon (High)`** and run:
```text
/run-workflow Run `scripts/workflows/author-unit.py` with Args `{"course": "drum-sequencing", "unit": 2}`.
```
Repeat with `"unit": 3`, `"unit": 4`, etc., for each remaining unit in `blueprint.md`.

### Phase 4: Music Theory Unit 1 (or any future course)
Run the exact same four-session pipeline, changing only the course name:
1. **Research (`/swarm`, Session 4 template):** populate `curricula/music-theory/research/*` and fold new general teaching rules into `PEDAGOGY_PLAYBOOK.md`.
2. **Blueprint + all course RFCs up front (`/swarm`, Session 5 template):** `@architect` + `@rfc-auditor` write `curricula/music-theory/blueprint.md` and every new block RFC (e.g. `piano_voicing_2oct`, staff notation) at once. Any dependency outside the allowlist (e.g. VexFlow vs hand-drawn SVG) arrives immediately as a `@FiniteZombie`-mentioned `dep-request` PR notification on your phone—merge via admin bypass to approve, close to force a zero-dependency implementation.
3. **Implement approved RFC blocks (`/boost` for intricate audio/canvas widgets, `/swarm` for multiple independent blocks).**
4. **Author Unit 1 (`/run-workflow`):** run `scripts/workflows/author-unit.py` with `{"course": "music-theory", "unit": 1}`.
