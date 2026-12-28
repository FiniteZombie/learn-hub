# drum sequencing: drills, audio synthesis, and block needs

Engineering translation of the fundamentals-first drum sequencing curriculum into `learn-hub` constraints: portrait Pixel 11 Pro (`411×816` CSS px, DPR `2.625`) and narrow (`360×800` CSS px) zero-overflow layouts, `>=48 px` (`47.5 px` smoke threshold) touch targets, bottom-third primary CTAs (`box.y >= 0.5 * viewportHeight`), colorblind-safe states (blue/cyan = good, red = bad, yellow/amber = warning, gray/white = neutral + shape/size/brightness; never red vs. green alone), lowercase UI labels, pure Web Audio API synthesis (`<=7` total voices, `<=4` active tracks per step, zero external samples or new npm dependencies), and strictly deterministic grading with unambiguous 3-try answer reveals.

**Explicit out-of-scope mechanics (never shipped in `learn-hub`):**
- Real-time tap-timing or live performance judgement (protects grading from Bluetooth/Android audio latency).
- DAW per-hit micro-timing nudges (quantized 16-step `X`/`x`/`g`/`.` grid + global 16th-note swing only).
- Acoustic sample packs or npm packages outside `.github/dependency-allowlist.json`.
- Open-ended rule/constraint grading DSLs (e.g., "fill has >=3 hits on beat 4"), which reject valid musical fills and break deterministic 3-try reveals.

---

## (a) reference-clip grid transcription on `step_sequencer_16` (RFC-001)

`step_sequencer_16` teaches Stage 2 ear-to-grid transcription, partial groove completion, dynamic velocity hierarchy, and 2-bar call-and-response variations. It is strictly a hit-and-velocity grid block: **BPM and swing are always locked** (zero BPM sliders, zero swing sliders, and zero tempo/swing inputs on this screen).

### locked-feel `play target` vs. `play mine` UX

- **Read-only feel strip:** displays locked tempo and swing as compact non-interactive pills directly under the prompt (e.g., `92 bpm · straight` or `88 bpm · swing 58%`). Learners know the feel is already set and focus 100% of working memory on track placement and velocity.
- **Mutual-exclusion transport:** tapping `play target` immediately stops `play mine` (and vice versa) via `stopPatternAudio()` and re-anchors lookahead scheduling to `ctx.currentTime + 0.03`. The active button switches label and border to cyan (`■ stop target` / `■ stop mine`) so back-to-back A/B ear checking takes one thumb tap.
- **Continuous audition during edits:** editing cells while `play mine` runs updates a mutable pattern ref read `100 ms` ahead by the scheduler, so changes take effect on the next pass without restarting the loop.

### fading scaffolding modes (same block, deterministic props)

1. **Locked-track / partial completion (early Units 1–2):** `starterTracks` pre-fills anchor layers (e.g., `kick` and `hat`) and `lockedTracks` marks them read-only (`🔒` badge on their track tab; overview still shows them and `play mine` plays them for groove context). The learner edits only 1–2 unlocked tracks (e.g., placing `snare` backbeats or ghost notes).
2. **Partial single/multi-track repair:** `starterTracks` pre-fills beat 1/2/4 anchors on an editable track; learner adds syncopated hits or shifts wrong hits to match `play target`.
3. **Blank reference-clip transcription (Units 2–4 capstones):** all active tracks (`<=4`) start empty (`....|....|....|....`), and the learner transcribes the full heard groove from `play target`.

### deterministic grading modes and 3-try reveal

- `judge: ['hits']`: compares presence only (`userToken !== '.'` vs. `targetToken !== '.'`) across all non-locked tracks. Any `X`, `x`, or `g` counts as a hit; velocity differences do not penalize early hit-placement drills.
- `judge: ['hits', 'velocity']`: compares exact token equality (`X`, `x`, `g`, `.`) across all non-locked tracks. Compiler enforces that any `velocity`-judged target contains at least two distinct non-rest velocity tokens on editable tracks.
- **Uniform result:** emits `{ passed, attempts, diagnosticTag? }`. On failure, computes `diagnosticTag` deterministically from the first matching error pattern (e.g., `backbeat_on_1_and_3`, `ghost_as_full_hit`, `shift_off_by_one_16th`, or fallback `sequencer_hit_mismatch` / `sequencer_velocity_mismatch`).
- **3-try reveal rule:**
  - Attempts 1–2 (`retry` phase): marks wrong cells on the focused 4×4 grid, adds a red `×` / amber `!` indicator badge to any *unfocused* track tab that still contains errors (so learners never hunt blindly across 4 tracks), and displays a 1-line summary in the feedback slot (e.g., `× 1 missing, 1 extra on kick (2 tries left)`).
  - Attempt 3 failed (`revealed` phase): locks the grid, overlays exact target tokens on every track, highlights missing/corrected cells in amber/cyan, keeps `play target` active so the learner hears the revealed answer, changes `block-primary-cta` to `continue` (amber warning tone), and records `{ passed: false, attempts: 3, diagnosticTag }`.

