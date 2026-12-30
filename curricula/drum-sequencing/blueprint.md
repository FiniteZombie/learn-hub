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
   - **Shipped status:** both `RFC-001` (`step_sequencer_16`) and `RFC-002` (`feel_matcher`) are shipped in `src/contract/`, so Units 1–5 use `feel_matcher` directly without Phase 2a fallbacks.

## 4. live Unit 1 vs. sequential Units 2–5 rollout (ID ledger plan)

- **Currently live on `main` (Unit 1 shipped):**
  - `curricula/drum-sequencing/course.yaml` declares `unit-1-grid-pulse` (6 lessons, 6 concepts) with `upcomingUnits` tracking Units 2–5.
  - Phase 0 placeholder IDs (`pulse-check`, `placeholder-loop`) are retired under `retired.concepts` and `retired.lessons` in `curricula/ids.ledger.json` (never deleted or reused), so stored user progress migrates cleanly on load.
- **Sequential ID ledger rollout for Units 2–5:**
  - As each unit (`unit-2-syncopation-pocket` through `unit-5-latin-live-remix`) ships, register every new `conceptId` and `lessonId` in `curricula/ids.ledger.json`, append the unit and its concepts to `course.yaml`, and remove the matching entry from `upcomingUnits`.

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

## 6. detailed specification: Units 1–5

Every lesson below follows the playbook's **sound-before-symbol** arc (contrastive listening -> short verbal naming -> misconception diagnosis -> fading partial/blank construction), caps active tracks at `<= 4`, keeps `shuffleOptions: true` on all `multiple_choice` steps with snake_case `diagnosticTag`s on every distractor, avoids back-to-back `markdown_callout` steps, and avoids >2 consecutive identical graded block types.

### Unit 1 (`unit-1-grid-pulse`): pulse, backbeat & the 16-step grid

**Unit goal:** internalize the 4×4 beat-by-subdivision grid (`1 e & a`), downbeat vs. backbeat gravity, 8th vs. 16th hi-hat density, `open_hat` choke mechanics, Stage 1 tempo/half-time framing, and Stage 2 3-pass straight groove transcription.

#### 1.1 `u1-pulse-and-grid` (`4 min`, 6 steps)
- `teaches: [quarter-note-pulse]`, `uses: []`
- **theory anchor:** one 4/4 bar = 4 beats × 4 sixteenths (`1, 5, 9, 13` = column `1` of rows 1–4 on the 4×4 grid).
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: hits`): steady 4-on-the-floor `kick` (`"X...|X...|X...|X..."`) vs. missing beat 3 (`"X...|X...|....|X..."`) at 110 bpm.
  2. `markdown_callout` (with `audioPreview`): names beats 1–4 as the 4 rows of the 4×4 grid (`1 e & a` columns) and column 1 as the downbeat anchor.
  3. `step_sequencer_16` (1 track `kick`, `allowPlayTarget: false`, `judge: [hits]`, empty starter): place beat 3 directly on row 3, col 1 of the 4×4 grid.
  4. `multiple_choice` (with `audio`): diagnose a heard clip missing beat 4 (`misses_beat_4_drop`, `confuses_beat_2_and_4`, `miscounts_bar_length`).
  5. `step_sequencer_16` (1 track `kick`, `judge: [hits]`, `starterTracks` has beats 1, 2, 3 pre-filled): complete the steady four-on-the-floor pulse by adding beat 4.
  6. `step_sequencer_16` (1 track `kick`, `judge: [hits]`, blank reference-clip transcription at 104 bpm): transcribe a 2-hit (`1 & 3`) vs. 4-hit kick pulse from `play target`.
- **diagnostic distractors:** `misses_beat_4_drop`, `confuses_beat_2_and_4`, `miscounts_bar_length`.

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
  3. `step_sequencer_16` (1 track `hat`, `allowPlayTarget: false`, `judge: [hits]`, `hat` starter `"x...|....|....|...."`): place offbeat `&` plus 16ths `e` and `a` directly on beat 1 of the 4×4 grid.
  4. `step_sequencer_16` (3 tracks `kick`/`snare` locked, `hat` partial on beats 1–2, `judge: [hits]`): complete straight 8th-note hats across beats 3–4.
  5. `multiple_choice` (with `audio`): hear a 96 bpm 16th-hat groove and identify why it feels busier than an identical-BPM 8th-hat groove (`mistakes_density_for_higher_bpm`, `confuses_eighths_with_sixteenths`, `attributes_energy_to_snare`).
  6. `step_sequencer_16` (3 tracks `kick`/`snare` locked, `hat` starter = 8ths, `judge: [hits]`, 92 bpm): transform 8th-note hats into driving 16ths (`xxxx`) to match `play target`.
  7. `step_sequencer_16` (3 tracks `kick`/`snare` locked, `hat` blank, `judge: [hits]`, 106 bpm): transcribe a broken 8th/16th hat groove (`"x.xx|x.x.|x.xx|x.x."`) by ear.
- **diagnostic distractors:** `mistakes_density_for_higher_bpm`, `confuses_eighths_with_sixteenths`, `attributes_energy_to_snare`.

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

#### 1.5 `u1-tempo-feel-framing` (`6 min`, 9 steps)
- `teaches: [tempo-feel-framing]`, `uses: [backbeat-gravity, eighth-sixteenth-subdivisions]`
- **theory anchor (Stage 1 ear-transcription foundation + hands-on grid-strategy contrast):** separates raw BPM band from backbeat framing and teaches *why* producers pick each framing on a 16-step grid: **half-time** (`~140–170 bpm`, snare on beat 3) keeps a slow `~75 bpm` nod (1 backbeat/bar) while doubling grid resolution for rapid 16th hat rolls & tight pickups; **standard** (`~80–130 bpm`, snare on `2 & 4`) balances 2 backbeats/bar with 16th detail; **double-time** (`~90–110 bpm`, snare on every `&`) packs 4 backbeats/bar (`~200 bpm` rush) with coarser spacing. Every half-time listening check pairs beat-3 snare framing with rapid 16th hat bursts (and `patternPreview` on MCs) so no blind question marks an acoustically octave-equivalent framing wrong.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: tempo`): 88 bpm vs. 118 bpm identical groove (34% separation, well above 6–9% beginner JND).
  2. `markdown_callout` (with 150 bpm half-time `audioPreview` featuring rapid 16th hat burst `"x.x.|x.xx|x.x.|xxxx"`): explains the 16-step grid-resolution trade-off across half-time, standard, and double-time framing.
  3. `audio_ab_compare` (`focusTag: hits`): 150 bpm half-time (`bars: 2`, snare on beat 3, rapid 16th hat burst `"x.x.|x.xx|x.x.|xxxx"`) vs. 75 bpm standard backbeat (`bars: 1`, snare on `2 & 4`, straight 8th hats `"x.x.|x.x.|x.x.|x.x."`).
  4. `step_sequencer_16` (`judge: [hits]`, `allowPlayTarget: true`, 3 tracks `kick`/`hat` locked, `snare` blank, 148 bpm): hands-on half-time build placing the single beat-3 snare against rapid 16th hats.
  5. `multiple_choice` (`shuffleOptions: true`, `audio` + `patternPreview` at 156 bpm half-time with rapid 16th hat burst): diagnose *why* to frame this slow-nod groove as 156 bpm half-time (`half_time_double_time_confusion`, `misunderstands_grid_resolution`, `confuses_eighths_with_sixteenths`).
  6. `step_sequencer_16` (`judge: [hits]`, `allowPlayTarget: true`, 3 tracks `kick`/`hat` locked, `snare` blank, 98 bpm): hands-on double-time skank build placing snare on every `&` offbeat.
  7. `multiple_choice` (`shuffleOptions: true`, `audio` + `patternPreview` at 100 bpm double-time skank): diagnose the trade-off of 100 bpm double-time framing (`confuses_half_time_with_double_time`, `backbeat_on_1_and_3`, `half_time_double_time_confusion`).
  8. `feel_matcher` (`RFC-002`, `judge: [bpm]`, `allowOctaveFlip: true`, target `140 bpm` half-time with rapid 16th hat burst, initial `90 bpm`, tolerance `±11 bpm`).
  9. `feel_matcher` (`RFC-002`, `judge: [bpm]`, `allowOctaveFlip: false`, target `115 bpm`, initial `85 bpm`, tolerance `±9 bpm`).
