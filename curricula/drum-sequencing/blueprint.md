# drum sequencing: course blueprint

Fundamentals-first drum-sequencing curriculum for `learn-hub`, designed for daily 3–7 minute practice sessions on a portrait Android phone (`411×816` Pixel 11 Pro standalone WebAPK and `360×800` narrow viewports).

## 1. course architecture & learning goals

This course implements the learning goals in `docs/personal_learning_engine_architecture_workflow_plan.md` (Section 1) and the instructional rules in `.agents/skills/curriculum-architect/PEDAGOGY_PLAYBOOK.md`:

- **fundamentals first (68% of the course):** Units 1–3 (15 of 22 lessons) build transferable rhythmic perception, 16-step grid fluency, dynamic hierarchy, and 2-bar phrasing before introducing genre lenses. Units 4–5 (7 of 22 lessons) apply those mechanics to the owner's musical palette as live-jamming starting points, never as cheesy synth clones of full productions.
- **internalized pattern library:** every lesson anchors rhythms to functional beat positions (`1 e & a` across a 4×4 beat-by-subdivision grid) and explains *why* a groove works (downbeat/backbeat gravity, subdivision density, syncopated anticipation, `X`/`x`/`g` dynamic contour, additive `3+3+2` groupings, and muting/shifting a single layer live) rather than rote button-shape memorization.
- **two-stage ear-to-grid transcription (no real-time tap-timing):**
  1. **stage 1 — macro feel (outside the grid):** isolate tempo band, half-time vs. double-time backbeat framing traps, and straight vs. swung 16th-note pocket using `audio_ab_compare`, `multiple_choice`, and active ear-matching via `feel_matcher` (`RFC-002`). BPM and swing controls never appear on `step_sequencer_16`.
  2. **stage 2 — multi-track hit & velocity construction (feel locked):** transcribe heard grooves onto `step_sequencer_16` (`RFC-001`) using `play target` vs. `play mine` with BPM and swing locked, progressing from `judge: [hits]` to `judge: [hits, velocity]`.
- **2-bar call-and-response variations & turnaround fills:** teach variations and fills inside a snappy ~4–6 s loop pairing a read-only `bar 1` base groove with an editable `bar 2` 16-step variation/fill that resolves directly back onto `bar 1` beat 1, paired with deterministic 2-bar diagnostic listening checks.
- **applied musical lenses (Units 4–5):**
  - *boom-bap / lofi hip-hop skeletons* (J Dilla / MF DOOM / lofi hip-hop lens: laid-back 16th swing, syncopated kicks, ghost-snare pickups, rim cross-sticks).
  - *punk / breakbeat / breakcore skeletons* (skank beat, Discharge D-beat gallop, Amen & Think Break skeletons, 4-beat `[A][B][C][D]` cell rearrangement inspired by femtanyl / metaroom).
  - *latin-infused cross-rhythms* (tresillo `3+3+2`, `3-2`/`2-3` son clave, dembow interlock, psychedelic electronic cumbia `X.xx` `chucu-chucu` + offbeat `rim` inspired by Karen y Los Remedios).
- **strictly deterministic grading & colorblind-safe feedback:** every graded item has one canonical target (or JND-safe tolerance band on `feel_matcher`) with an unambiguous 3-try answer reveal—zero open-ended rule/constraint DSLs and zero latency-sensitive live tap judgement. Visual feedback uses blue/cyan = good, red = bad, yellow/amber = warning, gray/white = neutral paired with shape, size, fill, and brightness.

### honest scope boundaries (where the 16-step phone synth stops)

Lessons name these boundaries in one clear line when relevant so the learner knows what to carry over to a DAW, tracker, or hardware setup:

| technique outside v1 scope | why the 16-step phone synth stops here | solo DAW / hardware next step |
| :--- | :--- | :--- |
| **unquantized per-hit micro-timing** (J Dilla "drunk" feel) | global 16th swing delays all odd 0-based indices (`e`/`a`) uniformly; it cannot independently rush a kick while dragging a snare 15 ms late | turn off grid quantize on an MPC/pad controller or nudge individual MIDI notes in a DAW |
| **32nd/64th-note tracker stutters & sample chops** (breakcore / femtanyl / metaroom) | step grid caps at 16ths per bar and pure-synth voices have no sample slicer, pitch-ramp retrigger, or distortion chain | load sliced Amen/Think breaks into a tracker (Renoise/OpenMPT) or DAW sampler for retrigger/pitch commands |
| **acoustic drum nuance, hand-percussion friction & dub FX** | pure Web Audio oscillators/noise prioritize phone-speaker clarity over acoustic room tone, güiro scrape friction, conga hand strokes, or tape delay throws | practice acoustic kit/percussion dynamics or layer acoustic breaks, saturation, and dub sends in a DAW |
| **real-time finger-drumming / tap-timing accuracy** | Android touch and Bluetooth audio latency make live tap grading unfair | drill pad/keyboard muscle memory against a metronome once the 16-step skeletons are internalized |

## 2. locked v1 pure-synth voice palette & track cap

Across the entire course, the audio engine synthesizes strictly **`<= 7` pure-synth voices** (zero external audio samples, zero packages outside `.github/dependency-allowlist.json`), and every pattern and sequencer step caps active tracks at **`<= 4`**:

| slot | voice id | tab label | tier | musical & pedagogical role |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `kick` | `kick` | core 808 | quarter-note anchor, syncopated anticipations, d-beat gallop, dembow/cumbia pulse |
| 2 | `snare` | `snare` | core 808 | `2 & 4` backbeat, ghost-snare pickups (`g`), breakbeat displacement, turnaround fills |
| 3 | `hat` | `hat` | core 808 | 8th/16th timekeeper, cumbia `X.xx` `chucu-chucu`, think-break shimmer; **chokes `open_hat`** |
| 4 | `clap` | `clap` | core 808 | layered backbeat snap, hip-hop/club texture, mid-high ear-isolation contrast |
| 5 | `open_hat` | `o-hat` | RFC-001 expansion | offbeat `&` sustain lift, bar-boundary tension/release, punk/breakbeat crash accents (choked by `hat`) |
| 6 | `rim` | `rim` | RFC-001 expansion | dry woody mid-high click for `3+3+2` tresillo, `3-2`/`2-3` son clave, cumbia offbeat *cáscara*, boom-bap cross-stick |
| 7 | `tom` | `tom` | RFC-001 expansion | low-mid pitched drum for beat-4 and half-bar turnaround fills resolving into bar 1 beat 1 |

## 3. block RFCs & phasing decision

Two block RFCs are drafted up front in Phase 1 (both require **`dependencies: none`**):

1. **[`rfcs/RFC-001-step-sequencer-16.md`](../../rfcs/RFC-001-step-sequencer-16.md) (`step_sequencer_16`) — mandatory for Units 1–5:**
   - Adds the 4×4 beat-by-subdivision portrait sequencer, `<= 4` active-track overview + non-stacked `1×N` track focus selector, 350 ms long-press velocity picker (`X`/`x`/`g`/`.`), locked-feel Stage 2 reference-clip transcription (`play target` vs. `play mine`), seamless 2-bar phrase-context playback (`bar 1` locked -> `bar 2` editable), and the 3 pure-synth expansion voices (`open_hat`, `rim`, `tom`) with lookahead-safe `open_hat` choke.
