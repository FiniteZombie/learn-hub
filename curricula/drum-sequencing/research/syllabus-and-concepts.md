# drum sequencing: fundamentals-first syllabus & concept taxonomy

Research specification for Phase 1 `curricula/drum-sequencing/blueprint.md`, lesson YAML authoring, and review pools. Grounded in `docs/personal_learning_engine_architecture_workflow_plan.md` (Sections 1 and 4–7) and `src/contract/`.

## 1. pedagogical scope & hard constraints

- **fundamentals first:** units 1–3 (15 of 22 lessons, ~68% of the course) build transferable rhythmic and step-sequencing fluency before applying those mechanics to specific genres. units 4–5 (7 lessons) use the owner's musical palette as applied lenses and live-jam starting points—not cheesy synth clones of full productions.
- **theory-backed internalization:** every lesson teaches *why* a groove works (downbeat/backbeat gravity, 4×4 beat-by-subdivision structure, additive groupings, velocity contour, tension/release, and stripping or shifting one layer live) rather than rote button-shape memorization.
- **deterministic, non-real-time grading only:** zero real-time tap-timing judgement, zero DAW per-hit micro-timing offsets, zero acoustic sample packs or external dependencies, and zero open-ended rule/constraint grading DSLs. every interactive item grades deterministically (`hits`, `velocity`, or tolerance-checked feel controls outside the grid) with an unambiguous 3-try answer reveal.
- **portrait ergonomics & separation of concerns:**
  - `step_sequencer_16` focuses on a 4×4 grid (rows = beats `1–4`, columns = `1 e & a`) with `<= 4` active tracks per step using a non-stacked track focus selector (`>= 48 px` targets) and **zero BPM/swing sliders** on the grid screen.
  - stage 1 ear estimation (BPM band, half-time vs. double-time framing, straight vs. swung pocket) is evaluated *outside* `step_sequencer_16` (`audio_ab_compare`, `multiple_choice`, or a dedicated lightweight feel-matcher block). stage 2 grid transcription (`play target` vs. `play mine`) locks BPM and swing so the learner isolates hit placement and velocity.
  - 2-bar phrase-context mode pairs bar 1 (read-only steady context groove) with bar 2 (editable 16-step variation/fill) looping cleanly back to bar 1 beat 1 (~4–6 s per cycle), paired with diagnostic listening comparisons (`audio_ab_compare`, `multiple_choice`).
- **colorblind-safe feedback convention:** all visual cue descriptions avoid red vs. green alone—blue/cyan = good, red = bad, yellow = warning, gray/white = neutral, paired with shape, size, or brightness (missing = dashed outline, extra = `×`; `X`/`x`/`g` distinct by size, fill, and brightness).
- **id ledger continuity:** Phase 0 shipped `pulse-check` (`curricula/ids.ledger.json`) and `placeholder-loop`. when Phase 1/3 replaces the placeholder course, retire `pulse-check` and `placeholder-loop` under `retired` (do not delete or reuse them).

## 2. locked pure-synth voice palette (`<= 7` voices, `<= 4` active tracks per step)

Coordinated with `@mechanics-adapter` to stay strictly within the 7-voice pure-synth ceiling (no samples, no unapproved dependencies) with distinct spectral separation on phone speakers:

| slot | voice id | class | pedagogical & musical role |
| :--- | :--- | :--- | :--- |
| 1 | `kick` | core 808 | low-end quarter-note anchor, syncopated anticipations, d-beat gallops, dembow/cumbia pulse |
| 2 | `snare` | core 808 | mid-band backbeat (`2 & 4`), ghost-snare pickups (`g`), breakbeat displacement, turnaround fills |
| 3 | `hat` | core 808 | high-band closed timekeeper (`8ths`, `16ths`), cumbia `chucu-chucu` (`X.xx`), think-break 16th shimmer; **chokes `open_hat`** |
| 4 | `clap` | core 808 | mid-high stacked noise accent for backbeat layering, hip-hop/club texture, and ear-isolation contrast |
| 5 | `open_hat` | expansion | sustained high-band offbeat lift, bar-boundary tension/release, punk/breakbeat crash accents (choked by `hat`) |
| 6 | `rim` | expansion | mid-high woody/tonal click (spectrally distinct from `hat`/`open_hat`) for `3+3+2` tresillo, `3-2`/`2-3` son clave, cumbia offbeat *cáscara*, and boom-bap cross-stick |
| 7 | `tom` | expansion | low-mid pitched drum for beat-4 and half-bar turnaround fills resolving cleanly into bar 1 beat 1 |

**hard track-cap invariant:** every lesson step, review item, and 2-bar phrase example across the entire course uses **`<= 4` active tracks** drawn from the 7 voices above (for example, a cumbia turnaround swaps `snare` out when `tom` enters so the active track count stays `<= 4`).

## 3. syllabus overview (5 units, 22 lessons, 22 concepts)

