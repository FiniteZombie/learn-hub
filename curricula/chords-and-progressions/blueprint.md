# chords & progressions: course blueprint

Practical, sound-before-symbol harmony and progression curriculum for `learn-hub`, designed for daily 4–7 minute practice sessions on a portrait Android phone (`411×816` Pixel 11 Pro standalone WebAPK and `360×800` narrow viewports).

- **Course manifest metadata (`docs/specs/multi-course-ux.md`):** `id: chords-and-progressions` · `shortTitle: chords` · `cityTheme: neon-zen-creek` · `motif: ⛩` · `wave: wave-1`
- **Target scale:** **5 units · 19 lessons · 19 concepts** (strict 1-to-1 `lessonId` -> `conceptId` -> `pools/<conceptId>.yaml`)
- **Primary interactive blocks:** reuses `piano_keyboard` (`RFC-003`) in multi-note voicing/voice-leading mode + introduces `chord_loop_builder` (`RFC-004`) for 2-bar and 4-bar harmonic loops over locked drum+bass grooves.

---

## 1. course architecture, learning goals & scope boundaries

This course implements the Wave 1 harmony goals in [`docs/specs/music-curriculum-roadmap.md`](../../docs/specs/music-curriculum-roadmap.md), the shared psychoacoustic and synth contract in [`docs/research/pitched-music-foundations.md`](../../docs/research/pitched-music-foundations.md), the domain research in [`curricula/chords-and-progressions/research/notes.md`](research/notes.md), and the instructional rules in [`.agents/skills/curriculum-architect/PEDAGOGY_PLAYBOOK.md`](../../.agents/skills/curriculum-architect/PEDAGOGY_PLAYBOOK.md):

- **learner bridge & outcomes:** starts from the owner's existing comfort zone (**bass & groove**, `1–5` power anchors, and evenly spaced white-key root-position triads) and closes two real-world creative gaps:
  1. **casual live jams with friends:** hear chord roots and harmonic motion over a live groove, play smooth 3-note voicings without clumsy hand jumps, and lock into bass/chord interplay without freezing.
  2. **solo composition & full-track creation:** move beyond flat root-position triad loops into expressive voicings (`sus`, inversions, lazy-hand voice leading, `maj7`/`m7`/`7`/`add9`, shells/rootless grips) and functional progression gravity across **pop/indie, electronic, experimental hip-hop/lofi, and post-hardcore**.
- **100% keyboard geometry + scale degrees + degree-tied Roman numerals:** every chord, inversion, and progression is anchored to tactile keyboard geometry, relative-to-major scale-degree numbers (`1, b3, 3, 4, 5, b6, 6, b7, 7`), and Roman numerals tied directly to scale-degree roots (`I, ii, IV, V, vi, bVII, bVI, iv`). **Zero traditional sheet music** (no treble/bass staves, no clefs, no `VexFlow`), **zero interactive fretboard widgets**, and **zero real-time tap-timing judgement**.
- **two-layer harmonic progression model (inside-chord -> across-time):**
  1. **layer 1 — voicing & chord-to-chord motion (`piano_keyboard`, `RFC-003`):** builds chord quality (`1–5` -> `3`/`b3` -> `sus2`/`sus4` -> `7`/`b7`/`9`), non-C tactile keyboard shapes, inversions, and minimal-motion "lazy-hand" voice leading using deterministic `matchMode` progression (`pitch_class` -> `pitch_class_with_bass` -> `exact_midi`) and read-only `previousVoicing` ghost overlays.
  2. **layer 2 — progression gravity over grooves (`chord_loop_builder`, `RFC-004`):** places voice-led chords into 2-bar vamps and 4-bar progressions over locked drum+bass grooves (`play target` vs. `play mine`, tap-slot + tap-chip, zero drag-and-drop) so learners internalize home -> motion -> turnaround pull across time.
- **strictly deterministic grading & colorblind-safe portrait UX:** every graded step has one canonical target voicing, chord-slot sequence, or diagnostic distinction with an unambiguous 3-try answer reveal—**zero open-ended reharmonization grading DSLs**. Every interactive screen obeys `360×800` and `411×816` zero overflow, `>= 48 px` touch targets, bottom-third primary actions, lowercase UI copy, and colorblind-safe state encoding (blue/cyan = good, red = bad, yellow/amber = warning, slate/white = neutral—always paired with shape, glyph, border pattern, or brightness).

### anti-bloat scope boundaries (what this course deliberately cuts)

To keep every lesson crisp and immediately usable on `OP-1`, `Dirtywave M8`, synth keys, DAWs, and guitar/bass, this course explicitly excludes conservatory jazz and classical bloat:

- **no altered-dominant or chord-scale rabbit holes:** skip `7#9b13`, Lydian dominant, diminished-whole-tone scales, and tritone-substitution theory.
- **no secondary-dominant mazes or classical figured bass:** skip `V/ii -> V/V -> V` chains, Neo-Riemannian labels, and figured-bass inversions (`6/4`, `4/2`).
- **no SATB four-part choral rules:** skip parallel-5ths bans (parallel 5ths *are* power chords, post-hardcore riffs, and electronic stabs).
- **no open-ended reharmonization prompts:** never grade `"pick a cool substitution"`; every graded step has one deterministic target verified by ear or unambiguous functional context.

### honest scope boundaries (where the phone synth stops)

Lessons name these boundaries in one clear line where relevant and pair them with crisp 1–2 line off-phone transfer bridges:

| technique outside v1 scope | why `learn-hub` stops here | solo hardware / DAW / instrument next step |
| :--- | :--- | :--- |
| **open-ended reharmonization & free progression writing** | deterministic grading requires one canonical answer and unambiguous 3-try reveal (no constraint DSLs rejecting valid creative choices) | combine learned progression engines and shell voicings freely in the app sandbox, on `OP-1`/`M8`, or in a DAW |
| **wide two-hand piano voicings & sustain-pedal resonance** | portrait phone keyboards (`360–411 px`) and phone speakers favor compact 3–4 note mid-register voicings (`C3–G5`) over 10th spreads and acoustic damper modeling | split root + 5th into the left hand and `3`/`7`/`9` color into the right hand on full-size synth keys |
| **real-time comping rhythm & live jam timing** | Android touch + Bluetooth audio latency makes live tap-timing grading unfair | comp learned lazy-hand voicings against a physical looper, drum machine, or live band |
| **guitar strumming physics & interactive fretboard shapes** | zero fretboard widgets and zero acoustic guitar samples; harmony transfers via scale-degree geometry and concise off-phone tips | map `1–5` power grips, slash-bass walks, and 3-string `1–3–7` shells directly onto guitar/bass |
| **sampled chord stabs, tape warble & dub FX chains** | pure Web Audio synthesis prioritizes phone-speaker unmasking with 0 KB asset downloads and instant offline boot | resample a voice-led 3–4 note chord into `OP-1` Sampler or `M8` wav/table and process through filter/delay |

---

## 2. pure-synth voice ladder, tuning & lower interval limits (LILs)

All pitched audio in `chords-and-progressions` runs on the shared Wave 1 pure Web Audio synth engine (`docs/research/pitched-music-foundations.md` — zero external samples, zero new npm dependencies):

### headroom & 4-family pitched spectral ladder

All pitched voices route through `pitchedBus` (`HPF 45 Hz` -> `GainNode(0.85)`) into the shared `masterGain` (`0.62`) -> `WaveShaperNode(tanh(1.25x))` alongside the 7 existing pure-synth drum voices:

| voice family | polyphony | safe register (sweet spot) | role in `chords-and-progressions` | phone-speaker unmasking rule |
| :--- | :---: | :--- | :--- | :--- |
| **`bass`** | mono (`1`) | `E2–G3` (`F2–E3`), MIDI `40–55` (hard floor `C2` `36`) | chord roots, slash-bass walks, pedal points, groove ear decoding | saw+tri + subtle saturation puts `H2–H4` above the `180–250 Hz` speaker rolloff; LP settles `360–750 Hz`; optional `-3 dB` (`45 ms`) dip on shared `kick` steps |
| **`keys`** | poly (`8`) | `C3–C6` (`C3–G5`), MIDI `48–84` (`48–79`) | primary chord voice across `piano_keyboard`, `chord_loop_builder`, and A/B ear drills (`epiano` default; `pluck` / `organ` in U2+ review pools) | `0 cents` detune; HP `140 Hz`, pitch-tracked LP `<= 1800/3400 Hz`; `0.34 / N^0.55` polyphony scaling avoids IMD blur |
| **`pad`** | poly (`6`) | `C3–E5` (`E3–C5`), MIDI `48–76` (`52–72`) | soft tonic drones (`1.2–2.2 s` key framing) and warm backing chords in U4–U5 loops | `<= ±5 cents` detune; HP `180 Hz`, dark LP `1200 Hz`, `-6 to -9 dB` below foreground `keys` (`0.18 / N^0.55`) |
| **`lead`** | mono (`1`) | `C4–A5` (`E4–G5`), MIDI `60–81` (hard ceiling `C6` `84`) | reserved for Wave 1 Course 4 (`melody-and-lead`) & Wave 2; unused as primary voice in Course 3 | strictly below `hat`/`open_hat` (`>= 5.8 kHz`) |
| **drums (existing)** | 7 voices | `40 Hz–15.5 kHz` (`<= 4` tracks) | locked groove backings in `chord_loop_builder` & U5 ear diagnosis (`kick`, `snare`, `hat`, `rim`/`clap`) | `keys`/`pad` stay strictly `< 3.4 kHz`, leaving `hat`/`open_hat` (`>= 5.8 kHz`) 100% unmasked |

- **Anti-click & voice-stealing invariants:** every pitched voice enforces `>= 5 ms` linear attack ramps, lookahead-safe `setTargetAtTime(0.0001, t, tau)` chokes, a `<= 24` global active pitched oscillator cap, and immediate cleanup via `VoiceBank.silenceActiveVoices(now)` on `stop()`, `visibilitychange` hidden, or `AudioContext` `interrupted`.
- **Canonical pitch contract:** YAML files author pitches as SPN strings (`NoteNameSchema = /^[A-G][#b]?[2-6]$/`) normalized to integer MIDI `36..84` (`C2–C6`) so enharmonic spellings (`C#4` / `Db4`) never cause grading mismatches, spelled cleanly from each key's parent major key with zero `##`/`bb`.

### Plomp-Levelt Lower Interval Limits (LILs)

Close intervals voiced too low collapse into critical-band roughness and mask `3` vs `b3` and `7` vs `b7` on mono phone speakers. Every canonical voicing authored for `piano_keyboard` and `chord_loop_builder` obeys these compiler-enforced LILs:

| interval in voicing | semitones | lowest allowed bottom note (`keys`/`pad`) | authoring guardrail |
| :--- | :---: | :--- | :--- |
| minor 2nd (`m2`) | `1` | **`E4` (MIDI `64`)** | keep any close `7–1` rub in inverted `maj7` chords at `>= E4` (or use shell/rootless voicings) |
| major 2nd (`M2`) | `2` | **`C4` (MIDI `60`)** | voice `sus2` (`1–2–5`) and close `add9` (`1–2–3–5`) clusters from `C4` upward |
| minor 3rd (`m3`) | `3` | **`E3` (MIDI `52`)** *(hard floor `D3` `50`)* | keeps minor-triad & `m7` color clean on mono speakers |
| major 3rd (`M3`) | `4` | **`D3` (MIDI `50`)** *(hard floor `C3` `48`)* | keeps major-triad & `maj7` brightness unmuddy |
| perfect 4th / tritone | `5`–`6` | **`C3` (MIDI `48`)** | safe floor for 2nd-inversion `5–1` bottoms and dominant `3–b7` shells |
| perfect 5th (`P5`) | `7` | **`G2` (MIDI `43`)** | power shells stay crisp down to `G2–A2` |
| bass-to-chord clearance | `>= 7` (`P5`) | `bass` in `E2–E3` (`40–52`); chords `>= E3` (`52`) | maintain **`>= P5`** between `bass` root and lowest chord 3rd in every layered voicing |

- **Close-voicing band:** keep every canonical `keys`/`pad` chord strictly inside **`C3–G5` (MIDI `48–79`)**, preferred sweet spot **`E3–E5` (`52–76`)**.
- **Intentional negative-example exception (`focusTag: register_mud`):** in `audio_ab_compare` steps specifically contrasting clean mid-register voicing against low-register mud (e.g., Lesson 1.2), the *bad* distractor clip deliberately voices a close triad below the LIL (e.g., `F2–A2–C3` or `G2–B2–D3`, still inside absolute MIDI `36–84` so phone speakers hear the muddy H2–H4 beating clearly), while the *good* clip and every interactive target strictly pass all LIL checks.

### portrait touch-target & colorblind-safe invariants (`360×800` & `411×816`)

- **Zero overflow, `>= 48 px` targets:** `piano_keyboard` uses the unified 7-white-key `C–B` dual-manual `2oct_stacked` layout (`49.1 px` white keys @ `360`, `56.4 px` @ `411`, `20 px` continuous 24-key linear minimap above keys, `562 / 680 px` height -> `+118 px` slack). `chord_loop_builder` uses a `1×4` (`1×2` for 2-bar vamps) slot strip (`77.5×80 px` @ `360`, `88.75×80 px` @ `411`) over a `2×2` or `2×3` chord chip palette (`104×56 px` @ `360`, `121×56 px` @ `411`, `492 / 680 px` height -> `+188 px` slack).
- **Colorblind-safe states (never red vs. green alone):** cyan (`--good`) + `●` / `✓` for active selection & matches; red (`--bad`) + `×` + `45°` hatch for wrong keys/slots; dashed red/amber (`◌`) for missing keys or empty slots; amber (`--warn`) + `◆` / `!` for tonic landmarks, wrong-octave register warnings, and 3-try reveals; neutral slate (`○` dashed outline) for `previousVoicing` ghosts and `🔒` for locked anchors. Every `chord_loop_builder` chip pairs color with a quality micro-shape (`●` major, `○` minor, `◆` 7th/extension, `⧄` slash/pedal, `△` sus/power).

---

## 3. block RFCs, shared schema extensions & phasing

All Wave 1 pitched blocks require **`dependencies: none`** (zero packages outside `.github/dependency-allowlist.json`, zero external audio files):

