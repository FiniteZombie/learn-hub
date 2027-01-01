# chords & progressions: curriculum research & block specification

Research specification for Wave 1 `curricula/chords-and-progressions/blueprint.md`, Phase 4 `RFC-003` (`piano_keyboard` chord/voicing reuse), and `RFC-004` (`chord_loop_builder`). Grounded in `docs/specs/music-curriculum-roadmap.md`, `AGENTS.md`, and `.agents/skills/curriculum-architect/PEDAGOGY_PLAYBOOK.md`.

---

## 1. learner starting point & practical scope boundaries

### learner starting profile
- **existing strength:** comfortable on **bass & groove**—once the key and the `5` are found, can intuit movement across a progression. Knows basic evenly spaced white-key root-position triads (`C–E–G`, `F–A–C`, `G–B–D`) on a keyboard, but gets stuck jumping clumsily between root positions and guessing chord colors beyond plain triads.
- **target outcomes:**
  1. **live jams with friends:** hear chord roots and harmonic shifts over a live groove, play smooth 3-note voicings without hand jumps, and lock into shared bass/chord movement without freezing.
  2. **solo composition & full-track creation:** move beyond flat root-position triad loops into expressive voicings (`sus`, inversions, `maj7`/`m7`/`7`/`add9`), functional progression gravity, and turnaround tension across **pop/indie, electronic, experimental hip-hop, and post-hardcore**.
- **notation & mental model:** 100% **keyboard geometry + scale-degree numbers (`1, b3, 5, b7`) + Roman numerals tied to scale-degree roots (`I, ii, IV, V, vi, bVII, bVI, iv`)**. Zero traditional staff notation, zero fretboard widgets.

### what this course deliberately cuts (anti-bloat rule)
To keep every lesson practical for jamming and track-making on hardware (`OP-1`, `Dirtywave M8`), synth keys, and guitar/bass, this course explicitly skips conservatory jazz and classical bloat:
- **no altered dominant / chord-scale rabbit holes:** skip `7#9b13`, Lydian dominant, diminished-whole-tone scales, and tritone-substitution theory.
- **no secondary-dominant chains or Roman-numeral analysis mazes:** skip `V/ii -> V/V -> V` chains, Neo-Riemannian jargon, and figured-bass symbols (`6/4`, `4/2`).
- **no four-part SATB choral rules:** skip parallel-5ths bans (parallel 5ths *are* power chords, post-hardcore riffs, and electronic chord stabs).
- **no open-ended reharmonization grading:** every graded step tests one deterministic target voicing, chord-slot sequence, or diagnostic distinction.

### honest scope boundaries

| out-of-scope technique | why `learn-hub` stops here | solo hardware / DAW next step |
| :--- | :--- | :--- |
| **open-ended reharmonization & custom progression writing** | deterministic grading requires one canonical answer and unambiguous 3-try reveal (zero rule/constraint DSLs that reject valid artistic choices) | use learned progression engines and shell voicings freely in the app sandbox, on `OP-1`/`M8`, or in a DAW |
| **wide two-hand piano voicings & sustain-pedal resonance** | portrait phone keyboards (`360–411 px`) and phone speakers favor compact 3–4 note mid-register voicings (`C3–E5`) over 10th-span piano spreads and acoustic damper modeling | spread root + 5th into the left hand and `3`/`7`/`9` color into the right hand on full-size synth keys |
| **real-time comping rhythm & live jam timing** | Android touch + Bluetooth audio latency makes live tap-timing grading unfair | comp learned voicings against a physical looper, metronome, or friend's drum machine |
| **guitar strumming physics & fretboard chord shapes** | zero fretboard widgets and zero acoustic guitar samples; harmony transfers via scale-degree shapes and 1–2 line off-phone bridges | map `1–5` power chords, slash-bass walks, and 3-note `1–3–7` shell grips directly onto guitar/bass |
| **sample-based chord stabs & dub/tape FX chains** | pure Web Audio poly-synth prioritizes spectral unmasking on phone speakers with 0 KB asset downloads | resample a 3–4 note voice-led chord into `OP-1` Sampler or `M8` wav/table and route through filter/delay |

---

## 2. pedagogical progression (5 units, 19 lessons, 4–7 min each)

Each lesson teaches strictly one `conceptId` (1-to-1 with `pools/<conceptId>.yaml`, 4–6 varied pool items per concept), runs **4–7 minutes** (5–8 steps), and follows the `PEDAGOGY_PLAYBOOK.md` sound-before-symbol arc (**contrastive listening -> brief naming -> misconception diagnosis -> fading partial/blank construction**).

### unit overview

| unit id | title | focus | lessons | handoff role |
| :--- | :--- | :--- | :---: | :--- |
| `unit-1-triads-and-shells` | triads, shells & tension-release | `1–5` power shells -> major/minor triads, diatonic triad roles, `sus2`/`sus4`, tactile non-C triad shapes | 4 | **U1–U2 handoff** -> `melody-and-lead` U1 |
| `unit-2-voice-leading-and-loops` | inversions, lazy-hand voice leading & 4-bar loops | triad inversions, shared-tone voice leading, slash-bass movement, 4-bar loops on `chord_loop_builder` | 4 | **U1–U2 handoff** -> `melody-and-lead` U1 & Wave 2 |
| `unit-3-vibe-extensions` | vibe extensions & color voicings | `maj7`/`m7`, dominant `7` pull, `add9` open color, compact 3-note shell & rootless voicings | 4 | parallel depth (no downstream lockups) |
| `unit-4-progression-gravity` | progression gravity, vamps & emotional lifts | minor loops (`i–bVII–bVI`), modal 2-chord vamps (Dorian/Mixolydian), voice-led `ii7–V7–Imaj7`, pedal points & borrowed `iv`/`bVII` | 4 | parallel depth -> enriches Wave 2 arrangement |
| `unit-5-groove-ear-diagnosis` | ear diagnosis & harmonic flow over grooves | 2-pass bass-root + quality ear decoding over grooves, open vs closed turnarounds, cross-genre capstone | 3 | capstone transfer for live jams & solo tracks |