Each lesson teaches exactly one `conceptId`, runs **4–7 minutes** (5–8 steps), and maps 1-to-1 to a spaced-repetition review pool (`pools/<conceptId>.yaml`, 4–6 authored items with randomized `variation` ranges).

| unit id | title | focus | lessons | share |
| :--- | :--- | :--- | :---: | :---: |
| `unit-1-grid-pulse` | pulse, backbeat & the 16-step grid | fundamentals: anchors, 4×4 grid, subdivisions, choke, stage 1 tempo framing, stage 2 straight transcription | 6 | 27% |
| `unit-2-syncopation-pocket` | syncopation, dynamics & pocket | fundamentals: kick anticipations, `X`/`x`/`g` hierarchy, ghost snares, 16th swing, `3+3+2` tresillo & clave | 5 | 23% |
| `unit-3-phrasing-fills` | 2-bar phrasing, variations & fills | fundamentals: bar 1 -> bar 2 call-and-response, dropouts/lifts, turnaround fills, full staged 2-bar transcription | 4 | 18% |
| `unit-4-boom-bap-breakbeat` | applied lenses: boom-bap, punk & breakbeats | genre application: boom-bap/lofi pocket, skank & d-beat, amen & think skeletons, 4-beat cell rearrangement | 4 | 18% |
| `unit-5-latin-live-remix` | applied lenses: latin grooves & live transfer | genre application: dembow, psychedelic electronic cumbia, cross-genre ear transcription & live layer-shifting | 3 | 14% |

Units 1–3 account for **15 of 22 lessons (68%)** and stand on their own as a complete rhythm & step-sequencing foundation.

## 4. prerequisite DAG (`teaches` / `uses`)

Every `uses:` reference is taught in a strictly earlier lesson (acyclic DAG). A lesson unlocks when every concept in `uses:` reaches Leitner box 2+.

```text
quarter-note-pulse
  └─> backbeat-gravity
        ├─> eighth-sixteenth-subdivisions
        │     ├─> open-hat-choke ─────────────────────────────┐
        │     ├─> tempo-feel-framing (uses: backbeat + 8/16) ─┼─> three-pass-transcription
        │     └─> velocity-hierarchy (uses: 8/16 + 3-pass)    │
        └─────────────────────────────────────────────────────┘

three-pass-transcription
  ├─> kick-anticipation
  │     ├─> ghost-snare-pickups (uses: kick-anticipation + velocity-hierarchy)
  │     │     └─> sixteenth-swing-pocket (uses: tempo-feel-framing + ghost-snare-pickups)
  │     ├─> tresillo-clave-pulse
  │     ├─> two-bar-variation (uses: kick-anticipation + velocity-hierarchy)
  │     │     └─> space-and-dropouts (uses: open-hat-choke + two-bar-variation)
  │     │           └─> turnaround-fills (uses: space-and-dropouts + ghost-snare-pickups)
  │     │                 └─> staged-phrase-transcription (uses: sixteenth-swing-pocket + turnaround-fills)
  │     └─> punk-skank-dbeat (uses: tempo-feel-framing + kick-anticipation)

Applied genre lenses (Units 4–5):
  boom-bap-skeleton             uses: [sixteenth-swing-pocket, two-bar-variation]
  punk-skank-dbeat              uses: [tempo-feel-framing, kick-anticipation]
  classic-breakbeat-skeletons   uses: [ghost-snare-pickups, space-and-dropouts]
  four-beat-cell-rearrangement  uses: [classic-breakbeat-skeletons, turnaround-fills]
  dembow-skeleton               uses: [tresillo-clave-pulse, two-bar-variation]
  electronic-cumbia-skeleton    uses: [tresillo-clave-pulse, velocity-hierarchy, turnaround-fills]
  cross-genre-groove-transfer   uses: [staged-phrase-transcription, boom-bap-skeleton, four-beat-cell-rearrangement, electronic-cumbia-skeleton]
```

## 5. detailed syllabus: units 1–3 (core fundamentals)

### unit 1 (`unit-1-grid-pulse`): pulse, backbeat & the 16-step grid

Goal: internalize the 4×4 beat-by-subdivision grid (`1 e & a`), downbeat vs. backbeat gravity, hi-hat subdivision density, open-hat choke, tempo/half-time framing, and 3-pass straight ear transcription.

1. **`u1-pulse-and-grid`** (`4 min`) — `teaches: [quarter-note-pulse]`, `uses: []`
   - **theory:** a 4/4 bar divides into 4 beats × 4 sixteenth steps (`1, 5, 9, 13` = beats `1, 2, 3, 4` on column 1 of the 4×4 grid).
   - **lesson arc:** `audio_ab_compare` (steady 4-on-floor vs. missing beat 3) -> `markdown_callout` (naming the 4×4 rows/columns with audio preview) -> `multiple_choice` (identifying which row/column holds beat 3) -> `step_sequencer_16` (1 track `kick`, partial pre-fill -> blank four-on-the-floor, `judge: [hits]`).
