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
- **Changes feed:** every PR adds `changes/<slug>.yaml` with `date`, lowercase `summary`, `feedbackIds`, and any temporary `placeholders`.
- **Structured roadmap:** `roadmap/plan.yaml` is the agent-maintained source of truth (rendered at `roadmap.html` on GitHub Pages). When a session completes or work changes the roadmap or owner workflow, update `roadmap/plan.yaml`, run `npm run compile-roadmap`, and state the owner's next step in your handoff.
- **Issues & feedback triage:** individual actionable issues are assumed to run on **Orchestrator (`Gemini Neon (High)` planner + `Gemini Helium (High)` executor)**. Phone feedback splits into `bug` and `feature` (`source`: `flag_button`, `share_target`, `settings`) and is triaged against `roadmap/plan.yaml` (`covered-by-roadmap` closed immediately, `plan-update` for changing planned work, or net-new actionable issue).
- **Protected paths:** `tests/smoke/**`, `.github/**`, and `.github/CODEOWNERS` are owned by `@FiniteZombie` and require owner review. Do not modify them unless the task explicitly asks for a `dep-request` or protected-path change.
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
