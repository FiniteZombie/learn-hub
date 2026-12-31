# music curriculum expansion roadmap

Strategy, locked scope boundaries, 5-course architecture, cross-course dependency model, and agentic execution plan for expanding `learn-hub` beyond `drum-sequencing` into full practical music theory and composition.

> **Scope of this spec:** defines *how* the music curriculum splits across courses, *which* invariants and cross-course dependencies govern it, and *how* upcoming sessions design and ship it. Individual course syllabi, research docs, block RFCs, and lesson YAML files are authored in dedicated follow-up sessions per `docs/dev-playbook.md` and `.agents/skills/curriculum-architect/SKILL.md`.

---

## 1. owner learning goals & musical profile

- **Primary outcome:** an internalized, intuitive music theory foundation supporting two real-world creative scenarios:
  1. **Casual live jams with friends:** finding the key by ear, hearing harmonic movement, and improvising bass, chords, or lead lines without freezing up.
  2. **Solo composition & full-track creation:** moving confidently beyond a fun 4-bar loop into complete, progressing tracks.
- **Instrument ecosystem (curriculum stays tool-agnostic):**
  - Primary creative tools: digital hardware / grooveboxes (**OP-1**, **Dirtywave M8**) and DAWs—every concept must transfer across hardware sequencers, trackers, and DAWs without tying lessons to one device's menu workflow.
  - Secondary live instruments: **synth keys**, **guitar**, and **bass**.
- **Starting strengths & priority gaps:**
  - *Existing comfort zone:* **bass & groove**; once the key and the 5th are known on an instrument, can mostly intuit a way around.
  - *Priority gaps to close:*
    1. **Functional ear training & keyboard tentpoles:** finding the tonic/key by ear, hearing intervals as scale degrees inside a key, and knowing the visual/structural tentpole notes for any key on a keyboard.
    2. **Chords & progressions:** moving beyond evenly spaced white-key triads into expressive voicings, voice leading, and vibe-setting progressions (without conservatory jazz bloat).
    3. **Melody & lead writing/improvisation:** bridging from bass/groove intuition into rhythmic motifs, chord-tone targeting, phrasing, and bass-vs-lead interplay.
    4. **Loop-to-track arrangement:** building tracks that progress across **pop/indie** AND looser/experimental structures (**experimental hip-hop, electronic, post-hardcore**).
- **Parallel study style:** courses are played roughly in parallel once early foundational concepts unlock sibling courses.

---

## 2. locked invariants & scope boundaries

Every future course, block RFC, and multi-course UX spec must obey these non-negotiable boundaries alongside `AGENTS.md` and `.agents/skills/curriculum-architect/PEDAGOGY_PLAYBOOK.md`:

| boundary | decision | rationale & off-phone bridge |
| :--- | :--- | :--- |
| **App strengths vs. weaknesses** | Scope strictly to **ear training, theory internalization, diagnostic listening, and step/symbolic construction**—never real-time tap-timing or live jam emulation. | Android touch + Bluetooth audio latency makes live timing grading unfair. Real-world muscle memory belongs on physical instruments. |
| **Notation system** | **Zero traditional sheet music** (no treble/bass staves, no clef reading, no `VexFlow` dependency). Use **100% keyboard geometry + scale-degree numbers (`1, b3, 5, b7`) + pitched step-grids**. | Transfers directly to OP-1, M8, synth keys, DAW piano rolls, and guitar/bass without wasting portrait screen height on unread notation. |
| **Ear training home** | **Merged into `keys-scales-and-ear`** (not an isolated interval-flashcard course), while every other course retains *sound-before-symbol* ear drills. | Real jam ears hear intervals against a tonal center/key, not as isolated 2-note trivia. |
| **Guitar / bass transfer** | **Skip interactive fretboard widgets.** Keep interactive blocks keyboard + grid based; include **1–2 line off-phone practice tips** inside callouts where helpful. | Avoids duplicating interaction widgets across instruments. Track a dedicated in-app **off-phone scale drill sheet** (for real-life guitar/bass/keys practice) in `docs/dev-playbook.md` backlog. |
| **Sample-based music** | **Cut from core scope** (no crate-digging, raw audio waveform slicing, or royalty-free audio libraries). | Protects offline PWA bundle size, deterministic grading, and zero-sample Web Audio philosophy. Rhythmic chop-cell logic already lives in `drum-sequencing` Unit 4 (`[A][B][C][D]` rearrangement); add brief OP-1/M8 resampling tips in Chords/Arrangement, and park an optional runtime-synthesized chop-flip mini-course in `backlog`. |
| **Audio engine** | **Pure Web Audio synthesis** (polyphonic keys/pad, punchy mono bass, crisp lead voice alongside existing 7 pure-synth drum voices), tuned for phone-speaker unmasking. | Zero external audio assets, instant offline boot, deterministic pitch/timbre variation for Leitner review pools. |
| **Portrait UX & grading** | `360×800` to `411×816` CSS px zero overflow, `>= 48 px` touch targets, colorblind-safe semantics (blue/cyan = good, red = bad, yellow = warning + shape/size/brightness), deterministic grading with clean 3-try reveal. | Inherited safety invariant from `AGENTS.md`. |