2. **`u1-backbeat-gravity`** (`5 min`) — `teaches: [backbeat-gravity]`, `uses: [quarter-note-pulse]`
   - **theory:** downbeats (`1, 3` kick) ground the bar; backbeats (`2, 4` snare/clap) pull the head-nod and define the cycle. stripping beat 3 kick vs. shifting snare breaks or flips groove gravity.
   - **lesson arc:** `audio_ab_compare` (backbeat on `2 & 4` vs. misplaced `1 & 3` snare) -> `multiple_choice` (diagnosing why a pattern feels backwards) -> `step_sequencer_16` (2 tracks `kick`, `snare`: build standard rock/pop anchor) -> `step_sequencer_16` (3 tracks `kick`, `snare`, `clap`: lock `clap` onto `2 & 4` or `4` only from reference clip, `judge: [hits]`).
3. **`u1-hat-subdivisions`** (`5 min`) — `teaches: [eighth-sixteenth-subdivisions]`, `uses: [backbeat-gravity]`
   - **theory:** columns 1 & 3 (`1, &`) create steady 8th-note motion; filling all 4 columns (`1 e & a`) doubles perceived energy into driving 16ths without changing BPM.
   - **lesson arc:** `audio_ab_compare` (8th-note `hat` vs. 16th-note `hat` at identical BPM) -> `multiple_choice` (mapping `e` and `a` to columns 2 and 4) -> `step_sequencer_16` (3 tracks `kick`, `snare`, `hat`: transform a beat from 8ths to 16ths, then transcribe an 8th vs. 16th hat groove with locked kick/snare).
4. **`u1-open-hat-choke`** (`5 min`) — `teaches: [open-hat-choke]`, `uses: [eighth-sixteenth-subdivisions]`
   - **theory:** `open_hat` creates lift and forward sustain on `&` offbeats; a subsequent `hat` closes (chokes) it sharply, turning sustain into crisp rhythmic punctuation.
   - **lesson arc:** `audio_ab_compare` (closed-only 8ths vs. offbeat `open_hat` choked on the beats) -> `multiple_choice` (diagnosing why an open hat blurs when `hat` is omitted on the next step) -> `step_sequencer_16` (4 tracks `kick`, `snare`, `hat`, `open_hat`: place offbeat `open_hat` lifts and beat-4 turnaround lift choked on bar 1 beat 1).
5. **`u1-tempo-feel-framing`** (`5 min`) — `teaches: [tempo-feel-framing]`, `uses: [backbeat-gravity, eighth-sixteenth-subdivisions]`
   - **stage 1 ear-transcription foundation (outside `step_sequencer_16`):** separates *BPM band* from *backbeat framing*. teaches the two classic beginner traps: half-time (140–170 BPM with snare only on beat 3 feels like 70–85 BPM) and double-time (85–100 BPM with snare on every `&` feels like 170–200 BPM).
   - **lesson arc:** `audio_ab_compare` (90 BPM standard vs. 180 BPM half-time snare on beat 3—hearing the shared head-nod pulse vs. doubled hat grid) -> `multiple_choice` (classify heard clip: slow/mid/fast BPM band; identify standard vs. half-time vs. double-time framing) -> dedicated Stage 1 feel-matching steps (matching BPM band / feel without real-time tapping or grid sliders).
6. **`u1-straight-grid-transcription`** (`6 min`) — `teaches: [three-pass-transcription]`, `uses: [open-hat-choke, tempo-feel-framing]`
   - **stage 2 ear-transcription foundation:** 3-pass frequency isolation on `step_sequencer_16` with BPM and swing locked (`play target` vs. `play mine`): pass 1 low (`kick`), pass 2 mid (`snare`), pass 3 high (`hat`/`open_hat`).
   - **lesson arc:** `markdown_callout` (the 3-pass listening loop) -> `step_sequencer_16` (guided partial: `snare` + `hat` locked, transcribe `kick`) -> `step_sequencer_16` (guided partial: `kick` locked, transcribe `snare` + `hat`) -> `step_sequencer_16` (blank 3-track straight 1-bar groove transcription, `judge: [hits]`).

### unit 2 (`unit-2-syncopation-pocket`): syncopation, dynamics & pocket

Goal: break rigid downbeat grids with kick anticipations, sculpt groove dynamics (`X`/`x`/`g`), add ghost-snare propulsion, hear and lock 16th-note swing, and internalize `3+3+2` tresillo & clave cross-rhythms.

1. **`u2-kick-syncopation`** (`5 min`) — `teaches: [kick-anticipation]`, `uses: [three-pass-transcription]`
   - **theory:** omitting beat 3 and anticipating it on `2&` (step 7) or `2a` (step 8)—or adding a `4a` (step 16) pickup into beat 1—creates forward pull. moving a single kick step live transforms a flat rock beat into funk or hip-hop.
   - **lesson arc:** `audio_ab_compare` (beat 3 anchor vs. `2&` anticipation) -> `multiple_choice` (identify which subdivision creates the early pull) -> `step_sequencer_16` (guided edit shifting beat 3 kick to `2&` and adding `4a` pickup) -> `step_sequencer_16` (blank 3-track syncopated kick transcription, `judge: [hits]`).