2. **[`rfcs/RFC-002-feel-matcher.md`](../../rfcs/RFC-002-feel-matcher.md) (`feel_matcher`) — lightweight Stage 1 ear-matching RFC justified by `research/drills-and-block-needs.md`:**
   - Existing `audio_ab_compare` and `multiple_choice` handle *passive* categorical recognition (A vs. B swing, BPM band classification, half-time vs. standard grid diagnosis), which is enough for Units 1–2 if Phase 2 ships `step_sequencer_16` first.
   - However, Section 1's two-stage transcription goal requires *active* Stage 1 feel matching (hearing a target groove and locking its BPM/octave framing and swing bucket by ear before opening the grid) without ever putting BPM or swing sliders on `step_sequencer_16`.
   - `feel_matcher` (~200 LOC, zero new dependencies, `444 px / 680 px` portrait height budget) provides discrete `-10`/`-5`/`+5`/`+10` BPM steppers, a `÷2`/`×2` octave-framing toggle, and 3–4 discrete perceptual swing pills (`straight 50%`, `light 54%`, `pocket 58%`, `shuffle 66%`) with deterministic JND-safe tolerance grading.
   - **Phasing flexibility:** Unit 1–2 lessons specify fallback `audio_ab_compare`/`multiple_choice` drills alongside optional `feel_matcher` upgrades so Phase 2a (`RFC-001`) can unblock Unit 1 immediately even if Phase 2b (`RFC-002`) lands in a follow-up PR. Unit 3's capstone (`u3-staged-phrase-transcription`) and Units 4–5 use `feel_matcher` for full two-stage transcription.

## 4. active Phase 0 scaffold vs. held-back Units 1–5 (ID ledger plan)

Per `docs/personal_learning_engine_architecture_workflow_plan.md` Section 9, units that depend on unimplemented RFCs are **held back** until Phase 2 implements the blocks and contract changes:

- **Currently live on `main` (Phase 0 scaffold — intentionally untouched in Phase 1):**
  - `curricula/drum-sequencing/course.yaml` declares `unit-0-placeholder` with `conceptId: pulse-check` and `lessonId: placeholder-loop`.
  - `curricula/drum-sequencing/lessons/placeholder-loop.yaml`, `pools/pulse-check.yaml`, and `curricula/ids.ledger.json` remain intact so `npm run compile` and protected `tests/smoke/phase0.spec.ts` stay green throughout Phases 1–2.
- **Planned ID ledger migration when Unit 1 ships in Phase 3:**
  - Do **not** delete or reuse `pulse-check` or `placeholder-loop`.
  - Move `pulse-check` from `concepts` to `retired.concepts` and `placeholder-loop` from `lessons` to `retired.lessons` in `curricula/ids.ledger.json`.
  - Register every newly shipped Unit 1–3 `conceptId` and `lessonId` in `concepts` and `lessons` inside `curricula/ids.ledger.json` as each unit goes live, and replace `unit-0-placeholder` in `course.yaml` with `unit-1-grid-pulse` (then `unit-2-syncopation-pocket`, `unit-3-phrasing-fills`, etc.).
  - Existing Phase 0 IndexedDB progress migrates cleanly on load because `ids.ledger.json` preserves historical retirement records.

## 5. course overview & prerequisite concept graph

5 units, 22 lessons, 22 concepts (1-to-1 `lessonId` -> `conceptId` -> `pools/<conceptId>.yaml`). Every lesson runs 4–7 minutes (5–8 steps) and unlocks when all concepts in `uses:` reach **Leitner box >= 2** (finishing a lesson with zero failed items promotes its taught concept straight to box 2; any failed item starts it at box 1 for 1-day review).

| unit id | title | focus | lessons | share |
| :--- | :--- | :--- | :---: | :---: |
| `unit-1-grid-pulse` | pulse, backbeat & the 16-step grid | fundamentals: anchors, 4×4 grid, 8th/16th subdivisions, open-hat choke, stage 1 tempo framing, stage 2 straight transcription | 6 | 27% |
| `unit-2-syncopation-pocket` | syncopation, dynamics & pocket | fundamentals: kick anticipations, `X`/`x`/`g` hierarchy, ghost snares, 16th swing, `3+3+2` tresillo & son clave | 5 | 23% |
| `unit-3-phrasing-fills` | 2-bar phrasing, variations & fills | fundamentals: bar 1 -> bar 2 call-and-response, space & dropouts, turnaround fills, full staged 2-bar transcription | 4 | 18% |
| `unit-4-boom-bap-breakbeat` | applied lenses: boom-bap, punk & breakbeats | genre application: boom-bap/lofi pocket, skank & d-beat, amen & think skeletons, 4-beat cell rearrangement | 4 | 18% |
| `unit-5-latin-live-remix` | applied lenses: latin grooves & live transfer | genre application: dembow, psychedelic electronic cumbia, cross-genre ear transcription & live layer-shifting | 3 | 14% |

### concept graph rationale & acyclic DAG

- **Acyclic ordering:** every `uses:` edge points strictly backward to an earlier lesson.
- **Controlled branching:** early Unit 1 is a tight linear spine (`quarter-note-pulse -> backbeat-gravity -> eighth-sixteenth-subdivisions`), then branches gently into two parallel perceptual dimensions (`open-hat-choke` and `tempo-feel-framing`) before converging at `three-pass-transcription`, which then unlocks Unit 2's parallel branches (`kick-anticipation` and `velocity-hierarchy`). This prevents artificial bottlenecking while guaranteeing a learner never sees velocity grading or 2-bar fills before the underlying grid and ear-isolation habits reach box 2.
- **Genre lenses depend only on fundamentals they actively use:** e.g., `dembow-skeleton` requires `tresillo-clave-pulse` + `two-bar-variation` without forcing unrelated `punk-skank-dbeat` mastery first.

