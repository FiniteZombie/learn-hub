# melody and lead: pedagogical research, progression & block needs

Research specification for Phase 4 `curricula/melody-and-lead/blueprint.md`, `rfcs/RFC-005-melodic-sequencer.md`, lesson YAML authoring, and Leitner review pools. Grounded in `docs/specs/music-curriculum-roadmap.md`, `AGENTS.md`, `.agents/skills/curriculum-architect/PEDAGOGY_PLAYBOOK.md`, and `src/contract/`.

---

## 1. learner starting point, scope boundaries & deterministic grading

### learner profile & groove-first bridge

By the time Lesson 1 unlocks, the learner holds **Leitner Box >= 2** on foundational rhythm (`drum-sequencing` U1–U2), functional ear & pentatonic tentpoles (`keys-scales-and-ear` U1–U2), and core triads/progressions (`chords-and-progressions` U1–U2). They already feel pocket on bass and drums—the priority gap is translating that rhythmic confidence into **memorable melodies, lead hooks, and un-frozen live jam improvisation**.

- **Why groove-first works here:** bass players already think in strong-beat anchors, rhythmic anticipations, and space. Instead of framing melody as classical four-part counterpoint or scalar up-and-down runs, this course treats **rhythm + silence as the hook skeleton**, **chord tones (`1, 3, 5, 7`) as landing pads**, and **scale/spice notes as weak-beat motion glue**.
- **Notation & input invariant:** 100% keyboard geometry + scale-degree numbers (`1, b3, 4, 5, b7, 1'`) + pitched step-grid (`melodic_sequencer`). Zero staves, clefs, VexFlow, interactive fretboard widgets, raw audio samples, or real-time tap-timing judgement.
- **Applied musical lenses (never rigid templates):**
  - *pop / indie:* singable 1–2 bar rhythmic hooks, pentatonic + major/minor chord-tone targets, open-question -> closed-answer phrasing, register lift above chords.
  - *electronic:* repeating 1-bar rhythmic motifs mutated across chord changes, offbeat synth plucks, hypnotic space-driven hooks over 4-on-floor or breakbeat grooves.
  - *experimental hip-hop:* swung 16th pocket interlock with bass and ghost snares, sparse 2–3 note motifs with wide rests, blues `b5` or Dorian `6` weak-beat color.
  - *post-hardcore:* urgent syncopated 2-bar tension (unresolved `b7`/`4`/`2` call -> driving tonic/5th or `b3` response), angular octave/5th leaps, upper-mid lead cutting cleanly above low pedal bass.

### solving the deterministic grading vs. melodic creativity tension

**Hard invariant:** never build open-ended rule/constraint grading DSLs (e.g. *"accept any melody with >= 30% rests that lands on a chord tone on beat 1"*). Constraint DSLs falsely reject valid musical choices (like an accented anticipation or intentional suspension) and destroy the **3-try answer reveal**, because there is no single canonical sound to play back and teach why an attempt failed.

Instead, the course internalizes transferable improvisation and composition mechanics through **five 100% deterministic drill archetypes**, each with one unambiguous target and a clean 3-try reveal:

| # | deterministic drill archetype | block(s) | what it grades deterministically | transferable improv/composition skill built |
| :-: | :--- | :--- | :--- | :--- |
| 1 | **contrastive taste & structural diagnosis** | `audio_ab_compare`, `multiple_choice` | single A/B clip or single diagnostic cause (one compositional variable isolated per pair) | internalizing *why* rests beat "note soup," why chord tones lock on strong beats, why open Bar 1 pulls into Bar 2, and why bass/lead separation clears mud |
| 2 | **locked-pitch rhythmic hook carving** | `melodic_sequencer` (`2–3` pitch rows) | exact step placement on constrained pitch rows (`1` & `5`, or `1` & `b3`) against `play target` | proving that syncopated rhythm and rests alone create memorable hooks without hunting across 12 chromatic notes |
| 3 | **locked-rhythm chord-tone targeting** | `melodic_sequencer` (`lockedRhythmSteps`) | exact pitch choice on pre-placed rhythmic slots (`judge: ['pitch']`) over a moving chord loop | isolating harmonic pitch targeting (`1, 3, 5, 7` on strong beats, passing/spice glue on weak beats) without overloading rhythm + pitch at once |
| 4 | **partial-scaffold melodic repair & completion** | `melodic_sequencer` (`starterNotes`, `lockedNotes`) | replacing one clashing strong-beat avoid tone, filling weak-beat passing/spice glue between locked chord tones, or matching sustain length (`judge: ['pitch', 'sustain']`) | hearing tension vs. release in context and fixing weak notes quickly in a DAW, tracker, or jam |
| 5 | **Bar 1 read-only call -> Bar 2 ear-matched response** | `melodic_sequencer` (`bar1Context`) | Bar 1 plays a locked melodic call; Bar 2 is graded deterministically against a canonical `play target` response (motif transposition, sequence/inversion, or closed tonic landing) | practicing the exact generative phrase engine—keep the rhythm, change the chord target or cadence ending—with zero grading ambiguity |

Free-form, ungraded melodic improvisation belongs in the **in-app sandbox** (where learners can jam over loops freely) and **off-phone hardware/instruments** (Section 5 bridges), never inside a fuzzy graded lesson step.

### honest scope boundaries (where the phone step-grid stops)

| technique outside `learn-hub` scope | why the pitched phone step-grid stops here | honest off-phone / hardware next step |
| :--- | :--- | :--- |
| **open-ended "grade my original melody" AI/rule critic** | violates deterministic 3-try reveal and rejects expressive exceptions | compose freely in the melodic sandbox, OP-1/M8, or DAW after mastering each mechanic |
| **pitch bends, vibrato, slides & microtonal blues inflections** | pure 12-TET quantized step-grid cells cannot grade continuous pitch-bend curves or finger vibrato | bend into `5` from `b5` or add vibrato on held chord tones on guitar, synth pitch-wheel, or M8 `P` (pitch-slide) table commands |
| **real-time live jam latency/timing judgement** | Android touch + Bluetooth audio latency makes live rhythmic grading unfair | practice live phrasing over a looper or with friends once motifs and chord targets are internalized by ear |
| **dense 32nd-note shred runs & multi-voice lead counterpoint** | `melodic_sequencer` is strictly monophonic (1 note/step) at 8th or 16th resolution for portrait ergonomics | layer dual harmony leads or fast arpeggio runs in a DAW/tracker once single-line hooks stand on their own |

---

## 2. pedagogical progression (5 units, 17 lessons, 4–7 min each)

Each lesson teaches exactly one `conceptId` (1-to-1 `lessonId` -> `conceptId` -> `pools/<conceptId>.yaml` with 4–6 varied review items) and runs **4–7 minutes** (5–8 steps). Every lesson follows `PEDAGOGY_PLAYBOOK.md`'s **sound-before-symbol** arc: contrastive listening (`audio_ab_compare`) -> crisp naming (`markdown_callout`) -> misconception diagnosis (`multiple_choice`) -> fading `melodic_sequencer` construction.

