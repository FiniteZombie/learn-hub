# pitched music foundations: synth architecture, tuning, psychoacoustics, and portrait keyboard ergonomics

Shared engineering and psychoacoustic specification for `learn-hub`'s Wave 1 pitched music courses (`keys-scales-and-ear`, `chords-and-progressions`, `melody-and-lead`) and Wave 2 (`loop-to-track-arrangement`). Targets Phase 4 block RFCs (`RFC-003` `piano_keyboard`, `RFC-004` `chord_loop_builder`, `RFC-005` `melodic_sequencer`) and the Phase 5a pure-Web-Audio pitched synth build.

**Locked platform invariants (non-negotiable):**
- **Notation:** 100% keyboard geometry + scale-degree numbers (`1, b3, 5, b7`) + pitched step-grids. Zero traditional sheet music (no staves, clefs, or `VexFlow`), zero interactive fretboard widgets.
- **Audio:** pure Web Audio API synthesis using only existing `AudioContextLike` primitives (`OscillatorNode`, `BiquadFilterNode`, `GainNode`, `WaveShaperNode`, `AudioBufferSourceNode`). Zero external audio files, zero new npm dependencies.
- **Grading:** strictly deterministic grading with unambiguous 3-try answer reveals. Zero real-time tap-timing judgement.
- **Portrait UX:** `360×800` (`narrow-360`) and `411×816` (`pixel-11-pro`, DPR `2.625`) CSS px, zero horizontal/vertical overflow, `>= 48 px` touch targets (`MIN_TOUCH_TARGET_PX = 47.5` in `tests/smoke/phase0.spec.ts`), bottom-third primary CTAs (`box.y >= 0.5 * viewportHeight`), lowercase UI copy.
- **Colorblind safety:** never red vs. green alone. Blue/cyan = good, red = bad, yellow/amber = warning, gray/white = neutral, always paired with shape, size, border pattern, or brightness.

---

## 1. web audio pure-synth timbre ladder & phone-speaker unmasking

### existing drum bus & headroom baseline (`src/audio/`)

All pitched voices feed the same master bus in `src/audio/transport.ts`:
- **Master chain:** `runGain` / `oneShotGain` → `masterGain` (`MASTER_HEADROOM_GAIN = 0.62`, `-4.15 dB`) → `WaveShaperNode` (`tanh(1.25 * x)`) → `ctx.destination`.
- **Linear-to-warm operating ceiling:** `tanh(1.25 * x)` stays nearly linear (`THD < 2%`) while `|x| <= 0.45` (pre-master sum `<= 0.73`). Above pre-master sum `~1.4` (`|x| >= 0.87`), saturation bends sharply toward `1.0`. Driving sustained polyphonic chords past this knee creates **intermodulation distortion (IMD)** (`f1 ± f2` sum/difference sidebands that blur 3rds and 7ths) and makes `kick` transients audibly pump sustained pads.
- **Existing 7 drum voices (`src/audio/voices.ts`) spectral bands (`x` / `X`):**
  - `kick`: sine sweep `148 → 42 Hz` (`110 ms`), `tanh(1.3x)`, LP `420 / 525 Hz`, decay `240–276 ms`, peak `0.82 * vel`.
  - `tom`: sine `240 → 132 Hz` + `-12 dB` `2×` triangle (`480 → 264 Hz`), `tanh(1.6x)`, LP `1050 / 1312 Hz`, decay `250–299 ms`, peak `0.58 * vel`.
  - `rim`: `480 Hz` tri + `1120 Hz` sine (`0.45×`) → BP `1150 / 1438 Hz` (`Q 3.5`) + `3.8 kHz` noise stick, `16–32 ms`, peak `0.46 * vel`.
  - `snare`: noise BP `1600 / 2000 Hz` (`Q 1.1`) + `195 → 118 Hz` tri body (`90 ms`), decay `160–184 ms`, peak `0.38 * vel`.
  - `clap`: 4-burst flam (`0–33 ms`), BP `2600 / 3250 Hz` (`Q 2.0`) + `4400 Hz` sheen (`0.35×`), decay `210–241 ms`, peak `0.42 * vel`.
  - `hat`: fixed HP `5800 Hz` → LP `9200 / 15500 Hz` (`6600 Hz` on `g`), `30–98 ms`, peak `0.11–0.40`.
  - `open_hat`: 6-osc square (`260 × [2.0..8.21] Hz`) → BP `8500 Hz` → fixed HP `6000 Hz` → LP `9800 / 15500 Hz`, `320–368 ms`, peak `0.36 * vel`.

### phone-speaker acoustics & missing-fundamental design

Android micro-speakers (including Pixel 11 Pro) act as acoustic highpass filters rolling off `12–18 dB/oct` below **`180–250 Hz`** with near-zero output `< 100 Hz`, while exhibiting harsh chassis/ear-canal resonances in **`2.8–4.8 kHz`**.
- **Missing fundamental (virtual pitch):** listeners hear pitch `f0` cleanly on phone speakers when coherent upper harmonics **`H2, H3, H4`** (`2f0, 3f0, 4f0`) land above `200 Hz`. A pure sine `E2` (`82.4 Hz`) vanishes on a phone speaker; a saw+triangle `E2` puts strong energy at `164.8, 247.2, 329.6 Hz` so the ear locks onto `E2` effortlessly.
- **High-register harshness cap:** raw unfiltered `sawtooth`/`square` oscillators above `C5` (`523 Hz`) dump energy into `3–5 kHz`. Every pitched voice uses a **pitch-tracked lowpass filter** (`LPF` capped at `<= 4200 Hz`) so treble never pierces and stays strictly below `hat`/`open_hat` (`>= 5800 Hz`).

