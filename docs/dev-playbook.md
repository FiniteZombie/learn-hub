# learn-hub dev playbook

Steady-state operating procedure, model & command reference, copy-paste prompt recipes, Q&A, and optional backlog for evolving `learn-hub` on your phone and laptop.

- **Phone & desktop reader:** [open dev playbook](https://finitezombie.github.io/learn-hub/playbook.html) (or locally via `npm run dev` / `npm run preview` at `/playbook.html`, works offline once cached).
- **Single source of truth:** `docs/dev-playbook.md` — edit this Markdown directly whenever a workflow improves.
- **Agent guardrails & kaizen rules:** `AGENTS.md` (plus `.agents/rules/` and `.agents/skills/`).
- **System architecture spec:** `docs/personal_learning_engine_architecture_workflow_plan.md`.
- **Spoiler rule:** never read `curricula/<course>/lessons/`, `pools/`, or `research/` so exercises stay unspoiled before you play them.

---

## intake

Route new bugs, ideas, features, and lessons to the lightest lane that matches how much steering you want to do.

| lane | best for | how you trigger it | model & command |
| :--- | :--- | :--- | :--- |
| **1. phone flag / screenshot share / github issue** | Bugs, confusing steps, timbre/copy tweaks, `S`/`M` polish, or **async UI option exploration** (ask for interactive prototype options before touching `src/app/`). | Tap **Flag** on any step, Android **Screenshot -> Share -> learn-hub**, or **Settings -> send feedback**. Picked up by scheduled 3:00 am triage or on-demand via **Settings -> feedback outbox & settings -> run antigravity job**. | Triage only: `Orchestrator (Neon High + Helium High)`<br>Triage + Dev / Dev only: `Gemini Neon (High)` + `/swarm` |
| **2. remote chat (`antigravity.google.com` / mobile)** | **Interactive UX co-design**, **unattended research-backed features**, single-PR/disjoint-file swarms (research, RFCs, single curriculum units), or small (1–2 PR) on-demand issue sweeps. | Start a fresh Remote chat in project `learn-hub`. | Spec (`/grill-me`) or `/swarm`: `Gemini Neon (High)`<br>Build (`/plan`, Stage 2, standard `/goal`): `Orchestrator (Neon High + Helium High)` |
| **3. laptop chat (`d:\Dev\Git\learn-hub`)** | **Multi-PR parallel code swarms** (3+ independent PRs via native `workspace: "share"`), **multi-unit curriculum generation** (`/run-workflow`), **live LAN phone audio/touch testing** (`npx vite --host`), or **deep Web Audio/timing knots** (`/boost`). | Pull `main` on laptop and start a fresh Antigravity chat. | Curriculum `/run-workflow`, `/swarm`, or `/boost`: `Gemini Neon (High)`<br>Local feature/fix: `Orchestrator (Neon High + Helium High)` |

### fast routing rules

- **Just spotted a bug or small idea while playing?** Flag it in-app or share a screenshot — never break flow to open a chat.
- **Brainstorming any visual/UX change (default UX precedent)?** Start **prototypes-first** via `.agents/skills/design-prototypes/SKILL.md`: in live Laptop/Remote chats, launch a `/swarm` (`Gemini Neon High`) using **Stage 1A (native Antigravity HTML Artifacts)** in the Side Pane (with an optional 1-line local LAN server for Pixel OLED checks) so you can iterate live in seconds and lock `docs/specs/<slug>.md` + only the final reference HTML(s) when happy. Reserve **Stage 1B (GitHub Pages + `needs-you` issue comments)** strictly for async unattended phone-flag / GitHub Issue requests.
- **Designing non-visual mechanics, strategy, or post-prototype edge cases?** Run `/grill-me` (`Gemini Neon High`) to lock `docs/specs/<slug>.md`, then open a **brand-new chat** running `/plan` (`Orchestrator`) to implement.
- **Clear goal, don't care about pixel hand-holding, want research rigor?** Run `/goal` (`Orchestrator`, or `Gemini Neon High` if research/engine-heavy) and let it research, document rules in `PEDAGOGY_PLAYBOOK.md`, build, verify, and auto-merge.
- **Want new lessons?** Use Laptop `/run-workflow` on `scripts/workflows/author-unit.py` (single unit or multi-unit batch) or Remote `/swarm` from your phone for a single unit.

---

## models & commands

### model & thinking-level cheat sheet

| setup | when to use it | why |
| :--- | :--- | :--- |
| **`Orchestrator (Gemini Neon High + Gemini Helium High)`** *(default ~85% of runs)* | `/plan` builds, Stage 2 prototype builds, `S`/`M` issue fixes, standard `/goal` runs, single-session feedback triage. | Plain Q&A and planning stay directly on `Neon (High)`; edits, builds, and Playwright runs hand off to `Helium (High)` with automatic re-planning on friction. Fastest and lightest on quota. |
| **Standalone `Gemini Neon (High)`** *(3 specific exceptions)* | 1. **Outer multi-agent harnesses** (`/swarm`, `/run-workflow`)<br>2. **Pure creative `/grill-me` mockups & spec prose** (no build/test loop)<br>3. **Dense Web Audio / timing / concurrency math** (`/boost`) | Avoids double-orchestration inside `/swarm` or across 10+ curriculum subagents, keeps musical 16-step groove authoring and bespoke HTML/spec prose directly on `Neon`, and prevents executor drift on intricate DSP/state math. |
| **`Gemini Neon (Extra / xhigh)` or `Gemini Carbon (High)`** | **Rare escape hatch only** — single-thread architecture or debugging knots where `Neon (High)` actually got stuck. | Subagents in `/swarm` and `/run-workflow` inherit the session's model/effort, so `Extra` and `Carbon` multiply latency and quota burn across 10–30 agents while `compile-curriculum`, blind critics, and Playwright already enforce quality mechanically. |

### slash command reference

| command | role | typical model | use when |
| :--- | :--- | :--- | :--- |
| *(plain prompt)* | Quick Q&A, status check, or tiny `S` fix | `Orchestrator` | Single-turn question, status audit (`workflow-advisor`), or localized 1–2 file edit. |
| `/grill-me` | Interactive design interview | `Gemini Neon (High)` | Locking non-visual mechanics, strategy, or post-prototype edge cases into `docs/specs/<slug>.md` (stop before coding). |
| `/plan` | Implementation plan + Proceed | `Orchestrator` | Turning a chosen prototype, locked spec, or `M` feature into an ordered file/test plan and executing it in a **fresh chat**. |
| `/goal` | Unattended end-to-end delivery | `Orchestrator` (or `Neon High`) | Research-backed or multi-step work that must not stop early until CI, Playwright, and auto-merge PR are green. |
| `/swarm` | Parallel breadth + shared board | `Gemini Neon (High)` | Prototypes-first UX exploration (`design-prototypes`), triage + multi-issue batch PRs, research/blueprint + critic audits, or Remote single-unit curriculum authoring on disjoint files. |
| `/run-workflow` | Deterministic Python fan-out (Laptop) | `Gemini Neon (High)` | Running `scripts/workflows/author-unit.py` for single or multi-unit curriculum generation (`unit` or `units`). |
| `/boost` | Deep single-problem challenge rounds | `Gemini Neon (High)` | Slippery audio clock, Android lifecycle, or race-condition bugs that need test-backed challenge-and-retry loops. |
| `/learn` | Persist workflow lessons | `Orchestrator` | End of any chat where you corrected an agent or discovered a repeatable pattern worth saving into `.agents/` or this playbook. |

---

## recipes

Copy any prompt below into a fresh Antigravity chat (tap **copy prompt** in `playbook.html` on your phone).

### 1. check live status & decide what's next (`workflow-advisor`)

Surface: Remote or Laptop · Model: `Orchestrator (Neon High + Helium High)`

```text
Follow .agents/skills/workflow-advisor/SKILL.md and audit where learn-hub stands right now (origin/main commits, open PRs/issues, both CI and Deploy Pages runs, and origin/feedback inbox/). Keep everything spoiler-free and recommend the cleanest next step.
```

### 2. prototypes-first UX exploration (`design-prototypes`)

Preferred default for visual UX brainstorming so you can tap real interactive mobile screens and iterate live before touching `src/app/`.

**Direct `/swarm` — Stage 1A Artifacts-First (default for live Laptop/Remote chats)** — Model: `Gemini Neon (High)`

```text
/swarm Explore interactive mobile UX prototypes for <feature> per .agents/skills/design-prototypes/SKILL.md Stage 1A (Artifacts-First — do NOT edit repo files under src/, public/, tests/, or changes/, do NOT commit, and do NOT open GitHub issues or PRs). Read relevant docs/specs/ and current app styling/tokens first (never spoil lesson answers or pattern strings).

Build genuinely distinct, self-contained HTML prototypes into the coordinator's artifact scratch directory (dual-framed: centered 411x816 OLED phone frame with 360x800 toggle + external scenario controls on desktop, full-bleed on <= 480 px or ?clean=1; lowercase labels, colorblind-safe states, >= 48 px touch targets, zero overflow, zero external CDNs):
- Option A: <your idea 1>
- Option B: <your idea 2>
- Option C: <your idea 3, or "agent wildcard direction">
(If exploring visual themes alongside layouts, split a dedicated theme-lab.html that varies node/road shape language while keeping functional mastery/status grammar invariant.)

Have one @verifier run a scratch Node + Playwright check at 411x816 and 360x800 (?clean=1) and flag OLED dark screenshots for the Swarm Overview timeline. Coordinator inspects every PNG, publishes all final HTML files as UserFacing Antigravity HTML Artifacts (using the zero-token stub -> copy -> edit_file refresh pattern), prints an optional 1-line LAN Node server command for Pixel OLED checks, and keeps workers alive for live in-chat tweaking until I say "lock it in".
```

**Async via phone feedback / GitHub Issue — Stage 1B (unattended phone-away fallback)** — Surface: In-app **Settings -> send feedback** (`feature`) or GitHub Issue

```text
Feature / UX idea: <describe the screen or interaction you want to improve>.
Please explore 2–3 interactive HTML prototype options first per .agents/skills/design-prototypes/SKILL.md Stage 1B (publish under public/prototypes/<slug>/, post previews and live links on this issue, and label needs-you before touching src/app/).
```

### 3. spec interview -> fresh implementation (`/grill-me` -> `/plan`)

Best for non-visual mechanics/strategy or a quick visual-anchored follow-up *after* tapping live prototypes.

**Chat 1 (Spec only)** — Surface: Remote or Laptop · Model: `Gemini Neon (High)`

```text
/grill-me Help me lock the spec for <feature>. Read the relevant files under src/, docs/, and any existing public/prototypes/<slug>/ first (never spoil lesson answers or pattern strings). Grill me one decision at a time on remaining edge cases and trade-offs until every detail is locked. Do NOT write app code here—save the approved spec to docs/specs/<slug>.md so a fresh planning agent can build it.
```

**Chat 2 (Fresh build)** — Surface: Remote or Laptop · Model: `Orchestrator (Neon High + Helium High)`

```text
/plan Read docs/specs/<slug>.md (and any chosen public/prototypes/<slug>/option-*.html) along with .agents/rules/app-engineering.md and relevant src/ files, then plan and implement the feature cleanly with unit tests, mobile Playwright e2e coverage (411x816 and 360x800), visual screenshot verification, changes/<slug>.yaml, and an auto-merge PR.
```

### 4. unattended research-backed feature (`/goal`)

Surface: Remote · Model: `Orchestrator` (or `Gemini Neon (High)` for deep engine/pedagogy work)

```text
/goal Research and ship <problem / goal>. Start with web + codebase research, evaluate trade-offs and take a principled stance, distill enduring rules into PEDAGOGY_PLAYBOOK.md or docs/ as appropriate, implement cleanly with backwards-compatible storage and portrait 360x800 / 411x816 ergonomics, verify npm run check + npm run build + npx playwright test, add changes/<slug>.yaml, and open an auto-merge PR.
```

### 5. on-demand inbox triage + batch issue sweep (`/swarm`)

Surface: Remote (or **Settings -> feedback outbox & settings -> run antigravity job -> triage + dev**) · Model: `Gemini Neon (High)`

```text
/swarm First triage all pending items in origin/feedback inbox/ on FiniteZombie/learn-hub per .agents/skills/feedback-triage/SKILL.md (archive handled items to processed/, deduplicate/split into S/M actionable issues or backlog/needs-you, and unblock issues whose dep-request PRs merged/closed). Then assign workers to open unblocked actionable issues (skipping needs-you, blocked, and backlog), using native workspace: "share" when supported or coordinator-precreated sibling git worktrees with per-worktree npm ci --prefer-offline when restricted to inherit (Remote VMs), shipping one PR per issue (or shared-component cluster) with changes/<slug>.yaml, verifying CI + Playwright with distinct PLAYWRIGHT_PORT values, and enabling auto-merge.
```

### 6. author curriculum units (laptop `/run-workflow` or remote `/swarm`)

**Laptop (best for multi-unit batch)** — Model: `Gemini Neon (High)`

```text
/run-workflow Run `scripts/workflows/author-unit.py` with Args `{"course": "<course-id>", "units": [1, 2]}`
```

**Remote / Phone (single unit, e.g. Unit 1)** — Model: `Gemini Neon (High)`

```text
/swarm Author and ship `<course-id>` Unit 1 following the pipeline in scripts/workflows/author-unit.py and curricula/<course-id>/blueprint.md:
1. Coordinator updates curricula/<course-id>/course.yaml (adding Unit 1 concepts + unit entry and updating upcomingUnits) and curricula/ids.ledger.json, then posts self-contained per-file briefs.
2. Spawn sharded @author workers (one disjoint lesson YAML or pool YAML per worker), each validating ONLY its own file via `node scripts/compile-curriculum.ts --check-file <path>`.
3. Run `npm run compile-curriculum`, then spawn blind @critic workers (reading PEDAGOGY_PLAYBOOK.md, research/*, and the YAML) to audit every new lesson and pool; fix any concrete defects and re-compile.
4. @verifier runs `npm run check`, `npm run build`, and `npx playwright test`, writes a spoiler-free `changes/<course-id>-unit-1.yaml`, and opens an auto-merge PR.
```

### 7. music expansion — phase 1–2: multi-course ux + cross-course compiler *(shipped)*

Follows `docs/specs/music-curriculum-roadmap.md` (5 parallelizable courses, strict Box >= 2 cross-course gating from Lesson 1), using the **prototypes-first** UX workflow so you can tap real mobile screens before locking details. *(Shipped on `main` — keep as a reference pattern for future multi-screen UX expansions.)*

**Session 1 (Prototypes-First `/swarm` — no `src/app/` edits)** — Surface: Remote or Laptop · Model: `Gemini Neon (High)`

```text
/swarm Explore multi-course UX prototypes for learn-hub per .agents/skills/design-prototypes/SKILL.md (Stage 1 only — do NOT edit src/app/). Read docs/specs/music-curriculum-roadmap.md, docs/specs/lesson-map.md, and current app styling/tokens first (never spoil lesson answers or pattern strings).

Build interactive mobile prototypes under public/prototypes/multi-course-ux/ covering 5 courses (drum-sequencing live, keys-scales-and-ear + chords-and-progressions + melody-and-lead Wave 1, loop-to-track-arrangement Wave 2), parallel study switching, strict Box >= 2 cross-course locked prerequisite callouts with jump links, and global vs. per-course due reviews:
- Option A: <your idea 1>
- Option B: <your idea 2>
- Option C: <your idea 3, or "agent wildcard direction">

Coordinator assigns one disjoint option-*.html file per worker (preserving OLED cyberpunk dark + light toggle, lowercase labels, colorblind-safe states, >= 48 px touch targets, zero overflow at 411x816 and 360x800, and ?clean=1 demo toolbar toggle). Then build index.html comparison hub, capture & visually inspect 411x816 PNG previews under previews/, extend tests/e2e/prototypes.spec.ts, run npm run check && npm run build && npx playwright test, add changes/multi-course-ux-prototypes.yaml, and open an auto-merge Stage 1 PR (plus per-option preview comments labeled needs-you on a tracking GitHub Issue).
```

*(Tap through the live GitHub Pages prototypes on your phone first. If one option or a clean trait mix is already clear, go straight to Session 2; only run a short visual-anchored `/grill-me` via Recipe #3 if non-visual edge cases like review-queue priority or re-locking rules still feel fuzzy.)*

**Session 2 (Fresh build: UX + cross-course compiler)** — Surface: Remote or Laptop · Model: `Orchestrator (Neon High + Helium High)`

```text
/plan Read the chosen prototype under public/prototypes/multi-course-ux/ (plus any tracking issue comments or docs/specs/multi-course-ux.md), docs/specs/music-curriculum-roadmap.md, .agents/rules/app-engineering.md, and scripts/compile-curriculum.ts. Plan and implement the chosen multi-course UX plus global cross-course `lesson.uses` validation and global cycle detection in scripts/compile-curriculum.ts (preserving duplicate-ID checks across courses). Verify with unit tests, mobile Playwright e2e coverage (411x816 and 360x800), screenshot inspection, changes/multi-course-ux.yaml, and an auto-merge PR.
```

### 8. music expansion — phase 3–4: wave 1 batched research, blueprints & block rfcs *(shipped)*

Batch Wave 1 (`keys-scales-and-ear`, `chords-and-progressions`, `melody-and-lead`) research and blueprint/RFC contracts so the pitched Web Audio synth, scale-degree naming (`1, b3, 5, b7`), shared `piano_keyboard` props, and cross-course `conceptId` handoffs are unified once up front. *(Wave 1 shipped on `main` — reuse this 2-session pattern when starting Wave 2 `loop-to-track-arrangement`.)*

**Session 3 (Wave 1 Shared Research)** — Surface: Remote or Laptop · Model: `Gemini Neon (High)`

```text
/swarm Run Wave 1 shared research for learn-hub's music curriculum expansion per docs/specs/music-curriculum-roadmap.md (courses: keys-scales-and-ear, chords-and-progressions, melody-and-lead). Keep everything 100% keyboard-geometry + scale-degree numbers + pitched step-grid (zero traditional sheet music, zero fretboard blocks, zero raw audio sampling, zero real-time tap-timing). Shard parallel researchers on disjoint files to produce:
1. docs/research/pitched-music-foundations.md (Web Audio pure-synth poly-keys/pad/bass/lead timbre ladder for phone speakers, equal-temperament tuning, perceptual JNDs for tonal ear training, and portrait touch-keyboard ergonomics at 360-411 px).
2. curricula/keys-scales-and-ear/research/notes.md, curricula/chords-and-progressions/research/notes.md, and curricula/melody-and-lead/research/notes.md (pedagogical progressions, diagnostic misconceptions, and 1-2 line off-phone hardware/guitar practice bridges).
3. Fold enduring course-agnostic pitched-audio and ear-training rules into .agents/skills/curriculum-architect/PEDAGOGY_PLAYBOOK.md.
Have @verifier run `npm run check`, add a spoiler-free changes/wave1-music-research.yaml, and open an auto-merge PR.
```

**Session 4 (Wave 1 Coordinated Blueprints + All Block RFCs)** — Surface: Remote or Laptop · Model: `Gemini Neon (High)`

```text
/swarm Author the coordinated Wave 1 blueprints and block RFCs per docs/specs/music-curriculum-roadmap.md, docs/research/pitched-music-foundations.md, and .agents/skills/curriculum-architect/SKILL.md:
1. Lock the shared cross-course conceptId handoff map (strict Box >= 2 gating from Lesson 1; cross-course `uses:` edges point only to Units 1-2) and write curricula/keys-scales-and-ear/blueprint.md, curricula/chords-and-progressions/blueprint.md, and curricula/melody-and-lead/blueprint.md.
2. Draft all Wave 1 block RFCs together from rfcs/TEMPLATE.md: rfcs/RFC-003-piano-keyboard.md (unified for both single-note ear/scale input and multi-note chord voicings/inversions), rfcs/RFC-004-chord-loop-builder.md, and rfcs/RFC-005-melodic-sequencer.md (expecting `Dependencies: none`).
3. Spawn blind @critic workers to verify cross-course DAG acyclicity, portrait 360-411 px touch budgets (>= 48 px targets), colorblind-safe states, deterministic 3-try grading, and zero sheet-music/tap-timing creep.
4. @verifier runs `npm run check`, adds a spoiler-free changes/wave1-blueprints-and-rfcs.yaml, and opens an auto-merge PR.
```

### 9. music expansion — phase 5+: vertical course-by-course build & playtest

Build and ship one course vertically at a time so real Pixel 11 Pro feedback sharpens the pitched synth, widgets, and `PEDAGOGY_PLAYBOOK.md` before the next course's units are authored. Run **Step A1 → Step A2 → Step B** straight through (each PR updates this recipe inline if any path, contract, or next-step prerequisite shifts), then pause to playtest on your phone before authoring Units 3–5 or starting Course 3.

**Step A1 (Pitched foundation: contract, synth, core blocks, compiler & reviews — Fresh chat)** — Surface: Remote or Laptop · Model: `Orchestrator (Neon High + Helium High)` *(use `/boost` on `Gemini Neon (High)` if polyphonic Web Audio scheduling gets knotty)*

```text
/plan Read rfcs/RFC-003-piano-keyboard.md (Part A, Part C, and Audio Requirements), docs/research/pitched-music-foundations.md, .agents/rules/app-engineering.md, src/contract/, src/audio/, src/engine/reviews.ts, and scripts/compile-curriculum.ts.

Plan and implement the shared Wave 1 pitched foundation cleanly in one PR:
1. Shared pitched contract (`src/contract/pitch.ts`, `PitchedAudioSpecSchema`, `KeyboardPreviewSchema`, unified `JudgeCriterionSchema`, pitched `AudioAbFocusTagSchema`, and pitched `VariationRangeSchema` bounds).
2. Shared `pitchedBus` and 4 pure-synth voice families (`bass`, `keys`, `pad`, `lead`) with `N^-0.55` polyphony scaling, `>= 5 ms` attack, `<= 24` active pitched oscillator cap + click-free voice stealing, `VoiceBank.silenceActiveVoices(now)` lifecycle cleanup, and `PitchedAudioSpec` playback in `src/audio/transport.ts`.
3. Upgrade existing core blocks (`markdown_callout`, `multiple_choice`, `audio_ab_compare`) to play `PitchedAudioSpec` and render read-only `keyboardPreview`.
4. Add shared pitched sanity checks in `scripts/compile-curriculum.ts` (SPN->MIDI `36..84`, voice registers, step bounds, Plomp-Levelt LILs, `PitchedAudioSpec` A/B contrast and 2-bar MC checks, verbal key-coordinate MC rejection) and pitched review-pool variation in `src/engine/reviews.ts` (transposition within `[-4, +5]` respecting LILs, plus `keysVoices`/`leadVoices` rotation).
5. Add unit tests (`pitch.test.ts`, `pitched-synth.test.ts`, compiler + review variation tests) and `changes/pitched-audio-foundation.yaml`. If anything in this PR shifts a file path, schema, or Step A2 prerequisite, update Recipe #9 in `docs/dev-playbook.md` inline in this same PR. Run `npm run check`, `npm run build`, and `npx playwright test`, then open an auto-merge PR.
```

**Step A2 (`piano_keyboard` block + pitched workflow prep — Fresh chat)** — Surface: Remote or Laptop · Model: `Orchestrator (Neon High + Helium High)`

```text
/plan Read rfcs/RFC-003-piano-keyboard.md (portrait layout, Part B, Part C, grading, and playground/verification plan), src/contract/pitch.ts, src/audio/, src/blocks/playground/PlaygroundView.tsx, src/engine/reviews.ts, and scripts/workflows/author-unit.py.

Plan and implement `piano_keyboard` and pitched workflow prep cleanly in one PR:
1. Register `PianoKeyboardPropsSchema` / `PianoKeyboardStepSchema`, add `piano_keyboard` compiler checks in `scripts/compile-curriculum.ts` (visible window, mode/cardinality/non-pre-solved, `previousVoicing` minimal-motion uniqueness, tonal-context framing guard, `visualLandmarkDrill` non-transposition), and wire `piano_keyboard` runtime variation in `src/engine/reviews.ts`.
2. Implement `piano_keyboard` (`1oct` and `2oct_stacked` dual-manual with 20 px linear minimap, 8 px gesture-safe wide rail, transparent 48 px black-key hit-wrappers with 0.66·W caps, `--kb-*` dark/light tokens, colorblind-safe states, Android touch guards, `drone`/`play target`/`play mine`/`clear` choreography, deterministic grading across all 3 `matchMode`s, `diagnosticTag` priority classifier, and 3-try reveal).
3. Fix `PlaygroundView.tsx`'s 302 px inner card width for `piano_keyboard`, add all 4 RFC-003 playground fixtures, add `tests/unit/piano-keyboard-grading.test.ts`, and add `tests/e2e/piano-keyboard.spec.ts` verified visually at `411x816` and `360x800`.
4. Update `scripts/workflows/author-unit.py` so pitched courses work out of the box: create initial `course.yaml` on Unit 1 (using `shortTitle`, `cityTheme`, `motif`, `wave`, `upcomingUnits` from `blueprint.md`) when absent, include `docs/research/pitched-music-foundations.md` and `src/contract/pitch.ts`, and make authoring + blind-QA checklists course/block-aware for `piano_keyboard` and `PitchedAudioSpec`.
5. Add `changes/piano-keyboard-block.yaml`. If anything in this PR shifts a file path, schema, or Step B prerequisite, update Recipe #9 in `docs/dev-playbook.md` inline in this same PR. Run `npm run check`, `npm run build`, and `npx playwright test`, then open an auto-merge PR.
```

**Step B (Author `keys-scales-and-ear` Units 1–2, then playtest on phone)** — Surface: Laptop `/run-workflow` · Model: `Gemini Neon (High)`

Run Recipe #6 with `{"course": "keys-scales-and-ear", "units": [1, 2]}` (`author-unit.py` already applies inline kaizen to `docs/dev-playbook.md` in its `ship-pr` phase if needed). Playtest on the Pixel 11 Pro and submit in-app flags for any key-size, timbre, or copy tweaks before authoring Units 3–5. Then do a quick status check via Recipe #1 before starting the next course's block RFC (`chords-and-progressions` `RFC-004`, `melody-and-lead` `RFC-005`, and Wave 2 `loop-to-track-arrangement`).

---

## q&a

### q: should i submit in-app feedback / a github issue, or spin up a chat session?

Use **in-app Flag / Screenshot Share / GitHub Issue** whenever something can happen asynchronously without live back-and-forth: bugs, confusing lesson prompts, timbre tweaks, `S`/`M` polish, or async multi-option UI prototypes. Spin up a **Remote or Laptop chat** when you want live creative iteration (`/grill-me`), a self-contained research-and-ship push (`/goal`), multi-unit curriculum authoring (`/run-workflow`), or real-device LAN testing.

### q: when should i use `design-prototypes` vs. live `/grill-me` in chat?

Default to **prototypes-first (`design-prototypes`)** for any visual or UX brainstorming: in live chats, Stage 1A renders interactive HTML Artifacts right in Antigravity's Side Pane (with an optional 1-line LAN preview for your Pixel) so you can tweak, mix, and even drop reference photos in minutes without waiting on GitHub PR/Pages round-trips — only locking `docs/specs/<slug>.md` + the final reference HTML(s) into git once you're happy. Reserve Stage 1B (GitHub Pages + `needs-you`) for async unattended phone-flag issues, and reserve **live `/grill-me`** for non-visual mechanics/strategy or post-prototype edge cases.

### q: why start a fresh chat between `/grill-me` and `/plan` (or stage 1 prototypes and stage 2 build)?

Exploratory chats accumulate rejected options, speculative code snippets, and dead ends. Starting a **fresh conversation** for `/plan` or Stage 2 keeps the builder focused strictly on the approved spec (`docs/specs/<slug>.md` or chosen `public/prototypes/<slug>/option-*.html`) with a clean context window and fewer implementation mistakes.

### q: can i just leave `Orchestrator` selected all the time?

For ~85% of sessions, yes — plain questions and planning stay on `Gemini Neon (High)` directly, and `Gemini Helium (High)` only steps in for file edits, builds, and tests. Only toggle to standalone **`Gemini Neon (High)`** when launching `/swarm`, `/run-workflow`, `/boost`, or a pure creative `/grill-me` session where you want `Neon` writing bespoke HTML mockups/specs directly without hand-offs.

### q: when (if ever) are `Gemini Neon (Extra / xhigh)` or `Gemini Carbon (High)` worth using?

Almost never for multi-agent runs (`/swarm` or `/run-workflow`), because every child worker inherits your model/effort and multiplies quota burn and latency while `compile-curriculum`, blind critics, and Playwright already verify correctness mechanically. Save `Neon (Extra)` or `Carbon (High)` for a rare single-thread debugging or architecture knot where `Neon (High)` genuinely stalled.

### q: should i run `/swarm` on remote or on my laptop?

Both work well, depending on the swarm shape. **Remote `/swarm`** is great for single-PR disjoint-file swarms (research, blueprints/RFCs, blind critics, single-unit curriculum) and small 1–2 PR sweeps (where the coordinator pre-creates sibling git worktrees with per-worktree `npm ci --prefer-offline` and unique `PLAYWRIGHT_PORT` values when isolated workspaces are unavailable). **Laptop `/swarm`** is smoother for **3+ PR parallel code sweeps** because Laptop supports native `workspace: "share"`, keeps a warm local cache, and handles concurrent Vite builds and Playwright suites faster.

### q: what happens to big ideas now that we retired the bootstrap roadmap?

They live as lightweight **optional backlog** entries below (or GitHub Issues labeled `backlog`). Batch `/swarm` dev runs skip `backlog`, `needs-you`, and `blocked` automatically so unattended agents never prematurely build large epics until you decide to pull one.

### q: what if an agent workflow, skill, or rule feels clunky?

Everything outside the true safety invariants (`CODEOWNERS`/allowlist, `ids.ledger.json`, Zod contract + green tests, colorblind-safe portrait UX, spoiler-free content) is **mutable workflow machinery**. Fix small friction inline in the same PR (kaizen), edit `docs/dev-playbook.md` directly, or run `/learn` at the end of a chat to persist a new rule or skill.

### q: what if a merged pr doesn't show up on my phone or breaks something?

Check **Actions -> Deploy Pages** in GitHub first (`CI` can be green on `main` while `Deploy Pages` hits a transient GitHub Pages error — run **Deploy Pages -> Run workflow** (`workflow_dispatch`) to trigger a fresh run). If a bad build reaches your phone, open the GitHub mobile app -> **Actions -> `rollback.yml` -> Run workflow** to redeploy the previous green tag, then flag the breakage in-app.

---

## backlog

Unordered, pull-when-wanted menu (zero session numbers, zero mandatory bookkeeping). `drum-sequencing` Units 1–5, Multi-Course 5-City UX + cross-course compiler, and Wave 1 shared research / blueprints / block RFCs (`RFC-003`..`RFC-005`) are shipped on `main`.

- **Music Curriculum Expansion — Wave 1 Vertical Builds** (`docs/specs/music-curriculum-roadmap.md` Phases 5–7; 100% keyboard geometry + scale-degree numbers + pitched step-grid, zero sheet music):
  - **`keys-scales-and-ear` (next up — Recipe #9):** pitched Web Audio foundation + `piano_keyboard` (`RFC-003`) -> Units 1–2 -> phone playtest -> Units 3–5 (tonic/key hunting, functional intervals & scale degrees, keyboard tentpoles across non-C keys, Major/Minor/Pentatonic/Dorian/Mixolydian).
  - **`chords-and-progressions`:** `chord_loop_builder` (`RFC-004`) -> Units 1–2 -> phone playtest -> Units 3–5 (triads, `sus2/sus4`, inversions & lazy-hand voice leading, `maj7/m7/7/add9`, progression gravity & borrowed-chord color).
  - **`melody-and-lead`:** `melodic_sequencer` (`RFC-005`) -> Units 1–2 -> phone playtest -> Units 3–5 (groove-first rhythmic motifs & rests, chord-tone targeting, pentatonic + spice-note improv frames, 2-bar phrasing, bass-vs-lead pocket).
- **Music Curriculum Expansion — Wave 2** (`docs/specs/music-curriculum-roadmap.md` Phase 8):
  - **`loop-to-track-arrangement`:** subtractive 4-stem loop carving, transitions/re-rooting, compressed section miniatures across pop/indie, experimental hip-hop, electronic, and post-hardcore (`arrangement_matrix`, ~3–4 units).
- **Off-Phone Scale Drill Sheet (in-app practice guide):** lightweight reference/drills sheet walking through real-life mechanical scale practice drills for guitar, bass, and synth keys (no interactive fretboard quiz block or real-time audio grading).
- **Intentionally Deferred Ideas (revisit only if daily play demands them):**
  - Optional runtime-synthesized sample-chop mini-course (synthesizing a 2-bar phrase into an in-memory Web Audio buffer sliced across choke-grouped pads; raw audio sample packs and crate-digging stay out of scope).
  - Recorded drum sample packs (needs licensed assets + offline cache budget; currently 7 pure-synth voices).
  - Automatic GitHub Gist progress sync (currently local IndexedDB + 1-tap JSON export/import).
  - Separate OTA curriculum sync outside Workbox app builds.
  - Procedural / code-based review generators (currently 4–6 authored pool items + randomized variation ranges).
  - Bluetooth audio latency offset & device-change recovery (grading never judges live tap timing).
  - Landscape / tablet split-pane layouts (currently portrait `360–411 px` WebAPK).

### environment reference (already configured)

- **Laptop (`d:\Dev\Git\learn-hub`):** Software Engineering layout, Orchestrator defaults = `Gemini Neon (High)` planner + `Gemini Helium (High)` executor, Turbo permissions.
- **GitHub (`FiniteZombie/learn-hub`):** auto-merge + auto-delete head branches enabled, Pages via GitHub Actions, `main` protected (`check` up to date + `CODEOWNERS`), `feedback` branch unprotected, fine-grained PAT in phone Settings.
- **Antigravity Remote:** project `learn-hub` linked to `FiniteZombie/learn-hub`, GitHub plugin authorized, Turbo preset, daily 3:00 am `America/Los_Angeles` feedback-triage automation.
