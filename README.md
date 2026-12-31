# learn-hub

Personal, offline-first, Duolingo-style learning PWA for daily drum-sequencing practice on Android (Pixel 11 Pro standalone WebAPK, 360–411 px CSS width).

## links

- **live app:** [https://finitezombie.github.io/learn-hub/](https://finitezombie.github.io/learn-hub/)
- **live dev playbook & q&a:** [https://finitezombie.github.io/learn-hub/playbook.html](https://finitezombie.github.io/learn-hub/playbook.html)
- **dev playbook source:** [`docs/dev-playbook.md`](docs/dev-playbook.md) (intake routing, model/command reference, prompt recipes, Q&A, and optional backlog)
- **architecture & workflow spec:** [`docs/personal_learning_engine_architecture_workflow_plan.md`](docs/personal_learning_engine_architecture_workflow_plan.md)
- **agent guide & invariants:** [`AGENTS.md`](AGENTS.md)

## dev commands

```sh
npm run check          # allowlist + compile (curriculum, changes) + typecheck + unit tests
npm run build          # compile + vite production build
npx playwright test    # smoke & e2e tests across pixel-11-pro and narrow-360 viewports
```
