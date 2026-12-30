---
name: feedback-triage
description: Process items from the feedback branch inbox into roadmap-aware, deduplicated GitHub Issues, move handled items to processed/, handle new owner comments on open issues, and unblock issues whose dep-request PRs merged or closed.
---

# feedback-triage

Runs on demand or on a daily schedule as a Remote Agent. Converts raw phone feedback on the unprotected `feedback` branch into roadmap-aware, deduplicated GitHub Issues.

## execution agent assumption

Any individual actionable issue produced by triage will be picked up by an **Orchestrator agent (`Gemini Neon (High)` planner + `Gemini Helium (High)` executor)**. Scope every actionable issue to **one Orchestrator session / one coherent PR** (`S` or `M`), never an open-ended epic (`L`). Write crisp, high-signal issue bodies that give the planner everything it needs—problem or request, rough size, diagnostics and screenshots, affected files/roadmap IDs, acceptance criteria, and whether the issue is code work vs `plan-update`—without micromanaging low-level tool steps.

**Sizing rubric:**
- **`S` (small):** localized bug fix, copy/content fix, single-component UX tweak, or focused doc/`plan-update` (~1–3 files, single clear verification check).
- **`M` (medium):** one coherent feature, multi-file fix, RFC, or cross-doc `plan-update` within one primary subsystem that fits cleanly in one PR and one CI pass.
- **`L` (too large — do not file as one issue):** bundled unrelated requests, multi-subsystem changes (e.g., new interactive block RFC + implementation + curriculum, or audio engine + UI + persistence), or sweeping multi-screen/multi-unit overhauls. Split into independently verifiable `S`/`M` issues—or route as a single `plan-update` if it expands multi-session roadmap scope.

## workflow

1. **Read roadmap context from `main` before classifying any item:**
   - Read `roadmap/plan.yaml` on `main` (for example `git show main:roadmap/plan.yaml` or reading the working tree file when on `main`).
   - Note current phase, `nextSessionId`, every item's `id`, `status`, `phase`, `sessionId`, and `scope`, and each session's `coversRoadmapIds`.
2. **Fetch `origin/feedback` safely (never check out `feedback` in the `main` working tree):**
   - `feedback` is an orphan branch with no `.gitignore`; checking it out in-place wipes `main` files and leaves `node_modules/` untracked.
   - Fetch explicitly (`git fetch origin feedback:refs/remotes/origin/feedback`), list pending folders under `inbox/<date>-<id>/` (`git ls-tree --name-only origin/feedback inbox/`), and read `feedback.json` via `git show origin/feedback:inbox/<date>-<id>/feedback.json`.
   - Incoming payloads carry `kind: "bug" | "feature"` (default to `"bug"` for older payloads omitting `kind`) and `source: "flag_button" | "share_target" | "settings"`.
3. **Ensure labels exist and deduplicate:**
   - Verify labels exist via `gh label list -R FiniteZombie/learn-hub` and create any missing label with `gh label create`:
     - `bug` — crashes, offline/SW issues, audio glitches, upload errors, broken behavior.
     - `feature` — new feature, capability, course, or sandbox-tool requests (preferred over legacy `idea`).
     - `content` — lesson/pool errors, confusing wording, wrong answers, pacing issues.
     - `widget-ux` — layout, overflow, touch target, or interaction ergonomics.
     - `plan-update` — updates to roadmap, architecture docs, blueprints, RFCs, or skills rather than premature app code.
     - `covered-by-roadmap` — already handled by a planned future item in `roadmap/plan.yaml`; filed for traceability and closed immediately.
     - `needs-you` — ambiguous item requiring an owner preference or decision.
     - `blocked` — waiting on an open `dep-request` PR.
     - `dep-request` — dependency allowlist request PR.
   - Keep `idea` legacy-compatible when encountered on older issues, but label new feature requests with `feature`.
   - Search both open and closed GitHub Issues for `feedback.id` (`fb-...`) so retries never re-file already-triaged items. Check existing open issues for matching problems and merge duplicates onto the existing issue with a comment linking the new feedback ID, kind, source, diagnostics, and screenshot. When a bundled or split feedback item partially matches an existing open issue, merge only the matching piece onto that issue via comment and file new issues for the remaining distinct pieces.