```text
Unit 1 (unit-1-grid-pulse)
  quarter-note-pulse (uses: [])
    └─> backbeat-gravity (uses: [quarter-note-pulse])
          └─> eighth-sixteenth-subdivisions (uses: [backbeat-gravity])
                ├─> open-hat-choke (uses: [eighth-sixteenth-subdivisions])
                └─> tempo-feel-framing (uses: [backbeat-gravity, eighth-sixteenth-subdivisions])
                      └─> three-pass-transcription (uses: [open-hat-choke, tempo-feel-framing])

Unit 2 (unit-2-syncopation-pocket)
  kick-anticipation (uses: [three-pass-transcription])
  velocity-hierarchy (uses: [eighth-sixteenth-subdivisions, three-pass-transcription])
  ghost-snare-pickups (uses: [kick-anticipation, velocity-hierarchy])
  sixteenth-swing-pocket (uses: [tempo-feel-framing, ghost-snare-pickups])
  tresillo-clave-pulse (uses: [kick-anticipation])

Unit 3 (unit-3-phrasing-fills)
  two-bar-variation (uses: [kick-anticipation, velocity-hierarchy])
  space-and-dropouts (uses: [open-hat-choke, two-bar-variation])
  turnaround-fills (uses: [space-and-dropouts, ghost-snare-pickups])
  staged-phrase-transcription (uses: [sixteenth-swing-pocket, turnaround-fills])

Unit 4 (unit-4-boom-bap-breakbeat)
  boom-bap-skeleton (uses: [sixteenth-swing-pocket, two-bar-variation])
  punk-skank-dbeat (uses: [tempo-feel-framing, kick-anticipation])
  classic-breakbeat-skeletons (uses: [ghost-snare-pickups, space-and-dropouts])
  four-beat-cell-rearrangement (uses: [classic-breakbeat-skeletons, turnaround-fills])

Unit 5 (unit-5-latin-live-remix)
  dembow-skeleton (uses: [tresillo-clave-pulse, two-bar-variation])
  electronic-cumbia-skeleton (uses: [tresillo-clave-pulse, velocity-hierarchy, turnaround-fills])
  cross-genre-groove-transfer (uses: [staged-phrase-transcription, boom-bap-skeleton, four-beat-cell-rearrangement, electronic-cumbia-skeleton])
```

## 6. detailed specification: Units 1–3

Every lesson below follows the playbook's **sound-before-symbol** arc (contrastive listening -> short verbal naming -> misconception diagnosis -> fading partial/blank construction), caps active tracks at `<= 4`, keeps `shuffleOptions: true` on all `multiple_choice` steps with snake_case `diagnosticTag`s on every distractor, avoids back-to-back `markdown_callout` steps, and avoids >2 consecutive identical graded block types.

### Unit 1 (`unit-1-grid-pulse`): pulse, backbeat & the 16-step grid

**Unit goal:** internalize the 4×4 beat-by-subdivision grid (`1 e & a`), downbeat vs. backbeat gravity, 8th vs. 16th hi-hat density, `open_hat` choke mechanics, Stage 1 tempo/half-time framing, and Stage 2 3-pass straight groove transcription.

#### 1.1 `u1-pulse-and-grid` (`4 min`, 6 steps)
- `teaches: [quarter-note-pulse]`, `uses: []`
- **theory anchor:** one 4/4 bar = 4 beats × 4 sixteenths (`1, 5, 9, 13` = column `1` of rows 1–4 on the 4×4 grid).
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: hits`): steady 4-on-the-floor `kick` (`"X...|X...|X...|X..."`) vs. missing beat 3 (`"X...|X...|....|X..."`) at 110 bpm.
  2. `markdown_callout` (with `audioPreview`): names beats 1–4 as the 4 rows of the 4×4 grid (`1 e & a` columns) and column 1 as the downbeat anchor.
  3. `multiple_choice` (with `patternPreview`): identify which step position holds beat 3 (`row 3, col 1` vs. distractors `confuses_beat_with_step_index`, `reads_grid_transposed`, `off_by_one_beat`).
  4. `step_sequencer_16` (1 track `kick`, `judge: [hits]`, `starterTracks` has beats 1, 2, 4 pre-filled): complete the steady four-on-the-floor pulse by adding beat 3.
  5. `step_sequencer_16` (1 track `kick`, `judge: [hits]`, blank reference-clip transcription at 104 bpm): transcribe a 2-hit (`1 & 3`) vs. 4-hit kick pulse from `play target`.
  6. `multiple_choice` (with `audio`): diagnose a heard clip missing beat 4 (`misses_beat_4_drop`, `confuses_beat_2_and_4`, `miscounts_bar_length`).
- **diagnostic distractors:** `confuses_beat_with_step_index`, `reads_grid_transposed`, `off_by_one_beat`, `misses_beat_4_drop`.

#### 1.2 `u1-backbeat-gravity` (`5 min`, 7 steps)
- `teaches: [backbeat-gravity]`, `uses: [quarter-note-pulse]`
- **theory anchor:** kicks on `1 & 3` ground the bar; snares/claps on `2 & 4` pull the head-nod forward. flipping snare to `1 & 3` turns the groove "inside out."
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: hits`): standard `1 & 3` kick + `2 & 4` snare vs. inverted `1 & 3` snare at 100 bpm.
  2. `markdown_callout` (with `audioPreview`): names downbeat (`1 & 3`) vs. backbeat (`2 & 4`) gravity.
  3. `multiple_choice` (with `audio`): diagnose why clip feels "backwards" (`backbeat_on_1_and_3`, `confuses_kick_and_snare_roles`, `blames_tempo_for_backbeat_flip`).
  4. `step_sequencer_16` (2 tracks `kick` locked, `snare` blank, `judge: [hits]`): place standard `2 & 4` backbeat against locked `1 & 3` kick.
  5. `step_sequencer_16` (2 tracks `kick`, `snare` blank, `judge: [hits]`, 96 bpm): transcribe a 4-on-floor kick + `2 & 4` snare anchor from `play target`.
  6. `audio_ab_compare` (`focusTag: hits`): `clap` layered on `2 & 4` vs. `clap` on beat `4` only (showing live layer subtraction).
  7. `step_sequencer_16` (3 tracks `kick` locked, `snare` locked, `clap` blank, `judge: [hits]`, 108 bpm): match `clap` accent on beat 4 only by ear.
- **diagnostic distractors:** `backbeat_on_1_and_3`, `confuses_kick_and_snare_roles`, `doubles_clap_every_beat`.

