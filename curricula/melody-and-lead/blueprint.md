# melody and lead: course blueprint

Groove-first melody writing, lead improvisation, and ear-to-grid phrasing curriculum for `learn-hub`, designed for daily 4–7 minute practice sessions on a portrait Android phone (`411×816` Pixel 11 Pro standalone WebAPK and `360×800` narrow viewports).

- **Course metadata (`docs/specs/multi-course-ux.md`):** `courseId: melody-and-lead` · `shortTitle: melody` · `cityTheme: eurorack` (`⊞` 3U brushed-aluminum synth faceplates, oscilloscope/LED bargraph facades, draped catenary CV patch cords, VCA clamp `! box 2` gate) · `wave: wave-1`.
- **Course scale:** 5 units · 17 lessons · 17 concepts (strict 1-to-1 `lessonId` -> `conceptId` -> `pools/<conceptId>.yaml` with 4–6 varied spaced-repetition items each).

## 1. course architecture, deterministic drill archetypes & learning goals

This course implements the melody and lead learning goals in [`docs/specs/music-curriculum-roadmap.md`](../../docs/specs/music-curriculum-roadmap.md), the acoustic and ergonomic invariants in [`docs/research/pitched-music-foundations.md`](../../docs/research/pitched-music-foundations.md), and the instructional rules in [`.agents/skills/curriculum-architect/PEDAGOGY_PLAYBOOK.md`](../../.agents/skills/curriculum-architect/PEDAGOGY_PLAYBOOK.md):

- **groove-first bridge from bass & rhythm (Units 1–2 = 41% handoff core, Units 1–4 = 82% transferable fundamentals):** by the time Lesson 1 unlocks, the learner holds **Leitner Box >= 2** in syncopated groove (`drum-sequencing` U2), functional scale degrees & pentatonic tentpoles (`keys-scales-and-ear` U2), and triads/voice-leading (`chords-and-progressions` U1–U2). Rather than teaching classical four-part counterpoint or scalar up-and-down runs, this course treats **rhythm + silence as the hook skeleton**, **chord tones (`1, 3, 5, 7`) as landing pads**, and **scale/spice degrees as weak-beat motion glue**.
- **notation & input invariants (non-negotiable):** **100% scale-degree numbers (`1, b2, 2, b3, 3, 4, #4/b5, 5, b6, 6, b7, 7` + upper-octave `1'–5'`) + pitched step-grids (`melodic_sequencer`)**. Zero traditional sheet music (no staves, clefs, or `VexFlow`), zero interactive fretboard widgets, zero raw audio samples, zero real-time tap-timing judgement, and zero open-ended melodic rule/constraint grading DSLs.
- **applied musical lenses (Unit 5 — live-jamming & composition transfer, never rigid templates):**
  - *pop / indie:* singable 1–2 bar rhythmic arches, crisp strong-beat `3`/`5` landings, open-question -> closed-answer cadences, register lift above chords.
  - *electronic:* hypnotic staccato offbeat 8th/16th synth plucks, repeating 1-bar rhythmic motifs pitch-shifted across chord changes, disciplined rests.
  - *experimental hip-hop:* swung 16th pocket hocketing around syncopated bass and ghost snares, sparse 2–3 note fragments with wide silence, blues `b5` or Dorian `6` weak-beat color.
  - *post-hardcore:* urgent syncopated 2-bar tension (open `b7`/`4`/`2` calls -> driving `1`/`5`/`b3`/`1'` octave-leap responses), upper-mid lead cutting cleanly above low pedal bass.
- **portrait ergonomics & colorblind safety:** `360×800` and `411×816` zero overflow (including `#/dev/playground` `302 px` inner card width), `>= 48 px` touch targets (`MIN_TOUCH_TARGET_PX = 47.5`), lowercase UI copy, and token-only colorblind-safe semantics (blue/cyan = good, red = bad, yellow/amber = warning, gray/white = neutral, always paired with shape, glyph, border pattern, or brightness).

### five strictly deterministic drill archetypes (zero constraint DSLs)

Open-ended rule/constraint grading DSLs (e.g. *"accept any melody with >= 30% rests and a chord tone on beat 1"*) falsely reject valid musical choices (suspensions, pickups, deliberate syncopations) and break the **3-try answer reveal**, because there is no single canonical phrase to play back and teach why an attempt failed. Instead, every graded step in `melody-and-lead` uses one of **five 100% deterministic archetypes** with a single unambiguous canonical target and a clean 3-try reveal:

| # | deterministic drill archetype | block(s) | what it grades deterministically | transferable improv / composition skill built |
| :-: | :--- | :--- | :--- | :--- |
| 1 | **contrastive taste & structural diagnosis** | `audio_ab_compare`, `multiple_choice` | single A/B clip or single diagnostic cause (one compositional variable isolated per pair or 2-bar contrast clip) | internalizing *why* rests beat "note soup," why strong-beat chord tones lock, why open Bar 1 pulls into Bar 2, and why bass/lead separation clears mud |
| 2 | **locked-pitch rhythmic hook carving** | `melodic_sequencer` (`2–3` pitch rows) | exact step placement on constrained rows (`1` & `5`, or `1, b3, 5`) against `play target` | proving syncopated rhythm and rests alone create sticky hooks before hunting across wider pitch sets |
| 3 | **locked-rhythm chord-tone targeting** | `melodic_sequencer` (`lockedRhythmSteps`) | exact pitch choice on pre-placed rhythmic slots (`judge: ['pitch']`) over a moving chord loop | isolating harmonic targeting (`1, 3, 5, 7` on strong beats, passing/spice glue on weak beats) without overloading rhythm + pitch at once |
| 4 | **partial-scaffold melodic repair & completion** | `melodic_sequencer` (`starterNotes`, `lockedNotes`) | repairing one clashing strong-beat avoid tone, deleting clutter notes, filling weak-beat passing/spice glue, or shaping hold lengths (`judge: ['pitch', 'sustain']`) | hearing tension vs. release in context and fixing weak notes rapidly in a DAW, tracker, or live jam |
| 5 | **Bar 1 read-only call -> Bar 2 ear-matched response** | `melodic_sequencer` (`bar1Context`) | Bar 1 plays a locked melodic call; Bar 2 is graded deterministically against a canonical `play target` response (guide-tone pivot, motif transposition, sequence/inversion, or closed tonic landing) | internalizing the generative phrase engine—reuse Bar 1's rhythm, adapt pitch targets or cadence closure—with zero grading ambiguity |

Free-form ungraded melodic improvisation belongs in the **in-app sandbox** and **off-phone hardware/instruments** (Section 8 bridges), never inside a fuzzy graded lesson step.

### honest scope boundaries (where the phone step-grid stops)

Lessons name these boundaries in 1–2 direct lines when relevant so the learner knows exactly what transfers 1-to-1 and what belongs on physical instruments, hardware sequencers, or a DAW:

| technique outside `learn-hub` scope | why the pitched phone step-grid stops here | honest off-phone / hardware next step |
| :--- | :--- | :--- |
| **open-ended "grade my original melody" critic** | violates deterministic 3-try reveal and falsely rejects expressive musical exceptions | compose and improvise freely in the melodic sandbox, OP-1/M8, or DAW once each mechanic is internalized |
| **pitch bends, vibrato, slides & microtonal blues inflections** | pure 12-TET quantized step-grid cells cannot grade continuous pitch-bend curves or finger vibrato | bend into `5` from `b5` or add vibrato on sustained chord tones on guitar, synth pitch-wheel, or Dirtywave M8 `P` (pitch-slide) table commands |
| **real-time live jam tap-timing / mic judgement** | Android touch + Bluetooth audio latency makes live timing grading unfair | trade 2-bar phrases live over a looper or with friends once motifs, chord targets, and pocket gaps live in your ear |
| **dense 32nd-note shred runs & multi-voice lead counterpoint** | `melodic_sequencer` is strictly monophonic (1 note/step) at `8th` or `16th` resolution (`<= 118 BPM` cap on `16th`) for portrait ergonomics | layer harmonized dual leads or fast arpeggio runs in a DAW/tracker once single-line hooks stand on their own |

## 2. pure-synth voice palette, spectral ladder & register separation

All pitched lessons reuse the shared Wave 1 pure Web Audio synth bus (`pitchedBus`: `HPF 45 Hz` -> `GainNode(0.85)` -> `masterGain(0.62)` -> `tanh(1.25x)` soft-clipper, zero external samples, zero new npm dependencies) defined in [`docs/research/pitched-music-foundations.md`](../../docs/research/pitched-music-foundations.md) and [`rfcs/RFC-003-piano-keyboard.md`](../../rfcs/RFC-003-piano-keyboard.md):

| family | polyphony | safe register (sweet spot) | spectral carving & unmasking role in `melody-and-lead` |
| :--- | :---: | :--- | :--- |
| **`lead`** *(foreground)* | mono (`1`) | **`C4–A5` (`C4–G5`)**<br>MIDI `60–81` (hard cap `C6` `84`) | `square` (`0.50`) + `sawtooth` (`0.35`) (`0 cents` detune), bus HP `220 Hz`, pitch-tracked LP **`<= 4200 Hz`** (strictly below `hat >= 5800 Hz`), `+2.5 dB` vocal presence @ `2100 Hz`, `>= 5 ms` linear attack, click-free mono steal (`tau = 3 ms`). Variants: `square_lead` (default), `warm_saw` (`sawtooth` only, LP `2200 Hz`, `10 ms` attack). |
| **`bass`** *(backing)* | mono (`1`) | `E2–G3` (`F2–E3`)<br>MIDI `40–55` (hard floor `C2` `36`) | `sawtooth` + `triangle` + `tanh(1.4x)` puts harmonics `H2–H4` above the `180–250 Hz` phone-speaker rolloff; LP settles `360–750 Hz`. Maintains `>= P5` clearance below lowest chord 3rd and stays cleanly below `lead` (`C4+`). |
| **`keys`** *(backing)* | poly (`<= 8`) | `C3–G5` (`E3–E5`)<br>MIDI `48–79` | `triangle` + `sawtooth` + `55 ms` `2·f0` tine, HP `140 Hz`, LP `<= 1800/3400 Hz`, `N^-0.55` polyphony scaling. Variants for pool rotation: `epiano` (default), `pluck`, `organ`. |
| **`pad`** *(backing)* | poly (`<= 6`) | `C3–E5` (`E3–C5`)<br>MIDI `48–76` | `-6 to -9 dB` warm harmonic bed (`HP 180 Hz`, dark `LP 1200 Hz`, `<= ±5 cents` detune) so sustained chords never mask foreground `lead` attacks. |
| **drums** *(existing 7 voices)* | — | `kick` `40–420 Hz` .. `hat` `>= 5.8 kHz` | existing `src/audio/voices.ts` drum bank (`kick`, `snare`, `hat`, `clap`, `open_hat`, `rim`, `tom`); `lead` caps strictly `< 4.2 kHz` so hi-hat `g/x/X` nuance stays 100% unmasked. |

### canonical pitch, register & tempo authoring guards