4. **Decompose bundled items, then compare each against `roadmap/plan.yaml` (3-way classification):**
   - If a single feedback submission bundles multiple distinct problems or requests, split it into separate candidate items **before** classifying so each piece routes independently (for example, one `covered-by-roadmap`, one `plan-update`, and one net-new `bug`/`feature`).
   - Classify each distinct item's kind/domain (`bug`, `feature`, `widget-ux`, or `content`) first, then route it into exactly one bucket:
     1. **Already covered by planned future work in `roadmap/plan.yaml`:**
        - Still create the GitHub Issue (with feedback ID, kind, source, diagnostics, and screenshots) labeled with its kind/domain label (`bug`, `feature`, `widget-ux`, or `content`) **plus `covered-by-roadmap`**.
        - Cite the exact `roadmap/plan.yaml` item ID, phase, and `sessionId` that handles it.
        - **Immediately close the issue:**
          ```bash
          gh issue close <N> -R FiniteZombie/learn-hub --reason "not planned" --comment "Covered by planned roadmap item <id> (<sessionId>). Closing to avoid premature or duplicate implementation."
          ```
     2. **Close to future work or changes/extends planned work:**
        - Do **not** open an implementation ticket.
        - Transform the feedback into a **`plan-update`** GitHub Issue (labeled `plan-update` plus `feature`, `bug`, or `content` as appropriate) explicitly scoped to updating `roadmap/plan.yaml`, `docs/personal_learning_engine_architecture_workflow_plan.md`, `curricula/*/blueprint.md`, or relevant RFCs/skills (and running `npm run compile-roadmap` if `roadmap/plan.yaml` changes)—**not** implementing app code prematurely.
        - State clearly which roadmap items and docs need updating and what should change.
        - Open `plan-update` issues can be folded directly into the relevant session PR or applied standalone when convenient (no hard pre-session stop gate); pair with `needs-you` (one question, worked example, recommended answer) strictly when a genuine owner product, creative, or dependency trade-off decision is required.
     3. **Net-new actionable work (bug, UX fix, content fix, or standalone feature independent of future roadmap work):**
        - Estimate rough size (`S` / `M` / `L`) for each distinct item:
          - **`S` or `M`:** open one actionable GitHub Issue labeled with its primary domain/kind label (`bug`, `widget-ux`, `content`, or `feature`), or `needs-you` if ambiguous/requiring an owner preference.
          - **`L`:** first check whether it actually represents multi-session roadmap scope; if so, route to bucket 2 as a `plan-update` rather than spawning unscheduled implementation tickets. Otherwise split it along natural, independently verifiable PR boundaries so each merged PR leaves `main` green (for example, RFC/contract → implementation → curriculum/content, or independent vertical slices).
          - If an `L` or ambiguous request hinges on an owner decision before knowing how to split, file a single `needs-you` issue instead of speculative child issues.
        - For `needs-you` issues, include **one question**, a **worked example**, and a **recommended answer**.
        - **Prototype-first UX requests:** if the owner asks to explore interactive design options before editing `src/app/`, do **not** add `needs-you` upfront (or builders will skip Stage 1). File a two-stage `feature` + `widget-ux` issue pointing Stage 1 to `.agents/skills/design-prototypes/SKILL.md`; Stage 1 adds `needs-you` after posting the prototypes.
5. **Archive to `processed/` on `feedback` first (so screenshot URLs are live before GitHub fetches them):**
   - Use an isolated temporary worktree so `main` stays untouched:
     ```bash
     git worktree add /tmp/feedback-wt -B feedback origin/feedback
     git -C /tmp/feedback-wt mv inbox/<date>-<id> processed/<date>-<id>
     git -C /tmp/feedback-wt commit -m "triage: archive <id>"
     git -C /tmp/feedback-wt pull --rebase origin feedback
     git -C /tmp/feedback-wt push origin feedback
     git worktree remove /tmp/feedback-wt
     ```
   - Never commit feedback payloads to `main`.