### shared Wave 1 core-block extensions (specified across `RFC-003` & `RFC-004`)

1. **`PitchedAudioSpecSchema` on existing core blocks:** extends `markdown_callout.audioPreview`, `multiple_choice.audio`, and `audio_ab_compare.clipA/clipB` alongside `PatternAudioSpecSchema` to play `bass` + `keys`/`pad` + optional locked drum groove, `1.2–2.2 s` tonic drone or short cadence intros, and `bars: 1 | 2` contrast clips (`resolveDownbeat: false` for state contrasts, `resolveDownbeat: true` for turnaround exits), plus optional read-only `keyboardPreview` on `multiple_choice` / `markdown_callout`.
2. **`JudgeCriterionSchema` additions:** extends `['hits', 'velocity', 'swing', 'bpm']` with `'pitch'` (`RFC-003`) and `'chord_slots'` (`RFC-004`).
3. **Harmonic `AudioAbFocusTagSchema` additions:** adds **`chord_quality`**, **`inversion`**, **`voice_leading`**, **`extension`**, **`progression`**, **`bass_movement`**, and **`register_mud`** so `scripts/compile-curriculum.ts` enforces acoustic contrast sanity checks on every harmonic `audio_ab_compare`.

### primary interactive blocks for `chords-and-progressions`

1. **[`rfcs/RFC-003-piano-keyboard.md`](../../rfcs/RFC-003-piano-keyboard.md) (`piano_keyboard`) — reused across Units 1–5 (zero forked widgets):**
   - `judge: ['pitch']`, `selectionMode: 'pitch_set'`, `range: '2oct_stacked'` (`C3–B4` default, zero horizontal scroll, zero octave-page flips).
   - **Deterministic `matchMode` progression:**
     - `'pitch_class'` (Unit 1 quality/sus/non-C builds): grades sorted unique `midi % 12` set so octave choice never false-fails quality drills; 3-try reveal highlights the canonical `targetNotes` MIDI array.
     - `'pitch_class_with_bass'` (Unit 2 slash chords & flexible-register inversions): requires exact pitch-class set plus lowest selected pitch class `min(midi) % 12 === targetBassPitchClass`.
     - `'exact_midi'` (Unit 2 inversions & lazy-hand voice leading, Unit 3 shell/rootless voicings, Unit 4–5 voice-led turnarounds): grades exact sorted MIDI array; when paired with `previousVoicing`, compiler verifies the canonical target is the unique minimal-total-semitone-motion voicing inside the keyboard window.
   - **Chord & voice-leading props:** `previousVoicing`, `playPreviousThenMine`, `lockedNotes`, `starterNotes`, `lockedBassNote`, `maxSelected`, `highlightBassKey`, `tonicHighlight` (`'full' | 'dot' | 'none'`), `labelMode` (`'degrees' | 'note_names' | 'tonic_only' | 'none'`), `playbackStyle` (`'arpeggio_then_block' | 'block' | 'arpeggio'`), `allowPlayTarget`, `backingContext`.
2. **[`rfcs/RFC-004-chord-loop-builder.md`](../../rfcs/RFC-004-chord-loop-builder.md) (`chord_loop_builder`) — unlocks Unit 2 Lesson 4 (`cp-u2-four-bar-harmonic-loops`) and Units 4–5:**
   - `judge: ['chord_slots']`, `bars: 2 | 4`, tap-slot + tap-chip interaction (zero drag-and-drop), instant `~0.5 s` audition on tap-slot or tap-chip, and seamless live slot swapping on the shared 4-bar (`64`-step) / 2-bar (`32`-step) lookahead scheduler.
   - **Locked groove + voice-led backing:** pairs `drumGroove` (`<= 4` drum tracks) + `bass` (chip `bassNote` or static `pedalBassNote`) + pre-voiced mid-register `keysVoice` (`epiano | pluck | organ | pad`, LIL-checked inside `C3–G5`).
   - **Fading scaffolding:** `starterSlots`, `lockedSlots` (leaves `>= 1` unlocked), `showNoteNames` (`true` in U2 -> `false` in U4–U5), `showBassContour` (`true` -> `false` in blind ear drills), `allowPlayTarget` (`true` for ear matching; `false` only when locked bars + functional prompt uniquely determine 1 chip).

### rollout phasing (`docs/specs/music-curriculum-roadmap.md` Section 5)

- **Phase 5a:** ships the shared pure-synth `pitchedBus` + `RFC-003` (`piano_keyboard`) + `PitchedAudioSpec` core-block extension first (shared with `keys-scales-and-ear`).
- **Phase 6a:** implements `RFC-004` (`chord_loop_builder`) + harmonic `AudioAbFocusTagSchema` compiler checks + `#/dev/playground` fixtures + mobile Playwright checks.
- **Phase 6b:** authors `chords-and-progressions` Units 1–2 first (immediately unlocking `melody-and-lead` U1 in parallel play), playtests on Pixel 11 Pro, folds Kaizen into `PEDAGOGY_PLAYBOOK.md`, then authors Units 3–5.

---

## 4. sequential ID ledger & course manifest rollout plan

> **Phase 4 guardrail:** do **NOT** edit `curricula/ids.ledger.json` or create `curricula/chords-and-progressions/course.yaml` during blueprint drafting. Ledger entries are registered strictly in the PR that ships each unit's YAML lessons and review pools so `npm run compile-curriculum` stays green at every commit.

1. **Units 1–2 ship PR (handoff slice):**
   - Create `curricula/chords-and-progressions/course.yaml` with `id: chords-and-progressions`, `shortTitle: chords`, `cityTheme: neon-zen-creek`, `motif: ⛩`, `wave: wave-1`, declaring Units 1–2 (8 lessons, 8 concepts) and listing Units 3–5 under `upcomingUnits` (dimmed pagoda horizon districts on the `neon-zen-creek` map).
   - Register all 8 Unit 1–2 `cp-u1-*`/`cp-u2-*` `lessonId`s and their 8 `conceptId`s in `curricula/ids.ledger.json`.
   - Ship `lessons/*.yaml` and 4–6 item `pools/*.yaml` for Units 1–2. Reaching Box `>= 2` on `major-minor-triads`, `lazy-hand-voice-leading`, and `four-bar-harmonic-loops` immediately energizes the `chords -> melody` and `chords -> arrange` rails in the Metro DAG.
2. **Units 3–5 sequential ship PRs:**
   - As each unit (`unit-3-vibe-extensions`, `unit-4-progression-gravity`, `unit-5-groove-ear-diagnosis`) ships, register its new `cp-u*` `lessonId`s and `conceptId`s in `curricula/ids.ledger.json`, append the unit and concepts to `course.yaml`, and remove the matching entry from `upcomingUnits`.
   - Any future ID rename or removal must be recorded under `renamed` or `retired` in `curricula/ids.ledger.json` (never silently deleted or reused) so stored IndexedDB progress migrates safely on load.

---

## 5. course overview, cross-course handoffs & acyclic prerequisite DAG

5 units, 19 lessons, 19 concepts (1-to-1 `lessonId` -> `conceptId` -> `pools/<conceptId>.yaml`). Every lesson runs 4–7 minutes (5–8 steps) and unlocks when every concept in `uses:` reaches **Leitner Box `>= 2`** (strict Box `>= 2` gating from Lesson 1—no synthetic orientation filler).

| unit id | title | focus | lessons | share | cross-course role |
| :--- | :--- | :--- | :---: | :---: | :--- |
| `unit-1-triads-and-shells` | triads, shells & tension-release | `1–5` power shells -> major/minor triads, diatonic triad roles & register clarity, `sus2`/`sus4`, 4 tactile non-C keyboard shapes | 4 | 21% | **U1 handoff** -> `melody-and-lead` U1 & U2 |
| `unit-2-voice-leading-and-loops` | inversions, lazy-hand voice leading & 4-bar loops | triad inversions, glued-tone lazy-hand voice leading, slash-bass walks, 4-bar loops on `chord_loop_builder` | 4 | 21% | **U2 handoff** -> `melody-and-lead` U2 & Wave 2 `loop-to-track-arrangement` |
| `unit-3-vibe-extensions` | vibe extensions & color voicings | `maj7`/`m7` sheen, dominant `7` tritone pull, `add9` sparkle vs `sus2`, 3-note shell & rootless grips | 4 | 21% | parallel depth (zero downstream lockups) |
| `unit-4-progression-gravity` | progression gravity, vamps & emotional lifts | minor descending loops, 2-chord Dorian/Mixolydian/dark vamps, smooth `ii7–V7–Imaj7`, pedal points & borrowed `iv`/`bVII` | 4 | 21% | parallel depth (enriches Wave 2 arrangement without gating it) |
| `unit-5-groove-ear-diagnosis` | ear diagnosis & harmonic flow over grooves | 2-pass bass-root + quality ear decoding over syncopated grooves, open vs closed bar-4 turnarounds, multi-genre capstone | 3 | 16% | capstone transfer for live jams & solo tracks |

### cross-course handoff table (strictly Units 1–2 invariant)

All incoming and outgoing cross-course `uses:` edges point **strictly to Units 1–2 only** (never Unit 3+ of any prerequisite course), guaranteeing parallel play across `drum-sequencing`, `keys-scales-and-ear`, `chords-and-progressions`, and `melody-and-lead` without artificial lockups:

| direction | source course (unit) | `conceptId` | target course (lesson / unit) | why this handoff exists |
| :--- | :--- | :--- | :--- | :--- |
| **incoming** | `drum-sequencing` (U1) | `backbeat-gravity` | `chords-and-progressions` (`cp-u1-power-chords-and-triad-quality`, U1) | grounds chord rhythm and locked groove backings against `1 & 3` / `2 & 4` pulse (transitively guarantees `quarter-note-pulse`) |
| **incoming** | `keys-scales-and-ear` (U1) | `root-fifth-anchor` | `chords-and-progressions` (`cp-u1-power-chords-and-triad-quality`, U1) | locates `1` and `5` power-shell landmarks by ear and on `piano_keyboard` |
| **incoming** | `keys-scales-and-ear` (U1) | `major-minor-third-switch` | `chords-and-progressions` (`cp-u1-power-chords-and-triad-quality`, U1) | hears and toggles `3` vs `b3` inside a key before stacking full triads |
| **incoming** | `keys-scales-and-ear` (U1) | `keyboard-black-key-landmarks` | `chords-and-progressions` (`cp-u1-triads-beyond-white-keys`, U1) | reads `2+3` black-key islands directly when learning non-C triad shapes |
| **incoming** | `drum-sequencing` (U2) | `kick-anticipation` | `chords-and-progressions` (`cp-u5-hearing-roots-over-grooves`, U5) | tracks chord roots locked to syncopated kick/bass anticipations in live grooves |
| **outgoing** | `chords-and-progressions` (U1) | `major-minor-triads` | `melody-and-lead` (U1 `ml-u1-groove-first-motifs`, U2 `ml-u2-strong-beat-chord-tones`) | supplies stable `1, 3, 5` chord-tone ear & visual anchors for melody targeting |
| **outgoing** | `chords-and-progressions` (U2) | `lazy-hand-voice-leading` | `melody-and-lead` (U2 `ml-u2-following-chord-changes`) & Wave 2 `loop-to-track-arrangement` | lets melodic guide tones and arrangement pad layers connect smoothly across bar lines |
| **outgoing** | `chords-and-progressions` (U2) | `four-bar-harmonic-loops` | `melody-and-lead` (U2 `ml-u2-following-chord-changes`) & Wave 2 `loop-to-track-arrangement` | anchors lead phrases and 4-stem song sections over 4-bar harmonic loops |

- **Zero lock on `keys-scales-and-ear` U3–U5:** Unit 1 non-C triad shapes and Unit 4 modal 2-chord vamps (Dorian `i7–IV`, Mixolydian `I–bVII`, dark `i–bVI`) are taught directly via tactile keyboard shapes and parallel chord-pair contrast so learners can progress through `chords-and-progressions` and `keys-scales-and-ear` U2–U5 in any order.

### locked acyclic prerequisite DAG (`lessonId` -> `conceptId` -> `uses`)

```text
Incoming cross-course (Box >= 2, strictly Units 1-2):
  drum-sequencing U1: [backbeat-gravity]
  drum-sequencing U2: [kick-anticipation]  (gates U5 bass-root-groove-ear only)
  keys-scales-and-ear U1: [keyboard-black-key-landmarks, root-fifth-anchor, major-minor-third-switch]

Unit 1 (unit-1-triads-and-shells)
  cp-u1-power-chords-and-triad-quality  -> major-minor-triads
      uses: [backbeat-gravity, root-fifth-anchor, major-minor-third-switch]
    ├─> cp-u1-diatonic-triad-family     -> diatonic-triad-roles
    │     uses: [major-minor-triads]
    ├─> cp-u1-sus2-sus4-tension         -> sus-chord-tension-release
    │     uses: [major-minor-triads]
    └─> cp-u1-triads-beyond-white-keys  -> triad-shapes-across-keys
          uses: [major-minor-triads, keyboard-black-key-landmarks]

Unit 2 (unit-2-voice-leading-and-loops)  [completes U1-U2 handoffs -> melody-and-lead & Wave 2]
  cp-u2-triad-inversions                -> triad-inversions
      uses: [diatonic-triad-roles, triad-shapes-across-keys]
    └─> cp-u2-lazy-hand-voice-leading   -> lazy-hand-voice-leading
          uses: [triad-inversions]
          ├─> cp-u2-slash-chords-and-bass-walks -> slash-bass-movement
          │     uses: [lazy-hand-voice-leading]
          └─> cp-u2-four-bar-harmonic-loops     -> four-bar-harmonic-loops
                uses: [diatonic-triad-roles, lazy-hand-voice-leading]

Unit 3 (unit-3-vibe-extensions)
  cp-u3-maj7-and-m7-color               -> maj7-m7-color
      uses: [diatonic-triad-roles, triad-inversions]
    ├─> cp-u3-dominant-7-pull           -> dominant-seventh-pull
    │     uses: [maj7-m7-color]
    ├─> cp-u3-add9-and-open-color       -> add9-open-voicings
    │     uses: [sus-chord-tension-release, maj7-m7-color]
    └─> cp-u3-shell-and-rootless-voicings -> compact-extension-voicings
          uses: [dominant-seventh-pull, lazy-hand-voice-leading]

Unit 4 (unit-4-progression-gravity)
  cp-u4-minor-gravity-and-descending-loops -> minor-gravity-loops
      uses: [four-bar-harmonic-loops]
  cp-u4-two-chord-modal-vamps              -> modal-two-chord-vamps
      uses: [four-bar-harmonic-loops, maj7-m7-color]
  cp-u4-smooth-ii7-v7-imaj7-turnarounds    -> ii7-v7-imaj7-turnaround
      uses: [four-bar-harmonic-loops, compact-extension-voicings]
  cp-u4-pedal-points-and-borrowed-lifts    -> pedal-and-borrowed-chords
      uses: [slash-bass-movement, minor-gravity-loops]

Unit 5 (unit-5-groove-ear-diagnosis)
  cp-u5-hearing-roots-over-grooves      -> bass-root-groove-ear
      uses: [kick-anticipation, slash-bass-movement, minor-gravity-loops]
  cp-u5-turnaround-and-loop-exits       -> harmonic-turnarounds
      uses: [ii7-v7-imaj7-turnaround, pedal-and-borrowed-chords]
  cp-u5-progression-transfer-capstone   -> progression-ear-transfer
      uses: [bass-root-groove-ear, harmonic-turnarounds, modal-two-chord-vamps]
```

