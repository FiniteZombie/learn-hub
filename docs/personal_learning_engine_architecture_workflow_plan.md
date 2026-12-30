# learn-hub: architecture & agentic workflow plan

A personal, offline-first, Duolingo-style learning app for one user on an Android phone. Curriculum is data, lessons are built from reusable interactive blocks, and agents do almost all of the building.

## 1. Goals and working principle

- **Two goals, equal weight:** learn drum sequencing by practicing on the phone most days, and exercise an agentic workflow where the app improves through real use.
- **Ship first, then give feedback.** Agents merge and deploy without the owner reviewing beforehand. The owner's job is to use the app and send feedback. The app's job is to make that feedback effortless and to show what changed because of it. Guardrails (section 9) replace up-front review.
- **The owner never reviews lesson content.** Reading lessons in advance spoils learning, so correctness comes from compiler checks and from the owner flagging problems while playing.
- **Continuous process improvement (kaizen).** True safety invariants (`CODEOWNERS`/allowlist, `ids.ledger.json` progress safety, Zod contract + green compilers/tests/Playwright, colorblind-safe portrait UX, spoiler-free lesson content) stay non-negotiable. Mutable workflow machinery (skills, `scripts/workflows/*`, `PEDAGOGY_PLAYBOOK.md`, compiler sanity checks, `roadmap/plan.yaml`, and this architecture doc) evolves **inline in the same PR** whenever an agent hits friction or finds a cleaner pattern—no two-PR `plan-update` gate.
- **Courses:** drum sequencing first, followed by music theory to prove the blocks work across subjects. Later courses can be on any subject.
- **Drum sequencing learning goals (fundamentals-first scope for curriculum & block design):**
  - **Primary aim — rock-solid fundamentals before solo DAW/hardware practice:** prioritize transferable rhythmic and step-sequencing fundamentals that a portrait phone synth teaches honestly, rather than overreaching into cheesy synth imitations of full artist productions.
  1. **Internalized pattern library:** build fluency with core drum-pattern skeletons as reliable starting points when composing from scratch or sequencing live in a jam.
  2. **Ear-to-grid transcription:** break down a heard beat in two clean stages—first locking its tempo feel (BPM band, half-time vs. double-time) and swing by ear without real-time tap-timing, then transcribing the multi-track drum pattern onto a 16-step grid.
  3. **Variations and fills:** develop an intuitive feel for variations and turnaround fills inside snappy 2-bar call-and-response loops (bar 1 steady groove → bar 2 variation/fill resolving back to bar 1).
  4. **Target musical palette (as applied lenses, not full production clones):** draw groove examples and capstone studies from hip-hop/boom-bap/lofi skeletons (laid-back swing, ghost snares, syncopated kicks inspired by J Dilla / MF DOOM / lofi hip-hop), breakbeat/punk/breakcore skeletons (D-beat, skank drive, Amen/Think syncopation and 4-beat cell rearrangement inspired by punk and femtanyl / metaroom), and Latin-infused cross-rhythms (tresillo `3+3+2`, clave, dembow, and psychedelic-cumbia offbeat pulses inspired by Karen y Los Remedios).
  5. **Theory-backed internalization & honest boundaries:** teach *why* grooves work (rhythmic gravity, subdivisions, additive groupings, tension/release, dynamic hierarchy, and how to strip/shift/vary a base groove live) instead of rote visual memorization. Explicitly treat unquantized per-hit micro-timing (Dilla "drunk" offsets), 32nd/64th-note tracker stutters/sample chops, and acoustic drum nuance as outside the 16-step synth scope—name the concept honestly so the owner knows what to explore next on their own instruments.
- **Non-goals:**
  - No real-time performance or tap-timing judgement, so Bluetooth latency never affects grading.
  - No multiple users, no backend, no paid services.

## 2. Platform