### cross-course gating & parallel-play design

- **strict Box >= 2 gating from Lesson 1:** Lesson 1 (`u1-power-chords-and-triad-quality`) locks strictly behind early foundational concepts—no synthetic orientation filler.
- **incoming cross-course prerequisites (strictly `drum-sequencing` U1–U2 + `keys-scales-and-ear` U1):**
  - from `drum-sequencing` (exact live IDs in `curricula/ids.ledger.json`):
    - `backbeat-gravity` (U1; transitively guarantees `quarter-note-pulse`) — required at Lesson 1 so chord changes and locked groove backings feel metrically grounded.
    - `kick-anticipation` (U2) — used in Unit 5 (`u5-hearing-roots-over-grooves`) when decoding chord roots over syncopated bass/kick grooves.
  - from `keys-scales-and-ear` U1 (aligned with `curricula/keys-scales-and-ear/research/notes.md`):
    - `root-fifth-anchor` — hearing `1` and `5` inside a key and locating them on `piano_keyboard` (transitively requires `tonic-home-gravity` and `keyboard-black-key-landmarks`).
    - `major-minor-third-switch` — hearing and tapping `3` vs `b3` on `piano_keyboard`.
    - `keyboard-black-key-landmarks` — reading the `2+3` black-key groups without relying only on C white keys.
- **zero hard dependency on `keys-scales-and-ear` U3–U5:** Unit 1 non-C triad shapes and Unit 4 modal 2-chord vamps (Dorian `i7–IV`, Mixolydian `I–bVII`) are taught directly from tactile keyboard intervals and chord-pair color so `chords-and-progressions` and `keys-scales-and-ear` U2–U5 run cleanly in parallel without cross-unit lockups.
- **outgoing cross-course handoff concepts (Units 1–2 only):**
  - `major-minor-triads` (U1) — gives `melody-and-lead` U1 stable chord-tone (`1, 3, 5`) ear & visual anchors.
  - `lazy-hand-voice-leading` (U2) — lets `melody-and-lead` U1 connect melodic chord tones smoothly across bar boundaries.
  - `four-bar-harmonic-loops` (U2) — unlocks `melody-and-lead` U1 melodies over 4-bar chord loops and feeds Wave 2 `loop-to-track-arrangement` harmonic structure.

### acyclic prerequisite DAG (`teaches` / `uses`)

```text
Incoming cross-course (Box >= 2):
  drum-sequencing U1: [backbeat-gravity]
  drum-sequencing U2: [kick-anticipation]  (used only in U5 groove ear decoding)
  keys-scales-and-ear U1: [keyboard-black-key-landmarks, root-fifth-anchor, major-minor-third-switch]

Unit 1 (unit-1-triads-and-shells)
  major-minor-triads           uses: [backbeat-gravity, root-fifth-anchor, major-minor-third-switch]
    ├─> diatonic-triad-roles   uses: [major-minor-triads]
    ├─> sus-chord-tension-release uses: [major-minor-triads]
    └─> triad-shapes-across-keys  uses: [major-minor-triads, keyboard-black-key-landmarks]

Unit 2 (unit-2-voice-leading-and-loops)  [completes U1–U2 handoff -> melody-and-lead U1]
  triad-inversions             uses: [diatonic-triad-roles, triad-shapes-across-keys]
    └─> lazy-hand-voice-leading   uses: [triad-inversions]
          ├─> slash-bass-movement uses: [lazy-hand-voice-leading]
          └─> four-bar-harmonic-loops uses: [diatonic-triad-roles, lazy-hand-voice-leading]

Unit 3 (unit-3-vibe-extensions)
  maj7-m7-color                uses: [diatonic-triad-roles, triad-inversions]
    ├─> dominant-seventh-pull  uses: [maj7-m7-color]
    ├─> add9-open-voicings     uses: [sus-chord-tension-release, maj7-m7-color]
    └─> compact-extension-voicings uses: [dominant-seventh-pull, lazy-hand-voice-leading]

Unit 4 (unit-4-progression-gravity)
  minor-gravity-loops          uses: [four-bar-harmonic-loops]
  modal-two-chord-vamps        uses: [four-bar-harmonic-loops, maj7-m7-color]
  ii7-v7-imaj7-turnaround      uses: [four-bar-harmonic-loops, compact-extension-voicings]
  pedal-and-borrowed-chords    uses: [slash-bass-movement, minor-gravity-loops]

Unit 5 (unit-5-groove-ear-diagnosis)
  bass-root-groove-ear         uses: [kick-anticipation, slash-bass-movement, minor-gravity-loops]
  harmonic-turnarounds         uses: [ii7-v7-imaj7-turnaround, pedal-and-borrowed-chords]
  progression-ear-transfer     uses: [bass-root-groove-ear, harmonic-turnarounds, modal-two-chord-vamps]
```

### detailed unit-by-unit arc (19 lessons)

