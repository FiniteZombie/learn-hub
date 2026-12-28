# learn-hub: human dev plan

The roadmap, session prompts, one-time setup checklist, operating rules, and Phase 4 templates live in one structured source of truth instead of duplicated markdown:

- **Human viewer (desktop & phone):** [learn-hub roadmap](https://finitezombie.github.io/learn-hub/roadmap.html) (served by GitHub Pages, or locally via `npm run dev` / `npm run preview` at `/roadmap.html`).
- **Source of truth (YAML):** [`roadmap/plan.yaml`](../roadmap/plan.yaml)
- **Schema contract:** [`src/contract/roadmap.ts`](../src/contract/roadmap.ts)
- **Compiler & outputs:** `npm run compile-roadmap` validates `roadmap/plan.yaml` (Zod schema + referential integrity) and emits formatted JSON to `public/roadmap.json` and `src/generated/roadmap.json`. `npm run compile` and `npm run check` run it automatically.
- **Architecture & requirements spec:** [`docs/personal_learning_engine_architecture_workflow_plan.md`](personal_learning_engine_architecture_workflow_plan.md)

## updating the roadmap

1. Edit [`roadmap/plan.yaml`](../roadmap/plan.yaml).
2. Run `npm run compile-roadmap` (or `npm run check`) to validate and regenerate both JSON outputs.
3. Commit `roadmap/plan.yaml` and `public/roadmap.json` together with a `changes/<slug>.yaml` entry (`src/generated/` is gitignored and rebuilt by `npm run compile-roadmap`).

## spoiler reminder

Never read `curricula/<course>/lessons/`, `curricula/<course>/pools/`, or `curricula/<course>/research/` so exercises stay unspoiled before you play them.
