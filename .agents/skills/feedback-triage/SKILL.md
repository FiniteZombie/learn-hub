---
name: feedback-triage
description: Process items from the feedback branch inbox into deduplicated, Orchestrator-sized GitHub Issues (actionable S/M issues or backlog/needs-you), move handled items to processed/, handle new owner comments on open issues, and unblock issues whose dep-request PRs merged or closed.
---

# feedback-triage

Runs on demand or on a daily schedule as a Remote Agent. Converts raw phone feedback on the unprotected `feedback` branch into deduplicated, right-sized GitHub Issues.

## execution agent assumption

Any individual actionable issue produced by triage will be picked up by an **Orchestrator agent (`Gemini Neon (High)` planner + `Gemini Helium (High)` executor)**. Scope every actionable issue to **one Orchestrator session / one coherent PR** (`S` or `M`), never an open-ended epic (`L`). Write crisp, high-signal issue bodies that give the planner everything it needs—problem or request, rough size, diagnostics and screenshots, likely affected files, and concrete acceptance criteria—without micromanaging low-level tool steps.

**Sizing rubric:**
- **`S` (small):** localized bug fix, copy/content fix, single-component UX tweak, or focused doc/playbook edit (~1–3 files, single clear verification check).
- **`M` (medium):** one coherent feature, multi-file fix, or RFC within one primary subsystem that fits cleanly in one PR and one CI pass.
- **`L` (too large — do not file as one actionable dev ticket):** bundled unrelated requests, multi-subsystem changes (e.g., new interactive block RFC + implementation + curriculum, or audio engine + UI + persistence), or sweeping multi-screen/new-course epics. Split actionable `L` work into independently verifiable `S`/`M` issues—or label unscheduled big ideas/future courses **`backlog`** so unattended `/swarm` dev runs skip them until the owner pulls them.

## workflow

1. **Fetch `origin/feedback` safely (never check out `feedback` in the `main` working tree):**
   - `feedback` is an orphan branch with no `.gitignore`; checking it out in-place wipes `main` files and leaves `node_modules/` untracked.
   - Fetch explicitly (`git fetch origin feedback:refs/remotes/origin/feedback`), list pending folders under `inbox/<date>-<id>/` (`git ls-tree --name-only origin/feedback inbox/`), and read `feedback.json` via `git show origin/feedback:inbox/<date>-<id>/feedback.json`.
   - Incoming payloads carry `kind: "bug" | "feature"` (default to `"bug"` for older payloads omitting `kind`) and `source: "flag_button" | "share_target" | "settings"`.
2. **Ensure labels exist and deduplicate:**
   - Verify labels exist via `gh label list -R FiniteZombie/learn-hub` and create any missing label with `gh label create`:
     - `bug` — crashes, offline/SW issues, audio glitches, upload errors, broken behavior.
     - `feature` — new feature, capability, course, or sandbox-tool requests (preferred over legacy `idea`).
     - `content` — lesson/pool errors, confusing wording, wrong answers, pacing issues.
     - `widget-ux` — layout, overflow, touch target, or interaction ergonomics.
     - `backlog` — unscheduled large epic, future-course idea, or nice-to-have parked until the owner decides to pull it (skipped by batch dev runs).
     - `needs-you` — ambiguous item or genuine product/creative/dependency trade-off requiring an owner decision.
     - `blocked` — waiting on an open `dep-request` PR.
     - `dep-request` — dependency allowlist request PR.
   - Keep `idea` legacy-compatible when encountered on older issues, but label new feature requests with `feature`.
   - Search both open and closed GitHub Issues for `feedback.id` (`fb-...`) so retries never re-file already-triaged items. Check existing open issues for matching problems and merge duplicates onto the existing issue with a comment linking the new feedback ID, kind, source, diagnostics, and screenshot. When a bundled or split feedback item partially matches an existing open issue, merge only the matching piece onto that issue via comment and file new issues for the remaining distinct pieces.
3. **Decompose bundled items and classify (steady-state routing):**
   - If a single feedback submission bundles multiple distinct problems or requests, split it into separate candidate items **before** classifying so each piece routes independently.
   - Classify each distinct item's kind/domain (`bug`, `feature`, `widget-ux`, or `content`) and rough size (`S` / `M` / `L`), then route cleanly:
     1. **Actionable `S` or `M` work:** open one actionable GitHub Issue labeled with its primary kind/domain label (`bug`, `widget-ux`, `content`, or `feature`), ready for Orchestrator or batch `/swarm` pickup.
     2. **Prototype-first UX requests:** if the owner asks to explore interactive design options before editing `src/app/`, do **not** add `needs-you` upfront (or builders will skip Stage 1). File a two-stage `feature` + `widget-ux` issue pointing Stage 1 to `.agents/skills/design-prototypes/SKILL.md`; Stage 1 adds `needs-you` after posting the live prototypes.
     3. **Large (`L`) or unscheduled epic / future-course ideas:**
        - If it is a clear multi-step change the owner wants now, split it along natural, independently verifiable PR boundaries (`S`/`M`) so each merged PR leaves `main` green (e.g., RFC/contract -> implementation -> curriculum/content).
        - If it is a big unscheduled idea, future course, or deferred capability (check `docs/dev-playbook.md` Backlog section for context), file a single issue labeled `feature` + **`backlog`** (skipped by batch dev runs until the owner removes `backlog` or pulls it into a session).
        - If splitting or acting hinges on an owner trade-off decision, file a single **`needs-you`** issue with **one question**, a **worked example**, and a **recommended answer**.