### unified `diagnosticTag` catalog (MC distractors & deterministic widget classifiers)

Every `multiple_choice` distractor, `piano_keyboard` (`RFC-003`) error classifier, and `chord_loop_builder` (`RFC-004`) slot classifier emits one concrete snake_case tag from this catalog:

| `diagnosticTag` | learner misconception | units | deterministic cue / classifier trigger |
| :--- | :--- | :---: | :--- |
| `confuses_major_and_minor_triad` | swaps `3` (`4+3`) and `b3` (`3+4`), especially on black-key roots | U1, U5 | `1` & `5` match; 3rd off by `±1` semitone |
| `confuses_sus_with_minor_or_major` | hears `sus2`/`sus4` as a minor or major triad | U1, U3 | selects `3`/`b3` when target uses `2` or `4` |
| `confuses_sus2_and_sus4` | mixes up `1–2–5` (`sus2`) and `1–4–5` (`sus4`) | U1 | selects `2` instead of `4` (or vice versa) inside `1–5` shell |
| `white_key_shape_bias` | plays skip-one-white-key shape on non-C roots (`D, E, A, Eb`) | U1 | plays all-white triad on root requiring `>= 1` black key |
| `stacks_chord_in_bass_mud` | voices close 3rds/7ths below `C3` (`MIDI < 48`) | U1, U3 | pitch classes match, but `min(midi) < 48` |
| `confuses_inversion_with_new_chord` | thinks re-stacking `C–E–G` -> `E–G–C` creates an `E` chord | U2 | MC distractor naming bass tone as new root |
| `jumps_to_root_position` | moves whole hand to root position instead of gluing shared tones | U2, U3, U4 | pitch classes match, `exact_midi` fails with root on bottom & voice motion > minimal |
| `mistakes_bass_note_for_chord_root` | labels a slash chord or inversion by its passing bass note | U2, U5 | selects chip/option rooted on bass pitch instead of upper triad |
| `confuses_maj7_with_dom7` | mistakes glassy `maj7` (`7`) for gritty pulling dominant `7` (`b7`) | U3, U4 | selects `7` instead of `b7` (or vice versa) over major triad |
| `confuses_m7_with_major_triad` | hears upper `b3–5–b7` major triad inside `m7` and ignores minor root | U3, U5 | selects relative major triad instead of `m7` |
| `confuses_add9_with_sus2` | drops `3`/`b3` when building `add9` (`1–2–5` instead of keeping `3`) | U3 | omits `3`/`b3` while placing `1, 2/9, 5` |
| `overcrowds_extension_voicing` | stacks all 5 notes (`1–3–5–7–9`) instead of a crisp 3-note shell/rootless grip | U3 | selects `> target.length` notes adding redundant `5` or doubled bass `1` |
| `hears_minor_loop_as_relative_major` | frames minor `i–bVII–bVI` as major `vi–V–IV` without minor home gravity | U4, U5 | picks major-key Roman frame or lands home on `bIII` |
| `confuses_dorian_lift_with_natural_minor` | places melancholic `iv` instead of bright Dorian `IV` in `i7–IV` | U4 | chooses `iv` chip when target vamp uses major `IV` |
| `confuses_borrowed_iv_with_key_change` | hears borrowed minor `iv` or `bVII` as a permanent key modulation | U4 | claims permanent key change or fails to resolve back to `I` |
| `confuses_pedal_bass_with_static_chord` | thinks harmony stayed on `I` because bass held a static `1` pedal | U4, U5 | repeats `I` across slots while upper triads step over pedal bass |
| `closes_turnaround_early_on_tonic` | places home `I`/`i` on bar 4 when an open turnaround (`V, V7, bVII, iv`) is needed | U2, U4, U5 | puts tonic chip in bar 4 when target is an open turnaround chord |
| `chord_slot_empty` / `chord_slot_mismatch` | fallback deterministic `chord_loop_builder` slot classifiers | U2, U4, U5 | empty unlocked slot on check / other wrong slot chip |

---

## 6. detailed specification: Units 1–5 (19 lessons)

Every lesson below enforces `PEDAGOGY_PLAYBOOK.md`: **sound-before-symbol** pacing, `4–7` minutes (`5–8` steps), **zero back-to-back `markdown_callout` steps**, **`<= 2` consecutive identical graded block types**, `shuffleOptions: true` on all `multiple_choice` steps (zero verbal grid/key-index coordinates; genuine `bars: 2` contrast clips for comparative MC prompts), tonal framing (`1.2–2.2 s` tonic drone/cadence before functional ear probes), and Plomp-Levelt LIL compliance on every canonical voicing.

---

### Unit 1 (`unit-1-triads-and-shells`): triads, shells & tension-release

**Unit goal:** bridge the learner's `1–5` power-chord/bass comfort zone into major and minor triads, degree-anchored diatonic Roman numerals (`I, IV, V, vi`), register clarity above bass mud, `sus2`/`sus4` tension-release, and tactile 4-shape triad fluency beyond C white keys.

**Unit 1 off-phone practice bridges:**
- **OP-1 / M8:** on OP-1, hold a `1–5` power shell and tap `3`, `b3`, `2`, or `4` with one finger on the mini-keys to hear instant vibe flips; on M8, test `0/+4/+7` (major) vs `0/+3/+7` (minor) vs `0/+5/+7` (`sus4`) in a chord Table.
- **synth keys:** drill the 4 triad visual shapes (`all-white`, `black-middle`, `white-middle`, `all-black`) inside `C4–C5` until your hand finds `D` or `Eb` major by touch without counting semitones.
- **guitar / bass:** on guitar, play a root-5th power chord and add the `3` or `sus4` one string higher; on bass, arpeggiate `1–3–5` vs `1–b3–5` over a steady drum loop to hear the 3rd define the room.

#### 1.1 `cp-u1-power-chords-and-triad-quality` (`4 min`, 6 steps)
- `teaches: [major-minor-triads]` *(U1 handoff anchor -> `melody-and-lead` U1 & U2)*
- `uses: [backbeat-gravity, root-fifth-anchor, major-minor-third-switch]`
- **theory anchor:** a `1–5` power chord is neutral and open (post-hardcore/electronic anchor); dropping the `3` (`4+3` semitones from `1`) brightens it into a **major triad**, while `b3` (`3+4` semitones) darkens it into a **minor triad**.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: chord_quality`, `keys: epiano`, `arpeggio_then_block`, `C` tonic drone intro): open `1–5` power shell (`C4–G4`) vs. full major triad (`C4–E4–G4`).
  2. `markdown_callout` (with `audioPreview` playing `C5` -> `C` major -> `Cm` minor): names `1–5` power shell vs. `1–3–5` (`4+3` major) and `1–b3–5` (`3+4` minor) + 1-line OP-1/guitar power-chord bridge.
  3. `piano_keyboard` (`judge: ['pitch']`, `selectionMode: 'pitch_set'`, `matchMode: 'pitch_class'`, `range: '2oct_stacked'`, `playbackStyle: 'arpeggio_then_block'`, `labelMode: 'degrees'`, `tonicHighlight: 'full'`, `lockedNotes: [C4, G4]`, `maxSelected: 3`, `allowPlayTarget: true`): 1-key completion — `1` and `5` are locked; add `b3` (`Eb4`) to turn the shell into C minor by ear.
  4. `multiple_choice` (`shuffleOptions: true`, 2-bar contrast `audio` with `bars: 2`, `resolveDownbeat: false`: bar 1 plays `A3–C#4–E4` major, bar 2 shifts only the middle note down 1 semitone to `A3–C4–E4` minor): diagnose what shifted in bar 2 (`confuses_major_and_minor_triad`, `confuses_sus_with_minor_or_major`, `stacks_chord_in_bass_mud`).
  5. `audio_ab_compare` (`focusTag: chord_quality`, `keys: epiano`, `F` tonic drone): `F` major (`F3–A3–C4`) vs. `Fm` minor (`F3–Ab3–C4`) — proves the `3` vs `b3` cue transfers off C.
  6. `piano_keyboard` (`judge: ['pitch']`, `selectionMode: 'pitch_set'`, `matchMode: 'pitch_class'`, `range: '2oct_stacked'`, `playbackStyle: 'arpeggio_then_block'`, `labelMode: 'tonic_only'`, `tonicHighlight: 'full'`, `lockedNotes: []`, `maxSelected: 3`, `allowPlayTarget: true`): blank 3-note build of `G` major (`G3–B3–D4`, `targetNotes: [G3, B3, D4]`) from `play target`.
- **diagnostic distractors:** `confuses_major_and_minor_triad`, `confuses_sus_with_minor_or_major`, `stacks_chord_in_bass_mud`.

#### 1.2 `cp-u1-diatonic-triad-family` (`5 min`, 7 steps)
- `teaches: [diatonic-triad-roles]`
- `uses: [major-minor-triads]`
- **theory anchor:** Roman numerals simply mean **"scale-degree root + chord quality"** (`I, IV, V` = major home/motion/pull; `vi` = melancholic relative minor; preview `i, bVI, bVII` in minor). Keeping close triads in `C3–G5` (sweet spot `E3–E5`) keeps the 3rd crystal clear over a low `bass` root instead of collapsing into critical-band mud.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: chord_quality`, `C` major cadence intro + `bass` roots): home `I` (`C4–E4–G4` over `C3` bass) vs. relative minor `vi` (`A3–C4–E4` over `A2` bass) — hear bright rest vs. reflective shadow inside one key.
  2. `markdown_callout` (with `audioPreview` cycling `I -> IV -> V -> vi` in C major): maps uppercase major (`I, IV, V`) and lowercase minor (`vi`, `ii`) directly to scale-degree roots `1, 4, 5, 6` and names the `C3–G5` clean chord zone.
  3. `audio_ab_compare` (`focusTag: register_mud`, `bass` on `G2`): clean mid-register triad (`G3–B3–D4` over `G2` bass) vs. muddy low close triad (`G2–B2–D3` below LIL) — lets the ear feel Plomp-Levelt bass mud immediately.
  4. `multiple_choice` (`shuffleOptions: true`, 2-bar contrast `audio` with `bars: 2`, `resolveDownbeat: false`: bar 1 plays `C4–E4–G4` over `C3` bass; bar 2 drops the same close triad to `F2–A2–C3` mud): diagnose why bar 2 loses clarity on speakers (`stacks_chord_in_bass_mud`, `confuses_major_and_minor_triad`, `confuses_inversion_with_new_chord`).
  5. `piano_keyboard` (`judge: ['pitch']`, `selectionMode: 'pitch_set'`, `matchMode: 'exact_midi'`, `range: '2oct_stacked'`, `labelMode: 'degrees'`, `tonicHighlight: 'full'`, `lockedBassNote: F2`, `maxSelected: 3`, `allowPlayTarget: true`): build the `IV` triad (`F3–A3–C4`) in the clean mid-register above the locked `F2` bass note.
  6. `multiple_choice` (`shuffleOptions: true`, `audio` playing `I -> vi` in G major with `1.4 s` G tonic drone): identify which scale-degree chord answered `I` (`vi — built on degree 6, minor`) (`confuses_major_and_minor_triad`, `mistakes_bass_note_for_chord_root`, `confuses_inversion_with_new_chord`).
  7. `piano_keyboard` (`judge: ['pitch']`, `selectionMode: 'pitch_set'`, `matchMode: 'pitch_class'`, `range: '2oct_stacked'`, `labelMode: 'tonic_only'`, `tonicHighlight: 'dot'`, `lockedBassNote: A2`, `maxSelected: 3`, `allowPlayTarget: true`): build `vi` (`A3–C4–E4`) in C major by ear over the locked `A2` bass.
- **diagnostic distractors:** `stacks_chord_in_bass_mud`, `confuses_major_and_minor_triad`, `confuses_inversion_with_new_chord`, `mistakes_bass_note_for_chord_root`.

#### 1.3 `cp-u1-sus2-sus4-tension` (`5 min`, 6 steps)
- `teaches: [sus-chord-tension-release]`
- `uses: [major-minor-triads]`
- **theory anchor:** suspended chords replace `3`/`b3` inside a `1–5` shell: **`sus4` (`1–4–5`)** creates tight upward rub wanting to fall 1 semitone back to `3`, while **`sus2` (`1–2–5`, voiced `>= C4` for `M2` LIL clarity)** floats openly with indie/electronic shimmer.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: chord_quality`, `D` drone): settled `D` major (`D4–F#4–A4`) vs. suspended `Dsus4` (`D4–G4–A4`) pulling back toward `F#4`.
  2. `markdown_callout` (with `audioPreview` playing `Csus2 -> C -> Csus4 -> C` at `C4`): explains how removing the 3rd erases major/minor label and creates `sus2` (airy float) vs `sus4` (pulling tension) + 1-line M8/OP-1 bridge.
  3. `audio_ab_compare` (`focusTag: chord_quality`, `C4` root): airy `Csus2` (`C4–D4–G4`) vs. tight pulling `Csus4` (`C4–F4–G4`) — sharpens `sus2` vs `sus4` discrimination before building.
  4. `piano_keyboard` (`judge: ['pitch']`, `selectionMode: 'pitch_set'`, `matchMode: 'exact_midi'`, `range: '2oct_stacked'`, `labelMode: 'degrees'`, `starterNotes: [E4]`, `lockedNotes: [C4, G4]`, `maxSelected: 3`, `allowPlayTarget: true`): 1-finger transformative edit — lift `E4` (`3`) up 1 semitone to `F4` (`4`) to make `Csus4` (`[C4, F4, G4]`).
  5. `multiple_choice` (`shuffleOptions: true`, 2-bar contrast `audio` with `bars: 2`, `resolveDownbeat: false`: bar 1 holds `Dsus4` `D4–G4–A4`, bar 2 drops `4 -> 3` into `D4–F#4–A4`): diagnose why bar 1 feels unfinished until bar 2 arrives (`confuses_sus_with_minor_or_major`, `confuses_sus2_and_sus4`, `confuses_major_and_minor_triad`).
  6. `piano_keyboard` (`judge: ['pitch']`, `selectionMode: 'pitch_set'`, `matchMode: 'exact_midi'`, `range: '2oct_stacked'`, `labelMode: 'tonic_only'`, `starterNotes: [F4]`, `lockedNotes: [D4, A4]`, `maxSelected: 3`, `allowPlayTarget: true`): transform `Dm` (`D4–F4–A4`) into airy `Dsus2` (`[D4, E4, A4]`) by ear.