#### unit 1 (`unit-1-triads-and-shells`): triads, shells & tension-release
1. **`u1-power-chords-and-triad-quality`** (`4 min`) — `teaches: [major-minor-triads]` *(handoff anchor 1)*
   - Bridges owner's `1–5` bass/power-chord comfort zone into full triads: hear open `1–5` shell (neutral, post-hardcore/electronic anchor) vs adding `3` (major, `4+3` semitones) vs `b3` (minor, `3+4` semitones). Ear contrast (`audio_ab_compare`) -> rule callout -> `piano_keyboard` one-key completion (`1` and `5` pre-placed, add `3` or `b3`) -> blank triad build (`matchMode: 'pitch_class'`).
2. **`u1-diatonic-triad-family`** (`5 min`) — `teaches: [diatonic-triad-roles]`
   - Maps the core chord palette inside a key using scale-degree roots (`I, IV, V` major + `vi` minor in major; `i, bVI, bVII` preview in minor) so Roman numerals always mean "scale-degree root + quality." Also introduces **register awareness** via `audio_ab_compare`: clean mid-register triad (`C4–E4–G4`) vs muddy low-octave close triad (`C2–E2–G2`) over bass.
3. **`u1-sus2-sus4-tension`** (`5 min`) — `teaches: [sus-chord-tension-release]`
   - Drops the `3`/`b3` to `2` (`sus2`: airy, indie/electronic shimmer) or pushes it to `4` (`sus4`: tight half-step pull yearning to drop back to `3`). Contrastive listening (`sus4` vs `major`, `sus2` vs `minor`) -> `piano_keyboard` transformative 1-finger edits (`major -> sus4 -> major`, `minor -> sus2`).
4. **`u1-triads-beyond-white-keys`** (`5 min`) — `teaches: [triad-shapes-across-keys]`
   - Kills white-key root-position lock-in by grouping keyboard triads into 4 tactile visual shapes: **all-white** (`C, F, G, Dm, Em, Am`), **oreo / black-middle** (`D, E, A` major; `Fm, Cm, Gm` minor), **inverted-oreo / white-middle** (`Db, Eb, Ab` major; `F#m, C#m, G#m`), and **all-black** (`Gb` / `Ebm`). Drills building non-C triads on `piano_keyboard` by shape + ear.

#### unit 2 (`unit-2-voice-leading-and-loops`): inversions, lazy-hand voice leading & 4-bar loops
5. **`u2-triad-inversions`** (`5 min`) — `teaches: [triad-inversions]`
   - Re-stacks the exact same 3 pitch classes (`1–3–5` root, `3–5–1` 1st inv, `5–1–3` 2nd inv). Ear contrast shows how harmonic identity stays constant while the bass note and top melody note shift. `piano_keyboard` switches from `matchMode: 'pitch_class'` to `matchMode: 'exact_midi'` grading for inversion builds.
6. **`u2-lazy-hand-voice-leading`** (`6 min`) — `teaches: [lazy-hand-voice-leading]` *(handoff anchor 2)*
   - The core keyboard upgrade: keep **shared tones glued** and move remaining fingers only 1–2 semitones (`I -> IV` root to 2nd inv keeping `1`; `I -> vi` moving one finger `5 -> 6`; `I -> V` dropping `1 -> 7`, `3 -> 2`). Uses `audio_ab_compare` (clunky root-jumping vs smooth lazy-hand transition) and `piano_keyboard` with `previousVoicing` ghost markers (`matchMode: 'exact_midi'`).
7. **`u2-slash-chords-and-bass-walks`** (`5 min`) — `teaches: [slash-bass-movement]`
   - Bridges owner's bass intuition directly into harmony: bass walks stepwise (`1 -> 7 -> 6` in `I -> V/7 -> vi`, or `1 -> b7 -> b6` in `i -> i/b7 -> bVI`) while upper voices stay compact. Trains the ear *not* to confuse a passing bass note with the chord's harmonic root (`audio_ab_compare` + `multiple_choice` + `piano_keyboard` `matchMode: 'pitch_class_with_bass'`).
8. **`u2-four-bar-harmonic-loops`** (`6 min`) — `teaches: [four-bar-harmonic-loops]` *(handoff anchor 3 — introduces `chord_loop_builder`)*
   - Introduces harmonic gravity across a 4-bar groove: **home** (`I`/`i`) -> **departure/motion** (`IV`, `vi`, `bVI`) -> **turnaround tension** (`V`, `bVII`). Builds iconic 4-bar frames (`I–V–vi–IV`, `I–vi–IV–V`, `i–bVII–bVI–bVII`) on `chord_loop_builder` over a locked drum+bass groove with fading locked slots (bar 1–2 locked -> bar 1 locked -> blank ear-match).

#### unit 3 (`unit-3-vibe-extensions`): vibe extensions & color voicings
9. **`u3-maj7-and-m7-color`** (`5 min`) — `teaches: [maj7-m7-color]`
   - Adds `7` to a major triad (`maj7`: glassy, nostalgic indie/lofi sheen) and `b7` to a minor triad (`m7`: warm, lush hip-hop/electronic pad). Contrastive A/B against plain triads + `piano_keyboard` 4-note builds + diagnosing the `m7` "hidden major triad" trap.
10. **`u3-dominant-7-pull`** (`5 min`) — `teaches: [dominant-seventh-pull]`
    - Pairs a major triad with `b7` (`7` chord): isolates the internal `3–b7` tritone tension that creates blues grit and magnetic pull back to `1`. High-contrast A/B drills separating bright `maj7`, warm `m7`, and gritty pulling `7`.