#### 1.3 `u1-hat-subdivisions` (`5 min`, 7 steps)
- `teaches: [eighth-sixteenth-subdivisions]`, `uses: [backbeat-gravity]`
- **theory anchor:** columns `1` & `&` drive steady 8th-note forward motion; adding `e` & `a` (columns 2 & 4) doubles perceived energy into 16ths at the exact same BPM.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: hits`): 8th-note `hat` (`"x.x.|x.x.|x.x.|x.x."`) vs. 16th-note `hat` (`"xxxx|xxxx|xxxx|xxxx"`) over identical 100 bpm kick/snare.
  2. `markdown_callout` (with `audioPreview`): maps `1 e & a` across the 4 grid columns and explains energy scaling without changing BPM.
  3. `multiple_choice` (with `patternPreview`): identify which columns carry the offbeat `&` vs. 16th `e`/`a` (`confuses_eighths_with_sixteenths`, `shift_off_by_one_16th`, `reads_grid_transposed`).
  4. `step_sequencer_16` (3 tracks `kick`/`snare` locked, `hat` partial on beats 1–2, `judge: [hits]`): complete straight 8th-note hats across beats 3–4.
  5. `step_sequencer_16` (3 tracks `kick`/`snare` locked, `hat` starter = 8ths, `judge: [hits]`, 92 bpm): transform 8th-note hats into driving 16ths (`xxxx`) to match `play target`.
  6. `multiple_choice` (with `audio`): hear a 96 bpm 16th-hat groove and identify why it feels busier than an identical-BPM 8th-hat groove (`mistakes_density_for_higher_bpm`, `confuses_eighths_with_sixteenths`, `attributes_energy_to_snare`).
  7. `step_sequencer_16` (3 tracks `kick`/`snare` locked, `hat` blank, `judge: [hits]`, 106 bpm): transcribe a broken 8th/16th hat groove (`"x.xx|x.x.|x.xx|x.x."`) by ear.
- **diagnostic distractors:** `confuses_eighths_with_sixteenths`, `shift_off_by_one_16th`, `mistakes_density_for_higher_bpm`.

#### 1.4 `u1-open-hat-choke` (`5 min`, 6 steps)
- `teaches: [open-hat-choke]`, `uses: [eighth-sixteenth-subdivisions]`
- **theory anchor:** `open_hat` adds sustained high-end lift on offbeats (`&`); the next `hat` hit physically closes (chokes) it so the wash resolves crisply instead of smearing.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: hits`): closed-only 8th `hat` vs. offbeat `&` `open_hat` choked by downbeat `hat` at 118 bpm.
  2. `markdown_callout` (with `audioPreview`): explains choke physics (`hat` silences ringing `open_hat` on audio time) and why offbeat `open_hat` propels dance/house/punk grooves.
  3. `multiple_choice` (with `audio`, tag `open_hat_choke`): diagnose why an unchoked `open_hat` pattern blurs into the next beat (`open_hat_unchoked_bleed`, `places_open_hat_on_downbeat`, `confuses_hat_with_clap`).
  4. `step_sequencer_16` (4 tracks `kick`/`snare` locked, `hat` starter `"x...|x...|x...|x..."`, `open_hat` blank, `judge: [hits]`): place disco/house offbeat `open_hat` on every `&` (`"..x.|..x.|..x.|..x."`).
  5. `step_sequencer_16` (4 tracks `kick`/`snare` locked, `hat`/`open_hat` editable, `judge: [hits]`, 112 bpm): repair an unchoked groove by adding the closing `hat` on beats `1, 2, 3, 4` and moving one `open_hat` lift to `4&` (choked on bar 1 beat 1).
  6. `audio_ab_compare` (`focusTag: hits`): beat-4 `&` `open_hat` turnaround lift vs. closed-only beat 4.
- **diagnostic distractors:** `open_hat_unchoked_bleed`, `places_open_hat_on_downbeat`, `shift_off_by_one_16th`.

#### 1.5 `u1-tempo-feel-framing` (`5 min`, 7 steps)
- `teaches: [tempo-feel-framing]`, `uses: [backbeat-gravity, eighth-sixteenth-subdivisions]`
- **theory anchor (Stage 1 ear-transcription foundation — outside `step_sequencer_16`):** separates raw BPM band from backbeat framing. `150 bpm` half-time (snare only on beat 3) shares the `75 bpm` head-nod pulse while keeping 16th-note subdivisions twice as fast; `98 bpm` double-time (snare on every `&`) creates a `196 bpm` punk/skank feel.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: tempo`): 88 bpm vs. 118 bpm identical groove (34% separation, well above 6–9% beginner JND).
  2. `markdown_callout` (with `audioPreview`): introduces Stage 1 feel locking (tempo band + backbeat framing) and explains why half-time (`snare` on beat 3) and double-time (`snare` on `&`) fool beginners.
  3. `audio_ab_compare` (`focusTag: hits`): 75 bpm standard backbeat (`2 & 4`) vs. 150 bpm half-time (`snare` on beat 3 only) — hearing the identical snare spacing against doubled hi-hat grid speed.
  4. `multiple_choice` (with `audio`): classify a 156 bpm half-time clip (`156 bpm half-time` vs. distractors `half_time_double_time_confusion`, `tempo_too_slow`, `confuses_eighths_with_sixteenths`).
  5. `multiple_choice` (with `audio` + `patternPreview`): identify a 100 bpm double-time skank pattern (`snare` on every `&` = 200 bpm feel) (`half_time_double_time_confusion`, `backbeat_on_1_and_3`, `tempo_too_fast`).
  6. `feel_matcher` (`RFC-002`, `judge: [bpm]`, `allowOctaveFlip: true`, target `140 bpm` half-time, initial `90 bpm`, tolerance `±11 bpm`) *(Phase 2a fallback if RFC-002 not yet shipped: `audio_ab_compare` `focusTag: tempo` at `100` vs. `120 bpm` — keeps consecutive `multiple_choice` steps `<= 2`)*.
  7. `feel_matcher` (`RFC-002`, `judge: [bpm]`, `allowOctaveFlip: false`, target `115 bpm`, initial `85 bpm`, tolerance `±9 bpm`) *(Phase 2a fallback: `multiple_choice` BPM-band estimation with `>= 25 bpm` spacing)*.
- **diagnostic distractors:** `half_time_double_time_confusion`, `tempo_half_time_octave`, `tempo_double_time_octave`, `tempo_too_slow`, `tempo_too_fast`.

#### 1.6 `u1-straight-grid-transcription` (`6 min`, 7 steps)
- `teaches: [three-pass-transcription]`, `uses: [open-hat-choke, tempo-feel-framing]`
- **theory anchor (Stage 2 ear-transcription foundation):** decode any 1-bar groove in 3 frequency passes while BPM and swing stay locked: pass 1 low (`kick`), pass 2 mid (`snare`), pass 3 high (`hat`/`open_hat`).
- **block sequence:**
  1. `markdown_callout` (with `audioPreview`): names the 3-pass listening loop (`kick -> snare -> hat/o-hat`) using `play target` vs. `play mine`.
  2. `multiple_choice` (with `audio`): isolate the `kick` pattern inside a busy 3-track groove (`syncopated_kick_pulled_to_downbeat`, `confuses_kick_and_snare_roles`, `shift_off_by_one_16th`).
  3. `step_sequencer_16` (3 tracks `snare`/`hat` locked, `kick` blank, `judge: [hits]`, 102 bpm): pass-1 isolated `kick` transcription (`"X...|....|X.x.|...."`).
  4. `step_sequencer_16` (3 tracks `kick` locked, `snare`/`hat` blank, `judge: [hits]`, 108 bpm): pass-2+3 `snare` + `hat` transcription.
  5. `audio_ab_compare` (`focusTag: hits`): compare two 3-track grooves differing by a single offbeat `kick` / `open_hat` hit at 104 bpm (trains rapid `play target` vs. `play mine` ear-diffing before blank multi-track builds).
  6. `step_sequencer_16` (3 tracks `kick`/`snare`/`hat` all blank, `judge: [hits]`, 96 bpm): full 3-pass blank transcription of a straight funk/rock groove.
  7. `step_sequencer_16` (4 tracks `kick`/`snare`/`hat`/`open_hat` all blank, `judge: [hits]`, 116 bpm): Unit 1 capstone — full 4-track straight transcription with one beat-4 `&` `open_hat` lift.
- **diagnostic distractors:** `syncopated_kick_pulled_to_downbeat`, `shift_off_by_one_16th`, `open_hat_unchoked_bleed`, `sequencer_hit_mismatch`.

---

### Unit 2 (`unit-2-syncopation-pocket`): syncopation, dynamics & pocket

**Unit goal:** break rigid downbeat patterns with kick anticipations, shape velocity contour (`X`/`x`/`g`), add ghost-snare propulsion, lock 16th-note swing pocket, and internalize additive `3+3+2` tresillo and son clave cross-rhythms.

#### 2.1 `u2-kick-syncopation` (`5 min`, 6 steps)
- `teaches: [kick-anticipation]`, `uses: [three-pass-transcription]`
- **theory anchor:** dropping beat 3 kick and anticipating it on `2&` (step 7) or `2a` (step 8)—or adding a `4a` (step 16) pickup into beat 1—creates forward pull by borrowing weight from the silent downbeat.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: hits`): square `1 & 3` kick vs. `2&` anticipated kick (`"X...|..x.|....|...."`) over identical backbeat/hats at 96 bpm.
  2. `markdown_callout` (with `audioPreview`): explains metric anticipation (why omitting beat 3 makes `2&` pull forward).
  3. `multiple_choice` (with `audio`): identify whether the kick lands early on `2&`, on `3`, or late on `3&` (`syncopated_kick_pulled_to_downbeat`, `shift_off_by_one_16th`, `backbeat_on_1_and_3`).
  4. `step_sequencer_16` (3 tracks `snare`/`hat` locked, `kick` starter `"X...|....|X...|...."`, `judge: [hits]`): transformative edit — move beat 3 kick to `2&` and add a `4a` pickup (`"X...|..x.|....|...x"`).
  5. `audio_ab_compare` (`focusTag: hits`): `2&` (step 7) vs. `2a` (step 8) anticipation contrast.
  6. `step_sequencer_16` (3 tracks `kick`/`snare`/`hat` blank, `judge: [hits]`, 94 bpm): blank transcription of a syncopated kick groove (`"X...|...x|..x.|...."`).