### unit overview

| unit id | title | focus | lessons | wave 2 unlock role |
| :--- | :--- | :--- | :---: | :--- |
| `unit-1-rhythmic-motifs-space` | rhythmic motifs, rests & contour | 1–2 note groove hooks, carving silence vs. "note soup," contour leaps & focal peaks | 3 | **U1 handoff** (`rhythmic-motif-hooks`, `melodic-rests-and-space`) |
| `unit-2-chord-tone-targeting` | chord-tone targeting & register pocket | `1, 3, 5` strong-beat landings, weak-beat passing/neighbor glue, tracking chord changes, bass/chord register clearance | 4 | **U2 handoff** (`chord-tone-targeting`, `lead-register-clearance`) |
| `unit-3-pentatonic-and-spice` | pentatonic safety nets & modal spice | minor/major pentatonic jam frame, blues `b5` & chromatic approaches, 1-note modal color (Dorian `6`, Mixolydian `b7`, leading `7`) | 3 | downstream parallel depth |
| `unit-4-call-response-phrasing` | 2-bar call-and-response phrasing | open vs. closed cadence endings, rhythmic reuse with pitch shift, sequence/inversion, `4&`/`4a` pickups & anticipations | 4 | downstream parallel depth |
| `unit-5-interlock-and-lenses` | bass-lead interlock & genre lenses | bass-vs-lead rhythmic hocketing, 4-genre lead adaptation (pop/indie, electronic, exp. hip-hop, post-hardcore), 2-bar ear-to-lead capstone | 3 | course capstone |

### incoming cross-course prerequisites & outgoing Wave 2 handoffs

**Strict Box >= 2 gating from Lesson 1** while preserving the **parallel-play invariant** (every incoming cross-course edge targets strictly early **Units 1–2/3** of prerequisite courses—never Unit 5 capstones):

- **Incoming from `drum-sequencing` (verified live IDs in `curricula/ids.ledger.json`):**
  - `kick-anticipation` *(Unit 2, Lesson 1 — transitively guarantees `quarter-note-pulse`, `backbeat-gravity`, `eighth-sixteenth-subdivisions`, `three-pass-transcription`)* -> gates `ml` Lesson 1 (`ml-u1-groove-first-motifs`).
  - `two-bar-variation` *(Unit 3, Lesson 1)* and `space-and-dropouts` *(Unit 3, Lesson 2)* -> gate `ml` Unit 4 (`ml-u4-open-vs-closed-endings`) and Unit 5 (`ml-u5-bass-lead-pocket-interlock`).
- **Incoming from `keys-scales-and-ear` *(aligned with Unit 2 handoffs in `curricula/keys-scales-and-ear/research/notes.md`)*:**
  - `minor-pentatonic-frame` and `major-scale-degree-gravity` *(Unit 2 — transitively guarantees Unit 1 `tonic-home-gravity`, `root-fifth-anchor`, `major-minor-third-switch`, `keyboard-black-key-landmarks`)* -> gate `ml` Lesson 1 (`ml-u1-groove-first-motifs`).
  - `major-pentatonic-frame` and `natural-minor-degree-gravity` *(Unit 2)* -> gate `ml` Unit 2 (`ml-u2-strong-beat-chord-tones`) and Unit 3 (`ml-u3-pentatonic-safety-net`).
  - **Parallel-play safeguard for Unit 3 (`ml-u3-modal-color-notes`):** do **not** add a blocking `uses:` edge on `keys-scales-and-ear` Unit 4 (`dorian-mode-color` / `mixolydian-mode-color`). `ml-u3-modal-color-notes` introduces Dorian `6`, Mixolydian `b7`, and leading-tone `7` directly as *one added spice note* onto the Unit 2 pentatonic frame, keeping parallel study unblocked.
- **Incoming from `chords-and-progressions` *(aligned with U1–U2 handoffs in `curricula/chords-and-progressions/research/notes.md`)*:**
  - `major-minor-triads` *(Unit 1)* -> gates `ml` Lesson 1 (`ml-u1-groove-first-motifs`) so Course 4's lock boundary is clear up front and Lesson 2.1 (`ml-u2-strong-beat-chord-tones`) has chord-tone fluency ready.
  - `lazy-hand-voice-leading` and `four-bar-harmonic-loops` *(Unit 2)* -> gate `ml` Unit 2 Lesson 3 (`ml-u2-following-chord-changes`).
- **Outgoing handoff concepts in Units 1–2 unlocking Wave 2 `loop-to-track-arrangement`:**
  - `rhythmic-motif-hooks` *(U1 L1)* — building a recognizable hook stem to mute/introduce across track sections.
  - `melodic-rests-and-space` *(U1 L2)* — controlling melodic density so arrangement sections breathe.
  - `chord-tone-targeting` *(U2 L1)* — locking lead hooks to harmonic progression changes.
  - `lead-register-clearance` *(U2 L4)* — separating lead register (`C4–A5`, melody sweet spot `C4–G5`) from mono `bass` (`E2–G3`) and poly `keys`/`pad` (`C3–G5` / `C3–E5`) so 4-stem arrangements stay unmasked on phone speakers.

### acyclic prerequisite DAG (`teaches` / `uses`)

```text
Incoming cross-course gates (Box >= 2, early U1-U3 only):
  [drums: kick-anticipation] + [keys: minor-pentatonic-frame, major-scale-degree-gravity] + [chords: major-minor-triads]
    │
    ▼
Unit 1 (unit-1-rhythmic-motifs-space)
  rhythmic-motif-hooks
    └─> melodic-rests-and-space
          └─> melodic-contour-shapes

Unit 2 (unit-2-chord-tone-targeting)
  chord-tone-targeting               uses: [melodic-rests-and-space, chords:major-minor-triads, keys:natural-minor-degree-gravity]
    ├─> passing-neighbor-glue        uses: [chord-tone-targeting, melodic-contour-shapes]
    │     └─> chord-change-guide-tones   uses: [passing-neighbor-glue, chords:lazy-hand-voice-leading, chords:four-bar-harmonic-loops]
    └─> lead-register-clearance      uses: [chord-tone-targeting]
          ══════════════════════════════════════════════════════════════════════
          ▲ U1-U2 handoff boundary -> unlocks Wave 2 `loop-to-track-arrangement`
          ══════════════════════════════════════════════════════════════════════

Unit 3 (unit-3-pentatonic-and-spice)
  pentatonic-improv-frame            uses: [chord-change-guide-tones, keys:major-pentatonic-frame]
    ├─> blues-chromatic-approach     uses: [pentatonic-improv-frame, passing-neighbor-glue]
    └─> modal-spice-targeting        uses: [pentatonic-improv-frame]

Unit 4 (unit-4-call-response-phrasing)
  open-closed-cadence-phrasing       uses: [chord-change-guide-tones, drums:two-bar-variation]
    ├─> rhythmic-motif-transposition uses: [open-closed-cadence-phrasing, rhythmic-motif-hooks]
    │     └─> melodic-sequence-inversion uses: [rhythmic-motif-transposition, melodic-contour-shapes]
    └─> melodic-pickup-anticipation  uses: [open-closed-cadence-phrasing, drums:kick-anticipation]

Unit 5 (unit-5-interlock-and-lenses)
  bass-lead-pocket-interlock         uses: [lead-register-clearance, melodic-pickup-anticipation, drums:space-and-dropouts]
  genre-lead-adaptation              uses: [bass-lead-pocket-interlock, modal-spice-targeting, rhythmic-motif-transposition]
  two-bar-lead-transcription         uses: [genre-lead-adaptation, blues-chromatic-approach, melodic-sequence-inversion]
```

