---
name: workflow-advisor
description: Audit live repo and deploy health and advise the owner on intake routing (in-app feedback/GitHub issues vs. Remote vs. Laptop sessions), model and thinking-level selection (Orchestrator vs. standalone Gemini Neon High), and slash-command workflows (/grill-me, /plan, /goal, /swarm, /run-workflow, /boost, /learn). Use when the owner asks what to work on next, how to structure upcoming sessions, which model or command to pick, or updates docs/dev-playbook.md.
---

# workflow-advisor

Advises the owner on `learn-hub` development workflows, model/command selection, optional backlog priorities, and live repo health without spoiling lesson content.

## 1. live status audit ("where are we at?")

Before recommending next steps, inspect live remote state rather than relying on an un-fetched local checkout:

1. `git fetch origin main --quiet && git log origin/main -n 10 --oneline`
2. `gh pr list -R FiniteZombie/learn-hub --state open` and `gh issue list -R FiniteZombie/learn-hub --state open`
3. `gh run list -R FiniteZombie/learn-hub -L 6` — check **both `CI` and `Deploy Pages`** on the latest `main` push (a green `CI` run with a failed `Deploy Pages` run means the latest merge is not live on the phone WebAPK yet).
4. `git fetch origin feedback --quiet && git ls-tree --name-only origin/feedback inbox/` — check for untriaged phone feedback.
5. Read `origin/main:docs/dev-playbook.md` for current workflow conventions and optional backlog items. Never read or quote lesson answers or target patterns from `curricula/*/lessons/` or `pools/`.

## 2. intake routing (3 lanes)

Route work to the lightest lane that matches how much steering the owner wants:

1. **Phone Flag / Screenshot Share / GitHub Issue (async, unattended):** bugs, content fixes, `S`/`M` polish, or async multi-option UI exploration via `.agents/skills/design-prototypes/SKILL.md` (Stage 1 `Refs #<N>` -> owner picks on issue -> Stage 2 fresh `Orchestrator`). Handled by scheduled 3:00 am triage or Settings -> Launch Antigravity Job.
2. **Remote Chat (`antigravity.google.com` or Mobile):**
   - Taste-driven interactive spec: `/grill-me` (`Gemini Neon High`) -> `docs/specs/<slug>.md` -> **fresh chat** `/plan` (`Orchestrator`) to implement.
   - Principled research-backed feature: `/goal` (`Orchestrator` or `Gemini Neon High`) to research, document rules in `PEDAGOGY_PLAYBOOK.md`/docs, implement, verify, and auto-merge.
   - On-demand inbox triage + small (1–2 PR) issue sweeps, research/RFCs, or phone-triggered single curriculum unit: `/swarm` (`Gemini Neon High`).
3. **Laptop Chat (`d:\Dev\Git\learn-hub`):**
   - Multi-PR parallel code sweeps (3+ independent PRs): `/swarm` (`Gemini Neon High`) using native `workspace: "share"`.
   - Single or multi-unit curriculum authoring: `/run-workflow` (`Gemini Neon High`) on `scripts/workflows/author-unit.py` (`{"course": "drum-sequencing", "units": [3, 4, 5]}`).
   - Live LAN phone audio/touch feel (`npx vite --host`) or `/boost` (`Gemini Neon High`) for deep Web Audio clock/lifecycle/concurrency knots.

## 3. model, effort & context hygiene rules

- **Default (`~85%` of runs):** `Orchestrator (Gemini Neon High + Gemini Helium High)` for `/plan` builds, Stage 2 prototype builds, `S`/`M` issue fixes, standard `/goal` runs, and single-session triage.
- **Standalone `Gemini Neon (High)` in 3 specific cases:**
  1. **Outer multi-agent harnesses (`/swarm`, `/run-workflow`)** — avoids nesting Orchestrator hand-offs inside a swarm coordinator or across 10+ curriculum subagents, and keeps musical 16-step groove authoring directly on `Neon`.
  2. **Pure creative `/grill-me` mockups & spec prose (no build/test loop)** — lets `Neon` author `generative_ui` HTML mockups and `docs/specs/*.md` directly without a planner->executor translation hop.
  3. **Dense Web Audio / timing / concurrency math (`/boost`)** — where every line of code edit is the hard reasoning step.
- **Effort (`High` vs. `Extra`) & `Carbon (High)`:** default to `Neon (High)` across `/swarm` and `/run-workflow` because child agents inherit model/effort; `Extra` and `Carbon` multiply latency and quota burn while `compile-curriculum`, blind critics, and Playwright enforce quality mechanically. Reserve `Extra` / `Carbon` for rare single-thread knots where `Neon (High)` stalled.
- **Fresh-chat split:** always separate exploratory divergence (`/grill-me` or Stage 1 `design-prototypes`) from implementation (`/plan` or Stage 2 `Orchestrator`) across two conversations.