- **diagnostic distractors:** `syncopated_kick_pulled_to_downbeat`, `shift_off_by_one_16th`, `misses_4a_pickup`.

#### 2.2 `u2-velocity-hierarchy` (`6 min`, 7 steps)
- `teaches: [velocity-hierarchy]`, `uses: [eighth-sixteenth-subdivisions, three-pass-transcription]`
- **theory anchor:** uniform `xxxx` 16ths sound robotic; contrasting `X` (accent: louder + brighter filter), `x` (normal), and `g` (ghost: quieter + shorter + duller filter) creates pulse hierarchy inside dense grids.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: velocity`): flat `xxxx` 16th `hat` vs. contoured `Xgxg` `hat` at 98 bpm.
  2. `markdown_callout` (with `audioPreview`): introduces the ~350 ms long-press velocity picker (`X` accent square+`▲`, `x` circle, `g` hollow ring) and gain+filter timbre shift.
  3. `multiple_choice` (with `audio`): diagnose why a 16th-note groove feels stiff and mechanical (`accent_hierarchy_flat`, `mistakes_density_for_higher_bpm`, `straight_vs_swing_missed`).
  4. `step_sequencer_16` (1 track `hat`, `starterTracks` pre-placed as `"xxxx|xxxx|xxxx|xxxx"`, `judge: [hits, velocity]`): sculpt downbeat `X` accents and weak `g` ghosts (`"Xgxg|Xgxg|Xgxg|Xgxg"`) without moving hit slots.
  5. `step_sequencer_16` (3 tracks `kick`/`snare` locked, `hat` starter `"x.x.|x.x.|x.x.|x.x."`, `judge: [hits, velocity]`, 102 bpm): accent every beat downbeat (`"X.x.|X.x.|X.x.|X.x."`) to match `play target`.
  6. `audio_ab_compare` (`focusTag: velocity`): contrast downbeat-accented `hat` (`"X.x.|X.x.|X.x.|X.x."`) vs. offbeat-accented `hat` (`"x.X.|x.X.|x.X.|x.X."`) over identical kick/snare at 100 bpm.
  7. `step_sequencer_16` (3 tracks `kick`/`snare`/`hat` blank, `judge: [hits, velocity]`, 96 bpm): transcribe a 3-track groove grading both hits and `X`/`x`/`g` hat dynamics.
- **diagnostic distractors:** `accent_hierarchy_flat`, `ghost_as_full_hit`, `sequencer_velocity_mismatch`.

#### 2.3 `u2-ghost-snare-pickups` (`6 min`, 6 steps)
- `teaches: [ghost-snare-pickups]`, `uses: [kick-anticipation, velocity-hierarchy]`
- **theory anchor:** quiet ghost snares (`g`) on weak 16ths (`2a`, `3e`, `4a`) generate rolling pocket motion while keeping beats `2 & 4` (`X`) unmistakably dominant.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: ghost_note`): dry backbeat (`"....|X...|....|X..."`) vs. ghost-snare pocket (`"....|X..g|.g..|X..g"`) at 94 bpm.
  2. `markdown_callout` (with `audioPreview`): explains why `g` works only on weak `e`/`a` positions and why turning a ghost into `X` breaks backbeat gravity.
  3. `multiple_choice` (with `audio`, tag `ghost_note`): diagnose a clip where the `3e` pickup is played at full `X` instead of `g` (`ghost_as_full_hit`, `backbeat_on_1_and_3`, `places_ghost_on_downbeat`).
  4. `step_sequencer_16` (3 tracks `kick`/`hat` locked, `snare` starter `"....|X...|....|X..."`, `judge: [hits, velocity]`): add `g` pickups on `2a` and `3e` (`"....|X..g|.g..|X..."`) by ear.
  5. `audio_ab_compare` (`focusTag: velocity`): `g` vs. `x` pickup snare at 92 bpm (sharpening dynamic sensitivity).
  6. `step_sequencer_16` (3 tracks `kick`/`snare`/`hat` blank, `judge: [hits, velocity]`, 92 bpm): transcribe a complete funk/hip-hop pocket with syncopated `kick` and `g` snare pickups.
- **diagnostic distractors:** `ghost_as_full_hit`, `places_ghost_on_downbeat`, `shift_off_by_one_16th`.