### colorblind-safe states and Android Chrome touch mechanics

All velocity tokens and grading states pair color with shape, size, fill, and iconography (never red vs. green):

| state | token / condition | color (hex) | shape / size / icon |
| --- | --- | --- | --- |
| accent | `X` | cyan `#38bdf8`, ring `#e0f2fe` | `18×18 px` rounded square (`4 px` radius), solid bright fill + `▲` mark |
| normal hit | `x` | sky `#0ea5e9`, rim `#7dd3fc` | `13×13 px` filled circle |
| ghost | `g` | light slate `#cbd5e1` | `10×10 px` hollow ring (`2 px` border, transparent fill) + `g` micro-label |
| rest | `.` | muted slate `#475569` | `4×4 px` dim center dot |
| correct (pass/reveal) | exact match | cyan `#38bdf8`, fill `#082f49` | `2 px solid` border + `✓` corner badge |
| missing hit | user `.`, target hit | red `#f87171` | `2 px dashed` outline + hollow dashed `◌` center glyph |
| extra hit | user hit, target `.` | red `#f87171`, fill `#450a0a` | `2 px solid` border + bold `×` glyph |
| wrong velocity | hit matches, token differs (`judge` has `velocity`) | amber `#fbbf24`, fill `#451a03` | `2 px solid` border + `!` corner badge |
| playhead active | current audio step | white `#f8fafc` | `2 px` outer glow ring toggled via DOM class outside React |

**Tap vs. long-press velocity picker on Android Chrome:**
- **Quick tap (`<350 ms`):** toggles `.` ↔ `x` (normal hit).
- **Long-press (`>=350 ms`, cancelled if pointer drifts `>12 px`):** triggers optional `navigator.vibrate?.(20)` and opens a floating 4-button discrete velocity popover (`X` accent | `x` hit | `g` ghost | `.` off). Each option is `48×48 px` (`4 × 48 + 3 × 6 + 16 padding = 226 px` wide, clamped horizontally inside `[16 px, viewportWidth - 16 px]`, anchored above the pressed row—or below row 0—so the thumb never obscures it). Discrete 4-token buttons avoid fragile 0–127 drag sliders on small screens.
- When `judge` does not include `'velocity'`, long-press either stays disabled or sets normal `x` with a passive legend (`tap to toggle hits`) so beginners cannot accidentally fail or confuse ghost tokens before Unit 2.
- **Required Android Chrome guards on grid container and cells:** `onContextMenu={(e) => e.preventDefault()}`, `touch-action: manipulation`, `user-select: none`, `-webkit-user-select: none`, `-webkit-touch-callout: none`, `overscroll-behavior-y: contain`.

### portrait pixel budget math (`411×816` and `360×800`)

Measured directly against the existing `.screen` lesson shell (`src/app/App.tsx`, `src/app/styles.css`):
- Outer chrome outside `.lesson-body`: `16 px` top padding + `48 px` `.lesson-topbar` + `16 px` gap + `8 px` `.lesson-progress-bar` + `16 px` gap + `16 px` bottom padding = **`120 px`**.
- Available `.lesson-body` height: **`696 px`** at `411×816`; **`680 px`** at `360×800` (with `100dvh` and `env(safe-area-inset-*)`).
- Available content width (with `16 px` left/right screen padding): **`379 px`** at `411 px`; **`328 px`** at `360 px`.

**Why rectangular cells, never square `88×88 px` cells:** A square 4×4 grid at `411 px` (`4 × 88.75 + 24 = 379 px` tall) plus 4-track overview, track tabs, prompt, transport, feedback banner, and CTA exceeds `680–696 px` and forces vertical scroll. Clamping cell height to `clamp(54px, 7.2dvh, 60px)` keeps every cell well above `48 px` (`MIN_TOUCH_TARGET_PX = 47.5`) while guaranteeing zero vertical overflow in the worst-case state (4 active tracks + 2-bar phase strip + 2-line prompt + active error banner).

#### horizontal width budget (zero horizontal overflow)

| component | `360×800` (`328 px` usable) | `411×816` (`379 px` usable) | notes |
| --- | --- | --- | --- |
| 4×4 grid cells (`3 × 8 px` col gaps) | `(328 - 24) / 4 = 76.0 px` | `(379 - 24) / 4 = 88.75 px` | beat numbers `1`–`4` sit as inline micro-badges in col-0 cells |
| `1×4` track focus selector (`3 × 6 px` gaps) | `(328 - 18) / 4 = 77.5 px` | `(379 - 18) / 4 = 90.25 px` | short labels (`kick`, `snare`, `hat`, `o-hat`, `clap`, `rim`, `tom`) |
| transport + hint row (`2 × 8 px` gaps) | `124 + 124 + 64 = 312 px` (`+16` gaps = `328 px`) | `142 + 142 + 79 = 363 px` (`+16` gaps = `379 px`) | `play target` \| `play mine` \| `hint` (all `>=64×48 px`) |
| long-press velocity popover (floating) | `226 px` (`<=328 px`) | `226 px` (`<=379 px`) | `4 × 48 px` buttons + `3 × 6 px` gaps + `16 px` padding |