- A TypeScript + Vite + React PWA, hosted on **GitHub Pages** (a public repo), installed on Android as a Chrome **WebAPK** (`display: "standalone"`).
- **Fully offline once installed.** Curriculum is compiled into each build and precached by Workbox (`vite-plugin-pwa`, `registerType: 'prompt'`), so a lesson in progress is never reloaded out from under the user.
- **Content and app always match.** One deploy carries one version of both, so content updates arrive as app updates.

### Target device: Pixel 11 Pro, portrait only
- **Size:** 411×816 CSS px at DPR 2.625 in the installed standalone WebAPK under Android's default 1080p High-resolution display mode (after non-overlapping status and gesture navigation bars; `safeAreaInsets` report `0`). Raising Android's display-size setting shrinks the CSS width, so every layout must also work at 360×800 px with zero horizontal or vertical overflow.
- **Portrait lock and safe areas:** the manifest sets `"orientation": "portrait"`. The viewport uses `width=device-width, initial-scale=1, viewport-fit=cover`, layouts pad with `env(safe-area-inset-*)` and use `100dvh`, never `100vh`.
- **Thumb reach:** primary actions (check, continue, play) sit in the bottom third. Instructions and read-only views go at the top.
- **Touch targets:** at least 48 px.
- **Playwright projects:** `pixel-11-pro` (411×816, `deviceScaleFactor: 2.625`, `isMobile`, `hasTouch`) is the default for smoke/e2e tests and agent screenshots. A `narrow-360` (360×800) project checks for horizontal and vertical overflow. Protected baseline invariants live in `tests/smoke/` (`CODEOWNERS`), while agent-authored feature and block specs live in `tests/e2e/`.

## 3. Repo layout

A single package; no workspaces.

```text
learn-hub/
├── AGENTS.md                      # safety invariants, kaizen & ship-then-feedback principle
├── .agents/
│   ├── environment.json           # Remote Agent sandbox bootstrap
│   ├── rules/
│   │   ├── app-engineering.md     # blocks, audio, storage, mobile ergonomics
│   │   └── schema-governance.md   # contract-first, ID ledger, migrations
│   └── skills/
│       ├── curriculum-architect/  # SKILL.md, PEDAGOGY_PLAYBOOK.md
│       └── feedback-triage/       # SKILL.md: inbox -> GitHub Issues
├── curricula/
│   ├── ids.ledger.json            # every conceptId/lessonId ever shipped
│   └── drum-sequencing/
│       ├── blueprint.md           # syllabus + concept graph rationale
│       ├── course.yaml            # units, concepts
│       ├── lessons/<lessonId>.yaml
│       └── pools/<conceptId>.yaml # review items per concept
├── roadmap/
│   └── plan.yaml                  # agent-maintained live roadmap & session runbooks
├── changes/<slug>.yaml            # one per PR: summary + feedbackIds (feeds "what's new")
├── rfcs/                          # TEMPLATE.md, RFC-NNN-<block>.md
├── scripts/
│   ├── compile-curriculum.ts      # YAML -> course.json, all content checks
│   ├── compile-changes.ts         # changes/*.yaml -> whats-new.json
│   ├── compile-roadmap.ts         # roadmap/plan.yaml -> public/roadmap.json + src/generated/roadmap.json
│   └── workflows/                 # reusable agent workflow scripts (e.g. author-unit.py)
├── src/
│   ├── contract/                  # Zod schemas: envelope, blocks, progress, feedback, roadmap
│   ├── app/                       # routes, home, settings, what's new, #/dev hub
│   ├── engine/                    # lesson runner, grading, Leitner, unlocks, hearts/XP
│   ├── blocks/                    # one folder per blockType + playground fixtures
│   ├── sandbox/                   # general 7-voice drum practice sandbox
│   ├── audio/                     # lookahead clock, synth voices
│   ├── db/                        # IndexedDB: progress, outbox, settings
│   ├── feedback/                  # form, share target handler, outbox uploader
│   └── generated/                 # compiled course.json, whats-new.json, roadmap.json
├── tests/smoke/                   # protected (CODEOWNERS), see section 9
├── public/
│   ├── manifest.webmanifest       # includes share_target
│   ├── roadmap.html               # zero-dependency live roadmap viewer
│   └── roadmap.json               # compiled roadmap fetched by roadmap.html
└── .github/
    ├── CODEOWNERS
    └── workflows/  ci.yml, deploy-pages.yml, rollback.yml
```