#### 2.4 `u2-swing-and-pocket` (`6 min`, 7 steps)
- `teaches: [sixteenth-swing-pocket]`, `uses: [tempo-feel-framing, ghost-snare-pickups]`
- **theory anchor (Stage 1 ear-transcription — swing):** global 16th-note swing delays odd 0-based step indices (`1, 3, 5, 7, 9, 11, 13, 15` = 1-based `e` and `a`) from straight (`0.0` / 50% MPC) toward triplet shuffle (`0.95–1.0` / 66% MPC). An 8th-note-only pattern has zero `e`/`a` hits, so 16th swing only becomes audible once 16th hits exist.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: swing`): identical 3-track ghost-snare groove at `swing: 0.0` vs. `swing: 0.55` (90 bpm; delta `0.55 >= 0.35` JND rule).
  2. `markdown_callout` (with `audioPreview`): explains which grid columns (`e` and `a`) move under 16th swing and why 8th-only clips sound unaffected.
  3. `multiple_choice` (with `audio` + `patternPreview`): diagnose why raising swing to `0.6` did not alter an 8th-note-only pattern (`misses_swing_requires_16ths`, `straight_vs_swing_missed`, `confuses_swing_with_tempo`).
  4. `audio_ab_compare` (`focusTag: swing`): medium boom-bap pocket (`swing: 0.50`) vs. heavy triplet shuffle (`swing: 0.95`) at 88 bpm.
  5. `feel_matcher` (`RFC-002`, `judge: [swing]`, 3 presets `[straight, pocket, shuffle]`, target `pocket (0.50)`, initial `straight (0.00)`, 90 bpm) *(Phase 2a fallback: `multiple_choice` classifying straight / pocket / shuffle)*.
  6. `feel_matcher` (`RFC-002`, `judge: [bpm, swing]`, target `86 bpm` + `pocket (0.50)`, initial `110 bpm` + `straight`) *(Phase 2a fallback: `audio_ab_compare` `focusTag: swing` at `0.0` vs. `0.5`)*.
  7. `step_sequencer_16` (3 tracks `kick`/`snare`/`hat` blank, locked `bpm: 88`, locked `swing: 0.55`, `judge: [hits, velocity]`): Stage 2 transcription inside a locked swung pocket.
- **diagnostic distractors:** `straight_vs_swing_missed`, `misses_swing_requires_16ths`, `confuses_swing_with_tempo`, `ghost_as_full_hit`.

#### 2.5 `u2-tresillo-and-clave` (`6 min`, 6 steps)
- `teaches: [tresillo-clave-pulse]`, `uses: [kick-anticipation]`
- **theory anchor:** additive `3+3+2` grouping (`"X..X|..X.|X..X|..X."` on `rim`) generates asymmetric forward tension inside 4/4. Pairing the 3-side (`1, 4, 7`) with the 2-side (`11, 13`) builds `3-2` son clave (`"X..X|..X.|..X.|X..."`); swapping halves creates `2-3` son clave (`"..X.|X...|X..X|..X."`).
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: hits`): square quarter-note `rim` (`"X...|X...|X...|X..."`) vs. `3+3+2` tresillo `rim` (`"X..X|..X.|X..X|..X."`) over 4-on-floor `kick` at 104 bpm.
  2. `markdown_callout` (with `audioPreview`): visualizes `3+3+2` step gaps on the 4×4 grid and names `3-2` vs. `2-3` son clave.
  3. `multiple_choice` (with `patternPreview`): count the gap sequence of tresillo and identify which half of `3-2` son clave holds 3 hits (`tresillo_squared_to_onbeats`, `flips_3_2_and_2_3_clave`, `shift_off_by_one_16th`).
  4. `step_sequencer_16` (2 tracks `kick` locked 4-on-floor, `rim` starter `"X..X|..X.|....|...."`, `judge: [hits]`, 104 bpm): complete the second half of the `3+3+2` tresillo (`"X..X|..X.|X..X|..X."`).
  5. `audio_ab_compare` (`focusTag: hits`): `3-2` son clave vs. `2-3` son clave on `rim` over steady `kick` + `hat` at 100 bpm.
  6. `step_sequencer_16` (3 tracks `kick`/`hat` locked, `rim` blank, `judge: [hits]`, 100 bpm): transcribe `3-2` son clave (`"X..X|..X.|..X.|X..."`) by ear.
- **diagnostic distractors:** `tresillo_squared_to_onbeats`, `flips_3_2_and_2_3_clave`, `shift_off_by_one_16th`.

---

### Unit 3 (`unit-3-phrasing-fills`): 2-bar phrasing, variations & turnaround fills

**Unit goal:** build musical phrasing inside snappy 2-bar call-and-response loops (`bar 1` read-only base groove -> `bar 2` editable 16-step variation/fill resolving cleanly onto `bar 1` beat 1 in ~4–6 s) and complete the full Stage 1 -> Stage 2 transcription capstone.

#### 3.1 `u3-call-and-response-bars` (`6 min`, 7 steps)
- `teaches: [two-bar-variation]`, `uses: [kick-anticipation, velocity-hierarchy]`
- **theory anchor:** bar 1 establishes expectations ("call"); bar 2 changes 1–3 details ("response"—an extra `4&` kick pickup, a doubled beat-4 snare, or an accented hat lift) while preserving backbeat identity.
- **block sequence:**
  1. `audio_ab_compare` (2-bar clips with `resolveDownbeat: true`, `focusTag: hits`): identical 2-bar repeat vs. bar-2 kick-pickup response at 100 bpm.
  2. `markdown_callout` (with 2-bar `audioPreview`): introduces the 2-bar call-and-response layout (`bar 1` locked base -> `bar 2` editable 4×4 grid).
  3. `multiple_choice` (with 2-bar `audio`): identify which voice changed in bar 2 (`misses_bar2_change_voice`, `confuses_bar1_and_bar2`, `backbeat_on_1_and_3`).
  4. `step_sequencer_16` (2-bar mode, 3 tracks `kick`/`snare`/`hat`, `snare`/`hat` locked, `bar2Starter: copy_bar1`, `judge: [hits]`, 100 bpm): add a bar-2 `4&` + `4a` kick anticipation into bar 1 beat 1.
  5. `step_sequencer_16` (2-bar mode, 3 tracks `kick`/`hat` locked, `snare` `copy_bar1`, `judge: [hits, velocity]`, 96 bpm): add a bar-2 `4e` ghost + `4&` accented snare response.
  6. `audio_ab_compare` (2-bar clips, `focusTag: hits`): subtle 2-voice bar-2 response that preserves backbeat anchor vs. cluttered bar-2 overfill that obscures the groove (`overfilled_turnaround`).
  7. `step_sequencer_16` (2-bar mode, 3 tracks `kick`/`snare`/`hat` all editable starting from `copy_bar1`, `judge: [hits]`, 104 bpm): transcribe a 2-voice bar-2 variation from `play target`.
- **diagnostic distractors:** `misses_bar2_change_voice`, `confuses_bar1_and_bar2`, `overfilled_turnaround`.