#### vertical height budget (worst case: 4 tracks + 2-bar mode + 2-line prompt + active feedback banner)

| vertical slot inside `.lesson-body` (`8 px` inter-slot gap) | `360×800` (`680 px` budget) | `411×816` (`696 px` budget) | touch target / rule |
| --- | --- | --- | --- |
| 1. prompt (max 2 lines) + locked BPM/swing chips | `56 px` | `56 px` | read-only top zone |
| 2. compact 4-track overview + 2-bar phase strip | `88 px` (`72 px` in 1-bar) | `88 px` (`72 px` in 1-bar) | read-only (`4 × 12 px` mini-lanes + `16 px` bar strip) |
| 3. `1×4` track focus selector | `48 px` | `48 px` | `48 px` height (`>=47.5 px`), non-stacked |
| 4. 4×4 grid (`16 px` `1 e & a` header + `4 px` + `4` rows + `3 × 6 px` gaps) | `262 px` (`56 px` cells) | `278 px` (`60 px` cells) | cells `56–60 px` tall (`>=47.5 px`) |
| 5. transport + hint row (`play target` \| `play mine` \| `hint`) | `48 px` | `48 px` | `48 px` height, sits in lower third |
| 6. status / feedback banner (idle `20 px`, active retry/reveal `44 px`) | `44 px` | `44 px` | hint drawer overlays overview if opened |
| 7. primary CTA (`data-testid="block-primary-cta"`) | `52 px` | `52 px` | `52 px` height (`>=47.5 px`), bottom-anchored |
| 6 inter-slot gaps (`6 × 8 px`) | `48 px` | `48 px` | consistent flex column spacing |
| **total used inside `.lesson-body`** | **`646 px`** | **`662 px`** | **zero vertical overflow** |
| **remaining vertical slack** | **`+34 px`** | **`+34 px`** | absorbs font/DPR variance cleanly |
| **`block-primary-cta` top `y` coordinate** | **`728 px`** (`91.0%` of `800`) | **`744 px`** (`91.2%` of `816`) | passes smoke `y >= 0.5 * H` (`400`/`408`) & bottom third (`>=533`/`544`) |

---

## (b) non-real-time BPM (including half-time/double-time) & swing ear-estimation *outside* `step_sequencer_16`

Stage 1 ear-to-grid transcription locks tempo framing and swing feel *before* the learner ever touches the 4×4 step grid. Separating feel estimation from `step_sequencer_16` keeps grid drills single-dimension and prevents slider clutter on `360×800`.

### psychoacoustic JND thresholds and option spacing rules