2. **`u2-velocity-hierarchy`** (`5 min`) — `teaches: [velocity-hierarchy]`, `uses: [eighth-sixteenth-subdivisions, three-pass-transcription]`
   - **theory:** equal-velocity hits create a robotic machine-gun sound; contrasting `X` (accent, louder & brighter), `x` (normal), and `g` (ghost, quieter & duller filter/decay) carves pulse hierarchy out of dense 16ths.
   - **lesson arc:** `audio_ab_compare` (flat `xxxx` 16th hats vs. contoured `Xgxg` hats) -> `markdown_callout` (long-press velocity picker: `X`, `x`, `g` visual size/brightness & audio filter contour) -> `step_sequencer_16` (1-track velocity sculpting on pre-placed 16th `hat`, `judge: [hits, velocity]`) -> `step_sequencer_16` (3-track transcription grading both hit positions and hat/snare accents, `judge: [hits, velocity]`).
3. **`u2-ghost-snare-pickups`** (`6 min`) — `teaches: [ghost-snare-pickups]`, `uses: [kick-anticipation, velocity-hierarchy]`
   - **theory:** quiet ghost snares (`g`) placed on weak 16ths (`2a`, `3e`, `4a`) are felt more than heard, linking main backbeats (`2, 4`) into a rolling pocket without stealing backbeat weight.
   - **lesson arc:** `audio_ab_compare` (dry backbeat vs. ghost-snare pocket, `focusTag: ghost_note`) -> `multiple_choice` (diagnosing why an `X` snare on `3e` breaks the groove vs. `g`) -> `step_sequencer_16` (partial: `kick` + `hat` + main snares locked, insert `g` pickups by ear, `judge: [hits, velocity]`) -> `step_sequencer_16` (blank 3-track funk/hip-hop pocket transcription with `g` snares).
4. **`u2-swing-and-pocket`** (`6 min`) — `teaches: [sixteenth-swing-pocket]`, `uses: [tempo-feel-framing, ghost-snare-pickups]`
   - **theory & stage 1 ear-transcription (swing):** global 16th-note swing delays even steps (`2, 4, 6, 8, 10, 12, 14, 16`, i.e., `e` and `a`) from straight (`0.0`) toward triplet shuffle (`~0.6–0.8`). **crucial rule:** an 8th-note-only groove (`1, 3, 5, 7...`) has zero hits on even steps, so 16th swing only becomes audible once `e` or `a` hits (ghost snares, 16th hats, `2a`/`4a` kicks) are present.
   - **lesson arc:** `audio_ab_compare` (straight `0.0` vs. swung `0.6` groove with `2a`/`4a` hits, `focusTag: swing`) -> `multiple_choice` (diagnosing why turning up swing did not change an 8th-note-only clip) -> Stage 1 feel-matching steps outside `step_sequencer_16` (classify/match straight vs. light swing vs. heavy shuffle) -> `step_sequencer_16` (transcribe a locked-swing `0.6` boom-bap-ready 3-track groove, `judge: [hits, velocity]`).
5. **`u2-tresillo-and-clave`** (`6 min`) — `teaches: [tresillo-clave-pulse]`, `uses: [kick-anticipation]`
   - **theory:** additive `3+3+2` grouping (steps `1, 4, 7` and `9, 12, 15` = `"X..X|..X.|X..X|..X."`) breaks 4/4 symmetry into a rolling cross-rhythm. pairing the 3-side (`1, 4, 7`) with the 2-side (`11, 13`) forms the 16-step `3-2` son clave (`"X..X|..X.|..X.|X..."`), and flipping halves forms `2-3` son clave (`"..X.|X...|X..X|..X."`).
   - **lesson arc:** `audio_ab_compare` (straight `4+4` pulse vs. `3+3+2` tresillo on `rim`) -> `multiple_choice` (counting `3+3+2` step gaps on the 4×4 grid; distinguishing `3-2` vs. `2-3` clave) -> `step_sequencer_16` (2 tracks `kick`, `rim`: program tresillo against four-on-the-floor kick) -> `step_sequencer_16` (3 tracks `kick`, `rim`, `hat`: transcribe `3-2` son clave pulse over steady hats).

### unit 3 (`unit-3-phrasing-fills`): 2-bar phrasing, variations & turnaround fills

Goal: move beyond static 1-bar loops into 2-bar call-and-response phrasing (`bar 1` read-only steady context -> `bar 2` editable variation/fill resolving cleanly onto `bar 1` beat 1 in ~4–6 s).