Feedback items do not live on `main`. They go to a separate unprotected `feedback` branch (section 8).

## 4. Curriculum

### Authoring
- Lessons are written in **YAML**, one small file per lesson, so an agent only ever edits a short file. `scripts/compile-curriculum.ts` validates everything against the Zod contract and emits `course.json`, which the build imports.
- **Drum patterns are step strings, one per track:**

  ```yaml
  hat:   "x.x.|x.x.|X.x.|x.x."
  snare: "....|X...|..g.|X..."
  ```

  - `X` = accent, `x` = normal, `g` = ghost, `.` = off.
  - `|` is an optional beat separator.
  - The compiler rejects strings that aren't exactly 16 steps.
  - 2-bar phrase items (variations and fills) may pair 1 read-only base groove bar with 1 editable 16-step bar so turnarounds resolve back onto bar 1's downbeat without long 4-bar wait times.

### Contract (`src/contract/`)
- **Envelope:** `Course → Unit → Lesson → Step`.
  - A lesson declares `teaches: conceptId[]` and `uses: conceptId[]` and runs 3–7 minutes.
  - A step is `{ id, blockType, props, judge?, hints? }`.
- **Blocks:** each block registers a props schema and plain-English `.describe()` notes on what it teaches well and when not to use it. Agents read these Zod files directly.
- **Every interactive block reports back the same way:** `{ passed, attempts, diagnosticTag? }`.
- **Blocks aren't versioned.** A props change migrates every YAML file in the same commit, and the compiler fails until that's done.

### Compiler checks (run in CI)
- **Schema:** everything matches the contract.
- **IDs:** unique and stable.
- **Concept graph:**
  - Every `uses:` concept is taught somewhere, and the graph has no cycles.
  - Every concept has a review pool.
- **ID ledger:** removing or renaming a `conceptId` or `lessonId` fails the build unless `ids.ledger.json` records it under `renamed:` or `retired:`. The app applies those maps to stored progress on load.
- **Per-block sanity checks,** e.g.:
  - a ghost-note item's answer contains a ghost;
  - A/B options differ;
  - multiple-choice answers are among the options.
- **Per-item content hash.** The app uses it to clear "answer seems wrong" skips once the item changes.

## 5. Learning engine

- **Session order:** the home screen shows `"reviews due (n)"` first as a short separate session when due. When 0 reviews are due and learned concepts exist, the card surfaces the next spaced-review window plus an unscheduled extra-practice drill (`#/practice`, prioritizing blocking Box 1 prerequisites or weakest learned concepts). The next lesson appears below; lessons play as authored and reviews never mix into them.
- **Grading:**
  - Deterministic grading only: each item lists what's judged (`judge: [hits]`, `[hits, velocity]`, plus tolerance-checked `swing` / `bpm` on dedicated feel-matching steps when relevant). Avoid open-ended rule/constraint DSLs that reject valid musical fills or make 3-try answer reveals ambiguous.
  - Variation and fill intuition is taught through deterministic ear-driven partial/blank 2-bar completions paired with diagnostic listening comparisons (`audio_ab_compare` / `multiple_choice`).
  - Wrong answers are marked by shape: missing = dashed outline, extra = ×.
  - After 3 tries the answer is revealed and the item counts as failed.
- **Reviews (study-day rollover + consolidation floor):** scheduled per concept with Leitner boxes at `1/3/7/16/35` **study days**, rolling over at **4:00 AM local time** with a **6-hour minimum consolidation floor** so overnight sleep unlocks reviews without evening drift or late-night rollover exploits. Pass moves a concept up a box, fail moves it down.
  - Review items come from the concept's pool (4–6 authored items). Each item declares variation ranges (tempo, kit, swing) that the engine randomizes, so reviews aren't memorized by shape.
  - Code-based pattern generators wait until pools prove too thin.