- **diagnostic distractors:** `confuses_sus_with_minor_or_major`, `confuses_sus2_and_sus4`, `confuses_major_and_minor_triad`.

#### 1.4 `cp-u1-triads-beyond-white-keys` (`5 min`, 6 steps)
- `teaches: [triad-shapes-across-keys]`
- `uses: [major-minor-triads, keyboard-black-key-landmarks]`
- **theory anchor:** kills white-key root-position lock-in by grouping all 12 keys' triads into **4 tactile keyboard shapes**: (1) **all-white** (`C, F, G; Dm, Em, Am`), (2) **black-middle / oreo** (`D, E, A` major; `Cm, Fm, Gm` minor), (3) **white-middle / inverted-oreo** (`Db, Eb, Ab` major; `C#m, F#m, G#m` minor), and (4) **all-black** (`Gb` / `Ebm`).
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: chord_quality`, `D` drone): wrong all-white `D–F–A` (`Dm` from white-key bias) vs. bright black-middle `D–F#–A` (`D` major).
  2. `markdown_callout` (with `keyboardPreview` + `audioPreview` stepping `C -> D -> Eb -> Ebm`): names the 4 tactile shapes (`all-white`, `black-middle`, `white-middle`, `all-black`) so the hand grabs non-C triads by silhouette + ear + 1-line synth-keys drill tip.
  3. `multiple_choice` (`shuffleOptions: true`, 2-bar contrast `audio` with `bars: 2`, `resolveDownbeat: false` on `E` root: bar 1 plays `E3–G3–B3` all-white minor, bar 2 lifts the middle key onto the black key `E3–G#3–B3` major): diagnose why skipping white keys on `E` produced the wrong mood (`white_key_shape_bias`, `confuses_sus_with_minor_or_major`, `confuses_inversion_with_new_chord`).
  4. `piano_keyboard` (`judge: ['pitch']`, `selectionMode: 'pitch_set'`, `matchMode: 'pitch_class'`, `range: '2oct_stacked'`, `labelMode: 'note_names'`, `tonicHighlight: 'full'`, `lockedNotes: [D4]`, `maxSelected: 3`, `allowPlayTarget: true`): build black-middle `D` major (`D4–F#4–A4`, breaking `white_key_shape_bias`).
  5. `piano_keyboard` (`judge: ['pitch']`, `selectionMode: 'pitch_set'`, `matchMode: 'pitch_class'`, `range: '2oct_stacked'`, `labelMode: 'tonic_only'`, `tonicHighlight: 'full'`, `lockedNotes: [Eb4]`, `maxSelected: 3`, `allowPlayTarget: true`): build white-middle `Eb` major (`Eb4–G4–Bb4`) by shape and ear.
  6. `audio_ab_compare` (`focusTag: chord_quality`, `F` drone): `F` major (`F3–A3–C4`, all-white) vs. `Fm` (`F3–Ab3–C4`, black-middle) — closes Unit 1 by verifying the same shape families flip cleanly for minor triads.
- **diagnostic distractors:** `white_key_shape_bias`, `confuses_major_and_minor_triad`, `confuses_sus_with_minor_or_major`, `confuses_inversion_with_new_chord`.

---

### Unit 2 (`unit-2-voice-leading-and-loops`): inversions, lazy-hand voice leading & 4-bar loops

**Unit goal:** unlock smooth, jumpless harmony by re-stacking triads into inversions, gluing shared tones across changes ("lazy-hand voice leading"), walking bass notes underneath compact upper triads (slash chords), and building 4-bar progressions over locked drum+bass grooves on `chord_loop_builder` — completing the U2 handoff into `melody-and-lead` U2 and Wave 2.

**Unit 2 off-phone practice bridges:**
- **OP-1 / M8:** record a 4-bar lazy-hand progression onto OP-1 Tape (or sample 3–4 voice-led chords into OP-1 Sampler / M8 sliced WAV) so single triggers fire lush smooth voicings without burning polyphony.
- **synth keys:** loop `I–V–vi–IV` with 1-finger bass roots in your left hand while keeping your right hand pinned inside a single 6-key zone—never let your right thumb jump more than 2 keys.
- **guitar / bass:** on bass, connect `I -> V/7 -> vi` by walking stepwise `1 -> 7 -> 6` under a held upper triad for instant forward motion.

#### 2.1 `cp-u2-triad-inversions` (`5 min`, 6 steps)
- `teaches: [triad-inversions]`
- `uses: [diatonic-triad-roles, triad-shapes-across-keys]`
- **theory anchor:** flipping the bottom note up an octave re-stacks the exact same 3 pitch classes (**root `1–3–5`**, **1st inversion `3–5–1`**, **2nd inversion `5–1–3`**). Harmonic identity stays constant while the bass floor and top melody note shift. Remember: always hear inversions inside 2-chord context, never as isolated flashcards.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: inversion`, `C` drone + 2-chord `I -> IV` context): `C` root (`C4–E4–G4`) -> `F` root jump (`F4–A4–C5`) vs. `C` root (`C4–E4–G4`) -> `F` 2nd inversion (`C4–F4–A4`) holding `C4` glued on bottom.
  2. `markdown_callout` (with `keyboardPreview` + `audioPreview` cycling `C` root `C4–E4–G4` -> 1st inv `E4–G4–C5` -> 2nd inv `G3–C4–E4`): explains why rotating `1–3–5` keeps the same chord identity while moving the lowest and highest notes.
  3. `multiple_choice` (`shuffleOptions: true`, 2-bar contrast `audio` with `bars: 2`, `resolveDownbeat: false`: bar 1 plays `C4–E4–G4`, bar 2 flips `C4` up an octave to `E4–G4–C5` over a quiet `C3` reference pulse): diagnose what changed in bar 2 (`confuses_inversion_with_new_chord`, `confuses_major_and_minor_triad`, `mistakes_bass_note_for_chord_root`).
  4. `piano_keyboard` (`judge: ['pitch']`, `selectionMode: 'pitch_set'`, `matchMode: 'exact_midi'`, `range: '2oct_stacked'`, `baseOctave: 4`, `labelMode: 'degrees'`, `highlightBassKey: true`, `starterNotes: [C4, E4, G4]`, `maxSelected: 3`, `allowPlayTarget: true`): flip `C` major from root position (`C4–E4–G4`) into 1st inversion (`E4–G4–C5`) inside `C4–B5` by moving only `C4 -> C5`.
  5. `piano_keyboard` (`judge: ['pitch']`, `selectionMode: 'pitch_set'`, `matchMode: 'exact_midi'`, `range: '2oct_stacked'`, `labelMode: 'tonic_only'`, `highlightBassKey: true`, `previousVoicing: [C4, E4, G4]`, `playPreviousThenMine: true`, `maxSelected: 3`, `allowPlayTarget: true`): build `F` major in 2nd inversion (`C4–F4–A4`) sharing `C4` with the `C` ghost outline.
  6. `audio_ab_compare` (`focusTag: inversion`, `G` major context): `G` root (`G3–B3–D4`) -> `D` root jump (`D4–F#4–A4`) vs. `G` root (`G3–B3–D4`) -> `D` 1st inversion (`F#3–A3–D4`) keeping `D4` pinned on top.
- **diagnostic distractors:** `confuses_inversion_with_new_chord`, `jumps_to_root_position`, `mistakes_bass_note_for_chord_root`, `confuses_major_and_minor_triad`.

#### 2.2 `cp-u2-lazy-hand-voice-leading` (`6 min`, 7 steps)
- `teaches: [lazy-hand-voice-leading]` *(U2 handoff anchor -> `melody-and-lead` U2 & Wave 2)*
- `uses: [triad-inversions]`
- **theory anchor:** **"keep shared tones glued; step the other fingers 1–2 semitones."** Across `I -> IV` (`C4–E4–G4` -> `C4–F4–A4`), `I -> vi` (`C4–E4–G4` -> `C4–E4–A4`, 1 finger moves!), and `I -> V` (`C4–E4–G4` -> `B3–D4–G4`, `G4` stays glued while `C4 -> B3` and `E4 -> D4` step down), your hand barely moves and melodies stop leaping clumsily.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: voice_leading`, 4-chord `I -> V -> vi -> IV` in C major over locked `bass` roots): blocky root-position jumping (`C4–E4–G4 -> G4–B4–D5 -> A4–C5–E5 -> F4–A4–C5`) vs. glued lazy-hand voicings (`C4–E4–G4 -> B3–D4–G4 -> C4–E4–A4 -> C4–F4–A4`).
  2. `markdown_callout` (with `audioPreview` of the lazy-hand 4-chord loop): states the 2-step lazy-hand rule (`glue shared tones -> move remaining notes 1–2 semitones`) + 1-line synth-keys 6-key-zone drill.
  3. `piano_keyboard` (`judge: ['pitch']`, `selectionMode: 'pitch_set'`, `matchMode: 'exact_midi'`, `range: '2oct_stacked'`, `previousVoicing: [C4, E4, G4]`, `playPreviousThenMine: true`, `lockedBassNote: A2`, `labelMode: 'degrees'`, `maxSelected: 3`, `allowPlayTarget: true`): move from `C` (`C4–E4–G4`) to `Am` (`C4–E4–A4`) moving strictly 1 key (`G4 -> A4`).
  4. `piano_keyboard` (`judge: ['pitch']`, `selectionMode: 'pitch_set'`, `matchMode: 'exact_midi'`, `range: '2oct_stacked'`, `previousVoicing: [C4, E4, G4]`, `playPreviousThenMine: true`, `lockedBassNote: G2`, `labelMode: 'tonic_only'`, `maxSelected: 3`, `allowPlayTarget: true`): move from `C` (`C4–E4–G4`) to `G` (`B3–D4–G4`) keeping `G4` glued across the `B3 -> C4` octave seam on `2oct_stacked`.
  5. `multiple_choice` (`shuffleOptions: true`, 2-bar contrast `audio` with `bars: 2`, `resolveDownbeat: false` over identical `G2 -> C3` bass: bar 1 jumps root-to-root `G3–B3–D4 -> C4–E4–G4`, bar 2 voice-leads `G3–B3–D4 -> G3–C4–E4`): diagnose why bar 2 sounds smoother and more glued (`jumps_to_root_position`, `confuses_inversion_with_new_chord`, `stacks_chord_in_bass_mud`).
  6. `audio_ab_compare` (`focusTag: voice_leading`, `strumMs: 0`, `F` major `I -> IV -> V`): clunky root leaps vs. smooth lazy-hand transitions in a non-C key (`F` major).
  7. `piano_keyboard` (`judge: ['pitch']`, `selectionMode: 'pitch_set'`, `matchMode: 'exact_midi'`, `range: '2oct_stacked'`, `previousVoicing: [A3, C4, E4]`, `playPreviousThenMine: true`, `lockedBassNote: F2`, `labelMode: 'none'`, `maxSelected: 3`, `allowPlayTarget: true`): blind minimal-motion transition from `Am` (`A3–C4–E4`) to `F` (`A3–C4–F4`, moving only `E4 -> F4`).
- **diagnostic distractors:** `jumps_to_root_position`, `confuses_inversion_with_new_chord`, `stacks_chord_in_bass_mud`, `confuses_major_and_minor_triad`.

#### 2.3 `cp-u2-slash-chords-and-bass-walks` (`5 min`, 6 steps)
- `teaches: [slash-bass-movement]`
- `uses: [lazy-hand-voice-leading]`
- **theory anchor:** slash notation `chord / bass` (`V/7` = `G/B`, `I/3` = `C/E`, `i/b7` = `Am/G`) lets the bass walk stepwise (`1 -> 7 -> 6` or `1 -> b7 -> b6`) while the upper triad stays compact—training your ear *not* to mistake a passing bass note for a brand-new chord root.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: bass_movement`, `C` major `I -> V -> vi`): leaping root bass (`C3 -> G2 -> A2`) vs. descending stepwise slash walk (`C3 -> B2 -> A2`, i.e., `I -> V/7 -> vi`) under the exact same lazy-hand upper chords (`C4–E4–G4 -> B3–D4–G4 -> C4–E4–A4`).
  2. `markdown_callout` (with `audioPreview` of `I -> V/7 -> vi -> IV` walk): explains `upper triad / bass note` syntax and why `1 -> 7 -> 6` (major) and `1 -> b7 -> b6` (minor) turn static chords into connected song lines + 1-line bass-guitar bridge.
  3. `multiple_choice` (`shuffleOptions: true`, 2-bar contrast `audio` with `bars: 2`, `resolveDownbeat: false` on `G` triad `D4–G4–B4`: bar 1 puts `G2` in the bass, bar 2 steps bass up to `B2` creating `G/B` `V/7` leading into `Am`): diagnose what chord identity bar 2 has (`mistakes_bass_note_for_chord_root`, `confuses_inversion_with_new_chord`, `confuses_major_and_minor_triad`).
  4. `piano_keyboard` (`judge: ['pitch']`, `selectionMode: 'pitch_set'`, `matchMode: 'pitch_class_with_bass'`, `range: '2oct_stacked'`, `highlightBassKey: true`, `previousVoicing: [C4, E4, G4]`, `playPreviousThenMine: true`, `labelMode: 'note_names'`, `maxSelected: 3`, `allowPlayTarget: true`): voice `G/B` (`B3–D4–G4`) so `B` sits as the lowest sounding key under the `G` triad.
  5. `audio_ab_compare` (`focusTag: bass_movement`, `A` minor): `Am -> G -> F` root drops (`A2 -> G2 -> F2` with `G` triad) vs. `Am -> Am/G -> F` (`A2 -> G2 -> F2` keeping the `Am` triad ringing over a `b7` walking bass).
  6. `piano_keyboard` (`judge: ['pitch']`, `selectionMode: 'pitch_set'`, `matchMode: 'pitch_class_with_bass'`, `range: '2oct_stacked'`, `highlightBassKey: true`, `labelMode: 'tonic_only'`, `maxSelected: 3`, `allowPlayTarget: true`): build `C/E` (`E3–G3–C4`) leading smoothly up into `F` (`F3–A3–C4`), verified with `pitch_class_with_bass`.
