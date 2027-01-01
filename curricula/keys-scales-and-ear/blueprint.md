# keys, scales & ear: course blueprint

Functional ear-training, keyboard-geometry, and practical scale/mode curriculum for `learn-hub` (`courseId: keys-scales-and-ear`, `shortTitle: keys`, `cityTheme: jungle-canopy`, `wave: wave-1`), designed for daily 4–7 minute practice sessions on a portrait Android phone (`411×816` Pixel 11 Pro standalone WebAPK and `360×800` narrow viewports).

## 1. course architecture & learning goals

This course implements the learning goals in `docs/specs/music-curriculum-roadmap.md`, the psychoacoustic and ergonomic foundation in `docs/research/pitched-music-foundations.md`, the curriculum research in `curricula/keys-scales-and-ear/research/notes.md`, the city identity in `docs/specs/multi-course-ux.md` (`jungle-canopy` synthwave night-jungle treehouses, motif `❖`, neon magenta/ultraviolet/electric cyan palette with zero green/brown wood), and the instructional rules in `.agents/skills/curriculum-architect/PEDAGOGY_PLAYBOOK.md`:

- **parallel from day one (`uses: []` on Lesson 1):** `keys-scales-and-ear` opens immediately alongside `drum-sequencing`. Units 1–2 (8 lessons) build foundational tonic gravity, `1–5` anchors, the `3`/`b3` switch, pentatonic frames, and 7-note scale-degree tendency hearing, unlocking `chords-and-progressions` (from Unit 1) and `melody-and-lead` (from Unit 2) for parallel study while Units 3–5 deepen non-C key fluency and modal ears without bottlenecking sibling courses.
- **functional ear training inside a tonal center (never cold 2-note interval flashcards):** every degree is heard by its gravitational pull against an established tonic (`1` rest, `5` hollow fusion, `3` bright vs. `b3` dark, `4 -> 3` downward lean, `7 -> 1'` urgent leading-tone magnet, `b6 -> 5` dark drop, `6` Dorian lift, `b7` Mixolydian groove cushion). Every functional ear probe opens with a compact `1.2–2.2 s` tonic drone or cadence intro and replays context whenever tonic changes.
- **visual black-key tentpoles replace the "C-major crutch":** instead of memorizing 7 note letters or staff key signatures per key, learners anchor every non-C key to its **1–3 visual black-key tentpoles** inside the piano's `2+3` black-key island geometry (`G/Em` -> lone `F#`; `F/Dm` -> lone `Bb`; `D/Bm` -> twin `F#, C#`; `Eb/Cm` -> black `1–4–5` / `b3–b6–b7` triangle `Eb, Ab, Bb`; `E` -> 4 black keys leaving white `E, A, B` pillars).
- **parallel single-degree modal switches (never conservatory white-key rotation):** Dorian (`1 2 b3 4 5 6 b7`) is taught as *Natural Minor + raised `6`*, and Mixolydian (`1 2 3 4 5 6 b7`) is taught as *Major + lowered `b7`*, immediately transposed across practical jam keys (`A`, `E`, `D`, `G`, `C`) so modes never fossilize into white-key shortcuts.
- **4-tier fading scaffold ladder on `piano_keyboard`:**
  1. *anchored:* `tonicHighlight: 'full'` (`◆` amber diamond + `1` badge) + `lockedNotes` (`1`, `5`) + `labelMode: 'degrees'` + continuous `drone`.
  2. *tonic-dot only:* `tonicHighlight: 'dot'` + `labelMode: 'note_names'` or `'tonic_only'`; learner places target degrees by ear and geometry.
  3. *key-named, bare keys:* `tonicHighlight: 'none'` + `labelMode: 'none'`; prompt names key/mode and learner navigates via `2+3` black-key tentpoles.
  4. *blind ear-hunt:* zero key name, `tonicHighlight: 'none'`, `labelMode: 'none'`, `matchMode: 'pitch_class'`; learner loops a groove (including non-tonic-start loops on `IV`/`bVI`/`bVII`/`V`), auditions keys freely, and locks `1` or diagnostic modal degrees by ear.
- **non-negotiable platform invariants:**
  - **100% keyboard geometry + scale-degree numbers (`1, b3, 5, b7`) + pitched step-grids:** zero sheet music (no staves, clefs, or `VexFlow`), zero interactive fretboard widgets, zero raw audio samples, zero real-time tap-timing or microphone pitch grading, zero open-ended rule/constraint DSLs, and zero verbal key-coordinate `multiple_choice` options (any "tap key X / select tentpoles" check uses `piano_keyboard` directly with `allowPlayTarget: false`).
  - **strictly deterministic grading & colorblind-safe portrait UX:** `360×800` and `411×816` zero overflow, `>= 48 px` touch targets, bottom-third CTAs (`y >= 50%` viewport height), lowercase UI copy, deterministic 3-try answer reveal, and token-only colorblind-safe states (blue/cyan = good + `●`/`✓`, red = bad + `×` + `45°` hatch, yellow/amber = warning/tonic/reveal + `◆` / dashed `◌`, gray/white = neutral + `🔒` locked).

### honest scope boundaries (where the portrait pure-synth phone app stops)

Lessons state these boundaries concisely in 1–2 lines when relevant so the learner carries each internalized concept cleanly onto hardware (**OP-1**, **Dirtywave M8**), **synth keys**, **guitar**, and **bass**:

| out-of-scope skill | why the phone app stops here | honest off-phone next step |
| :--- | :--- | :--- |
| **real-time sight-singing / mic pitch tracking** | phone mic latency, ambient room noise, and vocal register variance make deterministic grading noisy and unreliable | hum `1`, `5`, and target scale degrees out loud while tapping `play target` and along to live jams |
| **2-octave piano fingering & thumb-under technique** | portrait touch keys train visual `2+3` black-key geometry, tentpoles, and ear-to-key mapping—not physical wrist/finger velocity | drill slow 1-octave tentpole runs on synth keys or OP-1 mini-keys using Section 6 off-phone bridges |
| **interactive guitar / bass fretboard widgets** | duplicating a second pitch widget splits portrait space and engineering focus without adding new musical theory | apply degree formulas (`1–b3–4–5–b7`, `+6`, `+b7`) directly on strings via Section 6 bridges and the future off-phone scale drill sheet |
| **exotic / jazz / classical scales** (Harmonic/Melodic Minor, Phrygian, Lydian, Locrian, diminished, whole-tone) | front-loading 7-mode charts dilutes daily jam fluency across Major, Natural Minor, Pentatonics, Dorian, and Mixolydian | once the 4-mode parallel switch (`3/b3`, `6/b6`, `7/b7`) is fluent, apply the same 1-degree alteration to Phrygian (`b2`) or Lydian (`#4`) |
| **timed live-jam reaction speed** | Android touch + Bluetooth latency rule out live-response speed scoring | internalize the 3-step key hunt deterministically in-app first, then race shuffled playlists on a real instrument |

---

## 2. pure-synth 4-family voice palette, spectral ladder & lower interval limits (LILs)

All Wave 1 pitched courses share one pure Web Audio synthesis engine (`docs/research/pitched-music-foundations.md` Sections 1–3, zero external samples, zero new npm packages). Pitched voices route through `pitchedBus` (`HPF 45 Hz` -> `GainNode(0.85)`) into `masterGain` (`MASTER_HEADROOM_GAIN = 0.62`) -> `WaveShaperNode(tanh(1.25x))`, enforcing:

- **headroom & anti-click safety:** `baseGain / N^0.55` polyphony scaling (`keys` cap `8`, `pad` cap `6`, global cap `<= 24` active pitched oscillators), linear attack ramps `>= 5 ms`, lookahead-safe `setTargetAtTime(0.0001, t, tau)` voice stealing/choking, `VoiceBank.silenceActiveVoices(now)` on stop/backgrounding, `0 cents` detune on `keys`/`lead` (`<= ±5 cents` on `pad`), and hard MIDI bounds **`36..84` (`C2..C6`)** (`< C2` vanishes on phone micro-speakers; `> C6` pierces `2.8–4.8 kHz` resonances).
- **canonical pitch contract (`src/contract/`):** YAML authors write human-readable SPN strings (`NoteNameSchema = /^[A-G][#b]?[2-6]$/`, e.g., `"C4"`, `"Eb4"`, `"F#3"`), normalized at compile/runtime to integer MIDI `36..84` so enharmonics never false-fail; keys/modes declare `KeyContext = { tonic, mode }` (`major | minor | dorian | mixolydian | pentatonic_major | pentatonic_minor`) spelled from their parent major key with zero `##`/`bb`.

| voice family | polyphony | safe register (sweet spot) | spectral role & presets (`keys-scales-and-ear` usage) |
| :--- | :---: | :--- | :--- |
| **`bass`** | mono (`1`) | `E2–G3` (`F2–E3`)<br>MIDI `40–55` (hard floor `C2` `36`) | saw+tri + subtle saturation placing `H2–H4` harmonics above phone-speaker `180–250 Hz` rolloff; drives tonic-hunting vamps, relative-vs-parallel drone shifts, and non-tonic-start grooves |
| **`keys`** | poly (`8`) | `C3–G5` (`E3–E5`)<br>MIDI `48–79` (hard cap `C6` `84`) | primary live keyboard tap & scale-probe voice (`epiano` default in U1; rotate `['epiano', 'pluck', 'organ']` in U2+ review pools); HP `140 Hz`, pitch-tracked LP `<= 1800/3400 Hz` |
| **`pad`** | poly (`6`) | `C3–E5` (`E3–C5`)<br>MIDI `48–76` | warm `-6 to -9 dB` tonic `1` or `1–5` sustaining drone (`HP 180 Hz`, dark `LP 1200 Hz`, `<= ±5 cents` detune) grounding scale-degree ear drills without masking probes |
| **`lead`** | mono (`1`) | `C4–A5` (`E4–G5`)<br>MIDI `60–81` (hard cap `C6` `84`) | vocal-presence melody/probe voice (`square_lead` default + `warm_saw` pool preset; `HP 220 Hz`, `LP <= 2600/4200 Hz`, `+2.5 dB` @ `2.1 kHz`, staying strictly below `hat >= 5.8 kHz`) for phrase-ending tonic & modal ear tests |
| **`drums`** *(existing 7 voices)* | — | `42 Hz–15.5 kHz` | locked light backing groove (`kick`, `snare`, `hat`, optional `rim`) giving realistic jam pulse on tonic-hunting and modal ear drills |

### Plomp-Levelt lower interval limits (LILs) & tonal-framing rules

To prevent critical-band beating and mono phone-speaker mud, every authored lesson and Leitner pool transposition enforces these bottom-note floors on `keys`/`pad` simultaneous voicings alongside mandatory tonal framing:

| interval | semitones | lowest allowed bottom note (`keys`/`pad`) | authoring rule in `keys-scales-and-ear` |
| :--- | :---: | :--- | :--- |
| `m2` / `M2` | `1` / `2` | **`E4` (`64`)** / **`C4` (`60`)** | scales play melodically (`arpeggio`); never stack adjacent seconds simultaneously below `C4` |
| `m3` / `M3` | `3` / `4` | **`E3` (`52`, hard `D3` `50`)** / **`D3` (`50`, hard `C3` `48`)** | keep `1–3–5` / `1–b3–5` harmonic previews & rolled shells `>= E3` (`D4–F#4–A4`, `C4–Eb4–G4`, etc.) |
| `P4` / tritone | `5`–`6` | **`C3` (`48`)** | clean harmonic clarity from `C3` up |
| `P5` / `P8` | `7` / `12` | **`G2` (`43`)** / **`E2` (`40`)** | `bass` grooves (`E2–E3`) stay `>= P5` below foreground `keys`/`lead` thirds |

- **tonal-context framing (`1.2–2.2 s`):** every functional scale-degree or modal ear probe starts with a `>= 1.2 s` tonic drone (`1` or `1+5` `pad`) or brisk `1–5–1` / `I–IV–V–I` cadence (`1.6–2.2 s`) + `0.35 s` breath, replaying context whenever consecutive steps change tonic.
- **melodic before harmonic:** introduce every new interval/degree sequentially over a drone (`0.45–0.55 s` -> `0.05 s` gap -> `0.65–0.80 s`) before testing rolled (`60 ms` strum, `arpeggio_then_block`) or simultaneous (`block`) stacks.

---

## 3. block RFCs & phasing decision

`keys-scales-and-ear` requires **one** new interactive block RFC (shared directly with `chords-and-progressions`, `dependencies: none`) plus three small backward-compatible Wave 1 pitched extensions to existing blocks:

1. **[`rfcs/RFC-003-piano-keyboard.md`](../../rfcs/RFC-003-piano-keyboard.md) (`piano_keyboard`) — mandatory for Units 1–5 (shared with Course 3):**
   - **Unified portrait geometry (`360×800` & `411×816`):** built on one 7-white-key `C–B` octave tier at `8 px` gesture-safe inset (`49.1 px` white keys @ `360 px`, `56.4 px` @ `411 px`; `>= 48×70 px` unobstructed lower white-key thumb pads and `48×66–88 px` transparent black-key `<button>` hit-wrappers clearing `MIN_TOUCH_TARGET_PX = 47.5` on both axes; zero horizontal scroll or octave-flip buttons) in two modes:
     - `range: '1oct'` (`12` keys, `C4–B4` or `C3–B3`, `180 px` tall) for early Unit 1 `C`-anchored landmark & single-note drills.
     - `range: '2oct_stacked'` (dual-manual upper `C4–B4` over lower `C3–B3`, or `C4–B5`, plus a `20 px` continuous 24-key linear minimap above the keys; worst-case `.lesson-body` `590/680 px` @ `360×800`, `606/696 px` @ `411×816`) for octave equivalence, all non-C keys, full `1..1'` scales, and Course 3 voicings.
   - **Unified interaction & grading props:**
     - `judge: ['pitch']` (deterministic pitch/pitch-set grading with 3-try reveal and `{ passed, attempts, diagnosticTag? }`).
     - `selectionMode: 'single_note' | 'pitch_set'` (tap-to-audition-and-select for ear/tonic/degree drills vs. tap-to-toggle multi-key selection for scales, tentpoles, parallel modal transforms, and Course 3 chords).
     - `matchMode: 'pitch_class' | 'pitch_class_with_bass' | 'exact_midi'` (`pitch_class` prevents false octave failures on blind tonic/degree ear hunts; `exact_midi` checks ordered scale spans & octave landmarks; `pitch_class_with_bass` serves Course 3 inversions/slash chords).
     - Fading scaffolds & controls: `tonicHighlight: 'full' | 'dot' | 'none'`, `labelMode: 'degrees' | 'note_names' | 'tonic_only' | 'none'`, `allowPlayTarget: boolean` (`false` for pure visual black-key tentpole checks), `lockedNotes`, `starterNotes`, `playbackStyle: 'arpeggio' | 'block' | 'arpeggio_then_block'`, `backingContext` (tonic drone / cadence intro / locked groove), and bottom-third transport (`play target | play mine | drone/clear | hint`) + `block-primary-cta`.
2. **Shared Wave 1 pitched extensions on existing blocks (`src/contract/` — defined in `RFC-003`):**
   - **`PitchedAudioSpec`** alongside `PatternAudioSpecSchema` on `audio_ab_compare` (`clipA.audio`, `clipB.audio`), `multiple_choice` (`audio`), and `markdown_callout` (`audioPreview`), supporting `bars: 1 | 2` A->B contrast clips (`resolveDownbeat: false` on side-by-side state contrasts) and `1.2–2.2 s` tonal context intros.
   - **Pitched `focusTag`s on `audio_ab_compare`:** `tonic`, `degree`, `mode`, `scale_tentpole` (extending `AudioAbFocusTagSchema` so `compile-curriculum` verifies Clip A and Clip B differ on the tested pitched dimension).
   - **Optional read-only `keyboardPreview`** on `multiple_choice` and `markdown_callout` (pitched analog of `patternPreview` for illustrating black-key tentpoles or degree geometry without verbal key-coordinate MC options).
3. **Vertical slice rollout phrasing:**
   - **Phase 5a:** build the shared pure-synth `pitchedBus` (4 voice families) + `piano_keyboard` (`RFC-003`) + `PitchedAudioSpec` + `#/dev/playground` fixtures + `360×800` / `411×816` Playwright checks.
   - **Phase 5b (Part 1 — Units 1–2):** author and ship Units 1–2 (8 lessons, 8 pools) first so real pitched lessons land on the Pixel 11 Pro immediately and unlock `chords-and-progressions` / `melody-and-lead` handoff targets; fold phone playtest Kaizen (black-key ergonomics, speaker unmasking, degree copy) into `PEDAGOGY_PLAYBOOK.md` and the synth bus.
   - **Phase 5b (Part 2 — Units 3–5):** author and ship Units 3–5 (11 lessons, 11 pools) to complete the course.

---

## 4. sequential ID ledger & course rollout plan

> **Phase 4 boundary:** this blueprint defines canonical IDs for coordinated authoring; **do NOT edit `curricula/ids.ledger.json` or create `course.yaml` in this blueprint PR.**

When Phase 5b ships `keys-scales-and-ear` sequentially:

1. **Part 1 (Units 1–2 live):**
   - Create `curricula/keys-scales-and-ear/course.yaml` with `courseId: keys-scales-and-ear`, `shortTitle: keys`, `cityTheme: jungle-canopy`, `wave: wave-1`, live units `unit-1-tonic-and-third` and `unit-2-pentatonics-and-degrees` (8 lessons, 8 concepts), and `upcomingUnits` listing `unit-3-non-c-key-tentpoles`, `unit-4-dorian-and-mixolydian`, and `unit-5-modal-ear-and-key-switching`.
   - Register strictly those 8 `kse-u1-*` / `kse-u2-*` `lessonId`s and their 8 `conceptId`s in `curricula/ids.ledger.json` (never deleting or reusing existing IDs).
2. **Part 2 (Units 3–5 live, unit-by-unit or batched):**
   - As each unit (`unit-3-non-c-key-tentpoles`, `unit-4-dorian-and-mixolydian`, `unit-5-modal-ear-and-key-switching`) ships, register its new `kse-u3-*`..`kse-u5-*` `lessonId`s and `conceptId`s in `curricula/ids.ledger.json`, append the unit and its concepts to `course.yaml`, and remove the matching entry from `upcomingUnits`.
   - Any future rename or removal of a shipped ID must be recorded under `renamed` or `retired` in `curricula/ids.ledger.json` so user progress migrates safely on load.

---

## 5. course overview, cross-course handoffs & acyclic prerequisite DAG

**5 units, 19 lessons, 19 concepts** (strict 1-to-1 `lessonId` -> `conceptId` -> `pools/<conceptId>.yaml`). Every lesson runs **4–7 minutes** (6–7 steps) and unlocks when all concepts in `uses:` reach **Leitner box >= 2** (finishing a lesson with zero failed items promotes its taught concept straight to box 2; any failed item starts it at box 1 for post-sleep 4:00 AM spaced review).

| unit id | title | focus | lessons | share | cross-course role |
| :--- | :--- | :--- | :---: | :---: | :--- |
| `unit-1-tonic-and-third` | tonic gravity, `1–5` anchors & the `3`/`b3` switch | `2+3` black-key landmarks, half/whole steps, hearing tonic `1`, locking `5`, flipping `3` vs. `b3` | 4 | 21% | **unlocks `chords-and-progressions` U1** (Box `>= 2`) |
| `unit-2-pentatonics-and-degrees` | pentatonic frames & functional scale degrees | minor & major pentatonic jam nets, full 7-note Major (`4->3`, `7->1'`) & Natural Minor (`2`, `b6->5`, `b7`) gravity | 4 | 21% | **unlocks `melody-and-lead` U1–U3** (Box `>= 2`) |
| `unit-3-non-c-key-tentpoles` | visual black-key tentpoles across real keys | 1-accidental (`G/Em`, `F/Dm`), sharp (`D/Bm`, `A/F#m`, `E`), flat (`Bb/Gm`, `Eb/Cm`, `Ab/Fm`), relative vs. parallel keys | 4 | 21% | parallel deepening — **zero outgoing cross-course locks** |
| `unit-4-dorian-and-mixolydian` | modal color: dorian & mixolydian | parallel single-degree modal switches (`+6` Dorian, `+b7` Mixolydian) + non-white-key modal tentpoles | 4 | 21% | parallel deepening — **zero outgoing cross-course locks** |
| `unit-5-modal-ear-and-key-switching` | modal ear compass & live jam key hunting | 2-step 4-mode ear compass, non-tonic-start grooves (`IV`/`bVI`/`bVII`/`V`), blind key & parallel mode-switch capstone | 3 | 16% | course capstone — **zero outgoing cross-course locks** |

### locked cross-course handoff contract (STRICTLY Units 1–2 only, Box `>= 2`)

- **Incoming dependencies:** **none** (`kse-u1-keyboard-landmarks` declares `uses: []` so `keys-scales-and-ear` is playable from day 1 alongside `drum-sequencing`).
- **Outgoing cross-course edges (strictly Units 1–2 only; zero outgoing locks from Units 3–5):**

| source unit | `keys-scales-and-ear` `lessonId` | exported `conceptId` (Box `>= 2`) | downstream consumer course & lesson(s) |
| :---: | :--- | :--- | :--- |
| U1 | `kse-u1-keyboard-landmarks` | `keyboard-black-key-landmarks` | `chords-and-progressions` U1: `cp-u1-triads-beyond-white-keys` (`triad-shapes-across-keys`) |
| U1 | `kse-u1-tonic-home-gravity` | `tonic-home-gravity` | *transitively guaranteed* for `chords-and-progressions` U1 via `root-fifth-anchor` |
| U1 | `kse-u1-fifth-anchor-frame` | `root-fifth-anchor` | `chords-and-progressions` U1: `cp-u1-power-chords-and-triad-quality` (`major-minor-triads`) |
| U1 | `kse-u1-major-minor-third-switch` | `major-minor-third-switch` | `chords-and-progressions` U1: `cp-u1-power-chords-and-triad-quality` (`major-minor-triads`) |
| U2 | `kse-u2-minor-pentatonic-frame` | `minor-pentatonic-frame` | `melody-and-lead` U1: `ml-u1-groove-first-motifs` (`rhythmic-motif-hooks`) |
| U2 | `kse-u2-major-pentatonic-frame` | `major-pentatonic-frame` | `melody-and-lead` U3: `ml-u3-pentatonic-safety-net` (`pentatonic-improv-frame`) |
| U2 | `kse-u2-major-scale-gravity` | `major-scale-degree-gravity` | `melody-and-lead` U1: `ml-u1-groove-first-motifs` (`rhythmic-motif-hooks`) |
| U2 | `kse-u2-natural-minor-gravity` | `natural-minor-degree-gravity` | `melody-and-lead` U2: `ml-u2-strong-beat-chord-tones` (`chord-tone-targeting`) |
| U3–U5 | `kse-u3-*` .. `kse-u5-*` | *(11 concepts)* | **none** — sibling courses never gate on Units 3–5 so parallel study stays open |

### concept graph rationale & acyclic DAG

- **Acyclic ordering:** every `uses:` edge points strictly backward to an earlier lesson within `keys-scales-and-ear`.
- **Controlled parallel branching:** Units 1–2 form a tight foundational spine (`keyboard-black-key-landmarks -> tonic-home-gravity -> root-fifth-anchor -> major-minor-third-switch -> minor-pentatonic-frame -> major-pentatonic-frame -> major-scale-degree-gravity -> natural-minor-degree-gravity`), then Unit 3 branches cleanly into parallel `sharp-key-tentpoles` and `flat-key-tentpoles` before converging at `relative-vs-parallel-keys`, and Unit 4 opens parallel `dorian` and `mixolydian` tracks before converging on Unit 5's `four-mode-ear-compass`.

```text
Unit 1 (unit-1-tonic-and-third)  ──> hands off to chords-and-progressions U1
  kse-u1-keyboard-landmarks [keyboard-black-key-landmarks] (uses: [])
    └─> kse-u1-tonic-home-gravity [tonic-home-gravity] (uses: [keyboard-black-key-landmarks])
          └─> kse-u1-fifth-anchor-frame [root-fifth-anchor] (uses: [tonic-home-gravity])
                └─> kse-u1-major-minor-third-switch [major-minor-third-switch] (uses: [root-fifth-anchor])

Unit 2 (unit-2-pentatonics-and-degrees)  ──> hands off to melody-and-lead U1-U3
  kse-u2-minor-pentatonic-frame [minor-pentatonic-frame] (uses: [major-minor-third-switch])
    ├─> kse-u2-major-pentatonic-frame [major-pentatonic-frame] (uses: [minor-pentatonic-frame])
    │     └─> kse-u2-major-scale-gravity [major-scale-degree-gravity] (uses: [major-pentatonic-frame])
    └───────────┴─> kse-u2-natural-minor-gravity [natural-minor-degree-gravity] (uses: [minor-pentatonic-frame, major-scale-degree-gravity])

Unit 3 (unit-3-non-c-key-tentpoles)
  kse-u3-one-accidental-keys [one-accidental-key-tentpoles] (uses: [major-scale-degree-gravity, natural-minor-degree-gravity])
    ├─> kse-u3-sharp-key-tentpoles [sharp-key-tentpoles] (uses: [one-accidental-key-tentpoles])
    └─> kse-u3-flat-key-tentpoles [flat-key-tentpoles] (uses: [one-accidental-key-tentpoles])
          └─> kse-u3-relative-vs-parallel-keys [relative-vs-parallel-keys] (uses: [sharp-key-tentpoles, flat-key-tentpoles])

Unit 4 (unit-4-dorian-and-mixolydian)
  kse-u4-dorian-raised-sixth [dorian-mode-color] (uses: [natural-minor-degree-gravity, relative-vs-parallel-keys])
    └─> kse-u4-dorian-across-keys [dorian-key-tentpoles] (uses: [dorian-mode-color])
  kse-u4-mixolydian-flat-seventh [mixolydian-mode-color] (uses: [major-scale-degree-gravity, relative-vs-parallel-keys])
    └─> kse-u4-mixolydian-across-keys [mixolydian-key-tentpoles] (uses: [mixolydian-mode-color])

Unit 5 (unit-5-modal-ear-and-key-switching)
  kse-u5-four-mode-ear-compass [four-mode-ear-compass] (uses: [dorian-key-tentpoles, mixolydian-key-tentpoles])
    └─> kse-u5-non-tonic-start-key-hunting [non-tonic-key-hunting] (uses: [four-mode-ear-compass])
          └─> kse-u5-key-switching-transfer [key-and-mode-jam-transfer] (uses: [non-tonic-key-hunting])
```