---

## 3. five-course split & wave plan

Each course follows the proven `drum-sequencing` scale (~3–5 units, ~12–22 lessons, 3–7 minutes each, ~1 primary new interactive block per course) so every lesson map stays focused and shippable.

| # | course id | wave | target size | core learning focus | primary interactive block(s) |
| :-: | :--- | :---: | :---: | :--- | :--- |
| 1 | `drum-sequencing` | **Live** *(U1–U5 shipped)* | 5 units · 22 lessons | 16-step grid, `X/x/g` dynamic pocket, 16th swing, `3+3+2` tresillo/clave, 2-bar call-and-response variations & fills, genre skeletons | `step_sequencer_16`, `feel_matcher` *(shipped)* |
| 2 | `keys-scales-and-ear` | **Wave 1** | ~5 units · 18–20 lessons | Tonic/key hunting by ear, `1` & `5` anchors, `3/b3` major/minor switch, functional scale degrees & intervals in key, visual black-key tentpole landmarks across non-C keys, Major / Natural Minor / Pentatonic / Dorian / Mixolydian | `piano_keyboard` *(1.5–2 oct portrait touch keyboard with drone/loop backing + `play target` vs `play mine`)* |
| 3 | `chords-and-progressions` | **Wave 1** | ~5 units · 18–20 lessons | Major/minor triads, `sus2`/`sus4` tension-release, power chords & slash bass movement, inversions & "lazy-hand" voice leading, `maj7`/`m7`/`7`/`add9` vibe extensions, progression gravity (`i–bVII–bVI`, `ii7–V7–Imaj7`, modal 2-chord vamps, pedal points, borrowed `iv`/`bVII` lifts) | reuses `piano_keyboard` + `chord_loop_builder` *(4-bar harmonic slot sequencer over locked drum+bass groove)* |
| 4 | `melody-and-lead` | **Wave 1** | ~4–5 units · 16–18 lessons | Groove-first 1–2 note rhythmic motifs & rests, chord-tone targeting (`1, 3, 5, 7`) + scale passing glue, pentatonic safety nets + 1 modal/blues spice note, 2-bar question/answer contour, bass-vs-lead register separation & pocket interlock | `melodic_sequencer` *(1–2 bar pitched step-grid / mini piano-roll over locked chord+drum loop, supporting Bar 1 call -> Bar 2 editable response)* |
| 5 | `loop-to-track-arrangement` | **Wave 2** | ~3–4 units · 12–15 lessons | Subtractive 4-stem loop carving (OP-1/M8 workflow), transitions (beat-4 dropouts, fills, harmonic re-rooting), compressed ~8–12 s section miniatures across **pop/indie**, **experimental hip-hop / beat-tape**, **electronic**, and **post-hardcore** dynamic/linear arcs | `arrangement_matrix` *(4-stem × 4-section mute/variant/transition matrix)* |

---

## 4. cross-course dependency & gating model

This section is the direct contract for both the **Multi-Course UX spec** (next session) and the **Wave 1 Blueprints**.