- **diagnostic distractors:** `half_time_double_time_confusion`, `confuses_half_time_with_double_time`, `misunderstands_grid_resolution`, `confuses_eighths_with_sixteenths`, `backbeat_on_1_and_3`, `tempo_half_time_octave`, `tempo_double_time_octave`.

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

---

### Unit 4 (`unit-4-boom-bap-breakbeat`): applied lenses — boom-bap, punk & breakbeats

**Unit goal:** apply Units 1–3 fundamentals (`16th swing`, `X`/`x`/`g` dynamics, double-time framing, `open_hat` choke, and 2-bar call-and-response) to three live-playable genre skeletons—boom-bap/lofi hip-hop, punk skank & D-beat, and classic Amen/Think breakbeats + 4-beat cell chops—while naming exact DAW/tracker scope boundaries.

#### 4.1 `u4-boom-bap-pocket` (`6 min`, 7 steps)
- `teaches: [boom-bap-skeleton]`, `uses: [sixteenth-swing-pocket, two-bar-variation]`
- **theory anchor:** boom-bap/lofi pocket (`82–92 bpm`, `swing: 0.50–0.65` = `58%–61%` MPC) locks three fundamentals together: odd-step (`e`/`a`) hits so global 16th swing grabs the groove (`2a` kick, `2a`/`3e`/`4a` `g` ghost snares, `2a`/`4a` `g` hats), `X`/`x`/`g` dynamic hierarchy so `2 & 4` backbeats dominate, and a spacious bar-2 response (beat-4 `hat` cleared on `4&`/`4a` so dry woody `rim` on `4&` and ghost `kick` on `4a` stay completely unmasked on phone speakers).
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: swing`, `bars: 2`, `bpm: 86`, 3 tracks): identical boom-bap skeleton (`kick: "X...|...x|..x.|...."`, `snare: "....|X..g|.g..|X..g"`, `hat: "X.x.|X.xg|X.x.|X.xg"`) at straight `swing: 0.0` vs. swung pocket `swing: 0.60` (delta `0.60 >= 0.35` JND; odd-step `2a`/`3e`/`4a` hits make the swing unmistakable).
  2. `feel_matcher` (`judge: [bpm, swing]`, `allowOctaveFlip: false`, `swingPresets: ['straight', 'pocket', 'shuffle']`, target `86 bpm` + `pocket` (`0.50`), initial `110 bpm` + `straight` (`0.00`), `bpmTolerance: 8`, 3-track boom-bap groove with odd-step hits): Stage 1 ear lock on boom-bap tempo band and `58%` pocket outside the grid.
  3. `markdown_callout` (with `audioPreview` at `86 bpm`, `swing: 0.60`, `bars: 2`): names the boom-bap skeleton (`2a`/`3&` syncopated kicks, `g` ghost snares, `X.xg` hats) and states the **honest DAW/hardware boundary** — *transfers directly*: quantized `2a`/`3&` kick architecture, `X`/`x`/`g` dynamic pocket, and `58%` MPC swing; *where the 16-step phone synth stops*: unquantized per-hit J Dilla "drunk" micro-timing (rushing kicks while dragging snares 10–25 ms independently) and vinyl/tape grit, which belong in an unquantized MPC/pad controller or DAW MIDI nudge.
  4. `multiple_choice` (with 2-bar contrast `audio`, `bars: 2`, `bpm: 86`, `swing: 0.60`, `resolveDownbeat: false`, `tags: [ghost_note]`, `shuffleOptions: true`): Bar 1 plays the swung boom-bap pocket (`snare: "....|X..g|.g..|X..g"`); Bar 2 plays the same groove with the `2a`/`3e`/`4a` pickups raised to full `X` (`snare: "....|X..X|.X..|X..X"`). Diagnose why Bar 2 loses its laid-back head-nod pocket (auditory/functional options, no verbal row/col labels):
     - correct: `ghost snares turned into full-volume hits`
     - distractors: `straight_vs_swing_missed` (`16th swing switched off into straight time`), `syncopated_kick_pulled_to_downbeat` (`syncopated kick snapped onto beat 3`), `confuses_swing_with_tempo` (`bpm sped up so the groove rushes`).
  5. `step_sequencer_16` (1-bar guided partial, locked `bpm: 86`, locked `swing: 0.60`, 3 tracks `kick`/`snare`/`hat`, `lockedTracks: [hat]` `"X.x.|X.xg|X.x.|X.xg"`, `starterTracks` pre-fills `kick: "X...|....|....|...."` and `snare: "....|X...|....|X..."`, `initialFocusTrack: kick`, `judge: [hits, velocity]`, `tags: [ghost_note]`): Stage 2 partial build — add the swung `2a`/`3&` kicks (`"X...|...x|..x.|...."`) and `2a`/`3e`/`4a` `g` ghost snares (`"....|X..g|.g..|X..g"`).
  6. `audio_ab_compare` (2-bar clips, `bars: 2`, `resolveDownbeat: true`, `focusTag: hits`, `bpm: 86`, `swing: 0.60`, 4 tracks `kick`/`snare`/`hat`/`rim`): Bar 1 in both clips is `kick: "X...|...x|..x.|...."`, `snare: "....|X..g|.g..|X..."`, `hat: "X.x.|X.xg|X.x.|X.xg"`, `rim: "....|....|....|...."`. Clip A repeats Bar 1 verbatim via explicit `bar2Tracks === tracks` (ensuring matching 33-step downbeat resolution); Clip B clears `hat` on `4&`/`4a` (`"X.x.|X.xg|X.x.|X..."`), places dry woody `rim` unmasked on `4&` (`"....|....|....|..X."`), and adds an unmasked `4a` ghost `kick` pickup (`"X...|...x|..x.|...g"`) while holding `snare: "....|X..g|.g..|X..."` identical.
  7. `step_sequencer_16` (2-bar mode, `bar2Label: 'your variation'`, `bar2Starter: 'copy_bar1'`, locked `bpm: 86`, locked `swing: 0.60`, 4 tracks `kick`/`snare`/`hat`/`rim`, `bar1Context`: `kick: "X...|...x|..x.|...."`, `snare: "....|X..g|.g..|X..."`, `hat: "X.x.|X.xg|X.x.|X.xg"`, `rim: "....|....|....|...."`, `lockedTracks: [snare]`, `initialFocusTrack: rim`, `judge: [hits, velocity]`): transcribe the Bar-2 lofi response (`kick: "X...|...x|..x.|...g"`, `hat: "X.x.|X.xg|X.x.|X..."`, `rim: "....|....|....|..X."` — 2 quick taps + 2 long-presses, zero same-step overlap on `4&`/`4a`).
- **diagnostic distractors:** `straight_vs_swing_missed`, `swing_amount_mismatch`, `ghost_as_full_hit`, `syncopated_kick_pulled_to_downbeat`, `confuses_swing_with_tempo`, `accent_hierarchy_flat`, `sequencer_velocity_mismatch`.

#### 4.2 `u4-punk-skank-dbeat` (`5 min`, 7 steps)
- `teaches: [punk-skank-dbeat]`, `uses: [tempo-feel-framing, kick-anticipation]`
- **theory anchor:** double-time 16-step framing (`95–110 bpm`, straight `swing: 0`) puts `snare` on every `&` (`"..X.|..X.|..X.|..X."`) for a `190–220 bpm` punk feel while leaving `e`/`a` 16th slots open for the Discharge D-beat kick gallop (`"X..x|.x..|X..x|.x.."` = *boom-tah-boom-boom-tah* across two 2-beat cycles). Pairing downbeat `open_hat` crashes (`"X...|X...|X...|X..."`) with `&` closing `hat` (`"..x.|..x.|..x.|..x."`, zero simultaneous `hat`+`open_hat` collisions) gives crisp punk cymbal propulsion.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: hits`, `bars: 2`, `bpm: 100`, `swing: 0`, 3 tracks `kick`/`snare`/`hat`): square skank beat (`kick: "X...|X...|X...|X..."`) vs. Discharge D-beat gallop (`kick: "X..x|.x..|X..x|.x.."`) over identical `&` `snare` (`"..X.|..X.|..X.|..X."`) and 8th `hat` (`"x.x.|x.x.|x.x.|x.x."`).
  2. `feel_matcher` (`judge: [bpm]`, `allowOctaveFlip: true`, `targetBpm: 100`, `initialBpm: 195`, `bpmTolerance: 8`, `targetSwingPreset: 'straight'`, `initialSwingPreset: 'straight'`, 3-track skank beat): Stage 1 double-time octave-trap check — recognize `initialBpm: 195` runs twice as fast on a double-time grid and use `÷2` to lock onto `100 bpm` (`200 bpm` punk feel).
  3. `markdown_callout` (with `audioPreview` of the 4-track D-beat at `102 bpm`, `swing: 0`, `bars: 2`): explains double-time `&` snare framing, the `1, 1a, 2e` / `3, 3a, 4e` D-beat gallop transform, and the **honest DAW/hardware boundary** — *transfers directly*: exact double-time grid framing, kick gallop around `&` snares, and downbeat-crash-choked-on-`&` cymbal phrasing; *where the 16-step phone synth stops*: acoustic snare flam/rim-buzz, thrashy crash-ride wash, and slight live drummer rush (explore acoustic kits or overdriven drum bus saturation in a DAW).
  4. `multiple_choice` (with 2-bar contrast `audio`, `bars: 2`, `bpm: 102`, `swing: 0`, `resolveDownbeat: false`, read-only 1×16 horizontal `patternPreview` of the D-beat bar—never called a "4×4 grid"—`shuffleOptions: true`): Bar 1 plays the skank beat (`kick: "X...|X...|X...|X..."`); Bar 2 switches `kick` to the D-beat gallop (`"X..x|.x..|X..x|.x.."`) over identical `&` `snare` and 8th `hat`. Diagnose what creates Bar 2's forward gallop (functional rhythmic options, no verbal row/col labels):
     - correct: `kicks shift into a 1a-to-2e double gallop`
     - distractors: `half_time_double_time_confusion` (`bar 2 doubled bpm with identical kicks`), `backbeat_on_1_and_3` (`snare shifted onto beats 1 & 3`), `mistakes_density_for_higher_bpm` (`kicks stayed square, hats doubled to 16ths`).
  5. `step_sequencer_16` (1-bar transformative edit, locked `bpm: 100`, locked `swing: 0`, 3 tracks `kick`/`snare`/`hat`, `lockedTracks: [snare, hat]`, `starterTracks` pre-fills skank `kick: "X...|X...|X...|X..."`, `initialFocusTrack: kick`, `judge: [hits]`): mutate the skank beat into the D-beat gallop (`kick: "X..x|.x..|X..x|.x.."`) without touching `snare` or `hat`.
  6. `audio_ab_compare` (`focusTag: hits`, `tags: [open_hat_choke]`, `bars: 2`, `bpm: 104`, `swing: 0`, 4 tracks `kick`/`snare`/`hat`/`open_hat`): contrasts a closed-hat-only D-beat (`hat: "x.x.|x.x.|x.x.|x.x."`) against downbeat `open_hat` crashes choked by `&` closed `hat` (`open_hat: "X...|X...|X...|X..."`, `hat: "..x.|..x.|..x.|..x."`).
  7. `step_sequencer_16` (1-bar blank Stage 2 transcription, locked `bpm: 104`, locked `swing: 0`, 4 tracks `kick`/`snare`/`hat`/`open_hat` all blank, `initialFocusTrack: kick`, `judge: [hits]`, `tags: [open_hat_choke]`): full 4-track D-beat transcription (`kick: "X..x|.x..|X..x|.x.."`, `snare: "..X.|..X.|..X.|..X."`, `hat: "..x.|..x.|..x.|..x."`, `open_hat: "X...|X...|X...|X..."`).