---

## 6. detailed specification: Units 1–5

Every lesson below enforces `PEDAGOGY_PLAYBOOK.md`: **sound-before-symbol** arc (`audio_ab_compare` -> concise `markdown_callout` -> auditory/conceptual `multiple_choice` -> scaffolded/transfer `piano_keyboard`), `estimatedMinutes` `4–7`, **<= 2 consecutive identical graded block types**, **zero back-to-back `markdown_callout` steps**, `shuffleOptions: true` with snake_case `diagnosticTag`s on every wrong `multiple_choice` option, **zero verbal key-coordinate MC options**, **2-bar A->B contrast clips** (`bars: 2`, `resolveDownbeat: false`) for every comparative `multiple_choice`, and SPN pitches strictly inside MIDI `36..84` and Plomp-Levelt LILs.

---

### Unit 1 (`unit-1-tonic-and-third`): tonic gravity, `1–5` anchors & the `3`/`b3` switch

**Unit goal:** orient effortlessly on the `2+3` black-key keyboard islands, hear tonal "home" (`1`) inside a moving groove, lock the `5` anchor across white- and black-key roots, and flip the 1-semitone `3`/`b3` mood switch—unlocking `chords-and-progressions` Unit 1.

**Off-phone practice bridges (Unit 1):**
- **OP-1 / Dirtywave M8:** loop a 1-bar bass drone on any root (`1`), lock `5` (+7 semitones) on beat 3, then alternate `3` (+4) and `b3` (+3) on OP-1 mini-keys or an M8 phrase to feel the mood flip live.
- **Synth keys:** close your eyes, feel the `2+3` black-key islands to land on `C` or `F` without looking, then play `1–5–3` and drop `3` one key left to `b3` across three roots.
- **Guitar / bass:** pick any fret on the E or A string as `1`, grab `5` one string higher and 2 frets up, then slide between `b3` (+3 frets) and `3` (+4 frets) over a looper or backing track.

#### 1.1 `kse-u1-keyboard-landmarks` (`4 min`, 6 steps)
- `teaches: [keyboard-black-key-landmarks]`, `uses: []`
- **theory anchor:** every octave repeats the exact `2+3` black-key island pattern (`C` sits left of the 2-group, `D` sits between them, `F` sits left of the 3-group); octave-equivalent notes share chroma at higher/lower pitch height; adjacent keys along the top edge are 1 semitone (half step, including white-to-white `E–F` and `B–C` where no black key sits), while skipping 1 key equals 2 semitones (whole step).
- **honest scope note:** portrait touch keys build visual island landmarks and interval geometry; 2-hand piano fingering belongs on physical synth keys or OP-1 mini-keys.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: degree`, `keys: epiano`, 96 bpm): melodic half step (`E4 -> F4`, 1 semitone tight rub) vs. whole step (`E4 -> F#4`, 2 semitones clean step).
  2. `markdown_callout` (with `audioPreview` + read-only `keyboardPreview`): maps `C–D–E` around the 2-black island and `F–G–A–B` around the 3-black island, highlights the two white-key half steps (`E–F`, `B–C`), and explains octave height vs. chroma.
  3. `piano_keyboard` (`range: 1oct`, `baseOctave: 4` `C4–B4`, `selectionMode: single_note`, `matchMode: exact_midi`, `tonicHighlight: none`, `labelMode: none`, `allowPlayTarget: false`, `visualLandmarkDrill: true`, `judge: [pitch]`): pure visual geometry check — tap `F4` (directly left of the 3-black-key island).
  4. `multiple_choice` (`shuffleOptions: true`, 2-bar contrast `audio` `bars: 2`, `resolveDownbeat: false` + `keyboardPreview` contrasting `E4–F4` vs. `E4–F#4`): Bar 1 plays `E4 -> F4`; Bar 2 plays `E4 -> F#4`. Diagnose why moving from `E` to the adjacent white key `F` is a half step rather than a whole step (`misses_missing_black_key_semitone`, `confuses_2_and_3_black_key_islands`, `confuses_pitch_height_with_degree`).
  5. `piano_keyboard` (`range: 1oct`, `baseOctave: 4` `C4–B4`, `selectionMode: pitch_set`, `maxSelected: 2`, `matchMode: exact_midi`, `tonicHighlight: none`, `labelMode: none`, `lockedNotes: [E4]`, `allowPlayTarget: true`, `playbackStyle: arpeggio`, `visualLandmarkDrill: true`, `judge: [pitch]`): place a whole step (2 semitones) above locked `E4` (`targetNotes: [E4, F#4]`, climbing onto the black key across the `E–F` boundary).
  6. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: pitch_set`, `matchMode: exact_midi`, `tonicHighlight: none`, `labelMode: none`, `allowPlayTarget: false`, `visualLandmarkDrill: true`, `playbackStyle: arpeggio`, `judge: [pitch]`): tap both `C` landmarks (`C3` and `C4`, left of the 2-black-key island on both manuals — introducing the `2oct_stacked` dual manual + `20 px` linear minimap).
- **diagnostic distractors:** `misses_missing_black_key_semitone`, `confuses_2_and_3_black_key_islands`, `confuses_pitch_height_with_degree`, `keyboard_off_by_one_semitone`, `keyboard_pitch_set_mismatch`.

#### 1.2 `kse-u1-tonic-home-gravity` (`5 min`, 6 steps)
- `teaches: [tonic-home-gravity]`, `uses: [keyboard-black-key-landmarks]`
- **theory anchor:** tonic (`1`) is tonal gravity—the single pitch class where a groove or melody feels completely at rest. Phrases ending on `5`, `2`, or `b7` hang unfinished; sustaining `1` over the groove blends peacefully instead of pulling elsewhere.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: tonic`, `bars: 2`, `resolveDownbeat: false`, `bpm: 96`, `bass`+`drums`+`lead` in `C` major): Clip A ends a short lead phrase hanging open on `G4` (`5`); Clip B lands squarely home on `C4` (`1`).
  2. `markdown_callout` (with `audioPreview`): names **tonic (`1`)** as tonal gravity ("home"), introduces the `drone` button on `piano_keyboard`, and notes humming `1` aloud off-phone accelerates key hunting in live jams.
  3. `multiple_choice` (`shuffleOptions: true`, 2-bar contrast `audio`, `bars: 2`, `resolveDownbeat: false`, `bpm: 98` in `D` major): Bar 1 ends a phrase suspended on `A4` (`5`); Bar 2 resolves the same phrase onto `D4` (`1`). Diagnose what makes Bar 2 feel completely settled (`mistakes_fifth_for_tonic`, `mistakes_first_chord_for_tonic`, `confuses_pitch_height_with_degree`).
  4. `piano_keyboard` (`range: 1oct`, `baseOctave: 4` `C4–B4`, `selectionMode: single_note`, `matchMode: pitch_class`, `tonicHighlight: full`, `labelMode: tonic_only`, `allowPlayTarget: true`, `backingContext: { type: 'groove' }` `C3` bass+drum groove, `judge: [pitch]`): guided tonic lock — audition keys over the looping `C` groove and lock tonic `1` (`C4`).
  5. `audio_ab_compare` (`focusTag: tonic`, `bars: 2`, `resolveDownbeat: false`, `bpm: 94`, `G` groove opening with a `D3` `5` pickup into `G2` `1`): Clip A sustains opening pickup `D4` (`5`, feels suspended) vs. Clip B sustains true resting tonic `G4` (`1`, settles home).
  6. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: single_note`, `matchMode: pitch_class`, `tonicHighlight: none`, `labelMode: note_names`, `allowPlayTarget: true`, `backingContext: unnamed F2-C3 bass+drum vamp`, `judge: [pitch]`): blind tonic hunt — loop the groove, audition keys freely, and lock home `1` (`F3` or `F4`, octave-agnostic via `pitch_class`).
- **diagnostic distractors:** `mistakes_fifth_for_tonic`, `mistakes_first_chord_for_tonic`, `confuses_pitch_height_with_degree`, `keyboard_off_by_one_semitone`.

#### 1.3 `kse-u1-fifth-anchor-frame` (`5 min`, 7 steps)
- `teaches: [root-fifth-anchor]`, `uses: [tonic-home-gravity]`
- **theory anchor:** `5` sits 7 semitones above `1` (or 5 semitones below `1` in inverted bass lines) and fuses into `1` with open, hollow consonance—zero rubbing tension unlike `4` (5 semitones up, leaning downward). On keyboard geometry, every white-key root pairs with a white-key `5` except `B -> F#`, and every black-key root pairs with a black-key `5` except `Bb -> F`.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: degree`, `1.4 s` `C3` `pad` drone + `keys` melodic probe): `C4 -> G4` (`1 -> 5`, hollow stable fusion) vs. `C4 -> F4` (`1 -> 4`, gentle upward friction).
  2. `markdown_callout` (with `audioPreview` + `keyboardPreview`): names `5` (+7 semitones), connects it directly to the learner's bass/power-chord comfort zone, and flags the `B -> F#` / `Bb -> F` visual exceptions.
  3. `multiple_choice` (`shuffleOptions: true`, 2-bar contrast `audio`, `bars: 2`, `resolveDownbeat: false` over `A2` bass+drum drone): Bar 1 plays `1 -> 4` (`A3 -> D4`); Bar 2 plays `1 -> 5` (`A3 -> E4`). Diagnose why Bar 2 locks transparently into the groove (`mistakes_fourth_for_fifth`, `mistakes_fifth_for_tonic`, `confuses_pitch_height_with_degree`).
  4. `piano_keyboard` (`range: 1oct`, `baseOctave: 4` `C4–B4`, `selectionMode: pitch_set`, `maxSelected: 2`, `matchMode: exact_midi`, `tonicHighlight: full`, `labelMode: tonic_only`, `lockedNotes: [C4]`, `allowPlayTarget: true`, `playbackStyle: arpeggio`, `backingContext: { type: 'drone', tonicNote: 'C3' }`, `judge: [pitch]`): hear `1 -> 5` and lock `G4` (`5`, `targetNotes: [C4, G4]`).
  5. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: pitch_set`, `maxSelected: 2`, `matchMode: exact_midi`, `tonicHighlight: dot`, `labelMode: note_names`, `lockedNotes: [Bb3]`, `allowPlayTarget: true`, `playbackStyle: arpeggio`, `backingContext: { type: 'groove' }` `Bb2` bass+drums, `judge: [pitch]`): transfer `5` onto a black-key root (`targetNotes: [Bb3, F4]`, proving the `Bb -> F` exception).
  6. `audio_ab_compare` (`focusTag: degree`, `D3` `pad` drone): low-register pitch-height test — `D4` tonic dropping to low `A3` (`5` below `1`, still hollow and fused) vs. `G3` (`4` below `1`, leaning upward).
  7. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: single_note`, `matchMode: pitch_class`, `tonicHighlight: dot`, `labelMode: none`, `allowPlayTarget: true`, `allowDroneToggle: true`, `backingContext: { type: 'groove' }` `E2` bass+drums, `judge: [pitch]`): bare-key transfer — lock `5` (`B3` or `B4`) over an `E2` groove.
- **diagnostic distractors:** `mistakes_fourth_for_fifth`, `mistakes_fifth_for_tonic`, `confuses_pitch_height_with_degree`, `misses_missing_black_key_semitone`, `keyboard_off_by_one_semitone`.