4. **Archive to `processed/` on `feedback` first (so screenshot URLs are live before GitHub fetches them):**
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
5. **Open or comment on the GitHub Issue with full handoff context:**
   - Include feedback ID(s) so the fixing PR lists them in `changes/<slug>.yaml` `feedbackIds`.
   - Include `kind` (`bug` | `feature`), `source` (`flag_button` | `share_target` | `settings`), tags, and user note.
   - Include diagnostics from `feedback.json` (app version, route, lesson/step ID, `itemContentHash`, attempts, viewport, DPR, safe-area insets).
   - Link attached screenshots from `processed/` using `https://github.com/FiniteZombie/learn-hub/blob/feedback/processed/<date>-<id>/<filename>?raw=true`.
   - State the **rough size estimate** (`Size: S`, `Size: M`, or `Size: L (backlog)`) with a one-line scope rationale, likely affected files, and concrete acceptance criteria tailored for an **Orchestrator (`Gemini Neon (High)` + `Gemini Helium (High)`)** agent.
   - **When splitting a feedback item into multiple issues:**
     - Include the originating `feedback.id` on **every** split issue so retry deduplication and `changes/<slug>.yaml` `feedbackIds` stay intact.
     - Create prerequisite issues first so dependent issues can state `Depends on #<N>` (or `Independent — safe to run in parallel`) and list sibling issues (`Split from feedback <id>: #...`).
     - Do **not** use the `blocked` label for issue-to-issue sequencing — `blocked` is reserved strictly for open `dep-request` PRs managed in step 6.
   - **Stamp every comment posted by triage** with a trailing `<!-- agent:feedback-triage -->` line (including duplicate-merge, `dep-request` unblock, and comment-reply comments) so future runs never treat triage's own comments as owner comments (Remote Agents authenticate as `@FiniteZombie`).
6. **Maintain `blocked` issues (`dep-request` follow-up):**
   - Check open issues labeled `blocked` that link a `dep-request` PR (`gh pr view <PR> -R FiniteZombie/learn-hub --json state,mergedAt`).
   - If `mergedAt` is non-null, remove `blocked` (`gh issue edit <N> -R FiniteZombie/learn-hub --remove-label blocked`) and comment that the dependency merged and the issue is ready for implementation.
   - If `state` is `CLOSED` with `mergedAt == null` (denied), comment recording the denial and instructing an agent to build dependency-free if feasible (removing `blocked`), or close the issue with a short explanation.
7. **Process unhandled owner comments on open issues:**
   - Fetch open issues with comments: `gh issue list -R FiniteZombie/learn-hub --state open --json number,title,labels,comments --limit 50`.
   - Ignore comments containing `<!-- agent`. Look for open issues with one or more unmarked (owner) comments newer than the latest `<!-- agent` comment (or with no agent reply yet).
   - Handle each unhandled owner comment based on what it asks for, always ending the triage reply with `<!-- agent:feedback-triage -->` so the comment is marked processed and never re-triggered:
     1. **Answers a `needs-you` issue:** fold the owner's decision into the issue (update the body/acceptance criteria or summarize clearly), remove `needs-you` (`gh issue edit <N> -R FiniteZombie/learn-hub --remove-label needs-you`), or close/re-route if the owner declined it, and post a short confirmation comment.
        - For prototype-review issues (`public/prototypes/<slug>/`): if the owner picks an option or trait mix clearly, summarize the winning spec for a fresh single-agent Stage 2 Orchestrator session and remove `needs-you`. If the owner replies `"this one"` ambiguously without naming an option in a multi-option thread, ask one short clarifying question and keep `needs-you`. If the owner asks for another prototype pass before coding, note the requested revisions and remove `needs-you` so Stage 1b iterates and re-applies `needs-you`.
     2. **Promotes a `backlog` issue:** if the owner asks to pull a `backlog` issue into active work, remove `backlog` (splitting into `S`/`M` issues if `L`) and confirm in a comment.
     3. **Asks a question:** inspect the repo read-only and post a concise, concrete answer. Add `needs-you` only if the answer surfaces an open trade-off that should wait for the owner before code ships.
     4. **Expands scope to `L` or changes routing:** re-label (`backlog` if unscheduled) or split cleanly into independently verifiable `S`/`M` issues (avoid splitting a separate issue that edits the same small file when keeping it together stays `S`/`M`), and comment summarizing the update.
     5. **Small clarification or bounded scope nudge (e.g., auditing neighboring items in the same file while already editing it):** do not rewrite the issue body or split prematurely — leave it for the dev agent (which reads `--comments`) and post a brief one-line acknowledgement noting it stays scoped in the existing issue.
8. **Check for pedagogy patterns:** if multiple items repeat `"boring"`, `"confusing"`, `"too_easy"`, or `"too_hard"` causes, note the pattern for a concise update to `.agents/skills/curriculum-architect/PEDAGOGY_PLAYBOOK.md`.