- **diagnostic distractors:** `tempo_double_time_octave`, `half_time_double_time_confusion`, `backbeat_on_1_and_3`, `mistakes_density_for_higher_bpm`, `syncopated_kick_pulled_to_downbeat`, `shift_off_by_one_16th`, `open_hat_unchoked_bleed`, `sequencer_hit_mismatch`.

#### 4.3 `u4-amen-think-breaks` (`6 min`, 7 steps)
- `teaches: [classic-breakbeat-skeletons]`, `uses: [ghost-snare-pickups, space-and-dropouts]`
- **theory anchor:** two foundational straight-feel (`swing: 0`) breakbeat skeletons at `136–170 bpm`: the **Amen Break** (`1, 1&, 3&, 3a` kick, `2a`/`3e`/`4a` `g` ghost snares, 8th `hat` ride, and a signature Bar-2 delayed `4&` snare hang) and the **Think Break** (`1, 3, 3a` kick, rolling ghost snares, and continuous `Xgxg` 16th `hat` shimmer that doubles top-end energy at identical BPM).
- **block sequence:**
  1. `audio_ab_compare` (2-bar clips, `bars: 2`, `resolveDownbeat: true`, `focusTag: hits`, `bpm: 156`, `swing: 0`, 3 tracks `kick`/`snare`/`hat`): Bar 1 is identical Amen anchor (`kick: "X.x.|....|..xx|...."`, `snare: "....|X..g|.g..|X..g"`, `hat: "x.x.|x.x.|x.x.|x.x."`); Clip A repeats Bar 1 verbatim via explicit `bar2Tracks === tracks` (matching 33-step resolution) while Clip B delays Bar 2's beat-4 snare to `4&` (`kick: "X.x.|....|..x.|...."`, `snare: "....|X..g|.g..|..X."`).
  2. `markdown_callout` (with 2-bar Amen `audioPreview`, `bars: 2`, `resolveDownbeat: true`, `bpm: 156`, `swing: 0`): compares the Amen skeleton (8th ride + `4&` snare hang) and Think skeleton (`1, 3, 3a` kick + `Xgxg` 16th shimmer), plus the **honest DAW/sampler boundary** — *transfers directly*: exact 16-step kick syncopation, `g` ghost-snare roll, `4&` snare displacement, and `Xgxg` dynamic hat contour; *where the 16-step phone synth stops*: acoustic break tambourine/vocal overtones, live ride bell wash, and pitched-up vinyl break timbre (layer sliced acoustic breaks in a DAW sampler once these skeletons are internalized).
  3. `step_sequencer_16` (1-bar guided partial, locked `bpm: 148`, locked `swing: 0`, 3 tracks `kick`/`snare`/`hat`, `lockedTracks: [hat]` `"x.x.|x.x.|x.x.|x.x."`, `starterTracks` pre-fills `kick: "X...|....|....|...."` and `snare: "....|X...|....|X..."`, `initialFocusTrack: kick`, `judge: [hits, velocity]`, `tags: [ghost_note]`): build the 1-bar Amen Break anchor (`kick: "X.x.|....|..xx|...."`, `snare: "....|X..g|.g..|X..g"`) by ear.
  4. `step_sequencer_16` (2-bar mode, `bar2Label: 'your variation'`, `bar2Starter: 'copy_bar1'`, locked `bpm: 156`, locked `swing: 0`, 3 tracks `kick`/`snare`/`hat`, `bar1Context` = Amen Bar 1 anchor, `lockedTracks: [hat]`, `initialFocusTrack: snare`, `judge: [hits, velocity]`, `tags: [ghost_note]`): edit Bar 2 into the classic Amen delayed-`4&` snare variation (`kick: "X.x.|....|..x.|...."`, `snare: "....|X..g|.g..|..X."`) resolving onto Bar 1 Beat 1.
  5. `multiple_choice` (with 2-bar subdivision-shift contrast `audio`, `bars: 2`, `bpm: 154`, `swing: 0`, `resolveDownbeat: false`, `shuffleOptions: true`): Bar 1 plays the Amen 8th-hat skeleton; Bar 2 shifts into the Think Break skeleton (`kick: "X...|....|X..x|...."`, `snare: "....|X..g|.g..|X..g"`, `hat: "Xgxg|Xgxg|Xgxg|Xgxg"`). Diagnose what drives Bar 2's rush of top-end energy (no verbal row/col labels):
     - correct: `hat shifts from 8ths to Xgxg 16ths`
     - distractors: `mistakes_density_for_higher_bpm` (`bpm jumped faster with 8th hats`), `ghost_as_full_hit` (`ghost snares became full-volume hits`), `straight_vs_swing_missed` (`heavy 16th swing turned on`).
  6. `audio_ab_compare` (`focusTag: velocity`, `bars: 2`, `bpm: 160`, `swing: 0`, 3 tracks `kick`/`snare`/`hat`): Think Break with flat robotic 16th hats (`"xxxx|xxxx|xxxx|xxxx"`) vs. contoured `Xgxg` shimmer (`"Xgxg|Xgxg|Xgxg|Xgxg"`) over identical `kick: "X...|....|X..x|...."` and `snare: "....|X..g|.g..|X..g"`.
  7. `step_sequencer_16` (1-bar backward-faded Stage 2 transcription, locked `bpm: 162`, locked `swing: 0`, 3 tracks `kick`/`snare`/`hat` all editable, `starterTracks` pre-fills downbeat anchors `kick: "X...|....|....|...."`, `snare: "....|X...|....|X..."`, and beats 1–3 shimmer `hat: "Xgxg|Xgxg|Xgxg|...."`, `initialFocusTrack: kick`, `judge: [hits, velocity]`, `tags: [ghost_note]`): complete the Think Break skeleton (`kick: "X...|....|X..x|...."`, `snare: "....|X..g|.g..|X..g"`, `hat: "Xgxg|Xgxg|Xgxg|Xgxg"` — 7 targeted long-presses + 2 quick taps, testing Think syncopation, ghost snares, and `Xgxg` shimmer without mobile popover fatigue).