#### 1.4 `kse-u1-major-minor-third-switch` (`5 min`, 7 steps)
- `teaches: [major-minor-third-switch]`, `uses: [root-fifth-anchor]`
- **theory anchor:** inside a neutral `1–5` shell, one semitone controls the entire major/minor mood: **`3`** (+4 semitones above `1`) opens bright major stability, while **`b3`** (+3 semitones above `1`) darkens into minor. Pitch chroma—not high vs. low register—determines bright vs. dark. Completing this lesson (Box `>= 2`) unlocks `chords-and-progressions` Unit 1.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: degree`, `bpm: 96`, locked `C3–G3` `pad`+drum groove): melodic + `60 ms`-rolled `E4` (`3`, bright major) vs. `Eb4` (`b3`, dark minor).
  2. `markdown_callout` (with `audioPreview` + `keyboardPreview`): names `3` (+4 semitones) vs. `b3` (+3 semitones), emphasizing counting both white and black keys along the top edge, and notes how this `1–3/b3–5` switch opens `chords-and-progressions`.
  3. `multiple_choice` (`shuffleOptions: true`, 2-bar contrast `audio`, `bars: 2`, `resolveDownbeat: false` over `A2–E3` groove): Bar 1 plays `A3–C#4–E4` (`1–3–5`); Bar 2 drops only the middle note 1 semitone to `A3–C4–E4` (`1–b3–5`). Diagnose what changed in Bar 2 (`confuses_major_and_minor_third`, `mistakes_fourth_for_fifth`, `confuses_pitch_height_with_degree`).
  4. `piano_keyboard` (`range: 1oct`, `baseOctave: 4` `C4–B4`, `selectionMode: pitch_set`, `maxSelected: 3`, `matchMode: exact_midi`, `tonicHighlight: full`, `labelMode: degrees`, `lockedNotes: [C4, G4]`, `allowPlayTarget: true`, `playbackStyle: arpeggio_then_block`, `backingContext: { type: 'drone', tonicNote: 'C3', includeFifth: true }`, `judge: [pitch]`): hear `1–b3–5` and place `b3` (`Eb4`) inside the locked `C4–G4` shell (`targetNotes: [C4, Eb4, G4]`).
  5. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: pitch_set`, `matchMode: exact_midi`, `tonicHighlight: dot`, `labelMode: note_names`, `lockedNotes: [D4, A4]`, `starterNotes: [F4]`, `allowPlayTarget: true`, `playbackStyle: arpeggio_then_block`, `backingContext: { type: 'drone', tonicNote: 'D3' }`, `judge: [pitch]`): transformative edit — flip `D` minor's `b3` (`F4`) up 1 semitone to bright `3` (`F#4`) inside locked `D4–A4` (respecting LILs comfortably above `E3`).
  6. `audio_ab_compare` (`focusTag: degree`, `F2` `bass` + `C3` `pad` drone): octave-invariant chroma check — high `Ab4` (`b3`, still dark despite high pitch) vs. lower `A3` (`3`, still bright despite lower pitch).
  7. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: single_note`, `matchMode: pitch_class`, `tonicHighlight: dot`, `labelMode: none`, `allowPlayTarget: true`, `allowDroneToggle: true`, `backingContext: { type: 'groove' }` `G2–D3` bass+drums, `judge: [pitch]`): Unit 1 capstone transfer — hear an unseen `G` minor target over `G2–D3` and lock `b3` (`Bb3` or `Bb4`).
- **diagnostic distractors:** `confuses_major_and_minor_third`, `confuses_pitch_height_with_degree`, `mistakes_fourth_for_fifth`, `misses_missing_black_key_semitone`, `keyboard_off_by_one_semitone`.

---

### Unit 2 (`unit-2-pentatonics-and-degrees`): pentatonic frames & functional scale degrees

**Unit goal:** build instant 5-note minor and major pentatonic jam nets across both white- and black-key roots, then add the two half-step tendency magnets in Major (`4`, `7`) and Natural Minor (`2`, `b6`) so every scale degree is heard by its pull—unlocking `melody-and-lead` Units 1–3.

**Off-phone practice bridges (Unit 2):**
- **OP-1 / Dirtywave M8:** program a 2-bar minor drum+bass groove on one root, restrict your lead track to `1, b3, 4, 5, b7`, then drop in a single `b6 -> 5` on Bar 2 to feel half-step gravity live.
- **Synth keys:** hold a low `1–5` left-hand drone in `A` minor (all white) and `C` minor (`Eb, Bb`); improvise right-hand `1–b3–4–5–b7` riffs, then test `7 -> 1'` in major to feel the magnet pull home.
- **Guitar / bass:** play a 1-string pentatonic groove from any root (`0–3–5–7–10` frets for minor, `0–2–4–7–9` for major) so degree distances lock linearly before tying them to multi-string shapes.

#### 2.1 `kse-u2-minor-pentatonic-frame` (`5 min`, 6 steps)
- `teaches: [minor-pentatonic-frame]`, `uses: [major-minor-third-switch]`
- **theory anchor:** minor pentatonic (`1, b3, 4, 5, b7`) wraps `1–b3–5` with `4` (soft lift) and `b7` (grooving whole-step cushion below `1`), omitting the two sharp half-step tensions (`2, b6`) for an instant zero-clash jam frame. Pairing all-white `A` minor with black-key `C` minor (`Eb, Bb`) prevents white-key fixation.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: degree`, `bpm: 96`, `A2–E3` groove): 3-note `1–b3–5` (`A3–C4–E4`) vs. full 5-note minor pentatonic (`A3–C4–D4–E4–G4`).
  2. `markdown_callout` (with `audioPreview` + `keyboardPreview`): names `1, b3, 4, 5, b7`, explains why skipping `2` and `b6` removes half-step friction, and shows both `A` minor (all white) and `C` minor (`Eb, Bb`).
  3. `multiple_choice` (`shuffleOptions: true`, 2-bar contrast `audio`, `bars: 2`, `resolveDownbeat: false` over `E2` groove): Bar 1 outlines `1–b3–5`; Bar 2 adds `4` (`A3`) and `b7` (`D4`). Diagnose which two degrees expand the minor shell into minor pentatonic (`confuses_pentatonic_gap_with_missing_tonic`, `confuses_leading_tone_and_flat_seventh`, `confuses_major_and_minor_third`).
  4. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: pitch_set`, `matchMode: exact_midi`, `tonicHighlight: full`, `labelMode: degrees`, `lockedNotes: [A3, C4, E4]`, `allowPlayTarget: true`, `playbackStyle: arpeggio`, `backingContext: { type: 'drone', tonicNote: 'A3' }`, `judge: [pitch]`): add `4` (`D4`) and `b7` (`G4`) to complete `A` minor pentatonic.
  5. `audio_ab_compare` (`focusTag: scale_tentpole`, `bpm: 94`, `C3–G3` minor bass+drum groove): true `C` minor pentatonic (`C4–Eb4–F4–G4–Bb4`) vs. white-key slip (`C4–E4–F4–G4–B4` — clashing major `3` and sharp `7`).
  6. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: pitch_set`, `matchMode: exact_midi`, `tonicHighlight: dot`, `labelMode: none`, `lockedNotes: [C4]`, `allowPlayTarget: true`, `playbackStyle: arpeggio`, `backingContext: { type: 'drone', tonicNote: 'C3' }`, `judge: [pitch]`): build `C` minor pentatonic (`C4–Eb4–F4–G4–Bb4`) hitting black keys `Eb4` and `Bb4`.
- **diagnostic distractors:** `confuses_pentatonic_gap_with_missing_tonic`, `treats_white_keys_as_only_key`, `confuses_leading_tone_and_flat_seventh`, `confuses_major_and_minor_third`, `keyboard_pitch_set_mismatch`.

#### 2.2 `kse-u2-major-pentatonic-frame` (`5 min`, 6 steps)
- `teaches: [major-pentatonic-frame]`, `uses: [minor-pentatonic-frame]`
- **theory anchor:** major pentatonic (`1, 2, 3, 5, 6`) expands `1–3–5` with open `2` and warm nostalgic `6` (omitting half-step magnets `4` and `7`). Shifting only the bass tonic under the exact same 5 white keys (`C–D–E–G–A`) flips bright `C` major pentatonic into dark `A` minor pentatonic immediately.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: degree`, `bpm: 98`, identical `G2` groove): `G` minor pentatonic (`G3–Bb3–C4–D4–F4`) vs. `G` major pentatonic (`G3–A3–B3–D4–E4`).
  2. `markdown_callout` (with `audioPreview` + `keyboardPreview`): names `1, 2, 3, 5, 6`, contrasts `2`/`6` warmth against `4`/`b7` minor grit, and previews why tonic gravity decides major vs. minor even on shared keys.
  3. `multiple_choice` (`shuffleOptions: true`, 2-bar contrast `audio`, `bars: 2`, `resolveDownbeat: false`): identical 5-note white-key melody (`C4–D4–E4–G4–A4`); Bar 1 sits over `C3–G3` bass (bright major pentatonic) and Bar 2 shifts ONLY the bass to `A2–E3` (dark minor pentatonic). Diagnose why Bar 2 turns minor despite unchanged melody keys (`confuses_relative_major_and_minor`, `confuses_pentatonic_gap_with_missing_tonic`, `confuses_major_and_minor_third`).
  4. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: pitch_set`, `matchMode: exact_midi`, `tonicHighlight: full`, `labelMode: degrees`, `lockedNotes: [C4, E4, G4]`, `allowPlayTarget: true`, `playbackStyle: arpeggio`, `backingContext: { type: 'drone', tonicNote: 'C3' }`, `judge: [pitch]`): add `2` (`D4`) and `6` (`A4`) to complete `C` major pentatonic.
  5. `audio_ab_compare` (`focusTag: degree`, `bpm: 100`, `D3–A2` bass+drum groove): `D` major pentatonic (`D4–E4–F#4–A4–B4`) vs. `D` minor pentatonic (`D4–F4–G4–A4–C5`).
  6. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: pitch_set`, `matchMode: exact_midi`, `tonicHighlight: dot`, `labelMode: none`, `lockedNotes: [G3]`, `allowPlayTarget: true`, `playbackStyle: arpeggio`, `backingContext: { type: 'drone', tonicNote: 'G3' }`, `judge: [pitch]`): build `G` major pentatonic (`G3–A3–B3–D4–E4`) by ear.
- **diagnostic distractors:** `confuses_relative_major_and_minor`, `confuses_pentatonic_gap_with_missing_tonic`, `confuses_major_and_minor_third`, `keyboard_pitch_set_mismatch`.

#### 2.3 `kse-u2-major-scale-gravity` (`6 min`, 7 steps)
- `teaches: [major-scale-degree-gravity]`, `uses: [major-pentatonic-frame]`
- **theory anchor:** adding two half-step magnets to major pentatonic creates the 7-note Major scale (`1 2 3 4 5 6 7`): **`4`** leans down 1 semitone into `3`, and **`7`** (leading tone) pulls urgently up 1 semitone into `1'`. Hearing degrees as stable pillars (`1, 3, 5`) vs. directional tendencies (`2, 4, 6, 7`) turns any melody into an instant map.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: degree`, `C3` `pad` drone + `keys` probe): 5-note `C` major pentatonic vs. full 7-note `C` major scale spotlighting `4 -> 3` (`F4 -> E4`) and `7 -> 1'` (`B4 -> C5`).
  2. `markdown_callout` (with `audioPreview` + `keyboardPreview`): charts Major's 7 degrees into stable pillars (`1, 3, 5`) vs. active pulls (`4 -> 3`, `7 -> 1'`, warm steps `2, 6`).
  3. `multiple_choice` (`shuffleOptions: true`, 2-bar contrast `audio`, `bars: 2`, `resolveDownbeat: false` over `C3` `pad` drone): Bar 1 lingers on `6` (`A4`, warm and relaxed); Bar 2 hangs on `7` (`B4`, urgent scrape right below `C5`). Diagnose which degree creates Bar 2's tight upward pull into `1'` (`confuses_leading_tone_and_flat_seventh`, `mistakes_fourth_for_fifth`, `confuses_pitch_height_with_degree`).
  4. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: single_note`, `matchMode: pitch_class`, `tonicHighlight: full`, `labelMode: tonic_only`, `allowPlayTarget: true`, `allowDroneToggle: true`, `backingContext: { type: 'cadence', introSec: 1.6 }` `C` major cadence, `judge: [pitch]`): hear `4` (`F4`) leaning gently down toward `3` and lock `4`.
  5. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: pitch_set`, `matchMode: exact_midi`, `tonicHighlight: full`, `labelMode: note_names`, `starterNotes: [C4, D4, E4, G4, A4]`, `allowPlayTarget: true`, `playbackStyle: arpeggio`, `backingContext: { type: 'drone', tonicNote: 'C3' }`, `judge: [pitch]`): transformative build — add `4` (`F4`) and `7` (`B4`) to expand `C` major pentatonic into full `C` major.
  6. `audio_ab_compare` (`focusTag: degree`, `G3–D4` `pad` drone): contrasts the two half-step magnets in `G` major — `4 -> 3` (`C4 -> B3` soft downward settle) vs. `7 -> 1'` (`F#4 -> G4` sharp upward snap).
  7. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: single_note`, `matchMode: pitch_class`, `tonicHighlight: dot`, `labelMode: none`, `allowPlayTarget: true`, `allowDroneToggle: true`, `backingContext: { type: 'cadence', introSec: 1.6 }` `G` major cadence, `judge: [pitch]`): transfer ear check — hear `G` major's leading tone `7` (`F#4`) and lock it on the black key.
- **diagnostic distractors:** `confuses_leading_tone_and_flat_seventh`, `mistakes_fourth_for_fifth`, `treats_white_keys_as_only_key`, `confuses_pitch_height_with_degree`, `keyboard_off_by_one_semitone`.