### unified spectral ladder (7 drums + 4 pitched families)

| band (Hz) | drum occupant(s) | pitched occupant(s) | unmasking / carving rule |
| :--- | :--- | :--- | :--- |
| `40–150` | `kick` body (`148→42 Hz`) | `bass` fundamentals (`82–150 Hz`) | `keys` HPF `140 Hz`, `pad` HPF `180 Hz`, `lead` HPF `220 Hz`; optional `-3 dB` (`45 ms`) `bass` transient dip when `kick` shares the step |
| `150–450` | `kick` knock, `snare` body, `tom` | `bass` H2–H4 pitch band (`165–450 Hz`), lower `keys` | `bass` LPF settles to `360–750 Hz`; `keys` chords stay `>= C3` (`131 Hz`) with lowest 3rd `>= D3–E3` |
| `450–1300` | `tom` overtone, `rim` shell | `pad` warm bed (`220–1300 Hz`), `keys` core | `pad` stays `-6 to -9 dB` below foreground `keys`/`lead` with dark LPF (`1100–1350 Hz`) |
| `1300–2800` | `snare` noise (`1.6 kHz`), `clap` (`2.6 kHz`) | `keys` attack sheen (`<= 2.6 kHz`), `lead` vocal presence (`1.4–2.8 kHz`) | `keys` decays quickly from bright pluck to warm sustain (`<= 1.8 kHz`); `lead` owns `2.1 kHz` presence |
| `2800–5200` | `rim` stick (`3.8 kHz`), `clap` sheen (`4.4 kHz`) | `lead` upper harmonics (rolled off `<= 4.2 kHz`) | no pitched oscillator energy above `4.2 kHz` |
| `5800–15500` | `hat` (`>= 5.8 kHz`), `open_hat` (`>= 6.0 kHz`) | *none* | keeps hi-hat velocity contrast (`g/x/X`) 100% unmasked |

### synthesis recipes for the 4 pitched voice families

Route all pitched voices through a dedicated **`pitchedBus`** (`HPF 45 Hz` DC/sub guard → `GainNode(0.85)`) connected to `masterGain` (`0.62`). Effective pre-shaper gain is `0.527`, keeping full 4-stem + drum mixes below the IMD saturation knee.

| voice | polyphony | safe register (sweet spot) | oscillator recipe (detune) | filter topology | VCA ADSR (`A / D / S / R`) | nominal peak gain |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| **`bass`** | mono (`1`) | `E2–G3` (`F2–E3`)<br>MIDI `40–55` (hard floor `C2` `36`) | `sawtooth` (`0.55`) + `triangle` (`0.45`) at `f0` (`0 cents`) → `tanh(1.4x)` | LP `Q=1.6`, env `min(1600, max(650, 7·f0))` → `min(750, max(360, 3.5·f0))` over `90 ms` | `5 ms` / `120 ms` / `0.68` / `45 ms` (`tau=15 ms`) | `0.36 * vel` |
| **`keys`** | poly (`8`) | `C3–C6` (`C3–G5`)<br>MIDI `48–84` (`48–79`) | `triangle` (`0.70`) + `sawtooth` (`0.22`) at `f0` (`0 cents`) + `sine` at `2·f0` (`0.18`, `55 ms` exp decay tine) | bus HP `140 Hz` (`Q=0.7`) + per-voice LP `Q=0.8`, env `min(3400, 6·f0)` → `min(1800, 3.2·f0)` over `180 ms` | `6 ms` / `280 ms` / `0.45` (one-shot `0.75 s` exp) / `90 ms` (`tau=30 ms`) | `0.34 / N^0.55` |
| **`pad`** | poly (`6`) | `C3–E5` (`E3–C5`)<br>MIDI `48–76` (`52–72`) | `sawtooth` (`-5 cents`, `0.50`) + `triangle` (`+5 cents`, `0.50`) at `f0` | bus HP `180 Hz` (`Q=0.7`) → LP `1200 Hz` (`Q=0.6`) | `80 ms` / `150 ms` / `0.85` / `220 ms` (`tau=70 ms`) | `0.18 / N^0.55` |
| **`lead`** | mono (`1`) | `C4–A5` (`E4–G5`)<br>MIDI `60–81` (hard cap `C6` `84`) | `square` (`0.50`) + `sawtooth` (`0.35`) at `f0` (`0 cents`) | bus HP `220 Hz` → LP `Q=1.4`, env `min(4200, 6.5·f0)` → `min(2600, 4.2·f0)` over `70 ms` → bus peaking `+2.5 dB` @ `2100 Hz` (`Q=1.2`) | `5 ms` / `90 ms` / `0.72` / `55 ms` (`tau=18 ms`) | `0.28 * vel` |