- **diagnostic distractors:** `mistakes_bass_note_for_chord_root`, `confuses_inversion_with_new_chord`, `jumps_to_root_position`, `confuses_major_and_minor_triad`.

#### 2.4 `cp-u2-four-bar-harmonic-loops` (`6 min`, 7 steps)
- `teaches: [four-bar-harmonic-loops]` *(U2 handoff anchor -> `melody-and-lead` U2 & Wave 2; introduces `chord_loop_builder` `RFC-004`)*
- `uses: [diatonic-triad-roles, lazy-hand-voice-leading]`
- **theory anchor:** 4-bar loops create forward motion through **harmonic gravity**: **home** (`I`/`i`, bar 1) -> **departure / color** (`V`, `vi`, `IV`, bars 2–3) -> **turnaround pull** (`IV`, `V`, `bVII`, bar 4 leaning back into bar 1). Placing `I` prematurely on bar 4 stalls the loop.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: progression`, 4-bar loop at `102 bpm`, locked drum groove + bass + lazy-hand `epiano`): classic open loop `I–V–vi–IV` (`C -> G -> Am -> F`) vs. stalled `I–V–vi–I` that closes early on bar 4.
  2. `markdown_callout` (with 4-bar `I–V–vi–IV` `audioPreview`): introduces `chord_loop_builder` (`tap slot -> tap chip`, quality micro-shapes `●` major / `○` minor), the `home -> motion -> pull` 4-bar arc, and the 1-line OP-1 Tape / M8 resampling bridge.
  3. `chord_loop_builder` (`judge: ['chord_slots']`, `bars: 4`, `bpm: 102`, `keyContext: { tonic: 'C', mode: 'major' }`, `palette: [I, IV, V, vi]`, `starterSlots: [I, V, null, null]`, `lockedSlots: [0, 1]`, `showNoteNames: true`, `showBassContour: true`, `allowPlayTarget: true`): guided backward-faded completion — bars 1–2 (`I, V`) locked; match bars 3–4 (`vi, IV`) by ear over the locked groove.
  4. `multiple_choice` (`shuffleOptions: true`, 4-bar `audio` playing `I–vi–IV–I` in G major): diagnose why bar 4 feels like the loop hit a dead stop before bar 1 returns (`closes_turnaround_early_on_tonic`, `mistakes_bass_note_for_chord_root`, `hears_minor_loop_as_relative_major`).
  5. `chord_loop_builder` (`judge: ['chord_slots']`, `bars: 4`, `bpm: 98`, `keyContext: { tonic: 'G', mode: 'major' }`, `palette: [I, IV, V, vi]`, `starterSlots: [I, null, null, null]`, `lockedSlots: [0]`, `showNoteNames: true`, `showBassContour: true`, `allowPlayTarget: true`): bar 1 locked (`I`); build `I–vi–IV–V` by ear with bass contour visible.
  6. `audio_ab_compare` (`focusTag: progression`, `A` minor `96 bpm`, locked drums+bass): major-leaning `I–V–vi–IV` vs. minor-anthem `i–bVII–bVI–bVII` (previewing Unit 4 minor gravity).
  7. `chord_loop_builder` (`judge: ['chord_slots']`, `bars: 4`, `bpm: 100`, `keyContext: { tonic: 'F', mode: 'major' }`, `palette: [I, IV, V, vi]`, `starterSlots: [I, null, null, null]`, `lockedSlots: [0]`, `showNoteNames: true`, `showBassContour: false`, `allowPlayTarget: true`): Unit 2 capstone — bass contour faded out; transcribe `I–IV–vi–V` purely by ear across bars 2–4.
- **diagnostic distractors:** `closes_turnaround_early_on_tonic`, `mistakes_bass_note_for_chord_root`, `hears_minor_loop_as_relative_major`, `chord_slot_empty`, `chord_slot_mismatch`.

---

### Unit 3 (`unit-3-vibe-extensions`): vibe extensions & color voicings

**Unit goal:** upgrade plain triads into modern indie, lofi, hip-hop, and electronic chord colors (`maj7`, `m7`, dominant `7`, `add9`) and compress heavy 4–5 note stacks into crisp, mix-ready 3-note **shells** (`1–3–7`) and **rootless voicings** (`3–5–7`, `3–7–9`) that glide cleanly on mini-keys and live jams.

**Unit 3 off-phone practice bridges:**
- **OP-1 / M8:** program 3-note shells (`1–3–7` or `1–b3–b7`) in an M8 chord Table or OP-1 Endless sequencer—dropping the redundant `5` frees space for bass and drums and keeps polyphony lean.
- **synth keys:** play 3-note rootless color voicings (`3–5–7` or `3–7–9`) in your right hand while your left hand taps only the root `1` on beat 1.
- **guitar / bass:** on guitar, grip 3-string shell voicings (`root` on E/A + `3` and `7` on D/G, skipping the 5th); on bass, target `7` or `b7` on beat 4 to telegraph the next change.

#### 3.1 `cp-u3-maj7-and-m7-color` (`5 min`, 7 steps)
- `teaches: [maj7-m7-color]`
- `uses: [diatonic-triad-roles, triad-inversions]`
- **theory anchor:** adding **`7`** (1 semitone below octave) to a major triad builds **`maj7`** (glassy, nostalgic indie/lofi sheen); adding **`b7`** (2 semitones below octave) to a minor triad builds **`m7`** (warm, lush hip-hop/electronic cushion). Watch the **`m7` hidden-major trap**: `Am7` (`A–C–E–G`) contains `C` major on top—its minor bass root `A` is what turns it into warm `m7`.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: extension`, `C` drone, `arpeggio_then_block`): plain `C` triad (`C4–E4–G4`) vs. glassy `Cmaj7` (`C4–E4–G4–B4`).
  2. `markdown_callout` (with `audioPreview` contrasting `F -> Fmaj7` and `Dm -> Dm7`): names `maj7` (`1–3–5–7`) and `m7` (`1–b3–5–b7`) and calls out the `m7` hidden-triad ear trap.
  3. `piano_keyboard` (`judge: ['pitch']`, `selectionMode: 'pitch_set'`, `matchMode: 'exact_midi'`, `range: '2oct_stacked'`, `playbackStyle: 'arpeggio_then_block'`, `labelMode: 'degrees'`, `lockedNotes: [F3, A3, C4]`, `maxSelected: 4`, `allowPlayTarget: true`): 1-key extension — add `7` (`E4`) to locked `F` triad to turn it into `Fmaj7`.
  4. `audio_ab_compare` (`focusTag: extension`, `A2` bass underneath): `C` major (`C4–E4–G4` over `C3` bass) vs. `Am7` (`A3–C4–E4–G4` over `A2` bass) — trains ear to hear the minor root anchoring the upper triad.
  5. `multiple_choice` (`shuffleOptions: true`, 2-bar contrast `audio` with `bars: 2`, `resolveDownbeat: false`: bar 1 plays `Em7` `E3–G3–B3–D4` over `E2` bass, bar 2 drops `E` to play `G` major `G3–B3–D4` over `G2` bass): diagnose why bar 1 sounds warm/minor even though its top 3 notes form a `G` major triad (`confuses_m7_with_major_triad`, `confuses_maj7_with_dom7`, `confuses_sus_with_minor_or_major`).
  6. `piano_keyboard` (`judge: ['pitch']`, `selectionMode: 'pitch_set'`, `matchMode: 'exact_midi'`, `range: '2oct_stacked'`, `playbackStyle: 'arpeggio_then_block'`, `labelMode: 'tonic_only'`, `lockedNotes: [A3]`, `maxSelected: 4`, `allowPlayTarget: true`): build `Am7` (`A3–C4–E4–G4`) from locked root `A3` by ear.
  7. `multiple_choice` (`shuffleOptions: true`, `audio` playing `Gmaj7` `G3–B3–D4–F#4` with `G` drone): classify quality (`maj7` vs `m7` vs plain major triad) (`confuses_maj7_with_dom7`, `confuses_m7_with_major_triad`, `confuses_major_and_minor_triad`).
- **diagnostic distractors:** `confuses_m7_with_major_triad`, `confuses_maj7_with_dom7`, `confuses_major_and_minor_triad`, `confuses_sus_with_minor_or_major`.

#### 3.2 `cp-u3-dominant-7-pull` (`5 min`, 6 steps)
- `teaches: [dominant-seventh-pull]`
- `uses: [maj7-m7-color]`
- **theory anchor:** pairing a **major triad** with a **flat 7th (`b7`)** creates a **dominant `7` chord** (`1–3–5–b7`). Inside it sits a gritty **`3` to `b7` tritone** (6 semitones) that rubs hard and pulls magnetically back to `1` (`3 -> 1`, `b7 -> 3` of home)—powering blues grit, funk stabs, and `V7 -> I` turnarounds.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: extension`, `G` root resolving into `C`): dreamy `Gmaj7` (`G3–B3–D4–F#4`) vs. gritty pulling `G7` (`G3–B3–D4–F4`) leaning into `C`.
  2. `markdown_callout` (with `audioPreview` isolating `B3–F4` tritone -> `C4–E4` resolution): names dominant `7` (`major + b7`) and shows the `3–b7` tritone engine separating `maj7`, `m7`, and `7`.
  3. `multiple_choice` (`shuffleOptions: true`, 2-bar contrast `audio` with `bars: 2`, `resolveDownbeat: false`: bar 1 plays `Cmaj7` `C4–E4–G4–B4`, bar 2 drops `B4 -> Bb4` into `C7` `C4–E4–G4–Bb4`): diagnose what creates bar 2's bluesy forward tension (`confuses_maj7_with_dom7`, `confuses_m7_with_major_triad`, `confuses_major_and_minor_triad`).
  4. `piano_keyboard` (`judge: ['pitch']`, `selectionMode: 'pitch_set'`, `matchMode: 'exact_midi'`, `range: '2oct_stacked'`, `playbackStyle: 'arpeggio_then_block'`, `labelMode: 'degrees'`, `starterNotes: [F#4]`, `lockedNotes: [G3, B3, D4]`, `maxSelected: 4`, `allowPlayTarget: true`): transformative 1-key drop — lower `F#4` (`7`) to `F4` (`b7`) to flip `Gmaj7` into `G7` (`[G3, B3, D4, F4]`).
  5. `audio_ab_compare` (`focusTag: extension`, `strumMs: 0`, `D` root): warm `Dm7` (`D4–F4–A4–C5`) vs. gritty `D7` (`D4–F#4–A4–C5`) — separates `m7` from `7` by the major 3rd inside the tritone while clearing `m3 >= E3`.
  6. `piano_keyboard` (`judge: ['pitch']`, `selectionMode: 'pitch_set'`, `matchMode: 'exact_midi'`, `range: '2oct_stacked'`, `playbackStyle: 'arpeggio_then_block'`, `labelMode: 'tonic_only'`, `lockedNotes: [C4]`, `maxSelected: 4`, `allowPlayTarget: true`): build `C7` (`C4–E4–G4–Bb4`) from locked root `C4` by ear.
- **diagnostic distractors:** `confuses_maj7_with_dom7`, `confuses_m7_with_major_triad`, `confuses_major_and_minor_triad`.

#### 3.3 `cp-u3-add9-and-open-color` (`5 min`, 6 steps)
- `teaches: [add9-open-voicings]`
- `uses: [sus-chord-tension-release, maj7-m7-color]`
- **theory anchor:** **`add9`** keeps the `3` (or `b3`) *and* adds `2`/`9` (`1–2–3–5` close sparkle voiced `>= C4` to clear the `M2` LIL, or wide `1–5–9` / `1–3–5–9` open shimmer). Unlike `sus2` (neutral, no 3rd), `add9` keeps unmistakable major/minor emotion plus indie, post-hardcore, and electronic brightness.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: extension`, `C4` root, `arpeggio_then_block`): neutral `Csus2` (`C4–D4–G4`) vs. bright emotional `Cadd9` (`C4–D4–E4–G4`).
  2. `markdown_callout` (with `audioPreview` playing `Cadd9` close `C4–D4–E4–G4` and open `C3–G3–D4–E4`): contrasts `sus2` (`3` replaced by `2`) vs `add9` (`3` kept alongside `2`/`9`) and shows why `M2` stays at `>= C4` for shimmer instead of buzz.
  3. `multiple_choice` (`shuffleOptions: true`, 2-bar contrast `audio` with `bars: 2`, `resolveDownbeat: false`: bar 1 plays `Dsus2` `D4–E4–A4`, bar 2 adds `F#4` for `Dadd9` `D4–E4–F#4–A4`): diagnose why bar 2 suddenly locks into bright major warmth (`confuses_add9_with_sus2`, `confuses_sus_with_minor_or_major`, `confuses_maj7_with_dom7`).
  4. `piano_keyboard` (`judge: ['pitch']`, `selectionMode: 'pitch_set'`, `matchMode: 'exact_midi'`, `range: '2oct_stacked'`, `playbackStyle: 'arpeggio_then_block'`, `labelMode: 'degrees'`, `starterNotes: [D4]`, `lockedNotes: [C4, G4]`, `maxSelected: 4`, `allowPlayTarget: true`): upgrade `Csus2` into `Cadd9` (`[C4, D4, E4, G4]`) by restoring `E4` (`3`) without erasing `D4` (`2`/`9`).
  5. `audio_ab_compare` (`focusTag: extension`, `A2` bass): `Am` triad (`A3–C4–E4`) vs. shimmering open `Am(add9)` (`A3–C4–E4–B4`, keeping `m3 >= E3` and zero low `M2`) — proves `add9` works cleanly on minor chords too.
  6. `piano_keyboard` (`judge: ['pitch']`, `selectionMode: 'pitch_set'`, `matchMode: 'exact_midi'`, `range: '2oct_stacked'`, `playbackStyle: 'arpeggio_then_block'`, `labelMode: 'tonic_only'`, `lockedBassNote: C3`, `maxSelected: 4`, `allowPlayTarget: true`): build close-sparkle `Cadd9` (`C4–D4–E4–G4` above locked `C3` bass, keeping `M2 >= C4`) from blank by ear.
