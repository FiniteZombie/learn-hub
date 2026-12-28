---
name: feedback-triage
description: Process items from the feedback branch inbox into deduplicated GitHub Issues, move handled items to processed/, and unblock issues whose dep-request PRs merged or closed.
---

# feedback-triage

Runs on demand or on a daily schedule as a Remote Agent. Converts raw phone feedback on the unprotected `feedback` branch into actionable, deduplicated GitHub Issues.

## workflow

1. **Fetch `origin/feedback` safely (never check out `feedback` in the `main` working tree):**
   - `feedback` is an orphan branch with no `.gitignore`; checking it out in-place wipes `main` files and leaves `node_modules/` untracked.
   - Fetch explicitly (`git fetch origin feedback:refs/remotes/origin/feedback`), list pending folders under `inbox/<date>-<id>/` (`git ls-tree --name-only origin/feedback inbox/`), and read `feedback.json` via `git show origin/feedback:inbox/<date>-<id>/feedback.json`.
2. **Deduplicate and classify:**
   - Ensure labels `content`, `widget-ux`, `bug`, `idea`, `needs-you`, `blocked`, and `dep-request` exist (`gh label list -R FiniteZombie/learn-hub`; create any missing label via `gh label create`).
   - Search both open and closed GitHub Issues for `feedback.id` (`fb-...`) so retries never re-file already-triaged items. Check open issues for matching problems and merge duplicate reports onto the existing issue with a comment linking the new feedback ID, diagnostics, and screenshot.
   - Classify each distinct new problem under one primary label:
     - `content` — lesson/pool errors, confusing wording, wrong answers, pacing issues (route to `curriculum-architect`).
     - `widget-ux` — layout, overflow, touch target, or interaction ergonomics (route to `app-engineer`).
     - `bug` — crashes, offline/SW issues, audio glitches, upload errors (route to `app-engineer`).
     - `idea` — feature or course requests.
     - `needs-you` — anything ambiguous or requiring an owner preference/decision. Include **one question**, a **worked example**, and a **recommended answer**.
3. **Archive to `processed/` on `feedback` first (so screenshot URLs are live before GitHub fetches them):**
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
4. **Open or comment on the GitHub Issue with full context:**
   - Include feedback ID(s) so the fixing PR lists them in `changes/<slug>.yaml` `feedbackIds`.
   - Include diagnostics from `feedback.json` (app version, route, lesson/step ID, `itemContentHash`, attempts, viewport, DPR, safe-area insets).
   - Link attached screenshots from `processed/` using `https://github.com/FiniteZombie/learn-hub/blob/feedback/processed/<date>-<id>/<filename>?raw=true`.
5. **Maintain `blocked` issues (`dep-request` follow-up):**
   - Check open issues labeled `blocked` that link a `dep-request` PR (`gh pr view <PR> -R FiniteZombie/learn-hub --json state,mergedAt`).
   - If `mergedAt` is non-null, remove `blocked` (`gh issue edit <N> -R FiniteZombie/learn-hub --remove-label blocked`) and comment that the dependency merged and the issue is ready for implementation.
   - If `state` is `CLOSED` with `mergedAt == null` (denied), comment recording the denial and instructing an agent to build dependency-free if feasible (removing `blocked`), or close the issue with a short explanation.
6. **Check for pedagogy patterns:** if multiple items repeat `"boring"`, `"confusing"`, `"too_easy"`, or `"too_hard"` causes, note the pattern for a concise update to `.agents/skills/curriculum-architect/PEDAGOGY_PLAYBOOK.md`.