11. **`u3-add9-and-open-color`** (`5 min`) — `teaches: [add9-open-voicings]`
    - Introduces `add9` (`1–2–3–5` close sparkle or `1–3–5–9` / `1–5–9` open shimmer common in indie, post-hardcore, and electronic pads). Sharp contrast against `sus2` (retaining `3` keeps major/minor clarity while `2`/`9` adds shimmer).
12. **`u3-shell-and-rootless-voicings`** (`6 min`) — `teaches: [compact-extension-voicings]`
    - Solves 4-to-5-note mud on mini-keys and live jams: drop the redundant `5` for crisp 3-note **shells** (`1–3–7`, `1–b3–b7`), or let the locked bass track hold `1` while the keys play a 3-note **rootless color voicing** (`3–5–7`, `b3–5–b7`, `3–7–9`) using lazy-hand voice leading.

#### unit 4 (`unit-4-progression-gravity`): progression gravity, vamps & emotional lifts
13. **`u4-minor-gravity-and-descending-loops`** (`5 min`) — `teaches: [minor-gravity-loops]`
    - Locks minor tonic gravity on `i` across `i–bVII–bVI–bVII`, `i–bVI–bIII–bVII`, and `i–iv–bVI–V` (indie, electronic, post-hardcore). Directly cures hearing minor loops as relative major (`vi–V–IV`).
14. **`u4-two-chord-modal-vamps`** (`5 min`) — `teaches: [modal-two-chord-vamps]`
    - Teaches groove-driven 2-chord vamps (`bars: 2` on `chord_loop_builder`) where harmonic color sets the whole track without `V -> I` cadences: **Dorian `i7–IV`** (bright funk/electronic/hip-hop bounce), **Mixolydian `I–bVII`** (driving indie/psych rock), and dark **`i–bVI` / `i–bII`** post-hardcore/experimental tension.
15. **`u4-smooth-ii7-v7-imaj7-turnarounds`** (`6 min`) — `teaches: [ii7-v7-imaj7-turnaround]`
    - The lofi, neo-soul, and experimental hip-hop staple (`ii7 -> V7 -> Imaj7` and minor-flavored `iv7 -> bVII7/V7 -> im7`), taught strictly via **lazy-hand guide-tone drops** (just 1–2 notes slide down by 1–2 semitones per chord—zero jazz chord-scale bloat). Combines `piano_keyboard` shell transitions with `chord_loop_builder` 4-bar loops.
16. **`u4-pedal-points-and-borrowed-lifts`** (`6 min`) — `teaches: [pedal-and-borrowed-chords]`
    - Two instant songwriting upgrades: **pedal points** (holding static `1` or `5` bass under shifting upper triads `I -> IV/1 -> bVII/1` for huge electronic/post-hardcore tension) and **borrowed modal chords** (`iv` minor heartbreak in major `I–IV–iv–I`, `bVII` anthem lift, `bVI` cinematic drop) without leaving the home key.

#### unit 5 (`unit-5-groove-ear-diagnosis`): ear diagnosis & harmonic flow over grooves
17. **`u5-hearing-roots-over-grooves`** (`6 min`) — `teaches: [bass-root-groove-ear]`
    - Two-pass jam-ready ear workflow over a full syncopated drum+bass+pad loop: **Pass 1** tracks the bass scale-degree root motion (`1, 4, 5, 6, b7, b6`), **Pass 2** identifies quality/inversion (`major`, `minor`, `7`, `slash`) so the learner can find a progression fast in a live jam.
18. **`u5-turnaround-and-loop-exits`** (`6 min`) — `teaches: [harmonic-turnarounds]`
    - Diagnoses and constructs bar-4 momentum: distinguishing an **open turnaround** (`V`, `V7`, `bVII`, `iv`, `V/7` pulling cleanly back into bar 1) from a **closed landing** (`I`/`i` resting prematurely on bar 4 and flattening the loop). Feeds directly into Wave 2 `loop-to-track-arrangement` section transitions.
19. **`u5-progression-transfer-capstone`** (`7 min`) — `teaches: [progression-ear-transfer]`
    - Unseen multi-genre transfer across pop/indie, lofi/experimental hip-hop, electronic, and post-hardcore loops: diagnose harmonic flavor (`audio_ab_compare` / `multiple_choice`), rebuild 4-bar loops by ear on `chord_loop_builder` (with note-name scaffolding hidden—Roman numerals only), and voice-lead the key turnaround transition on `piano_keyboard`.

### deterministic grading architecture (zero ambiguity, clean 3-try reveal)

1. **multi-note voicings on `piano_keyboard` (`RFC-003`, aligned `matchMode`):**
   - `matchMode: 'pitch_class'` (Unit 1 quality/sus/non-C builds): compares sorted unique `midi % 12` set against target pitch classes so octave choice never unfairly fails a quality drill. On 3-try reveal, highlights one canonical `canonicalVoicing` MIDI array so the visual reveal is exact.
   - `matchMode: 'pitch_class_with_bass'` (Unit 2 slash chords & inversions when octave height is flexible): requires exact pitch-class set PLUS lowest selected key `min(midi) % 12 === targetBassPitchClass`.
   - `matchMode: 'exact_midi'` (Unit 2 lazy-hand voice leading, register-mud avoidance, Unit 3 shell/rootless voicings): compares exact sorted MIDI array (`[60, 65, 69]`). When paired with `previousVoicing` ghost markers, compiler verifies the target voicing is the unique minimal-total-semitone-motion inversion of the requested chord inside the keyboard window—making the canonical answer mathematically unique with zero constraint DSL.