**Optional pure-synth timbre presets (for Leitner pool variation, zero new nodes):**
- `keys` variants: `epiano` (default above), `pluck` (`D=160 ms`, `S=0.10`, brighter `2·f0` tine `0.26`), `organ` (`sine f0 0.60 + tri 2·f0 0.25 + sine 3·f0 0.12`, `S=0.85`, LP `2000 Hz`).
- `lead` variants: `square_lead` (default above), `warm_saw` (`sawtooth` only, LP `2200 Hz`, softer attack `10 ms`).

### polyphony headroom scaling, voice stealing & anti-click rules

1. **Polyphony gain scaling (`N` simultaneous voices in a chord/pad):**
   `perNoteGain = baseGain / Math.pow(Math.max(1, N), 0.55)`
   - `1 note`: `1.00×` (`keys = 0.34`, `pad = 0.18`)
   - `2 notes`: `0.68×` (`keys = 0.23`, `pad = 0.12`)
   - `3 notes`: `0.55×` (`keys = 0.186`, `pad = 0.098`)
   - `4 notes`: `0.47×` (`keys = 0.159`, `pad = 0.084`)
   - `5 notes`: `0.41×` (`keys = 0.140`, `pad = 0.074`)
   - *Why `N^-0.55`:* sits just below RMS (`N^-0.5`) so single-note ear tests remain punchy while 4–5 note `maj7`/`add9` voicings never push `masterShaper` into audible IMD.
   - *Full-mix worst-case check:* `bass` (`0.25` ducked on beat 1) + 3-note `pad` (`0.17` RMS) + `lead` (`0.28`) → `~0.41` pitched RMS (`~0.75` peak) × `0.527` = `0.395` into `tanh(1.25x)`, leaving full headroom for `kick` (`0.51`) + `hat` (`0.14`) without pumping.
2. **Lookahead-safe anti-click envelopes (matches `VoiceBank.chokeOpenHat`):**
   - Always set `vca.gain.value = 0.0001` before `setValueAtTime(0.0001, startTime)` so cancelled schedules never snap to `1.0`.
   - Minimum linear attack ramp for all pitched voices is **`>= 5 ms`** (`0.005 s`) — `1–2 ms` attacks click audibly on low-frequency sine/triangle waveforms (`1/4` cycle at `100 Hz` is `2.5 ms`).
   - Never read `.gain.value` during lookahead (`100 ms` ahead). Stop/release/steal strictly with `vca.gain.cancelScheduledValues(t)` + `vca.gain.setTargetAtTime(0.0001, t, tau)` and stop oscillators at `t + 5 * tau + 0.01` (`-43 dB` silence floor).
3. **Voice stealing & global oscillator ceiling:**
   - **Mono voices (`bass`, `lead`):** triggering a new note steals the active voice via `tau = 0.003 s` (`~15 ms` click-free choke, oscillator stop at `t + 0.02`).
   - **Poly voices (`keys` cap `8`, `pad` cap `6`):** when full, steal (1) oldest voice already in release, else (2) oldest active voice not matching the tonic bass note, using `tau = 0.003 s`.
   - **Global cap:** `<= 24` active pitched oscillators total across all families to keep Android Chrome CPU flat and GC-free.
   - **Lifecycle hook:** `VoiceBank.silenceActiveVoices(now)` must choke and clear ALL ringing pitched voices (including sustained tonic drones and live keyboard taps) on `stop()`, `visibilitychange` hidden, or `AudioContext` `interrupted`.

---

## 2. equal-temperament tuning & pitch model

### 12-tet math & canonical reference points

- **Concert reference:** `A4 = MIDI 69 = 440.00 Hz`.
- **Frequency formula:** `f(midi) = 440 * 2^((midi - 69) / 12)`.
- **Pitch class & SPN octave:** `pc = ((midi % 12) + 12) % 12` (`0 = C .. 11 = B`); `octave = Math.floor(midi / 12) - 1`.
- **Semitone / cent ratios:** `1 semitone = 2^(1/12) ≈ 1.059463` (`100 cents`); `1 cent = 2^(1/1200) ≈ 1.000578`.

| note (SPN) | MIDI | frequency (Hz) | role / acoustic boundary |
| :--- | :---: | :---: | :--- |
| `C2` | `36` | `65.41` | absolute hard floor (`bass` only; H2–H4 carry pitch) |
| `E2` | `40` | `82.41` | standard `bass` floor (matches 4-string bass open E) |
| `C3` | `48` | `130.81` | lowest allowed chord tone (`keys`/`pad` floor) |
| `E3` | `52` | `164.81` | lower interval limit (LIL) for clean minor 3rds |
| `G3` | `55` | `196.00` | upper boundary of primary `bass` pocket |
| `C4` | `60` | `261.63` | middle C; primary `lead` lower bound & LIL for M2 |
| `A4` | `69` | `440.00` | concert tuning anchor |
| `G5` | `79` | `783.99` | upper sweet spot for `keys` chords & `lead` |
| `A5` | `81` | `880.00` | primary `lead` ceiling |
| `C6` | `84` | `1046.50` | absolute hard ceiling (above `C6` pierces phone speakers) |