### gating rules
1. **Global concept mastery:** `ProgressStateSchema.concepts` (`src/contract/storage.ts`) and `curricula/ids.ledger.json` are already global across courses. A concept mastered to **Leitner Box >= 2** in Course A satisfies `uses:` in Course B automatically.
2. **Strict gating from Lesson 1:** sibling courses lock Lesson 1 strictly behind their prerequisite concepts (Box >= 2)—no synthetic orientation filler lessons. Fundamentals are nailed before building on them.
3. **Parallel-play invariant:** cross-course `uses:` edges point **only** to early foundational concepts (**Units 1–2**) of prerequisite courses—never Unit 5 capstones—so the learner unlocks parallel tracks naturally as soon as core foundations settle.
4. **Global interleaved daily reviews:** because concepts share one Leitner state, daily due reviews naturally interleave rhythm, ear/scales, chords, and melody *(exact UX presentation—e.g. unified home review queue vs. course filter—is decided in the Multi-Course UX session)*.

### cross-course unlock DAG (target handoff edges)

```text
drum-sequencing (live)                  keys-scales-and-ear (Wave 1)
  ├─ U1–U2: grid, syncopation, pocket     ├─ U1: tonic/5th ear, 3/b3 switch
  │    │                                  │    └─> unlocks chords-and-progressions (U1)
  │    │                                  │          └─ U1–U2: triads, voice leading, 4-bar loops
  ├─ U3: 2-bar phrasing, dropouts, fills  ├─ U2: pentatonic & scale-degree tentpoles
  │    │                                  │    │
  │    └───────────────┬──────────────────┴────┴─> unlocks melody-and-lead (U1)
  │                    │                             └─ U1–U2: motifs, chord tones, bass/lead pocket
  │                    └───────────────────────────────────┴─> unlocks loop-to-track-arrangement (Wave 2)
  └─ U4–U5: genre lenses                  └─ U3–U5: non-C keys, modes (Dorian/Mixolydian)
```

### architectural & UX requirements surfaced by this model
- **Compiler update (`scripts/compile-curriculum.ts`):** currently validates `lesson.uses` and cycle detection inside one course at a time. Before any cross-course `uses:` edge ships, update `compileCurriculum` to resolve `lesson.uses` and run cycle detection across the **global union of all courses' declared concepts** (while preserving duplicate-ID rejection across courses).
- **Multi-course UX requirements (inputs for `docs/specs/multi-course-ux.md`):**
  - Support **5 courses** cleanly (2 live initially once `keys-scales-and-ear` ships, scaling to 5, plus dimmed upcoming/locked courses before their prerequisite concepts reach Box 2).
  - Locked-lesson / locked-course cards must clearly show **cross-course blocking prerequisites** (e.g., which sibling course teaches the blocking concept, its current Box / review window, and a direct jump to that course/lesson or due review).
  - Decide Home screen layout for **parallel play** (course switcher/overview, active course memory, global vs. per-course due review queue, and sandbox switcher once pitched sandboxes exist).

---

## 5. agentic execution strategy (hybrid kaizen pipeline)

To get the strongest outcome from Antigravity's tools (`/grill-me`, `/plan`, `/swarm`, `/run-workflow`, `/boost`) while preserving `learn-hub`'s ship-then-feedback loop, execution uses a **Batch-the-Contract, Slice-the-Build** strategy:

### why batch Wave 1 research & blueprints/RFCs together
- All three Wave 1 courses (`keys-scales-and-ear`, `chords-and-progressions`, `melody-and-lead`) share **one pitched Web Audio synth engine**, **one scale-degree vocabulary** (`1, b3, 5, b7`), **one shared `piano_keyboard` widget** (single-note ear/scale input in Course 2 + multi-note voicing/inversion input in Course 3), and **cross-course `conceptId` handoff edges**.
- Batching Wave 1 Research (1 `/swarm` session) and Wave 1 Blueprints + Block RFCs (1 `/swarm` session) lets parallel workers collaborate in the same problem space so the synth bus, `piano_keyboard` props, and cross-course `conceptId`s are designed cleanly **once**, avoiding breaking schema migrations later.