### detailed unit-by-unit syllabus

#### unit 1 (`unit-1-rhythmic-motifs-space`): rhythmic motifs, rests & contour
*Unit goal: break the "scale-running" reflex immediately—prove that rhythm, silence, and simple shape make a hook before adding harmonic complexity.*

1. **`ml-u1-groove-first-motifs`** (`4 min`) — `teaches: [rhythmic-motif-hooks]`
   - **theory:** a strong syncopated 1–2 note rhythm (`1` & `5`, or `1` & `b3`) over a steady beat already reads as a hook; melodies ride the same `&` and `a` anticipations as kick drums.
   - **arc:** `audio_ab_compare` (square on-beat `1, 2, 3, 4` melody vs. syncopated `1, 1&, 2&, 4` hook using only `1` and `5`) -> `markdown_callout` -> `multiple_choice` (diagnose what makes Clip B sticky: syncopation + repetition, not pitch count) -> `melodic_sequencer` (`8th`, 2 rows `1, 5`, partial pre-fill -> blank ear-matched 2-note hook).
2. **`ml-u1-space-beats-note-soup`** (`5 min`) — `teaches: [melodic-rests-and-space]`
   - **theory:** continuous wall-to-wall notes ("note soup") erase phrasing and fatigue the ear; leaving 2–4 silent steps after a motif lets the hook land and exposes the snare/groove underneath.
   - **arc:** `audio_ab_compare` (8/8 packed 8th-note scalar run vs. 4-note motif with beats 3–4 breathing space) -> `markdown_callout` -> `multiple_choice` (diagnose why the busy lead feels less memorable) -> `melodic_sequencer` (`8th`, 3 rows `1, b3, 5`, subtractive edit: delete clutter notes from a packed starter bar to match the sparse target hook -> blank sparse 1-bar hook).
3. **`ml-u1-contour-and-leaps`** (`5 min`) — `teaches: [melodic-contour-shapes]`
   - **theory:** memorable lines pair one purposeful leap (4th, 5th, or octave) to a clear focal peak with stepwise motion back down (arch, ramp, pendulum), rather than flat meandering steps or random huge jumps.
   - **arc:** `audio_ab_compare` (aimless stepwise wobble vs. clean leap-to-peak + stepwise recovery) -> `markdown_callout` -> `multiple_choice` (classify contour shape: arch vs. rising ramp vs. flat wander) -> `melodic_sequencer` (`8th`, 5 rows `1, b3, 4, 5, 1'`, locked-rhythm pitch placement to match an arch peak -> blank 1-bar leap-and-step contour).

#### unit 2 (`unit-2-chord-tone-targeting`): chord-tone targeting & register pocket
*Unit goal: anchor melodies cleanly to moving chords and carve lead register space above bass/chords—completing the Wave 2 `loop-to-track-arrangement` handoff.*

4. **`ml-u2-strong-beat-chord-tones`** (`5 min`) — `teaches: [chord-tone-targeting]`
   - **theory:** beats `1` and `3` carry harmonic gravity; landing on the active chord's `1`, `3` (`b3`), or `5` locks the melody to the loop, whereas holding a non-chord avoid tone (`4` over major `I`, `b6` over minor `i`) creates an unintended rub.
   - **arc:** `audio_ab_compare` (beat-1 landing on chord tone `3` vs. clashing `4` over sustained `I` chord) -> `markdown_callout` (introduces `chordToneHints: 'full'` row highlight) -> `multiple_choice` (diagnose the strong-beat clash) -> `melodic_sequencer` (`8th`, 5 rows, `chordToneHints: 'full'`, repair 1 clashing beat-1/beat-3 note -> locked-rhythm chord-tone landing with `chordToneHints: 'tonic_only'`).
5. **`ml-u2-passing-and-neighbor-glue`** (`5 min`) — `teaches: [passing-neighbor-glue]`
   - **theory:** non-chord scale degrees (`2`, `4`, `6`, `b7`) sound smooth and musical when placed on weak subdivisions (`&`, `e`, `a`) bridging between two strong-beat chord tones (passing tone `1 -> 2 -> 3`, neighbor turn `5 -> 6 -> 5`).
   - **arc:** `audio_ab_compare` (blocky chord-tone-only outline vs. chord tones linked by weak-beat passing glue) -> `markdown_callout` -> `multiple_choice` (identify whether the weak-beat note is a passing bridge or neighbor turn) -> `melodic_sequencer` (`8th`, 6 rows, strong-beat chord tones locked -> fill weak-beat passing/neighbor glue by ear -> full 1-bar ear transcription).
6. **`ml-u2-following-chord-changes`** (`6 min`) — `teaches: [chord-change-guide-tones]`
   - **theory:** when a 2-bar loop shifts chords (e.g. `Am -> F` or `I -> V -> vi -> IV`), shifting a single note by 1–2 scale steps onto the new chord's `3`/`b3` or `7`/`b7` guide tone makes the melody "spell" the harmony effortlessly—without jumping randomly.
   - **arc:** `audio_ab_compare` (2-bar loop: static pitch frozen across `i -> bVI` vs. 1-step guide-tone shift onto new chord's `3`) -> `markdown_callout` -> `multiple_choice` (diagnose why Bar 2 lost lock when the lead stayed put) -> `melodic_sequencer` (`bar1Context` 2-bar mode, `8th`, 6 rows: Bar 1 locked over chord 1, edit Bar 2 to pivot smoothly onto chord 2's guide tone; fades `chordToneHints` from `'full'` to `'none'`).
