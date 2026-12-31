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
- **Want to pick between 2–3 UI layouts asynchronously on your phone?** Flag or file an issue asking for interactive prototypes (triggers `.agents/skills/design-prototypes/SKILL.md` Stage 1 -> live GitHub Pages options -> reply on the issue -> Stage 2 fresh `Orchestrator`).
- **Want a live creative back-and-forth on a larger UX feature?** Run `/grill-me` (`Gemini Neon High`) to write `docs/specs/<slug>.md`, then open a **brand-new chat** running `/plan` (`Orchestrator`) to implement.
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
| `/grill-me` | Interactive design interview | `Gemini Neon (High)` | Solidifying creative taste, UX flows, and trade-offs into `docs/specs/<slug>.md` (stop before coding). |
| `/plan` | Implementation plan + Proceed | `Orchestrator` | Turning a locked spec or `M` feature into an ordered file/test plan and executing it in a **fresh chat**. |
| `/goal` | Unattended end-to-end delivery | `Orchestrator` (or `Neon High`) | Research-backed or multi-step work that must not stop early until CI, Playwright, and auto-merge PR are green. |
| `/swarm` | Parallel breadth + shared board | `Gemini Neon (High)` | Triage + multi-issue batch PRs, blueprint + adversarial critic audits, or Remote single-unit curriculum authoring on disjoint YAML paths. |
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

### 2. async UI exploration via github issue (`design-prototypes`)

Surface: In-app **Settings -> send feedback** (`feature`) or GitHub Issue

```text
Feature / UX idea: <describe the screen or interaction you want to improve>.
Please explore 2–3 interactive HTML prototype options first per .agents/skills/design-prototypes/SKILL.md (Stage 1: publish under public/prototypes/<slug>/, post previews and live links on this issue, and label needs-you before touching src/app/).
```

### 3. live creative spec -> fresh implementation (`/grill-me` -> `/plan`)

**Chat 1 (Spec only)** — Surface: Remote or Laptop · Model: `Gemini Neon (High)`

```text
/grill-me Help me design <feature>. Read the relevant files under src/ and docs/ first (never spoil lesson answers or pattern strings). Pitch 2–3 creative directions with an interactive visual mockup (generative_ui) or crisp diagrams, then grill me one decision at a time until we lock every detail. Do NOT write app code here—save the approved spec to docs/specs/<slug>.md so a fresh planning agent can build it.
```

**Chat 2 (Fresh build)** — Surface: Remote or Laptop · Model: `Orchestrator (Neon High + Helium High)`

```text
/plan Read docs/specs/<slug>.md along with .agents/rules/app-engineering.md and relevant src/ files, then plan and implement the feature cleanly with unit tests, mobile Playwright e2e coverage (411x816 and 360x800), visual screenshot verification, changes/<slug>.yaml, and an auto-merge PR.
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

### 6. author drum units 3–5 (laptop `/run-workflow` or remote `/swarm`)

**Laptop (best for multi-unit batch)** — Model: `Gemini Neon (High)`

```text
/run-workflow Run `scripts/workflows/author-unit.py` with Args `{"course": "drum-sequencing", "units": [3, 4, 5]}`
```

**Remote / Phone (single unit, e.g. Unit 3)** — Model: `Gemini Neon (High)`

```text
/swarm Author and ship Drum Sequencing Unit 3 following the pipeline in scripts/workflows/author-unit.py and curricula/drum-sequencing/blueprint.md:
1. Coordinator updates curricula/drum-sequencing/course.yaml (adding Unit 3 concepts + unit entry and removing unit-3-phrasing-fills from upcomingUnits) and curricula/ids.ledger.json, then posts self-contained per-file briefs.
2. Spawn sharded @author workers (one disjoint lesson YAML or pool YAML per worker), each validating ONLY its own file via `node scripts/compile-curriculum.ts --check-file <path>`.
3. Run `npm run compile-curriculum`, then spawn blind @critic workers (reading PEDAGOGY_PLAYBOOK.md, research/*, and the YAML) to audit every new lesson and pool; fix any concrete defects and re-compile.
4. @verifier runs `npm run check`, `npm run build`, and `npx playwright test`, writes a spoiler-free `changes/drum-sequencing-unit-3.yaml`, and opens an auto-merge PR.
```

### 7. start a brand-new course (e.g. music theory)

Run in 3 fresh sessions (all spoiler-free):
1. **Research (`/swarm`, `Gemini Neon High`):** populate `curricula/<course>/research/*` and fold general rules into `.agents/skills/curriculum-architect/PEDAGOGY_PLAYBOOK.md`.
2. **Blueprint + all block RFCs up front (`/swarm`, `Gemini Neon High`):** write `curricula/<course>/blueprint.md` and every required `rfcs/RFC-NNN-<block>.md` together; open any `dep-request` PRs immediately at RFC approval time.
3. **Implement approved RFC blocks** (`Orchestrator` per block, `/boost` `Gemini Neon High` for intricate audio/canvas mechanics), then **author Unit 1** via `scripts/workflows/author-unit.py` with `{"course": "<course>", "unit": 1}`.

---

## q&a

### q: should i submit in-app feedback / a github issue, or spin up a chat session?

Use **in-app Flag / Screenshot Share / GitHub Issue** whenever something can happen asynchronously without live back-and-forth: bugs, confusing lesson prompts, timbre tweaks, `S`/`M` polish, or async multi-option UI prototypes. Spin up a **Remote or Laptop chat** when you want live creative iteration (`/grill-me`), a self-contained research-and-ship push (`/goal`), multi-unit curriculum authoring (`/run-workflow`), or real-device LAN testing.

### q: when should i use async `design-prototypes` on an issue vs. live `/grill-me` in chat?

Use **async `design-prototypes`** when you want to tap through 2–3 real HTML prototypes on your phone at your own pace and reply `"option B"` (or mix traits) on the GitHub Issue. Use **live `/grill-me`** when the problem itself is still fuzzy and you want an agent to interview you one decision at a time before locking a written spec in `docs/specs/<slug>.md`.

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

Unordered, pull-when-wanted menu (zero session numbers, zero mandatory bookkeeping).

- **Drum Sequencing Units 3–5** (blueprint ready in `curricula/drum-sequencing/blueprint.md`, shown as `upcomingUnits` on the Lesson Map):
  - **Unit 3 (`unit-3-phrasing-fills`):** 2-bar call-and-response variations, space & dropouts, turnaround fills, staged 2-bar transcription (4 lessons).
  - **Unit 4 (`unit-4-boom-bap-breakbeat`):** boom-bap/lofi pocket, skank & d-beat, Amen & Think skeletons, 4-beat cell rearrangement (4 lessons).
  - **Unit 5 (`unit-5-latin-live-remix`):** dembow, psychedelic electronic cumbia, cross-genre ear transcription & live layer-shifting (3 lessons).
- **Music Theory Course (future subject):** research -> blueprint + RFCs (`piano_voicing_2oct` 2-octave portrait keyboard, staff notation `dep-request` decision: VexFlow vs. zero-dep SVG) -> block implementation -> Unit 1 via `author-unit.py`.
- **Intentionally Deferred Ideas (revisit only if daily play demands them):**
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