### why build & author vertically course-by-course
- Shipping **Shared Pitched Synth + `piano_keyboard`** and **`keys-scales-and-ear` Units 1–2** first puts real pitched lessons on the Pixel 11 Pro immediately.
- Real phone playtesting on black/white touch-key ergonomics (`360–411 px`), pitched synth unmasking on phone speakers, and degree-number copy feeds directly back into `PEDAGOGY_PLAYBOOK.md`, `piano_keyboard`, and the synth bus **before** building `chord_loop_builder` / `melodic_sequencer` and authoring 35+ lessons for Courses 3 & 4.
- Focused per-block PRs and 1–2 unit `/run-workflow` passes stay well inside clean context limits for `Orchestrator` and `author-unit.py`.

### clean session roadmap

| phase | session | surface / model / command | primary deliverable |
| :---: | :--- | :--- | :--- |
| **1** | **Multi-Course UX Exploration (Prototypes-First)** | Remote or Laptop · `Gemini Neon (High)` · `/swarm` (`design-prototypes`) | Live mobile prototypes under `public/prototypes/multi-course-ux/` + `411×816` previews (no `src/app/` edits); optional visual-anchored `/grill-me` -> `docs/specs/multi-course-ux.md` after tapping live options if non-visual edge cases remain |
| **2** | **Multi-Course UX + Cross-Course Compiler** | Fresh chat · `Orchestrator` · `/plan` | Implement chosen prototype/spec in `src/app/` + global cross-course `uses:` validation in `scripts/compile-curriculum.ts` |
| **3** | **Wave 1 Shared Research** | Fresh chat · `Gemini Neon (High)` · `/swarm` | `docs/research/pitched-music-foundations.md` + per-course `research/` + pitched pedagogy rules in `PEDAGOGY_PLAYBOOK.md` |
| **4** | **Wave 1 Coordinated Blueprints & Block RFCs** | Fresh chat · `Gemini Neon (High)` · `/swarm` | `blueprint.md` for Courses 2–4 + unified `rfcs/RFC-003-piano-keyboard.md`, `RFC-004-chord-loop-builder.md`, `RFC-005-melodic-sequencer.md` |
| **5a** | **Build Shared Pitched Synth + `piano_keyboard`** | Fresh chat · `Orchestrator` · `/plan` *(or `Gemini Neon High` `/boost` for tricky Web Audio polyphony)* | Pitched synth engine + `piano_keyboard` block + playground fixture + mobile Playwright checks |
| **5b** | **Author `keys-scales-and-ear` Units 1–2 (then 3–5)** | Laptop `/run-workflow` (`author-unit.py`) or Remote `/swarm` · `Gemini Neon (High)` | Live Course 2 lessons & pools -> **playtest on phone -> fold Kaizen feedback into playbook/synth** |
| **6** | **Vertical Slice: `chords-and-progressions`** | Fresh `Orchestrator` `/plan` (`chord_loop_builder`) -> `author-unit.py` | Live Course 3 -> playtest & refine |
| **7** | **Vertical Slice: `melody-and-lead`** | Fresh `Orchestrator` `/plan` (`melodic_sequencer`) -> `author-unit.py` | Live Course 4 -> playtest & refine |
| **8** | **Wave 2: `loop-to-track-arrangement`** | Research + Blueprint/RFC (`/swarm`) -> `arrangement_matrix` (`/plan`) -> `author-unit.py` | Live Course 5 reusing all 4 synth voice families |

> Copy-paste prompts for kicking off each phase live in [`docs/dev-playbook.md`](../dev-playbook.md).

---

## 6. parked backlog items (non-blocking)

Tracked in `docs/dev-playbook.md` `## backlog` so unattended dev runs skip them until pulled:
- **Off-phone scale drill sheet (in-app practice guide):** lightweight reference/drills screen guiding real-life mechanical scale practice on guitar, bass, and synth keys (zero real-time audio grading or fretboard quiz block).
- **Optional runtime-synthesized sample-chop mini-course:** if desired later, synthesize a 2-bar chord/motif phrase into an in-memory Web Audio buffer at runtime (0 KB audio downloads, 100% royalty-free) sliced across choke-grouped pads for harmonic slice reordering and pitch-matching drills.