1. **`u3-call-and-response-bars`** (`5 min`) — `teaches: [two-bar-variation]`, `uses: [kick-anticipation, velocity-hierarchy]`
   - **theory:** listeners anchor to bar 1 ("call") and expect a subtle shift in bar 2 ("response")—adding one extra kick anticipation, doubling a beat-4 snare, or opening the hat texture—while keeping the backbeat recognizable.
   - **lesson arc:** `audio_ab_compare` (identical 2-bar loop vs. 2-bar kick-pickup response) -> `multiple_choice` (identifying which bar and track changed between bar 1 and bar 2) -> `step_sequencer_16` (2-bar phrase-context mode: bar 1 locked steady groove, edit bar 2 `kick` to match target response, `judge: [hits]`).
2. **`u3-space-and-dropouts`** (`5 min`) — `teaches: [space-and-dropouts]`, `uses: [open-hat-choke, two-bar-variation]`
   - **theory:** subtraction creates as much tension as addition. dropping beat 4 `hat`/`kick` or placing an `open_hat` on `4&` (choked on bar 1 beat 1) signals the loop turnaround cleanly during live jams.
   - **lesson arc:** `audio_ab_compare` (dense bar 2 vs. beat-4 dropout + `4&` `open_hat` lift) -> `multiple_choice` (diagnosing why dropping beat 4 kick makes bar 1 beat 1 hit harder) -> `step_sequencer_16` (2-bar phrase-context mode, 4 tracks `kick`, `snare`, `hat`, `open_hat`: carve bar 2 dropout + `open_hat` turnaround by ear).
3. **`u3-turnaround-fills`** (`6 min`) — `teaches: [turnaround-fills]`, `uses: [space-and-dropouts, ghost-snare-pickups]`
   - **theory:** effective beat-4 (`13–16`) and half-bar (`9–16`) fills follow a simple arc: lift the timekeeper (`hat` drops out), trade `snare` into `tom` with rising velocity (`x -> X`) toward step 16, and land cleanly back on bar 1 beat 1.
   - **lesson arc:** `audio_ab_compare` (clean resolving fill vs. cluttered fill that smothers beat 1) -> `multiple_choice` (identifying fill start beat and voice order `snare -> tom`) -> `step_sequencer_16` (2-bar phrase-context mode, 4 tracks `kick`, `snare`, `hat`, `tom`: guided beat-4 fill -> blank half-bar `snare`/`tom` turnaround, `judge: [hits, velocity]`).
4. **`u3-staged-phrase-transcription`** (`7 min`) — `teaches: [staged-phrase-transcription]`, `uses: [sixteenth-swing-pocket, turnaround-fills]`
   - **fundamentals capstone (staged stage 1 -> stage 2 workflow):** combines every Unit 1–3 skill on unseen grooves.
   - **lesson arc:** step 1–2 Stage 1 feel check outside grid (identify BPM band, straight vs. swung pocket, standard vs. half-time framing of a 2-bar reference clip) -> step 3–4 Stage 2 `step_sequencer_16` (transcribe bar 1 core groove from blank 3–4 tracks with BPM/swing locked, then transcribe bar 2 variation/fill in 2-bar phrase-context mode, `judge: [hits, velocity]`).

## 6. detailed syllabus: units 4–5 (applied genre lenses)

Units 4–5 introduce zero new engine mechanics—they apply Units 1–3 to the owner's three target musical palettes, building an internalized pattern library for composing and live jamming.

### unit 4 (`unit-4-boom-bap-breakbeat`): applied lenses — boom-bap, punk & breakbeats

1. **`u4-boom-bap-pocket`** (`6 min`) — `teaches: [boom-bap-skeleton]`, `uses: [sixteenth-swing-pocket, two-bar-variation]`
   - **palette:** J Dilla / MF DOOM / lofi hip-hop skeletons (82–92 BPM, global 16th swing `0.55–0.70`). combines dynamic accented hats (`X.x.` + swung `g` 16ths), syncopated kicks (`2a`, `3&`), ghost snares (`2a`, `3e`, `4a`), and `rim` cross-stick layers.
   - **lesson arc:** Stage 1 feel check (86 BPM, swung) -> `audio_ab_compare` (quantized straight vs. swung ghost-snare boom-bap) -> `step_sequencer_16` (transcribe 1-bar boom-bap pocket, `judge: [hits, velocity]`) -> `step_sequencer_16` (2-bar bar-2 kick/ghost-snare response variation) -> `markdown_callout` (honest boundary: unquantized Dilla micro-timing & sample grit for solo DAW/MPC practice).
2. **`u4-punk-skank-dbeat`** (`5 min`) — `teaches: [punk-skank-dbeat]`, `uses: [tempo-feel-framing, kick-anticipation]`
   - **palette:** classic punk skank beat & Discharge D-beat (95–110 BPM double-time 16-step framing = 190–220 BPM punk feel, straight `swing: 0`). proves how shifting kicks from steady `1, 2, 3, 4` (skank) into the `1, 1a, 2e` gallop (`boom-tah-boom-boom-tah`) transforms punk drive.
   - **lesson arc:** Stage 1 framing check (100 BPM double-time vs. 200 BPM standard equivalence) -> `audio_ab_compare` (skank beat vs. D-beat gallop) -> `step_sequencer_16` (transform a skank beat into a D-beat by editing `kick` only) -> `step_sequencer_16` (transcribe 4-track D-beat with `open_hat` crash accents on beats `1, 2, 3, 4`, `judge: [hits]`).