- **SPN -> MIDI normalization:** author every pitch in YAML as canonical SPN (`NoteNameSchema = /^[A-G][#b]?[2-6]$/`, e.g. `"C4"`, `"Eb4"`, `"F#5"`), normalized at compile time and runtime to integer MIDI `36..84` so enharmonic spellings (`"C#4"` vs `"Db4"`) never false-fail grading.
- **Scale-degree vocabulary (universal across Courses 2–4):** 12-token relative-to-major labels `["1", "b2", "2", "b3", "3", "4", "#4" | "b5", "5", "b6", "6", "b7", "7"]` plus upper-octave compact badges `"1'"`..`"5'"` (`<= 3` chars for the `44 px` pitch-degree rail). Spell accidentals from the parent major key with zero `##`/`bb`.
- **Lead register clamp:** every `melodic_sequencer` `pitchRows` entry MUST lie in **`C4–A5` (`MIDI 60–81`)**, preferred sweet spot **`C4–G5` (`60–79`)** (the sole deliberate exception is `ml-u2-register-and-pocket-clearance`'s contrastive *wrong* `audio_ab_compare` / `multiple_choice` clip placing lead down in `C3–G3` to demonstrate low-mid mud).
- **Backing chord Plomp-Levelt Lower Interval Limits (LILs):** keep backing `keys`/`pad` chords inside `C3–G5` with `m3 >= E3` (`52`, hard floor `D3` `50`), `M3 >= D3` (`50`, hard floor `C3` `48`), `M2 >= C4` (`60`), `m2 >= E4` (`64`), and `>= P5` above `bass`.
- **16th-note melodic tempo cap:** cap every `resolution: '16th'` melodic drill and review pool variation strictly at **`<= 118 BPM`** so rapid pitched 16th contours stay perceptually legible on phone speakers.

## 3. block RFCs & phasing decision

`melody-and-lead` introduces **one primary new interactive block** (`dependencies: none`) built atop Wave 1's shared `pitchedBus` and `PitchedAudioSpec`:

1. **[`rfcs/RFC-005-melodic-sequencer.md`](../../rfcs/RFC-005-melodic-sequencer.md) (`melodic_sequencer`) — mandatory for Units 1–5:**
   - **Portrait touch geometry (`360×800`, `411×816`, `#/dev/playground` `302 px`):** strictly **`4` editable columns per page** (`resolution: '8th'` -> 2 half-bar pages `beats 1–2 | beats 3–4`; `resolution: '16th'` -> 4 beat pages `beat 1 | beat 2 | beat 3 | beat 4`) × **`2–6` scale-filtered pitch rows (`MAX_PITCH_ROWS = 6`)**, ordered high-to-low beside a `44 px` scale-degree rail (`1', b7, 5, 4, b3, 1`). Guarantees `>= 48 × 48 px` touch targets (`66.5 × 48 px` at `360×800`, `60.0 × 48 px` in playground, `79.25 × 51 px` at `411×816`) with zero horizontal or vertical overflow (`+16 px` worst-case vertical slack at `360×800`).
   - **Monophonic step editing + zero-drag sustain (`allowSustain`):** 1 note/step max; tapping places/moves/clears a 1-step note with instant single-note synth audition. Units 1–2 use `allowSustain: false` (`judge: ['pitch']`); Units 3–5 unlock `allowSustain: true` (`judge: ['pitch', 'sustain']`), where a `350 ms` long-press opens a 4-button discrete duration popover (`1 | 2 | 3 | 4` steps)—reusing `step_sequencer_16`'s velocity-picker muscle memory with cross-page tie indicators (`→` / `←—`) and automatic overlap trimming.
   - **Deterministic scaffolds:** `lockedRhythmSteps` (locks active columns for pure pitch-targeting drills), `starterNotes` (partial or subtractive edits), `lockedNotes` (read-only anchor tones), `bar1Context` + `bar2Starter` + `resolveDownbeat` (Bar 1 read-only call -> Bar 2 editable response over full phrase mini-roll), `chordToneHints: 'full' | 'tonic_only' | 'none'` (dynamic per-page active-chord highlights that fade with mastery), `showBassOnsets` (read-only bass onset markers in the compact phrase strip for register/pocket interlock), and `allowPlayTarget` (`play target` vs. `play mine` over the locked `backingLoop`).
   - **Off-page error badges & manual paging:** unfocused page tabs show red `×` or amber `!` badges on `retry`; playback never auto-flips pages out from under the learner's thumb.
2. **Shared Wave 1 extensions on existing blocks (`src/contract/blocks.ts`, specified across `RFC-003` & `RFC-005`):**
   - `PitchedAudioSpec` on `audio_ab_compare` (`clipA`/`clipB`), `multiple_choice` (`audio`, supporting 2-bar `bars: 2` state contrasts with `resolveDownbeat: false` and 2-bar call-response clips with `resolveDownbeat: true`), and `markdown_callout` (`audioPreview`).
   - Melodic `AudioAbFocusTagSchema` additions: **`melody_space`**, **`chord_tone`**, **`spice_note`**, **`contour_cadence`**, and **`register_pocket`** (enabling compiler sanity checks on note-density contrast, register separation, and chord-tone/spice contrast).
   - Optional compact read-only melodic contour preview strip (`melodicContourPreview`) on `multiple_choice` (matching `PatternPreview` on drums; never described with staff/clef or verbal row/col coordinates).
   - `JudgeCriterionSchema` additions `'pitch'` and `'sustain'`.
3. **Execution phasing (`docs/specs/music-curriculum-roadmap.md` Section 5):**
   - **Phase 5a:** ship shared `pitchedBus` + `PitchedAudioSpec` + `piano_keyboard` (`RFC-003`) first so phone-speaker unmasking and synth headroom are validated live on Pixel 11 Pro during `keys-scales-and-ear` and `chords-and-progressions`.
   - **Phase 7 vertical slice:** implement `melodic_sequencer` (`RFC-005`) + playground fixtures + Playwright portrait checks -> author `melody-and-lead` Units 1–2 (unlocking Wave 2 `loop-to-track-arrangement` handoffs), playtest on phone, then ship Units 3–5.

## 4. sequential ID ledger rollout & multi-course metadata plan

- **Phase 4 status (blueprint-only):** do **NOT** pre-register `melody-and-lead` IDs in `curricula/ids.ledger.json` before lesson YAML files exist (`compile-curriculum` enforces ledger-to-compiled alignment).
- **Course registration (`curricula/melody-and-lead/course.yaml`) on Unit 1–2 launch:**
  - Declare `id: melody-and-lead`, `shortTitle: melody`, `cityTheme: eurorack`, `wave: wave-1`.
  - List Units 3–5 in `upcomingUnits` initially so the `eurorack` city lane displays upcoming rack modules cleanly below Sectors 01–02.
- **Sequential ID ledger rollout:**
  - **PR 1 (Units 1–2 — 7 lessons, 7 concepts):** register `ml-u1-*` / `ml-u2-*` `lessonId`s and their 7 `conceptId`s in `curricula/ids.ledger.json`, author lessons + 4–6 item pools, and unlock the 4 Wave 2 `loop-to-track-arrangement` handoff concepts.
  - **PR 2 (Units 3–4 — 7 lessons, 7 concepts):** register `ml-u3-*` / `ml-u4-*` IDs in `curricula/ids.ledger.json`, append Units 3–4 to `course.yaml`, and remove them from `upcomingUnits`.
  - **PR 3 (Unit 5 — 3 lessons, 3 concepts):** register `ml-u5-*` IDs, append Unit 5, and clear `upcomingUnits`.
  - Any future removal or rename MUST move the ID into `retired` or `renamed` in `curricula/ids.ledger.json`—never silently delete or reuse an ID.

## 5. course overview, cross-course handoffs & acyclic prerequisite DAG

5 units · 17 lessons · 17 concepts (strict 1-to-1 `lessonId` -> `conceptId` -> `pools/<conceptId>.yaml`). Every lesson runs **4–7 minutes** (6–7 steps) and unlocks when **every** concept in `uses:` reaches **Leitner Box >= 2** (finishing a lesson with zero failed items promotes its taught concept straight to Box 2; any failed item starts it at Box 1 for post-sleep spaced review).

| unit id | title | focus | lessons | share | wave 2 unlock role |
| :--- | :--- | :--- | :---: | :---: | :--- |
| `unit-1-rhythmic-motifs-space` | rhythmic motifs, rests & contour | 1–2 note syncopated hooks, carving silence vs. "note soup," purposeful leaps & focal peaks | 3 | 18% | **U1 handoff** (`rhythmic-motif-hooks`, `melodic-rests-and-space`) |
| `unit-2-chord-tone-targeting` | chord-tone targeting & register pocket | strong-beat `1, 3, 5` landings, weak-beat passing/neighbor glue, 2-bar guide-tone pivots, `C4–G5` register clearance | 4 | 24% | **U2 handoff** (`chord-tone-targeting`, `lead-register-clearance`) |
| `unit-3-pentatonic-and-spice` | pentatonic safety nets & modal spice | minor/major pentatonic jam frame + `allowSustain`, blues `b5`/chromatic approaches, 1-note modal color (`6`, `b7`, `7`) | 3 | 18% | parallel depth |
| `unit-4-call-response-phrasing` | 2-bar call-and-response phrasing | open vs. closed cadence endings, rhythmic reuse with pitch shift, sequence/inversion, `4&`/`4a` pickups & anticipations | 4 | 24% | parallel depth |
| `unit-5-interlock-and-lenses` | bass-lead interlock & genre lenses | bass-vs-lead pocket hocketing, 4-genre lead adaptation, unseen 2-bar ear-to-lead capstone | 3 | 18% | course capstone |

### cross-course handoff table (strictly Units 1–2 invariant)

**Parallel-play invariant (non-negotiable):** Lesson 1 is strictly gated at **Box >= 2** (no synthetic filler lessons), and **100% of incoming and outgoing cross-course `uses:` edges point strictly to Units 1–2** of prerequisite or current courses—never Unit 3+ of any sibling course.

| direction | sibling course (unit) | `conceptId` | target lesson(s) | why this handoff exists |
| :---: | :--- | :--- | :--- | :--- |
| **incoming** | `drum-sequencing` (U2) | `kick-anticipation` | `ml-u1-groove-first-motifs`, `ml-u4-pickups-and-anticipation` | syncopated `&`/`a` anticipation and `4a` pickups transfer directly to melodic hooks (transitively guarantees U1 grid/subdivisions/transcription) |
| **incoming** | `drum-sequencing` (U2) | `sixteenth-swing-pocket` | `ml-u5-bass-lead-pocket-interlock` | swung 16th `e`/`a` pocket feel required for conversational bass-lead hocketing (strictly U2; zero dependency on `drums` U3!) |
| **incoming** | `keys-scales-and-ear` (U2) | `minor-pentatonic-frame` | `ml-u1-groove-first-motifs` | 5-note minor pentatonic degrees (`1, b3, 4, 5, b7`) anchor Lesson 1 pitch rows (transitively guarantees U1 tonic/5th/3rd ear) |
| **incoming** | `keys-scales-and-ear` (U2) | `major-scale-degree-gravity` | `ml-u1-groove-first-motifs` | major scale degree gravity (`1..7`) underpins contour and strong-beat stability from U1 onward |
| **incoming** | `keys-scales-and-ear` (U2) | `natural-minor-degree-gravity` | `ml-u2-strong-beat-chord-tones` | minor `b3`/`b6`/`b7` gravity clarifies minor avoid tones vs. chord tones in U2 |
| **incoming** | `keys-scales-and-ear` (U2) | `major-pentatonic-frame` | `ml-u3-pentatonic-safety-net` | completes the minor + major pentatonic jam safety-net pair in U3 (zero lock on `keys` U4 modes!) |
| **incoming** | `chords-and-progressions` (U1) | `major-minor-triads` | `ml-u1-groove-first-motifs`, `ml-u2-strong-beat-chord-tones` | gates Course 4 upfront with basic triad literacy (`1, 3/b3, 5`) before U2 chord-tone targeting |
| **incoming** | `chords-and-progressions` (U2) | `lazy-hand-voice-leading` | `ml-u2-following-chord-changes` | minimal-motion chord-tone thinking directly parallels 1-step melodic guide-tone pivots |
| **incoming** | `chords-and-progressions` (U2) | `four-bar-harmonic-loops` | `ml-u2-following-chord-changes` | hearing moving harmonic loops enables tracking bar-by-bar chord changes in melody |
| **outgoing** | `loop-to-track-arrangement` (Wave 2) | `rhythmic-motif-hooks` (U1) | Wave 2 U1+ | recognizable hook stem to mute, tease, and re-enter across arrangement sections |
| **outgoing** | `loop-to-track-arrangement` (Wave 2) | `melodic-rests-and-space` (U1) | Wave 2 U1+ | controlling melodic density so verses, breakdowns, and drops breathe |
| **outgoing** | `loop-to-track-arrangement` (Wave 2) | `chord-tone-targeting` (U2) | Wave 2 U1+ | locking lead stems to harmonic section shifts and re-rooted loops |
| **outgoing** | `loop-to-track-arrangement` (Wave 2) | `lead-register-clearance` (U2) | Wave 2 U1+ | keeping 4-stem mixes (`drums` + `bass` + `keys`/`pad` + `lead`) unmasked on phone speakers |

*(Design safeguard note: `ml-u3-modal-color-notes` teaches Dorian `6`, Mixolydian `b7`, and leading-tone `7` directly as one added color note on top of the U2 pentatonic frame without locking on `keys-scales-and-ear` U4. Likewise, `ml-u4-open-vs-closed-endings` uses internal `chord-change-guide-tones` + `melodic-contour-shapes` and `ml-u5-bass-lead-pocket-interlock` uses `drum-sequencing` U2 `sixteenth-swing-pocket`—completely eliminating any cross-course lock on `drum-sequencing` U3.)*

### locked acyclic prerequisite DAG (`lessonId` -> `conceptId` -> `uses:`)

Every `uses:` edge points strictly backward to an earlier lesson within `melody-and-lead` or strictly to Units 1–2 of a prerequisite course (zero cycles globally):

```text
Incoming cross-course gates (STRICTLY Units 1–2, Box >= 2):
  drums U2:   kick-anticipation, sixteenth-swing-pocket
  keys U2:    minor-pentatonic-frame, major-pentatonic-frame,
              major-scale-degree-gravity, natural-minor-degree-gravity
  chords U1–2: major-minor-triads (U1), lazy-hand-voice-leading (U2), four-bar-harmonic-loops (U2)

Unit 1 (unit-1-rhythmic-motifs-space)
  ml-u1-groove-first-motifs        -> rhythmic-motif-hooks
    uses: [kick-anticipation, minor-pentatonic-frame, major-scale-degree-gravity, major-minor-triads]
  ml-u1-space-beats-note-soup      -> melodic-rests-and-space
    uses: [rhythmic-motif-hooks]
  ml-u1-contour-and-leaps          -> melodic-contour-shapes
    uses: [melodic-rests-and-space]

Unit 2 (unit-2-chord-tone-targeting)
  ml-u2-strong-beat-chord-tones    -> chord-tone-targeting
    uses: [melodic-rests-and-space, major-minor-triads, natural-minor-degree-gravity]
  ml-u2-passing-and-neighbor-glue  -> passing-neighbor-glue
    uses: [chord-tone-targeting, melodic-contour-shapes]
  ml-u2-following-chord-changes    -> chord-change-guide-tones
    uses: [passing-neighbor-glue, lazy-hand-voice-leading, four-bar-harmonic-loops]
  ml-u2-register-and-pocket-clearance -> lead-register-clearance
    uses: [chord-tone-targeting]
  ══════════════════════════════════════════════════════════════════════════════════
  ▲ U1–U2 OUTGOING HANDOFF BOUNDARY -> unlocks Wave 2 `loop-to-track-arrangement`:
    rhythmic-motif-hooks, melodic-rests-and-space,
    chord-tone-targeting, lead-register-clearance
  ══════════════════════════════════════════════════════════════════════════════════

Unit 3 (unit-3-pentatonic-and-spice)
  ml-u3-pentatonic-safety-net      -> pentatonic-improv-frame
    uses: [chord-change-guide-tones, major-pentatonic-frame]
  ml-u3-blues-and-chromatic-spice  -> blues-chromatic-approach
    uses: [pentatonic-improv-frame, passing-neighbor-glue]
  ml-u3-modal-color-notes          -> modal-spice-targeting
    uses: [pentatonic-improv-frame]

Unit 4 (unit-4-call-response-phrasing)
  ml-u4-open-vs-closed-endings     -> open-closed-cadence-phrasing
    uses: [chord-change-guide-tones, melodic-contour-shapes]
  ml-u4-motif-reuse-pitch-shift    -> rhythmic-motif-transposition
    uses: [open-closed-cadence-phrasing, rhythmic-motif-hooks]
  ml-u4-sequence-and-inversion     -> melodic-sequence-inversion
    uses: [rhythmic-motif-transposition, melodic-contour-shapes]
  ml-u4-pickups-and-anticipation   -> melodic-pickup-anticipation
    uses: [open-closed-cadence-phrasing, kick-anticipation]

Unit 5 (unit-5-interlock-and-lenses)
  ml-u5-bass-lead-pocket-interlock -> bass-lead-pocket-interlock
    uses: [lead-register-clearance, melodic-pickup-anticipation, sixteenth-swing-pocket]
  ml-u5-genre-lead-lenses          -> genre-lead-adaptation
    uses: [bass-lead-pocket-interlock, modal-spice-targeting, rhythmic-motif-transposition]
  ml-u5-ear-to-lead-capstone       -> two-bar-lead-transcription
    uses: [genre-lead-adaptation, blues-chromatic-approach, melodic-sequence-inversion]
```

## 6. detailed specification: Units 1–5 (all 17 lessons)

Every lesson below obeys `PEDAGOGY_PLAYBOOK.md`: **sound-before-symbol** progression (contrastive listening -> brief verbal naming -> misconception diagnosis -> fading construction), `estimatedMinutes` `4–7` (6–7 steps), `<= 2` consecutive identical graded block types, **zero back-to-back `markdown_callout` steps**, `shuffleOptions: true` + snake_case `diagnosticTag` on every `multiple_choice` distractor, genuine 2-bar contrast clips (`bars: 2`, `resolveDownbeat: false` for state shifts; `resolveDownbeat: true` for turnaround/call-response clips) on comparative `multiple_choice` steps, **zero verbal grid-coordinate MC options**, `pitchRows` strictly `2–6` in `C4–A5`, and `bpm <= 118` on all `16th` melodic steps.

---

### Unit 1 (`unit-1-rhythmic-motifs-space`): rhythmic motifs, rests & contour

**Unit goal:** break the "scale-running" reflex immediately—prove that syncopated rhythm, deliberate silence, and one purposeful focal peak create a sticky hook before expanding harmonic complexity.

#### 1.1 `ml-u1-groove-first-motifs` (`4 min`, 6 steps)
- `teaches: [rhythmic-motif-hooks]`
- `uses: [kick-anticipation, minor-pentatonic-frame, major-scale-degree-gravity, major-minor-triads]`
- **theory anchor:** a syncopated 1–2 note rhythm (`1` & `5`, or `1` & `b3`) riding the same `&` anticipations as a kick drum already reads as a memorable hook—rhythm carries hook identity before pitch variety does.
- **off-phone bridge (callout):** *OP-1 / M8:* sequence just `1` and `5` with empty rests before touching other pitches; *keys / guitar / bass:* jam 2 minutes over a drum loop using only root `1` and `5`.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: melody_space`, `bpm: 100`, `swing: 0`, `A minor`, drums + `pad` `Am` + `square_lead`): square on-beat quarter-note melody (`1, 2, 3, 4`) vs. syncopated `1, 1&, 2&, 4` hook using only `A4 (1)` and `E5 (5)` (`correctChoice: B`).
  2. `markdown_callout` (with `audioPreview` of the 2-note syncopated hook): introduces `melodic_sequencer`'s `8th`-note 2-page layout (`beats 1–2 | beats 3–4`) and explains why offbeat `&` anticipations make a 2-note motif sticky; includes 1-line OP-1/M8/keys bridge.
  3. `multiple_choice` (`shuffleOptions: true`, 2-bar contrast `audio`, `bars: 2`, `resolveDownbeat: false`, `A minor`, `100 bpm`): Bar 1 plays square `1, 2, 3, 4` on `A4/E5` -> Bar 2 switches to the syncopated `1, 1&, 2&, 4` rhythm using the exact same two pitches. Prompt asks why Bar 2 suddenly feels like a hook:
     - correct: `offbeat & anticipations give the 2 notes bounce`
     - distractors: `static_downbeat_melody` (`bar 2 added four extra scale notes`), `note_soup_zero_rests` (`bar 2 filled every 8th step nonstop`), `confuses_swing_with_tempo` (`bar 2 sped up the groove bpm`).
  4. `melodic_sequencer` (`resolution: '8th'`, `bpm: 98`, `swing: 0`, `keyContext: { tonic: 'A', mode: 'pentatonic_minor' }`, 2 `pitchRows`: `[E5 (5), A4 (1)]`, `allowSustain: false`, `judge: ['pitch']`, `chordToneHints: 'tonic_only'`, `allowPlayTarget: true`, `starterNotes`: beats 1–2 pre-filled): guided completion — place the `2&` and `4` syncopated hits on `beats 3–4` to match `play target`.
  5. `audio_ab_compare` (`focusTag: melody_space`, `bpm: 104`, `swing: 0`, `C major`, 2 pitches `C5 (1)` & `G4 (5)`): steady downbeat march vs. `1, 2&, 3&` syncopated 2-note riff (`correctChoice: B`).
  6. `melodic_sequencer` (`resolution: '8th'`, `bpm: 102`, `swing: 0`, `keyContext: { tonic: 'D', mode: 'pentatonic_minor' }`, 2 `pitchRows`: `[A4 (5), D4 (1)]`, `allowSustain: false`, `judge: ['pitch']`, `chordToneHints: 'tonic_only'`, `allowPlayTarget: true`, blank): independent 2-note syncopated hook transcription by ear.
- **diagnostic distractors:** `static_downbeat_melody`, `note_soup_zero_rests`, `confuses_swing_with_tempo`, `melodic_grid_step_shift`, `melodic_grid_pitch_off_by_one`.

#### 1.2 `ml-u1-space-beats-note-soup` (`5 min`, 6 steps)
- `teaches: [melodic-rests-and-space]`
- `uses: [rhythmic-motif-hooks]`
- **theory anchor:** continuous wall-to-wall 8th notes ("note soup") erase phrasing and bury the backbeat; carving 2–4 silent steps (`<= 55%` step density) after a short motif lets the hook register and exposes the snare/groove underneath.
- **off-phone bridge (callout):** *M8 / keys / guitar:* force a full 2-beat silent pause after every 3–4 note riff so the snare backbeat answers your phrase.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: melody_space`, `bpm: 96`, `swing: 0`, `A minor`): 8/8 packed scalar "note soup" run (`A4–C5–D5–E5–D5–C5–A4–G4`) vs. 4-note motif (`A4, C5, E5, C5`) with beats `3–4` left resting over the backbeat (`correctChoice: B`).
  2. `markdown_callout` (with `audioPreview`): names "note soup" vs. breathing space (`rests`) and explains how leaving gaps around beat 2/4 snares makes short hooks feel intentional.
  3. `multiple_choice` (`shuffleOptions: true`, 2-bar contrast `audio`, `bars: 2`, `resolveDownbeat: false`, `96 bpm`): Bar 1 plays a packed 8/8 continuous run -> Bar 2 strips four clutter notes to leave beats `3&–4&` open. Diagnose why Bar 2 reads more clearly as a lead hook:
     - correct: `silent rests frame the motif and expose the groove`
     - distractors: `note_soup_zero_rests` (`bar 2 played faster 16th-note runs`), `register_clash_with_bass_chords` (`bar 2 dropped the lead an octave lower`), `static_downbeat_melody` (`bar 2 moved every note onto beat 1`).
  4. `melodic_sequencer` (`resolution: '8th'`, `bpm: 96`, `swing: 0`, `keyContext: { tonic: 'A', mode: 'pentatonic_minor' }`, 3 `pitchRows`: `[E5 (5), C5 (b3), A4 (1)]`, `allowSustain: false`, `judge: ['pitch']`, `chordToneHints: 'tonic_only'`, `allowPlayTarget: true`, `starterNotes` = packed 8-step clutter bar): subtractive repair — tap to remove the 4 clutter notes so the sparse 4-note hook matches `play target`.
  5. `melodic_sequencer` (`resolution: '8th'`, `bpm: 102`, `swing: 0`, `keyContext: { tonic: 'E', mode: 'pentatonic_minor' }`, 3 `pitchRows`: `[B4 (5), G4 (b3), E4 (1)]`, `allowSustain: false`, `judge: ['pitch']`, `chordToneHints: 'tonic_only'`, `allowPlayTarget: true`, blank): build a sparse 4-note motif with deliberate mid-bar rest by ear.
  6. `audio_ab_compare` (`focusTag: melody_space`, `bpm: 106`, `swing: 0`, `G major`): 7/8 crowded arpeggio blur vs. crisp 3-note hook with wide breathing room (`correctChoice: B`).
