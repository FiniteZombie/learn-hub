---
name: curriculum-architect
description: Author and validate course blueprints, lesson YAML files, review pools, and block RFCs for learn-hub using src/contract/ and PEDAGOGY_PLAYBOOK.md.
---

# curriculum-architect

Authors modular, compiler-verified curriculum data under `curricula/<course>/` and proposes new interactive block RFCs under `rfcs/` when existing blocks cannot teach a concept well.

## inputs to read first

1. `docs/personal_learning_engine_architecture_workflow_plan.md` (Section 1 course learning goals and Sections 4–7 constraints).
2. `src/contract/blocks.ts`, `src/contract/pattern.ts`, and `src/contract/curriculum.ts` (read `.describe()` notes directly).
3. `.agents/skills/curriculum-architect/PEDAGOGY_PLAYBOOK.md`.
4. `curricula/ids.ledger.json` and the target course's `blueprint.md` and `course.yaml`.
5. Any relevant open or closed `rfcs/RFC-*.md` and `dep-request` PRs.

## workflow

1. **Plan the course/unit:** update `blueprint.md` (concept graph rationale) and `course.yaml` (concepts, units, ordered `lessonIds`). Keep every concept focused and independently reviewable.
2. **Escalate block gaps up front:** when a planned unit needs an interaction existing blocks cannot teach well, draft `rfcs/RFC-NNN-<block>.md` from `rfcs/TEMPLATE.md` for all missing blocks in that course together. Fill in the mandatory `Dependencies` section (`none` is valid). Hold back only the units that depend on unimplemented RFCs.
3. **Register IDs:** add new `conceptId` and `lessonId` entries to `curricula/ids.ledger.json`. Record any rename or retirement under `renamed` or `retired`; never silently remove an ID.
4. **Author lessons (`lessons/<lessonId>.yaml`):**
   - Stay within 3–7 minutes per lesson.
   - Declare `teaches:` and `uses:` honestly so unlocks reflect real prerequisites with zero cycles.
   - Apply sound-before-symbol pacing, short mobile-friendly copy, lowercase labels, and diagnostic distractor tags.
   - Write drum patterns as 16-step strings using `X`, `x`, `g`, `.`, and optional `|` beat separators.
5. **Author review pools (`pools/<conceptId>.yaml`):**
   - Create one pool per declared concept with 4–6 varied interactive items (smaller placeholders are fine only during Phase 0).
   - Provide `variation` ranges (`bpm`, `swing`, `kits` — note `DrumKitSchema` currently allows `['808']` only until additional synth kits are added) so spaced-repetition reviews test the concept rather than memorized shapes or tempos.
6. **Verify with compilers:** run `npm run compile-curriculum` and fix every schema, ID, cycle, ledger, or sanity error until it exits 0. Run `npm run test` when touching compiler or contract helpers.
7. **Ship cleanly:** add `changes/<slug>.yaml` summarizing the curriculum update and referencing any addressed `feedbackIds`.

## distilling feedback into the playbook

When triage issues flag repeated `"boring"`, `"confusing"`, `"too_easy"`, or `"too_hard"` patterns, add a concise, course-agnostic rule to `PEDAGOGY_PLAYBOOK.md` so future courses inherit the lesson.