2. **4-bar harmonic loops on `chord_loop_builder` (`RFC-004`):**
   - `judge: ['chord_slots']`: compares `userSlots[i] === targetSlots[i]` across all unlocked slots (`bars: 2` or `bars: 4`).
   - **ear-matching steps (`allowPlayTarget: true`):** locked drum groove + distinct bass root + distinct poly-keys voicing per chip guarantee every palette chord sounds unmistakably different on phone speakers.
   - **functional completion steps (`allowPlayTarget: false`):** always lock sufficient context (e.g., bars 1–3 locked + locked bass degree cue or explicit harmonic function prompt such as `"resolve bar 4 using the borrowed minor iv"`), so strictly 1 palette chip satisfies the prompt. Never author open-ended `"pick a cool chord"` graded prompts.
3. **Leitner review pool variations (`variation`):**
   - Randomize **transposition key** (`[-4, +5]` semitones clamped to Plomp-Levelt LILs and safe `keys` register `C3–G5`, e.g., `keys: ['C', 'D', 'Eb', 'F', 'G', 'A', 'Bb']` for major and `['Am', 'Cm', 'Dm', 'Em', 'Fm', 'Gm']` for minor), **bpm** (`±10%` within genre band), and **`keys` timbre presets** (`['epiano', 'pluck', 'organ']`, with `pad` kept as the separate backing voice family) whenever pitch height or timbre is not the fixed contrast under test. Never vary transposition on a non-C visual-shape question whose prompt names a specific black-key cluster.

---

## 3. diagnostic misconceptions & `diagnosticTag` catalog

Every `multiple_choice` wrong option, `piano_keyboard` chord error classifier, and `chord_loop_builder` slot classifier maps to a concrete snake_case `diagnosticTag`.

| `diagnosticTag` | learner misconception | units | auditory / structural cue separating right from wrong | deterministic detection / distractor hook |
| :--- | :--- | :---: | :--- | :--- |
| `confuses_major_and_minor_triad` | swaps `3` (`4+3` semitones) and `b3` (`3+4`), especially on black-key roots | U1, U5 | bright settled `3` vs darker inward `b3` against the same `1–5` shell | `1` and `5` match target, third is off by `±1` semitone |
| `confuses_sus_with_minor_or_major` | hears `sus2`/`sus4` as a minor or major triad | U1, U3 | `sus` removes `3`/`b3` completely—sounds open/unfinished rather than happy or sad | selects triad with `3`/`b3` when target has `2` or `4` (or MC distractor) |
| `confuses_sus2_and_sus4` | mixes up `1–2–5` and `1–4–5` | U1 | `sus2` (`2`) floats openly above `1`; `sus4` (`4`) rubs a whole step below `5` and pulls down to `3` | selects `2` instead of `4` (or vice versa) inside `1–5` frame |
| `white_key_shape_bias` | builds evenly spaced white keys (`skip-one-white-key`) on non-C roots like `D`, `E`, `A`, `Eb` | U1 | produces wrong quality (e.g. `D–F–A` minor instead of `D–F#–A` major) because black-key semitone step is ignored | user plays all-white triad on a non-C root needing 1+ black keys |
| `stacks_chord_in_bass_mud` | voices close-position 3rds/7ths below `C3` (`MIDI < 48`) | U1, U3 | close low intervals beat against bass harmonics and turn muddy on phone speakers | pitch classes match, but `min(midi) < 48` (below lower-interval limit) |
| `confuses_inversion_with_new_chord` | thinks re-stacking `C–E–G` -> `E–G–C` creates a different chord (`E` chord) | U2 | same 3 pitch classes blend into the same harmonic home; only top melody and bass note shift | MC distractor naming bass pitch as new root or wrong Roman numeral |
| `jumps_to_root_position` | moves entire hand to root position (`C–E–G` -> `F–A–C`) instead of holding shared tones | U2, U3, U4 | clunky parallel jump in top melody vs glued common tone (`C`) with 1–2 semitone step motion | pitch classes match target, `exact_midi` fails with `min(midi) === targetRoot` & total voice motion > minimal |
| `mistakes_bass_note_for_chord_root` | labels a slash chord or inversion solely by its bass note (e.g. calling `V/7` a `vii` chord) | U2, U5 | upper triad holds its clear `V` identity while bass steps smoothly `1 -> 7 -> 6` underneath | picks chord chip rooted on bass note instead of upper triad slash chip |
| `confuses_maj7_with_dom7` | mistakes bright `maj7` (`7`) for bluesy/pulling dominant `7` (`b7`) | U3, U4 | `maj7` shimmers peacefully (`7` is 1 semitone under octave); `dom7` contains a tense `3–b7` tritone pulling to `1` | selects `7` instead of `b7` (or vice versa) on major triad |
| `confuses_m7_with_major_triad` | hears the upper `b3–5–b7` major triad inside `m7` (e.g. `C` inside `Am7`) and ignores the minor root | U3, U5 | locked minor bass `1` anchors the chord as dark/warm `m7`, not bright major | picks relative major triad chip/option instead of `m7` |
| `confuses_add9_with_sus2` | drops the `3`/`b3` when building `add9` (`1–2–5` instead of `1–2–3–5` or `1–3–5–9`) | U3 | `add9` keeps the `3` so major/minor emotion stays crisp alongside the `2`/`9` sparkle | user omits `3`/`b3` while keeping `1, 2/9, 5` |
| `overcrowds_extension_voicing` | stacks every note (`1–3–5–7–9`) into a dense 5-note cluster instead of a 3-note shell/rootless grip | U3 | redundant `5` (or doubled bass `1`) clutters the mid band and kills voice-leading clarity | user selects `> target.length` notes containing target shell + redundant `5` or bass `1` |
| `hears_minor_loop_as_relative_major` | hears `i–bVII–bVI` as major-key `vi–V–IV` without tonic grounding on `i` | U4, U5 | bar 1 (`i`) and the bass cadence settle on minor home—relative major `I` feels bright and displaced | picks major-key Roman frame or resolves loop to `bIII` instead of `i` |
| `confuses_dorian_lift_with_natural_minor` | expects minor `iv` instead of bright major `IV` in a Dorian `i7–IV` vamp | U4 | the raised `6` inside major `IV` lifts the groove brighter than melancholic natural minor `iv` | selects `iv` chip when target vamp uses major `IV` |
| `confuses_borrowed_iv_with_key_change` | hears borrowed minor `iv` (or `bVII`) inside major as a permanent modulation | U4 | `iv` shadows `I` briefly via `b6 -> 5` half-step pull, then snaps cleanly back to major `I` home | MC distractor claiming key changed permanently or slot choice fails to return to `I` |
| `confuses_pedal_bass_with_static_chord` | thinks harmony stayed on `I` because bass held a `1` pedal while upper chords shifted | U4, U5 | bass stays stationary while upper triad pitches visibly/audibly step (`I -> IV/1 -> bVII/1`) | repeats `I` across slots when upper chords move over pedal bass |
| `closes_turnaround_early_on_tonic` | puts home chord `I`/`i` on bar 4 when an open turnaround (`V`, `V7`, `bVII`, `iv`) is needed | U2, U4, U5 | landing on `I` at bar 4 stalls momentum before bar 1 arrives; open turnaround leans forward into bar 1 | user places tonic `I`/`i` in bar 4 when target is an open turnaround chord |