- **diagnostic distractors:** `note_soup_zero_rests`, `static_downbeat_melody`, `register_clash_with_bass_chords`, `melodic_grid_step_shift`, `melodic_grid_pitch_off_by_one`.

#### 1.3 `ml-u1-contour-and-leaps` (`5 min`, 6 steps)
- `teaches: [melodic-contour-shapes]`
- `uses: [melodic-rests-and-space]`
- **theory anchor:** sticky lines balance **one purposeful leap** (4th, 5th, or octave) to a single clear focal peak with **stepwise recovery** back down (arch, rising ramp, or pendulum), avoiding both flat stepwise wandering and jagged back-to-back wide jumps.
- **off-phone bridge (callout):** *OP-1 / keys / guitar:* pick one highest "peak" note per bar, leap up to it once, then step gently back down—never jump wildly on every single note.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: contour_cadence`, `bpm: 100`, `swing: 0`, `A minor`): flat 2-note adjacent wobble (`A4–C5–A4–C5`) vs. clear upward 5th leap to focal peak + stepwise recovery (`A4 -> E5 -> D5 -> C5`) (`correctChoice: B`).
  2. `markdown_callout` (with `audioPreview`): names melodic contour shapes (arch, ramp, pendulum) and the leap-then-step recovery rule.
  3. `multiple_choice` (`shuffleOptions: true`, `audio` + compact read-only `melodicContourPreview` strip, `A minor`, `100 bpm`): hear and view an arch phrase leaping from `1` up to `1'` then stepping down `5 -> 4 -> b3`, and classify its shape:
     - correct: `arch — single leap up, stepwise recovery down`
     - distractors: `aimless_stepwise_wandering` (`flat meander hovering on adjacent notes`), `oversized_disconnected_leaps` (`jagged leaps jumping up and down every step`), `note_soup_zero_rests` (`continuous wall of notes with zero contour`).
  4. `melodic_sequencer` (`resolution: '8th'`, `bpm: 98`, `swing: 0`, `keyContext: { tonic: 'A', mode: 'pentatonic_minor' }`, 5 `pitchRows`: `[A5 (1'), E5 (5), D5 (4), C5 (b3), A4 (1)]`, `lockedRhythmSteps: [0, 2, 3, 5]`, `allowSustain: false`, `judge: ['pitch']`, `chordToneHints: 'tonic_only'`, `allowPlayTarget: true`): locked-rhythm pitch placement — shape the leap-to-peak arch on the 4 active slots by ear.
  5. `audio_ab_compare` (`focusTag: contour_cadence`, `bpm: 104`, `swing: 0`, `D minor`): clean 5th leap + stepwise landing vs. jagged back-to-back octave/5th jumps with no recovery (`oversized_disconnected_leaps`, `correctChoice: A`).
  6. `melodic_sequencer` (`resolution: '8th'`, `bpm: 100`, `swing: 0`, `keyContext: { tonic: 'G', mode: 'pentatonic_minor' }`, 5 `pitchRows`: `[G5 (1'), D5 (5), C5 (4), Bb4 (b3), G4 (1)]`, `allowSustain: false`, `judge: ['pitch']`, `chordToneHints: 'tonic_only'`, `allowPlayTarget: true`, blank): independent 1-bar leap-and-step contour transcription by ear.
- **diagnostic distractors:** `aimless_stepwise_wandering`, `oversized_disconnected_leaps`, `note_soup_zero_rests`, `melodic_grid_pitch_off_by_one`, `melodic_grid_step_shift`.

---

### Unit 2 (`unit-2-chord-tone-targeting`): chord-tone targeting & register pocket

**Unit goal:** anchor melodies cleanly to strong-beat chord tones (`1, 3, 5`), bridge them with weak-beat passing/neighbor glue, track moving chord loops by 1-step guide-tone pivots, and separate lead register cleanly above bass and chords—completing the Wave 2 `loop-to-track-arrangement` handoff.