7. **`ml-u2-register-and-pocket-clearance`** (`5 min`) — `teaches: [lead-register-clearance]`
   - **theory:** phone speakers and live bands crowd fast below `~300 Hz` (`C3–G3`); placing leads cleanly in `C4–G5` (above the bass + chord mid-low band) and letting a heavy beat-1 bass hit breathe before the lead enters gives instant mix clarity.
   - **arc:** `audio_ab_compare` (lead buried in `C3–G3` colliding with bass/chords vs. identical lead lifted to `C4–G4`) -> `markdown_callout` (introduces register zones & phone-speaker unmasking) -> `multiple_choice` (diagnose muddy low-register lead vs. clean octave lift) -> `melodic_sequencer` (`8th`, 5 rows in `C4–C5` over prominent low bass loop: build an off-beat `1&` / `2&` entry hook that clears beat-1 bass impact).

#### unit 3 (`unit-3-pentatonic-and-spice`): pentatonic safety nets & modal spice
*Unit goal: give the learner a fast, zero-freeze live-jam vocabulary—5-note pentatonic frame plus one intentional tension/color note.*

8. **`ml-u3-pentatonic-safety-net`** (`5 min`) — `teaches: [pentatonic-improv-frame]`
   - **theory:** minor (`1, b3, 4, 5, b7`) and major (`1, 2, 3, 5, 6`) pentatonic remove the half-step avoid clashes, making all 5 notes usable across an entire diatonic progression so live attention stays on groove and phrasing. Introduces held note sustain (`allowSustain: true`, 2-step hold via long-press).
   - **arc:** `audio_ab_compare` (stiff short-gate 8ths vs. expressive pentatonic hook holding the final target note for 2 steps) -> `markdown_callout` (introduces long-press duration popover `1/2/3/4` steps) -> `multiple_choice` (why pentatonic stays clash-free across `i–bVII–bVI`) -> `melodic_sequencer` (`8th`, 5 pentatonic rows, `judge: ['pitch', 'sustain']`: transcribe sustained pentatonic lead phrases over moving chords).
9. **`ml-u3-blues-and-chromatic-spice`** (`5 min`) — `teaches: [blues-chromatic-approach]`
   - **theory:** adding the `b5` blue note (or a weak-beat chromatic approach a half-step below `3`/`5`) injects instant grit—as long as it sits on a weak subdivision or resolves promptly into `5` or `4` rather than parking unresolved.
   - **arc:** `audio_ab_compare` (pure minor pentatonic vs. `b5 -> 4` blues turn; plus unresolved parked `b5` vs. crisp resolution) -> `markdown_callout` -> `multiple_choice` (diagnose unresolved `b5` parking vs. clean weak-beat slip) -> `melodic_sequencer` (`16th` or `8th`, 6 rows `1, b3, 4, b5, 5, b7`: place the `b5` passing spice note by ear and resolve cleanly).
10. **`ml-u3-modal-color-notes`** (`6 min`) — `teaches: [modal-spice-targeting]`
    - **theory:** adding just **one** scale degree outside the 5-note pentatonic flips the entire emotional color: **Dorian raised `6`** (bright funky/indie lift over `i–IV`), **Mixolydian `b7`** (relaxed rock/electronic groove over `I–bVII`), and **leading-tone `7`** (sharp pull into `1` on minor `V -> i` turnarounds).
    - **arc:** `audio_ab_compare` (minor pentatonic + Dorian `6` vs. dark `b6`; Mixolydian `b7` vs. major `7`) -> `markdown_callout` -> `multiple_choice` (identify which single spice degree produced the heard color shift) -> `melodic_sequencer` (6 rows = 5 pentatonic + 1 color degree: ear-match Dorian `6` highlight, then Mixolydian `b7` or leading-tone `7` turnaround).

#### unit 4 (`unit-4-call-response-phrasing`): 2-bar call-and-response phrasing
*Unit goal: turn 1-bar riffs into complete 2-bar musical sentences that breathe, develop, and resolve.*

11. **`ml-u4-open-vs-closed-endings`** (`5 min`) — `teaches: [open-closed-cadence-phrasing]`
    - **theory:** Bar 1 ("question") ends on an open, forward-leaning degree (`5`, `2`, `4`, or `b7`) so the ear expects a continuation; Bar 2 ("answer") lands home on tonic `1` (or stable chord `3`) to close the loop cleanly.
    - **arc:** `audio_ab_compare` (2-bar loop where Bar 1 over-resolves on `1` vs. Bar 1 hanging open on `5`/`2` -> Bar 2 closing on `1`) -> `markdown_callout` -> `multiple_choice` (diagnose whether a 2-bar clip feels prematurely stopped or left hanging) -> `melodic_sequencer` (`bar1Context` 2-bar mode: Bar 1 open call locked -> edit Bar 2 cadence ending to close cleanly on `1` by ear).