- **Unscheduled practice drills (`#/practice`, `Reschedule: off`):** same-day extra practice gives motivated learners constructive, low-stakes remediation without faking spaced retrieval.
  - Draws up to 3 distinct varied items for a blocking concept (up to 5 interleaved across learned concepts), with zero heart penalty and modest XP (`PRACTICE_PASS_XP`).
  - **Never** modifies Leitner `box`, `dueAt`, `lastReviewedAt`, `passCount`, or `failCount` (records `lastPracticedAt` only).
  - Completing a drill with at least 1 pass restores `+1 ♥` when below `MAX_HEARTS`, preventing a dead-end at 0 hearts and 0 due reviews.
- **Unlocks follow the concept graph.**
  - A lesson opens when every concept in its `uses:` is in box 2 or higher.
  - Finishing a teaching lesson cleanly for the first time puts its concepts straight into box 2; 1+ failed steps (after 3 tries) start them in box 1.
  - Same-day lesson replay while `box < 2` and `dueAt > now` records `lastPracticedAt` without promoting to box 2 (likewise, clean replay of a box ≥ 2 concept before `dueAt` leaves `box` and `dueAt` intact). Spaced retrieval after `dueAt` promotes normally.
  - A failed review can re-lock lessons. Locked lessons transparently list each blocking concept, its current box, and when its spaced review opens.
- **Gamification:** XP, streak and daily goal, plus hearts.
  - A heart is lost only when a graded lesson or due-review item ends failed (never during unscheduled practice). At 0 hearts, new lessons are blocked, while due reviews and unscheduled practice stay open to earn hearts back.
  - Hearts refill daily. An item flagged "answer seems wrong" refunds its heart and is skipped until its content hash changes.
  - All numbers live in one config file (`src/engine/config.ts`).
- **Visual style** is a marked neutral placeholder until the owner chooses one.
- **Colors:** never use red vs green as the only difference between states (the owner is red/green colorblind). Use blue/cyan = good, red = bad, yellow = warning, and show state by shape, size or brightness as well.

## 6. Sequencer block (`step_sequencer_16`)

- **Layout (portrait, 360–411 px wide, fitting 800–816 px height with zero overflow):**
  - The focused track is a **4×4 grid**: rows = beats, columns = 1 e & a. Cells are ~88 px wide at 411 px wide (16 px side padding, 8 px gaps), shrinking to ~73 px wide at 360 px, with cell height sized so all chrome and `>=48 px` buttons fit cleanly inside 800 px height.
  - Above it, up to **4 active tracks per step** appear in a compact read-only 16-step overview + horizontal/2×2 track focus selector (never 6–7 stacked `48 px` button rows), keeping kick/snare/hat interplay visible without blowing out vertical height.
- **Input:** tap toggles a step on/off (normal velocity); long-press (~350 ms) opens a velocity picker for accent, normal or ghost.
  - Android long-press needs `contextmenu` preventDefault, `user-select: none`, `-webkit-touch-callout: none` and `touch-action: manipulation`.
