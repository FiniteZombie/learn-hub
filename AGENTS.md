# learn-hub agent guide

Personal, offline-first, Duolingo-style learning PWA for one user on an Android phone (Pixel 11 Pro portrait, 411×816 standalone WebAPK / 360–411 px CSS width). Full design lives in `docs/personal_learning_engine_architecture_workflow_plan.md`.

## working principle

- **Two equal goals:** daily drum-sequencing practice on the phone, and exercising an agentic ship-then-feedback workflow.
- **Ship first, then give feedback.** Guardrails (compiler, CI, allowlist, CODEOWNERS, rollback) replace up-front human review. Agents merge PRs automatically when CI is green.
- **Owner never reviews lesson content.** Correctness comes from `scripts/compile-curriculum.ts` and in-app feedback flags.
- **Continuous process improvement (kaizen):** separate non-negotiable safety invariants from mutable workflow machinery. When an agent hits friction or discovers a cleaner pattern in skills, workflow scripts, `PEDAGOGY_PLAYBOOK.md`, compiler sanity checks, `roadmap/plan.yaml`, or docs, improve them inline in the same PR rather than deferring to a separate gate PR.

## verification commands

```text
npm run check:allowlist     # verify package.json matches .github/dependency-allowlist.json
npm run compile-curriculum  # YAML curricula -> src/generated/course.json
npm run compile-changes     # changes/*.yaml -> src/generated/whats-new.json
npm run compile-roadmap     # roadmap/plan.yaml -> public/roadmap.json + src/generated/roadmap.json
npm run typecheck           # tsc --noEmit (strict, erasableSyntaxOnly)
npm run test                # node --test tests/unit
npm run build               # compile + vite build
npm run check               # allowlist + compile + typecheck + test
```

## safety invariants

Non-negotiable guardrails that every PR must satisfy:

- **Protected paths & CODEOWNERS:** `tests/smoke/**`, `playwright.config.ts`, `.github/**`, and `.github/CODEOWNERS` are owned by `@FiniteZombie` and require owner review. Do not modify them unless the task explicitly asks for a `dep-request` or protected-path change.
- **Dependency allowlist:** only packages in `.github/dependency-allowlist.json` may be installed. Need another package? Open a PR that only edits `.github/dependency-allowlist.json` labeled `dep-request`, covering purpose, size/transitive deps, license, and dependency-free alternative cost. Search closed `dep-request` PRs before re-requesting.
- **Progress safety (`ids.ledger.json`):** every shipped `conceptId` and `lessonId` lives in `curricula/ids.ledger.json`. Removals or renames must be recorded under `retired` or `renamed` (never silently deleted or reused) so stored user progress migrates safely on load.
- **Zod contract & green gates:** `src/contract/` Zod schemas are the source of truth with no block versioning (changing block props migrates every affected curriculum YAML in the same commit until `compile-curriculum` passes). Keep compilers (`compile-curriculum`, `compile-changes`, `compile-roadmap`), `typecheck`, unit tests, and Playwright checks green; keep single-package Node 24 strip-mode TypeScript rules (no workspaces, relative imports ending in `.ts`, `import type` for types, no `enum`, `namespace`, or parameter properties); and add `changes/<slug>.yaml` (`date` `YYYY-MM-DD`, recommended UTC ISO-8601 `timestamp` `YYYY-MM-DDTHH:MM:SSZ`, lowercase `summary`, `feedbackIds`, `placeholders`) on every PR.
- **Colorblind-safe portrait UX:** target Pixel 11 Pro portrait (`411×816`) and `360×800` narrow width with zero overflow and `>= 48 px` touch targets; never use red vs green alone (blue/cyan = good, red = bad, yellow = warning, gray/white = neutral, always paired with shape, size, or brightness).
- **Spoiler-free lesson content:** never reveal lesson answers, target step patterns, or solution strings in PR descriptions, `changes/*.yaml` summaries, or owner-facing status notes so the owner plays unspoiled.
- **Feedback branch isolation:** submitted feedback lives on the unprotected `feedback` branch (`inbox/`, `processed/`), never on `main`.

## mutable workflow machinery

`.agents/skills/**`, `.agents/rules/**`, `scripts/workflows/*`, `.agents/skills/curriculum-architect/PEDAGOGY_PLAYBOOK.md`, compiler sanity checks (`scripts/compile-*.ts`), `roadmap/plan.yaml`, and architecture docs (`docs/**`) are **mutable workflow machinery** meant to evolve through real use:

- **Inline roadmap & workflow evolution (no two-PR `plan-update` gate):** `roadmap/plan.yaml` (compiled via `npm run compile-roadmap` to `public/roadmap.json` and `src/generated/roadmap.json`) and workflow, skill, playbook, compiler-check, or doc files may be updated **inline in the same PR** whenever you complete a session, adjust future sessions or scope, tighten a sanity check, or find a cleaner pattern. Reserve `needs-you` issues strictly for real owner product, creative, or dependency trade-offs (one question, a worked example, and a recommended answer).
- **Optional `plan-update` issues:** `feedback-triage` may still file a `plan-update` issue when phone feedback alters future planned scope so triage does not spawn premature implementation tickets. When starting a related session, check open `plan-update` issues (`gh issue list -R FiniteZombie/learn-hub --label plan-update --state open`) and fold relevant unblocked items directly into that session's PR (or apply them standalone when convenient)—there is no mandatory zero-app-code stop gate.
- **Issues & feedback triage:** individual actionable issues are scoped to one **Orchestrator (`Gemini Neon (High)` planner + `Gemini Helium (High)` executor)** session (`S`/`M`); triage estimates rough size and splits bundled or `L` requests into independently verifiable issues (or routes roadmap-scale scope changes to `plan-update`). Phone feedback splits into `bug` and `feature` (`source`: `flag_button`, `share_target`, `settings`) and is triaged against `roadmap/plan.yaml` (`covered-by-roadmap` closed immediately, `plan-update` for changing planned work, or net-new actionable issue). Always read issues with `gh issue view <N> -R FiniteZombie/learn-hub --comments` (default `gh issue view` omits comment bodies), and stamp any agent-posted issue comment with `<!-- agent -->` (or `<!-- agent:<role> -->`) so triage can tell agent replies apart from owner comments since both authenticate as `@FiniteZombie`.
- **Batch issue runs (`/swarm`):** skip issues labeled `needs-you` or `blocked`, and never mix `dep-request` allowlist edits with app code. Ship **one PR per issue** (or one PR per shared-component cluster of overlapping issues), each with its own `changes/<slug>.yaml` (inline skill, doc, or roadmap kaizen relevant to that work is welcome in the same PR). When parallel workspaces run Playwright, pass a distinct `PLAYWRIGHT_PORT` per workspace so preview servers never collide on `4173`. If `workspace: "share"` lands multiple authors in the same directory in a remote VM, isolate extra authors in sibling git worktrees (`git worktree add ../<slug> -b <branch> origin/main`) and remove them once pushed. When multiple auto-merge PRs finish together and the first merges, run `gh pr update-branch <PR>` on the remaining PR(s) so required up-to-date CI checks pass.
- **Design-first UX prototypes:** for exploratory UI decisions awaiting owner pick, follow `.agents/skills/design-prototypes/SKILL.md` (`public/prototypes/<slug>/`, excluded from Workbox precache/fallback in `vite.config.ts`, Stage 1 `Refs #<N>` PR + per-option comments + `needs-you` before touching `src/app/`).

## end-of-session kaizen

- Before finalizing a PR, briefly note any friction hit in skills, workflow scripts, `PEDAGOGY_PLAYBOOK.md`, compiler checks, docs, or `roadmap/plan.yaml`.
- If the fix is small and relevant, patch the harness, skill, compiler check, doc, or roadmap **inline in the same PR** (keeping `npm run check` green and never touching protected paths).
- If the friction is larger or out of scope for the current PR, file a focused `S`/`M` GitHub Issue describing the concrete friction, root cause, and proposed fix.
- Escalate to `needs-you` only for real owner product, creative, or dependency trade-offs.

## owner conventions

- **Colorblind-safe states:** the owner is red/green colorblind. Never use red vs green alone to distinguish states. Use blue/cyan = good, red = bad, yellow = warning, gray/white = neutral, and always pair color with shape, size, or brightness.
- **Lowercase UI labels:** use lowercase for user-facing labels, headings, and button copy.
- **Visual hierarchy & purposeful flair:** space must be justified by utility—primary content and frequent interactions take the most room, never shrunk for gimmicky side decor. Keep one cohesive visual identity per surface (`learn-hub` uses an OLED cyberpunk synth-city vibe: Tron Legacy × ReBoot) and let glow, depth, and motion emphasize real state and hierarchy rather than stripping life out into flat boxes.
- **Comments bar:** add a one-line comment only where a senior engineer would ask what they are reading (non-obvious why, framework traps, invariants, `TODO`/`HACK`). No banners, restatements, or changelog narration.
- **Docs state what is true now:** rewrite passages directly; history lives in git and `changes/`.
- **Unwritten creative choices:** ship a neutral, clearly marked placeholder and list it under `placeholders:` in `changes/<slug>.yaml`.
- **Owner decisions:** reserve `needs-you` GitHub Issues strictly for real owner product, creative, or dependency trade-offs, each containing one question, a worked example, and a recommended answer.

## deeper rules and skills

- `.agents/rules/app-engineering.md` — blocks, mobile ergonomics, audio, storage, feedback, playground.
- `.agents/rules/schema-governance.md` — Zod contracts, ID ledger, content hashes, RFCs, `changes/`.
- `.agents/skills/curriculum-architect/SKILL.md` and `PEDAGOGY_PLAYBOOK.md` — authoring lessons, pools, and block RFCs.
- `.agents/skills/feedback-triage/SKILL.md` — triaging `feedback` branch `inbox/` into GitHub Issues.
- `.agents/skills/design-prototypes/SKILL.md` — building and reviewing side-by-side HTML UX prototypes under `public/prototypes/<slug>/` before live `src/app/` changes.
- `rfcs/TEMPLATE.md` — template for proposing new interactive block types.
- `docs/specs/` — owner-approved feature design specs (e.g. `docs/specs/lesson-map.md`).
