# learn-hub agent guide

Personal, offline-first, Duolingo-style learning PWA for one user on an Android phone (Pixel 11 Pro portrait, 411×816 standalone WebAPK / 360–411 px CSS width). Full design lives in `docs/personal_learning_engine_architecture_workflow_plan.md`.

## working principle

- **Two equal goals:** daily drum-sequencing practice on the phone, and exercising an agentic ship-then-feedback workflow.
- **Ship first, then give feedback.** Guardrails (compiler, CI, allowlist, CODEOWNERS, rollback) replace up-front human review. Agents merge PRs automatically when CI is green.
- **Owner never reviews lesson content.** Correctness comes from `scripts/compile-curriculum.ts` and in-app feedback flags.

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

## hard invariants

- **Single package:** no workspaces. Node 24 executes `.ts` scripts directly via strip mode: keep relative imports ending in `.ts`, use `import type` for types, and avoid `enum`, `namespace`, or parameter properties.
- **Dependency allowlist:** only packages in `.github/dependency-allowlist.json` may be installed. Need another package? Open a PR that only edits `.github/dependency-allowlist.json` labeled `dep-request`, covering purpose, size/transitive deps, license, and dependency-free alternative cost. Search closed `dep-request` PRs before re-requesting.
- **Contract-first, no block versioning:** `src/contract/` Zod schemas are the source of truth. Changing block props requires migrating every curriculum YAML file in the same commit until `compile-curriculum` passes.
- **ID ledger:** every shipped `conceptId` and `lessonId` lives in `curricula/ids.ledger.json`. Removals or renames must be recorded under `retired` or `renamed` so stored user progress migrates on load.
- **Changes feed:** every PR adds `changes/<slug>.yaml` with `date` (`YYYY-MM-DD`), optional/recommended UTC ISO-8601 `timestamp` (`YYYY-MM-DDTHH:MM:SSZ`, used for chronological sorting and local time display), lowercase `summary`, `feedbackIds`, and any temporary `placeholders`.
- **Structured roadmap (two-lane maintenance):** `roadmap/plan.yaml` is the agent-maintained source of truth (rendered at `roadmap.html` on GitHub Pages).
  - **Completion bookkeeping (inline):** only when completing a numbered roadmap session, mark that session and its covered `roadmapItems` `done`, record its PR number, advance `nextSessionId`, and run `npm run compile-roadmap` in that session's PR.
  - **Mid-flight plan discoveries (never mutate future sessions inline):** when any other work uncovers a needed change to future sessions, scope, specs, or owner workflow, file a GitHub Issue labeled `plan-update` (plus `needs-you` with one question, a worked example, and a recommended answer if an owner trade-off is required), citing affected `roadmap/plan.yaml` IDs and docs, then continue the current scoped task.
  - **Pre-session gate & applying `plan-update` issues:** open `plan-update` issues (without `needs-you`) take priority before starting the next roadmap session. Agents starting a roadmap session run `gh issue list -R FiniteZombie/learn-hub --label plan-update --state open` first and stop if any apply. Applying a `plan-update` issue updates all affected plan/doc/blueprint/RFC/session-prompt files together + `npm run compile-roadmap` + `changes/*.yaml` with zero app code, and states any change to the owner's next step.
- **Issues & feedback triage:** individual actionable issues are scoped to one **Orchestrator (`Gemini Neon (High)` planner + `Gemini Helium (High)` executor)** session (`S`/`M`); triage estimates rough size and splits bundled or `L` requests into independently verifiable issues (or routes roadmap-scale work to `plan-update`). Phone feedback splits into `bug` and `feature` (`source`: `flag_button`, `share_target`, `settings`) and is triaged against `roadmap/plan.yaml` (`covered-by-roadmap` closed immediately, `plan-update` for changing planned work, or net-new actionable issue). Always read issues with `gh issue view <N> -R FiniteZombie/learn-hub --comments` (default `gh issue view` omits comment bodies), and stamp any agent-posted issue comment with `<!-- agent -->` (or `<!-- agent:<role> -->`) so triage can tell agent replies apart from owner comments since both authenticate as `@FiniteZombie`.
- **Batch issue runs (`/swarm`):** skip issues labeled `needs-you` or `blocked`, and never mix `plan-update` or `dep-request` changes with app code. Ship **one PR per issue** (or one PR per shared-component cluster of overlapping issues), each with its own `changes/<slug>.yaml`. When parallel workspaces run Playwright, pass a distinct `PLAYWRIGHT_PORT` per workspace so preview servers never collide on `4173`.
- **Protected paths:** `tests/smoke/**`, `playwright.config.ts`, `.github/**`, and `.github/CODEOWNERS` are owned by `@FiniteZombie` and require owner review. Do not modify them unless the task explicitly asks for a `dep-request` or protected-path change.
- **Feedback branch:** submitted feedback lives on the unprotected `feedback` branch (`inbox/`, `processed/`), never on `main`.

## owner conventions

- **Colorblind-safe states:** the owner is red/green colorblind. Never use red vs green alone to distinguish states. Use blue/cyan = good, red = bad, yellow = warning, gray/white = neutral, and always pair color with shape, size, or brightness.
- **Lowercase UI labels:** use lowercase for user-facing labels, headings, and button copy.
- **Comments bar:** add a one-line comment only where a senior engineer would ask what they are reading (non-obvious why, framework traps, invariants, `TODO`/`HACK`). No banners, restatements, or changelog narration.
- **Docs state what is true now:** rewrite passages directly; history lives in git and `changes/`.
- **Unwritten creative choices:** ship a neutral, clearly marked placeholder and list it under `placeholders:` in `changes/<slug>.yaml`.
- **Owner decisions:** open a GitHub Issue labeled `needs-you` containing one question, a worked example, and a recommended answer.

## deeper rules and skills

- `.agents/rules/app-engineering.md` — blocks, mobile ergonomics, audio, storage, feedback, playground.
- `.agents/rules/schema-governance.md` — Zod contracts, ID ledger, content hashes, RFCs, `changes/`.
- `.agents/skills/curriculum-architect/SKILL.md` and `PEDAGOGY_PLAYBOOK.md` — authoring lessons, pools, and block RFCs.
- `.agents/skills/feedback-triage/SKILL.md` — triaging `feedback` branch `inbox/` into GitHub Issues.
- `rfcs/TEMPLATE.md` — template for proposing new interactive block types.