- **Velocity display:** accent, normal and ghost differ by size, fill and brightness.
- **Reference-clip grid transcription:** items can attach a target groove clip (`play target` vs `play mine`) with BPM and swing already locked so grid steps stay uncluttered and grade purely on hits/velocity. Tempo (including half-time/double-time traps) and swing ear-estimation are taught in separate focused steps (`audio_ab_compare`, `multiple_choice`, or a dedicated lightweight feel-matcher RFC if justified—never crammed onto the 4×4 grid screen).
- **2-bar phrase-context mode (variations & fills):** items can play 1 read-only base groove bar leading into 1 editable 16-step variation/fill bar on the same 4×4 grid, looping back to bar 1 so turnaround fills resolve cleanly in ~4–6 seconds.
- **Spec:** RFC-001 (plus at most one lightweight feel-matcher RFC if Phase 1 proves existing blocks aren't enough for BPM/swing estimation), written and approved by agents.

## 7. Audio (v1)

- **Lookahead clock:** a ~25 ms timer schedules events ~100 ms ahead on `AudioContext.currentTime`. Swing and velocity are computed on audio time. The playhead is a rAF loop that reads scheduled step times and toggles CSS classes outside React.
- **Synthesis only:** core 808-style `kick`, `snare`, `hat` and `clap` plus at most 2–3 Phase 1 RFC-approved pure-synth voices (total palette ≤ 7 voices, e.g. `open_hat`, `shaker`/`rim`, `tom`) from oscillators, noise and envelopes so open-hat lifts, Latin/cumbia offbeats and turnaround fills read clearly with zero external samples or dependencies (while individual sequencer steps cap active tracks at ≤ 4).
  - Velocity maps to gain plus filter/decay, so ghost notes sound duller as well as quieter.
  - Supports seamless 2-bar phrase playback (bar 1 context groove into bar 2 editable variation/fill) and clean audio-time BPM/swing updates.
  - Samples come later and only if playtests need them, with a recorded license source.
- **Lifecycle on Android Chrome:**
  - Create the context on the first tap, and call `resume()` inside every play handler.
  - When the page is hidden (`visibilitychange`), stop the transport and `suspend()`. Never auto-resume.
  - Treat any state other than `running` (including `interrupted`) as stopped. When playback restarts, re-anchor the next note to `currentTime + ε` so the scheduler doesn't fire a burst of catch-up notes.
  - Build noise buffers at `context.sampleRate`.
  - Hold a screen Wake Lock while playing.
  - No Bluetooth/device-change handling and no latency offset in v1.

## 8. Storage, backup and feedback

### Progress
- **IndexedDB (`idb`) stores:** progress (Leitner boxes, lesson completions, XP/hearts/streak, per-item attempts), the feedback outbox and settings.
- **Durability:**
  - Call `navigator.storage.persist()` on first launch.
  - 1-tap export/import of progress JSON through the Android share sheet.
  - Settings shows the last-export date, and the home screen nudges once a week.

### Feedback capture
Three entry points open one form:
1. **Share target:** take a normal Android screenshot, then Share → learn-hub. The manifest declares `share_target` (POST, image files), and the form opens with the image attached.
2. **Flag button on every step:** opens on the current lesson/step with context attached.
3. **Settings:** opens general feedback and feature requests outside a lesson (`source: "settings"`).

The form splits submissions into two kinds (`kind: "bug" | "feature"`, defaulting to `"bug"` for older payloads) with kind-specific tags:
- **Bug / issue:** `confusing`, `boring`, `too_easy`, `too_hard`, `answer_seems_wrong`, `sounds_bad`.
- **Feature / idea:** `new_feature`, `ux_improvement`, `course_idea`, `sandbox_tool`.

Each item auto-attaches `kind`, `source` (`flag_button` | `share_target` | `settings`), app version, route, last lesson/step ID, per-item attempt counts, viewport size, DPR and safe-area insets. A **"crop status bar" toggle, off by default,** keeps notification previews out of the public repo when enabled.

### Feedback transport
- **Offline outbox:** items queue in IndexedDB and upload when online.
- **Upload:** each item is committed through the GitHub contents API to `inbox/<date>-<id>/` (`feedback.json` + images) on the **`feedback` branch**.
  - Auth is a fine-grained PAT (contents: write, this repo only), entered once in Settings.
  - `main` is protected, so the phone's token can't push to the live app.
- **Status in the app:** each sent item shows as *sent*, then *shipped in vN* once a "what's new" entry lists its ID.

### What's new
- Every PR adds `changes/<slug>.yaml` with `date`, lowercase `summary`, `feedbackIds`, and optional `placeholders`. The build compiles these into `whats-new.json` and derives the build's `appVersion` from `package.json` `major.minor` plus the compiled change count so every deploy surfaces unread changes.
- The update prompt and the first launch after an update show the new entries, e.g. "you asked for bigger cells → done", so the owner knows what to try.

## 9. Agent workflow and merge policy

### Roles
- **curriculum-architect** (skill):
  - writes `blueprint.md`, lesson YAML and review pools from `PEDAGOGY_PLAYBOOK.md` and the block contract;
  - runs the compiler until clean;
  - when existing blocks can't teach a concept well, writes `rfcs/RFC-NNN-<block>.md` (pedagogical problem, portrait layout and touch ergonomics, props schema, grading modes, audio needs, dependencies, an example payload appendix) and holds back the units that depend on it.
- **app-engineer** (rules), for an approved RFC or a bug/UX issue:
  - updates the contract, implements the block or fix and adds unit tests;
  - adds a playground fixture (`#/dev/playground`) with throwaway data;
  - checks its own work with Playwright mobile-viewport screenshots.
- **Agents approve RFCs.** An implemented RFC unblocks the curriculum work that waits on it.
- **feedback-triage** (skill, Remote Agent, on demand or daily):
  - reads `roadmap/plan.yaml` from `main` before classifying any item;
  - reads the `feedback` branch inbox, splits `kind: "bug" | "feature"` (with `source: "flag_button" | "share_target" | "settings"`), archives handled items to `processed/`, decomposes bundled submissions before classification, and deduplicates against open and closed GitHub Issues;
  - applies a 3-way roadmap comparison:
    1. **already covered by planned future work** — files the issue labeled with its kind/domain + `covered-by-roadmap`, cites the exact roadmap item ID, phase, and session ID, and closes it immediately as not planned to avoid premature or duplicate work;
    2. **changes or extends planned work** — opens a `plan-update` issue capturing the planned-scope adjustment so triage does not spawn premature implementation tickets; agents fold it in inline during the relevant session or in a focused PR (pairing with `needs-you` only when an owner trade-off decision is required);
    3. **net-new actionable work** — estimates rough size (`S`/`M`/`L`), splits `L` work into independently verifiable `S`/`M` issues with explicit ordering (reserving `blocked` strictly for `dep-request` PRs), and opens actionable issues labeled `bug`, `widget-ux`, `content`, or `feature` (keeping legacy `idea` compatible), or `needs-you` with one question, a worked example, and a recommended answer;
  - links screenshots from `processed/`, writes crisp Orchestrator-ready handoffs, and maintains `blocked` issues whose `dep-request` PRs merged or closed.
- **Continuous process improvement (kaizen) & live roadmap maintenance:** `roadmap/plan.yaml` is the agent-maintained source of truth for phases, planned scope, session runbooks, and next steps (compiled by `npm run compile-roadmap` into `public/roadmap.json` and `src/generated/roadmap.json`).
  - **Safety invariants stay locked:** protected paths (`tests/smoke/**`, `playwright.config.ts`, `.github/**`, `.github/CODEOWNERS`), allowlist-only dependencies, `ids.ledger.json` progress safety, Zod contract conformance with green compilers/tests/Playwright, colorblind-safe portrait UX, and spoiler-free lesson content are non-negotiable on every PR.
  - **Mutable workflow machinery evolves inline (no two-PR `plan-update` gate):** skills (`.agents/skills/**`), `.agents/rules/**`, `scripts/workflows/*`, `PEDAGOGY_PLAYBOOK.md`, compiler sanity checks (`scripts/compile-*.ts`), `roadmap/plan.yaml`, blueprints, RFCs, and this architecture doc may be improved **inline in the same PR** whenever an agent completes a session, adjusts future scope, tightens a check, or finds a cleaner pattern.
  - **Optional `plan-update` issues:** open `plan-update` issues (for example, filed by `feedback-triage`) are folded directly into the relevant session PR or applied standalone when convenient—there is no hard pre-session stop gate. `needs-you` is reserved strictly for genuine owner product, creative, or dependency trade-offs.
  - **End-of-session kaizen habit:** before finalizing a PR, fix any small harness, skill, compiler-check, doc, or roadmap friction hit during the task inline in the same PR (keeping `npm run check` green), or file a focused `S`/`M` GitHub Issue if the improvement is larger or out of scope.
- **Execution agent assumption:** individual actionable GitHub Issues are scoped to one **Orchestrator (`Gemini Neon (High)` planner + `Gemini Helium (High)` executor)** session (`S`/`M`); anything larger (`L`) is split into independently verifiable PR-sized issues or routed to a roadmap/plan update.
- **PEDAGOGY_PLAYBOOK.md:** agents add rules distilled from feedback ("boring" and "confusing" patterns) or authoring/QA discoveries inline so every future course benefits.

### Owner conventions for agents
The owner's global prefs don't reach Remote Agents, so `AGENTS.md` and `.agents/rules/` carry a version adapted for agents working unattended. Laptop sessions load both layers, and the project's rules win.
- **Copied as-is:**
  - Colors: never red vs green alone. Blue/cyan = good, red = bad, yellow = warning, gray/white = neutral.
  - Lowercase UI labels.
  - The comments bar: only where a senior engineer would ask what they're reading; one line each.
  - Docs describe what's true now.
- **Translated:**
  - A creative choice that isn't written down (look, copy, names, layout) ships as a marked neutral placeholder and is listed in the PR's `changes/` entry. The owner corrects it through feedback.
  - Reserve `needs-you` issues strictly for genuine owner product, creative, or dependency trade-offs, with one question, a worked example, and a recommended answer.
  - **Design-first prototypes:** when a UX change merits side-by-side owner pick before touching `src/app/`, ship standalone zero-dependency HTML pages and `previews/*.png` under `public/prototypes/<slug>/` (excluded from Workbox precache and `navigateFallback` in `vite.config.ts` and served live on GitHub Pages at `https://finitezombie.github.io/learn-hub/prototypes/<slug>/index.html`), reference the issue with `Refs #<N>`, post one review comment per option (`<!-- agent:<role> -->`), and add `needs-you`.
- **Dependencies are allowlist only:** `react`, `zod`, `idb`, `vite`, `vite-plugin-pwa`, `yaml`, `@playwright/test`. Anything else, dev-only included, goes through a dependency request (below), and the work that depends on it waits for the owner's answer.

### Dependency requests
- **The request is a PR** that only adds the package to `.github/dependency-allowlist.json`, labeled `dep-request`. The description covers:
  - what it is and why it's needed;
  - its size and its own dependencies;
  - its license;
  - the dependency-free alternative and its cost.

  CODEOWNERS requires owner review on `.github/dependency-allowlist.json`. Because Remote Agents authenticate as `@FiniteZombie` via GitHub OAuth (and GitHub disables self-review requests/approvals on self-authored PRs), the agent `@FiniteZombie`-mentions the owner in the PR body to trigger a notification; merging via admin bypass approves it, and closing it denies it. Closed `dep-request` PRs are the record of denials, and agents search them before asking again.
- **Ask at design time, not build time:**
  - Every RFC has a required `Dependencies` section ("none" is a valid answer).
  - The agent that approves an RFC opens its `dep-request` PRs immediately and labels the implementation issue `blocked`, linking them.
  - When curriculum-architect plans a new course, it writes all that course's RFCs up front, so the course's dependency requests arrive together.
- **A need found mid-build:** the agent stops that work, opens the request PR, labels the issue `blocked` and picks up other work. CI's allowlist check catches any agent that forgets.
- **Unblocking:** the daily triage run removes `blocked` from open issues whose request merged. On a denial, the agent builds the feature without the dependency if feasible; otherwise it closes the issue with a note.

### Where work runs
- **Remote Agents**, triggered from the phone or on a schedule: triage, curriculum, and app updates (blocks, fixes, UX changes) that can be checked in CI.
- **Laptop sessions:** audio feel, touch feel on the phone over LAN, and anything CI can't judge.

### Merge policy
**Every agent PR auto-merges when CI is green.**

### Guardrails
- **CI** runs typecheck, unit tests, the curriculum/changes/roadmap compilers and the smoke tests, requires a `changes/` entry and fails if `package.json` adds a dependency outside the allowlist. The allowlist lives in `.github/dependency-allowlist.json`, so the CODEOWNERS rule below covers it and agents can't widen it themselves.
- **Data & UX invariants:** `ids.ledger.json` protects stored learner progress across renames and retirements, UI preserves colorblind-safe portrait ergonomics (`360–411 px`, zero overflow, `>= 48 px` targets), and PR descriptions, `changes/` summaries, and owner notes stay spoiler-free.
- **Protected smoke tests** (`tests/smoke/`, Playwright) check that:
  - the app boots offline from the service worker;
  - a lesson plays to completion;
  - the feedback form submits to a mocked GitHub API.
- **CODEOWNERS** assigns `tests/smoke/**`, `playwright.config.ts`, `.github/**` and `CODEOWNERS` itself to the owner, with code-owner review required. PRs touching these wait for the owner; nothing else does.
- **Rollback:** `deploy-pages.yml` tags each successful deploy. `rollback.yml` (`workflow_dispatch`, runnable from the GitHub phone app) redeploys the previous tag. The owner then reports the breakage through feedback, which still works on the rolled-back build.

## 10. Roadmap

Build the feedback loop first, then grow the app through it. Live phase/item status, planned scope, session runbooks, and copyable prompts live in `roadmap/plan.yaml` and render at `roadmap.html` on GitHub Pages (`docs/human-dev-plan.md` points there).

1. **Phase 0: the loop.**
   - **Repo and content:** single package, the contract with `markdown_callout`, `multiple_choice` and `audio_ab_compare`, the compiler with the ledger and sanity checks.
   - **CI and deploy:** CI with smoke tests, deploy, rollback, branch protection, auto-merge and CODEOWNERS.
   - **App shell:** a minimal installable offline PWA running one placeholder lesson.
   - **Feedback:** form, share target, outbox, `feedback` branch upload, `changes/` and "what's new".
   - **Agents:** `AGENTS.md`, `.agents/` rules and skills, and `environment.json`.
   - **Done when:**
     - the WebAPK opens in airplane mode;
     - a shared screenshot becomes a GitHub Issue through a Remote Agent triage run;
     - a Remote Agent PR fixing it auto-merges and appears in "what's new" on the phone.
2. **Phase 1:** Remote Agent researches pedagogy/domain and writes the drum sequencing blueprint (a focused 4–5 unit fundamentals-first arc, detailing Units 1–3 first) plus RFC-001 (and a lightweight tempo/swing feel-matcher RFC only if needed).
3. **Phase 2:** audio clock and approved synth voices (≤ 7 total), `step_sequencer_16` (≤ 4 active tracks per step, reference-clip transcription, and 2-bar phrase-context mode) + any approved feel-matcher block, Leitner reviews, unlocks, hearts/XP/streak, progress export.
4. **Phase 3:** drum Unit 1 goes live. Daily play; the feedback loop drives changes.
5. **Phase 4:** Music Theory Unit 1, once Phase 3 has run for a while. It tests block reuse and new RFCs (e.g. `piano_voicing_2oct`).
   - Staff notation is the first likely dependency request: a library such as VexFlow, or hand-drawn SVG. It comes up when the course's RFCs are written, before anything is built.
   - Phases 0–3 need nothing outside the allowlist.

## 11. Deferred

Separate OTA curriculum sync, Gist progress sync, code-based review generators, drum samples, Bluetooth latency offset, landscape layouts.

## Dependencies

- **Runtime:** `react`, `zod`, `idb`.
- **Build/dev:** `vite`, `vite-plugin-pwa` (Workbox), `yaml`, `@playwright/test` (CI and agent self-checks).