### canonical contract representation (`src/contract/`)

1. **Pitches in YAML:** author notes as human-readable **SPN strings** (`NoteNameSchema = /^[A-G][#b]?[2-6]$/`, e.g., `"C4"`, `"Eb3"`, `"F#4"`), NEVER raw Hz and NEVER ambiguous octave-less letters when a specific voicing is required.
   - At compile time (`scripts/compile-curriculum.ts`) and runtime synth/grading, normalize SPN → canonical **integer MIDI (`36..84`)**.
   - **Enharmonic grading safety:** because grading compares integer MIDI (`"C#4" -> 61`, `"Db4" -> 61`), enharmonic equivalents never cause false negatives.
2. **Scale degrees (universal across Courses 2–4):** canonical 12-token relative-to-major vocabulary:
   - Semitones `0..11`: `["1", "b2", "2", "b3", "3", "4", "#4" | "b5", "5", "b6", "6", "b7", "7"]`.
   - Use `"#4"` in Lydian contexts and `"b5"` in blues/diminished/Locrian contexts (both map to semitone offset `6`).
   - Upper-octave disambiguation on compact `<= 3`-char key/row badges: `"1'"`, `"2'"`, `"3'"`, `"4'"`, `"5'"`.
3. **Key + mode envelope:** represent key context explicitly as `{ tonic: PitchClassName, mode: 'major' | 'minor' | 'dorian' | 'mixolydian' | 'pentatonic_major' | 'pentatonic_minor' }` so UI labels, enharmonic spelling, and drone generation stay deterministic.

### enharmonic spelling rules by key & mode

- **One-letter-per-diatonic-degree rule:** spell every 7-note diatonic scale using each letter `A–G` once; never emit double sharps (`##`) or double flats (`bb`).
  - **Sharp Major keys:** `G` (`F#`), `D` (`F#, C#`), `A` (`F#, C#, G#`), `E` (`F#, C#, G#, D#`), `B` (`F#, C#, G#, D#, A#`).
  - **Flat Major keys:** `F` (`Bb`), `Bb` (`Bb, Eb`), `Eb` (`Bb, Eb, Ab`), `Ab` (`Bb, Eb, Ab, Db`), `Db` (`Bb, Eb, Ab, Db, Gb`).
  - **Practical jam priority:** concentrate Courses 2–4 on the 12 core jam keys (`C, G, D, A, E, F, Bb, Eb` major; `A, E, D, G, C, B, F#` minor), preferring `F#` over `Gb` when `6` accidentals appear.
- **Modal spelling:** inherit accidentals from the parent major key signature (`C natural minor` → `Eb` parent → `C D Eb F G Ab Bb`; `D dorian` → `C` parent → `D E F G A B C`; `G mixolydian` → `C` parent → `G A B C D E F`; `A dorian` → `G` parent → `A B C D E F# G`).
- **Chromatic & borrowed tones:** borrowed modal color tones (`b3, b5, b6, b7`) take flat spellings relative to tonic (`Eb, Gb, Ab, Bb` in C); raised leading tones in minor (`7`) take sharp/natural relative to key (`G#` in A minor, `B` in C minor).
- **Compact black-key labels:** display only the single active-key spelling (`Eb` in C minor, `D#` in E major) on a black key—never squeeze 5-character `D#/Eb` strings onto a `32–37 px` key cap (show dual names only in spacious callout tables or neutral unkeyed reference legends).

### phone-speaker register bounds & octave-equivalence traps

- **Forbidden zones (enforced by compiler sanity check):**
  - `< MIDI 36 (C2)`: acoustically dead on phone speakers.
  - `> MIDI 84 (C6)`: harsh `2.5–4.5 kHz` speaker resonance and ear fatigue.
- **Octave-equivalence & pitch-height vs. pitch-chroma traps:**
  - Pitch splits perceptually into **pitch height** (low-to-high register) and **pitch chroma** (note identity repeating every octave). Beginners routinely tap `C4` when hearing `C5` or confuse descending `P4` (`C4 → G3`) with ascending `P5` (`C4 → G4`) because both hit chroma `5`.
  - **Explicit grading mode contract (`matchMode`):**
    - `'exact_midi'` (default for exact voicings, voice-leading minimal-motion targets, scales, and melodies): requires exact octave match; the target MUST lie inside the visible keyboard range with the tonic drone anchored in the octave below (`C3` drone for `C4–B4` probes) so pitch height is unambiguous.
    - `'pitch_class'` (for "find the tonic/key by ear" drills over a groove/bassline, or octave-agnostic triad drills): grades `userMidi % 12 === targetMidi % 12` so a learner who hears a `G2` bass groove and taps `G3` or `G4` is rewarded rather than unfairly failed for an octave-equivalent tonic!
    - `'pitch_class_with_bass'` (for inversion & slash-chord drills): checks target pitch-class set plus exact lowest sounding pitch class so `C/E` distinguishes cleanly from `C` root position without rejecting an octave-equivalent upper voicing.

---

## 3. perceptual jnds & psychoacoustics for tonal ear training

### pitch jnd vs. categorical 12-tet errors