3. **`u4-amen-think-breaks`** (`6 min`) — `teaches: [classic-breakbeat-skeletons]`, `uses: [ghost-snare-pickups, space-and-dropouts]`
   - **palette:** stripped 4-track Amen Break (136–170 BPM, `1, 1&, 3&, 3a` kick + `2a/3e/4a` ghost snares + bar-3 delayed `4&` snare) and Think Break (113–170 BPM, `1, 3, 3a` kick + continuous accented 16th `hat` shimmer).
   - **lesson arc:** `audio_ab_compare` (Amen bar 1 vs. Amen bar 3 delayed `4&` snare) -> `multiple_choice` (comparing Amen 8th ride vs. Think 16th shimmer) -> `step_sequencer_16` (transcribe Amen bar 1, then 2-bar Amen bar 1 -> bar 3 snare-displacement variation) -> `step_sequencer_16` (transcribe Think Break 3-track skeleton, `judge: [hits, velocity]`).
4. **`u4-breakcore-cell-chops`** (`6 min`) — `teaches: [four-beat-cell-rearrangement]`, `uses: [classic-breakbeat-skeletons, turnaround-fills]`
   - **palette:** 4-beat cell rearrangement inspired by femtanyl / metaroom (165–185 BPM, straight `swing: 0`). treats a 16-step break as four 4-step beat cells `[A][B][C][D]` (rows 1–4 of the 4×4 grid!) and re-sequences cells in bar 2 (`[A][B][B][D']`, displaced downbeats, `open_hat` stabs) to generate frantic breakcore structure.
   - **lesson arc:** `markdown_callout` (mapping rows 1–4 of the 4×4 grid to chop cells `[A][B][C][D]`) -> `audio_ab_compare` (linear Amen `[A][B][C][D]` vs. chopped `[A][B][B][D']`) -> `multiple_choice` (identifying which cell repeated/moved by ear) -> `step_sequencer_16` (2-bar phrase-context mode: bar 1 base Amen -> bar 2 rearranged cell chop with `open_hat` accent) -> `markdown_callout` (honest boundary: 32nd/64th tracker drill stutters and sample pitch/reverse chops in Renoise/DAW).

### unit 5 (`unit-5-latin-live-remix`): applied lenses — latin grooves & live transfer

1. **`u5-dembow-skeleton`** (`5 min`) — `teaches: [dembow-skeleton]`, `uses: [tresillo-clave-pulse, two-bar-variation]`
   - **palette:** dembow / reggaeton skeleton (92–100 BPM, straight `swing: 0`): four-on-the-floor `kick` (`1, 5, 9, 13`) interlocked with `3+3+2` tresillo `snare`/`rim` hits (`4, 7, 12, 15`), plus 2-bar kick-dropout & double-snare turnarounds.
   - **lesson arc:** `audio_ab_compare` (standard backbeat vs. tresillo dembow interlock) -> `multiple_choice` (verifying how `kick` + `snare` complete `3+3+2` twice per bar) -> `step_sequencer_16` (blank 3-track dembow transcription) -> `step_sequencer_16` (2-bar dembow with bar-2 beat-4 dropout & snare pickup).
2. **`u5-electronic-cumbia`** (`6 min`) — `teaches: [electronic-cumbia-skeleton]`, `uses: [tresillo-clave-pulse, velocity-hierarchy, turnaround-fills]`
   - **palette:** Karen y Los Remedios-style psychedelic electronic cumbia (96–106 BPM, `swing: 0` to `0.15`): `hat` playing the long-short-short `chucu-chucu` güiro rhythm (`X.xx|X.xx|X.xx|X.xx`), steady or `1, 2&, 3, 4&` weighted `kick`, woody offbeat `&` `rim` (*cáscara*), minimal `snare` or bar-2 `tom` turnaround.
   - **lesson arc:** `audio_ab_compare` (straight 16th `hat` vs. `X.xx` `chucu-chucu` accent pattern) -> `multiple_choice` (mapping `long-short-short` onto `1 . & a`) -> `step_sequencer_16` (transcribe 4-track electronic cumbia groove with `X.xx` velocity contour, `judge: [hits, velocity]`) -> `step_sequencer_16` (2-bar phrase-context mode: bar 1 cumbia groove -> bar 2 beat-4 dropout + `tom` turnaround, `<= 4` active tracks) -> `markdown_callout` (honest boundary: acoustic güiro scrape texture, conga hand articulations, and dub delay throws).