6. **Open, comment on, or close the GitHub Issue with full handoff context:**
   - Include feedback ID(s) so the fixing PR lists them in `changes/<slug>.yaml` `feedbackIds`.
   - Include `kind` (`bug` | `feature`), `source` (`flag_button` | `share_target` | `settings`), tags, and user note.
   - Include diagnostics from `feedback.json` (app version, route, lesson/step ID, `itemContentHash`, attempts, viewport, DPR, safe-area insets).
   - Link attached screenshots from `processed/` using `https://github.com/FiniteZombie/learn-hub/blob/feedback/processed/<date>-<id>/<filename>?raw=true`.
   - State the issue type (**code fix / feature** vs **`plan-update`** vs **`covered-by-roadmap`**), **rough size estimate** (`Size: S` or `Size: M`) with a one-line scope rationale, likely affected files and/or roadmap IDs, and concrete acceptance criteria tailored for an **Orchestrator (`Gemini Neon (High)` + `Gemini Helium (High)`)** agent.
   - **When splitting a feedback item into multiple issues:**
     - Include the originating `feedback.id` on **every** split issue so retry deduplication and `changes/<slug>.yaml` `feedbackIds` stay intact.
     - Create prerequisite issues first so dependent issues can state `Depends on #<N>` (or `Independent — safe to run in parallel`) and list sibling issues (`Split from feedback <id>: #...`).
     - Do **not** use the `blocked` label for issue-to-issue sequencing — `blocked` is reserved strictly for open `dep-request` PRs managed in step 7.
   - For `covered-by-roadmap` items, run the immediate `gh issue close` command from step 4 right after creating the issue.
   - **Stamp every comment posted by triage** with a trailing `<!-- agent:feedback-triage -->` line (including duplicate-merge, `dep-request` unblock, and comment-reply comments) so future runs never treat triage's own comments as owner comments (Remote Agents authenticate as `@FiniteZombie`).
7. **Maintain `blocked` issues (`dep-request` follow-up):**
   - Check open issues labeled `blocked` that link a `dep-request` PR (`gh pr view <PR> -R FiniteZombie/learn-hub --json state,mergedAt`).
   - If `mergedAt` is non-null, remove `blocked` (`gh issue edit <N> -R FiniteZombie/learn-hub --remove-label blocked`) and comment that the dependency merged and the issue is ready for implementation.
   - If `state` is `CLOSED` with `mergedAt == null` (denied), comment recording the denial and instructing an agent to build dependency-free if feasible (removing `blocked`), or close the issue with a short explanation.
8. **Process unhandled owner comments on open issues:**
   - Fetch open issues with comments: `gh issue list -R FiniteZombie/learn-hub --state open --json number,title,labels,comments --limit 50`.
   - Ignore comments containing `<!-- agent`. Look for open issues with one or more unmarked (owner) comments newer than the latest `<!-- agent` comment (or with no agent reply yet).
   - Handle each unhandled owner comment based on what it asks for, always ending the triage reply with `<!-- agent:feedback-triage -->` so the comment is marked processed and never re-triggered:
     1. **Answers a `needs-you` issue:** fold the owner's decision into the issue (update the body/acceptance criteria or summarize clearly), remove `needs-you` (`gh issue edit <N> -R FiniteZombie/learn-hub --remove-label needs-you`), or close/re-route if the owner declined it, and post a short confirmation comment.
        - For prototype-review issues (`public/prototypes/<slug>/`): if the owner picks an option or trait mix clearly, summarize the winning spec for a fresh single-agent Stage 2 Orchestrator session and remove `needs-you`. If the owner replies `"this one"` ambiguously without naming an option in a multi-option thread, ask one short clarifying question and keep `needs-you`. If the owner asks for another prototype pass before coding, note the requested revisions and remove `needs-you` so Stage 1b iterates and re-applies `needs-you`.
     2. **Asks a question:** inspect the repo/roadmap read-only and post a concise, concrete answer. Add `needs-you` only if the answer surfaces an open trade-off that should wait for the owner before code ships.
     3. **Expands scope to `L` or changes routing (e.g., to `plan-update` or a separate track):** re-label or split cleanly into independently verifiable `S`/`M` issues (avoid splitting a separate issue that edits the same small file when keeping it together stays `S`/`M`), and comment summarizing the update.
     4. **Small clarification or bounded scope nudge (e.g., auditing neighboring items in the same file while already editing it):** do not rewrite the issue body or split prematurely — leave it for the dev agent (which reads `--comments`) and post a brief one-line acknowledgement noting it stays scoped in the existing issue.
9. **Check for pedagogy patterns:** if multiple items repeat `"boring"`, `"confusing"`, `"too_easy"`, or `"too_hard"` causes, note the pattern for a concise update to `.agents/skills/curriculum-architect/PEDAGOGY_PLAYBOOK.md`.