- **diagnostic distractors:** `confuses_add9_with_sus2`, `confuses_sus_with_minor_or_major`, `confuses_maj7_with_dom7`, `stacks_chord_in_bass_mud`.

#### 3.4 `cp-u3-shell-and-rootless-voicings` (`6 min`, 7 steps)
- `teaches: [compact-extension-voicings]`
- `uses: [dominant-seventh-pull, lazy-hand-voice-leading]`
- **theory anchor:** full 4–5 note chords muddy up mixes and exhaust mini-key hands. Two compact 3-note pro grips solve both: (1) **3-note shells (`1–3–7` / `1–b3–b7`)** drop the acoustically redundant `5`, and (2) **3-note rootless color grips (`3–5–7` / `b3–5–b7` / `3–7–9`)** let the bass track hold `1` while the right hand plays pure color with 1-semitone lazy-hand moves.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: register_mud`, `Gm7 -> C7 -> Fmaj7` over locked bass `G2 -> C3 -> F2`): dense 5-note low-mid stacks (`G3–Bb3–D4–F4–A4`) vs. crisp 3-note rootless guide-tone voicings (`Bb3–D4–F4 -> Bb3–E4–G4 -> A3–C4–E4`, every interval clearing Plomp-Levelt LILs and `>= P5` above bass).
  2. `markdown_callout` (with `audioPreview` of 3-note shells `1–3–7` and rootless `3–5–7` over locked bass): explains why `3` and `7` (guide tones) carry 90% of chord identity while `5` is disposable and `1` already lives in the bass + 1-line OP-1/M8/guitar-shell bridge.
  3. `piano_keyboard` (`judge: ['pitch']`, `selectionMode: 'pitch_set'`, `matchMode: 'exact_midi'`, `range: '2oct_stacked'`, `labelMode: 'degrees'`, `starterNotes: [C4, E4, G4, B4]`, `maxSelected: 4`, `allowPlayTarget: true`): trim the redundant `5` (`G4`) out of `Cmaj7` to leave the crisp 3-note `1–3–7` shell (`[C4, E4, B4]`).
  4. `multiple_choice` (`shuffleOptions: true`, 2-bar contrast `audio` with `bars: 2`, `resolveDownbeat: false` over locked `E2` bass: bar 1 stacks dense 5-note `E3–G3–B3–D4–F#4`, bar 2 plays clean 3-note rootless `G3–B3–D4` over `E2`): diagnose why bar 2 sounds clearer while keeping the exact same `Em7` vibe (`overcrowds_extension_voicing`, `confuses_m7_with_major_triad`, `stacks_chord_in_bass_mud`).
  5. `piano_keyboard` (`judge: ['pitch']`, `selectionMode: 'pitch_set'`, `matchMode: 'exact_midi'`, `range: '2oct_stacked'`, `previousVoicing: [Bb3, D4, F4]`, `playPreviousThenMine: true`, `lockedBassNote: C3`, `labelMode: 'tonic_only'`, `maxSelected: 3`, `allowPlayTarget: true`): voice-lead rootless `Gm7` (`Bb3–D4–F4`) -> rootless `C7` (`Bb3–E4–G4` over locked `C3` bass, holding `Bb3` glued, unique minimal motion `4` st).
  6. `audio_ab_compare` (`focusTag: voice_leading`, `strumMs: 0`, `ii7 -> V7 -> Imaj7` over locked bass): jumping full 4-note root chords vs. 3-note rootless guide-tone glides.
  7. `piano_keyboard` (`judge: ['pitch']`, `selectionMode: 'pitch_set'`, `matchMode: 'exact_midi'`, `range: '2oct_stacked'`, `previousVoicing: [Bb3, E4, G4]`, `playPreviousThenMine: true`, `lockedBassNote: F2`, `labelMode: 'none'`, `maxSelected: 3`, `allowPlayTarget: true`): resolve rootless `C7` (`Bb3–E4–G4`) -> rootless `Fmaj7` (`[C4, E4, A4]` over locked `F2` bass, keeping `E4` glued with unique minimal motion `4` st inside `C3–B4`) — Unit 3 capstone!
- **diagnostic distractors:** `overcrowds_extension_voicing`, `jumps_to_root_position`, `confuses_m7_with_major_triad`, `confuses_maj7_with_dom7`, `stacks_chord_in_bass_mud`.

---

### Unit 4 (`unit-4-progression-gravity`): progression gravity, vamps & emotional lifts

**Unit goal:** master the four progression engines behind modern indie, electronic, lofi/experimental hip-hop, and post-hardcore tracks—minor descending loops, 2-chord modal vamps (`Dorian`, `Mixolydian`, dark `i–bVI`), smooth voice-led `ii7–V7–Imaj7` turnarounds, and pedal points + borrowed modal lifts (`iv`, `bVII`)—without leaving the home key or dragging in conservatory theory.

**Unit 4 off-phone practice bridges:**
- **OP-1 / M8:** build a 2-bar Dorian `i7–IV` or Mixolydian `I–bVII` vamp, resample the 2 bars as one pad loop, then filter/mute bar 4 or swap in borrowed `iv` for an instant B-section lift.
- **synth keys:** hold a heavy left-hand `1` pedal note for 4 straight bars while stepping right-hand triads `I -> IV/1 -> bVII/1 -> I` for huge electronic/post-hardcore tension with tiny hand motion.
- **guitar / bass:** chug an open-string pedal bass (`A` or `D`) under shifting upper double-stops/power chords, then drop a borrowed minor `iv` on bar 4 before slamming back to `I`.

#### 4.1 `cp-u4-minor-gravity-and-descending-loops` (`5 min`, 6 steps)
- `teaches: [minor-gravity-loops]`
- `uses: [four-bar-harmonic-loops]`
- **theory anchor:** in natural minor, **`i`** is home (not relative major `vi`). Descending loops (`i–bVII–bVI–bVII`, `i–bVI–bIII–bVII`, and `i–iv–bVI–V` with raised leading tone on `V`) power indie, electronic, and post-hardcore anthems by anchoring gravity on `i` at bar 1.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: progression`, `A` minor `106 bpm`, locked drums+bass+`epiano`): minor anthem `i–bVII–bVI–bVII` (`Am -> G -> F -> G`) vs. major-framed `I–V–vi–IV` (`C -> G -> Am -> F`) — hear how bar 1 and bass weight redefine home on `i`.
  2. `markdown_callout` (with 4-bar `i–bVII–bVI–bVII` `audioPreview`): maps minor-key Roman labels directly to minor scale degrees (`1 = i`, `b7 = bVII`, `b6 = bVI`, `b3 = bIII`, `4 = iv`) so learners stop mis-hearing minor loops as `vi–V–IV`.
  3. `multiple_choice` (`shuffleOptions: true`, 4-bar `audio` in D minor playing `Dm -> C -> Bb -> C`): identify the harmonic home and progression (`i–bVII–bVI–bVII` centered on `Dm`) (`hears_minor_loop_as_relative_major`, `closes_turnaround_early_on_tonic`, `mistakes_bass_note_for_chord_root`).
  4. `chord_loop_builder` (`judge: ['chord_slots']`, `bars: 4`, `bpm: 108`, `keyContext: { tonic: 'A', mode: 'minor' }`, `palette: [i, bIII, iv, bVI, bVII]`, `starterSlots: [i, null, null, null]`, `lockedSlots: [0]`, `showNoteNames: true`, `showBassContour: true`, `allowPlayTarget: true`): build the descending Andalusian/electronic loop `i–bVII–bVI–bVII` over locked drums+bass.
  5. `audio_ab_compare` (`focusTag: progression`, `E` minor `112 bpm`): `i–bVI–bIII–bVII` (open rock/electronic anthem) vs. `i–iv–bVI–V` (darker raised-leading-tone dramatic pull back to `i`).
  6. `chord_loop_builder` (`judge: ['chord_slots']`, `bars: 4`, `bpm: 110`, `keyContext: { tonic: 'E', mode: 'minor' }`, `palette: [i, bIII, iv, V, bVI, bVII]`, `starterSlots: [i, null, null, null]`, `lockedSlots: [0]`, `showNoteNames: false`, `showBassContour: false`, `allowPlayTarget: true`): blind Roman-only build of `i–bVI–bIII–bVII` by ear.
- **diagnostic distractors:** `hears_minor_loop_as_relative_major`, `closes_turnaround_early_on_tonic`, `mistakes_bass_note_for_chord_root`, `chord_slot_empty`, `chord_slot_mismatch`.

#### 4.2 `cp-u4-two-chord-modal-vamps` (`5 min`, 6 steps)
- `teaches: [modal-two-chord-vamps]`
- `uses: [four-bar-harmonic-loops, maj7-m7-color]`
- **theory anchor:** many iconic electronic, funk, hip-hop, and post-hardcore grooves live on just **two alternating chords** (`bars: 2` on `chord_loop_builder`) where one color degree sets the entire mood—zero `V -> I` cadence needed: **Dorian `i7–IV`** (bright raised `6` inside major `IV`), **Mixolydian `I–bVII`** (driving rock/indie lift without leading tone), and dark **`i–bVI`** (heavy minor brooding). Taught directly by parallel chord-pair contrast (zero lock on `keys-scales-and-ear` U4).
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: progression`, `bars: 2`, `D` minor `104 bpm`, locked funk/electronic groove): melancholic natural-minor `Dm7 -> Gm7` (`i7–iv7`) vs. bright bouncing **Dorian** `Dm7 -> G` (`i7–IV`) — isolates the single raised `6` (`B` vs `Bb`) inside bar 2's chord.
  2. `markdown_callout` (with 2-bar Dorian `i7–IV` and Mixolydian `I–bVII` `audioPreview`): names the three 2-chord vamp engines (`i7–IV` Dorian bounce, `I–bVII` Mixolydian drive, `i–bVI` dark tension) + 1-line OP-1/M8 2-bar resample tip.
  3. `chord_loop_builder` (`judge: ['chord_slots']`, `bars: 2`, `bpm: 104`, `keyContext: { tonic: 'D', mode: 'dorian' }`, `palette: [i7, iv, IV, bVI, bVII]`, `starterSlots: [i7, null]`, `lockedSlots: [0]`, `showNoteNames: true`, `showBassContour: false`, `allowPlayTarget: true`): lock in bar 2 (`IV`) to complete the bright Dorian `i7–IV` vamp.
  4. `multiple_choice` (`shuffleOptions: true`, 2-bar `audio` playing `G -> F` `I–bVII` Mixolydian vamp at `110 bpm` over driving drums): diagnose what gives this major-home 2-chord loop its swaggering rock/electronic drive instead of a bright pop cadence (`confuses_dorian_lift_with_natural_minor`, `hears_minor_loop_as_relative_major`, `confuses_borrowed_iv_with_key_change`).
  5. `chord_loop_builder` (`judge: ['chord_slots']`, `bars: 2`, `bpm: 108`, `keyContext: { tonic: 'A', mode: 'mixolydian' }`, `palette: [I, IV, V, bVII]`, `starterSlots: [null, null]`, `lockedSlots: []`, `showNoteNames: false`, `showBassContour: true`, `allowPlayTarget: true`): build the driving Mixolydian `I–bVII` vamp from blank slots by ear.
  6. `audio_ab_compare` (`focusTag: progression`, `bars: 2`, `E` minor `96 bpm`): bright Dorian `i7–IV` vs. heavy post-hardcore/experimental `i–bVI` (`Em -> C`) — locks the 3-way modal vamp ear contrast.
- **diagnostic distractors:** `confuses_dorian_lift_with_natural_minor`, `hears_minor_loop_as_relative_major`, `confuses_borrowed_iv_with_key_change`, `chord_slot_empty`, `chord_slot_mismatch`.