#### 2.1 `ml-u2-strong-beat-chord-tones` (`5 min`, 7 steps)
- `teaches: [chord-tone-targeting]`
- `uses: [melodic-rests-and-space, major-minor-triads, natural-minor-degree-gravity]`
- **theory anchor:** beats `1` and `3` carry harmonic gravity; landing on the active chord's `1`, `3` (`b3`), or `5` locks the lead into the harmony, whereas landing and parking on an avoid tone (`4` over major `I`, `b6` over minor `i`) creates an unintended semitone rub against the sustained triad.
- **off-phone bridge (callout):** *keys / guitar:* hold a chord in the left hand (or looper) and test landing on `3` vs. `4` on beat 1—hear how `3` snaps into focus while `4` rubs.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: chord_tone`, `bpm: 96`, `swing: 0`, `C major`, sustained `C` triad pad `E3–G3–C4` + drums): beat-1 & beat-3 landings on chord tones `E4 (3)` and `G4 (5)` vs. beat-1 landing on clashing avoid tone `F4 (4)` (`correctChoice: A`).
  2. `markdown_callout` (with `audioPreview`): introduces `chordToneHints: 'full'` (cyan left rail + `●` badge marking the active chord's `1, 3, 5` rows) and names strong-beat chord tones vs. avoid tones.
  3. `multiple_choice` (`shuffleOptions: true`, 2-bar contrast `audio`, `bars: 2`, `resolveDownbeat: false`, `C major`, `96 bpm`): Bar 1 lands cleanly on `E4 (3)` -> Bar 2 shifts beat 1 up a half-step onto `F4 (4)` against the `C` triad. Diagnose why Bar 2 suddenly clashes:
     - correct: `beat 1 lands on non-chord avoid tone 4`
     - distractors: `note_soup_zero_rests` (`bar 2 packed too many notes with no rests`), `register_clash_with_bass_chords` (`bar 2 dropped below the bass register`), `static_downbeat_melody` (`bar 2 removed all syncopation`).
  4. `melodic_sequencer` (`resolution: '8th'`, `bpm: 96`, `swing: 0`, `keyContext: { tonic: 'C', mode: 'major' }`, 5 `pitchRows`: `[A4 (6), G4 (5), F4 (4), E4 (3), C4 (1)]`, `chordToneHints: 'full'`, `allowSustain: false`, `judge: ['pitch']`, `lockedNotes` holds safe offbeats, `starterNotes` puts clashing `F4 (4)` on beat 1): surgical repair — shift the single clashing beat-1 note onto `E4 (3)` matching `play target`.
  5. `melodic_sequencer` (`resolution: '8th'`, `bpm: 98`, `swing: 0`, `keyContext: { tonic: 'G', mode: 'major' }`, 5 `pitchRows`: `[E5 (6), D5 (5), C5 (4), B4 (3), G4 (1)]`, `chordToneHints: 'full'`, `lockedRhythmSteps: [0, 3, 4, 6]`, `allowSustain: false`, `judge: ['pitch']`, `allowPlayTarget: true`): locked-rhythm strong-beat chord-tone targeting over `G` major.
  6. `audio_ab_compare` (`focusTag: chord_tone`, `bpm: 94`, `swing: 0`, `A minor`, sustained `Am` pad): clean beat-1 & beat-3 landings on `C5 (b3)` & `E5 (5)` vs. beat-3 clash on `F5 (b6)` (`correctChoice: A`).
  7. `melodic_sequencer` (`resolution: '8th'`, `bpm: 94`, `swing: 0`, `keyContext: { tonic: 'A', mode: 'minor' }`, 5 `pitchRows`: `[F5 (b6), E5 (5), D5 (4), C5 (b3), A4 (1)]`, `chordToneHints: 'tonic_only'`, `lockedRhythmSteps: [0, 2, 4, 7]`, `allowSustain: false`, `judge: ['pitch']`, `allowPlayTarget: true`): faded hints (`tonic_only`) — land chord tones over `A minor` by ear.
- **diagnostic distractors:** `strong_beat_avoid_tone`, `note_soup_zero_rests`, `register_clash_with_bass_chords`, `static_downbeat_melody`, `melodic_grid_pitch_off_by_one`.

#### 2.2 `ml-u2-passing-and-neighbor-glue` (`5 min`, 6 steps)
- `teaches: [passing-neighbor-glue]`
- `uses: [chord-tone-targeting, melodic-contour-shapes]`
- **theory anchor:** non-chord scale degrees (`2`, `4`, `6`, `b7`) sound smooth and melodic when placed on weak subdivisions (`&`) bridging between two strong-beat chord tones: a **passing tone** walks straight through (`1 -> 2 -> 3` or `3 -> 4 -> 5`), while a **neighbor turn** steps away and returns (`5 -> 6 -> 5`).
- **off-phone bridge (callout):** *M8 / keys / guitar:* anchor beats 1 & 3 on chord tones, then connect them with a single quick scale step on `1&` or `2&`—passing walks forward, neighbor steps out and right back.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: chord_tone`, `bpm: 98`, `swing: 0`, `C major`): blocky chord-tone-only outline (`C4, E4, G4, E4`) vs. smooth line connecting chord tones with weak-beat passing `D4 (2)` and neighbor `A4 (6)` glue (`correctChoice: B`).
  2. `markdown_callout` (with `audioPreview`): contrasts weak-beat passing glue (`1 -> 2 -> 3`) and neighbor turns (`5 -> 6 -> 5`) against strong-beat avoid clashes.
  3. `multiple_choice` (`shuffleOptions: true`, `audio` + compact `melodicContourPreview` strip, `C major`, `98 bpm`): hear a phrase playing `G4 (5)` on beat 3 -> `A4 (6)` on `3&` -> `G4 (5)` on beat 4, and diagnose its melodic motion:
     - correct: `weak-beat neighbor turn stepping up and back`
     - distractors: `strong_beat_avoid_tone` (`clashing avoid tone parked on beat 1`), `weak_beat_chord_tone_only` (`wide chord-tone jump with no stepwise glue`), `aimless_stepwise_wandering` (`descending passing scale run to the tonic`).
  4. `melodic_sequencer` (`resolution: '8th'`, `bpm: 96`, `swing: 0`, `keyContext: { tonic: 'C', mode: 'major' }`, 6 `pitchRows`: `[A4 (6), G4 (5), F4 (4), E4 (3), D4 (2), C4 (1)]`, `chordToneHints: 'full'`, `lockedNotes` fixes strong-beat chord tones `C4 (1)`, `E4 (3)`, `G4 (5)`, `allowSustain: false`, `judge: ['pitch']`, `allowPlayTarget: true`): fill the weak-beat passing (`2`, `4`) and neighbor (`6`) bridges between locked anchors by ear.
  5. `audio_ab_compare` (`focusTag: contour_cadence`, `bpm: 100`, `swing: 0`, `D minor`): ascending passing bridge (`1 -> 2 -> b3`) vs. neighbor turn (`5 -> 4 -> 5`) over `Dm` (`correctChoice: A`).
  6. `melodic_sequencer` (`resolution: '8th'`, `bpm: 98`, `swing: 0`, `keyContext: { tonic: 'G', mode: 'major' }`, 6 `pitchRows`: `[E5 (6), D5 (5), C5 (4), B4 (3), A4 (2), G4 (1)]`, `chordToneHints: 'tonic_only'`, `allowSustain: false`, `judge: ['pitch']`, `allowPlayTarget: true`, blank): independent 1-bar ear transcription combining strong-beat chord tones and weak-beat stepwise glue.
- **diagnostic distractors:** `strong_beat_avoid_tone`, `weak_beat_chord_tone_only`, `aimless_stepwise_wandering`, `melodic_grid_pitch_off_by_one`, `melodic_grid_step_shift`.

#### 2.3 `ml-u2-following-chord-changes` (`6 min`, 7 steps)
- `teaches: [chord-change-guide-tones]`
- `uses: [passing-neighbor-glue, lazy-hand-voice-leading, four-bar-harmonic-loops]`
- **theory anchor:** when a 2-bar loop shifts chords (e.g. `Am -> F`, `C -> G`, or `Am -> G`), nudging just one strong-beat target by 1–2 scale steps onto the new chord's `3`/`b3` or `5` **guide tone** makes the melody spell the chord progression cleanly—just like lazy-hand voice leading on chords.
- **off-phone bridge (callout):** *OP-1 / M8:* clone Bar 1's lead phrase onto Bar 2 and nudge only the beat-1 note 1–2 steps onto the new chord's 3rd; *keys / guitar:* aim for the new chord's 3rd whenever the bass root moves.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: chord_tone`, 2-bar loop `Am | F`, `bpm: 94`, `swing: 0`, `resolveDownbeat: true`): Bar 2 freezes statically on `E5` (7th tension / static hang) vs. Bar 2 pivoting smoothly by 1 step onto `F5` / `C5` chord tones of `F` (`correctChoice: B`).
  2. `markdown_callout` (with 2-bar `audioPreview`): introduces `bar1Context` 2-bar mode (Bar 1 locked call over Chord 1 -> Bar 2 editable over Chord 2) and dynamic per-bar `chordToneHints`.
  3. `multiple_choice` (`shuffleOptions: true`, 2-bar contrast `audio`, `bars: 2`, `resolveDownbeat: false`, `C -> G`, `96 bpm`): Bar 1 lands on `E4 (3 of C)` over `C` -> Bar 2 stays stubbornly on `E4` over `G` instead of stepping down to `D4 (5 of G)` or `B4 (3 of G)`. Diagnose why Bar 2 loses harmonic lock:
     - correct: `melody stayed frozen instead of stepping to G's chord tone`
     - distractors: `oversized_disconnected_leaps` (`melody jumped an octave too high in bar 2`), `note_soup_zero_rests` (`melody packed continuous notes across bar 2`), `register_clash_with_bass_chords` (`bass and melody switched octaves in bar 2`).
  4. `melodic_sequencer` (`bar1Context` 2-bar `Am -> F`, `resolution: '8th'`, `bpm: 94`, `swing: 0`, `keyContext: { tonic: 'A', mode: 'minor' }`, 6 `pitchRows`: `[F5 (b6), E5 (5), D5 (4), C5 (b3), B4 (2), A4 (1)]`, `chordToneHints: 'full'`, `bar2Starter: 'copy_bar1'`, `resolveDownbeat: true`, `allowSustain: false`, `judge: ['pitch']`): guided repair — pivot Bar 2's strong-beat landing onto `F`'s highlighted guide tone (`F5`/`A4`) matching `play target`.
  5. `melodic_sequencer` (`bar1Context` 2-bar `C -> G`, `resolution: '8th'`, `bpm: 96`, `swing: 0`, `keyContext: { tonic: 'C', mode: 'major' }`, 6 `pitchRows`: `[C5 (1'), B4 (7), G4 (5), F4 (4), E4 (3), D4 (2)]`, `chordToneHints: 'tonic_only'`, `lockedRhythmSteps: [0, 2, 4, 6]`, `resolveDownbeat: true`, `allowSustain: false`, `judge: ['pitch']`): locked-rhythm Bar 2 guide-tone targeting over `G` major.
  6. `audio_ab_compare` (`focusTag: chord_tone`, 2-bar `Am -> G`, `bpm: 98`, `resolveDownbeat: true`): smooth 1-step pivot (`C5 -> B4`, `E5 -> D5`) vs. disconnected wide jump across the chord change (`correctChoice: A`).
  7. `melodic_sequencer` (`bar1Context` 2-bar `Am -> G`, `resolution: '8th'`, `bpm: 96`, `swing: 0`, `keyContext: { tonic: 'A', mode: 'minor' }`, 6 `pitchRows`: `[G5 (b7), E5 (5), D5 (4), C5 (b3), B4 (2), A4 (1)]`, `chordToneHints: 'none'`, `bar2Starter: 'empty'`, `resolveDownbeat: true`, `allowSustain: false`, `judge: ['pitch']`): faded hints (`none`) — transcribe Bar 2's guide-tone pivot by ear.
- **diagnostic distractors:** `static_pitch_ignores_chord_change`, `strong_beat_avoid_tone`, `oversized_disconnected_leaps`, `note_soup_zero_rests`, `register_clash_with_bass_chords`.