1. **Tempo JND (Weber's Law):** Empirical 2AFC rhythm perception studies show untrained beginners have a tempo just-noticeable difference of **~6%–9%** (vs. 2%–4% in trained musicians), and thresholds widen further inside multi-voice grooves compared to bare clicks:
   - At `80 BPM`: 6–8% ≈ `5–6.5 BPM`
   - At `120 BPM`: 6–8% ≈ `7–10 BPM`
   - At `160 BPM`: 6–8% ≈ `10–13 BPM`
   - **Authoring rule:** Space `multiple_choice` / `audio_ab_compare` tempo distractors by **`>=12–15%`** (`>=12–18 BPM`) in early lessons and **`>=10%`** in review pools. Never test `92` vs. `96 BPM`.
2. **Tempo octave errors (half-time vs. double-time framing):** Human tactus perception resonates around **`~120 BPM`** (comfort band `90–140 BPM`; Van Noorden & Moelants; McKinney & Moelants 2006). At slow (`65–80 BPM`) or fast (`140–175 BPM`) tempos, listeners routinely lock onto `2×` or `0.5×` the notated pulse unless anchored by **backbeat placement on the 16-step grid**:
   - *Standard backbeat:* snare on beats 2 & 4 (`....|X...|....|X...`).
   - *Half-time feel:* snare on beat 3 only (`....|....|X...|....`) at `140–170 BPM` (sounds like `70–85 BPM` head-nod, but 16th-note hats/fills move twice as fast).
   - *Double-time / D-beat / skank feel:* snare on every `&` (`..X.|..X.|..X.|..X.`) at `95–115 BPM` (feels like `190–230 BPM` punk drive).
   - **Authoring rule:** Half-time/double-time items always hold perceived snare spacing constant or explicitly show/name the grid framing so the learner learns *why* `70 BPM` standard vs. `140 BPM` half-time diverge on a 16-step sequencer.
3. **16th-note swing JND (exact `src/engine/synth.ts` mapping):**
   In `src/engine/synth.ts`, odd 16th steps are delayed by `swing * (stepSec / 3)`, which maps `swing ∈ [0, 1]` linearly to classic MPC percentage (`mpcPct = 50 + swing * 16.67`):

   | `swing` prop | MPC swing % | 16th delay at `90 BPM` (`stepSec = 166.7 ms`) | perceptual category |
   | --- | --- | --- | --- |
   | `0.00` | `50.0%` | `0 ms` | straight 16ths (punk, electro, straight funk) |
   | `0.25` | `54.2%` | `13.9 ms` | subtle pocket (near beginner JND floor in full grooves) |
   | `0.50` | `58.3%` | `27.8 ms` | classic boom-bap / lofi pocket (clearly distinct from straight) |
   | `0.75` | `62.5%` | `41.7 ms` | heavy swing |
   | `0.95–1.00` | `65.8–66.7%` | `52.8–55.6 ms` | full 2:1 triplet shuffle |

   Because beginners categorize swing coarsely (Friberg & Sundberg; Butterfield; naturalistic groove JND studies) and miss shifts under `~10–15 ms` in multi-voice grooves, **minimum swing separation for A/B and multiple-choice items is `>=0.35` swing units (`~6%` MPC, e.g., `0.00` vs. `0.50` vs. `0.95`)**.

### side-by-side comparison: existing blocks vs. dedicated `feel_matcher` RFC

| criterion | Option A: existing `audio_ab_compare` + `multiple_choice` | Option B: dedicated `feel_matcher` block (RFC-002) |
| --- | --- | --- |
| **pedagogical fit** | Excels at categorical recognition: straight vs. swung (`audio_ab_compare`), BPM band identification (`85` / `115` / `145 bpm`), and half-time vs. standard grid diagnosis (`multiple_choice` with `patternPreview`). | Adds active ear-matching: learner hears `play target` and actively adjusts `play mine` BPM (`-10`/`-5`/`+5`/`+10` + `÷2`/`×2` octave flip) and/or discrete swing feel pills (`straight 50%`, `light 54%`, `pocket 58%`, `shuffle 66%`) until both grooves lock in. |
| **perceptual safety** | Safe when compiler enforces `>=8–12%` BPM gap and `>=0.30` swing gap. | Safe via coarse discrete steppers (`5 BPM` increments, `±8%` deterministic tolerance—never `1 BPM` sliders) and 4 discrete swing buckets (`±0.15` tolerance or exact bucket). |
| **half-time / double-time traps** | Tested cleanly via `multiple_choice` comparing grid framing (`70 bpm standard` vs. `140 bpm half-time`) with diagnostic distractors. | Tested actively via a `÷2 / ×2` button; deterministic grader explicitly detects `tempo_half_time_octave` (`userBpm ≈ 0.5 × targetBpm ± 15%`) and `tempo_double_time_octave` (`userBpm ≈ 2 × targetBpm ± 15%`). |
| **`360×800` portrait layout** | Already verified in Phase 0 smoke suite. | Very compact: prompt (`48 px`) + `play target`/`play mine` row (`48 px`) + BPM stepper row (`48 px` readout + `48 px` `-10/-5/+5/+10` buttons + `48 px` `÷2`/`×2` optional row) + 4-pill `2×2` swing selector (`104 px`) + feedback (`44 px`) + CTA (`52 px`) + gaps (`56 px`) = **`496 px` / `680 px`** (`+184 px` slack!). |
| **deterministic grading & 3-try reveal** | Built-in exact choice match + 3-try reveal. | Fully deterministic tolerance check (`|u - t| <= tol`); 3-try reveal snaps readout/pills to exact target BPM & swing, plays matched groove, emits `{ passed, attempts, diagnosticTag }`. |
| **engineering cost & deps** | **0 LOC**, ships immediately in Phase 1. | **~200 LOC**, zero new npm dependencies (reuses `src/engine/synth.ts` with live-updated BPM/swing refs). |

### Phase 1 RFC recommendation

1. **RFC-001 (`step_sequencer_16`) is the sole mandatory Phase 1/2 RFC.** Existing `audio_ab_compare` and `multiple_choice` already cover Unit 1–2 pulse, BPM-band recognition, half-time/double-time diagnosis, and straight-vs-swung discrimination with zero extra engineering delay.
2. **Author RFC-002 (`feel_matcher`) as a lightweight Phase 2b follow-up RFC** targeting Unit 3's Stage-1 active transcription workflow (matching a groove's BPM/octave framing and swing bucket by ear right before switching to a locked-feel `step_sequencer_16` step). Keep `step_sequencer_16` permanently free of BPM and swing sliders regardless of when `feel_matcher` ships.

---

## (c) 2-bar phrase-context playback (`bar 1 base groove -> bar 2 variation/fill`)

Turnaround fills and groove variations only make musical sense when heard resolving back onto Bar 1 Beat 1. Two-bar call-and-response loops stay snappy on a phone (`3.0–5.3 s` per cycle at `90–160 BPM`, vs. `6–11 s` for 4-bar loops that cause idle waiting).

### UI and layout on `360×800` & `411×816`

- **Single editable grid:** the 4×4 touch grid **always edits Bar 2 only**. There is no 32-step toggle and no Bar 1 editing mode.
- **2-bar phrase phase strip (`16 px` inside the `88 px` overview card):** sits directly above the 4 mini-lanes:
  - Left segment: `bar 1 · base (locked)` with a slim fill progress bar.
  - Right segment: `bar 2 · your fill` (or `bar 2 · your variation`).