3. **`u5-live-groove-transfer`** (`7 min`) — `teaches: [cross-genre-groove-transfer]`, `uses: [staged-phrase-transcription, boom-bap-skeleton, four-beat-cell-rearrangement, electronic-cumbia-skeleton]`
   - **course capstone:** proves the learner can hear an unseen groove across any of the three palettes, lock its Stage 1 feel (BPM band, framing, swing), transcribe its Stage 2 16-step skeleton, and mutate one layer (e.g., shifting `hat` from straight 8ths to `X.xx` cumbia, or mutating a skank kick into a D-beat or boom-bap syncopation) as a live-jamming fluency check.
   - **lesson arc:** 2 Stage 1 unseen feel identifications -> 2 Stage 2 blank multi-track transcriptions (one swung boom-bap/lofi, one straight breakbeat or Latin groove) -> 1 2-bar live-mutation completion.

## 7. verified 16-step pattern skeletons

Every track string below follows `src/contract/pattern.ts` syntax (`X` = accent, `x` = normal, `g` = ghost, `.` = off, `|` = optional beat separator), contains **strictly 16 non-`|` characters**, uses only voices from `{kick, snare, hat, clap, open_hat, rim, tom}`, and caps every pattern at **`<= 4` active tracks**.

### core fundamentals (units 1–3)

```yaml
# u1: standard backbeat + 8th hats (100 bpm, swing 0, 3 tracks)
kick:  "X...|....|X...|...."
snare: "....|X...|....|X..."
hat:   "x.x.|x.x.|x.x.|x.x."
```

```yaml
# u1: offbeat open-hat lift with closed-hat choke (118 bpm, swing 0, 4 tracks)
kick:     "X...|X...|X...|X..."
snare:    "....|X...|....|X..."
hat:      "x...|x...|x...|x..."
open_hat: "..x.|..x.|..x.|..x."
```

```yaml
# u1: half-time framing trap (150 bpm, swing 0, feels like 75 bpm, 3 tracks)
kick:  "X...|....|....|..x."
snare: "....|....|X...|...."
hat:   "x.x.|x.x.|x.x.|x.x."
```

```yaml
# u2: syncopated kick anticipation + ghost snare pocket (96 bpm, swing 0, 3 tracks)
kick:  "X...|..x.|....|...x"
snare: "....|X..g|.g..|X..g"
hat:   "Xgx.|Xgx.|Xgx.|Xgx."
```

```yaml
# u2: 3+3+2 tresillo vs. four-on-the-floor kick (105 bpm, swing 0, 3 tracks)
kick: "X...|X...|X...|X..."
rim:  "X..X|..X.|X..X|..X."
hat:  "x.x.|x.x.|x.x.|x.x."
```

```yaml
# u2: 3-2 son clave on rim (100 bpm, swing 0, 3 tracks)
# (2-3 son clave flips halves: "..X.|X...|X..X|..X.")
kick: "X...|....|X...|...."
rim:  "X..X|..X.|..X.|X..."
hat:  "x.x.|x.x.|x.x.|x.x."
```

```yaml
# u3: 2-bar call-and-response turnaround fill (104 bpm, swing 0, 4 tracks)
# bar 1 (read-only context groove)
bar1:
  kick:  "X...|....|X...|...."
  snare: "....|X...|....|X..."
  hat:   "x.x.|x.x.|x.x.|x.x."
  tom:   "....|....|....|...."
# bar 2 (editable beat-4 snare -> tom turnaround resolving to bar 1 beat 1)
bar2:
  kick:  "X...|..x.|X...|...."
  snare: "....|X...|....|Xx.."
  hat:   "x.x.|x.x.|x.x.|...."
  tom:   "....|....|....|..xX"
```

### boom-bap / lofi hip-hop (unit 4)

```yaml
# u4: boom-bap / lofi pocket — j dilla / mf doom lens (86 bpm, swing 0.6, 3 tracks)
# even steps (2a kick, 2a/3e/4a ghost snares, 2a/4a ghost hats) carry the 16th swing
kick:  "X...|...x|..x.|...."
snare: "....|X..g|.g..|X..g"
hat:   "X.x.|X.xg|X.x.|X.xg"
```

```yaml
# u4: lofi cross-stick pocket (84 bpm, swing 0.65, 4 tracks)
kick:  "X...|..x.|.x..|...g"
snare: "....|X...|..g.|X..."
hat:   "X.x.|X.x.|X.x.|X..."
rim:   "....|x...|....|x..g"
```

### punk / breakbeat / breakcore foundations (unit 4)

```yaml
# u4: punk skank beat — double-time 16-step framing (98 bpm = 196 bpm feel, swing 0, 3 tracks)
kick:  "X...|X...|X...|X..."
snare: "..X.|..X.|..X.|..X."
hat:   "x.x.|x.x.|x.x.|x.x."
```

```yaml
# u4: discharge d-beat — "boom-tah-boom-boom-tah" gallop (102 bpm = 204 bpm feel, swing 0, 4 tracks)
kick:     "X..x|.x..|X..x|.x.."
snare:    "..X.|..X.|..X.|..X."
hat:      "..x.|..x.|..x.|..x."
open_hat: "X...|X...|X...|X..."
```