- **diagnostic distractors:** `syncopated_kick_pulled_to_downbeat`, `ghost_as_full_hit`, `accent_hierarchy_flat`, `mistakes_density_for_higher_bpm`, `straight_vs_swing_missed`, `shift_off_by_one_16th`, `misses_bar2_change_voice`, `sequencer_velocity_mismatch`.

#### 4.4 `u4-breakcore-cell-chops` (`6 min`, 7 steps)
- `teaches: [four-beat-cell-rearrangement]`, `uses: [classic-breakbeat-skeletons, turnaround-fills]`
- **theory anchor:** breakcore slicing (`165–185 bpm`, straight `swing: 0`, femtanyl / metaroom lens) treats a 16-step Amen bar as four 4-step beat cells `[A][B][C][D]` (matching beats 1–4 on the 4×4 sequencer grid) and re-sequences or repeats cells in Bar 2—e.g. `[A][B][B][D']` or `[A][A][B][D']`—punctuated by an unmasked beat-3 `open_hat` crash stab (`hat` cleared on beat 3, snapping shut when `hat` resumes on beat 4) and a delayed `4&` snare turnaround back onto Bar 1 Beat 1.
- **block sequence:**
  1. `audio_ab_compare` (2-bar clips, `bars: 2`, `resolveDownbeat: true`, `focusTag: hits`, `bpm: 174`, `swing: 0`, 4 tracks `kick`/`snare`/`hat`/`open_hat`): Bar 1 is linear Amen `[A][B][C][D]` (`kick: "X.x.|....|..xx|...."`, `snare: "....|X..g|.g..|X..g"`, `hat: "x.x.|x.x.|x.x.|x.x."`, `open_hat: "....|....|....|...."`). Clip A repeats `[A][B][C][D]` via explicit `bar2Tracks === tracks` (matching 33-step resolution); Clip B chops Bar 2 into `[A][B][B][D']` (`kick: "X.x.|....|....|x..."`, `snare: "....|X..g|X..g|..X."`, `hat: "x.x.|x.x.|....|x.x."`, `open_hat: "....|....|X...|...."`) with a beat-3 `open_hat` crash stab (`kick` on `4` stays spectrally separated from `4&` `snare`).
  2. `markdown_callout` (with 2-bar `[A][B][C][D] -> [A][B][B][D']` `audioPreview`, `bars: 2`, `resolveDownbeat: true`, `bpm: 174`, `swing: 0`): maps beats 1–4 (the 4 rows of `step_sequencer_16`) to modular chop cells `[A][B][C][D]` and shows how doubling one cell + stabbing beat 3 with `open_hat` creates breakcore tension without random note spam.
  3. `feel_matcher` (`judge: [bpm]`, `allowOctaveFlip: true`, `targetBpm: 175`, `initialBpm: 90`, `bpmTolerance: 14`, `targetSwingPreset: 'straight'`, `initialSwingPreset: 'straight'`, `tracks` = Amen `[A][B][C][D]`, `bar2Tracks` = `[A][B][B][D']` chop): Stage 1 fast-tempo ear lock testing the half-time octave trap (`90 bpm` -> `×2` flip toward `175 bpm`).
  4. `multiple_choice` (with 2-bar `audio`, `bars: 2`, `bpm: 174`, `swing: 0`, `resolveDownbeat: true`, `shuffleOptions: true`): plays Bar 1 `[A][B][C][D]` -> Bar 2 `[A][B][B][D']`. Identify which cell rearrangement occurred in Bar 2 (cell-order labels, zero verbal row/col coordinates):
     - correct: `[A][B][B][D'] — beat-2 snare repeats on 3`
     - distractors: `confuses_chop_cell_order` (`[A][A][C][D] — beat-1 kick repeats on 2`), `overfilled_turnaround` (`[A][B][C][C] — beat-3 kick repeats on 4`), `half_time_double_time_confusion` (`bar 2 drops to half-time feel`).
  5. `step_sequencer_16` (2-bar mode, `bar2Label: 'your variation'`, `bar2Starter: 'copy_bar1'`, locked `bpm: 174`, locked `swing: 0`, 4 tracks `kick`/`snare`/`hat`/`open_hat`, `bar1Context` = Amen `[A][B][C][D]`, `lockedTracks: [hat, open_hat]` framing Bar 2's beat-3 crash `hat: "x.x.|x.x.|....|x.x."`, `open_hat: "....|....|X...|...."`, `initialFocusTrack: snare`, `judge: [hits, velocity]`, `tags: [ghost_note]`): guided chop — build `[A][B][B][D']` on `kick` (`"X.x.|....|....|x..."`) and `snare` (`"....|X..g|X..g|..X."`) inside the locked cymbal frame.
  6. `step_sequencer_16` (2-bar mode, `bar2Label: 'your fill'`, `bar2Starter: 'copy_bar1'`, locked `bpm: 176`, locked `swing: 0`, 4 tracks `kick`/`snare`/`hat`/`open_hat` all editable, `bar1Context` = Amen `[A][B][C][D]`, `initialFocusTrack: kick`, `judge: [hits, velocity]`, `tags: [ghost_note]`): Unit 4 capstone chop — transcribe the `[A][A][B][D']` stutter chop (`kick: "X.x.|X.x.|....|...."`, `snare: "....|....|X..g|..X."`, `hat: "x.x.|x.x.|....|x.x."`, `open_hat: "....|....|X...|...."`) across all 4 tracks from `play target`.
  7. `markdown_callout` (`emphasis: tip`, with 2-bar `[A][A][B][D']` `audioPreview`, `bars: 2`, `resolveDownbeat: true`, `bpm: 176`, `swing: 0`): **honest DAW/tracker boundary & Unit 4 transfer note** — *transfers directly*: slicing breaks into modular `[A][B][C][D]` beat cells, beat-3 crash stabs, and delayed `4&` bar-2 resolution; *where the 16-step pure-synth phone grid stops*: 32nd/64th-note tracker retrigger drills, pitch-ramped snare rolls, reversed slices, and distortion/bitcrush chains (explore Renoise/OpenMPT or a DAW sampler next).
- **diagnostic distractors:** `tempo_half_time_octave`, `half_time_double_time_confusion`, `confuses_chop_cell_order`, `overfilled_turnaround`, `ghost_as_full_hit`, `shift_off_by_one_16th`, `sequencer_velocity_mismatch`.

---

### Unit 5 (`unit-5-latin-live-remix`): applied lenses — latin grooves & live transfer

**Unit goal:** apply `3+3+2` tresillo cross-rhythms, `X`/`x`/`g` velocity contours, 2-bar dropouts/turnarounds, and two-stage ear transcription to Latin-infused electronic grooves (dembow and psychedelic electronic cumbia), then prove cross-genre ear-to-grid transfer and live single-layer remixing across all three course palettes.

#### 5.1 `u5-dembow-skeleton` (`5 min`, 7 steps)
- `teaches: [dembow-skeleton]`, `uses: [tresillo-clave-pulse, two-bar-variation]`
- **theory anchor:** dembow (`92–100 bpm`, straight `swing: 0`) locks a four-on-the-floor `kick` (`1, 2, 3, 4` = steps `1, 5, 9, 13`) against two half-bar `3+3+2` tresillo responses on `1a, 2&` and `3a, 4&` (steps `4, 7, 12, 15`: `"boom-ch-boom-chick"`). In 3-track mode, `snare` carries all four answers (`"...X|..x.|...X|..x."`). In 4-track mode, splitting dry woody `rim` (`1150 Hz` BPF, `28 ms`) on `1a, 3a` (`"...X|....|...X|...."`) and crisp `snare` (`1600 Hz` BPF, `160 ms`) on `2&, 4&` (`"....|..X.|....|..X."`) keeps mid-band timbres spectrally separate on phone speakers instead of stacking opposing velocities on identical steps. In 2-bar phrasing, dropping beat-4 `kick` and `hat` while answering with a `4e` + `4&` snare pickup launches bar 1 beat 1.
- **honest DAW/hardware scope:** the 16-step `kick` + `3+3+2` `rim`/`snare` skeleton and beat-4 dropout turnaround transfer 1-to-1 to any drum machine, tracker, or DAW; acoustic timbale rimshots, layered dancehall snare samples, and tuned sub-bass glides live in your DAW or sampler.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: hits`, `bpm: 96`, `swing: 0`, `bars: 2`, 3 tracks `kick`/`snare`/`hat`): square four-on-the-floor + `2 & 4` backbeat (`kick: "X...|X...|X...|X..."`, `snare: "....|X...|....|X..."`, `hat: "x.x.|x.x.|x.x.|x.x."`) vs. dembow interlock (`snare: "...X|..x.|...X|..x."`, identical `kick` and `hat`); prompt asks which clip interlocks the snare with the kick in a dembow pulse (`correctChoice: B`).
  2. `markdown_callout` (`emphasis: neutral`, `ctaLabel: continue`, with `audioPreview` at `96 bpm`, `swing: 0`, `bars: 2`, 4 tracks `kick: "X...|X...|X...|X..."`, `rim: "...X|....|...X|...."`, `snare: "....|..X.|....|..X."`, `hat: "x.x.|x.x.|x.x.|x.x."`): names the `kick` + `3+3+2` dembow interlock (`1a, 2&` and `3a, 4&`), explains why role-separating dry `rim` (`1a, 3a`) and wide `snare` (`2&, 4&`) keeps both timbres crisp on phone speakers, and states the 1-line DAW/sampler boundary.
  3. `multiple_choice` (`shuffleOptions: true`, with 2-bar contrast `audio` at `96 bpm`, `swing: 0`, `bars: 2`, `resolveDownbeat: false` + bar-2 `patternPreview` strip [never described as a "4x4 grid"]): bar 1 (`tracks`) plays square four-on-the-floor + `2 & 4` snare -> bar 2 (`bar2Tracks`) shifts `snare` to `"...X|..x.|...X|..x."`; prompt asks `"in this 2-bar clip, what shifts in bar 2 to create the dembow bounce?"`
     - correct: `"snare moves onto 1a, 2&, 3a, 4&"`
     - `tresillo_squared_to_onbeats`: `"snare doubles onto every beat with kick"`
     - `shift_off_by_one_16th`: `"snare shifts onto 1e, 2a, 3e, 4a"`
     - `confuses_kick_and_snare_roles`: `"kick drops beats 2 & 4; snare stays"`
  4. `step_sequencer_16` (1-bar guided split-timbre build, 4 tracks `kick`/`rim`/`snare`/`hat`, `lockedTracks: [kick, hat]`, `initialFocusTrack: rim`, `allowPlayTarget: true`, `judge: [hits]`, `bpm: 94`, `swing: 0`): transcribe dry `rim` (`"...X|....|...X|...."`) on `1a, 3a` and `snare` (`"....|..X.|....|..X."`) on `2&, 4&` against locked `kick` (`"X...|X...|X...|X..."`) and `hat` (`"x.x.|x.x.|x.x.|x.x."`).
  5. `step_sequencer_16` (1-bar blank 3-track transcription, 3 tracks `kick`/`snare`/`hat` all editable blank, `allowPlayTarget: true`, `judge: [hits]`, `bpm: 98`, `swing: 0`): build the portable 3-track dembow skeleton (`kick: "X...|X...|X...|X..."`, `snare: "...X|..x.|...X|..x."`, `hat: "x.x.|x.x.|x.x.|x.x."`) from `play target`.
  6. `audio_ab_compare` (2-bar clips with `bars: 2`, `resolveDownbeat: true`, `focusTag: hits`, `bpm: 96`, `swing: 0`, 4 tracks `kick`/`rim`/`snare`/`hat`):
     - shared Bar 1 (`tracks`): `kick: "X...|X...|X...|X..."`, `rim: "...X|....|...X|...."`, `snare: "....|..X.|....|..X."`, `hat: "x.x.|x.x.|x.x.|x.x."`
     - Clip A Bar 2 (`bar2Tracks`, overfilled beat 4): `kick: "X...|X...|X...|X..."`, `rim: "...X|....|...X|...."`, `snare: "....|..X.|....|xxxx"`, `hat: "x.x.|x.x.|x.x.|x.x."`
     - Clip B Bar 2 (`bar2Tracks`, clean dropout + double-snare turnaround): `kick: "X...|X...|X...|...."`, `rim: "...X|....|...X|...."`, `snare: "....|..X.|....|.xX."`, `hat: "x.x.|x.x.|x.x.|...."` (`correctChoice: B`)
  7. `step_sequencer_16` (2-bar mode, 4 tracks `kick`/`rim`/`snare`/`hat`, `bar1Context` = split-timbre dembow, `lockedTracks: [rim]`, `bar2Starter: copy_bar1`, `bar2Label: "your variation"`, `initialFocusTrack: kick`, `allowPlayTarget: true`, `judge: [hits]`, `bpm: 96`, `swing: 0`): carve the bar-2 beat-4 `kick` and `hat` dropout (`kick: "X...|X...|X...|...."`, `hat: "x.x.|x.x.|x.x.|...."`) and add the `4e` + `4&` snare pickup (`snare: "....|..X.|....|.xX."`) over locked `rim` (`"...X|....|...X|...."`).
- **diagnostic distractors:** `tresillo_squared_to_onbeats`, `shift_off_by_one_16th`, `confuses_kick_and_snare_roles`, `overfilled_turnaround`, `sequencer_hit_mismatch`.

#### 5.2 `u5-electronic-cumbia` (`6 min`, 7 steps)
- `teaches: [electronic-cumbia-skeleton]`, `uses: [tresillo-clave-pulse, velocity-hierarchy, turnaround-fills]`
- **theory anchor:** psychedelic electronic cumbia (inspired by Karen y Los Remedios, `96–106 bpm`, `swing: 0` to `0.10`) rides a four-part rhythmic interlock: `hat` plays the accented long-short-short `chucu-chucu` güiro rhythm (`"X.xx|X.xx|X.xx|X.xx"` = downbeat accent `X`, silent `e`, crisp `& a` pair), weighted `kick` sways on `1, 2&, 3, 4&` (`"X...|..x.|X...|..x."`), dry woody `rim` clicks every offbeat `&` (`"..X.|..X.|..X.|..X."`, *cáscara* — never colliding with `snare` on `2 & 4`), and `snare` anchors `2 & 4` (`"....|X...|....|X..."`). On 2-bar turnarounds, swapping `snare` out for `tom` (`"....|....|....|x.xX"`) keeps active tracks strictly `<= 4` while exposing the mid-low `tom` contour (`240 -> 132 Hz`) clearly after beat-4 `kick`/`hat`/`rim` drop out.
- **honest DAW/hardware scope:** the `X.xx` `chucu-chucu` velocity contour, swaying `1, 2&, 3, 4&` kick, offbeat `&` *cáscara* rim, and beat-4 `tom` turnaround transfer directly to any sequencer or DAW; physical güiro scrape friction, conga open/slap/heel-toe articulations, and dub tape-delay / spring-reverb throws are DAW/hardware layers.
- **block sequence:**
  1. `audio_ab_compare` (`focusTag: hits`, `bpm: 100`, `swing: 0`, `bars: 2`, 3 tracks `kick`/`hat`/`rim`): flat 16th hats (`hat: "xxxx|xxxx|xxxx|xxxx"`) vs. long-short-short cumbia `chucu-chucu` (`hat: "X.xx|X.xx|X.xx|X.xx"`) over identical `kick: "X...|..x.|X...|..x."` and `rim: "..X.|..X.|..X.|..X."` (`correctChoice: B`).
  2. `markdown_callout` (`emphasis: neutral`, `ctaLabel: continue`, with `audioPreview` at `100 bpm`, `swing: 0`, `bars: 2`, 4 tracks `kick: "X...|..x.|X...|..x."`, `snare: "....|X...|....|X..."`, `rim: "..X.|..X.|..X.|..X."`, `hat: "X.xx|X.xx|X.xx|X.xx"`): names the `X.xx` `chucu-chucu` (`1 . & a`), offbeat `&` woody `rim`, swaying `kick`, `<= 4`-track `snare`-for-`tom` turnaround swap, and 1-line acoustic güiro/conga/dub FX boundary.
  3. `multiple_choice` (`shuffleOptions: true`, with 2-bar contrast `audio` at `102 bpm`, `swing: 0`, `bars: 2`, `resolveDownbeat: false` + bar-2 `patternPreview` strip of `kick` and `hat`): bar 1 (`tracks`) plays straight 8th hats (`"x.x.|x.x.|x.x.|x.x."`) -> bar 2 (`bar2Tracks`) shifts `hat` to `"X.xx|X.xx|X.xx|X.xx"` over identical `kick` and `rim`; prompt asks `"in this 2-bar clip, what changes on the hi-hat in bar 2 to create the cumbia chucu-chucu?"`
     - correct: `"accent on each beat, silent e, quick & and a"`
     - `fills_e_into_flat_16ths`: `"fills every 16th slot including e"`
     - `cumbia_hat_flattened_to_8ths`: `"stays on straight 8ths with louder offbeats"`
     - `shift_off_by_one_16th`: `"hits each beat and e, leaving & and a silent"`
  4. `step_sequencer_16` (1-bar transformative edit, 3 tracks `kick`/`rim` locked, `hat` starter `"x.x.|x.x.|x.x.|x.x."`, `initialFocusTrack: hat`, `allowPlayTarget: true`, `judge: [hits, velocity]`, `bpm: 100`, `swing: 0`): add the `a` hits and long-press beats `1–4` to accent `X` (`hat: "X.xx|X.xx|X.xx|X.xx"` — 4 targeted long-presses, keeping mobile velocity input crisp) over locked `kick: "X...|..x.|X...|..x."` and `rim: "..X.|..X.|..X.|..X."`.
  5. `audio_ab_compare` (`focusTag: velocity`, `bpm: 104`, `swing: 0.1`, `bars: 2`, 4 tracks `kick`/`snare`/`hat`/`rim`): accented `"X.xx|X.xx|X.xx|X.xx"` `hat` vs. flat `"x.xx|x.xx|x.xx|x.xx"` `hat` over identical `kick`, `snare`, and `rim` (`correctChoice: A`, testing `accent_hierarchy_flat` sensitivity).
  6. `step_sequencer_16` (1-bar blank 4-track transcription, `kick`/`snare`/`hat`/`rim` all editable blank, `allowPlayTarget: true`, `judge: [hits]`, `bpm: 102`, `swing: 0.1`): transcribe the complete 4-track electronic cumbia groove (`kick: "X...|..x.|X...|..x."`, `snare: "....|X...|....|X..."`, `rim: "..X.|..X.|..X.|..X."`, `hat: "X.xx|X.xx|X.xx|X.xx"`) by ear using single-tap hit placement across four spectrally distinct voices.
  7. `step_sequencer_16` (2-bar mode, 4 tracks `kick`/`hat`/`rim`/`tom` — `snare` swapped out to hold `<= 4` active tracks — `bar1Context`: `kick: "X...|..x.|X...|..x."`, `hat: "X.xx|X.xx|X.xx|X.xx"`, `rim: "..X.|..X.|..X.|..X."`, `tom: "....|....|....|...."`; `bar2Starter: copy_bar1`, `bar2Label: "your fill"`, `initialFocusTrack: tom`, `allowPlayTarget: true`, `judge: [hits, velocity]`, `bpm: 100`, `swing: 0.1`): clear beat 4 on `kick` (`"X...|..x.|X...|...."`), `hat` (`"X.xx|X.xx|X.xx|...."`), and `rim` (`"..X.|..X.|..X.|...."`), then build the rising beat-4 `tom` turnaround (`"....|....|....|x.xX"` — 1 targeted long-press on step 16 `X` while copied bar-1 tokens preserve beats 1–3).
- **diagnostic distractors:** `fills_e_into_flat_16ths`, `cumbia_hat_flattened_to_8ths`, `accent_hierarchy_flat`, `shift_off_by_one_16th`, `overfilled_turnaround`, `sequencer_velocity_mismatch`.

#### 5.3 `u5-live-groove-transfer` (`7 min`, 7 steps)
- `teaches: [cross-genre-groove-transfer]`, `uses: [staged-phrase-transcription, boom-bap-skeleton, four-beat-cell-rearrangement, electronic-cumbia-skeleton]`
- **theory anchor (course capstone):** proves fluent two-stage ear transcription (`feel_matcher` Stage 1 -> locked-feel `step_sequencer_16` Stage 2) and single-layer live remixing across all three course palettes (boom-bap/lofi hip-hop, punk/breakbeat, and Latin/electronic cumbia). Changing one track at a time (e.g., mutating skank `kick` into D-beat gallop or flipping straight 8th `hat` into cumbia `X.xx` + offbeat `rim`) turns any internalized skeleton into a live performance engine.
- **honest DAW/hardware scope:** closing callout maps every transferable skill learned on the 16-step grid directly onto hardware drum machines, DAW piano rolls, and trackers while naming the four deliberate out-of-scope horizons (unquantized J Dilla per-hit micro-timing, 32nd/64th tracker sample stutters/pitch ramps, acoustic percussion & dub FX sends, and real-time pad finger-drumming).
- **block sequence:**
  1. `feel_matcher` (`judge: [bpm, swing]`, `allowOctaveFlip: false`, `swingPresets: [straight, pocket, shuffle]`, `targetBpm: 86`, `initialBpm: 116`, `bpmTolerance: 8` [`>= 5` min JND], `targetSwingPreset: pocket` [`0.50`], `initialSwingPreset: straight` [`0.00`], 3 tracks `kick`/`snare`/`hat`): **Palette 1 (boom-bap/lofi) Stage 1 unseen feel lock** on `kick: "X...|...x|..x.|...."`, `snare: "....|X..g|.g..|X..."`, `hat: "x.x.|x.xg|x.x.|x.x."` (odd-step `2a`/`3e` hits ensure clear `pocket` vs. `straight`/`shuffle` audibility).
  2. `step_sequencer_16` (1-bar blank transcription paired to Step 1, 3 tracks `kick`/`snare`/`hat` all editable blank, locked `bpm: 86`, locked `swing: 0.50`, `allowPlayTarget: true`, `judge: [hits, velocity]`, `tags: [ghost_note]`): **Palette 1 Stage 2 blank transcription** of `kick: "X...|...x|..x.|...."`, `snare: "....|X..g|.g..|X..."`, `hat: "x.x.|x.xg|x.x.|x.x."` (6 focused long-presses across `X` and `g` tokens; grades syncopated kick + ghost-snare pocket).
  3. `feel_matcher` (`judge: [bpm, swing]`, `allowOctaveFlip: true`, `swingPresets: [straight, pocket, shuffle]`, `targetBpm: 164`, `initialBpm: 82`, `bpmTolerance: 13` [`>= 10` min JND], `targetSwingPreset: straight` [`0.00`], `initialSwingPreset: pocket` [`0.50`], 3 tracks `kick`/`snare`/`hat`): **Palette 2 (breakbeat) Stage 1 unseen feel lock** testing the half-time octave trap (`82` -> `164 bpm` via `×2`) and straight vs. swung feel on `kick: "X...|....|X..x|...."`, `snare: "....|X..g|.g..|X..."`, `hat: "x.x.|x.x.|x.x.|x.x."` (odd-step `3a` kick + `2a`/`3e` ghost snares make `straight` vs. `pocket` unmistakable).
  4. `step_sequencer_16` (1-bar blank transcription paired to Step 3, 3 tracks `kick`/`snare`/`hat` all editable blank, locked `bpm: 164`, locked `swing: 0`, `allowPlayTarget: true`, `judge: [hits]`): **Palette 2 Stage 2 blank transcription** of the fast breakbeat skeleton (`kick: "X...|....|X..x|...."`, `snare: "....|X..g|.g..|X..."`, `hat: "x.x.|x.x.|x.x.|x.x."`) from `play target`.
  5. `multiple_choice` (`shuffleOptions: true`, with 2-bar contrast `audio` at `100 bpm`, `swing: 0`, `bars: 2`, `resolveDownbeat: false`, 3 tracks `kick`/`snare`/`hat`): bar 1 (`tracks`) plays punk skank (`kick: "X...|X...|X...|X..."`, `snare: "..X.|..X.|..X.|..X."`, `hat: "x.x.|x.x.|x.x.|x.x."`) -> bar 2 (`bar2Tracks`) mutates ONLY `kick` into Discharge D-beat gallop (`kick: "X..x|.x..|X..x|.x.."`, identical `snare` and `hat`); prompt asks `"in this 2-bar live jam, which single track mutates in bar 2 to flip skank into d-beat?"` — correct: `"kick shifts from quarter notes into the gallop"`; distractors: `"snare moves off the & offbeats onto beats 2 and 4"` (`confuses_kick_and_snare_roles`), `"tempo jumps up while all three tracks stay identical"` (`mistakes_density_for_higher_bpm`), `"hat switches from 8ths into continuous 16ths"` (`attributes_mutation_to_hat`).
  6. `step_sequencer_16` (2-bar live layer-mutation capstone, 4 tracks `kick`/`snare`/`hat`/`rim`, `bar1Context` = straight club groove `kick: "X...|X...|X...|X..."`, `snare: "....|X...|....|X..."`, `hat: "x.x.|x.x.|x.x.|x.x."`, `rim: "....|....|....|...."`; `lockedTracks: [kick, snare]`, `bar2Starter: copy_bar1`, `bar2Label: "your variation"`, `initialFocusTrack: hat`, `allowPlayTarget: true`, `judge: [hits, velocity]`, `bpm: 102`, `swing: 0`): **Palette 3 (Latin/electronic cumbia) live remix** — mutate bar-2 `hat` from straight 8ths into accented cumbia `"X.xx|X.xx|X.xx|X.xx"` and bring in offbeat `&` `rim` (`"..x.|..x.|..x.|..x."`, zero collision with locked `snare` on `2 & 4`; 4 targeted long-presses on `hat` downbeats).
  7. `markdown_callout` (`emphasis: tip`, `ctaLabel: finish course`, with 2-bar `audioPreview` at `100 bpm`, `swing: 0`, `bars: 2`, `resolveDownbeat: false` playing the Step 6 straight-to-cumbia live layer-shift): concise transfer recap + honest DAW/tracker/hardware next-step guide (unquantized J Dilla micro-timing on MPC/DAW, 32nd/64th tracker drill stutters & sample chops in Renoise/OpenMPT, acoustic hand percussion & dub delay/reverb sends, and live pad practice against a metronome).
- **diagnostic distractors:** `tempo_half_time_octave`, `straight_vs_swing_missed`, `swing_amount_mismatch`, `ghost_as_full_hit`, `confuses_kick_and_snare_roles`, `mistakes_density_for_higher_bpm`, `attributes_mutation_to_hat`, `accent_hierarchy_flat`.

## 7. review pool strategy (Units 1–5)

Every concept owns one pool file `curricula/drum-sequencing/pools/<conceptId>.yaml` containing **4–6 distinct interactive items** (`audio_ab_compare`, `multiple_choice`, `step_sequencer_16`, and `feel_matcher` where applicable). Pools follow strict transfer & anti-boredom rules:

- **Mixed angles per pool:** each 5-item pool targets roughly 1 `audio_ab_compare` discrimination, 1 `multiple_choice` misconception check, and 2–3 `step_sequencer_16` / `feel_matcher` active recall items with unseen patterns (never copy-pasted from the teaching lesson).
- **Safe `variation` ranges:**
  - `kits: ['808']` on all v1 pools (matches `DrumKitSchema` until additional synth kits ship).
  - `bpm` ranges stay musically legible for the pattern (`±10–15%` around canonical tempo) and are **never** randomized on `multiple_choice` items that ask for a specific BPM band or on `audio_ab_compare` `focusTag: tempo` items where variation could collapse the `>= 10%` JND gap.
  - `swing` ranges stay `[0, 0]` on straight-feel/tresillo/dembow/punk/breakbeat items, `[0, 0.15]` on psychedelic electronic cumbia items, and `[0.45, 0.65]` (up to `0.68`) on swung-pocket/boom-bap items; **never** randomize `swing` across the straight-vs-swung boundary on an item whose contrast is `swing`.

| unit | `conceptId` | items | block mix | safe `variation` ranges (`kits: ['808']`) |
| :--- | :--- | :---: | :--- | :--- |
| U1 | `quarter-note-pulse` | 5 | 1 AB, 1 MC, 3 seq (`hits`) | `bpm: [90, 128]`, `swing: [0, 0]` |
| U1 | `backbeat-gravity` | 5 | 1 AB, 1 MC, 3 seq (`hits`) | `bpm: [88, 124]`, `swing: [0, 0]` |
| U1 | `eighth-sixteenth-subdivisions` | 5 | 1 AB, 1 MC, 3 seq (`hits`) | `bpm: [86, 118]`, `swing: [0, 0]` |
| U1 | `open-hat-choke` | 5 | 1 AB, 1 MC, 3 seq (`hits`) | `bpm: [104, 130]`, `swing: [0, 0]` |
| U1 | `tempo-feel-framing` | 6 | 1 AB, 2 MC, 2 feel (`bpm`), 1 seq (`hits`) | fixed on AB/MC/feel; `bpm: [144, 162]`, `swing: [0, 0]` on `seq` |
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
| U4 | `boom-bap-skeleton` | 6 | 1 AB (swing/2-bar), 1 MC (2-bar pocket), 1 feel (`bpm+swing`), 3 seq (1-bar & 2-bar `hits, velocity`, `rim`) | `bpm`/`swing` fixed on `feel` & `swing` AB; `bpm: [80, 94]`, `swing: [0.5, 0.68]` on `seq` & non-swing items |
| U4 | `punk-skank-dbeat` | 5 | 1 AB (`hits`/`open_hat`), 1 MC (2-bar gallop), 1 feel (`bpm`, `÷2`/`×2`), 2 seq (transform & 4-track `hits`, `open_hat`) | `bpm` fixed on `feel` & framing MC; `bpm: [94, 112]`, `swing: [0, 0]` on `seq` & non-tempo items |
| U4 | `classic-breakbeat-skeletons` | 5 | 1 AB (2-bar Amen / Think `velocity`), 1 MC (2-bar Amen -> Think shift), 3 seq (1-bar & 2-bar `hits, velocity`) | `bpm: [138, 170]`, `swing: [0, 0]` |
| U4 | `four-beat-cell-rearrangement` | 5 | 1 AB (2-bar chop), 1 MC (2-bar cell order), 1 feel (`bpm`, `÷2`/`×2`), 2 seq (2-bar `hits, velocity`, `open_hat`) | `bpm` fixed on `feel`; `bpm: [164, 184]`, `swing: [0, 0]` on `seq`, AB & MC items |
| U5 | `dembow-skeleton` | 5 | 1 AB (2-bar turnaround), 1 MC (2-bar interlock contrast), 3 seq (1-bar 3-track, 1-bar split `rim`/`snare`, 2-bar kick-dropout; `hits`) | `bpm: [90, 106]`, `swing: [0, 0]` |
| U5 | `electronic-cumbia-skeleton` | 5 | 1 AB (`velocity` `X.xx` vs. `x.xx`), 1 MC (2-bar 8ths -> `X.xx` contrast), 3 seq (1-bar `hat` `X.xx` `hits, velocity`, 1-bar 4-track `hits`, 2-bar `tom` turnaround `hits, velocity`) | `bpm: [94, 110]`, `swing: [0, 0.15]` |
| U5 | `cross-genre-groove-transfer` | 6 | 2 feel (`bpm+swing`, boom-bap & breakbeat octave trap), 1 MC (2-bar single-layer genre-flip), 3 seq (1-bar swung boom-bap `hits, velocity`, 1-bar straight Latin/breakbeat `hits`, 2-bar live layer-mutation `hits, velocity`) | `bpm`/`swing` fixed on `feel` items (`kits: ['808']` only); style-locked `bpm`/`swing` on `seq`/`MC` items |