- Untrained frequency JND at `250–1000 Hz` is `~0.5%–1.5%` (`~9–25 cents`), far below a `100-cent` semitone (`5.95%`).
- **Implication:** learners do not miss semitones because of poor frequency acuity; they miss them due to **missing tonal-center framing**, **harmonic masking**, **chroma-vs-height confusion**, or **working-memory decay**.
- **Detune rule:** keep `keys` and `lead` strictly `0 cents` detuned on all pitch drills; cap `pad` chorus detune at `<= ±5 cents` (well inside the `~25-cent` categorical pitch-class margin).

### tonal center establishment (minimum context rules)

Never test a scale degree or functional interval "cold" without establishing the key—an isolated `E4 → G4` sounds like `1 → b3`, not `3 → 5` in C major.
- **Two approved compact context intros (`1.2–2.2 s`, fast enough for 3–7 min mobile lessons):**
  1. **Tonic drone lead-in:** sustained `pad` `1` (or soft `1+5` dyad at `-9 dB`) playing for **`>= 1.0–1.2 s`** (`2 beats` at `100 BPM`) before the target note/interval enters, continuing softly underneath.
  2. **Establishing cadence:** brisk `I–IV–V–I` or `1–5–1` harmonic anchor (**`1.6–2.2 s`**) + `0.35 s` breath before the probe note/chord.
- **Persistent audition drone:** on `piano_keyboard` ear drills, expose a toggleable **`drone`** button in the transport row so the learner hears every candidate key tap directly against the tonic center.
- **Key-change flush:** whenever consecutive steps switch tonic (e.g., `C major` → `Eb major`), `play target` always replays the new key's `1.2–1.8 s` drone/cadence intro first to clear residual tonal memory.

### melodic vs. harmonic intervals & confusion hierarchy

Two simultaneous pitches inside one **Equivalent Rectangular Bandwidth** (`ERB(f) ≈ 24.7 * (4.37 * f/1000 + 1)`; `~52 Hz` at `250 Hz`, `~79 Hz` at `500 Hz`) beat against each other (Plomp & Levelt critical-band roughness). **Always introduce intervals melodically (sequentially over a tonic drone) before testing them harmonically (simultaneously).**
- **Melodic playback timing:** note 1 `0.45–0.55 s` → `0.05 s` gap → note 2 `0.65–0.80 s`.
- **Rolled-chord scaffold:** early triad/7th ear drills may use a `60 ms` upward strum (`0, 60, 120 ms`) to separate chord tones on mono phone speakers before fading to `0 ms` simultaneous block chords.