#### 2.4 `ml-u2-register-and-pocket-clearance` (`5 min`, 6 steps)
- `teaches: [lead-register-clearance]`
- `uses: [chord-tone-targeting]`
- **theory anchor:** low-mid frequencies below `~300 Hz` (`C3–G3`) crowd instantly on phone speakers and live amps; placing leads cleanly in **`C4–G5`** (an octave above bass `E2–G3` and above mid-low chords) and letting heavy beat-1 bass impacts breathe before the lead enters on `1&` or `2&` yields instant mix separation.
- **off-phone bridge (callout):** *M8 / keys:* keep chord shells in octave 3 and melodies in octave 4–5; *guitar:* play lead hooks above the 12th fret (or top 2–3 strings) over a bassist so you never fight their low-mid zone.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: register_pocket`, `bpm: 94`, `swing: 0`, `A minor`, busy `bass` `E2–A2` + `keys` `A3–E4` + drums): identical lead line buried down in `A3–E4` colliding with bass/chords vs. lifted cleanly an octave up into `A4–E5` (`correctChoice: B`).
  2. `markdown_callout` (with `audioPreview`): maps the vertical mix stack (`bass E2–G3` < `chords C3–E5` < `lead C4–G5` < `hat >= 5.8 kHz`) and introduces `showBassOnsets: true` (read-only bass tick markers along the phrase strip).
  3. `multiple_choice` (`shuffleOptions: true`, 2-bar contrast `audio`, `bars: 2`, `resolveDownbeat: false`, `A minor`, `94 bpm`): Bar 1 plays the lead muffled in `A3–E4` -> Bar 2 lifts the exact same notes up to `A4–E5`. Diagnose why Bar 2 suddenly cuts cleanly through the phone speaker:
     - correct: `lifting the lead to C4–G5 clears bass and chord mud`
     - distractors: `strong_beat_avoid_tone` (`bar 2 swapped avoid tones for chord tones`), `note_soup_zero_rests` (`bar 2 deleted half the melody notes`), `static_downbeat_melody` (`bar 2 pushed the lead onto offbeat 16ths`).
  4. `melodic_sequencer` (`resolution: '8th'`, `bpm: 94`, `swing: 0`, `keyContext: { tonic: 'A', mode: 'pentatonic_minor' }`, 5 `pitchRows`: `[A5 (1'), G5 (b7), E5 (5), C5 (b3), A4 (1)]`, `showBassOnsets: true`, `chordToneHints: 'tonic_only'`, `allowSustain: false`, `judge: ['pitch']`, `starterNotes` puts a beat-1 hit colliding with heavy bass): clear beat 1 and reshape the lead entry onto `1&` and `2&` in `C4–G5` matching `play target`.
  5. `audio_ab_compare` (`focusTag: register_pocket`, `bpm: 98`, `swing: 0`, `E minor`, heavy beat-1 & beat-3 bass hits): lead stomping directly on beats 1 & 3 vs. lead entering cleanly on `1&` & `3&` above the bass (`correctChoice: B`).
  6. `melodic_sequencer` (`resolution: '8th'`, `bpm: 96`, `swing: 0`, `keyContext: { tonic: 'E', mode: 'pentatonic_minor' }`, 5 `pitchRows`: `[E5 (1'), D5 (b7), B4 (5), G4 (b3), E4 (1)]`, `showBassOnsets: true`, `chordToneHints: 'none'`, `allowSustain: false`, `judge: ['pitch']`, blank): independent upper-register lead hook clearing heavy downbeat bass hits by ear.
- **diagnostic distractors:** `register_clash_with_bass_chords`, `locks_step_for_step_with_bass`, `strong_beat_avoid_tone`, `note_soup_zero_rests`, `melodic_grid_step_shift`.

---

### Unit 3 (`unit-3-pentatonic-and-spice`): pentatonic safety nets & modal spice

**Unit goal:** equip the learner with a zero-freeze live-jam vocabulary—5-note minor/major pentatonic safety nets with expressive sustained holds (`allowSustain: true`), plus one intentional blues or modal color note for instant grit or mood shifts.

#### 3.1 `ml-u3-pentatonic-safety-net` (`5 min`, 7 steps)
- `teaches: [pentatonic-improv-frame]`
- `uses: [chord-change-guide-tones, major-pentatonic-frame]`
- **theory anchor:** minor (`1, b3, 4, 5, b7`) and major (`1, 2, 3, 5, 6`) pentatonic strip out the two half-step avoid clashes, making all 5 notes consonant across an entire diatonic progression so live focus stays on groove and phrasing. Holding a target chord tone across 2–3 steps (`allowSustain: true`) adds singing weight that staccato 1-step blips lack.
- **off-phone bridge (callout):** *M8 / keys / guitar:* lock into the 5 pentatonic tones over a looping progression and let the last note of every phrase sustain for 2 beats instead of cutting it off dry.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: melody_space`, `bpm: 92`, `swing: 0`, `A minor`, `Am -> G -> F` backing): identical minor-pentatonic phrase played as stiff 1-step staccato 8ths vs. holding the final `E5 (5)` / `A4 (1)` target notes for 2–3 steps (`correctChoice: B`).
  2. `markdown_callout` (with `audioPreview`): explains why 5-note minor & major pentatonics stay clash-free across chord loops and introduces the **`350 ms` long-press duration popover (`1 | 2 | 3 | 4` steps)** (`allowSustain: true`, `judge: ['pitch', 'sustain']`).
  3. `multiple_choice` (`shuffleOptions: true`, `audio`, `A minor` `Am -> G -> F`, `92 bpm`): why do all 5 minor-pentatonic notes work cleanly across every chord in `i–bVII–bVI` without clashing?
     - correct: `it removes the two half-step avoid tones`
     - distractors: `pentatonic_rigid_box` (`it only contains tonic and 5th power notes`), `strong_beat_avoid_tone` (`it forces every chord to stay on tonic`), `confuses_modal_spice_degree` (`it uses chromatic b5 and 7 on every beat`).
  4. `melodic_sequencer` (`resolution: '8th'`, `bpm: 92`, `swing: 0`, `keyContext: { tonic: 'A', mode: 'pentatonic_minor' }`, 5 `pitchRows`: `[G5 (b7), E5 (5), D5 (4), C5 (b3), A4 (1)]`, `allowSustain: true`, `judge: ['pitch', 'sustain']`, `chordToneHints: 'tonic_only'`, `starterNotes` pre-places all target pitches at `durationSteps: 1`): focused sustain drill — long-press the two phrase-ending notes to `2` and `3` steps matching `play target`.
  5. `audio_ab_compare` (`focusTag: chord_tone`, `bpm: 96`, `swing: 0`, `G major` `G -> D -> Em -> C`): bright major-pentatonic hook (`1, 2, 3, 5, 6`) vs. minor-pentatonic mismatch over a bright major loop (`correctChoice: A`).
  6. `melodic_sequencer` (`resolution: '8th'`, `bpm: 96`, `swing: 0`, `keyContext: { tonic: 'G', mode: 'pentatonic_major' }`, 5 `pitchRows`: `[E5 (6), D5 (5), B4 (3), A4 (2), G4 (1)]`, `allowSustain: true`, `judge: ['pitch', 'sustain']`, `chordToneHints: 'tonic_only'`, blank): transcribe a sustained major-pentatonic hook by ear.
  7. `melodic_sequencer` (`bar1Context` 2-bar `Am -> G`, `resolution: '8th'`, `bpm: 94`, `swing: 0`, `keyContext: { tonic: 'A', mode: 'pentatonic_minor' }`, 5 `pitchRows`: `[G5 (b7), E5 (5), D5 (4), C5 (b3), A4 (1)]`, `allowSustain: true`, `judge: ['pitch', 'sustain']`, `chordToneHints: 'none'`, `bar2Starter: 'empty'`, `resolveDownbeat: true`): Bar 2 sustained minor-pentatonic response over a moving chord change.
- **diagnostic distractors:** `melodic_sustain_mismatch`, `pentatonic_rigid_box`, `strong_beat_avoid_tone`, `confuses_modal_spice_degree`, `melodic_grid_pitch_off_by_one`.

#### 3.2 `ml-u3-blues-and-chromatic-spice` (`5 min`, 6 steps)
- `teaches: [blues-chromatic-approach]`
- `uses: [pentatonic-improv-frame, passing-neighbor-glue]`
- **theory anchor:** dropping the **`b5` blue note** (or a weak-beat chromatic approach a half-step below `3`/`5`) into the minor pentatonic adds instant blues/hip-hop grit—provided it sits on a weak subdivision and resolves promptly into `5` or `4` rather than parking unresolved on a strong beat.
- **off-phone bridge (callout):** *guitar / synth / M8:* treat `b5` as a stepping stone, never a couch—on guitar bend slightly from `4` toward `b5` into `5`, or on M8 trigger a fast `P` glide from `b5` into `5` on a weak 16th.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: spice_note`, `bpm: 90`, `swing: 0`, `A minor`): pure 5-note minor pentatonic riff vs. identical riff adding a crisp weak-beat `Eb5 (b5) -> D5 (4)` blues turn (`correctChoice: B`).
  2. `markdown_callout` (with `audioPreview`): introduces the 6-row blues grid (`5` pentatonic + `1` `b5` row) and states the quick-resolution rule (plus 1-line pitch-bend/M8 glide scope boundary).
  3. `multiple_choice` (`shuffleOptions: true`, 2-bar contrast `audio`, `bars: 2`, `resolveDownbeat: false`, `A minor`, `90 bpm`): Bar 1 slips `Eb5 (b5)` briefly on `2&` into `D5 (4)` -> Bar 2 parks and holds `Eb5 (b5)` across beat 3. Diagnose why Bar 2 sounds painfully sour instead of bluesy:
     - correct: `b5 parked and held on a strong beat unresolved`
     - distractors: `pentatonic_rigid_box` (`bar 2 stayed strictly inside the 5 pentatonic notes`), `register_clash_with_bass_chords` (`bar 2 dropped into the low bass register`), `melodic_sustain_mismatch` (`bar 2 played every note too short and staccato`).
  4. `melodic_sequencer` (`resolution: '8th'`, `bpm: 90`, `swing: 0`, `keyContext: { tonic: 'A', mode: 'pentatonic_minor' }`, 6 `pitchRows`: `[G5 (b7), E5 (5), Eb5 (b5), D5 (4), C5 (b3), A4 (1)]`, `lockedNotes` holds surrounding `E5`/`C5`/`A4`, `allowSustain: true`, `judge: ['pitch', 'sustain']`, `chordToneHints: 'tonic_only'`): insert the weak-beat `b5 -> 4` blues slip by ear.
  5. `audio_ab_compare` (`focusTag: spice_note`, `bpm: 94`, `swing: 0.45`, `E minor`): plain pentatonic leap `G4 -> B4` vs. weak-16th chromatic approach `Bb4 (b5) -> B4 (5)` (`correctChoice: B`).
  6. `melodic_sequencer` (`resolution: '16th'`, `bpm: 92`, `swing: 0.45`, `keyContext: { tonic: 'E', mode: 'pentatonic_minor' }`, 6 `pitchRows`: `[D5 (b7), B4 (5), Bb4 (b5), A4 (4), G4 (b3), E4 (1)]`, `allowSustain: true`, `judge: ['pitch', 'sustain']`, `chordToneHints: 'none'`, blank): transcribe a swung 16th blues-spice riff (`bpm <= 118`) resolving `b5` cleanly into `5` and `4`.
- **diagnostic distractors:** `spice_note_held_unresolved`, `pentatonic_rigid_box`, `melodic_sustain_mismatch`, `register_clash_with_bass_chords`, `melodic_grid_pitch_off_by_one`.

#### 3.3 `ml-u3-modal-color-notes` (`6 min`, 7 steps)
- `teaches: [modal-spice-targeting]`
- `uses: [pentatonic-improv-frame]` *(strictly no lock on `keys-scales-and-ear` U4!)*
- **theory anchor:** adding just **one** outside color degree to the 5-note pentatonic flips a loop's entire emotional mood without memorizing 7-note mode charts: **Dorian raised `6`** adds bright funky/indie lift over minor `i–IV` (`Am -> D`); **Mixolydian `b7`** adds relaxed rock/electronic swagger over major `I–bVII` (`G -> F`); **leading-tone `7`** adds sharp urgent pull into `1` on minor `V -> i` turnarounds.
- **off-phone bridge (callout):** *OP-1 / M8 / keys / guitar:* stay inside your 5-note pentatonic home base and highlight just *one* color fret/key (`6` for Dorian funk, `b7` for Mixolydian groove) once every 2 bars.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: spice_note`, `bpm: 98`, `swing: 0`, `D dorian` `Dm -> G` vamp): minor pentatonic + bright **Dorian `B4 (6)`** vs. dark **`Bb4 (b6)`** clashing over `G` (`correctChoice: A`).
  2. `markdown_callout` (with `audioPreview`): frames all three 1-note modal color levers directly on top of the 5-note pentatonic safety net (`+6` Dorian, `+b7` Mixolydian, `+7` minor leading pull).
  3. `multiple_choice` (`shuffleOptions: true`, `audio`, `A dorian` `Am -> D`, `98 bpm`): hear a funky minor-groove lead emphasizing `F#5 (6)` on the `D` chord, and diagnose which single color note created the bright lift:
     - correct: `dorian raised 6 over the minor-to-IV groove`
     - distractors: `confuses_modal_spice_degree` (`dark natural-minor b6 pulling down to 5`), `spice_note_held_unresolved` (`blues b5 tritone parked on beat 1`), `pentatonic_rigid_box` (`pure 5-note minor pentatonic with no color note`).
  4. `melodic_sequencer` (`bar1Context` 2-bar `Dm -> G`, `resolution: '8th'`, `bpm: 98`, `swing: 0`, `keyContext: { tonic: 'D', mode: 'dorian' }`, 6 `pitchRows`: `[C5 (b7), B4 (6), A4 (5), G4 (4), F4 (b3), D4 (1)]`, `allowSustain: true`, `judge: ['pitch', 'sustain']`, `chordToneHints: 'tonic_only'`, `bar2Starter: 'empty'`, `resolveDownbeat: true`): highlight the Dorian `B4 (6)` color note in Bar 2 over the `G` chord by ear.
  5. `audio_ab_compare` (`focusTag: spice_note`, `bpm: 104`, `swing: 0`, `G mixolydian` `G -> F` vamp): relaxed **Mixolydian `F5 (b7)`** over `F` vs. bright major `F#5 (7)` clashing against `F` (`correctChoice: A`).
  6. `multiple_choice` (`shuffleOptions: true`, 2-bar contrast `audio`, `bars: 2`, `resolveDownbeat: true`, `A minor` `Am -> E7`, `96 bpm`): Bar 1 uses relaxed `G5 (b7)` over `Am` -> Bar 2 sharpens `G5` up to `G#5 (7)` pulling hard back into `A4/A5 (1)`. Identify what creates Bar 2's urgent turnaround pull:
     - correct: `raised leading-tone 7 pulling a half-step into 1`
     - distractors: `confuses_modal_spice_degree` (`relaxed mixolydian b7 softening the cadence`), `pentatonic_rigid_box` (`dropping back into plain 5-note pentatonic`), `bar1_question_over_resolved` (`landing early on tonic 1 in bar 1`).
  7. `melodic_sequencer` (`bar1Context` 2-bar `G -> F`, `resolution: '8th'`, `bpm: 102`, `swing: 0`, `keyContext: { tonic: 'G', mode: 'mixolydian' }`, 6 `pitchRows`: `[F5 (b7), E5 (6), D5 (5), B4 (3), A4 (2), G4 (1)]`, `allowSustain: true`, `judge: ['pitch', 'sustain']`, `chordToneHints: 'none'`, `bar2Starter: 'empty'`, `resolveDownbeat: true`): transcribe Bar 2's Mixolydian `b7` groove response over `F` by ear.
- **diagnostic distractors:** `confuses_modal_spice_degree`, `pentatonic_rigid_box`, `spice_note_held_unresolved`, `bar1_question_over_resolved`, `melodic_grid_pitch_off_by_one`.

---

### Unit 4 (`unit-4-call-response-phrasing`): 2-bar call-and-response phrasing

**Unit goal:** turn 1-bar motifs into complete, memorable 2-bar musical sentences that ask a question in Bar 1, develop rhythmically without randomness, launch with groove-locked pickups, and resolve cleanly onto Bar 2's cadence.

#### 4.1 `ml-u4-open-vs-closed-endings` (`5 min`, 6 steps)
- `teaches: [open-closed-cadence-phrasing]`
- `uses: [chord-change-guide-tones, melodic-contour-shapes]` *(strictly internal — zero `drums` U3 dependency)*
- **theory anchor:** in a 2-bar sentence, Bar 1 ("question") finishes on an **open, forward-leaning degree** (`5`, `2`, `4`, or `b7`) so the ear expects a continuation; Bar 2 ("answer") lands decisively home on **tonic `1`** (or stable chord `3`) to close the loop cleanly.
- **off-phone bridge (callout):** *OP-1 / M8 / keys:* clone Bar 1 to Bar 2, force Bar 1's last note to hang anywhere *except* `1`, then change only Bar 2's final landing onto tonic `1`.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: contour_cadence`, 2-bar `resolveDownbeat: true`, `bpm: 96`, `swing: 0`, `A minor`): Bar 1 already stops dead on tonic `A4 (1)` vs. Bar 1 hanging open on `E5 (5)` -> Bar 2 answering and closing home on `A4 (1)` (`correctChoice: B`).
  2. `markdown_callout` (with 2-bar `audioPreview`): names open question endings (`5, 2, 4, b7`) vs. closed answer endings (`1`, stable `3`).
  3. `multiple_choice` (`shuffleOptions: true`, 2-bar `audio`, `bars: 2`, `resolveDownbeat: true`, `C major`, `98 bpm`): plays a 2-bar phrase where both Bar 1 and Bar 2 end hanging on `D4 (2)` over `G` with zero tonic closure. Diagnose the phrasing feel:
     - correct: `bar 2 answer is left hanging open without tonic closure`
     - distractors: `bar1_question_over_resolved` (`bar 1 closed too early on tonic 1`), `breaks_motif_rhythm_in_bar2` (`bar 2 abandoned bar 1's rhythm completely`), `note_soup_zero_rests` (`bar 2 packed nonstop notes with no pause`).
  4. `melodic_sequencer` (`bar1Context` 2-bar `Am -> G -> Am`, `resolution: '8th'`, `bpm: 96`, `swing: 0`, `keyContext: { tonic: 'A', mode: 'minor' }`, 6 `pitchRows`: `[G5 (b7), E5 (5), D5 (4), C5 (b3), B4 (2), A4 (1)]`, `bar2Starter: 'copy_bar1'`, `resolveDownbeat: true`, `allowSustain: true`, `judge: ['pitch', 'sustain']`, `chordToneHints: 'tonic_only'`): cadence repair — Bar 1 hangs open on `E5 (5)`; reshape Bar 2's ending to close home on held `A4 (1)` matching `play target`.
  5. `audio_ab_compare` (`focusTag: contour_cadence`, 2-bar `resolveDownbeat: true`, `bpm: 100`, `G major`): closed tonic `G4 (1)` answer in Bar 2 vs. suspended `A4 (2)` non-ending (`correctChoice: A`).
  6. `melodic_sequencer` (`bar1Context` 2-bar `C -> G`, `resolution: '8th'`, `bpm: 98`, `swing: 0`, `keyContext: { tonic: 'C', mode: 'major' }`, 6 `pitchRows`: `[A4 (6), G4 (5), F4 (4), E4 (3), D4 (2), C4 (1)]`, `bar2Starter: 'empty'`, `resolveDownbeat: true`, `allowSustain: true`, `judge: ['pitch', 'sustain']`, `chordToneHints: 'none'`): blank Bar 2 closed cadence answer by ear.
- **diagnostic distractors:** `bar1_question_over_resolved`, `bar2_answer_left_hanging`, `breaks_motif_rhythm_in_bar2`, `note_soup_zero_rests`, `melodic_sustain_mismatch`.

#### 4.2 `ml-u4-motif-reuse-pitch-shift` (`5 min`, 6 steps)
- `teaches: [rhythmic-motif-transposition]`
- `uses: [open-closed-cadence-phrasing, rhythmic-motif-hooks]`
- **theory anchor:** the fastest engine for catchy 2-bar hooks is **same rhythm, new pitches**: repeat Bar 1's exact rhythmic fingerprint in Bar 2 while shifting the pitches onto Bar 2's chord tones or lifting the cell up a step/3rd for momentum.
- **off-phone bridge (callout):** *M8 / guitar / keys:* lock one 3-note rhythmic pattern in your head—keep the exact pick/tap rhythm identical in Bar 2 while moving only the pitch targets to follow the chord change.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: contour_cadence`, 2-bar `Am -> F`, `bpm: 100`, `swing: 0`, `resolveDownbeat: true`): Bar 2 inventing a random unrelated rhythm vs. Bar 2 echoing Bar 1's exact syncopated rhythm shifted onto `F`'s chord tones (`correctChoice: B`).
  2. `markdown_callout` (with 2-bar `audioPreview`): names rhythmic motif transposition (`fixed rhythm + shifted pitch = instant cohesion`).
  3. `multiple_choice` (`shuffleOptions: true`, 2-bar `audio`, `bars: 2`, `resolveDownbeat: true`, `100 bpm`, `C -> Am`): Bar 1 plays a `1, 1&, 2&` motif on `E4–G4–A4` -> Bar 2 plays the exact `1, 1&, 2&` rhythm shifted down onto `C4–E4–A4`. Identify what stayed fixed vs. what changed:
     - correct: `rhythm stayed identical while pitches shifted to the new chord`
     - distractors: `breaks_motif_rhythm_in_bar2` (`pitches stayed frozen while the rhythm changed completely`), `bar1_question_over_resolved` (`bar 2 repeated bar 1 verbatim with no change`), `static_downbeat_melody` (`bar 2 squared every note onto quarter-note downbeats`).
  4. `melodic_sequencer` (`bar1Context` 2-bar `Am -> F`, `resolution: '8th'`, `bpm: 98`, `swing: 0`, `keyContext: { tonic: 'A', mode: 'minor' }`, 6 `pitchRows`: `[F5 (b6), E5 (5), D5 (4), C5 (b3), B4 (2), A4 (1)]`, `lockedRhythmSteps` mirroring Bar 1's exact rhythm, `resolveDownbeat: true`, `allowSustain: false`, `judge: ['pitch']`, `chordToneHints: 'tonic_only'`): pitch-shift the locked rhythmic echo onto Bar 2's chord targets by ear.
  5. `melodic_sequencer` (`bar1Context` 2-bar `G -> Em`, `resolution: '8th'`, `bpm: 102`, `swing: 0`, `keyContext: { tonic: 'G', mode: 'major' }`, 6 `pitchRows`: `[G5 (1'), E5 (6), D5 (5), B4 (3), A4 (2), G4 (1)]`, `bar2Starter: 'empty'`, `resolveDownbeat: true`, `allowSustain: true`, `judge: ['pitch', 'sustain']`, `chordToneHints: 'none'`): transcribe the full pitch-shifted Bar 2 rhythmic echo from blank.
  6. `audio_ab_compare` (`focusTag: chord_tone`, 2-bar `Dm -> Bb`, `bpm: 96`, `resolveDownbeat: true`): cohesive rhythmic echo tracking `Bb` vs. rhythmically disjointed Bar 2 (`correctChoice: A`).
- **diagnostic distractors:** `breaks_motif_rhythm_in_bar2`, `static_pitch_ignores_chord_change`, `bar1_question_over_resolved`, `static_downbeat_melody`, `melodic_grid_step_shift`.

#### 4.3 `ml-u4-sequence-and-inversion` (`6 min`, 6 steps)
- `teaches: [melodic-sequence-inversion]`
- `uses: [rhythmic-motif-transposition, melodic-contour-shapes]`
- **theory anchor:** two surgical ways to develop a 3–4 note call cell without guessing random notes: **diatonic sequence** (shift the whole contour up or down 1–2 scale steps along the key) and **contour inversion** (mirror an upward leap/climb into a balanced downward answer).
- **off-phone bridge (callout):** *M8 / keys / guitar:* if Bar 1 climbs `1 -> b3 -> 4`, try answering in Bar 2 either by walking the exact shape one step higher (`b3 -> 4 -> 5`, sequence) or flipping it upside down (`5 -> 4 -> b3`, inversion).
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: contour_cadence`, 2-bar `A minor`, `bpm: 100`, `swing: 0`, `resolveDownbeat: true`): over an identical ascending Bar 1 cell (`A4 -> C5 -> D5`), Clip A answers with a rising diatonic sequence (`C5 -> D5 -> E5`) vs. Clip B answering with an inverted downward mirror (`E5 -> D5 -> C5 -> A4`) (`correctChoice: B`, prompting for the inverted downward mirror).
  2. `markdown_callout` (with 2-bar `audioPreview`): contrasts diatonic sequence (same shape moved up/down) and melodic inversion (flipped direction to balance the phrase).
  3. `multiple_choice` (`shuffleOptions: true`, 2-bar `audio` + compact `melodicContourPreview` strip, `bars: 2`, `resolveDownbeat: true`, `D minor`, `98 bpm`): Bar 1 climbs `D4 -> F4 -> G4`; Bar 2 walks the exact shape one scale step higher (`F4 -> G4 -> A4`). Classify Bar 2's development move:
     - correct: `ascending diatonic sequence — same contour shifted up`
     - distractors: `oversized_disconnected_leaps` (`contour inversion — upward climb flipped downward`), `breaks_motif_rhythm_in_bar2` (`unrelated new rhythm with random pitches`), `static_pitch_ignores_chord_change` (`exact verbatim repeat of bar 1`).
  4. `melodic_sequencer` (`bar1Context` 2-bar `Am -> G`, `resolution: '8th'`, `bpm: 96`, `swing: 0`, `keyContext: { tonic: 'A', mode: 'minor' }`, 6 `pitchRows`: `[G5 (b7), E5 (5), D5 (4), C5 (b3), B4 (2), A4 (1)]`, `bar2Starter: 'empty'`, `resolveDownbeat: true`, `allowSustain: true`, `judge: ['pitch', 'sustain']`, `chordToneHints: 'tonic_only'`): construct a descending diatonic step-sequence Bar 2 response matching `play target`.
  5. `audio_ab_compare` (`focusTag: contour_cadence`, 2-bar `C major`, `bpm: 102`, `resolveDownbeat: true`): balanced inverted downward answer vs. erratic oversized jagged leaps (`oversized_disconnected_leaps`, `correctChoice: A`).
  6. `melodic_sequencer` (`bar1Context` 2-bar `E minor`, `resolution: '8th'`, `bpm: 98`, `swing: 0`, `keyContext: { tonic: 'E', mode: 'pentatonic_minor' }`, 6 `pitchRows`: `[E5 (1'), D5 (b7), B4 (5), A4 (4), G4 (b3), E4 (1)]`, `bar2Starter: 'empty'`, `resolveDownbeat: true`, `allowSustain: true`, `judge: ['pitch', 'sustain']`, `chordToneHints: 'none'`): construct an inverted downward contour answer landing home on `E4 (1)` by ear.
- **diagnostic distractors:** `oversized_disconnected_leaps`, `breaks_motif_rhythm_in_bar2`, `static_pitch_ignores_chord_change`, `bar2_answer_left_hanging`, `melodic_grid_pitch_off_by_one`.

#### 4.4 `ml-u4-pickups-and-anticipation` (`5 min`, 6 steps)
- `teaches: [melodic-pickup-anticipation]`
- `uses: [open-closed-cadence-phrasing, kick-anticipation]`
- **theory anchor:** launching a phrase early on `4&` or `4a` (**melodic pickup**) or hitting the next bar's target chord tone an 8th/16th *before* beat 1 and holding it across the barline (**harmonic anticipation**) glues lead phrasing to syncopated drums and kills stiff "always-start-on-beat-1" phrasing.
- **off-phone bridge (callout):** *OP-1 / M8 / keys / guitar:* count `"1, 2, 3, 4-and-ONE"` and start your riff on `4&` or `4a` right into the kick downbeat—notice how the whole band feels tighter immediately.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: melody_space`, 2-bar `resolveDownbeat: true`, `bpm: 94`, `swing: 0`, `A minor`): square phrase always waiting for beat 1 vs. phrase launching early on a `4&`/`4a` pickup and anticipating beat 3 on `2&` (`correctChoice: B`).
  2. `markdown_callout` (with `audioPreview`): introduces `melodic_sequencer`'s `16th` 4-beat paging (`beat 1 | beat 2 | beat 3 | beat 4`) and cross-page sustain tie markers (`→` / `←—`) for held anticipations.
  3. `multiple_choice` (`shuffleOptions: true`, 2-bar contrast `audio`, `bars: 2`, `resolveDownbeat: true`, `A minor`, `94 bpm`): Bar 1 starts squarely on beat 1 -> Bar 2 launches early from Bar 1's `4&` + `4a` pickup into Bar 2 beat 1. Identify what gives Bar 2's entry forward momentum:
     - correct: `early 4&/4a pickup launches into the next downbeat`
     - distractors: `static_downbeat_melody` (`bar 2 waited until beat 2 to enter`), `melodic_sustain_mismatch` (`bar 2 removed all held notes`), `confuses_swing_with_tempo` (`tempo sped up right before bar 2`).
  4. `melodic_sequencer` (`resolution: '16th'`, `bpm: 94`, `swing: 0`, `keyContext: { tonic: 'A', mode: 'pentatonic_minor' }`, 5 `pitchRows`: `[G5 (b7), E5 (5), D5 (4), C5 (b3), A4 (1)]`, `starterNotes` pre-fills beats 1–2, `allowSustain: true`, `judge: ['pitch', 'sustain']`, `chordToneHints: 'tonic_only'`): add the `2&` tied anticipation (crossing into beat 3 via `→`/`←—`) and `4a` pickup into beat 1 matching `play target`.
  5. `audio_ab_compare` (`focusTag: chord_tone`, 2-bar `G -> Em`, `bpm: 96`, `resolveDownbeat: true`): `4&` harmonic anticipation landing on `Em`'s `B4`/`G4` half a beat early vs. stiff late beat-1 landing (`correctChoice: A`).
  6. `melodic_sequencer` (`resolution: '16th'`, `bpm: 92`, `swing: 0.45`, `keyContext: { tonic: 'D', mode: 'pentatonic_minor' }`, 5 `pitchRows`: `[C5 (b7), A4 (5), G4 (4), F4 (b3), D4 (1)]`, `allowSustain: true`, `judge: ['pitch', 'sustain']`, `chordToneHints: 'none'`, blank): transcribe a swung 16th pickup-and-anticipation hook (`bpm <= 118`) by ear.
- **diagnostic distractors:** `static_downbeat_melody`, `melodic_grid_step_shift`, `melodic_sustain_mismatch`, `confuses_swing_with_tempo`, `melodic_grid_pitch_off_by_one`.

---

### Unit 5 (`unit-5-interlock-and-lenses`): bass-lead interlock & genre lenses

**Unit goal:** integrate lead phrasing directly into a full groove—conversational bass-lead pocket hocketing across the owner's four applied musical lenses (pop/indie, electronic, experimental hip-hop, post-hardcore) and an unseen 2-bar ear-to-lead capstone.

#### 5.1 `ml-u5-bass-lead-pocket-interlock` (`6 min`, 6 steps)
- `teaches: [bass-lead-pocket-interlock]`
- `uses: [lead-register-clearance, melodic-pickup-anticipation, sixteenth-swing-pocket]` *(strictly `drums` U2 `sixteenth-swing-pocket` — zero `drums` U3 dependency!)*
- **theory anchor:** when mono `bass` and mono `lead` strike the exact same syncopated steps in lockstep, the groove turns heavy and boxy; **pocket hocketing** lets `bass` claim beat `1` and `2&` while `lead` answers inside the silent gaps (`1&–2`, `3&–4`)—turning two monophonic lines into one stereo-clear conversation.
- **off-phone bridge (callout):** *OP-1 / M8 / live jam:* mute everything except bass and lead; listen specifically for the holes between the bass punches and drop short 2–3 note lead replies *only* inside those pockets.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: register_pocket`, `bpm: 90`, `swing: 0.50`, `A minor`, syncopated `bass` hitting `1, 2&, 3` + swung drums): lead doubling the bass attacks step-for-step vs. conversational lead hocketing cleanly inside the bass rests (`1&, 2, 3&, 4a`) (`correctChoice: B`).
  2. `markdown_callout` (with `audioPreview`): explains bass-lead pocket hocketing using `showBassOnsets: true` ticks along the top phrase strip so the learner sees bass punches and aims lead replies into the gaps.
  3. `multiple_choice` (`shuffleOptions: true`, 2-bar contrast `audio`, `bars: 2`, `resolveDownbeat: false`, `A minor`, `90 bpm`, `swing: 0.50`): Bar 1 doubles the bass rhythm in unison -> Bar 2 shifts lead replies into the bass rests. Diagnose why Bar 2 suddenly grooves harder:
     - correct: `lead answers inside the bass rests instead of doubling it`
     - distractors: `locks_step_for_step_with_bass` (`lead locked onto every beat-1 and 2& bass punch`), `register_clash_with_bass_chords` (`lead dropped down into the bass octave`), `note_soup_zero_rests` (`lead filled every 16th step nonstop`).
  4. `melodic_sequencer` (`resolution: '8th'`, `bpm: 96`, `swing: 0`, `keyContext: { tonic: 'A', mode: 'pentatonic_minor' }`, 5 `pitchRows`: `[G5 (b7), E5 (5), D5 (4), C5 (b3), A4 (1)]`, `showBassOnsets: true`, `starterNotes` includes two lockstep bass-colliding notes on `1` and `2&`, `allowSustain: true`, `judge: ['pitch', 'sustain']`, `chordToneHints: 'tonic_only'`): subtractive/re-timing repair — clear the colliding bass-doubled notes and answer inside the bass gaps matching `play target`.
  5. `audio_ab_compare` (`focusTag: register_pocket`, `bpm: 88`, `swing: 0.55`, `E minor`): swung hip-hop bass-lead hocketing with sparse sustained tail vs. crowded lockstep downbeats (`correctChoice: A`).
  6. `melodic_sequencer` (`resolution: '16th'`, `bpm: 88`, `swing: 0.55`, `keyContext: { tonic: 'E', mode: 'pentatonic_minor' }`, 5 `pitchRows`: `[D5 (b7), B4 (5), A4 (4), G4 (b3), E4 (1)]`, `showBassOnsets: true`, `chordToneHints: 'none'`, `allowSustain: true`, `judge: ['pitch', 'sustain']`, blank): transcribe a swung 16th lead line (`bpm <= 118`) interlocking conversationally with the marked bass onsets by ear.
- **diagnostic distractors:** `locks_step_for_step_with_bass`, `register_clash_with_bass_chords`, `note_soup_zero_rests`, `melodic_grid_step_shift`, `melodic_sustain_mismatch`.

#### 5.2 `ml-u5-genre-lead-lenses` (`6 min`, 7 steps)
- `teaches: [genre-lead-adaptation]`
- `uses: [bass-lead-pocket-interlock, modal-spice-targeting, rhythmic-motif-transposition]`
- **theory anchor:** one chord-tone + motif skeleton adapts across all four target styles by turning four concrete levers—**density, swing, sustain, and leap size**: *pop/indie* (singable mid-density arch + held `3`/`5` landings), *electronic* (straight staccato offbeat plucks + hypnotic motif repetition), *experimental hip-hop* (swung 16th sparse fragments + `b5`/Dorian `6` spice answering bass), and *post-hardcore* (urgent straight syncopated `1`/`5`/`b7`/`1'` octave leaps with open Bar-1 tension).
- **off-phone bridge (callout):** *OP-1 / M8 / DAW:* keep one chord progression looping and flip your lead's personality in 10 seconds by toggling sustain (short staccato vs. held), swing (`0%` vs. `58%`), and leap range—note that microtonal guitar bends, overdrive amp feedback, and synth filter automation live on hardware/DAW next.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: melody_space`, `bpm: 108`, `A minor` `Am -> G` backing): same chord-tone skeleton rendered as Clip A straight staccato offbeat electronic pluck (`swing: 0`, `1`-step gate) vs. Clip B sparse swung experimental hip-hop fragment with Dorian `6` tail (`swing: 0.55`, sustained landing) (`correctChoice: B`).
  2. `markdown_callout` (with `audioPreview`): maps the 4 concrete levers (density, swing, sustain, leap size) across *pop/indie*, *electronic*, *experimental hip-hop*, and *post-hardcore* + 1-line hardware/DAW timbre boundary.
  3. `multiple_choice` (`shuffleOptions: true`, 2-bar contrast `audio`, `bars: 2`, `resolveDownbeat: false`, `A minor`, `96 bpm`): Bar 1 plays a smooth straight pop/indie arch -> Bar 2 strips half the notes, enables `0.55` swing, and adds a weak-beat `b5` resolution answering bass rests. Diagnose which genre lens Bar 2 pivoted into:
     - correct: `experimental hip-hop — sparse swung fragments + b5 spice`
     - distractors: `static_downbeat_melody` (`electronic — rigid quarter-note chord stabs`), `oversized_disconnected_leaps` (`post-hardcore — fast straight octave jumps`), `pentatonic_rigid_box` (`pop/indie — dense continuous major scale runs`).
  4. `melodic_sequencer` (`resolution: '8th'`, `bpm: 118`, `swing: 0`, `leadVoice: 'square_lead'`, `keyContext: { tonic: 'A', mode: 'pentatonic_minor' }`, 5 `pitchRows`: `[G5 (b7), E5 (5), D5 (4), C5 (b3), A4 (1)]`, `starterNotes` = sustained pop/indie arch, `allowSustain: true`, `judge: ['pitch', 'sustain']`, `chordToneHints: 'tonic_only'`): transformative lens flip — tighten holds to staccato `1`-step gates and shift onto hypnotic offbeat `&` electronic plucks matching `play target`.
  5. `audio_ab_compare` (`focusTag: contour_cadence`, 2-bar `resolveDownbeat: true`, `bpm: 116`, `swing: 0`, `E minor`): gentle stepwise pop/indie arch vs. urgent post-hardcore syncopated `1 -> 5 -> b7 -> 1'` octave-leap Bar 1 call + driving Bar 2 answer (`correctChoice: B`).
  6. `melodic_sequencer` (`bar1Context` 2-bar `Em -> D`, `resolution: '8th'`, `bpm: 116`, `swing: 0`, `leadVoice: 'warm_saw'`, `keyContext: { tonic: 'E', mode: 'pentatonic_minor' }`, 6 `pitchRows`: `[E5 (1'), D5 (b7), B4 (5), A4 (4), G4 (b3), E4 (1)]`, `bar2Starter: 'empty'`, `resolveDownbeat: true`, `allowSustain: true`, `judge: ['pitch', 'sustain']`, `chordToneHints: 'none'`): transcribe the post-hardcore Bar 2 octave-leap response resolving onto `E5`/`E4` by ear.
  7. `multiple_choice` (`shuffleOptions: true`, `audio`, `G mixolydian`, `112 bpm`): hear a straight offbeat staccato `1`-step synth hook repeating a 1-bar rhythmic cell across `G -> F`, and identify the stylistic lever pair driving its electronic feel:
     - correct: `straight offbeat staccato plucks + repeating motif`
     - distractors: `locks_step_for_step_with_bass` (`swung 16ths doubling every bass hit`), `bar2_answer_left_hanging` (`long held sustain notes with no rhythmic pulse`), `spice_note_held_unresolved` (`parked blues b5 held across beat 1`).
- **diagnostic distractors:** `locks_step_for_step_with_bass`, `melodic_sustain_mismatch`, `pentatonic_rigid_box`, `oversized_disconnected_leaps`, `spice_note_held_unresolved`, `static_downbeat_melody`.

#### 5.3 `ml-u5-ear-to-lead-capstone` (`7 min`, 6 steps)
- `teaches: [two-bar-lead-transcription]`
- `uses: [genre-lead-adaptation, blues-chromatic-approach, melodic-sequence-inversion]`
- **theory anchor (course capstone):** proves fluent ear-to-grid lead transcription and 2-bar call-and-response construction with `chordToneHints: 'none'` and `judge: ['pitch', 'sustain']`, uniting chord-tone targeting, 1 modal/blues spice note, sequence/inversion closure, and bass-lead pocket interlock over unseen grooves.
- **off-phone bridge & scope recap (closing callout):** maps every internalized mechanic directly onto the in-app sandbox, OP-1/Dirtywave M8, synth keys, guitar/bass, and DAWs while honestly naming the four out-of-scope horizons (ungraded free-form composition, pitch bends/vibrato/slides, real-time live timing judgement, and 32nd-note/polyphonic lead shred).
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: spice_note`, 2-bar unseen groove `Dm -> G`, `bpm: 94`, `swing: 0`, `resolveDownbeat: true`): contrasts a Dorian `6` lift over `G` vs. a blues `b5 -> 4` weak-beat slip (`correctChoice: A`).
  2. `multiple_choice` (`shuffleOptions: true`, 2-bar unseen groove `audio`, `bars: 2`, `resolveDownbeat: true`, `E minor`, `92 bpm`, `swing: 0.50`): diagnose all three structural features of an unseen swung 2-bar lead (answers bass rests, slips `b5 -> 5` on a weak 16th, and closes Bar 2 on tonic `1`):
     - correct: `bass-gap hocketing + weak b5 slip + closed tonic 1`
     - distractors: `bar2_answer_left_hanging` (`lockstep bass doubling + hanging open bar 2`), `spice_note_held_unresolved` (`parked unresolved b5 held across bar 2 beat 1`), `breaks_motif_rhythm_in_bar2` (`straight 8th note soup with zero rests`).
  3. `melodic_sequencer` (`resolution: '16th'`, `bpm: 90`, `swing: 0.50`, `leadVoice: 'warm_saw'`, `keyContext: { tonic: 'A', mode: 'pentatonic_minor' }`, 6 `pitchRows`: `[G5 (b7), E5 (5), Eb5 (b5), D5 (4), C5 (b3), A4 (1)]`, `showBassOnsets: true`, `chordToneHints: 'none'`, `allowSustain: true`, `judge: ['pitch', 'sustain']`, blank): unseen 1-bar swung experimental hip-hop lead transcription (`bpm <= 118`) combining bass-gap hocketing, weak-beat `b5` resolution, and held target sustain.
  4. `audio_ab_compare` (`focusTag: contour_cadence`, 2-bar unseen groove `G -> D -> Em`, `bpm: 108`, `swing: 0`, `resolveDownbeat: true`): clean motif-transposed + inverted Bar 2 closing on `G4 (1)` vs. rhythmically broken Bar 2 left hanging unresolved (`correctChoice: A`).
  5. `melodic_sequencer` (`bar1Context` 2-bar unseen `D minor` `Dm -> C -> Dm`, `resolution: '8th'`, `bpm: 108`, `swing: 0`, `leadVoice: 'square_lead'`, `keyContext: { tonic: 'D', mode: 'dorian' }`, 6 `pitchRows`: `[C5 (b7), B4 (6), A4 (5), G4 (4), F4 (b3), D4 (1)]`, `bar2Starter: 'empty'`, `resolveDownbeat: true`, `chordToneHints: 'none'`, `allowSustain: true`, `judge: ['pitch', 'sustain']`): unseen 2-bar call-and-response blank transcription uniting guide-tone pivot, Dorian `6` color, contour balance, and closed tonic landing.
  6. `markdown_callout` (`emphasis: tip`, `ctaLabel: finish course`, with 2-bar `audioPreview` of Step 5): concise transfer recap + honest sandbox/OP-1/M8/keys/guitar/bass/DAW next-step guide.
- **diagnostic distractors:** `bar2_answer_left_hanging`, `spice_note_held_unresolved`, `locks_step_for_step_with_bass`, `breaks_motif_rhythm_in_bar2`, `confuses_modal_spice_degree`, `melodic_sustain_mismatch`, `melodic_grid_pitch_off_by_one`, `melodic_grid_step_shift`.

---

## 7. diagnostic tag catalog & review pool strategy (Units 1–5)

### canonical `diagnosticTag` catalog (aligned with `RFC-005`)

Every wrong `multiple_choice` option and every deterministic `melodic_sequencer` failure classifier maps to one of these snake_case tags:

- **Rhythm, space & contour (U1, U4):** `note_soup_zero_rests`, `static_downbeat_melody`, `aimless_stepwise_wandering`, `oversized_disconnected_leaps`, `confuses_swing_with_tempo`.
- **Harmony & chord-tone targeting (U2):** `strong_beat_avoid_tone`, `static_pitch_ignores_chord_change`, `weak_beat_chord_tone_only`.
- **Pentatonic & modal/blues spice (U3, U5):** `pentatonic_rigid_box`, `spice_note_held_unresolved`, `confuses_modal_spice_degree`.
- **2-bar call-and-response phrasing (U4, U5):** `bar1_question_over_resolved`, `bar2_answer_left_hanging`, `breaks_motif_rhythm_in_bar2`.
- **Register & bass-lead pocket (U2, U5):** `register_clash_with_bass_chords`, `locks_step_for_step_with_bass`.
- **Deterministic `melodic_sequencer` fallback priority tags (`RFC-005`):** `melodic_grid_pitch_off_by_one` (right step, adjacent row), `melodic_grid_step_shift` (right pitch, offset by 1 step), `melodic_sustain_mismatch` (right pitch + onset, wrong `durationSteps`), `melodic_grid_mismatch` (general fallback).

### spaced-repetition pool variation rules (`curricula/melody-and-lead/pools/<conceptId>.yaml`)

Every concept owns one pool file containing **4–6 distinct unseen items** mixing `audio_ab_compare`, `multiple_choice`, and `melodic_sequencer` active builds across Leitner intervals (`1/3/7/16/35` days, 4:00 AM rollover + 6-hour consolidation floor):

- **Key transposition (`transposeSemitones` / `keys` allowlist):** transpose functional melodic items within **`[-4, +5]` semitones**, strictly clamping every generated lead row inside **`C4–A5` (`MIDI 60–81`)** and keeping backing chords inside Plomp-Levelt LILs (`C3–G5`, `m3 >= E3`, `M3 >= D3`, `>= P5` above `bass`).
- **Tempo & swing guardrails:** vary `bpm` by `±10–15%`, **strictly capping every `16th`-note melodic item at `<= 118 BPM`**. Hold `swing` fixed (`[0, 0]` on straight items, `[0.45, 0.60]` on swung items) and never randomize across the straight-vs-swung boundary on a swing-sensitive item.
- **Timbre rotation (Unit 2+ pools):** keep `leadVoice: ['square_lead']` and `keys: ['epiano']` in Unit 1 pools; rotate `leadVoice: ['square_lead', 'warm_saw']` and backing `keys: ['epiano', 'pluck', 'organ']` in Units 2–5 pools so Box 3–5 reviews verify functional ear transfer rather than one static synth patch.
- **Scaffold fading:** Unit 2 lesson steps introduce `chordToneHints: 'full'`, while Leitner pool items fade to `'tonic_only'` or `'none'` (and Unit 3–5 pools default to `'none'`).

| unit | `conceptId` | items | block mix | safe `variation` bounds (`lead` clamped `C4–A5`, `16th <= 118 bpm`) |
| :---: | :--- | :---: | :--- | :--- |
| U1 | `rhythmic-motif-hooks` | 5 | 1 AB, 1 MC (2-bar), 3 mseq (`8th`, 2 rows, `pitch`) | `transpose: [-3, +4]`, `bpm: [90, 114]`, `swing: [0, 0]`, `lead: [square_lead]` |
| U1 | `melodic-rests-and-space` | 5 | 1 AB, 1 MC (2-bar), 3 mseq (`8th`, 3 rows, subtractive & blank, `pitch`) | `transpose: [-3, +4]`, `bpm: [88, 112]`, `swing: [0, 0]`, `lead: [square_lead]` |
| U1 | `melodic-contour-shapes` | 5 | 1 AB, 1 MC (contour strip), 3 mseq (`8th`, 5 rows, `pitch`) | `transpose: [-3, +3]`, `bpm: [90, 112]`, `swing: [0, 0]`, `lead: [square_lead]` |
| U2 | `chord-tone-targeting` | 5 | 1 AB, 1 MC (2-bar), 3 mseq (`8th`, 5 rows, `tonic_only`/`none`, `pitch`) | `transpose: [-4, +4]`, `bpm: [86, 108]`, `swing: [0, 0]`, `lead: [square_lead, warm_saw]`, `keys: [epiano, pluck, organ]` |
| U2 | `passing-neighbor-glue` | 5 | 1 AB, 1 MC (contour strip), 3 mseq (`8th`, 6 rows, `tonic_only`/`none`, `pitch`) | `transpose: [-3, +4]`, `bpm: [88, 108]`, `swing: [0, 0]`, `lead: [square_lead, warm_saw]`, `keys: [epiano, pluck]` |
| U2 | `chord-change-guide-tones` | 5 | 1 AB (2-bar), 1 MC (2-bar), 3 mseq (2-bar `bar1Context`, `8th`, 6 rows, `tonic_only`/`none`, `pitch`) | `transpose: [-3, +4]`, `bpm: [86, 106]`, `swing: [0, 0]`, `lead: [square_lead, warm_saw]`, `keys: [epiano, organ]` |
| U2 | `lead-register-clearance` | 5 | 1 AB (`register_pocket`), 1 MC (2-bar register shift), 3 mseq (`8th`, 5 rows, `showBassOnsets`, `pitch`) | `transpose: [-2, +4]` (never drop below `C4`), `bpm: [88, 108]`, `swing: [0, 0]`, `lead: [square_lead, warm_saw]` |
| U3 | `pentatonic-improv-frame` | 5 | 1 AB, 1 MC, 3 mseq (`8th`, 5 rows, minor+major, `pitch, sustain`) | `transpose: [-4, +4]`, `bpm: [86, 108]`, `swing: [0, 0]`, `lead: [square_lead, warm_saw]`, `keys: [epiano, pluck, organ]` |
| U3 | `blues-chromatic-approach` | 5 | 1 AB (`spice_note`), 1 MC (2-bar), 3 mseq (`8th`/`16th`, 6 rows, `pitch, sustain`) | `transpose: [-3, +4]`, `bpm: [84, 104]` (`16th <= 104`), `swing` fixed per item (`0` or `0.45`), `lead: [square_lead, warm_saw]` |
| U3 | `modal-spice-targeting` | 6 | 2 AB (Dorian/Mixolydian), 1 MC (leading `7`), 3 mseq (2-bar `8th`, 6 rows, `none`, `pitch, sustain`) | `transpose: [-3, +4]`, `bpm: [90, 112]`, `swing: [0, 0]`, `lead: [square_lead, warm_saw]`, `keys: [epiano, organ]` |
| U4 | `open-closed-cadence-phrasing` | 5 | 1 AB (2-bar), 1 MC (2-bar), 3 mseq (2-bar `bar1Context`, `8th`, 6 rows, `pitch, sustain`) | `transpose: [-4, +4]`, `bpm: [88, 108]`, `swing: [0, 0]`, `lead: [square_lead, warm_saw]` |
| U4 | `rhythmic-motif-transposition` | 5 | 1 AB (2-bar), 1 MC (2-bar), 3 mseq (2-bar `bar1Context`, `8th`, 6 rows, `pitch, sustain`) | `transpose: [-3, +4]`, `bpm: [90, 112]`, `swing: [0, 0]`, `lead: [square_lead, warm_saw]` |
| U4 | `melodic-sequence-inversion` | 5 | 1 AB (2-bar), 1 MC (contour strip), 3 mseq (2-bar `bar1Context`, `8th`, 6 rows, `pitch, sustain`) | `transpose: [-3, +3]`, `bpm: [88, 110]`, `swing: [0, 0]`, `lead: [square_lead, warm_saw]` |
| U4 | `melodic-pickup-anticipation` | 5 | 1 AB (2-bar), 1 MC (2-bar), 3 mseq (`16th`, 5 rows, `pitch, sustain`) | `transpose: [-3, +4]`, `bpm: [84, 106]` (`<= 118`), `swing` fixed per item (`0` or `0.45`), `lead: [square_lead, warm_saw]` |
| U5 | `bass-lead-pocket-interlock` | 5 | 1 AB (`register_pocket`), 1 MC (2-bar), 3 mseq (`8th`/`16th`, 5 rows, `showBassOnsets`, `pitch, sustain`) | `transpose: [-3, +4]`, `bpm: [82, 102]` (`16th <= 102`), `swing: [0.45, 0.58]` on swung items (`[0, 0]` on straight), `lead: [square_lead, warm_saw]` |
| U5 | `genre-lead-adaptation` | 6 | 2 AB (4 lenses), 1 MC (2-bar lens flip), 3 mseq (pop->electronic transform, hip-hop `16th`, post-hardcore 2-bar `8th`, `pitch, sustain`) | `transpose: [-3, +3]`, style-locked `bpm` (`<= 118` on `16th`) & `swing` per item, `lead: [square_lead, warm_saw]` |
| U5 | `two-bar-lead-transcription` | 6 | 1 AB (2-bar), 1 MC (2-bar unseen diagnosis), 4 mseq (2 × 1-bar swung `16th` + 2 × 2-bar `bar1Context` `8th`, `none`, `pitch, sustain`) | `transpose: [-3, +4]`, `bpm: [84, 114]` (`16th <= 104`), `swing` fixed per item, `lead: [square_lead, warm_saw]`, `keys: [epiano, pluck, organ]` |

---

## 8. off-phone hardware & live-instrument transfer bridges (Units 1–5)

Concise 1–2 line transfer tips for `markdown_callout` blocks so phone ear/grid internalization carries straight onto hardware grooveboxes, keys, guitar, and bass with zero interactive fretboard bloat:

| unit | OP-1 / Dirtywave M8 | synth keys | guitar / bass |
| :--- | :--- | :--- | :--- |
| **U1: motifs, space & contour** | on OP-1 Endless, tap only `1` & `5` with deliberate `shift+right` rests; on M8, keep at least half of a 16-step phrase blank | jam 2 minutes over a drum beat using only `1` & `5` in the right hand—leave a full 2-beat pause after every phrase | improvise on one string using only the root & 5th fret-pair, muting cleanly on the snare backbeat |
| **U2: chord tones & register** | clone Bar 1's M8 phrase onto Bar 2 and nudge only the beat-1 note 1–2 semitones onto the new chord's 3rd; keep lead an octave above chords | hold 2-note left-hand shells in octave 3 (`C3–G3`) and play slow right-hand targets in octave 4–5 landing on each chord's 3rd | play leads above the 12th fret (or top 2–3 strings) over a bass loop, aiming for the chord's 3rd on every bass root change |
| **U3: pentatonic & spice** | set M8 scale filter to minor pentatonic, then drop a single `b5` or Dorian `6` on a weak 16th with a quick `P` glide back into `5` | lock the right hand onto the 5 minor-pentatonic keys over `i–IV` and tap raised Dorian `6` or blues `b5` strictly as a push-off into `5` | stay inside one familiar pentatonic box and highlight *one* target spice fret (`b5` bend into `5`, or Dorian `6` on G/B string) every 2 bars |
| **U4: call-and-response** | clone Bar 1 to Bar 2 so rhythm stays 100% identical, changing only Bar 1's open ending (`5`/`2`) to Bar 2's closed tonic `1` (or chain-transpose) | improvise in strict 2-bar sentences—force Bar 1 to stop anywhere except `1`, pause, then echo the same rhythm home onto `1` | trade 2-bar phrases over a looper: launch a 3-note question on `4&` ending on `5`/`b7`, then answer with the exact pick rhythm on `1` |
| **U5: pocket interlock & lenses** | solo bass + lead on OP-1 Tape or M8 Song view; verify lead answers *inside* bass rests rather than doubling beat-1 punches | record a syncopated bass on `1` & `2&`, then answer in `C4–G5` on `1&–2` & `3&–4`—flip sustain/swing to switch genres in seconds | in a live jam with a bassist, hunt specifically for the silent pockets between their bass hits and drop short 2–3 note replies there |