- **Live playback feedback (zero React re-renders):**
  - During Bar 1 (steps `0–15`): left segment highlights bright neutral/cyan; the 4 mini-lanes display Bar 1's base pattern with a sweeping playhead dot; the 4×4 grid dims gently (`opacity: 0.78`) with a subtle status caption `listening: bar 1 base…` while remaining tappable so edits queue cleanly for Bar 2.
  - During Bar 2 (steps `16–31`): right segment highlights bright cyan (`#38bdf8`); the 4 mini-lanes flip to Bar 2's tracks; the active cell in the 4×4 grid pulses with the `#f8fafc` playhead ring.
  - Pixel budget is already proven in Section (a)'s worst-case table (`646 px / 680 px` at `360×800`, `+34 px` slack; `662 px / 696 px` at `411×816`, `+34 px` slack).

### lookahead audio scheduling across `bar 1 -> bar 2 -> bar 1 beat 1`

Extend `src/engine/synth.ts` with a phrase-aware scheduler (`playPhraseAudio` / `barsPattern: [DrumPattern, DrumPattern]`):
- **Continuous loop mode (`step_sequencer_16` `play target` and `play mine`):**
  - Schedules `globalStep = 0, 1, 2, ...` with `stepInPhrase = globalStep % 32`.
  - Steps `0–15` read `bar1Tracks[track][stepInPhrase]`; steps `16–31` read `bar2Ref.current[track][stepInPhrase - 16]` (live mutable ref so mid-loop taps apply immediately if `>100 ms` ahead).
  - Step timestamp: `startTime + globalStep * stepSec + (globalStep % 2 === 1 ? swingOffsetSec : 0)`. Because step `31` wraps directly to step `32` (`bar1` Beat 1) on the hardware `AudioContext` clock, turnaround fills resolve onto Bar 1 Beat 1 with sample-accurate zero gap.
- **One-shot audition mode (`audio_ab_compare` / `multiple_choice` 2-bar diagnostic clips):**
  - Schedules steps `0–31` **plus step `32`** (`bar1` Beat 1 downbeat hit—e.g. kick + hat) when `resolveDownbeat: true` (default for 2-bar non-looping clips), giving learners clear harmonic/rhythmic resolution without forcing a full 2nd pass (`~4.5–5.5 s` total).
- **Playhead DOM sync:** the `25 ms` scheduler pushes `{ stepInPhrase, barIndex: 0 | 1, time }` tuples into a bounded ring buffer; a `requestAnimationFrame` loop pops entries with `entry.time <= ctx.currentTime` and toggles `.is-playhead` / `.is-bar1` / `.is-bar2` CSS classes directly on DOM refs outside React state.
- **Cross-bar choke safety:** `open_hat` choke events must be scheduled at `scheduledTime` (never `ctx.currentTime`) so an `open_hat` on Bar 1 step 15 or Bar 2 step 31 is choked cleanly by a `hat` on step 16 or Bar 1 Beat 1 without clipping 100 ms early during lookahead.

### teaching fill/variation musicality without open-ended DSLs

Pair deterministic Bar-2 grid drills with diagnostic 2-bar listening steps:
1. **Variation edit (`step_sequencer_16`, `bar2Starter: 'copy_bar1'`):** Bar 2 starts pre-filled with Bar 1's groove; learner changes 1–3 hits (e.g., adds a beat-4-`&` kick pickup or drops beat 1 kick for tension) to match `play target`. Deterministic `hits` / `velocity` grading.
2. **Turnaround fill transcription (`step_sequencer_16`, `bar2Starter: 'empty_unlocked'`):** Bar 1 base groove plays locked; learner transcribes a target 1-beat or 2-beat snare/tom fill in Bar 2 from `play target`.
3. **Musicality diagnosis (`audio_ab_compare` + `multiple_choice`):** Both clips share Bar 1 and the Bar 1 downbeat resolution; Bar 2 contrasts a clean turnaround (leaves space before beat 1 or builds density into beat 4) against a common trap (overfilled 16th spam or mistimed resolution). Learners internalize *why* a fill works before transcribing it.

---

## (d) pure-synth voice expansion (`<=7` total voices, `<=4` active tracks per step)

### locked 7-voice palette (aligned with `syllabus-and-concepts.md`)

- **Core 4 (shipped in Phase 0):** `kick`, `snare`, `hat` (closed hi-hat), `clap`
- **Phase 1 RFC expansion 3:** **`open_hat`**, **`rim`**, **`tom`**
- **Total:** **7 pure-synth voices** (`<=7`), zero sample packs, zero external npm dependencies.