#### 2.4 `kse-u2-natural-minor-gravity` (`6 min`, 7 steps)
- `teaches: [natural-minor-degree-gravity]`, `uses: [minor-pentatonic-frame, major-scale-degree-gravity]`
- **theory anchor:** adding `2` (step bridge between `1` and `b3`) and **`b6`** (dark, melancholic half-step drop into `5`) turns minor pentatonic into full 7-note Natural Minor (`1 2 b3 4 5 b6 b7`). Unlike major's tight `7 -> 1'` leading tone, Natural Minor's `b7` keeps a full whole-step groove cushion under `1`. Completing Unit 2 unlocks `melody-and-lead` Units 1–3.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: degree`, `A3–E4` minor `pad` drone): `A` minor pentatonic vs. full `A` natural minor spotlighting `b6 -> 5` (`F4 -> E4`).
  2. `markdown_callout` (with `audioPreview` + `keyboardPreview`): maps Natural Minor's 7 degrees (`1 2 b3 4 5 b6 b7`), contrasting heavy `b6 -> 5` against major's warm `6` and `b7` against `7 -> 1'`.
  3. `multiple_choice` (`shuffleOptions: true`, 2-bar contrast `audio`, `bars: 2`, `resolveDownbeat: false` over `E2–B2` minor groove): Bar 1 plays `5 -> b7 -> 5` (open groove); Bar 2 plays `5 -> b6 -> 5` (`B3 -> C4 -> B3`, dark cinematic sigh). Diagnose which degree creates Bar 2's heavy half-step pull down onto `5` (`confuses_dorian_with_natural_minor`, `confuses_leading_tone_and_flat_seventh`, `mistakes_fourth_for_fifth`).
  4. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: single_note`, `matchMode: pitch_class`, `tonicHighlight: full`, `labelMode: tonic_only`, `allowPlayTarget: true`, `allowDroneToggle: true`, `backingContext: { type: 'cadence', introSec: 1.6 }` `A` minor cadence, `judge: [pitch]`): hear `b6` (`F4`) pulling darkly into `5` (`E4`) and lock `b6`.
  5. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: pitch_set`, `matchMode: exact_midi`, `tonicHighlight: full`, `labelMode: note_names`, `starterNotes: [A3, C4, D4, E4, G4]`, `allowPlayTarget: true`, `playbackStyle: arpeggio`, `backingContext: { type: 'drone', tonicNote: 'A3' }`, `judge: [pitch]`): transformative build — add `2` (`B3`) and `b6` (`F4`) to expand `A` minor pentatonic into full `A` natural minor.
  6. `audio_ab_compare` (`focusTag: degree`, `C3–G3` minor `pad` drone): `b7` (`Bb3`, whole-step cushion) vs. `7` (`B3`, sharp half-step leading-tone scrape).
  7. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: single_note`, `matchMode: pitch_class`, `tonicHighlight: dot`, `labelMode: none`, `allowPlayTarget: true`, `allowDroneToggle: true`, `backingContext: { type: 'cadence', introSec: 1.6 }` `D` minor cadence, `judge: [pitch]`): Unit 2 capstone ear transfer — hear `b6` (`Bb3`) leaning darkly into `5` (`A3`) in `D` minor and lock it on the black key.
- **diagnostic distractors:** `confuses_leading_tone_and_flat_seventh`, `confuses_dorian_with_natural_minor`, `treats_white_keys_as_only_key`, `mistakes_fourth_for_fifth`, `keyboard_off_by_one_semitone`.

---

### Unit 3 (`unit-3-non-c-key-tentpoles`): visual black-key tentpoles across real keys

**Unit goal:** permanently retire the all-white C-major crutch by anchoring high-frequency guitar/indie sharp keys (`G/Em`, `D/Bm`, `A/F#m`, `E`) and electronic/hip-hop flat keys (`F/Dm`, `Bb/Gm`, `Eb/Cm`, `Ab/Fm`) to their 1–4 visual black-key tentpoles, and separating relative vs. parallel key shifts cleanly by ear and geometry.

**Off-phone practice bridges (Unit 3):**
- **OP-1 / Dirtywave M8:** pick one non-C key per session (`D` maj = `F#/C#`, `Eb` maj = `Eb/Ab/Bb`) and build a 4-bar sketch with transpose OFF so the black-key tentpoles guide your fingers naturally.
- **Synth keys:** before running a scale in `D`, `A`, `Bb`, or `Eb`, press *only* the key's 2–3 black-key tentpoles as a visual grip, then weave the white keys around those locked landmarks.
- **Guitar / bass:** jam over a `G` major backing track and an `E` minor track back-to-back using the exact same fret notes; feel how landing phrases on `G` vs. `E` flips the entire mood.

#### 3.1 `kse-u3-one-accidental-keys` (`5 min`, 7 steps)
- `teaches: [one-accidental-key-tentpoles]`, `uses: [major-scale-degree-gravity, natural-minor-degree-gravity]`
- **theory anchor:** two 1-black-key pairs cover massive real-world repertoire with minimal visual load: **`G` major / `E` minor** (lone black `F#` = `7` in `G`, `2` in `Em`) and **`F` major / `D` minor** (lone black `Bb` = `4` in `F`, `b6` in `Dm`). Forgetting the lone black key breaks scale gravity immediately (`F` natural drops `G` into Mixolydian; `B` natural creates a sharp `#4` tritone in `F`).
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: scale_tentpole`, `G3–D4` `pad` drone): `G` major with lone black tentpole `F#4` (`7 -> 1'`) vs. all-white slip (`F4` natural).
  2. `markdown_callout` (with `audioPreview` + `keyboardPreview`): introduces the **black-key tentpole method** for `G/Em` (`F#`, left edge of 3-black island) and `F/Dm` (`Bb`, right edge of 3-black island).
  3. `multiple_choice` (`shuffleOptions: true`, 2-bar contrast `audio`, `bars: 2`, `resolveDownbeat: false` + `keyboardPreview` highlighting `Bb` vs. `B` in `F` major): Bar 1 uses `Bb3` (`4`); Bar 2 slips onto white-key `B3` (`#4` tritone). Diagnose why skipping `F` major's lone black tentpole creates Bar 2's sharp clash (`treats_white_keys_as_only_key`, `misses_missing_black_key_semitone`, `confuses_2_and_3_black_key_islands`).
  4. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: single_note`, `matchMode: pitch_class`, `tonicHighlight: full`, `labelMode: none`, `allowPlayTarget: false`, `visualLandmarkDrill: true`, `judge: [pitch]`): pure visual tentpole lock — tap the lone black-key tentpole of `G` major (`F#`).
  5. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: pitch_set`, `matchMode: exact_midi`, `tonicHighlight: dot`, `labelMode: note_names`, `starterNotes: [F3, G3, A3, B3, C4, D4, E4]`, `allowPlayTarget: true`, `visualLandmarkDrill: true`, `playbackStyle: arpeggio`, `backingContext: { type: 'drone', tonicNote: 'F3' }`, `judge: [pitch]`): repair a broken all-white `F` major scale by moving `B3 -> Bb3`.
  6. `audio_ab_compare` (`focusTag: scale_tentpole`, `D3–A3` minor `pad` drone): `D` natural minor (`Bb3` = `b6`) vs. white-key slip (`B3` natural lifting brighter).
  7. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: pitch_set`, `matchMode: exact_midi`, `tonicHighlight: dot`, `labelMode: none`, `lockedNotes: [E3, G3, B3]`, `allowPlayTarget: true`, `visualLandmarkDrill: true`, `playbackStyle: arpeggio`, `backingContext: { type: 'groove' }` `E2` bass+drums, `judge: [pitch]`): build full `E` natural minor (`E3–F#3–G3–A3–B3–C4–D4`) anchored on `F#3`.
- **diagnostic distractors:** `treats_white_keys_as_only_key`, `confuses_2_and_3_black_key_islands`, `misses_missing_black_key_semitone`, `keyboard_pitch_set_mismatch`.