#### 4.3 `cp-u4-smooth-ii7-v7-imaj7-turnarounds` (`6 min`, 7 steps)
- `teaches: [ii7-v7-imaj7-turnaround]`
- `uses: [four-bar-harmonic-loops, compact-extension-voicings]`
- **theory anchor:** the lush lofi, neo-soul, and experimental hip-hop engine (**`ii7 -> V7 -> Imaj7`**) works purely via **lazy-hand guide-tone drops**—across all three chords, just 1–2 notes slide down by 1 semitone (`7` of `ii7` drops to `3` of `V7`; `b7` of `V7` drops to `3` of `Imaj7`) with zero jazz chord-scale bloat.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: progression`, 4-bar swung lofi loop `86 bpm`, `swing: 0.55`): plain triad `IV -> V -> I` vs. lush voice-led `ii7 -> V7 -> Imaj7 -> vi7` (`Dm7 -> G7 -> Cmaj7 -> Am7`).
  2. `markdown_callout` (with `audioPreview` of `ii7 -> V7 -> Imaj7` rootless guide-tone cascade: `C4–F4–A4` over `D3` -> `B3–D4–F4` over `G2` -> `B3–E4–G4` over `C3`, every chord clearing `>= P5` above bass): maps the 1-semitone guide-tone domino (`C4 -> B3` on `ii7 -> V7`, then `F4 -> E4` on `V7 -> Imaj7`) with zero jazz jargon.
  3. `piano_keyboard` (`judge: ['pitch']`, `selectionMode: 'pitch_set'`, `matchMode: 'exact_midi'`, `range: '2oct_stacked'`, `previousVoicing: [F3, A3, C4]`, `playPreviousThenMine: true`, `lockedBassNote: G2`, `labelMode: 'tonic_only'`, `maxSelected: 3`, `allowPlayTarget: true`): step rootless `ii7` (`F3–A3–C4`) -> rootless `V7` (`F3–B3–D4` over `G2` bass, keeping `F3` glued).
  4. `multiple_choice` (`shuffleOptions: true`, 2-bar contrast `audio` with `bars: 2`, `resolveDownbeat: false`: bar 1 plays `Dm7 -> G7` with the `B3–F4` tritone tension over `G2`, bar 2 resolves cleanly into `Cmaj7` `B3–E4–G4` over `C3`, `>= P5` bass clearance): diagnose why bar 1 pulls directly into bar 2 (`confuses_maj7_with_dom7`, `jumps_to_root_position`, `closes_turnaround_early_on_tonic`).
  5. `chord_loop_builder` (`judge: ['chord_slots']`, `bars: 4`, `bpm: 86`, `swing: 0.55`, `keyContext: { tonic: 'C', mode: 'major' }`, `keysVoice: 'epiano'`, `palette: [Imaj7, ii7, IVmaj7, V7, vi7]`, `starterSlots: [ii7, null, null, null]`, `lockedSlots: [0]`, `showNoteNames: true`, `showBassContour: true`, `allowPlayTarget: true`): build the classic 4-bar lofi loop `ii7 -> V7 -> Imaj7 -> vi7` by ear.
  6. `piano_keyboard` (`judge: ['pitch']`, `selectionMode: 'pitch_set'`, `matchMode: 'exact_midi'`, `range: '2oct_stacked'`, `previousVoicing: [Bb3, D4, E4]`, `playPreviousThenMine: true`, `lockedBassNote: F2`, `labelMode: 'none'`, `maxSelected: 3`, `allowPlayTarget: true`): resolve rootless `V9` (`C9`: `Bb3–D4–E4`, `M2 >= C4`) -> rootless `Imaj7` (`Fmaj7`: `[A3, C4, E4]` over `lockedBassNote: F2`, keeping `E4` glued with unique minimal motion `3` st inside `C3–B4`).
  7. `chord_loop_builder` (`judge: ['chord_slots']`, `bars: 4`, `bpm: 88`, `swing: 0.50`, `keyContext: { tonic: 'F', mode: 'major' }`, `keysVoice: 'epiano'`, `palette: [Imaj7, ii7, IVmaj7, V7, vi7]`, `starterSlots: [null, null, null, null]`, `lockedSlots: []`, `showNoteNames: false`, `showBassContour: false`, `allowPlayTarget: true`): blank Roman-only build of `ii7 -> V7 -> Imaj7 -> V7` in F major by ear.
- **diagnostic distractors:** `confuses_maj7_with_dom7`, `jumps_to_root_position`, `closes_turnaround_early_on_tonic`, `confuses_m7_with_major_triad`, `chord_slot_empty`, `chord_slot_mismatch`.

#### 4.4 `cp-u4-pedal-points-and-borrowed-lifts` (`6 min`, 7 steps)
- `teaches: [pedal-and-borrowed-chords]`
- `uses: [slash-bass-movement, minor-gravity-loops]`
- **theory anchor:** two instant songwriting upgrades without leaving the home key: (1) **pedal points** lock a static `1` (or `5`) bass note across all 4 bars while upper triads step above it (`I -> IV/1 -> bVII/1 -> I`, electronic/post-hardcore tension), and (2) **borrowed parallel-minor chords** drop **`iv`** (`b6 -> 5` heartbreak pull in `I–IV–iv–I`) or **`bVII`** (anthem lift in `I–bVII–IV–I`) briefly inside a major key before snapping home to `I`.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: bass_movement`, 4-bar `A` major `114 bpm` electronic/post-hardcore pulse): moving root bass (`A -> D -> G -> A`) vs. static `A2` **pedal bass** (`A -> D/A -> G/A -> A`, i.e., `I -> IV/1 -> bVII/1 -> I`) building huge unresolved pressure.
  2. `markdown_callout` (with `audioPreview` playing `I -> IV -> iv -> I` borrowed heartbreak lift): names **pedal points** (pinned bass, moving upper triads) and **borrowed `iv` / `bVII`** (parallel-minor color inside major, zero permanent key change) + 1-line guitar/synth pedal bridge.
  3. `multiple_choice` (`shuffleOptions: true`, 2-bar contrast `audio` with `bars: 2`, `resolveDownbeat: false` over static `C3` pedal bass: bar 1 plays `C` triad `C4–E4–G4`, bar 2 shifts upper triad to `F` `C4–F4–A4` while `C3` bass stays glued): diagnose what moved in bar 2 (`confuses_pedal_bass_with_static_chord`, `mistakes_bass_note_for_chord_root`, `confuses_borrowed_iv_with_key_change`).
  4. `chord_loop_builder` (`judge: ['chord_slots']`, `bars: 4`, `bpm: 112`, `keyContext: { tonic: 'A', mode: 'major' }`, `pedalBassNote: 'A2'`, `palette: [I, IV/1, V/1, bVII/1]`, `starterSlots: [I, null, null, I]`, `lockedSlots: [0, 3]`, `showNoteNames: true`, `showBassContour: true`, `allowPlayTarget: true`): build the pedal-bass tension arc `I -> IV/1 -> bVII/1 -> I` by ear (listening purely to upper-triad shifts over the pinned `1` bass!).
  5. `audio_ab_compare` (`focusTag: chord_quality`, 4-bar indie loop `98 bpm` in `C` major): pure diatonic `I -> IV -> V -> I` vs. borrowed-minor heartbreak `I -> IV -> iv -> I` (`C -> F -> Fm -> C`).
  6. `multiple_choice` (`shuffleOptions: true`, 4-bar `audio` playing `G -> C -> Cm -> G` in G major): diagnose bar 3's `iv` chord function (`borrowed minor iv pulls b6 -> 5 back into major home I`) (`confuses_borrowed_iv_with_key_change`, `hears_minor_loop_as_relative_major`, `confuses_dorian_lift_with_natural_minor`).
  7. `chord_loop_builder` (`judge: ['chord_slots']`, `bars: 4`, `bpm: 96`, `keyContext: { tonic: 'C', mode: 'major' }`, `palette: [I, IV, iv, V, vi, bVII]`, `starterSlots: [I, null, null, null]`, `lockedSlots: [0]`, `showNoteNames: false`, `showBassContour: false`, `allowPlayTarget: true`): transcribe the borrowed-lift loop `I -> bVII -> IV -> iv` (open emotional bar-4 turnaround into bar 1) by ear.
- **diagnostic distractors:** `confuses_pedal_bass_with_static_chord`, `confuses_borrowed_iv_with_key_change`, `mistakes_bass_note_for_chord_root`, `hears_minor_loop_as_relative_major`, `closes_turnaround_early_on_tonic`, `chord_slot_empty`, `chord_slot_mismatch`.

---

### Unit 5 (`unit-5-groove-ear-diagnosis`): ear diagnosis & harmonic flow over grooves

**Unit goal:** turn chord theory into real-time jam reflexes—decoding progressions over full syncopated drum+bass+pad grooves in two fast passes (**Pass 1: bass root degrees -> Pass 2: chord quality/inversion**), engineering open bar-4 turnarounds that feed seamlessly into Wave 2 section transitions, and proving cross-genre transfer across pop/indie, lofi/experimental hip-hop, electronic, and post-hardcore.

**Unit 5 off-phone practice bridges:**
- **OP-1 / M8:** load any drum groove, mute leads, and sketch 4 single-note bass roots on Track 1 first before layering 3-note lazy-hand chords on Track 2—always lock the bass before voicing.
- **synth keys:** jumping into a friend's jam, hunt the beat-1 bass root with one left-hand finger first, drop a neutral `1–5` shell on top, then test `3` vs `b3` quietly to lock the chord.
- **guitar / bass:** lock onto kick hits on beat 1 with the chord root on bass/low E, and use bar 4's last two beats to walk `5 -> 1` or `b7 -> 1` so the whole room feels the turnaround.

#### 5.1 `cp-u5-hearing-roots-over-grooves` (`6 min`, 7 steps)
- `teaches: [bass-root-groove-ear]`
- `uses: [kick-anticipation, slash-bass-movement, minor-gravity-loops]`
- **theory anchor:** in a live jam with syncopated kicks (`2&`, `4a` anticipations from `drum-sequencing` U2) and busy pads, never try to grab all 4 chord notes at once. Run the **2-pass jam decode**: **Pass 1** tracks the bass scale-degree root on each bar change (`1, 4, 5, 6, b7, b6`), ignoring syncopated bass pickups/octaves; **Pass 2** tests quality (`major`, `minor`, `7`, `slash`) above that root.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: bass_movement`, 4-bar syncopated groove `94 bpm`, `kick` anticipating `2&`/`4a` with locked `bass` + `pad`): `i -> bVI -> bVII -> i` vs. `i -> iv -> bVI -> bVII` over identical syncopated drum/bass rhythm — trains isolating bar-to-bar root motion through rhythmic syncopation.
  2. `markdown_callout` (with 4-bar syncopated `audioPreview`): names the **2-pass jam decode** (`pass 1: bar-1 bass root degrees -> pass 2: chord quality / slash check`) + 1-line live-jam synth/bass bridge.
  3. `multiple_choice` (`shuffleOptions: true`, 4-bar syncopated `audio` in G minor playing `Gm -> Eb -> Bb -> F` with `4a` kick/bass anticipation): Pass 1 check — identify the 4-bar bass root contour (`1 -> b6 -> b3 -> b7`) (`hears_minor_loop_as_relative_major`, `mistakes_bass_note_for_chord_root`, `confuses_pedal_bass_with_static_chord`).
  4. `chord_loop_builder` (`judge: ['chord_slots']`, `bars: 4`, `bpm: 94`, `keyContext: { tonic: 'G', mode: 'minor' }`, `keysVoice: 'pad'`, `palette: [i, bIII, iv, bVI, bVII]`, `starterSlots: [i, null, null, null]`, `lockedSlots: [0]`, `showNoteNames: false`, `showBassContour: true`, `allowPlayTarget: true`): Pass 1+2 guided groove decode (`i -> iv -> bVI -> bVII`) over syncopated kick/bass with bass contour shown.
  5. `multiple_choice` (`shuffleOptions: true`, 2-bar contrast `audio` with `bars: 2`, `resolveDownbeat: false` over a syncopated groove in `C` major: bar 1 plays `G` triad `D4–G4–B4` over `G2` bass, bar 2 steps bass up to `B2` creating `G/B` `V/7` walking toward `Am`): Pass 2 slash-bass trap check — identify bar 2 as `V/7` (`G/B`), not a new root chord (`mistakes_bass_note_for_chord_root`, `confuses_inversion_with_new_chord`, `confuses_major_and_minor_triad`).
  6. `piano_keyboard` (`judge: ['pitch']`, `selectionMode: 'pitch_set'`, `matchMode: 'pitch_class'`, `range: '2oct_stacked'`, `playbackStyle: 'block'`, `labelMode: 'none'`, `lockedBassNote: F2`, `maxSelected: 3`, `allowPlayTarget: true`, `backingContext: syncopated drum+bass groove`): Pass 2 quality lock — hear the locked syncopated `F2` bass groove and drop the matching `Fm` triad (`F3–Ab3–C4`) on top by ear.
  7. `chord_loop_builder` (`judge: ['chord_slots']`, `bars: 4`, `bpm: 98`, `keyContext: { tonic: 'D', mode: 'minor' }`, `keysVoice: 'epiano'`, `palette: [i, i/b7, iv, bVI, bVII]`, `starterSlots: [null, null, null, null]`, `lockedSlots: []`, `showNoteNames: false`, `showBassContour: false`, `allowPlayTarget: true`): blind 4-bar syncopated groove decode (`i -> i/b7 -> bVI -> bVII`) with bass contour hidden.
- **diagnostic distractors:** `mistakes_bass_note_for_chord_root`, `hears_minor_loop_as_relative_major`, `confuses_pedal_bass_with_static_chord`, `confuses_major_and_minor_triad`, `confuses_inversion_with_new_chord`, `chord_slot_empty`, `chord_slot_mismatch`.

#### 5.2 `cp-u5-turnaround-and-loop-exits` (`6 min`, 6 steps)
- `teaches: [harmonic-turnarounds]`
- `uses: [ii7-v7-imaj7-turnaround, pedal-and-borrowed-chords]`
- **theory anchor:** bar 4 is the **hinge** of every 4-bar loop and every Wave 2 song-section transition. **Open turnarounds** (`V7`, `bVII`, borrowed `iv`, or `V/7` walking back to `1`) lean forward into bar 1, whereas **closed landings** (`I` / `i` on bar 4) intentionally brake momentum to end a chorus or section.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: progression`, 4-bar loop `92 bpm` in `C` major with `resolveDownbeat: true`): closed bar-4 landing (`Imaj7 -> vi7 -> ii7 -> Imaj7`) vs. open pulling turnaround (`Imaj7 -> vi7 -> ii7 -> V7`) launching back into bar 1.
  2. `markdown_callout` (with 4-bar `audioPreview` cycling `V7`, `iv`, and `bVII` bar-4 turnarounds): classifies the 4 go-to open turnaround engines (`V / V7` classic pull, `iv` heartbreak drop, `bVII` anthem lift, `V/7` stepwise bass lead) vs. closed `I`/`i` section stops.
  3. `multiple_choice` (`shuffleOptions: true`, 4-bar `audio` in `F` major playing `I -> vi -> IV -> I` looping back to `I`): diagnose why the loop stalls across the bar 4 -> bar 1 seam (`closes_turnaround_early_on_tonic`, `confuses_borrowed_iv_with_key_change`, `confuses_maj7_with_dom7`).
  4. `chord_loop_builder` (`judge: ['chord_slots']`, `bars: 4`, `bpm: 94`, `keyContext: { tonic: 'F', mode: 'major' }`, `palette: [I, IV, iv, V7, vi]`, `starterSlots: [I, vi, IV, null]`, `lockedSlots: [0, 1, 2]`, `showNoteNames: false`, `showBassContour: false`, `allowPlayTarget: false`): unambiguous functional turnaround completion — prompt specifies `"open bar 4 with the borrowed minor heartbreak pull back to I"` -> strictly 1 chip (`iv`) satisfies the prompt!
  5. `piano_keyboard` (`judge: ['pitch']`, `selectionMode: 'pitch_set'`, `matchMode: 'exact_midi'`, `range: '2oct_stacked'`, `previousVoicing: [F3, A3, C4]`, `playPreviousThenMine: true`, `lockedBassNote: G2`, `labelMode: 'none'`, `maxSelected: 3`, `allowPlayTarget: true`): voice-lead bar 3 (`F3–A3–C4`) into bar 4's open `V7` shell turnaround (`F3–B3–D4` over `G2` bass) ready to snap onto bar 1 `C`.
  6. `chord_loop_builder` (`judge: ['chord_slots']`, `bars: 4`, `bpm: 102`, `keyContext: { tonic: 'G', mode: 'major' }`, `palette: [I, IV, iv, V7, vi, bVII]`, `starterSlots: [I, null, null, null]`, `lockedSlots: [0]`, `showNoteNames: false`, `showBassContour: false`, `allowPlayTarget: true`): ear-match the full 4-bar loop `I -> vi -> IV -> bVII` (open rock/indie anthem turnaround).