**Why `rim` over `shaker` for slot #7:** `hat` + `open_hat` already cover high-frequency metallic/noise subdivisions (and `hat` velocity hierarchies like `X.xx|X.xx|X.xx|X.xx` read cleanly for cumbia `chucu-chucu` and Think-break shimmer). Adding `rim` instead of a third high-noise voice gives a dry, mid-high woody click that cuts cleanly through tiny Android phone speakers for son clave, `3+3+2` tresillo, cumbia offbeats, and boom-bap cross-stick.

### phone-speaker audibility and Web Audio synthesis recipes

Smartphone micro-speakers roll off steeply below `200–400 Hz` (almost zero acoustic output `<100 Hz`). Low drums (`kick`, `tom`) must inject subtle `200–700 Hz` upper harmonics so the auditory system reconstructs the missing fundamental even without headphones. All noise generators reuse the single cached `AudioBuffer` built at `ctx.sampleRate`.

1. **`open_hat` (metallic 6-oscillator 808 bank + lookahead-safe `hat` choke)**
   - **Source:** 6 `square` oscillators at TR-808 inharmonic ratios `[2.0, 3.0, 4.16, 5.43, 6.79, 8.21] × 260 Hz` (each scaled `1/6`) summed with `20%` white-noise sheen → `bandpass` (`8500 Hz`, Q `1.1`) → `highpass` (`Math.max(3200, 6500 * vel.filterScale)`) → VCA `GainNode`.
   - **Envelope:** `0.002 s` linear attack to `0.38 * vel.gain`, exponential decay `0.32 * vel.decayScale` (`X` ≈ `368 ms`, `x` ≈ `320 ms`, `g` ≈ `186 ms`), stop oscillators at `time + decay + 0.03`.
   - **Audio-time choke (lookahead-safe):** Keep a module ref `activeOpenHat: { vca: GainNode; startTime: number; endTime: number; oscs: OscillatorNode[] } | null`. When `hat` (or another `open_hat`) is scheduled at `time` and `activeOpenHat && time >= activeOpenHat.startTime && time < activeOpenHat.endTime`, call `activeOpenHat.vca.gain.cancelScheduledValues(time)` followed by `activeOpenHat.vca.gain.setTargetAtTime(0.0001, time, 0.003)` (avoiding `setValueAtTime(vca.gain.value, time)` because `.value` reflects *current* gain ~100 ms earlier and causes clicks) and stop the choked oscillators at `time + 0.025`.
2. **`rim` (808 rimshot / clave-adjacent woody click)**
   - **Tonal shell layer:** two short oscillators (`triangle` at `480 Hz` body + `sine` at `1680 Hz` rim overtone at `0.45×` gain) → `bandpass` (`Math.max(900, 1250 * vel.filterScale)`, Q `2.8`) → VCA (`0.0015 s` attack to `0.62 * vel.gain`, exponential decay `0.028 * vel.decayScale`).
   - **Stick crack layer:** noise buffer → `bandpass` (`Math.max(1400, 2800 * vel.filterScale)`, Q `2.0`) → VCA (`0.001 s` attack to `0.36 * vel.gain`, exponential decay `0.016 * vel.decayScale`).
   - **Character:** `16–32 ms` ultra-dry transient with zero low-end masking; unmistakable on phone speakers at all 3 velocities.