```yaml
# u4: amen break 2-bar skeleton — bar 1 anchor -> bar 3 delayed 4& snare (160 bpm, swing 0, 3 tracks)
bar1:
  kick:  "X.x.|....|..xx|...."
  snare: "....|X..g|.g..|X..g"
  hat:   "x.x.|x.x.|x.x.|x.x."
bar2:
  kick:  "X.x.|....|..x.|...."
  snare: "....|X..g|.g..|..X."
  hat:   "x.x.|x.x.|x.x.|x.x."
```

```yaml
# u4: think break skeleton — punchy 1/3/3a kick + 16th shimmer (164 bpm, swing 0, 3 tracks)
kick:  "X...|....|X..x|...."
snare: "....|X..g|.g..|X..g"
hat:   "Xgxg|Xgxg|Xgxg|Xgxg"
```

```yaml
# u4: 4-beat cell rearrangement — femtanyl / metaroom lens (174 bpm, swing 0, 4 tracks)
# bar 1: base amen cells [A][B][C][D]
bar1:
  kick:     "X.x.|....|..xx|...."
  snare:    "....|X..g|.g..|X..g"
  hat:      "x.x.|x.x.|x.x.|x.x."
  open_hat: "....|....|....|...."
# bar 2: chopped cells [A][B][B][D'] with beat-3 open_hat crash stab
bar2:
  kick:     "X.x.|....|....|..x."
  snare:    "....|X..g|X..g|..X."
  hat:      "x.x.|x.x.|....|x.x."
  open_hat: "....|....|X...|...."
```

### latin-infused grooves (unit 5)

```yaml
# u5: dembow skeleton — 4-on-floor kick + 3+3+2 snare/rim interlock (96 bpm, swing 0, 4 tracks)
kick:  "X...|X...|X...|X..."
snare: "...X|..x.|...X|..x."
rim:   "...x|..X.|...x|..X."
hat:   "x.x.|x.x.|x.x.|x.x."
```

```yaml
# u5: psychedelic electronic cumbia — karen y los remedios lens (100 bpm, swing 0.1, 4 tracks)
# hat plays long-short-short chucu-chucu (1 . & a); rim hits offbeat & pulse
kick:  "X...|..x.|X...|..x."
hat:   "X.xx|X.xx|X.xx|X.xx"
rim:   "..X.|..X.|..X.|..X."
snare: "....|X...|....|X..."
```

```yaml
# u5: electronic cumbia 2-bar tom turnaround (100 bpm, swing 0.1, 4 tracks)
bar1:
  kick: "X...|X...|X...|X..."
  hat:  "X.xx|X.xx|X.xx|X.xx"
  rim:  "..X.|..X.|..X.|..X."
  tom:  "....|....|....|...."
bar2:
  kick: "X...|X...|X...|...."
  hat:  "X.xx|X.xx|X.xx|...."
  rim:  "..X.|..X.|..X.|...."
  tom:  "....|....|....|x.xX"
```

## 8. honest scope boundary: where the 16-step synth stops

A quantized 16-step pure-synth grid with global 16th swing teaches rhythmic structure, ear transcription, velocity contour, and 2-bar phrasing cleanly on a phone. Lessons explicitly name what lies *outside* this grid so the learner never mistakes a synth skeleton for full production and knows exactly what to explore next in a DAW, tracker, or hardware setup:

| out-of-scope technique | why the 16-step phone synth stops here | honest solo DAW / hardware extension |
| :--- | :--- | :--- |
| **J Dilla unquantized per-hit micro-timing ("drunk" feel)** | global 16th swing delays all even steps uniformly; it cannot rush individual kicks while dragging snares 10–25 ms behind the grid independently | turn off grid quantize on an MPC/pad controller or nudge individual snare/kick MIDI notes off-grid in a DAW |
| **32nd/64th-note tracker drill stutters & pitched/reversed sample chops** (femtanyl / metaroom / breakcore) | step resolution caps at 16ths per bar and pure-synth voices have no audio sample slicer, pitch-ramp retrigger, or bitcrush chain | load sliced Amen/Think breaks into a tracker (Renoise/OpenMPT) or DAW sampler for retrigger commands, pitch ramps, and distortion |
| **acoustic drum kit timbre, vinyl/tape grit & room tone** | pure oscillators and noise envelopes prioritize spectral clarity on phone speakers over acoustic room realism | layer acoustic drum breaks, vinyl saturation, tape compression, and bus EQ/filtering in a DAW |
| **hand-percussion articulations & dub space** (cumbia güiro scrape friction, conga open/slap/heel-toe, spring reverb / tape delay throws) | pure synth `hat`/`rim`/`tom` teach the rhythmic skeleton (`X.xx` `chucu-chucu`, offbeat `&`, `3+3+2`) without simulating physical scrape friction or dub FX chains | practice acoustic güiro/conga hand patterns or route electronic cumbia rims/snares into dub tape delay and spring reverb sends |
| **real-time finger-drumming & tap-timing accuracy** | Bluetooth and touch latency make real-time tap grading unfair on a phone | drill pad/keyboard muscle memory against a metronome once the 16-step skeletons are internalized by ear |
