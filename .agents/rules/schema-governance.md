# schema governance rules

Applies to `src/contract/`, `scripts/compile-*.ts`, `curricula/`, `roadmap/`, `changes/`, and `rfcs/`.

## single source of truth

- `src/contract/` defines every Zod schema for the course envelope, step patterns, interactive blocks, compiled outputs, progress/outbox/settings storage, feedback payloads, `changes/` entries, and `roadmap/plan.yaml` (`src/contract/roadmap.ts`).
- Export plain TypeScript types via `z.infer<>` and keep relative imports using explicit `.ts` extensions so Node 24 runs scripts natively without a build step.
- Include concise plain-English `.describe()` notes on every schema and block, stating what each block teaches well and when not to use it. Curriculum agents read these files directly.

## uniform block contract

- Every interactive block emits `{ passed, attempts, diagnosticTag? }`.
- **No block versioning:** when a block's props schema changes, migrate every affected YAML file under `curricula/` in the same commit. `scripts/compile-curriculum.ts` must fail until all files conform.
- **Step strings:** drum tracks use `X` (accent), `x` (normal), `g` (ghost), `.` (off), and optional `|` beat separators. After stripping `|`, every track string must be exactly 16 characters.

## id ledger and progress migrations

- `curricula/ids.ledger.json` records every `conceptId` and `lessonId` ever shipped (`concepts`, `lessons`, `renamed`, `retired`).
- Never silently delete or rename an active ID. Record renames under `renamed` (`oldId -> newId`) and intentional removals under `retired`.
- The app applies `ledger.renamed` to stored IndexedDB progress on load so learner history survives migrations.
- Never reuse a retired ID or a renamed-from ID.

## content hashes

- `scripts/compile-curriculum.ts` computes a deterministic SHA-256 `contentHash` for every lesson step and review pool item using canonical key-sorted JSON.
- Keep hashes free of timestamps or machine-specific paths.
- The learning engine clears `"answer seems wrong"` skips automatically when an item's compiled `contentHash` changes.

## compiler checks

**Hard safety invariants** every change to `src/contract/` or `curricula/` must preserve via green `npm run compile-curriculum`:
1. Schema conformance and matching filename stems (`lessons/<lessonId>.yaml`, `pools/<conceptId>.yaml`, no orphans), with no block versioning.
2. Globally unique course, unit, concept, lesson, and item IDs.
3. Declared/taught/used concept completeness and acyclic `uses:`/`teaches:` graph.
4. Review pool presence for every declared concept.
5. `ids.ledger.json` rename/retire enforcement so stored progress migrates safely.
6. Deterministic `contentHash` generation and spoiler-free summaries.

Every change to `src/contract/roadmap.ts` or `roadmap/plan.yaml` must keep `npm run compile-roadmap` (`scripts/compile-roadmap.ts`) green:
1. Schema conformance against `RoadmapPlanSchema` in `src/contract/roadmap.ts`.
2. Referential integrity: unique item and session IDs, valid `nextSessionId`, every `sessionId` and `coversRoadmapIds` reference resolves, and at most one session with `status: 'next'` matching `nextSessionId`.
3. Deterministic formatted output to both `public/roadmap.json` and `src/generated/roadmap.json`.

**Mutable sanity checks & workflow machinery (kaizen):** per-block sanity checks in `scripts/compile-curriculum.ts` (non-silent audio, valid `correctOptionId`, distinct A/B clips, ghost-note presence, swing/tempo/velocity focus checks, with unit tests), `scripts/workflows/*`, `PEDAGOGY_PLAYBOOK.md`, `.agents/skills/**`, `roadmap/plan.yaml`, and docs are mutable workflow machinery. Tighten or refine them **inline in the same PR** whenever a new defect pattern or cleaner workflow emerges—no separate zero-app-code `plan-update` PR gate required.

## rfcs and changes entries

- New interactive blocks require an RFC under `rfcs/RFC-NNN-<block>.md` based on `rfcs/TEMPLATE.md`, including a mandatory `Dependencies` section (`none` is valid).
- Approving agents open any needed `dep-request` PRs immediately at RFC approval time (keeping `dep-request` PRs allowlist-only) and label the implementation issue `blocked`.
- Every PR adds `changes/<slug>.yaml` validated by `npm run compile-changes` (`date`, optional/recommended ISO-8601 `timestamp` with explicit timezone such as UTC `YYYY-MM-DDTHH:MM:SSZ` for chronological sorting and local time display, lowercase `summary`, `feedbackIds`, `placeholders`). Keep `summary` spoiler-free—never reveal lesson answers or target step patterns.
- Roadmap, doc, RFC, and skill improvements discovered mid-task ship **inline in the same PR** (running `npm run compile-roadmap` whenever `roadmap/plan.yaml` changes). Reserve `needs-you` issues strictly for real owner product or dependency trade-offs.