| tier | degree(s) / interval(s) | primary perceptual cue | top beginner confusion (`diagnosticTag` seed) |
| :-: | :--- | :--- | :--- |
| **1** | `1` (unison), `1'` (8ve), `5` (P5), `b2`/`2` (m2/M2) | rest/home stability (`1, 5`), strong half-step pull (`b2`) vs whole-step walk (`2`) | `octave_height_confusion` (`1` vs `1'`), `semitone_vs_whole_tone_confusion` |
| **2** | `b3` (m3) vs `3` (M3); `4` (P4) vs `5` (P5) | bright/open (`3`) vs dark/moody (`b3`); `4` pulls down to `3`/`b3`, `5` rests stably | **`p4_vs_p5_inversion_confusion`** (#1 interval trap); `major_vs_minor_third_swap` |
| **3** | `#4/b5` (tritone), `b7` vs `7`, `b6` vs `6` | restless peak tension (`#4/b5`); leading-tone pull into `1'` (`7`) vs bluesy whole-step (`b7`); half-step pull down to `5` (`b6`) vs Dorian lift (`6`) | **`m6_vs_M6_or_b7_confusion`** (#2 trap); `b7_vs_maj7_leading_tone_missed` |

### chord-quality & inversion discriminability (lower interval limits)

Close-spaced chord tones placed too low collapse into the same critical band and turn muddy on mono phone speakers. Enforce these **Lower Interval Limits (LIL)** for `keys` and `pad` voicings:

| interval in voicing | semitones | lowest allowed bottom note (`keys`/`pad`) | rationale |
| :--- | :---: | :--- | :--- |
| minor 2nd (`m2`) | `1` | **`E4` (MIDI 64)** | below `E4`, beating smears into percussive buzz |
| major 2nd (`M2`) | `2` | **`C4` (MIDI 60)** | keeps `sus2` and close `add9` clusters clear |
| minor 3rd (`m3`) | `3` | **`E3` (MIDI 52)** *(hard floor `D3` `50`)* | below `C3`, `b3` vs `3` collapses on phone speakers |
| major 3rd (`M3`) | `4` | **`D3` (MIDI 50)** *(hard floor `C3` `48`)* | muddy critical-band overlap below `C3` |
| perfect 4th / tritone | `5`–`6` | **`C3` (MIDI 48)** | clean open/tense clarity from `C3` up |
| perfect 5th (`P5`) | `7` | **`G2` (MIDI 43)** | power chords remain crisp down to `G2–A2` |
| octave (`P8`) | `12` | **`E2` (MIDI 40)** | bass + lower chord root separation |

- **Chord-voicing authoring rule:** keep every close-position `keys`/`pad` triad and 7th chord inside **`C3–G5` (MIDI `48–79`)**, preferred sweet spot **`E3–E5` (`52–76`)**. When layering `bass` underneath, place `bass` in `E2–E3` (`40–52`) and chords `>= E3` (`52`), maintaining `>= P5` separation between bass root and the lowest chord 3rd.
- **Inversion perception rule:** on mono phone speakers, isolated cold inversions (`C/E` alone) are ambiguous; learners hear inversions clearly through **stepwise bass lines** (`C → G/B → Am`) and **smooth voice-leading retention** (common tones holding still vs. jumpy root-position leaps). Always teach and test inversions inside **2-chord or 4-chord motion**, never as isolated flashcards.
- **Chord-quality difficulty ladder:** (1) Major vs. Minor triad → (2) Triad vs. `sus4`/`sus2` (with resolution) → (3) Triad vs. `maj7`/`m7` → (4) `maj7` vs. `7` (dominant) vs. `m7` → (5) Diminished (`dim`) in functional cadence context.

### leitner review pool `variation` bounds

Vary non-tested surface dimensions in `pools/<conceptId>.yaml` so spaced reviews test functional hearing rather than absolute pitch or fixed button coordinates:
- **Transposition (`keys` allowlist or `transposeSemitones`):**
  - Functional ear drills (degrees, intervals, chord qualities, progressions): randomize across `3–5` keys within `[-4, +5]` semitones, clamping every generated note inside `[LIL floor, A5]` and inside the active keyboard viewport.
  - **Hard guardrail:** NEVER transpose items testing a named key's visual keyboard landmarks (e.g., black-key tentpoles in `G major` or `Eb minor`).
- **Timbre (`voices` allowlist):** keep default `keys: ['epiano']` in Unit 1 initial lessons; rotate `['epiano', 'pluck', 'organ']` (and `lead: ['square_lead', 'warm_saw']`) in Unit 2+ review pools.
- **Tempo (`bpm` range):** `±10–15%` (e.g., `[82, 108] BPM`) for groove-backed chord loops and melodic steps; cap 16th-note melodic loops at `<= 118 BPM` so pitch contours stay legible.
- **Register (`octaveShift`):** allowed (`0` or `+1` inside `C3–G5`) only on `pitch_class` or chord-quality drills, never on voice-leading or exact-register drills.

---

## 4. portrait touch-keyboard ergonomics (`360–411 px`)

### viewport budget baseline (`src/app/styles.css` & `tests/smoke/phase0.spec.ts`)

- **Outer chrome:** `16 px` top padding + `48 px` `.lesson-topbar` + `16 px` gap + `8 px` `.lesson-progress-bar` + `16 px` gap + `16 px` bottom padding = **`120 px`**.
- **Available `.lesson-body` height:** **`680 px`** at `360×800`; **`696 px`** at `411×816` (`100dvh` + `env(safe-area-inset-*)`).
- **Usable width:**
  - Standard `.screen` padded (`16 px` each side): **`328 px`** at `360 px`; **`379 px`** at `411 px`.
  - Wide keyboard container (`margin-inline: -8px`, leaving **`8 px` side margin** to avoid Android edge-back gesture triggers while staying strictly `scrollWidth <= innerWidth`): **`344 px`** at `360 px`; **`395 px`** at `411 px`.

### horizontal white-key geometry math (single-row feasibility)

| single-row span | white keys | `328 px` (`360` std) | `344 px` (`360` `8px` inset) | `379 px` (`411` std) | `395 px` (`411` `8px` inset) | `>= 48 px` target verdict |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **1 octave (`C–B`, 12 keys)** | **7** | `46.9 px` | **`49.1 px`** | **`54.1 px`** | **`56.4 px`** | **PASSES (`49.1–56.4 px`)** at `8 px` inset |
| **1 oct + top `1'` (`C–C'`, 13 keys)** | **8** | `41.0 px` | `43.0 px` | `47.4 px` | `49.4 px` | fails at `360 px` (`43.0 px`) |
| **1.4 oct (`C–F'`, 18 keys)** | **11** | `29.8 px` | `31.3 px` | `34.5 px` | `35.9 px` | **FAILS** (black keys `~20 px`, unusable) |
| **1.5 oct (`C–G'`, 20 keys)** | **12** | `27.3 px` | `28.7 px` | `31.6 px` | `32.9 px` | **FAILS** (black keys `~18 px`, unusable) |
| **2 oct (`C–B'`, 24 keys)** | **14** | `23.4 px` | `24.6 px` | `27.1 px` | `28.2 px` | **FAILS** (unplayable on portrait phone) |

**Geometric conclusion:** squeezing `1.5–2` octaves into a single horizontal row on `360–411 px` breaks `>= 48 px` touch targets by `35–45%` and collapses black keys to `18–23 px`. Conversely, a single `1-octave` horizontal row with octave-shift/pan buttons hides chord extensions (`C4–E4–G4–B4`, `G3–B3–D4`) and breaks non-C scales (`G3–G4`, `D4–D5`) across the `B → C` boundary.

### recommendation: unified 7-white-key `C–B` octave tier (`1oct` + `2oct_stacked`)

Use the **exact same 7-white-key `C–B` keyboard geometry (`49.1 px` @ `360`, `56.4 px` @ `411`)** in two clean modes controlled by one schema prop (`range: '1oct' | '2oct_stacked'`):
1. **`1oct` (single tier, `12` keys `C4–B4` or `C3–B3`):** used for early `keys-scales-and-ear` Unit 1 C-anchored single-note/interval drills (`180 px` tall, extra-generous thumb pads).
2. **`2oct_stacked` (dual-manual stacked, `24` keys `C3–B4` or `C4–B5` — default for non-C keys, scales crossing `C`, and all `chords-and-progressions` voicings/inversions):**
   - **Orientation:** **Upper manual = higher octave (`C4–B4`), Lower manual = lower octave (`C3–B3`)**, matching human pitch-height intuition (up = higher), dual-manual organs, and `melodic_sequencer` piano-roll rows.
   - **Continuous linear octave minimap (`20 px` read-only strip above keys):** shows a slim 24-slot left-to-right keyboard silhouette highlighting active/tonic notes so learners always see the unbroken linear spacing across `B3 → C4` while tapping full-width `49–56 px` keys below.
   - **Zero horizontal scroll, zero octave-page flips:** every major/minor/modal scale in all 12 keys (`1 → 1'`) and every 3–5 note triad/7th/inversion voicing is 100% visible simultaneously, while preserving unbroken **2-black (`C–E`) / 3-black (`F–B`) tentpole silhouettes** on every tier!

### exact key & black-key pixel math (fat-finger proof)

Using `W = 49.14 px` (`344 / 7` at `360 px`) and `W = 56.43 px` (`395 / 7` at `411 px`):
- **Asymmetric real-piano black-key centers** (fraction of `W` from left edge of `[0, 7W]`):
  - `C#/Db = 0.92·W`, `D#/Eb = 2.08·W` → center-to-center spacing **`1.16·W`** (`57.0 px` @ `360`, `65.5 px` @ `411`).
  - `F#/Gb = 3.90·W`, `G#/Ab = 5.00·W`, `A#/Bb = 6.10·W` → center-to-center spacing **`1.10·W`** (`54.1 px` @ `360`, `62.1 px` @ `411`).
- **Black-key dimensions:**
  - Visual cap width: **`0.66·W`** (`32.4 px` @ `360`, `37.2 px` @ `411`) — leaves `21.7–24.6 px` clear channel between adjacent black keys so inner white keys (`D, G, A`) stay legible.
  - Invisible hit-slop expansion (`::before` or padded hit area, non-overlapping): `±5 px` horizontal → effective touch width **`42.4 px` @ `360`, `47.2 px` @ `411`** while keeping **`>= 11.7 px` dead-zone separation** between neighboring black keys!
  - Height: **`55%` of tier height** → **`75 px`** in `2oct_stacked` (`136 px` tier) and **`99 px`** in `1oct` (`180 px` tier) — clears `MIN_TOUCH_TARGET_PX = 47.5` with `>= 27 px` margin.
- **Unobstructed lower white-key thumb pad (below black-key bottom edge):**
  - `2oct_stacked`: **`49.1 × 61 px`** at `360 px`; **`56.4 × 65 px`** at `411 px` (100% unobstructed `>= 48×48 px` pad on every white key!).
  - `1oct`: **`49.1 × 81 px`** at `360 px`; **`56.4 × 81 px`** at `411 px`.

### interaction modes: single-note vs. multi-note voicing

- **`selectionMode: 'single_note'` (`keys-scales-and-ear` ear/degree/landmark drills):** tapping any key immediately plays that note (`keys` one-shot) and moves the active selection directly to it (tapping the already-selected key re-auditions without deselecting; zero extra toggle friction).
- **`selectionMode: 'pitch_set'` (`chords-and-progressions` triads/7ths/inversions, multi-note scale builds):** tapping toggles a key ON/OFF (auditioning the pitch on tap-on; soft damped tick on tap-off), optionally enforcing `maxSelected` (e.g., `4` for 7th chords) and optional read-only `previousVoicing` ghost markers (hollow slate outline + small dot) for voice-leading drills. Tapping **`play mine`** auditions all selected notes according to `playbackStyle: 'arpeggio' | 'block' | 'arpeggio_then_block'`; **`clear`** resets all non-locked selections in one tap.
- **Android Chrome touch guards (mandatory on keyboard container and every key button):**
  `onContextMenu={(e) => e.preventDefault()}`, `touch-action: manipulation`, `user-select: none`, `-webkit-user-select: none`, `-webkit-touch-callout: none`, `overscroll-behavior-y: contain`; commit selection on pointer-up only if pointer drift `<= 12 px`.

### vertical pixel budget (`2oct_stacked` worst case, `360×800` & `411×816`)

| vertical slot inside `.lesson-body` (`8 px` inter-slot gaps) | `360×800` (`680 px`) | `411×816` (`696 px`) | ergonomics / rule |
| :--- | :---: | :---: | :--- |
| 1. prompt (max 2 lines) + key/mode pill (`C minor · drone`) | `52 px` | `52 px` | read-only upper zone |
| 2. 2-oct linear minimap (`20 px`) + selected note/degree readout (`24 px`) | `44 px` | `44 px` | read-only; shows `C3──B4` bridge |
| 3. `2oct_stacked` keyboard (`2 × 136 px` + `10 px` rail gap; `2 × 144 px` @ `411`) | `282 px` | `298 px` | `49–56 px` white keys; `75–79 px` black keys |
| 4. transport row (`play target` \| `play mine` \| `drone` \| `hint`/`clear`) | `48 px` | `48 px` | `>= 48 px` tall, lower third |
| 5. feedback / retry banner (idle `20 px`, active retry/reveal `44 px`) | `44 px` | `44 px` | hint sheet overlays minimap if opened |
| 6. primary CTA (`data-testid="block-primary-cta"`, `check` / `continue`) | `52 px` | `52 px` | bottom-anchored (`>= 48 px`) |
| 5 inter-slot gaps (`5 × 8 px`) | `40 px` | `40 px` | consistent flex column spacing |
| **total used inside `.lesson-body`** | **`562 px`** | **`578 px`** | **zero vertical overflow** |
| **remaining vertical slack** | **`+118 px`** | **`+118 px`** | absorbs DPR/font variance & light/dark borders |
| **`block-primary-cta` top `y` coordinate** | **`728 px`** (`91.0%`) | **`744 px`** (`91.2%`) | passes smoke `y >= 0.5·H` & bottom third |

*(Transport row width check at `360 px` / `328 px` usable with `3 × 6 px` gaps = `310 px`: `play target` `96 px` + `play mine` `88 px` + `drone` `68 px` + `hint` `58 px` = `310 px`, all `>= 58×48 px`! In `pitch_set` mode without `drone`, swap `drone` → `clear` `68 px`, or pair `play target` `106` + `play mine` `106` + `clear` `50` + `hint` `48` = `310 px`.)*

### colorblind-safe key state encoding (token-only CSS variables)

All states use `src/app/styles.css` theme tokens (never inline hex literals below `.celebration-overlay`) and pair color with shape/glyph/border/luminance so every state reads identically under deuteranopia, protanopia, and grayscale:

| key state | semantic token (dark OLED) | visual pairing (shape / border / badge) |
| :--- | :--- | :--- |
| **white key (idle)** | cool light slate (`#e2e8f0`, border `#0f172a`) | high luminance cap; subtle bottom-aligned label when hints enabled |
| **black key (idle)** | obsidian (`#0b0f19`, bevel `#2a3142`) | low luminance raised cap (`z-index: 2`), `55%` height |
| **tonic landmark (`1`, unselected)** | `--warn` (`#ffd13b`) | solid **diamond `◆`** badge + `3 px` bottom amber bar + `1` micro-label |
| **locked anchor note** | `--surface-elevated` / `--border-strong` | `2 px solid` muted border + `🔒` badge; non-tappable, plays in `play mine` |
| **active user selection** | `--good` (`#00e5ff`, ink `--good-ink` `#00131a`) | full cyan cap fill + `#bff9ff` inner glow + **`●`** dot (keeps `◆` if tonic) + `2 px` pressed offset |
| **correct match (pass/reveal)** | `--good` (`#00e5ff`, border `--good-border-soft`) | solid `2 px` cyan border + **`✓`** corner badge |
| **extra / wrong key** | `--bad` (`#ff5c72`, fill `--bad-bg-solid` `#2f0812`) | solid `2 px` red border + bold **`×`** glyph + diagonal `45°` hatch stripes |
| **missing target key (retry/reveal)** | `--warn` (`#ffd13b`) on reveal / `--bad` on retry | **`2 px dashed`** outline + hollow dashed **`◌`** glyph + revealed degree/note label |
| **playhead / audition pulse** | `--playhead-ring` (`#f8fafc`) | `2 px` bright white outer glow ring toggled via DOM class outside React |

### cross-block ergonomics handoff (`RFC-004` & `RFC-005`)

- **`RFC-004` (`chord_loop_builder`):** 4-bar harmonic slot strip uses a `1×4` (`77.5 px` @ `360`, `90.25 px` @ `411`) or `2×2` (`160×56 px`) chord-slot selector paired with `>= 48 px` chord-palette pills (`I, ii, IV, V, vi, bVII`), reusing `bass` + `keys`/`pad` + drums on the shared `AudioEngine` lookahead scheduler (`4` bars = `64` steps, looping seamlessly).
- **`RFC-005` (`melodic_sequencer`):** never render 12–24 chromatic rows or 8+ side-by-side step columns on `360×800`; compress pitch rows to **`2–6` scale-filtered rows (`MAX_PITCH_ROWS = 6`)** labeled by degree (`1, b3, 4, 5, b7, 1'`) × **`4` editable step columns per page** (`2` half-bar pages `beats 1–2 | beats 3–4` for `8th`; `4` beat pages `beat 1..4` for `16th`, yielding **`66.5 × 48 px`** at `360×800` and **`79.25 × 51 px`** at `411×816`) alongside Bar 1 (read-only call) → Bar 2 (editable response) playback.