#### 3.2 `kse-u3-sharp-key-tentpoles` (`6 min`, 7 steps)
- `teaches: [sharp-key-tentpoles]`, `uses: [one-accidental-key-tentpoles]`
- **theory anchor:** high-frequency guitar/indie/post-hardcore sharp keys follow symmetric visual silhouettes: **`D` major / `B` minor** = twin left-edge black keys (`F#, C#` = `3, 7` in `D`); **`A` major / `F#` minor** = three black keys (`C#, F#, G#` = `3, 6, 7` in `A`); **`E` major / `C#` minor** = four black keys (`F#, G#, C#, D#`) leaving just three white pillars (`E, A, B` = `1, 4, 5`).
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: scale_tentpole`, `D3–A2` indie bass+drum groove): `D` major (`F#, C#`) vs. missing `C#` (`C` natural).
  2. `markdown_callout` (with `audioPreview` + `keyboardPreview`): maps `D/Bm` (twin left-edge black `F#, C#`), `A/F#m` (`C#, F#, G#`), and `E/C#m` (invert the lens: lock white `1–4–5` pillars `E, A, B` + 4 black keys).
  3. `multiple_choice` (`shuffleOptions: true`, `keyboardPreview` showing `E` major's 4 black keys + 3 white pillars): conceptual silhouette check — in `E` major, which three scale degrees sit on white keys (`1, 4, 5` — `E, A, B`) so dense sharp keys stay effortless to scan (`black_key_visual_disorientation`, `treats_white_keys_as_only_key`, `misses_missing_black_key_semitone`).
  4. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: pitch_set`, `matchMode: pitch_class`, `tonicHighlight: full`, `labelMode: none`, `allowPlayTarget: false`, `visualLandmarkDrill: true`, `playbackStyle: arpeggio`, `judge: [pitch]`): pure visual tentpole lock — tap strictly the 2 black-key tentpoles of `D` major (`F#`, `C#`).
  5. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: pitch_set`, `matchMode: exact_midi`, `tonicHighlight: dot`, `labelMode: note_names`, `lockedNotes: [A3, D4, E4]`, `allowPlayTarget: true`, `visualLandmarkDrill: true`, `playbackStyle: arpeggio`, `backingContext: { type: 'groove' }` `A2` bass+drums, `judge: [pitch]`): build full `A` major (`A3–B3–C#4–D4–E4–F#4–G#4`).
  6. `audio_ab_compare` (`focusTag: scale_tentpole`, `E2–B2` groove): `E` major (`F#, G#, C#, D#`) vs. dropped `G# -> G` (collapsing bright `3` into minor).
  7. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: pitch_set`, `matchMode: exact_midi`, `tonicHighlight: none`, `labelMode: none`, `lockedNotes: [E3, A3, B3]`, `allowPlayTarget: true`, `visualLandmarkDrill: true`, `playbackStyle: arpeggio`, `backingContext: { type: 'groove' }` `E2` bass+drums, `judge: [pitch]`): place `E` major's 4 black tentpoles (`F#3, G#3, C#4, D#4`) around the locked white `1–4–5` pillars.
- **diagnostic distractors:** `black_key_visual_disorientation`, `treats_white_keys_as_only_key`, `misses_missing_black_key_semitone`, `confuses_major_and_minor_third`, `keyboard_pitch_set_mismatch`.

#### 3.3 `kse-u3-flat-key-tentpoles` (`6 min`, 7 steps)
- `teaches: [flat-key-tentpoles]`, `uses: [one-accidental-key-tentpoles]`
- **theory anchor:** high-frequency electronic/hip-hop/synth flat keys build cleanly from the right edge of the black-key islands: **`Bb` major / `G` minor** (`Bb, Eb` = `1, 4` in `Bb` / `b3, b6` in `Gm`); **`Eb` major / `C` minor** (`Eb, Ab, Bb` = black `1, 4, 5` triangle in `Eb` / black `b3, b6, b7` in `Cm`); **`Ab` major / `F` minor** (`Ab, Bb, Db, Eb` leaving white `C, F, G`).
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: scale_tentpole`, `Eb3–Bb2` synth bass+drum groove): `Eb` major (`Eb, Ab, Bb`) vs. slipping `Ab -> A` natural (sharp `#4` rub).
  2. `markdown_callout` (with `audioPreview` + `keyboardPreview`): maps `Bb/Gm` (twin right-edge black `Bb, Eb`), `Eb/Cm` (black `Eb, Ab, Bb` triad), and `Ab/Fm` (4 black keys around white `C, F, G`).
  3. `multiple_choice` (`shuffleOptions: true`, 2-bar contrast `audio`, `bars: 2`, `resolveDownbeat: false` + `keyboardPreview` in `C` minor): Bar 1 uses all three black tentpoles (`Eb, Ab, Bb`); Bar 2 slips `Ab -> A` natural. Diagnose what slipped in Bar 2 (`black_key_visual_disorientation`, `treats_white_keys_as_only_key`, `confuses_leading_tone_and_flat_seventh`).
  4. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: pitch_set`, `matchMode: pitch_class`, `tonicHighlight: full`, `labelMode: none`, `allowPlayTarget: false`, `visualLandmarkDrill: true`, `playbackStyle: arpeggio`, `judge: [pitch]`): pure visual tentpole lock — tap strictly the 3 black-key tentpoles of `Eb` major / `C` minor (`Eb, Ab, Bb`).
  5. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: pitch_set`, `matchMode: exact_midi`, `tonicHighlight: dot`, `labelMode: note_names`, `lockedNotes: [G3, D4]`, `allowPlayTarget: true`, `visualLandmarkDrill: true`, `playbackStyle: arpeggio`, `backingContext: { type: 'groove' }` `G2` hip-hop bass+drums, `judge: [pitch]`): build full `G` natural minor (`G3–A3–Bb3–C4–D4–Eb4–F4`).
  6. `audio_ab_compare` (`focusTag: scale_tentpole`, `Ab2–Eb3` groove): `Ab` major (`Ab3–Bb3–C4–Db4–Eb4–F4–G4`) vs. missing `Db -> D` natural.
  7. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: pitch_set`, `matchMode: exact_midi`, `tonicHighlight: none`, `labelMode: none`, `lockedNotes: [C4, F4, G4]`, `allowPlayTarget: true`, `visualLandmarkDrill: true`, `playbackStyle: arpeggio`, `backingContext: { type: 'groove' }` `C3` synth bass+drums, `judge: [pitch]`): build `C` natural minor (`C4–D4–Eb4–F4–G4–Ab4–Bb4`) around locked white `1–4–5` pillars.
- **diagnostic distractors:** `black_key_visual_disorientation`, `treats_white_keys_as_only_key`, `confuses_2_and_3_black_key_islands`, `confuses_leading_tone_and_flat_seventh`, `keyboard_pitch_set_mismatch`.

#### 3.4 `kse-u3-relative-vs-parallel-keys` (`6 min`, 7 steps)
- `teaches: [relative-vs-parallel-keys]`, `uses: [sharp-key-tentpoles, flat-key-tentpoles]`
- **theory anchor:** **relative pairs** (`G/Em`, `Eb/Cm`, `D/Bm`) lock the exact same keyboard tentpoles while shifting tonic `1` by 3 semitones (down 3 from Major -> relative Minor); **parallel pairs** (`C` maj / `C` min, `D` maj / `D` min) lock tonic `1` & `5` in place while flipping `3, 6, 7 <-> b3, b6, b7` onto different black/white keys. Mastering parallel shifts directly unlocks Unit 4's modal switches.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: tonic`, `bars: 2`, `resolveDownbeat: false`): identical `Eb, Ab, Bb` melody over `Eb3` bass drone (bright `Eb` major) vs. `C3` bass drone (dark `C` minor).
  2. `markdown_callout` (with `audioPreview` + `keyboardPreview`): contrasts **relative** (same keys, new tonic `±3` semitones) vs. **parallel** (same `1 & 5`, flip `3/6/7 <-> b3/b6/b7`).
  3. `multiple_choice` (`shuffleOptions: true`, 2-bar contrast `audio`, `bars: 2`, `resolveDownbeat: false`): Bar 1 plays `D` major (`F#, C#`); Bar 2 keeps the exact same `D3` bass tonic and flips to `D` natural minor (`F, Bb, C`). Diagnose whether Bar 2 is a parallel or relative shift and why (`confuses_parallel_and_relative_shift`, `confuses_relative_major_and_minor`, `black_key_visual_disorientation`).
  4. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: single_note`, `matchMode: pitch_class`, `tonicHighlight: full`, `labelMode: note_names`, `allowPlayTarget: false`, `visualLandmarkDrill: true`, `judge: [pitch]`): relative-pair finder — with `G` major's tonic highlighted (`G`), tap its relative minor tonic 3 semitones down (`E3` or `E4`).
  5. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: pitch_set`, `matchMode: exact_midi`, `tonicHighlight: full`, `labelMode: note_names`, `starterNotes: [C4, D4, E4, F4, G4, A4, B4]`, `allowPlayTarget: true`, `playbackStyle: arpeggio`, `backingContext: { type: 'drone', tonicNote: 'C3' }`, `judge: [pitch]`): parallel transform — convert `C` major into parallel `C` natural minor (`Eb4, Ab4, Bb4`) on the same tonic.
  6. `audio_ab_compare` (`focusTag: mode`, `bars: 2`, `resolveDownbeat: false`): `D` major -> `B` minor (relative: tonic moves, keys stay `F#, C#`) vs. `D` major -> `D` minor (parallel: tonic stays `D`, tentpoles change to `Bb`).
  7. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: pitch_set`, `matchMode: exact_midi`, `tonicHighlight: dot`, `labelMode: none`, `starterNotes: [D3, E3, F#3, G3, A3, B3, C#4]`, `allowPlayTarget: true`, `playbackStyle: arpeggio`, `backingContext: { type: 'groove' }` `D3` bass+drums, `judge: [pitch]`): Unit 3 capstone transform — flip `D` major into parallel `D` natural minor (`D3–E3–F3–G3–A3–Bb3–C4`).
- **diagnostic distractors:** `confuses_parallel_and_relative_shift`, `confuses_relative_major_and_minor`, `black_key_visual_disorientation`, `keyboard_pitch_set_mismatch`.

---

### Unit 4 (`unit-4-dorian-and-mixolydian`): modal color — dorian & mixolydian

**Unit goal:** hear and build Dorian (`1 2 b3 4 5 6 b7`) and Mixolydian (`1 2 3 4 5 6 b7`) via parallel 1-degree switches from Natural Minor and Major—and break the "Dorian = D white keys / Mixolydian = G white keys" trap across practical jam keys.

**Off-phone practice bridges (Unit 4):**
- **OP-1 / Dirtywave M8:** loop a hypnotic 1-chord minor groove (`Dm` or `Am`) alternating `b6` vs. raised `6` (Dorian)—or a major groove (`G` or `D`) swapping `7` vs. `b7` (Mixolydian)—across bars 1 and 2.
- **Synth keys:** hold a left-hand `C–G` drone, play `C` minor pentatonic (`C–Eb–F–G–Bb`), and lean deliberately on white-key `A` (`6`) for instant `C` Dorian—then flip `Eb -> E` for `C` Mixolydian.
- **Guitar / bass:** over a 1-chord `E` minor or `A` minor groove, jam minor pentatonic and spotlight raised `6` (2 frets above `5`) on beat 3 for immediate funk/house/post-hardcore Dorian lift.

#### 4.1 `kse-u4-dorian-raised-sixth` (`6 min`, 7 steps)
- `teaches: [dorian-mode-color]`, `uses: [natural-minor-degree-gravity, relative-vs-parallel-keys]`
- **theory anchor:** **Dorian = Natural Minor + raised `6`** (`1 2 b3 4 5 6 b7`). Keeping `1–b3–5` intact preserves a dark minor core, while raising `b6 -> 6` replaces Natural Minor's heavy downward half-step pull with a cool, open, funky/bittersweet whole-step lift above `5`.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: mode`, `bpm: 102`, identical funky `D3–A2` minor bass+drum groove): Natural Minor (`Bb3 = b6`) vs. Dorian (`B3 = 6`).
  2. `markdown_callout` (with `audioPreview` + `keyboardPreview`): defines Dorian strictly as parallel `Natural Minor + raised 6`, highlighting why it stays in the minor family (`b3`) despite feeling brighter than Natural Minor.
  3. `multiple_choice` (`shuffleOptions: true`, 2-bar contrast `audio`, `bars: 2`, `resolveDownbeat: false` over `A2–E3` house groove): Bar 1 plays `A` natural minor (`F4 = b6`); Bar 2 raises one note to `F#4` (`6`). Diagnose what lifted Bar 2 while keeping the groove minor (`confuses_dorian_with_natural_minor`, `confuses_dorian_with_major`, `confuses_leading_tone_and_flat_seventh`).
  4. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: single_note`, `matchMode: pitch_class`, `tonicHighlight: full`, `labelMode: tonic_only`, `allowPlayTarget: true`, `allowDroneToggle: true`, `backingContext: { type: 'groove' }` `D3–A2` minor bass+drums, `judge: [pitch]`): hear Dorian's raised `6` (`B3`) lifting above `5` (`A3`) and lock it.
  5. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: pitch_set`, `matchMode: exact_midi`, `tonicHighlight: full`, `labelMode: degrees`, `starterNotes: [C4, D4, Eb4, F4, G4, Ab4, Bb4]`, `allowPlayTarget: true`, `playbackStyle: arpeggio`, `backingContext: { type: 'groove' }` `C3` minor bass+drums, `judge: [pitch]`): parallel transform — flip `C` natural minor into `C` Dorian by raising `Ab4 -> A4` (`b6 -> 6`).
  6. `audio_ab_compare` (`focusTag: mode`, `bpm: 106`, `E2–B2` indie/post-hardcore groove): `E` natural minor (`C4 = b6`) vs. `E` Dorian (`C#4 = 6`).
  7. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: single_note`, `matchMode: pitch_class`, `tonicHighlight: dot`, `labelMode: none`, `allowPlayTarget: true`, `allowDroneToggle: true`, `backingContext: { type: 'groove' }` `A2–E3` minor bass+drums, `judge: [pitch]`): ear transfer — lock Dorian's raised `6` (`F#4`) over an `A` minor vamp.
- **diagnostic distractors:** `confuses_dorian_with_natural_minor`, `confuses_dorian_with_major`, `confuses_major_and_minor_third`, `keyboard_off_by_one_semitone`.