#### 3.2 `u3-space-and-dropouts` (`5 min`, 6 steps)
- `teaches: [space-and-dropouts]`, `uses: [open-hat-choke, two-bar-variation]`
- **theory anchor:** subtraction creates anticipation as powerfully as addition. dropping beat-4 `kick`/`hat` or lifting `4&` with an `open_hat` (choked by bar 1 beat 1) makes the downbeat return hit harder—a core live-jamming move.
- **block sequence:**
  1. `audio_ab_compare` (2-bar clips, `focusTag: hits`): continuous dense bar 2 vs. beat-4 dropout + `4&` `open_hat` lift resolving to bar 1 beat 1 at 112 bpm.
  2. `markdown_callout` (with 2-bar `audioPreview`): explains rhythmic breathing room and how muting beat 4 launches bar 1 beat 1.
  3. `multiple_choice` (with 2-bar `audio`): diagnose why a bar-2 dropout increases impact on the loop restart (`thinks_more_hits_more_energy`, `open_hat_unchoked_bleed`, `confuses_dropout_with_tempo_drop`).
  4. `step_sequencer_16` (2-bar mode, 4 tracks `kick`/`snare`/`hat`/`open_hat`, `bar2Starter: copy_bar1`, `judge: [hits]`, 110 bpm): strip beat-4 `hat` and `kick` in bar 2 and place a `4&` `open_hat` lift.
  5. `audio_ab_compare` (2-bar clips, `focusTag: hits`): clean beat-4 breath vs. cluttered beat-4 16th spam (`overfilled_turnaround`).
  6. `step_sequencer_16` (2-bar mode, 4 tracks `kick`/`snare`/`hat`/`open_hat`, `bar2Starter: copy_bar1`, `judge: [hits]`, 106 bpm): transcribe a bar-2 dropout + `snare` beat-4 stop + `4&` `open_hat` turnaround by ear.
- **diagnostic distractors:** `overfilled_turnaround`, `thinks_more_hits_more_energy`, `open_hat_unchoked_bleed`.

#### 3.3 `u3-turnaround-fills` (`6 min`, 6 steps)
- `teaches: [turnaround-fills]`, `uses: [space-and-dropouts, ghost-snare-pickups]`
- **theory anchor:** clean beat-4 (`13–16`) and half-bar (`9–16`) fills follow a 3-part arc: clear the `hat` timekeeper, descend from `snare` into `tom` with rising velocity (`x -> X`) toward step 16, and resolve decisively on bar 1 beat 1.
- **block sequence:**
  1. `audio_ab_compare` (2-bar clips, `focusTag: hits`): resolving `snare -> tom` beat-4 turnaround vs. cluttered flat-16th overfill that smothers bar 1 beat 1 at 104 bpm.
  2. `markdown_callout` (with 2-bar `audioPreview`): names the beat-4 / half-bar turnaround arc (`clear hat -> snare into tom -> rising velocity -> land on bar 1`).
  3. `multiple_choice` (with 2-bar `audio`): identify where the fill begins (beat 3 vs. beat 4) and its voice contour (`snare -> tom`) (`overfilled_turnaround`, `confuses_fill_start_beat`, `inverts_snare_tom_order`).
  4. `step_sequencer_16` (2-bar mode, 4 tracks `kick`/`snare`/`hat`/`tom`, `kick`/`hat` locked with beat-4 hat cleared, `bar2Starter: copy_bar1`, `judge: [hits, velocity]`, 104 bpm): transcribe a beat-4 `snare` (`"....|X...|....|Xx.."`) into `tom` (`"....|....|....|..xX"`) turnaround.
  5. `audio_ab_compare` (2-bar clips, `focusTag: velocity`): flat `xxxx` tom fill vs. crescendo `g.xX` turnaround fill at 102 bpm.
  6. `step_sequencer_16` (2-bar mode, 4 tracks `kick`/`snare`/`hat`/`tom`, all bar-2 tracks editable from `copy_bar1`, `judge: [hits, velocity]`, 100 bpm): transcribe a half-bar (`beats 3–4`) dropout + `snare -> tom` turnaround fill from `play target`.
- **diagnostic distractors:** `overfilled_turnaround`, `confuses_fill_start_beat`, `inverts_snare_tom_order`, `accent_hierarchy_flat`.

#### 3.4 `u3-staged-phrase-transcription` (`7 min`, 6 steps)
- `teaches: [staged-phrase-transcription]`, `uses: [sixteenth-swing-pocket, turnaround-fills]`
- **theory anchor (Units 1–3 fundamentals capstone):** applies the complete two-stage workflow (Stage 1 feel lock outside grid -> Stage 2 1-bar groove + 2-bar variation/fill transcription with feel locked) on unseen grooves.
- **block sequence:**
  1. `feel_matcher` (`RFC-002`, `judge: [bpm, swing]`, `allowOctaveFlip: true`, target `92 bpm` + `pocket (0.50)`, initial `125 bpm` + `straight`): Stage 1 lock on unseen swung funk phrase.
  2. `step_sequencer_16` (1-bar blank, 3 tracks `kick`/`snare`/`hat`, locked `92 bpm`, locked `swing: 0.50`, `judge: [hits, velocity]`): Stage 2 bar-1 groove transcription of the same clip.
  3. `step_sequencer_16` (2-bar mode, 4 tracks `kick`/`snare`/`hat`/`tom`, `bar1` = locked groove from step 2, `bar2` editable from `copy_bar1`, `judge: [hits, velocity]`): Stage 2 bar-2 turnaround fill transcription.
  4. `feel_matcher` (`RFC-002`, `judge: [bpm, swing]`, `allowOctaveFlip: true`, target `148 bpm` half-time + `straight (0.00)`, initial `80 bpm` + `pocket`): Stage 1 lock testing the half-time octave trap.
  5. `multiple_choice` (with 2-bar `audio`): identify which single-track mutation transforms the straight groove into a live breakdown (`misses_bar2_change_voice`, `half_time_double_time_confusion`, `open_hat_unchoked_bleed`).
  6. `step_sequencer_16` (2-bar mode, 4 tracks `kick`/`snare`/`hat`/`open_hat`, `bar1` locked 148 bpm half-time groove, `bar2` editable from `copy_bar1`, `judge: [hits]`, locked `148 bpm`, `swing: 0.0`): Stage 2 bar-2 syncopated lift + `open_hat` turnaround.
- **diagnostic distractors:** `tempo_half_time_octave`, `straight_vs_swing_missed`, `ghost_as_full_hit`, `overfilled_turnaround`.

## 7. review pool strategy (Units 1–3)

Every concept owns one pool file `curricula/drum-sequencing/pools/<conceptId>.yaml` containing **4–6 distinct interactive items** (`audio_ab_compare`, `multiple_choice`, `step_sequencer_16`, and `feel_matcher` where applicable). Pools follow strict transfer & anti-boredom rules:

- **Mixed angles per pool:** each 5-item pool targets roughly 1 `audio_ab_compare` discrimination, 1 `multiple_choice` misconception check, and 2–3 `step_sequencer_16` / `feel_matcher` active recall items with unseen patterns (never copy-pasted from the teaching lesson).
- **Safe `variation` ranges:**
  - `kits: ['808']` on all v1 pools (matches `DrumKitSchema` until additional synth kits ship).
  - `bpm` ranges stay musically legible for the pattern (`±10–15%` around canonical tempo) and are **never** randomized on `multiple_choice` items that ask for a specific BPM band or on `audio_ab_compare` `focusTag: tempo` items where variation could collapse the `>= 10%` JND gap.
  - `swing` ranges stay `[0, 0]` on straight-feel/tresillo/cumbia/punk items and `[0.45, 0.65]` on swung-pocket items; **never** randomize `swing` across the straight-vs-swung boundary on an item whose contrast is `swing`.