---

## 4. block needs for Phase 4 (`piano_keyboard` voicing reuse + `RFC-004: chord_loop_builder`)

### shared core-block pitched audio extension (prerequisite across Wave 1)
Existing `markdown_callout`, `multiple_choice`, and `audio_ab_compare` (`src/contract/blocks.ts`) currently accept drum-only `PatternAudioSpecSchema`. Phase 4/5a must extend their audio prop to accept a unified **pitched + optional locked drum groove** spec (poly-keys/pad + mono bass + existing 7-voice drums) and extend `AudioAbFocusTagSchema` with harmonic contrast tags (`chord_quality`, `inversion`, `voice_leading`, `extension`, `progression`, `bass_movement`, `register_mud`) so every unit opens with clean sound-before-symbol listening drills.

### A. reusing `piano_keyboard` (`RFC-003`) in chord & voice-leading mode

`chords-and-progressions` must reuse the exact same `piano_keyboard` block built for `keys-scales-and-ear` (zero forked keyboard widgets), enabled via chord-mode props:

- **multi-key toggle (`selectionMode: 'pitch_set'` / chord mode, aligned with Course 2's `single_note` / `pitch_set` design):**
  - Tap toggles keys on/off; each tap plays a short single-note keys audition (`~220 ms`).
  - Displays a compact live counter badge (`2 / 3 notes` or `3 / 4 notes`) and a `clear` pill (`>= 48 px` tall) in the helper strip so learners never miscount notes or hunt to deselect 4 keys one by one.
  - Optional `lockedNotes: number[]` (pre-placed non-editable keys, e.g. `1` and `5` locked in Lesson 1 so the learner drops in `3` or `b3` only).
- **voice-leading ghost overlay (`previousVoicing?: number[]`):**
  - Renders the previous chord's keys as subtle neutral dashed outlines (`○` badge, muted slate) on the same keyboard. When a learner keeps a shared tone selected on a ghost key, it shows a subtle "pinned shared tone" ring alongside the cyan active fill—making lazy-hand minimal finger motion immediately visible!
  - Optional `playPreviousThenMine` cadence audition (plays `previousVoicing` for `0.6 s` -> learner's chord for `0.9 s`) so the learner *hears* the smoothness of the transition directly against `play target` (`previousVoicing` -> `targetVoicing`).
- **root / bass / inversion highlighting (`scaffolding` props that fade across units):**
  - `tonicHighlight: 'full' | 'dot' | 'none'` (marks key tonic `1` with an amber `◆` landmark in early lessons, fading to `dot` or `none`).
  - `labelMode: 'degrees' | 'note_names' | 'tonic_only' | 'none'` (`1, b3, 3, 4, 5, b7, 7` micro-labels on keys in early U1–U2, fading to `tonic_only` or `none` in late U2–U5 & review pools).
  - `highlightBassKey: boolean` (marks the lowest selected pitch with a small `bass` / `▼` indicator on inversion & slash-chord steps so the learner tracks bass motion cleanly).
  - `lockedBassNote?: number` (optional mono bass pitch played underneath the learner's right-hand voicing during `play mine` and `play target`—essential for U2 slash chords and U3 rootless voicings!).
- **arpeggiate-then-block playback (`playbackStyle: 'arpeggio_then_block' | 'block' | 'arpeggio'`):**
  - Default `'arpeggio_then_block'` for chord ear-matching: plays notes bottom-to-top quickly (`80 ms` stagger, gentle pluck-keys envelope) then sustains the blended block chord (`~1.0 s`). On Android phone speakers, this prevents close intervals (`m7`, `add9`, 2nd inversions) from masking psychoacoustically while still delivering the unified harmonic vibe.
  - `'block'` mode used for fast voice-leading A/B transitions and harder Unit 5 pool items.
- **keyboard window & portrait touch-target geometry (`360–411 px`, aligned with `docs/research/pitched-music-foundations.md`):**
  - Uses the unified **7-white-key `C–B` tier** at `8 px` gesture-safe inset (`344 px` @ `360` -> **`49.1 px`** white keys; `395 px` @ `411` -> **`56.4 px`** white keys, strictly clearing `>= 48 px` with zero horizontal scroll and unbroken `2+3` black-key islands) across `range: '1oct' | '2oct_stacked'`.
  - **Default for chords & inversions (`range: '2oct_stacked'`):** dual-manual `C4–B4` over `C3–B3` (`2 × 136/144 px` manuals, `562/680 px` @ `360×800` and `578/696 px` @ `411×816`, `+118 px` slack) paired with the **`20 px` continuous 24-key linear minimap** above the manuals. Every triad, inversion, `sus`, `7th`, `add9`, and lazy-hand transition across `B3 -> C4` fits simultaneously with zero octave-shift flipping, while the linear minimap preserves the unbroken left-to-right keyboard shape across the octave seam.
- **colorblind-safe key states (never red vs green alone):**
  - active user selection: cyan `#38bdf8` fill + crisp dark label + `●` dot.
  - `previousVoicing` ghost: neutral slate `#64748b` dashed outline + `○` ring.
  - correct (pass/reveal): cyan `#38bdf8` + `✓` badge.
  - missing target key (retry/reveal): amber/red `#f87171` `2 px dashed` outline + `◌` glyph.
  - extra wrong key (retry): red `#f87171` fill `#450a0a` + bold `×` glyph.
  - wrong octave / register mud (`pitch_class` matches, `exact_midi` fails): amber `#fbbf24` border + `!` badge (`too low / jump`).

### B. `RFC-004: chord_loop_builder` (4-bar harmonic slot sequencer)

#### pedagogical role
`piano_keyboard` teaches **inside-one-chord** shape and **chord-to-chord** finger motion; `chord_loop_builder` teaches **progression gravity across time**—hearing how 2-bar vamps and 4-bar progressions move over a locked drum + bass groove and resolve back to bar 1.

#### interaction model (tap-slot + tap-chip — zero drag-and-drop)
1. **Tap a bar slot (`bar 1`..`bar 4`)** to focus it (cyan ring + micro-playhead underline). Tapping an already-filled slot auditions that single chord (`~0.5 s`) immediately so the learner never waits 9 seconds just to check bar 3.
2. **Tap a palette chip** (4–6 labeled chord chips) to write that chord into the focused slot, audition it immediately, and auto-advance focus **only** to the next *empty* unlocked slot. Once all slots are filled, focus stays on the selected bar so tapping different palette chips lets the learner audition replacements smoothly without overwriting neighboring bars.
3. **Mutual-exclusion transport (`play target` | `play mine` | `hint`):** identical muscle memory to `step_sequencer_16`. Runs a locked drum groove + locked bass contour (derived from each slot's chord root/slash bass, or locked static pedal bass) + voice-led poly-keys comping across the 4 bars (~8–10 s loop at `96–115 bpm`; ~4.5 s in 2-bar vamp mode), updating live via mutable ref if the learner swaps a chip mid-loop.
4. **Fading scaffolding:**
   - `starterSlots` + `lockedSlots`: early U2 locks bars 1–2 (`🔒` badge) so the learner solves bars 3–4; mid-course locks bar 1 (`I`/`i`) only; U5 leaves all 4 slots blank.
   - `showNoteNames`: `true` in U2 (`I · C`, `vi · Am`), fades to `false` (`I`, `vi`, `IV`, `V`) in U4–U5 for pure scale-degree transfer.
   - `showBassContour`: optional read-only 4-step bass-degree strip (`1 -> 5 -> 6 -> 4` vs `? -> ? -> ? -> ?` in blind ear drills) bridging owner's bass intuition into chord ear-decoding.
   - `bars: 2 | 4`: `4` by default; `2` for Unit 4 modal 2-chord vamps (`i7–IV`, `I–bVII`).

#### portrait layout & pixel budget math (`360×800` and `411×816`)
Measured against `.lesson-body` (`120 px` outer chrome -> `680 px` height / `328 px` width at `360×800`; `696 px` height / `379 px` width at `411×816`):

| vertical slot inside `.lesson-body` (`8 px` gaps) | `360×800` (`680 px` H / `328 px` W) | `411×816` (`696 px` H / `379 px` W) | touch target / invariant check |
| :--- | :--- | :--- | :--- |
| 1. prompt (max 2 lines) + context pills (`key · bpm · locked groove`) | `56 px` H | `56 px` H | read-only upper zone |
| 2. 4-bar slot strip (`1×4` grid; `6–8 px` gaps) | `80 px` H (`77.5 px` W/slot) | `80 px` H (`88.75 px` W/slot) | `77.5×80 px` (`>= 48 px`), zero scroll |
| 3. compact bass-contour & bar-playhead strip | `44 px` H | `44 px` H | read-only visual anchor + live bar cursor |
| 4. chord palette (`2×3` max 6 chips or `2×2` 4 chips, `8 px` gaps) | `120 px` H (`104×56 px` / chip) | `120 px` H (`121×56 px` / chip) | `104×56 px` (`>= 48 px`), zero horizontal overflow |
| 5. transport + hint row (`play target` \| `play mine` \| `hint`) | `48 px` H (`124 \| 124 \| 64 px`) | `48 px` H (`142 \| 142 \| 79 px`) | `>= 64×48 px`, lower third |
| 6. status / retry / reveal banner | `44 px` H | `44 px` H | colorblind-safe icons + 1-line cue |
| 7. primary CTA (`block-primary-cta`) | `52 px` H | `52 px` H | bottom-anchored (`y >= 85%` of viewport) |
| 6 inter-slot gaps (`6 × 8 px`) | `48 px` H | `48 px` H | consistent vertical rhythm |
| **total height used** | **`492 px`** | **`492 px`** | **zero vertical overflow** |
| **remaining vertical slack** | **`+188 px`** | **`+204 px`** | room for optional 56 px voicing preview strip |

#### colorblind-safe slot & chip semantics
- **quality micro-shape on every chip & slot:** solid dot `●` = major, hollow ring `○` = minor, diamond `◆` = 7th/extension, split bar `⧄` = slash/pedal, triangle `△` = sus/power.
- **grading states:** match = cyan `#38bdf8` solid border + `✓`; wrong chord in slot = red `#f87171` solid border + `×`; empty slot on check = red `#f87171` dashed border + `◌`; revealed correction on attempt 3 = amber `#fbbf24` border + canonical chip label shown inside slot while `play target` stays playable.
- **voice-led playback engine:** every palette chip stores its canonical Roman label, bass MIDI note, and **pre-voiced mid-register MIDI chord array** (`C3–E5` safe band, already voice-led smoothly by the lesson/pool author or deterministic voice-leader helper) so `chord_loop_builder` always sounds lush and unmuddy over the locked drum+bass groove with zero runtime AI guesswork.
- **dependencies:** `none` (pure React + Web Audio poly-synth shared from Phase 5a).

---

## 5. off-phone practice bridges (1–2 lines per unit)

Crisp transfer tips designed to drop straight into lesson `markdown_callout` blocks so theory translates immediately to the owner's instruments without adding fretboard or device-menu bloat:

### unit 1 — triads, shells & tension-release
- **OP-1 / M8:** on OP-1, hold a `1–5` power chord and tap `3`, `b3`, `2`, or `4` with one finger on the mini-keys to hear instant vibe flips; on M8, test `0/+4/+7` (major) vs `0/+3/+7` (minor) vs `0/+5/+7` (`sus4`) in a chord Table.
- **synth keys:** drill the 4 triad visual shapes (`all-white`, `black-middle`, `white-middle`, `all-black`) on one octave (`C4–C5`) until your fingers recognize `D` or `Eb` major by touch without counting semitones.
- **guitar / bass:** on guitar, play a root-5th power chord and add the major `3` or `sus4` one string higher; on bass, arpeggiate `1–3–5` vs `1–b3–5` over a drum loop to hear how the 3rd defines the whole room.

### unit 2 — inversions, lazy-hand voice leading & 4-bar loops
- **OP-1 / M8:** record a 4-bar lazy-hand progression onto OP-1 Tape (or sample 3–4 voice-led chords into OP-1 Sampler / M8 sliced WAV) so single keys or tracker steps trigger smooth voicings without burning polyphony.
- **synth keys:** loop `I–V–vi–IV` holding 1-finger bass roots in your left hand while keeping your right hand pinned inside a single 6-key zone—never let your right thumb jump more than 2 keys between chords.
- **guitar / bass:** on bass, connect `I -> V/7 -> vi` by walking down one scale step (`1 -> 7 -> 6`) while a friend's synth or guitar holds the upper triad—instant forward motion without busier rhythms.

### unit 3 — vibe extensions & color voicings
- **OP-1 / M8:** program a 3-note shell (`1–3–7` or `1–b3–b7`) in an M8 chord Table or OP-1 Endless sequencer; dropping the `5` frees space for bass and drums and keeps small synth voices crisp.
- **synth keys:** play 3-note rootless voicings (`3–5–7` or `3–7–9`) in your right hand while your left hand taps only the root `1` on beat 1—the fastest way to sound lush on 2-octave mini-keys.
- **guitar / bass:** on guitar, grip 3-string shell voicings (`root` on E/A string + `3` and `7` on D/G strings, skipping the 5th); on bass, target the `7` or `b7` on beat 4 to telegraph the next chord change.

### unit 4 — progression gravity, vamps & emotional lifts
- **OP-1 / M8:** build a 2-bar Dorian `i7–IV` or Mixolydian `I–bVII` vamp on M8/OP-1, resample the 2 bars as one pad loop, then mute/filter it on bar 4 or flip one chord to borrowed `iv` for an instant B-section lift.
- **synth keys:** hold a heavy left-hand `1` pedal note for 4 straight bars while stepping right-hand triads `I -> IV/1 -> bVII/1 -> I`—huge electronic and post-hardcore tension with almost zero hand movement.
- **guitar / bass:** jam a 1-note chugging open-string pedal bass (`A` or `D`) while shifting upper power chords or double-stops above it, then drop a borrowed minor `iv` on bar 4 before slamming back to `I`.

### unit 5 — ear diagnosis & harmonic flow over grooves
- **OP-1 / M8:** load any favorite drum break or groove loop, mute melodies, and sketch 4 single-note bass roots first on Track 1 before layering 3-note lazy-hand chords on Track 2—always lock the bass before voicing.
- **synth keys:** when jumping into a friend's jam, hunt the bass root on beat 1 of each bar with one left-hand finger first, then drop a `1–5` shell on top before testing `3` vs `b3` to lock quality silently.
- **guitar / bass:** lock onto the kick-drum hits on beat 1 with the chord root on bass/low E, and use bar 4's last two beats to walk up or down into bar 1's root (`5 -> 1` or `b7 -> 1`) so the band feels the turnaround.
