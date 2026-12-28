---
name: feedback-triage
description: Process items from the feedback branch inbox into deduplicated GitHub Issues, move handled items to processed/, and unblock issues whose dep-request PRs merged or closed.
---

# feedback-triage

Runs on demand or on a daily schedule as a Remote Agent. Converts raw phone feedback on the unprotected `feedback` branch into actionable, deduplicated GitHub Issues.

## workflow

1. **Read pending inbox items:** inspect `origin/feedback` under `inbox/<date>-<id>/`. Each folder contains `feedback.json` and optional cropped screenshot attachments.
2. **Deduplicate and classify:** check open GitHub Issues before creating new ones. Merge duplicate reports onto the existing issue with a comment linking the new feedback ID and diagnostics. For each distinct problem, open one issue labeled:
   - `content` — lesson/pool errors, confusing wording, wrong answers, pacing issues (route to `curriculum-architect`).
   - `widget-ux` — layout, overflow, touch target, or interaction ergonomics (route to `app-engineer`).
   - `bug` — crashes, offline/SW issues, audio glitches, upload errors (route to `app-engineer`).
   - `idea` — feature or course requests.
   - `needs-you` — anything ambiguous or requiring an owner preference/decision. Include **one question**, a **worked example**, and a **recommended answer**.
3. **Include full context in every issue:**
   - Feedback ID(s) so the fixing PR lists them in `changes/<slug>.yaml` `feedbackIds`.
   - Relevant diagnostics from `feedback.json` (app version, route, lesson/step ID, `itemContentHash`, attempts, viewport, DPR, safe-area insets).
   - Links to attached screenshots on the `feedback` branch (after moving to `processed/` so links stay valid).
4. **Archive processed items:** move each triaged folder from `inbox/<date>-<id>/` to `processed/<date>-<id>/` on the `feedback` branch and push. Never commit feedback payloads to `main`.
5. **Maintain `blocked` issues (`dep-request` follow-up):**
   - Check open issues labeled `blocked` that link a `dep-request` PR.
   - If the `dep-request` PR merged, remove `blocked` and reopen/queue the implementation issue.
   - If the `dep-request` PR was closed (denied), note the denial: instruct the agent to build dependency-free if feasible, or close the issue with a short explanation.
6. **Check for pedagogy patterns:** if multiple items repeat `"boring"`, `"confusing"`, `"too_easy"`, or `"too_hard"` causes, note the pattern for a concise update to `.agents/skills/curriculum-architect/PEDAGOGY_PLAYBOOK.md`.