#### 4.2 `kse-u4-dorian-across-keys` (`5 min`, 6 steps)
- `teaches: [dorian-key-tentpoles]`, `uses: [dorian-mode-color]`
- **theory anchor:** Dorian is a degree formula (`1 2 b3 4 5 6 b7`), never "D white keys." Raising `b6 -> 6` adds 1 sharp or cancels 1 flat compared to the parallel Natural Minor key: `D` Dorian (all white), `A` Dorian (`F#` = `6`), `E` Dorian (`F#, C#` with `C#` = `6`), `G` Dorian (`Bb` + white `E` = `6`), `C` Dorian (`Eb, Bb` + white `A` = `6`).
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: scale_tentpole`, `A2–E3` groove): `A` Dorian (`F#4 = 6`) vs. all-white `A` natural minor (`F4 = b6`) — breaks the all-white Dorian shortcut.
  2. `markdown_callout` (with `audioPreview` + `keyboardPreview`): maps raised-`6` tentpoles across `D`, `A`, `E`, `G`, and `C` Dorian, showing how flat-key Dorian (`G`, `C`) drops a black key onto a white `6`.
  3. `multiple_choice` (`shuffleOptions: true`, 2-bar contrast `audio`, `bars: 2`, `resolveDownbeat: false` + `keyboardPreview` in `G`): Bar 1 plays `G` natural minor (`Bb, Eb`); Bar 2 raises `Eb -> E` natural for `G` Dorian. Diagnose why `G` Dorian uses one *fewer* black key than `G` natural minor (`treats_mode_as_white_key_only`, `confuses_dorian_with_natural_minor`, `confuses_parallel_and_relative_shift`).
  4. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: pitch_set`, `matchMode: exact_midi`, `tonicHighlight: dot`, `labelMode: note_names`, `lockedNotes: [A3, C4, E4]`, `allowPlayTarget: true`, `visualLandmarkDrill: true`, `playbackStyle: arpeggio`, `backingContext: { type: 'groove' }` `A2` bass+drums, `judge: [pitch]`): build full `A` Dorian (`A3–B3–C4–D4–E4–F#4–G4`).
  5. `audio_ab_compare` (`focusTag: scale_tentpole`, `G2–D3` groove): `G` Dorian (`Bb3, E4`) vs. `G` natural minor (`Bb3, Eb4`).
  6. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: pitch_set`, `matchMode: exact_midi`, `tonicHighlight: dot`, `labelMode: none`, `starterNotes: [E3, F#3, G3, A3, B3, C4, D4]`, `allowPlayTarget: true`, `visualLandmarkDrill: true`, `playbackStyle: arpeggio`, `backingContext: { type: 'groove' }` `E2` bass+drums, `judge: [pitch]`): parallel transform — flip `E` natural minor into `E` Dorian by moving `C4 -> C#4`.
- **diagnostic distractors:** `treats_mode_as_white_key_only`, `confuses_dorian_with_natural_minor`, `black_key_visual_disorientation`, `keyboard_pitch_set_mismatch`.

#### 4.3 `kse-u4-mixolydian-flat-seventh` (`6 min`, 7 steps)
- `teaches: [mixolydian-mode-color]`, `uses: [major-scale-degree-gravity, relative-vs-parallel-keys]`
- **theory anchor:** **Mixolydian = Major + lowered `b7`** (`1 2 3 4 5 6 b7`). Keeping `1–3–5` bright major while dropping `7 -> b7` replaces classical leading-tone urgency with hypnotic indie, electronic, and rock groove swagger. Comparing Mixolydian against Dorian on the same tonic proves both share `6` and `b7`—only `3` vs. `b3` splits them.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: mode`, `bpm: 104`, driving `G2–D3` groove): `G` Major (`F#4 = 7`, tight classical snap) vs. `G` Mixolydian (`F4 = b7`, relaxed swagger).
  2. `markdown_callout` (with `audioPreview` + `keyboardPreview`): defines Mixolydian strictly as parallel `Major + lowered b7`, clarifying why bright `3` keeps it major rather than minor.
  3. `multiple_choice` (`shuffleOptions: true`, 2-bar contrast `audio`, `bars: 2`, `resolveDownbeat: false` over `C3–G3` bass+drum groove): Bar 1 plays `C` major (`B4 = 7`); Bar 2 drops only the top degree to `Bb4` (`b7`). Diagnose why Bar 2 grooves looser without becoming minor (`confuses_mixolydian_with_minor`, `confuses_mixolydian_with_major`, `confuses_leading_tone_and_flat_seventh`).
  4. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: single_note`, `matchMode: pitch_class`, `tonicHighlight: full`, `labelMode: tonic_only`, `allowPlayTarget: true`, `allowDroneToggle: true`, `backingContext: { type: 'groove' }` `C3–G3` bass+drums, `judge: [pitch]`): hear `b7` (`Bb4`) sitting a relaxed whole step below `1'` and lock it.
  5. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: pitch_set`, `matchMode: exact_midi`, `tonicHighlight: full`, `labelMode: degrees`, `starterNotes: [C4, D4, E4, F4, G4, A4, B4]`, `allowPlayTarget: true`, `playbackStyle: arpeggio`, `backingContext: { type: 'groove' }` `C3` bass+drums, `judge: [pitch]`): parallel transform — flip `C` major into `C` Mixolydian by dropping `B4 -> Bb4` (`7 -> b7`).
  6. `audio_ab_compare` (`focusTag: mode`, `bpm: 100`, `D3–A2` bass+drum vamp): `D` Mixolydian (`F#3 = 3`, `C4 = b7`) vs. `D` Dorian (`F3 = b3`, `C4 = b7`) — proves `3` vs. `b3` separates them cleanly.
  7. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: single_note`, `matchMode: pitch_class`, `tonicHighlight: dot`, `labelMode: none`, `allowPlayTarget: true`, `allowDroneToggle: true`, `backingContext: { type: 'groove' }` `D3–A2` bass+drums, `judge: [pitch]`): ear transfer — lock `D` Mixolydian's lowered `b7` (`C4`, avoiding `D` major's black `C#4`).
- **diagnostic distractors:** `confuses_mixolydian_with_minor`, `confuses_mixolydian_with_major`, `confuses_leading_tone_and_flat_seventh`, `confuses_major_and_minor_third`, `keyboard_off_by_one_semitone`.

#### 4.4 `kse-u4-mixolydian-across-keys` (`5 min`, 6 steps)
- `teaches: [mixolydian-key-tentpoles]`, `uses: [mixolydian-mode-color]`
- **theory anchor:** Mixolydian cancels 1 sharp (or adds 1 flat) compared to parallel Major: `G` Mixolydian (all white), `D` Mixolydian (lone black `F#` = `3`, white `C` = `b7`), `A` Mixolydian (`C#, F#`, white `G` = `b7`), `E` Mixolydian (`F#, G#, C#`, white `D` = `b7`), and `C` Mixolydian (lone black `Bb` = `b7`).
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: scale_tentpole`, `A2–E3` groove): `A` Mixolydian (`C#, F#`, white `G` = `b7`) vs. `A` Major (`C#, F#, G#`) — breaks the "Mixolydian = G white keys" trap.
  2. `markdown_callout` (with `audioPreview` + `keyboardPreview`): maps lowered-`b7` tentpoles across `G`, `D`, `A`, `E`, and `C` Mixolydian, noting how sharp-key Mixolydian simply releases the leading-tone black key.
  3. `multiple_choice` (`shuffleOptions: true`, 2-bar contrast `audio`, `bars: 2`, `resolveDownbeat: false` + `keyboardPreview` in `D`): Bar 1 plays `D` major (`F#, C#`); Bar 2 drops `C# -> C` natural. Diagnose why `D` Mixolydian keeps `F#` (`3`) while dropping `C#` (`treats_mode_as_white_key_only`, `confuses_mixolydian_with_major`, `confuses_mixolydian_with_minor`).
  4. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: pitch_set`, `matchMode: exact_midi`, `tonicHighlight: dot`, `labelMode: note_names`, `starterNotes: [D3, E3, F#3, G3, A3, B3, C#4]`, `allowPlayTarget: true`, `visualLandmarkDrill: true`, `playbackStyle: arpeggio`, `backingContext: { type: 'groove' }` `D3–A2` bass+drums, `judge: [pitch]`): parallel transform — flip `D` major into `D` Mixolydian by moving `C#4 -> C4`.
  5. `audio_ab_compare` (`focusTag: scale_tentpole`, `E2–B2` groove): `E` Mixolydian (`F#, G#, C#`, white `D`) vs. `E` Dorian (`F#, C#`, white `G, D`).
  6. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: pitch_set`, `matchMode: exact_midi`, `tonicHighlight: dot`, `labelMode: none`, `lockedNotes: [A3, C#4, E4]`, `allowPlayTarget: true`, `visualLandmarkDrill: true`, `playbackStyle: arpeggio`, `backingContext: { type: 'groove' }` `A2` bass+drums, `judge: [pitch]`): build full `A` Mixolydian (`A3–B3–C#4–D4–E4–F#4–G4`).
- **diagnostic distractors:** `treats_mode_as_white_key_only`, `confuses_mixolydian_with_major`, `confuses_mixolydian_with_minor`, `black_key_visual_disorientation`, `keyboard_pitch_set_mismatch`.

---

### Unit 5 (`unit-5-modal-ear-and-key-switching`): modal ear compass & live jam key hunting

**Unit goal:** turn all four practical modes and visual tentpoles into an instant live-jam habit—classifying Major, Mixolydian, Natural Minor, and Dorian in two ear questions, finding true tonic `1` on loops that open on `IV`/`bVI`/`bVII`/`V`, and tracking parallel mode switches in unseen sharp and flat keys.

**Off-phone practice bridges (Unit 5):**
- **OP-1 / Dirtywave M8:** shuffle a playlist, hold one synth note until it disappears peacefully into the song (`1`), then run the 2-step ear compass (`3`/`b3`, then `6`/`b6` or `7`/`b7`) before sketching a bass or lead layer.
- **Synth keys:** put a random track on speakers, hunt `1` with one finger in the bass register, confirm `5`, and test `3`/`b3` + `6`/`b7`—ignoring whatever chord starts Bar 1.
- **Guitar / bass:** slide one finger along the E or A string over an unfamiliar track until you hit total rest (`1`), confirm `5` (+2 frets on the next string), and jam `1–5–b3/3` immediately.

#### 5.1 `kse-u5-four-mode-ear-compass` (`6 min`, 7 steps)
- `teaches: [four-mode-ear-compass]`, `uses: [dorian-key-tentpoles, mixolydian-key-tentpoles]`
- **theory anchor:** any of the four core modes resolves in two fast ear questions on a shared tonic:
  - **Step 1:** hear **`3`** (Major family) vs. **`b3`** (Minor family).
  - **Step 2:** if Major family -> **`7`** (Major) vs. **`b7`** (Mixolydian); if Minor family -> **`b6`** (Natural Minor) vs. **`6`** (Dorian).
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: mode`, `E2–B2` groove): `E` Dorian (`b3` + `6` = `G3, C#4`) vs. `E` Mixolydian (`3` + `b7` = `G#3, D4`) — tests Step 1 when both modes sound grooving.
  2. `markdown_callout` (with `audioPreview`): presents the crisp 2-step ear compass flowchart (`3/b3` -> `7/b7` or `b6/6`) and warns against letting bright `6` trick you into calling Dorian "Major" or bluesy `b7` trick you into calling Mixolydian "Minor."
  3. `multiple_choice` (`shuffleOptions: true`, `audio` in `G` Dorian over `G2–D3` groove): classify the heard mode (`g dorian`, `g natural minor`, `g mixolydian`, `g major`), targeting `confuses_dorian_with_major` and `confuses_dorian_with_natural_minor`.
  4. `multiple_choice` (`shuffleOptions: true`, `audio` in `F` Mixolydian over `F2–C3` groove): classify the heard mode (`f mixolydian`, `f major`, `f dorian`, `f natural minor`), targeting `confuses_mixolydian_with_minor` and `confuses_mixolydian_with_major`.
  5. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: pitch_set`, `matchMode: exact_midi`, `tonicHighlight: full`, `labelMode: none`, `lockedNotes: [E3, B3]`, `allowPlayTarget: true`, `playbackStyle: arpeggio`, `backingContext: E2-B2 groove`, `judge: [pitch]`): tap the 2 diagnostic compass degrees heard over the `E` groove (`G3` = `b3`, `C#4` = `6` -> `E` Dorian).
  6. `audio_ab_compare` (`focusTag: mode`, `C3–G3` bass+drum groove): `C` Major (`B4 = 7`) vs. `C` Mixolydian (`Bb4 = b7`) — crisp Step 2 precision check.
  7. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: pitch_set`, `matchMode: exact_midi`, `tonicHighlight: dot`, `labelMode: none`, `lockedNotes: [C4, G4]`, `allowPlayTarget: true`, `playbackStyle: arpeggio`, `backingContext: C3 groove`, `judge: [pitch]`): blind 2-note compass signature — tap the heard third + color note (`E4` = `3`, `Bb4` = `b7` -> `C` Mixolydian).
- **diagnostic distractors:** `confuses_dorian_with_major`, `confuses_dorian_with_natural_minor`, `confuses_mixolydian_with_minor`, `confuses_mixolydian_with_major`, `confuses_major_and_minor_third`, `keyboard_pitch_set_mismatch`.

#### 5.2 `kse-u5-non-tonic-start-key-hunting` (`6 min`, 7 steps)
- `teaches: [non-tonic-key-hunting]`, `uses: [four-mode-ear-compass]`
- **theory anchor:** real tracks frequently open on `IV`, `bVI`, `bVII`, or `V` (e.g., `F -> G -> Am`, `Bb -> C -> Dm`, `G -> D -> A`, `C -> D -> G`). Defeating `mistakes_first_chord_for_tonic` uses the **3-step ear hunt**: (1) test which sustained note rests peacefully across the *whole* loop and ends phrases (`1`), (2) verify `5` above it, (3) run the 2-step mode compass.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: tonic`, `bars: 2`, `resolveDownbeat: false`, `bVI -> bVII -> i` groove `F -> G -> Am`): Clip A sustains opening chord root `F4` (clashes on bar 2) vs. Clip B sustains true resting tonic `A4` (`1`, blends across the entire loop).
  2. `markdown_callout` (with `audioPreview`): names the non-tonic-start illusion and teaches the 3-step live key hunt (`rest note 1 -> confirm 5 -> 2-step compass`).
  3. `multiple_choice` (`shuffleOptions: true`, 2-bar contrast `audio`, `bars: 2`, `resolveDownbeat: false`, `bVII -> IV -> I` `G -> D -> A` rock/indie loop): Bar 1 sustains opening bass note `G` (hangs tense); Bar 2 sustains true home `A` (settles). Diagnose why `G` is not the key tonic despite landing on Bar 1 Beat 1 (`mistakes_first_chord_for_tonic`, `mistakes_fifth_for_tonic`, `confuses_pitch_height_with_degree`).
  4. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: single_note`, `matchMode: pitch_class`, `tonicHighlight: none`, `labelMode: note_names`, `allowPlayTarget: true`, `backingContext: Bb -> C -> Dm bass+keys+drum loop`, `judge: [pitch]`): blind hunt — ignore opening `Bb` and lock true tonic `D` (`D3` or `D4`).
  5. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: single_note`, `matchMode: pitch_class`, `tonicHighlight: none`, `labelMode: note_names`, `allowPlayTarget: true`, `backingContext: C -> D -> G bass+keys+drum loop`, `judge: [pitch]`): blind hunt — ignore opening `C` (`IV`) and `D` (`V`) to lock true tonic `G` (`G3` or `G4`).
  6. `audio_ab_compare` (`focusTag: tonic`, `bars: 2`, `resolveDownbeat: false`, `IV -> I` `Ab -> Eb` vamp): sustained true tonic `Eb4` (`1`) vs. sustained `Bb4` (`5`, hanging tension).
  7. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: single_note`, `matchMode: pitch_class`, `tonicHighlight: none`, `labelMode: none`, `allowPlayTarget: true`, `backingContext: unnamed Ab -> Bb -> Cm loop`, `judge: [pitch]`): bare-key blind transfer — lock true tonic `C` (`C3` or `C4`) with zero note labels.
- **diagnostic distractors:** `mistakes_first_chord_for_tonic`, `mistakes_fifth_for_tonic`, `mistakes_fourth_for_fifth`, `keyboard_off_by_one_semitone`.

#### 5.3 `kse-u5-key-switching-transfer` (`7 min`, 7 steps)
- `teaches: [key-and-mode-jam-transfer]`, `uses: [non-tonic-key-hunting]`
- **theory anchor (course capstone):** synthesizes blind non-tonic-start key hunting, visual sharp/flat tentpoles, the 2-step 4-mode compass, and mid-song parallel mode switches (Verse in `E` Natural Minor -> Chorus lifting to `E` Dorian; `D` Major -> `D` Mixolydian breakdown) across unseen grooves.
- **honest off-phone transfer scope:** closing callout maps internalized key/mode skills directly to OP-1, Dirtywave M8, synth keys, guitar, and bass while naming the deliberate out-of-scope horizons (mic sight-singing, 2-hand piano technique, fretboard speed drills, exotic modes, and timed live-jam scoring).
- **block sequence:**
  1. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: single_note`, `matchMode: pitch_class`, `tonicHighlight: none`, `labelMode: none`, `allowPlayTarget: true`, `backingContext: unnamed G -> A -> Bm indie/post-hardcore loop`, `judge: [pitch]`): **Jam Scenario 1 (blind sharp-key hunt)** — ignore opening `G` and lock true tonic `B` (`B3` or `B4`).
  2. `multiple_choice` (`shuffleOptions: true`, `audio` = same `B` groove): apply the 2-step compass to classify the groove (`b natural minor`, `b dorian`, `b major`, `b mixolydian`).
  3. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: pitch_set`, `matchMode: pitch_class`, `tonicHighlight: dot`, `labelMode: none`, `allowPlayTarget: false`, `visualLandmarkDrill: true`, `playbackStyle: arpeggio`, `judge: [pitch]`): visual tentpole lock for Jam Scenario 1 — tap the 2 black-key tentpoles of `B` natural minor (`F#`, `C#`).
  4. `audio_ab_compare` (`focusTag: mode`, `bars: 2`, `resolveDownbeat: false`, `E2–B2` groove): **Jam Scenario 2 (parallel verse-to-chorus lift)** — Bar 1 plays `E` Natural Minor (`C4 = b6`); Clip A stays in `E` Natural Minor in Bar 2 while Clip B lifts into `E` Dorian (`C#4 = 6`) on the same `E` root.
  5. `multiple_choice` (`shuffleOptions: true`, 2-bar contrast `audio`, `bars: 2`, `resolveDownbeat: false`): **Jam Scenario 3 (parallel Major -> Mixolydian breakdown)** — Bar 1 grooves in `D` Major (`F#, C#`); Bar 2 drops to `D` Mixolydian (`F#, C` natural) on the same `D3` bass root. Diagnose the single-degree parallel shift (`confuses_mixolydian_with_minor`, `confuses_parallel_and_relative_shift`, `confuses_mixolydian_with_major`).
  6. `piano_keyboard` (`range: 2oct_stacked` `C3–B4`, `selectionMode: pitch_set`, `matchMode: exact_midi`, `tonicHighlight: none`, `labelMode: none`, `lockedNotes: [C4, G4]`, `allowPlayTarget: true`, `playbackStyle: arpeggio`, `backingContext: unseen C Dorian funk/electronic groove`, `judge: [pitch]`): **Course Capstone blind modal build** — build full `C` Dorian (`C4–D4–Eb4–F4–G4–A4–Bb4`) over the unseen groove, combining flat-key tentpoles (`Eb, Bb`) with raised white `6` (`A4`).
  7. `markdown_callout` (`emphasis: tip`, `ctaLabel: finish course`, with 2-bar `E` Natural Minor -> `E` Dorian `audioPreview`): concise transfer recap + honest off-phone next-step bridges (OP-1/M8 playlist ear hunts, 1-octave synth-key tentpole runs, 1-string & box degree transfer on guitar/bass, humming `1/5/3/b3` aloud, and continuing in parallel across `chords-and-progressions` and `melody-and-lead`).