12. **`ml-u4-motif-reuse-pitch-shift`** (`5 min`) — `teaches: [rhythmic-motif-transposition]`
    - **theory:** the fastest way to write catchy 2-bar hooks is **same rhythm, new pitch**: repeat Bar 1's rhythmic fingerprint in Bar 2, shifted onto Bar 2's chord tones or lifted up a step/3rd for momentum.
    - **arc:** `audio_ab_compare` (Bar 2 inventing an unrelated rhythm vs. Bar 2 reusing Bar 1's exact rhythm shifted up to track chord 2) -> `markdown_callout` -> `multiple_choice` (identify what stayed fixed vs. what moved between Bar 1 and Bar 2) -> `melodic_sequencer` (`bar1Context`, Bar 2 starter pre-fills rhythm or starts blank: build the pitch-shifted rhythmic echo by ear).
13. **`ml-u4-sequence-and-inversion`** (`6 min`) — `teaches: [melodic-sequence-inversion]`
    - **theory:** two surgical ways to develop a 3–4 note cell without writing random notes: **diatonic sequence** (walk the exact contour up or down 1–2 scale steps) and **inversion** (flip an upward leap into a downward answer to balance the phrase).
    - **arc:** `audio_ab_compare` (rising sequence vs. inverted downward answer over identical Bar 1 call) -> `markdown_callout` -> `multiple_choice` (classify Bar 2 transformation: sequence up, sequence down, or contour flip) -> `melodic_sequencer` (`bar1Context`, `8th`, 6 rows: construct a descending step-sequence response, then an inverted contour answer matching `play target`).
14. **`ml-u4-pickups-and-anticipation`** (`5 min`) — `teaches: [melodic-pickup-anticipation]`
    - **theory:** starting a phrase early on `4&` or `4a` (pickup) or landing on Bar 2's chord tone an 8th/16th *before* the barline (harmonic anticipation) glues lead phrasing to syncopated drums and kills stiff "downbeat-1-only" stiffness.
    - **arc:** `audio_ab_compare` (square beat-1 entry vs. `4&` pickup + beat-`4&` chord-tone anticipation into Bar 2) -> `markdown_callout` -> `multiple_choice` (spot whether the phrase launches early on a pickup or waits for beat 1) -> `melodic_sequencer` (`16th` beat-paged mode, 5 rows: transcribe a pickup-driven hip-hop/indie hook with `4a`/`4&` entry and tied anticipation).

#### unit 5 (`unit-5-interlock-and-lenses`): bass-lead interlock & genre lenses
*Unit goal: integrate melody directly into a full groove—conversational bass/lead pocket across the owner's target genres.*

15. **`ml-u5-bass-lead-pocket-interlock`** (`6 min`) — `teaches: [bass-lead-pocket-interlock]`
    - **theory:** when bass and lead hit the exact same syncopated steps in lockstep, the groove gets heavy and static; **pocket hocketing** lets bass claim `1` and `2&` while the lead answers in the gaps (`1&–2`, `3&–4`)—and vice versa.
    - **arc:** `audio_ab_compare` (lead doubling bass rhythm step-for-step vs. conversational lead answering inside the bass rests) -> `markdown_callout` -> `multiple_choice` (diagnose lockstep bass-doubling vs. pocket hocketing) -> `melodic_sequencer` (`16th` or `8th`, read-only bass-onset markers shown in the compact header strip: transcribe a lead line that interlocks inside the bass gaps).
16. **`ml-u5-genre-lead-lenses`** (`6 min`) — `teaches: [genre-lead-adaptation]`
    - **theory:** one chord-tone + motif skeleton adapts cleanly across genres by changing **density, swing, sustain, and leap size**: *pop/indie* (singable arch + clean `3`/`5` landings), *electronic* (staccato offbeat 16th/8th plucks with hypnotic motif repetition), *experimental hip-hop* (swung 16th sparse fragments + `b5`/Dorian spice answering bass), *post-hardcore* (urgent syncopated `1`/`5`/`b7`/`1'` leaps with open tension).
    - **arc:** `audio_ab_compare` (same `i–bVII` loop dressed as electronic offbeat pluck vs. swung hip-hop sparse motif) -> `multiple_choice` (match stylistic lever—swing/rests/leap contour—to heard lens) -> `melodic_sequencer` (transform a straight pop/indie motif into an electronic offbeat pluck, then transcribe a post-hardcore octave-leap Bar 2 response).
17. **`ml-u5-ear-to-lead-capstone`** (`7 min`) — `teaches: [two-bar-lead-transcription]`
    - **course capstone:** unseen 2-bar ear-to-grid lead transcription and Bar 1 call -> Bar 2 response over full drums + bass + chords with `chordToneHints: 'none'`, `judge: ['pitch', 'sustain']`, combining chord-tone targeting, 1 modal/blues spice note, cadence closure, and bass-lead interlock.
    - **arc:** 2 rapid `multiple_choice` / `audio_ab_compare` structural ear diagnoses (identifying open/closed cadence + spice note in an unseen 2-bar groove) -> 2 `melodic_sequencer` blank builds (1-bar swung hip-hop/electronic lead transcription + 2-bar `bar1Context` call-and-response build resolving cleanly onto beat 1).

### spaced-repetition pool variation rules (`pools/<conceptId>.yaml`)

Aligned with `docs/research/pitched-music-foundations.md` to prevent learners from memorizing a single key, visual row index, or static tempo across Leitner reviews (`1/3/7/16/35` days):
- **Key transposition variation:** store melodic pitches in canonical SPN (`^[A-G][#b]?[2-6]$`, normalized to MIDI `36..84`) paired with scale-degree labels (`1, b2, 2, b3, 3, 4, #4/b5, 5, b6, 6, b7, 7` + `1'–5'`), transposing pool reviews within `[-4, +5]` semitones clamped strictly inside the phone-safe `lead` register (`C4–A5`, melody sweet spot `C4–G5`) so leads never drop into `C3` mud or pierce above `A5`.
- **Tempo & groove context variation:** vary BPM (`±10–15%`, capped at **`<= 118 BPM`** for 16th-note melodic steps so individual 16th notes stay perceptually legible on phone speakers) and backing drum/chord presets (`keys: ['epiano', 'pluck', 'organ']`) while keeping swing fixed whenever a drill tests straight vs. swung syncopation.
- **Scaffold fading in pools:** early lesson steps may show `chordToneHints: 'full'`; corresponding Leitner pool items fade to `'tonic_only'` or `'none'` so Box 3–5 reviews verify genuine ear internalization.

---

## 3. diagnostic misconceptions & `diagnosticTag` catalog

Every wrong `multiple_choice` option and every deterministic `melodic_sequencer` failure maps to a concrete snake_case `diagnosticTag` paired with an unambiguous auditory/structural cue.

| `diagnosticTag` | misconception | primary unit(s) | auditory / structural cue separating right from wrong |
| :--- | :--- | :---: | :--- |
| `note_soup_zero_rests` | filling every 8th/16th step with continuous scale runs and zero breathing space | U1, U5 | `>= 85%` step density with no multi-step silence vs. `<= 55%` hook with clear gaps exposing backbeat |
| `static_downbeat_melody` | placing every melodic onset on square beats `1, 2, 3, 4` with zero syncopated pull | U1, U4 | rigid march-like alignment on downbeats vs. `&`/`a` anticipations pushing into the beat |
| `aimless_stepwise_wandering` | meandering by adjacent scale steps with no focal leap, peak, or repeated rhythmic cell | U1, U4 | flat, forgettable pitch contour vs. clear leap to one focal peak + stepwise recovery |
| `oversized_disconnected_leaps` | chaining wide intervals (`>= 6th/octave`) back-to-back without stepwise recovery | U1, U5 | jagged, scattered pitch jumps vs. purposeful leap balanced by stepwise motion |
| `strong_beat_avoid_tone` | landing and holding a non-chord avoid/passing tone (e.g. `4` on major `I`, `b6` on minor `i`) on beat `1` or `3` | U2 | grinding semitone/minor-9th rub against sustained chord vs. clean lock on chord tones `1, 3, 5, 7` |
| `static_pitch_ignores_chord_change` | holding the same target pitch across a chord change after it stops being a chord tone | U2, U4 | note locks in Bar 1 (`Am`) then sounds tense/unanchored in Bar 2 (`F`/`G`) instead of stepping 1–2 degrees onto the new `3`/`5` |
| `weak_beat_chord_tone_only` | outlining stiff chord-tone jumps when the target phrase connects them with weak-beat stepwise glue | U2 | blocky arpeggio leaps vs. smooth weak-beat (`&`/`e`/`a`) passing or neighbor bridge |
| `pentatonic_rigid_box` | staying strictly inside the 5 pentatonic rows when the target features a blues or modal spice note | U3, U5 | safe 5-note sound missing the signature `b5` grit, Dorian `6` lift, Mixolydian `b7`, or leading `7` pull |
| `spice_note_held_unresolved` | parking on blues `b5` or a chromatic approach tone on a strong beat without resolving | U3 | hanging tritone/semitone clash instead of quick weak-beat tension resolving cleanly into `5`, `4`, or `1`/`3` |
| `confuses_modal_spice_degree` | picking the wrong color degree (e.g. dark `b6` instead of Dorian raised `6`, or `7` instead of Mixolydian `b7`) | U3 | melancholic downward `b6` pull vs. bright funky Dorian `6` lift; classical `7 -> 1` vs. relaxed Mixolydian `b7` |
| `bar1_question_over_resolved` | ending Bar 1 ("question") squarely on tonic `1` so Bar 2 has no tension to answer | U4 | Bar 1 sounds already finished/stopped instead of hanging open on `5`, `2`, `4`, or `b7` |
| `bar2_answer_left_hanging` | ending Bar 2 ("answer") on an unresolved degree (`2`, `4`, `b7`) when the loop calls for closed closure | U4, U5 | 2-bar phrase stays suspended at the barline instead of landing home on tonic `1` or stable `3` |
| `breaks_motif_rhythm_in_bar2` | abandoning Bar 1's rhythmic hook in Bar 2 instead of reusing the rhythm with shifted pitch | U4 | Bar 2 sounds like an unrelated melody instead of a cohesive pitch-shifted response to Bar 1 |
| `register_clash_with_bass_chords` | placing lead notes down in the bass/chord mud zone (`< C4`) instead of separating upward (`C4–G5`) | U2, U5 | lead disappears into low-mid cloudiness on phone speakers vs. crisp upper-mid presence above chords |
| `locks_step_for_step_with_bass` | doubling the bassline's exact attack rhythm on strong beats instead of interlocking in the gaps | U5 | crowded downbeats followed by dead silence vs. conversational bass-then-lead hocketing |
| `melodic_grid_pitch_off_by_one` | deterministic `melodic_sequencer` fallback: right step onset, adjacent scale row selected | U1–U5 | correct rhythm/pocket, pitch shifted by 1 scale degree from `play target` |
| `melodic_grid_step_shift` | deterministic `melodic_sequencer` fallback: right pitch, onset shifted early/late by 1 step | U1–U5 | right melody notes displaced by one 8th or 16th subdivision |
| `melodic_sustain_mismatch` | deterministic `melodic_sequencer` fallback: right pitch and onset step, wrong hold length | U3–U5 | note cuts off too staccato (`1 step`) or rings too long past target release |

---

## 4. block needs for phase 4 (`RFC-005: melodic_sequencer`) & existing blocks

### extensions needed on existing blocks (`src/contract/blocks.ts`)

`melody-and-lead` relies heavily on existing `audio_ab_compare`, `multiple_choice`, and `markdown_callout` blocks for sound-before-symbol contrast, diagnosis, and naming. Phase 4/5a must extend their audio specs cleanly (shared with Courses 2 & 3):
- **Unified `PitchedAudioSpec` playback:** allow `audioPreview`, `audio`, `clipA`, and `clipB` to accept `PitchedAudioSpec` (drums + mono `bass` `E2–G3` + poly `keys`/`pad` `C3–G5` + mono `lead` `C4–A5`, `bpm`, `swing`, `bars`, `resolveDownbeat`) routed through the shared `pitchedBus` (`HPF 45 Hz`, `0.85` gain pre-shaper into `MASTER_HEADROOM_GAIN = 0.62`, `lead` band-limited `< 4.2 kHz` strictly below `hat >= 5.8 kHz`).
- **New `AudioAbFocusTagSchema` values:** add `melody_space`, `chord_tone`, `spice_note`, `contour_cadence`, and `register_pocket` so `compile-curriculum` can run automated sanity checks (e.g. `melody_space` verifies distinct note-density counts between `clipA` and `clipB`; `register_pocket` verifies distinct octave/register separation).
- **New `JudgeCriterionSchema` values:** add `'pitch'` and `'sustain'` alongside `'hits' | 'velocity' | 'swing' | 'bpm'`.
- **Read-only contour/step preview on `multiple_choice`:** optional compact read-only melodic contour strip (matching `PatternPreview` on drums, never described as a "4×4" grid) for visual-plus-audio diagnosis when helpful.

### `RFC-005: melodic_sequencer` portrait ergonomics & exact pixel math

Measured against `learn-hub`'s verified lesson shell (`src/app/styles.css`, `RFC-001`):
- **Outer chrome outside `.lesson-body`:** `120 px` nominal (`122 px` worst-case).
- **Available `.lesson-body` height:** **`680 px`** at `360×800`; **`696 px`** at `411×816`.
- **Available usable width:** **`328 px`** at `360×800` lesson (**`302 px`** inside `#/dev/playground` card); **`379 px`** at `411×816` lesson.
- **Hard touch target invariant:** every interactive `<button>` must clear **`>= 48 × 48 px`** (`47.5 px` smoke threshold) with zero horizontal or vertical overflow.

#### why naive 8-column, 16-column, or chromatic-row piano rolls fail at `360 px`

| layout attempt | cell math at `360×800` (`328 px` wide, `314 px` grid height) | verdict |
| :--- | :--- | :--- |
| 16 columns side-by-side (`16th` bar) + `36 px` label gutter | `(328 - 36 - 30) / 16 = 16.4 px` wide | **fails `>= 48 px`** (unusable) |
| 8 columns side-by-side (`8th` bar) + `36 px` label gutter | `(328 - 36 - 21) / 8 = 33.9 px` wide (`40.25 px` at `411 px`) | **fails `>= 48 px`** on both viewports |
| 12 chromatic rows stacked vertically | `12 × 48 + 33 = 609 px` tall (budget `314 px`) | **overflows by `+295 px`** |
| 8 diatonic rows stacked vertically | `8 × 48 + 21 = 405 px` tall (budget `314 px`) | **overflows by `+91 px`** |
| **4 step columns/page × `2–6` scale-filtered pitch rows** | **`66.5 × 49.0 px`** (`60.0 × 49.0 px` in playground; `79.25 × 51.6 px` at `411 px`) | **passes `>= 48 × 48 px` with zero scroll** |

#### recommended `melodic_sequencer` architecture (`4-column paged grid × <= 6 scale-filtered rows`)

1. **Horizontal step resolution (always 4 editable columns per visible page):**
   - **`resolution: '8th'` (8 steps/bar — default for Units 1–3 and most 2-bar phrasing):** splits the bar into **2 half-bar pages** via a `1×2` `48 px`-tall page tab bar directly above the grid:
     - `beats 1–2` (`1 | 1& | 2 | 2&`) — 4 columns, **`66.5 px`** wide at `360 px` (`60.0 px` playground, `79.25 px` at `411 px`).
     - `beats 3–4` (`3 | 3& | 4 | 4&`) — 4 columns, same width.
   - **`resolution: '16th'` (16 steps/bar — Units 3–5 syncopated anticipations, pickups, swung hip-hop):** splits the bar into **4 beat pages** via a `1×4` `48 px`-tall beat tab bar (`beat 1 | beat 2 | beat 3 | beat 4` — `77.5 px` wide at `360 px`, `71.0 px` in playground, identical geometry to `step_sequencer_16`'s proven 4-track tab bar):
     - Each beat page shows `1 | e | & | a` across the 4 columns (`66.5 px` wide).
   - **Off-page error badges (zero blind hunting):** on failed attempts (`retry`), any unfocused page tab holding a missing, extra, or wrong-pitch note displays a red `×` or amber `!` corner badge, mirroring `step_sequencer_16`'s unfocused-track badges.
   - **Stable manual paging:** playback illuminates a subtle progress indicator on the active tab and sweeps the top overview, but never auto-flips pages out from under the learner's thumb while editing.

2. **Vertical pitch-row compression (hard `MAX_PITCH_ROWS = 6` invariant):**
   - Mirrors `step_sequencer_16`'s `MAX_ACTIVE_TRACKS = 4` invariant: every `melodic_sequencer` step declares **`2` to `6` curated scale-filtered pitch rows** ordered high-to-low like a piano roll, each labeled in a compact `44 px` left rail with its **scale-degree number** (`1'`, `b7`, `5`, `4`, `b3`, `1` — plus optional subtle note-name sublabel like `G4` if helpful, never staff notation).
   - **Why 6 rows covers 100% of the 17-lesson syllabus cleanly:**
     - U1 rhythmic hooks: `2–3` rows (`1, 5` or `1, b3, 5`).
     - U1 contour & U2 chord-tone targeting + passing glue: `5–6` rows (e.g. `1, 2, 3, 4, 5, 6` or `b7_low, 1, b3, 4, 5, b7`).
     - U3 pentatonic + 1 spice note: **exactly 6 rows** (`5 pentatonic + 1 blues b5 / Dorian 6 / Mixolydian b7 / leading 7`).
     - U4–U5 2-bar phrasing & post-hardcore octave leaps: `5–6` rows (e.g. `1, b3, 4, 5, b7, 1'` spans a full octave in 6 rows).
   - **Horizontal width budget at `360×800` (`328 px` lesson / `302 px` playground):**
     `44 px` pitch-degree rail + `6 px` gutter + `4 × 66.5 px` cells + `3 × 4 px` col gaps = **`328 px`** (`44 + 6 + 4 × 60.0 + 12 = 302 px` in playground; `44 + 6 + 4 × 79.25 + 12 = 379 px` at `411 px`).

3. **Exact vertical height budget inside `.lesson-body` (worst case: 6 pitch rows + 2-bar mode + 2-line prompt + active retry banner):**

| vertical slot inside `.lesson-body` (`6 px` flex gap) | `360×800` (`680 px` budget) | `411×816` (`696 px` budget) | notes & invariants |
| :--- | :---: | :---: | :--- |
| 1. prompt (max 2 lines `36 px`) + `4 px` + locked context chips (`20 px`, e.g. `a minor · 96 bpm · straight`) | `60 px` | `60 px` | read-only top zone; zero BPM/swing/key sliders |
| 2. compact full-phrase read-only mini piano-roll + chord/bar phase strip (`bar 1 call` \| `bar 2 response` + chord names `Am \| G` + optional bass onset ticks) | `66 px` (`52 px` in 1-bar) | `66 px` (`52 px` in 1-bar) | live playhead sweep across full 1–2 bar phrase; shows full contour at a glance |
| 3. page switcher (`beats 1–2 \| beats 3–4` or `beat 1..4`) | `48 px` | `48 px` | `48 px` height (`>= 47.5 px`), shows off-page `×`/`!` error badges |
| 4. grid column header (`1 \| 1& \| 2 \| 2&` + active chord badge `Am`) + `6` pitch rows + `5 × 4 px` row gaps | `18 + 288 + 20 = 326 px` (`48 px` rows) | `18 + 306 + 20 = 344 px` (`51 px` rows) | row height `clamp(48px, calc(18.75dvh - 102px), 51px)` = exact `48 px` at `800 dvh`, `51 px` at `816 dvh` (5-row steps expand up to `56 px`) |
| 5. `.mseq-bottom-stack` (`margin-top: auto`): transport + hint (`48 px`) + `6 px` + feedback (`36 px` worst-case / `18 px` idle) + `6 px` + primary CTA (`52 px`) | `148 px` | `148 px` | `play target` \| `play mine` \| `hint` (`>= 48 px`); hints open in dismissible overlay over slots 1–2 |
| 4 upper inter-slot gaps (`4 × 6 px`) | `24 px` | `24 px` | uniform flex spacing |
| **subtotal inside `.lesson-body`** | **`672 px <= 680 px`** | **`690 px <= 696 px`** | **zero vertical scroll (`+8 px` worst-case slack; `+26 px` idle)** |
| **total page height (`+120 px` outer chrome)** | **`792 px <= 800 px`** | **`810 px <= 816 px`** | **`block-primary-cta` top `y` at `732` / `748 px` (`> 91%` viewport height)** |

*(Phase 4 note: trimming slot 2 overview to `60 px` and feedback banner to `34 px` adds another `+8 px` safety margin for Android font metric variance—bringing worst-case slack to `+16 px` at `360×800` while keeping every pitch cell `>= 48 px`.)*

4. **Monophonic step editing & zero-drag note sustain (`allowSustain`):**
   - **Monophonic column rule:** each time step holds at most one active pitch. Tapping an empty cell places a 1-step note onset (and auditions that pitch immediately over the Web Audio synth so the ear gets instant feedback); tapping a different row in the same column moves the note there; tapping the active onset turns it off.
   - **Units 1–2 (`allowSustain: false`, `judge: ['pitch']`):** pure 1-step gate (clean, punchy lead note duration matching the grid subdivision). Zero long-press complexity until pitch targeting is solid.
   - **Units 3–5 (`allowSustain: true`, `judge: ['pitch', 'sustain']`):** **zero fiddly edge-dragging!** Long-pressing (`>= 350 ms`, Android Chrome guards identical to `RFC-001`) any placed onset opens a floating **4-button discrete duration popover (`1` | `2` | `3` | `4` steps)** (`4 × 48 px` buttons + `3 × 6 px` gaps + `16 px` pad = `226 px` wide, clamped inside viewport).
     - Reuses the exact `350 ms` long-press 4-button muscle memory already learned from `step_sequencer_16`'s velocity picker!
     - Sustained notes render as a **connected horizontal pill** across held columns (solid onset head + lighter linked bar with `—` center dash); if a hold crosses a page boundary (e.g. beat `2&` held into beat `3`), the right edge renders a `→` tie cap on Page A and a `←—` held tail on Page B.
     - Placing a new onset inside an existing note's tail automatically trims the earlier note cleanly to avoid overlapping polyphony.

5. **Bar 1 read-only call -> Bar 2 editable response (`bar1Context`):**
   - Directly parallels `step_sequencer_16`'s `bar1Context`: the compact mini piano-roll overview splits into `bar 1 · call (locked)` (left) and `bar 2 · your response` (right), each labeled with its active chord symbol(s).
   - The main 4-column touch grid **always edits Bar 2 only** (zero Bar 1 edit toggle). During Bar 1 playback, the main grid dims subtly (`opacity: 0.80`, status `listening: bar 1 call`) while staying tappable so edits queue seamlessly for Bar 2.
   - Supports `resolveDownbeat: true` for turnaround/cadence clips so Bar 2's closed tonic resolution vs. open tension is immediately audible looping back into Bar 1 beat 1.

6. **`play target` vs. `play mine`, locked backing loop & fading chord-tone highlighting:**
   - **Mutual-exclusion transport:** `play target` and `play mine` both play the **locked backing loop (drums + bass + chords)** underneath; `play target` layers the canonical lead melody while `play mine` layers the learner's live-edited melody (mutable ref read `100 ms` ahead by the lookahead scheduler). On tap-to-place while stopped, auditioning a cell plays the single synth lead note cleanly without restarting transport.
   - **Per-chord fading row highlights (`chordToneHints`):**
     - `'full'` *(early U2)*: highlights the pitch rows belonging to the **active chord on the currently visible page/beat** using a colorblind-safe cyan left rail + `●` badge on the degree label + subtle row tint (`rgba(56, 189, 248, 0.08)`). If a bar changes chords between `beats 1–2` (`Am`) and `beats 3–4` (`F`), the highlighted rows update dynamically per page!
     - `'tonic_only'` *(U1, U3, U4)*: marks only the tonic `1` (`1'`) row with a neutral white/slate `★` landmark.
     - `'none'` *(late U2, U4–U5 capstones, review pools)*: neutral degree labels only.
   - **Colorblind-safe feedback states (never red vs. green alone):**
     - Active note (idle): sky `#0ea5e9` solid rounded pill (`#38bdf8` onset cap; lighter `#0369a1` connected bar + `—` for held tail).
     - Locked scaffold note (`lockedNotes`): muted slate `#64748b` hatched pill + `🔒` icon.
     - Exact match (pass/reveal): cyan `#38bdf8`, bg `#082f49`, `2 px solid` + `✓` badge.
     - Wrong pitch on right step: amber `#fbbf24`, bg `#451a03`, `2 px solid` + `↕` cue.
     - Wrong sustain length on right pitch+step: amber `#fbbf24`, `2 px solid` + `!` badge.
     - Missing note: red `#f87171`, `2 px dashed` outline + `◌` glyph.
     - Extra note: red `#f87171`, bg `#450a0a`, `2 px solid` + `×` glyph.
     - Playhead active column: crisp white `#f8fafc` top cap + vertical column wash toggled via DOM class outside React.

7. **Locked-rhythm mode (`lockedRhythmSteps`):**
   - For single-dimension pitch-targeting drills (early U2), optional `lockedRhythmSteps: number[]` visually dims non-target step columns (non-editable rests) and marks active target columns with a subtle vertical target lane (`↓`) so the learner focuses 100% on choosing the right chord/passing pitch on those slots without accidentally shifting the rhythm.

---

## 5. off-phone practice bridges (1–2 lines per unit)

Crisp transfer tips designed to drop straight into `markdown_callout` blocks so phone ear/grid fluency translates immediately to physical gear without needing fretboard widgets or device-specific menu tutorials:

### unit 1 — rhythmic motifs, rests & contour
- **OP-1 / Dirtywave M8:** on OP-1 Endless sequencer, tap just `1` and `5` with deliberate empty `shift + right` rests to lock a 2-note hook before touching other notes; on M8, program a 16-step phrase with at least half the rows blank so the groove breathes.
- **synth keys:** loop a drum beat and jam for 2 minutes using *only* tonic `1` and `5` in the right hand—force yourself to leave a full 2-beat pause after every phrase.
- **guitar / bass:** put a 1-chord groove on a looper and improvise hooks on a single string using only the root and 5th fret-pair (`1` & `5`), letting notes ring or mute on the snare backbeat.

### unit 2 — chord-tone targeting & register pocket
- **OP-1 / Dirtywave M8:** clone your 1-bar M8 phrase onto bar 2 and nudge only the strong-beat `step 0` / `step 8` note up or down 1–2 semitones to land on the new chord's `3rd` or `5th`; keep the lead track an octave above your chord/bass track.
- **synth keys:** hold a simple 2-note left-hand chord shell in octave 3 (`C3–G3`), and play slow right-hand half-notes in octave 4–5 landing cleanly on each new chord's `3rd` on beat 1.
- **guitar / bass:** play leads above the 12th fret (or strictly on the top 2–3 strings) over a friend's bassline, aiming to land on the chord's `3rd` whenever the bass changes roots.

### unit 3 — pentatonic safety nets & modal spice
- **OP-1 / Dirtywave M8:** on M8, set your song scale filter to minor pentatonic to jam risk-free, then drop a single `b5` or Dorian `6` on a weak 16th step using a quick transpose/table glide back to `5`.
- **synth keys:** lock your right hand onto the 5 minor-pentatonic keys over a `i–IV` loop, then tap the raised Dorian `6` (or blues `b5`) strictly as a quick push-off into `5` before releasing.
- **guitar / bass:** stay inside one familiar pentatonic box over a jam loop and pick *one* target spice fret (`b5` bend into `5`, or Dorian `6` on the G/B string) to highlight once every 2 bars.

### unit 4 — 2-bar call-and-response phrasing
- **OP-1 / Dirtywave M8:** duplicate Bar 1's M8 phrase (`clone`) to Bar 2 so the rhythm stays 100% identical, then change only the last note from an open `5`/`2` (Bar 1) to tonic `1` (Bar 2)—or transpose the whole Bar 2 phrase via a chain transpose offset.
- **synth keys:** improvise strictly in 2-bar sentences—force Bar 1 to end anywhere *except* `1`, pause a beat, then answer in Bar 2 with the same rhythm landing home on `1`.
- **guitar / bass:** trade 2-bar calls with a friend (or your own looper): play a 3-note question starting on `4&` and ending on `5` or `b7`, then answer by repeating the exact pick rhythm shifted onto the root.

### unit 5 — bass-lead pocket interlock & genre lenses
- **OP-1 / Dirtywave M8:** mute every track except bass and lead on OP-1 Tape or M8 Song view; check that your lead starts *after* heavy beat-1 bass hits and answers inside the bass rests rather than doubling its rhythm.
- **synth keys:** record a busy syncopated bassline on beat 1 and `2&`, then answer in the upper register (`C4–G5`) strictly on `1&–2` and `3&–4`—flip the same motif from swung sparse hip-hop to staccato offbeat electronic plucks.
- **guitar / bass:** during a live jam with a bassist, listen specifically for the silent gaps between their bass punches and drop short 2–3 note lead answers *only* inside those pockets—avoid doubling their downbeat riff unless hitting a deliberate unison accent.