- **diagnostic distractors:** `closes_turnaround_early_on_tonic`, `confuses_borrowed_iv_with_key_change`, `confuses_maj7_with_dom7`, `jumps_to_root_position`, `chord_slot_empty`, `chord_slot_mismatch`.

#### 5.3 `cp-u5-progression-transfer-capstone` (`7 min`, 7 steps)
- `teaches: [progression-ear-transfer]`
- `uses: [bass-root-groove-ear, harmonic-turnarounds, modal-two-chord-vamps]`
- **theory anchor (course capstone):** proves fluent ear diagnosis, blind 2-bar/4-bar progression transcription (Roman numerals only—note names and bass contours hidden), and lazy-hand turnaround voicing across all four owner genres (**pop/indie**, **lofi/experimental hip-hop**, **electronic**, and **post-hardcore**), closing with a concise transfer roadmap into `melody-and-lead`, Wave 2 `loop-to-track-arrangement`, and hardware/live jams.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: progression`, `bars: 2`, `106 bpm`, **electronic / funk lens**): Dorian `i7–IV` vamp (`Cm7 -> F`) vs. natural-minor `i7–iv` (`Cm7 -> Fm`) over a tight four-on-the-floor + syncopated bass groove.
  2. `chord_loop_builder` (`judge: ['chord_slots']`, `bars: 4`, `bpm: 84`, `swing: 0.55`, **lofi / experimental hip-hop lens**, `keyContext: { tonic: 'Bb', mode: 'major' }`, `keysVoice: 'epiano'`, `palette: [Imaj7, ii7, IVmaj7, V7, vi7]`, `starterSlots: [null, null, null, null]`, `lockedSlots: []`, `showNoteNames: false`, `showBassContour: false`, `allowPlayTarget: true`): unseen blind 4-bar transcription of `ii7 -> V7 -> Imaj7 -> vi7` using Roman numerals only.
  3. `piano_keyboard` (`judge: ['pitch']`, `selectionMode: 'pitch_set'`, `matchMode: 'exact_midi'`, `range: '2oct_stacked'`, `playbackStyle: 'block'`, `previousVoicing: [Eb3, G3, Bb3]`, `playPreviousThenMine: true`, `lockedBassNote: F2`, `labelMode: 'none'`, `maxSelected: 3`, `allowPlayTarget: true`): voice-lead the capstone's `ii7` (`Cm7` rootless `Eb3–G3–Bb3`) -> `V7` (`F7` rootless `Eb3–A3–C4` over `F2` bass, holding `Eb3` glued).
  4. `multiple_choice` (`shuffleOptions: true`, 4-bar **pop/indie lens** `audio` at `100 bpm` in `D` major playing `D -> A/C# -> Bm -> Gm`): diagnose the two harmonic devices powering the hook (`stepwise slash bass into vi, then borrowed minor iv turnaround`) (`mistakes_bass_note_for_chord_root`, `confuses_borrowed_iv_with_key_change`, `closes_turnaround_early_on_tonic`).
  5. `chord_loop_builder` (`judge: ['chord_slots']`, `bars: 4`, `bpm: 122`, **post-hardcore / electronic pedal lens**, `keyContext: { tonic: 'E', mode: 'minor' }`, `keysVoice: 'organ'`, `pedalBassNote: 'E2'`, `palette: [i, iv/1, bVI/1, bVII/1]`, `starterSlots: [null, null, null, null]`, `lockedSlots: []`, `showNoteNames: false`, `showBassContour: false`, `allowPlayTarget: true`): unseen blind 4-bar pedal-point decode (`i -> bVII/1 -> bVI/1 -> iv/1`) over heavy driving drums.
  6. `piano_keyboard` (`judge: ['pitch']`, `selectionMode: 'pitch_set'`, `matchMode: 'pitch_class_with_bass'`, `range: '2oct_stacked'`, `playbackStyle: 'block'`, `highlightBassKey: true`, `labelMode: 'none'`, `maxSelected: 3`, `allowPlayTarget: true`): unseen jam-ready slash voicing — build `A/C#` (`C#4–E4–A4`, clearing `m3 >= E3` and `P4 >= C3`) by ear.
  7. `markdown_callout` (`emphasis: tip`, `ctaLabel: finish course`, with 4-bar `audioPreview`): concise course capstone transfer recap mapping the 4 unlocked skills (tactile non-C shapes, lazy-hand shells/rootless grips, progression gravity & turnarounds, and 2-pass groove ear decoding) directly into `melody-and-lead`, Wave 2 `loop-to-track-arrangement`, `OP-1`/`M8`, synth keys, and live guitar/bass jams — while restating honest out-of-scope horizons (free reharmonization, two-hand piano spreads, live comping timing, fretboard mechanics, sampled chord FX).
- **diagnostic distractors:** `confuses_dorian_lift_with_natural_minor`, `mistakes_bass_note_for_chord_root`, `confuses_borrowed_iv_with_key_change`, `closes_turnaround_early_on_tonic`, `jumps_to_root_position`, `confuses_pedal_bass_with_static_chord`, `chord_slot_empty`, `chord_slot_mismatch`.

---

## 7. review pool strategy & variation bounds (Units 1–5)

Every concept owns one pool file `curricula/chords-and-progressions/pools/<conceptId>.yaml` containing **4–6 distinct interactive items** (`audio_ab_compare`, `multiple_choice`, `piano_keyboard`, and `chord_loop_builder` where applicable) using unseen progressions, keys, and voicings—never copy-pasted verbatim from the teaching lesson.

### pitched `variation` guardrails (`PEDAGOGY_PLAYBOOK.md` & `docs/research/pitched-music-foundations.md`)

- **Transposition (`keys` allowlist as `PitchClassName[]` or `transposeSemitones`):** randomize across 3–5 practical jam tonics (`['C','D','Eb','F','G','A','Bb']`, inheriting each item's `keyContext.mode`) within **`[-4, +5]` semitones**, with the compiler clamping every generated voicing strictly inside Plomp-Levelt LILs (`C3–G5`, `m2 >= E4`, `M2 >= C4`, `m3 >= E3`, `M3 >= D3`), `bass` in `E2–G3` (`min(voicing) - bass >= 7` st), and inside the visible `2oct_stacked` keyboard window.
- **Hard visual-landmark guardrail:** **NEVER** transpose items testing a named key's visual black-key triad shape (`triad-shapes-across-keys` shape-naming items).
- **Timbre rotation (`keysVoices`):** keep `['epiano']` in Unit 1 initial lessons; rotate `KeysTimbrePresetSchema` (`['epiano', 'pluck', 'organ']`) in Unit 2+ review pools (keeping `pad` separate as the static backing/drone voice family) so spaced reviews test harmonic function rather than one fixed timbre.
- **Tempo (`bpm`):** vary `±10%` inside genre-legible bands (`80–126 bpm`) on groove-backed `chord_loop_builder` and U5 items; hold `swing` fixed on lofi items (`[0.50, 0.60]`) and `[0, 0]` on straight items.

| unit | `conceptId` | items | block mix | safe `variation` bounds (`keys: PitchClassName[]`, `keysVoices`) |
| :--- | :--- | :---: | :--- | :--- |
| U1 | `major-minor-triads` | 5 | 1 AB, 1 MC, 3 `piano_keyboard` (`pitch_class`) | `keys: ['C','D','Eb','F','G','A']` (`[-4,+5]`, LIL-clamped); `keysVoices: ['epiano']` |
| U1 | `diatonic-triad-roles` | 5 | 1 AB (`register_mud`), 1 MC, 3 `piano_keyboard` (`exact_midi`/`pitch_class`) | `keys: ['C','F','G','D']` (fixed on `register_mud` AB); `keysVoices: ['epiano']` |
| U1 | `sus-chord-tension-release` | 5 | 1 AB, 1 MC, 3 `piano_keyboard` (`exact_midi`, `>= C4` for `sus2`) | `keys: ['C','D','Eb','F','G']` (clamped `M2 >= C4`); `keysVoices: ['epiano']` |
| U1 | `triad-shapes-across-keys` | 5 | 1 AB, 1 MC, 3 `piano_keyboard` (`pitch_class`) | **no transposition** on named-shape items; `keysVoices: ['epiano', 'pluck']` |
| U2 | `triad-inversions` | 5 | 1 AB, 1 MC, 3 `piano_keyboard` (`exact_midi`) | `keys: ['C','D','F','G','A']` (LIL-clamped inside `C3–B4`); `keysVoices: ['epiano', 'pluck', 'organ']` |
| U2 | `lazy-hand-voice-leading` | 5 | 1 AB, 1 MC, 3 `piano_keyboard` (`exact_midi` + `previousVoicing`) | `keys: ['C','D','Eb','F','G']` (unique minimal-motion checked); `keysVoices: ['epiano', 'pluck', 'organ']` |
| U2 | `slash-bass-movement` | 5 | 1 AB, 1 MC, 3 `piano_keyboard` (`pitch_class_with_bass`) | `keys: ['C','G','D','A','E']` (mode per item; `bass` in `E2–G3`); `keysVoices: ['epiano', 'organ']` |
| U2 | `four-bar-harmonic-loops` | 5 | 1 AB, 1 MC, 3 `chord_loop_builder` (4-bar, fading `showBassContour`) | `keys: ['C','D','F','G','Bb']`; `bpm: [92, 114]`; `keysVoices: ['epiano', 'pluck', 'organ']` |
| U3 | `maj7-m7-color` | 5 | 1 AB, 2 MC, 2 `piano_keyboard` (`exact_midi`) | `keys: ['C','F','G','D','A','E']` (mode per item, LIL-clamped); `keysVoices: ['epiano', 'pluck', 'organ']` |
| U3 | `dominant-seventh-pull` | 5 | 1 AB, 1 MC, 3 `piano_keyboard` (`exact_midi`) | `keys: ['C','D','F','G','A']` (LIL-clamped); `keysVoices: ['epiano', 'organ']` |
| U3 | `add9-open-voicings` | 5 | 1 AB, 1 MC, 3 `piano_keyboard` (`exact_midi`, `M2 >= C4`) | `keys: ['C','D','Eb','F','G']` (`M2 >= C4` enforced); `keysVoices: ['epiano', 'pluck']` |
| U3 | `compact-extension-voicings` | 6 | 1 AB, 1 MC, 4 `piano_keyboard` (`exact_midi` shell & rootless + `lockedBassNote`) | `keys: ['C','F','G','Bb','Eb']` (`>= P5` above `bass`); `keysVoices: ['epiano', 'organ']` |
| U4 | `minor-gravity-loops` | 5 | 1 AB, 1 MC, 3 `chord_loop_builder` (4-bar minor) | `keys: ['A','C','D','E','G']` (`mode: minor`); `bpm: [96, 118]`; `keysVoices: ['epiano', 'pluck', 'organ']` |
| U4 | `modal-two-chord-vamps` | 5 | 1 AB, 1 MC, 3 `chord_loop_builder` (2-bar Dorian/Mixolydian/dark) | `keys: ['D','A','E','G']` (mode-locked per item); `bpm: [94, 116]`; `keysVoices: ['epiano', 'organ']` |
| U4 | `ii7-v7-imaj7-turnaround` | 6 | 1 AB, 1 MC, 2 `piano_keyboard` (rootless), 2 `chord_loop_builder` (4-bar) | `keys: ['C','F','G','Bb','Eb']`; `bpm: [80, 96]`, `swing: [0.50, 0.60]`; `keysVoices: ['epiano']` |
| U4 | `pedal-and-borrowed-chords` | 5 | 1 AB, 1 MC, 3 `chord_loop_builder` (pedal & borrowed `iv`/`bVII`) | `keys: ['C','D','G','A','F']` (`pedalBassNote` in `E2–E3`); `bpm: [92, 120]`; `keysVoices: ['epiano', 'organ', 'pluck']` |
| U5 | `bass-root-groove-ear` | 5 | 1 AB, 1 MC, 1 `piano_keyboard`, 2 `chord_loop_builder` (syncopated grooves) | `keys: ['A','D','E','G','C']` (mode per item); `bpm: [88, 108]`; `keysVoices: ['epiano', 'pluck', 'organ']` |
| U5 | `harmonic-turnarounds` | 5 | 1 AB, 1 MC, 1 `piano_keyboard` (bar-4 shell), 2 `chord_loop_builder` | `keys: ['C','D','F','G','A','E']` (mode per item); `bpm: [88, 110]`; `keysVoices: ['epiano', 'organ', 'pluck']` |
| U5 | `progression-ear-transfer` | 6 | 1 AB, 1 MC, 2 `piano_keyboard` (voice-led/slash), 2 `chord_loop_builder` (4-bar Roman-only) | style-locked `bpm`/`swing` per genre item (`[80, 126]`); `keys: ['C','D','F','G','Bb','A','E']` (mode per item); `keysVoices: ['epiano', 'organ', 'pluck']` |