- **diagnostic distractors:** `mistakes_first_chord_for_tonic`, `black_key_visual_disorientation`, `confuses_dorian_with_natural_minor`, `confuses_mixolydian_with_minor`, `confuses_parallel_and_relative_shift`, `treats_mode_as_white_key_only`, `keyboard_pitch_set_mismatch`.

---

## 7. review pool strategy & variation bounds (Units 1–5)

Every concept owns one pool file `curricula/keys-scales-and-ear/pools/<conceptId>.yaml` containing **4–6 distinct interactive items** (`audio_ab_compare`, `multiple_choice`, and `piano_keyboard`) using unseen grooves/melodies rather than copying lesson steps verbatim.

### diagnostic tag catalog (shared across lessons, pools & `piano_keyboard` grading)

All wrong `multiple_choice` options and deterministic `piano_keyboard` failure classifiers draw strictly from the canonical snake_case tags in `curricula/keys-scales-and-ear/research/notes.md` Section 3:
- **Tonic & anchors:** `confuses_pitch_height_with_degree`, `mistakes_fifth_for_tonic`, `mistakes_first_chord_for_tonic`, `mistakes_fourth_for_fifth`, `confuses_major_and_minor_third`.
- **Keyboard geometry & tentpoles:** `misses_missing_black_key_semitone`, `confuses_2_and_3_black_key_islands`, `treats_white_keys_as_only_key`, `black_key_visual_disorientation`, `confuses_pentatonic_gap_with_missing_tonic`.
- **Leading tone, relative/parallel & modes:** `confuses_leading_tone_and_flat_seventh`, `confuses_relative_major_and_minor`, `confuses_parallel_and_relative_shift`, `confuses_dorian_with_natural_minor`, `confuses_dorian_with_major`, `confuses_mixolydian_with_minor`, `confuses_mixolydian_with_major`, `treats_mode_as_white_key_only`.
- **Deterministic `piano_keyboard` fallbacks:** `keyboard_off_by_one_semitone`, `keyboard_octave_mismatch` (`exact_midi`), `keyboard_pitch_set_mismatch`.

### safe `variation` guardrails

- **Key transposition (`keys` / `transposeSemitones` — matching `VariationRangeSchema` in `RFC-003`):** vary tonic across `3–5` `PitchClassName` values within `[-4, +5]` semitones (clamped inside MIDI `36..84`, Plomp-Levelt LILs, and the active `1oct`/`2oct_stacked` range) on functional ear drills so Leitner reviews test relative degree chroma instead of one memorized pitch.
- **Hard named-key guardrail (`visualLandmarkDrill: true`):** **NEVER** transpose items testing a named key's visual black-key tentpoles (e.g., "tap the 2 black-key tentpoles of `D` major" or "build `Eb` major"); `compile-curriculum` enforces this lock via `RFC-003`'s `visualLandmarkDrill` guard.
- **Timbre rotation (`keysVoices` / `leadVoices`):** keep `keysVoices: ['epiano']` in Unit 1 initial lessons; rotate `keysVoices: ['epiano', 'pluck', 'organ']` and `leadVoices: ['square_lead', 'warm_saw']` across Unit 2–5 review pools so recognition transfers across instruments.
- **Backing & tempo variation:** mix `1–5` `pad` drones (`C3..B3`), pulsed `bass` (`E2–G3`) + `drums` grooves, and 2-chord vamps within `bpm ±10–15%` (`[84, 114] bpm`).

| unit | `conceptId` | items | block mix | safe `variation` bounds (`VariationRangeSchema`) |
| :---: | :--- | :---: | :--- | :--- |
| U1 | `keyboard-black-key-landmarks` | 5 | 1 AB (`degree`), 1 MC (half/whole), 3 KB (`1oct` & `2oct_stacked`, `visualLandmarkDrill: true`) | **no transposition** (`visualLandmarkDrill: true` on `C`, `F`, `D`, `E–F`, `B–C`); `keysVoices: ['epiano']` |
| U1 | `tonic-home-gravity` | 5 | 1 AB (`tonic`), 1 MC (2-bar cadence), 3 KB (`single_note`, `pitch_class`) | `keys: [C, D, F, G, A]`, `bpm: [88, 108]`, `keysVoices: ['epiano']`, `leadVoices: ['square_lead']` |
| U1 | `root-fifth-anchor` | 5 | 1 AB (`degree`), 1 MC (2-bar `4` vs `5`), 3 KB (`single_note` & `pitch_set`, white & black roots) | `keys: [C, D, E, F, G, A, Bb]`, `bpm: [86, 108]`, `keysVoices: ['epiano']` |
| U1 | `major-minor-third-switch` | 5 | 1 AB (`degree`, octave-invariant), 1 MC (2-bar `3->b3`), 3 KB (`single_note` & `pitch_set`) | `keys: [C, D, E, F, G, A]` (clamped `>= E3`), `bpm: [88, 108]`, `keysVoices: ['epiano']` |
| U2 | `minor-pentatonic-frame` | 5 | 1 AB (`degree`), 1 MC (2-bar shell->pent), 3 KB (`pitch_set`, `2oct_stacked`) | `keys: [A, D, E, C, G]` (ear items), `keysVoices: ['epiano', 'pluck', 'organ']`, `bpm: [86, 110]` |
| U2 | `major-pentatonic-frame` | 5 | 1 AB (`degree`), 1 MC (2-bar relative bass shift), 3 KB (`pitch_set`, `2oct_stacked`) | `keys: [C, G, D, F, A]`, `keysVoices: ['epiano', 'pluck', 'organ']`, `bpm: [88, 112]` |
| U2 | `major-scale-degree-gravity` | 6 | 1 AB (`degree`, `4` vs `7`), 1 MC (2-bar tendency), 4 KB (`single_note` `4`/`7` + `pitch_set` builds) | `keys: [C, G, D, F]` (clamped to `2oct_stacked`), `keysVoices: ['epiano', 'pluck', 'organ']`, `leadVoices: ['square_lead', 'warm_saw']` |
| U2 | `natural-minor-degree-gravity` | 6 | 1 AB (`degree`, `b6` vs `b7`), 1 MC (2-bar `b6->5`), 4 KB (`single_note` `b6`/`b7` + `pitch_set` builds) | `keys: [A, E, D, C, G]`, `keysVoices: ['epiano', 'pluck', 'organ']`, `leadVoices: ['square_lead', 'warm_saw']` |
| U3 | `one-accidental-key-tentpoles` | 5 | 1 AB (`scale_tentpole`), 1 MC (2-bar white-key slip), 3 KB (`G/Em` & `F/Dm` tentpoles & repairs, `visualLandmarkDrill: true`) | **no transposition** (`visualLandmarkDrill: true`, fixed `G`, `Em`, `F`, `Dm`); `keysVoices: ['epiano', 'pluck', 'organ']`, `bpm: [88, 110]` |
| U3 | `sharp-key-tentpoles` | 5 | 1 AB (`scale_tentpole`), 1 MC (`E` white pillars), 3 KB (`D/Bm`, `A/F#m`, `E` tentpoles & scales, `visualLandmarkDrill: true`) | **no transposition** (`visualLandmarkDrill: true`, fixed `D`, `Bm`, `A`, `F#m`, `E`); `keysVoices: ['epiano', 'pluck', 'organ']` |
| U3 | `flat-key-tentpoles` | 5 | 1 AB (`scale_tentpole`), 1 MC (2-bar `Cm` `Ab` slip), 3 KB (`Bb/Gm`, `Eb/Cm`, `Ab/Fm` tentpoles & scales, `visualLandmarkDrill: true`) | **no transposition** (`visualLandmarkDrill: true`, fixed `Bb`, `Gm`, `Eb`, `Cm`, `Ab`); `keysVoices: ['epiano', 'pluck', 'organ']` |
| U3 | `relative-vs-parallel-keys` | 5 | 1 AB (`tonic` / `mode`), 1 MC (2-bar parallel vs relative), 3 KB (relative tonic `visualLandmarkDrill: true` + parallel transforms) | fixed named-key visual items; `keys: [C, D, G, Eb]` on pure ear items, `keysVoices: ['epiano', 'pluck', 'organ']` |
| U4 | `dorian-mode-color` | 5 | 1 AB (`mode`, `b6` vs `6`), 1 MC (2-bar minor->Dorian), 3 KB (`single_note` `6` + parallel transforms) | `keys: [D, A, E, G, C]`, `keysVoices: ['epiano', 'pluck', 'organ']`, `leadVoices: ['square_lead', 'warm_saw']`, `bpm: [90, 112]` |
| U4 | `dorian-key-tentpoles` | 5 | 1 AB (`scale_tentpole`), 1 MC (2-bar `G` Dorian black-key drop), 3 KB (`A`, `E`, `G`, `C` Dorian builds, `visualLandmarkDrill: true`) | **no transposition** (`visualLandmarkDrill: true`, fixed `D`, `A`, `E`, `G`, `C` Dorian); `keysVoices: ['epiano', 'pluck', 'organ']` |
| U4 | `mixolydian-mode-color` | 5 | 1 AB (`mode`, `7` vs `b7` / Dorian vs Mixo), 1 MC (2-bar Major->Mixo), 3 KB (`single_note` `b7` + transforms) | `keys: [G, D, A, E, C]`, `keysVoices: ['epiano', 'pluck', 'organ']`, `leadVoices: ['square_lead', 'warm_saw']`, `bpm: [92, 114]` |
| U4 | `mixolydian-key-tentpoles` | 5 | 1 AB (`scale_tentpole`), 1 MC (2-bar `D` Mixo `C#->C`), 3 KB (`D`, `A`, `E`, `C` Mixolydian builds, `visualLandmarkDrill: true`) | **no transposition** (`visualLandmarkDrill: true`, fixed `G`, `D`, `A`, `E`, `C` Mixolydian); `keysVoices: ['epiano', 'pluck', 'organ']` |
| U5 | `four-mode-ear-compass` | 6 | 1 AB (`mode`), 2 MC (4-mode classification), 3 KB (`pitch_set` 2-note compass signatures `3/b3 + 6/b6/7/b7`) | `keys: [C, D, E, F, G, A]`, `keysVoices: ['epiano', 'pluck', 'organ']`, `leadVoices: ['square_lead', 'warm_saw']`, `bpm: [88, 112]` |
| U5 | `non-tonic-key-hunting` | 5 | 1 AB (`tonic` over `bVI->bVII->i`), 1 MC (2-bar `bVII->IV->I`), 3 KB (`single_note`, `pitch_class`, bare keys) | `keys: [A, D, G, C, E, Eb]` (clamped `bass E2–G3`), `keysVoices: ['epiano', 'pluck', 'organ']`, `bpm: [86, 110]` |
| U5 | `key-and-mode-jam-transfer` | 6 | 1 AB (`mode` parallel section switch), 2 MC (mode compass + parallel shift), 3 KB (blind hunt + tentpole lock `visualLandmarkDrill: true` + blind modal build) | `keys: [C, D, E, G, A, B, Eb]` on blind ear hunts; **no transposition** on named tentpole lock; `keysVoices`/`leadVoices` rotation & `bpm: [88, 114]` |