3. **`tom` (tuned mid-low 808 turnaround tom with phone-speaker knock)**
   - **Tonal body:** primary `sine` sweeping `210 Hz -> 115 Hz` over `0.055 s` (comfortably above `kick`'s `148 -> 42 Hz` sweep) + secondary `triangle` harmonic at `2×` pitch (`-12 dB` gain) + brief `12 ms` bandpassed noise attack (`750 Hz`, Q `1.5`, `0.20 * vel.gain`).
   - **Phone-speaker translation:** route summed body through a mild soft-clipping `WaveShaperNode` (`tanh(1.6 * x)`, 256-sample cached curve) into a `lowpass` filter (`Math.max(380, 950 * vel.filterScale)`) → VCA (`0.003 s` attack to `0.78 * vel.gain`, exponential decay `0.26 * vel.decayScale`).
   - **Core `kick` parity note:** optionally apply the same lightweight `WaveShaperNode` warmth (`tanh(1.3 * x)`) before `kick`'s lowpass filter in Phase 2 so `kick` `X`/`x`/`g` also translates reliably on Pixel phone speakers.

### velocity-to-timbre mapping (`X`, `x`, `g`)

Builds directly on `VELOCITY_PARAMS` in `src/engine/synth.ts` (`X`: `{ gain: 1.0, decayScale: 1.15, filterScale: 1.25 }`, `x`: `{ gain: 0.72, decayScale: 1.0, filterScale: 1.0 }`, `g`: `{ gain: 0.28, decayScale: 0.58, filterScale: 0.42 }`) with explicit phone-speaker cutoff floors so ghost notes sound noticeably **quieter, shorter, and duller** without disappearing below speaker rolloff:

| voice | `X` (accent) | `x` (normal) | `g` (ghost) | phone-speaker filter floor |
| --- | --- | --- | --- | --- |
| `kick` | bright punch (`525 Hz` LPF, `276 ms`) | balanced thump (`420 Hz`, `240 ms`) | muffled tap (`176 Hz`, `139 ms`) | `>=160 Hz` LPF + subtle harmonics |
| `snare` | crisp crack (`2310 Hz` BPF, `184 ms`) | standard snap (`1850 Hz`, `160 ms`) | dull buzz (`850 Hz`, `93 ms`) | `>=850 Hz` BPF |
| `hat` | bright tick (`7750 Hz` HPF, `75 ms`) | crisp closed (`6200 Hz`, `65 ms`) | soft tick (`2600 Hz`, `38 ms`) | `>=2200 Hz` HPF (matches `synth.ts`) |
| `open_hat` | shimmering lift (`8125 Hz` HPF, `368 ms`) | standard open (`6500 Hz`, `320 ms`) | short wash (`3200 Hz`, `186 ms`) | `>=3200 Hz` HPF |
| `clap` | wide snap (`1810 Hz` BPF, `161 ms`) | crisp clap (`1450 Hz`, `140 ms`) | dry muted tap (`800 Hz`, `81 ms`) | `>=800 Hz` BPF |
| `rim` | sharp woody crack (`1560 Hz`, `32 ms`) | dry click (`1250 Hz`, `28 ms`) | soft stick tap (`900 Hz`, `16 ms`) | `>=900 Hz` BPF |
| `tom` | punchy fill hit (`1188 Hz` LPF, `299 ms`) | warm mid-low (`950 Hz`, `260 ms`) | dull muted bounce (`400 Hz`, `151 ms`) | `>=380 Hz` LPF + `2×` triangle |

### compiler invariant `activeTracks <= 4` and track focus selector layout

- **Schema invariant (`src/contract/pattern.ts`):** `DrumTrackNameSchema` allows all 7 voices (`kick`, `snare`, `hat`, `open_hat`, `clap`, `rim`, `tom`), while `DrumPatternSchema` adds `.refine((p) => Object.values(p).filter((v) => v !== undefined).length <= 4, 'Drum pattern may define at most 4 active tracks.')`.
- **2-bar union check (`scripts/compile-curriculum.ts`):** for any 2-bar `step_sequencer_16` item, the union of track keys across `bar1` and `bar2` must also stay `<=4` active tracks so the focus selector never exceeds 4 buttons.
- **Non-stacked `>=48 px` track focus selector:** renders strictly as a **`1×N` (`N <= 4`) horizontal segmented row** (`48 px` tall, `77.5 px` wide per tab at `360 px`, `90.25 px` wide at `411 px`; short lowercase labels `kick`, `snare`, `hat`, `o-hat`, `clap`, `rim`, `tom` + tiny lock/error badge). A `2×2` grid (`102 px` tall) is reserved strictly for future non-drum courses with multi-word track labels; **6–7 stacked `48 px` rows are forbidden**.

---

## (e) common beginner ear/grid traps for diagnostic distractors

All pattern strings below use exact `src/contract/pattern.ts` syntax (strictly 16 non-`|` characters from `{X, x, g, .}`, `<=4` active tracks).

| `diagnosticTag` | beginner misconception | target pattern (correct) | distractor pattern (trap) | best detecting block(s) |
| --- | --- | --- | --- | --- |
| `backbeat_on_1_and_3` | puts snare on beats 1 & 3 (downbeats) instead of 2 & 4 (backbeats) | `kick:  "X...|....|X...|...."`<br>`snare: "....|X...|....|X..."` | `kick:  "....|X...|....|X..."`<br>`snare: "X...|....|X...|...."` | `step_sequencer_16`, `multiple_choice` |
| `shift_off_by_one_16th` | hears an offbeat `&` (step 3/7/11/15) but enters `e` or `a` (1 step early/late) | `kick:  "X...|....|..X.|...."`<br>`snare: "....|X...|....|X..."` | `kick:  "X...|....|.X..|...."`<br>`snare: "....|X...|....|X..."` | `step_sequencer_16`, `audio_ab_compare` |
| `half_time_double_time_confusion` | tempo octave error: misreads `140 bpm` half-time (snare on beat 3) as `70 bpm` standard backbeat (or vice versa) | `140 bpm` half-time:<br>`kick:  "X...|....|....|..x."`<br>`snare: "....|....|X...|...."` | `70 bpm` standard:<br>`kick:  "X...|..x.|X...|...."`<br>`snare: "....|X...|....|X..."` | `multiple_choice`, `audio_ab_compare`, `feel_matcher` |
| `straight_vs_swing_missed` | fails to distinguish straight `50%` (`swing: 0`) from boom-bap `58%` (`swing: 0.5`) or shuffle (`swing: 0.95`) | `bpm: 90, swing: 0.5`<br>`hat:   "X.x.|X.x.|X.x.|X.x."`<br>`kick:  "X...|....|..X.|...."`<br>`snare: "....|X...|....|X..."` | identical tracks at `bpm: 90, swing: 0.0` | `audio_ab_compare` (`focusTag: 'swing'`), `multiple_choice`, `feel_matcher` |
| `ghost_as_full_hit` | hears a quiet snare ghost note (`g`) before/after backbeat but enters full `x`, destroying pocket | `snare: "....|X..g|.g..|X..."`<br>`kick:  "X...|....|..X.|...."` | `snare: "....|X..x|.x..|X..."`<br>`kick:  "X...|....|..X.|...."` | `audio_ab_compare` (`focusTag: 'ghost_note'`), `step_sequencer_16` (`judge: ['hits', 'velocity']`) |
| `accent_hierarchy_flat` | leaves all 8th/16th hats flat `x` instead of downbeat `X` vs. weak `x`/`g` | `hat:   "X.x.|X.x.|X.x.|X.x."`<br>`kick:  "X...|....|X...|...."` | `hat:   "x.x.|x.x.|x.x.|x.x."`<br>`kick:  "X...|....|X...|...."` | `audio_ab_compare` (`focusTag: 'velocity'`), `step_sequencer_16` |
| `open_hat_unchoked_bleed` | adds `open_hat` lift without a following closed `hat` choke on the next beat/8th | `hat:      "x...|x...|x...|x..."`<br>`open_hat: "..X.|..X.|..X.|..X."` | `hat:      "....|....|....|...."`<br>`open_hat: "..X.|..X.|..X.|..X."` | `audio_ab_compare`, `step_sequencer_16` |
| `tresillo_squared_to_onbeats` | flattens `3+3+2` tresillo cross-rhythm onto square quarter-note beats | `rim:  "X..X|..X.|X..X|..X."`<br>`kick: "X...|X...|X...|X..."` | `rim:  "X...|X...|X...|X..."`<br>`kick: "X...|X...|X...|X..."` | `audio_ab_compare`, `multiple_choice`, `step_sequencer_16` |
| `syncopated_kick_pulled_to_downbeat` | snaps boom-bap/Amen beat-2-`a` or beat-3-`&` kick anticipation onto square beat 3 | `kick:  "X.x.|....|..X.|.x.."`<br>`snare: "....|X...|....|X..."` | `kick:  "X.x.|....|X...|...."`<br>`snare: "....|X...|....|X..."` | `step_sequencer_16`, `audio_ab_compare` |
| `overfilled_turnaround` | crams Bar 2 beat 3–4 with continuous flat 16ths leaving zero breath before Bar 1 Beat 1 | Bar 2 fill:<br>`snare: "....|X...|....|X.xX"`<br>`tom:   "....|....|....|..x."` | Bar 2 overfill:<br>`snare: "....|X...|xxxx|xxxx"`<br>`tom:   "....|....|xxxx|xxxx"` | `audio_ab_compare` (2-bar), `multiple_choice` |

### `scripts/compile-curriculum.ts` sanity checks to enforce in CI

Extend the existing checks in `scripts/compile-curriculum.ts` when Phase 2 updates the contract:
1. **7-voice / 4-track cap:** validate every `DrumPattern` (including the track-key union of `bar1` and `bar2` in 2-bar items) contains `>=1` and `<=4` active tracks drawn from the 7-voice enum (`kick`, `snare`, `hat`, `open_hat`, `clap`, `rim`, `tom`).
2. **16-step strictness:** retain `StepPatternSchema` check (`^[Xxg.|]+$`, strictly 16 non-`|` chars) across all new props (`starterTracks`, `targetTracks`, `bar1`, `bar2`).
3. **`step_sequencer_16` solvability & non-triviality:**
   - `targetTracks` must contain at least one hit.
   - `starterTracks` (if provided) must differ from `targetTracks` on at least one editable track/step (prevents already-solved items).
   - `lockedTracks` must be a subset of active tracks and must leave at least 1 track editable.
   - When `judge` includes `'velocity'`, editable `targetTracks` must contain at least 2 distinct non-rest velocity tokens (`X`/`x`/`g`).
   - In 2-bar mode, `bar2` target must differ from `bar1` base groove on at least one step (prevents identical-bar "variation" bugs).
4. **Choke & ghost integrity:**
   - Items tagged `open_hat_choke` must contain an `open_hat` hit followed within 1–2 steps (wrapping across step 15 → 0) by a `hat` hit.
   - Retain `ghost_note` check requiring at least one `g` token in the correct clip / target pattern.
5. **Perceptual JND guardrails on feel drills:**
   - `audio_ab_compare` with `focusTag: 'tempo'` must have `|bpmA - bpmB| / min(bpmA, bpmB) >= 0.08` (ensures differences sit above beginner JND).
   - `audio_ab_compare` with `focusTag: 'swing'` must have `|swingA - swingB| >= 0.30` (prevents sub-threshold `0.0` vs. `0.15` traps).
   - On `feel_matcher` (when implemented via RFC-002), enforce `bpmTolerance >= Math.round(targetBpm * 0.06)` and `swingTolerance >= 0.12` (or discrete bucket matching).
6. **Diagnostic tag hygiene:** enforce `^[a-z0-9_]+$` on all `diagnosticTag` values so misconception analytics remain clean and deduplicated across lessons and review pools.