| unit | `conceptId` | items | block mix | safe `variation` ranges (`kits: ['808']`) |
| :--- | :--- | :---: | :--- | :--- |
| U1 | `quarter-note-pulse` | 5 | 1 AB, 1 MC, 3 seq (`hits`) | `bpm: [90, 128]`, `swing: [0, 0]` |
| U1 | `backbeat-gravity` | 5 | 1 AB, 1 MC, 3 seq (`hits`) | `bpm: [88, 124]`, `swing: [0, 0]` |
| U1 | `eighth-sixteenth-subdivisions` | 5 | 1 AB, 1 MC, 3 seq (`hits`) | `bpm: [86, 118]`, `swing: [0, 0]` |
| U1 | `open-hat-choke` | 5 | 1 AB, 1 MC, 3 seq (`hits`) | `bpm: [104, 130]`, `swing: [0, 0]` |
| U1 | `tempo-feel-framing` | 5 | 1 AB, 2 MC, 2 feel (`bpm`) | fixed per item (no BPM jitter on band checks) |
| U1 | `three-pass-transcription` | 5 | 1 MC, 4 seq (`hits`, 3–4 tracks) | `bpm: [90, 122]`, `swing: [0, 0]` |
| U2 | `kick-anticipation` | 5 | 1 AB, 1 MC, 3 seq (`hits`) | `bpm: [86, 114]`, `swing: [0, 0.2]` (straight items `[0, 0]`) |
| U2 | `velocity-hierarchy` | 5 | 1 AB, 1 MC, 3 seq (`hits, velocity`) | `bpm: [88, 116]`, `swing: [0, 0]` |
| U2 | `ghost-snare-pickups` | 5 | 1 AB, 1 MC, 3 seq (`hits, velocity`) | `bpm: [84, 108]`, `swing: [0, 0.35]` (non-swing items) |
| U2 | `sixteenth-swing-pocket` | 6 | 2 AB, 1 MC, 2 feel (`swing`/`bpm+swing`), 1 seq (`hits, velocity`) | `bpm: [80, 104]`; `swing` fixed per item |
| U2 | `tresillo-clave-pulse` | 5 | 1 AB, 1 MC, 3 seq (`hits`, `rim`+`kick`) | `bpm: [92, 116]`, `swing: [0, 0]` |
| U3 | `two-bar-variation` | 5 | 1 AB (2-bar), 1 MC, 3 seq (2-bar `hits`/`velocity`) | `bpm: [88, 118]`, `swing: [0, 0]` |
| U3 | `space-and-dropouts` | 5 | 1 AB (2-bar), 1 MC, 3 seq (2-bar `hits`, `open_hat`) | `bpm: [96, 124]`, `swing: [0, 0]` |
| U3 | `turnaround-fills` | 5 | 1 AB (2-bar), 1 MC, 3 seq (2-bar `hits, velocity`, `tom`) | `bpm: [90, 116]`, `swing: [0, 0]` |
| U3 | `staged-phrase-transcription` | 6 | 2 feel (`bpm+swing`), 1 MC, 3 seq (1-bar & 2-bar `hits, velocity`) | `bpm` fixed on feel items; `[86, 118]` on pure seq items |

## 8. applied genre lenses roadmap: Units 4–5

Units 4–5 require **zero new blocks or voices**—they apply Units 1–3 to the owner's musical palette so the learner builds an internalized library of live-playable skeletons:

### Unit 4 (`unit-4-boom-bap-breakbeat`): applied lenses — boom-bap, punk & breakbeats

1. **`u4-boom-bap-pocket`** (`6 min`) — `teaches: [boom-bap-skeleton]`, `uses: [sixteenth-swing-pocket, two-bar-variation]`. 82–92 bpm, `swing: 0.55–0.70`; accented `hat` + swung `g` 16ths, `2a`/`3&` kicks, `2a`/`3e`/`4a` ghost snares, `rim` cross-stick. Includes honest boundary callout on unquantized J Dilla micro-timing & sample grit.
2. **`u4-punk-skank-dbeat`** (`5 min`) — `teaches: [punk-skank-dbeat]`, `uses: [tempo-feel-framing, kick-anticipation]`. 95–110 bpm double-time framing (`190–220 bpm` feel), `swing: 0`; transformative edit from skank beat (`1, 2, 3, 4` kick + `&` snare) into Discharge D-beat gallop (`"X..x|.x..|X..x|.x.."`) with `open_hat` crash accents.
3. **`u4-amen-think-breaks`** (`6 min`) — `teaches: [classic-breakbeat-skeletons]`, `uses: [ghost-snare-pickups, space-and-dropouts]`. 136–170 bpm, `swing: 0`; 3-track Amen Break (bar 1 anchor -> bar 3 delayed `4&` snare in 2-bar mode) and Think Break (`1, 3, 3a` kick + `Xgxg` 16th hat shimmer).
4. **`u4-breakcore-cell-chops`** (`6 min`) — `teaches: [four-beat-cell-rearrangement]`, `uses: [classic-breakbeat-skeletons, turnaround-fills]`. 165–185 bpm, `swing: 0`; treats rows 1–4 of the 4×4 grid as chop cells `[A][B][C][D]` and builds bar-2 rearrangements (`[A][B][B][D']` + `open_hat` crash stab). Includes honest boundary callout on 32nd/64th tracker drill stutters and sample pitch/reverse chops.

### Unit 5 (`unit-5-latin-live-remix`): applied lenses — latin grooves & live transfer

1. **`u5-dembow-skeleton`** (`5 min`) — `teaches: [dembow-skeleton]`, `uses: [tresillo-clave-pulse, two-bar-variation]`. 92–100 bpm, `swing: 0`; 4-on-floor `kick` interlocked with `3+3+2` `snare`/`rim` (`"...X|..x.|...X|..x."`) + 2-bar kick-dropout turnarounds.
2. **`u5-electronic-cumbia`** (`6 min`) — `teaches: [electronic-cumbia-skeleton]`, `uses: [tresillo-clave-pulse, velocity-hierarchy, turnaround-fills]`. 96–106 bpm, `swing: 0–0.15`; `hat` `X.xx` `chucu-chucu` velocity contour, weighted `kick`, woody offbeat `&` `rim` (*cáscara*), and 2-bar beat-4 dropout + `tom` turnaround (swapping `snare` out to hold `<= 4` tracks). Includes honest boundary callout on acoustic güiro scrape texture, conga hand articulations, and dub delay sends.
3. **`u5-live-groove-transfer`** (`7 min`) — `teaches: [cross-genre-groove-transfer]`, `uses: [staged-phrase-transcription, boom-bap-skeleton, four-beat-cell-rearrangement, electronic-cumbia-skeleton]`. Course capstone: Stage 1 feel locks + Stage 2 blank transcriptions across all three palettes, plus a 2-bar live layer-mutation drill (e.g., flipping straight 8th `hat` into cumbia `X.xx` or mutating skank kick into D-beat).
