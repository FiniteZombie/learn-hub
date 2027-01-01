# pedagogy playbook

Course-agnostic instructional design and anti-boredom rules for `learn-hub`. Designed for drum sequencing first and structured to transfer cleanly to music theory and future courses. Agents expand `## rules distilled from feedback` as owner feedback surfaces recurring patterns (`confusing`, `boring`, `too_easy`, `too_hard`).

## platform invariants & scope boundaries

- **No real-time tap-timing judgement:** never grade latency-sensitive tapping or live performance timing. Grade listening discrimination, diagnosis, feel matching, and step-grid or symbolic construction.
- **Strictly deterministic grading:** every graded step has one unambiguous canonical answer (or numeric tolerance band on dedicated feel-estimation steps) so the 3-try answer reveal always teaches cleanly. Never design open-ended rule or constraint grading DSLs that reject valid musical alternatives or make answer reveals ambiguous.
- **Pure synthesis & notation boundaries (zero bloat):** never author lessons that depend on per-hit unquantized timing nudges, 32nd/64th-note sample chops, acoustic sample packs, traditional sheet music (no staves, clefs, or `VexFlow`), interactive fretboard widgets, or unapproved dependencies. Use 100% keyboard geometry + scale-degree numbers (`1, b3, 5, b7`) + pitched step-grids. Drum courses synthesize from `<= 7` pure-synth voices with `<= 4` active tracks per `step_sequencer_16` step; pitched courses synthesize from the 4-family pure-synth ladder (`bass`, `keys`, `pad`, `lead`).
- **Portrait phone ergonomics (`360x800` to `411x816` CSS px):** zero horizontal or vertical overflow, `>= 48 px` touch targets, instructions and read-only previews in the upper half, and primary actions (`play`, `check`, `continue`) in the bottom third (`>= 50%` viewport height). Never crowd BPM or swing sliders onto `step_sequencer_16`, never squeeze `1.5–2` octaves (`11–14` white keys) into a single horizontal keyboard row, and cap `melodic_sequencer` at `<= 6` scale-filtered pitch rows × `4` editable columns per page.
- **Colorblind-safe states:** never distinguish states with red vs green alone. Use blue/cyan = good, red = bad, yellow = warning, gray/white = neutral, and always pair color with shape, size, or brightness (e.g. missing hit = dashed outline, extra hit = `×`, velocity tiers differentiated by size, fill, and brightness).
- **Honest scope boundaries & off-phone bridges:** teach transferable fundamentals that the platform renders faithfully. When a real-world nuance sits outside quantized pure-synth mobile drills (unquantized micro-timing, acoustic rebound, mic pitch tracking, pitch bends/vibrato, 2-hand piano technique, guitar fretboards, or free-form composition), name the boundary honestly in 1–2 lines and offer a crisp off-phone transfer tip for hardware (`OP-1`, `Dirtywave M8`), synth keys, or guitar/bass.
- **Lowercase, crisp copy:** keep all UI labels, headings, prompts, and button text lowercase, direct, and written as what is true now. Skip filler praise and textbook paragraphs.

## mobile micro-learning & cognitive load

- **3–7 minute micro-sessions:** set `estimatedMinutes` between `3` and `7` (typically 5–9 steps). Target one core concept (or at most two tightly coupled sub-skills) per lesson so new information stays within the ~4-chunk working-memory limit.
- **Single-dimension step focus:** each graded step tests one perceptual or structural dimension at a time while holding irrelevant dimensions constant. Never introduce two new terms in one `markdown_callout` or test pitch/voicing and rhythm simultaneously before each is stable.
- **Mobile copy budgets:** keep text short enough that top-area instructions never push bottom-third primary actions off-screen on a `360x800` viewport:
  - prompts: 1–2 short lines (<= 18 words).
  - `markdown_callout` body: 2–4 crisp lines (~40–70 words max).
  - `multiple_choice` options: 3–4 concise labels of 2–6 words each (schema allows 2–6) so every button clears `48 px` cleanly without scrolling.
  - `explanation`: 1–2 sentences stating *why* the answer works.
- **Modality balance:** pair short copy with playable audio (`audioPreview`, `audio`) or a compact read-only visual rather than writing long prose explanations. Never force the learner to read dense text while simultaneously decoding a visual pattern.
- **Progressive hints:** provide up to 3 short `hints` on challenging steps that narrow attention incrementally (1: point to the beat, layer, or register; 2: name the structural cue; 3: give a concrete anchor without handing away the full solution on hint 1). Never leak 0-based code indexing ("odd steps") into learner-facing copy for `e`/`a` 16ths (say "weak `e`/`a` 16ths"), and never spoil answers in `hints` by naming `clip a`/`clip b` or exact winning option/preset labels.

## perception before symbol (audiation & internalization)

- **Sound before symbol:** sequence every new concept as **contrastive listening -> verbal label & rule -> diagnosis -> construction**. Let the learner hear a clean perceptual difference (`audio_ab_compare` or `audioPreview`) before naming the theory term or showing notation/step strings.
- **Contrasting cases ("a time for telling"):** pair two clips that differ *only* on the target feature (setting `focusTag` such as `hits`, `velocity`, `ghost_note`, `swing`, or `tempo` in rhythm, or minimal pitch/quality pairs in music theory). Hold tempo, kit, and unrelated tracks identical so the ear isolates the invariant before the follow-up `markdown_callout` names it.
- **Function-anchored internalization:** bind symbols to their functional position inside a metric or harmonic frame—not isolated arithmetic. On a 16-step rhythm grid, map hits to beat-function positions (`1 e & a` / Takadimi `ta ka di mi` across a 4x4 beat-by-subdivision layout) so learners internally hear (audiate) where a hit lands in the bar without needing real-time tap drills. In music theory, anchor intervals and chords to scale-degree function and tonic gravity the same way.

### audio clarity & 2-bar contrast clips

- **Match play controls to the question (1 button vs. 2 clips):** `multiple_choice` renders a single `play clip` button. Never write comparative prompts (`"... than ..."`, `"compared to"`, `"vs."`, `"bar 2 vs bar 1"`) backed by a 1-bar or identical-repeat `audio` clip.
  - Use `audio_ab_compare` when the learner chooses *which* of two clips contains the target feature.
  - Use a **2-bar A→B contrast clip** inside `multiple_choice` (`bars: 2`, `tracks` = baseline bar 1, `bar2Tracks` = shifted bar 2 with anchor tracks held identical) when the learner diagnoses *why* a shift changes the feel (e.g., 8th→16th hat subdivision shift, flat→accented velocity, dry→ghosted groove).
  - Set `resolveDownbeat: false` on side-by-side state contrasts so playback ends cleanly after bar 2 without an unexpected bar-1 downbeat hit at step 32; keep `resolveDownbeat: true` (default) for turnaround fills, pickups, and bar-2 variations meant to resolve onto bar 1 beat 1.
  - In a 2-bar `audio_ab_compare` contrasting a static repeat against a `resolveDownbeat: true` variation/fill, explicitly set `bar2Tracks` equal to `tracks` with `bars: 2` and `resolveDownbeat: true` on the static-repeat clip so both clips play matching 33-step resolutions (`src/audio/transport.ts` forces `resolveDownbeat: false` whenever `bar2Tracks` is omitted).
  - Cue the structure explicitly in the prompt and hints (e.g., `"in this 2-bar clip, why does bar 2 feel busier than bar 1?"`).
- **Pure-synth 7-voice timbre clarity & phone-speaker unmasking:** author contrasting layers against the actual spectral ladder in `src/audio/voices.ts` (low → high at `x` / `X`, with `MASTER_HEADROOM_GAIN = 0.62` soft-clipping and disjoint noise-buffer offsets):
  - `kick`: velocity-shaped 808 thump — LP `390 / 920 Hz` (`180 Hz` on `g`), velocity-scaled pitch drop (`112 / 142 / 188→40–44 Hz`), saturation drive (`0.8 / 1.15 / 2.4`), and short triangle beater transient on `x`/`X` (`120 ms` at `g`, `200 ms` at `x`, `290 ms` at `X`).
  - `tom`: velocity-shaped pitched turnaround drum — LP `780 / 1480 Hz` (`420 Hz` on `g`), velocity-scaled pitch drop (`205 / 235 / 285→130–136 Hz`), 2nd harmonic (`0.12 / 0.24 / 0.48`), saturation drive (`0.85 / 1.25 / 2.6`), and post-shaper stick attack (`130 ms` at `g`, `220 ms` at `x`, `340 ms` at `X`).
  - `rim`: velocity-shaped dry woody click — directional shell LP `1200 / 1760 Hz` (`900 Hz` on `g`) with saturation (`0.85 / 1.15 / 2.0`) keeping the `480 + 1120 Hz` shell overtone aligned + BP stick snap (`2.6 / 3.8 / 4.4 kHz`), ultra-short decay (`18 ms` at `g`, `26 ms` at `x`, `38 ms` at `X`).
  - `snare`: BP `1600 / 2000 Hz` + `195→118 Hz` triangle body (`160–184 ms`).
  - `clap`: BP `2600 / 3250 Hz` + `4.4 kHz` sheen, 4-burst flam (`0–33 ms`), longer tail (`210–241 ms`, blooming `+90 ms` past snare at `X`).
  - `hat`: fixed HP `5800 Hz` (`Q` presence lift on `X`) `->` LP `9200 / 15500 Hz` (`6600 Hz` on `g`), crisp closed tick (`54 ms` at `x`, `98 ms` at `X`, `30 ms` at `g`); chokes `open_hat`.
  - `open_hat`: 6-osc metallic shimmer (`BP 8500 Hz -> fixed HP 6000 Hz -> LP 9800 / 15500 Hz`, `320–368 ms`), choked by `hat`.
- **Unmasking authoring rules:**
  - Never place `open_hat` and `hat` on the exact same step index expecting an audible open-hat ring (`hat` fires after `open_hat` in `TRACK_TRIGGER_ORDER` and mutes simultaneous `open_hat` attacks immediately).
  - Give a contrasted layered voice (`clap` over `snare`, `rim` over `snare`, `tom` over `kick`) at least `x` or `X` velocity so its spectral band and tail read unmistakably on phone speakers.
  - Place `g` (ghost) hits (`0.28×` gain, `0.42×` filter) on unmasked weak/offbeat slots (`e`/`a`) rather than stacked directly underneath an accented (`X`) low/mid voice (`kick`, `snare`, `clap`, `tom`, `rim`) on the same step.
  - Describe voices honestly in prompts and hints according to their synthesized character (never describe a voice with acoustic traits the synth does not produce).

### pitched pure-synth clarity, tonal framing & lower interval limits

Pitched lessons (`keys-scales-and-ear`, `chords-and-progressions`, `melody-and-lead`, `loop-to-track-arrangement`) obey the acoustic and psychoacoustic bounds in `docs/research/pitched-music-foundations.md`:

- **4-family pitched spectral ladder & headroom:** all pitched voices route through `pitchedBus` (`HPF 45 Hz` -> `0.85` gain) into `MASTER_HEADROOM_GAIN = 0.62` (`tanh(1.25x)`), using `baseGain / N^0.55` polyphony scaling, `>= 5 ms` anti-click linear attacks, `0 cents` detune on `keys`/`lead` (`<= ±5 cents` on `pad`), and hard MIDI range **`36–84` (`C2–C6`)** (`< C2` vanishes on phone speakers; `> C6` pierces):
  - `bass` (mono): `E2–G3` (MIDI `40–55`, hard floor `C2` `36`); saw+tri + subtle saturation puts harmonics `H2–H4` above the `180–250 Hz` phone-speaker rolloff, LP settles `360–750 Hz`.
  - `keys` (poly `<= 8`): `C3–G5` (`48–79`); tri+saw+short `2·f0` tine, HP `140 Hz`, pitch-tracked LP `<= 1800/3400 Hz`.
  - `pad` (poly `<= 6`): `C3–E5` (`48–76`); HP `180 Hz`, dark LP `1200 Hz`, `-6 to -9 dB` under foreground `keys`/`lead`.
  - `lead` (mono): `C4–A5` (`60–81`, hard ceiling `C6` `84`); square+saw, HP `220 Hz`, LP `<= 2600/4200 Hz` (`+2.5 dB` @ `2.1 kHz`), staying strictly below `hat`/`open_hat` (`>= 5.8 kHz`).
- **Tonal-center framing & mode discipline:** never test scale degrees or modal color cold (without a key). Precede functional ear probes with a **`1.2–2.2 s`** tonic drone (`1` or `1+5` pad) or short cadence (`1–5–1` / `I–IV–V–I`), replay context whenever consecutive steps switch tonic, and teach modes (`Dorian`, `Mixolydian`) via **parallel single-degree alteration** (`b6 -> 6`, `7 -> b7`) rather than white-key rotation tricks.
- **Intervals & inversions in context:** introduce intervals melodically (sequential over a drone) before harmonically (simultaneous), and use a brief `60–80 ms` arpeggio roll scaffold (`arpeggio_then_block`) before simultaneous block chords when testing close voicings on phone speakers. Teach chord inversions inside **2–4 chord voice-leading motion** (stepwise bass or glued shared tones), never as cold isolated inversion flashcards.
- **Plomp-Levelt Lower Interval Limits (LILs):** close low-register intervals collapse into critical-band mud on mono phone speakers. Enforce bottom-note floors for `keys`/`pad` voicings: `m2 >= E4` (`64`), `M2 >= C4` (`60`), `m3 >= E3` (`52`, hard floor `D3` `50`), `M3 >= D3` (`50`, hard floor `C3` `48`), `P4/tritone >= C3` (`48`), `P5 >= G2` (`43`). Keep close triads/7ths inside `C3–G5` (sweet spot `E3–E5`), separate `bass` (`E2–E3`) from chord 3rds by `>= P5`, and keep `lead` in `C4–G5` above chords.
- **Canonical pitch representation & octave-equivalence safety:** author YAML pitches in SPN (`^[A-G][#b]?[2-6]$`) normalized to integer MIDI (`36–84`) so enharmonic spellings (`C#4` / `Db4`) never cause grading mismatches, spell keys/modes from their parent major key with zero `##`/`bb`, and set explicit `matchMode` (`pitch_class` for blind tonic hunting, `pitch_class_with_bass` for slash/inversion drills, `exact_midi` for exact voicings, scales, and melodies) so learners are never failed for an octave-equivalent tonic.

## theory for practical transfer (anti-rote design)

- **Teach *why* patterns work:** explain the structural mechanism behind every pattern so learners can adapt grooves live or compose from scratch rather than memorizing button shapes:
  - **metric & rhythmic gravity:** how downbeats pull tension back home and how syncopation borrows weight from the missing strong beat.
  - **dynamic hierarchy:** how `X` (accent), `x` (normal), and `g` (ghost) separate structural landmarks from forward-motion texture (e.g. a ghost snare on `3a` leading into beat 4: `"....|X...|...g|X..."`).
  - **subdivision & additive groupings:** how asymmetric groupings create cross-rhythmic drive inside a 4/4 grid (e.g. 8th-note tresillo `3+3+2` on a 16-step grid: `"X...|..X.|....|X..."`).
  - **transformative edits:** show how muting, shifting, or re-accenting a single layer flips the feel of a groove (or how altering one chord tone changes harmonic function).
- **Styles as applied lenses:** establish transferable fundamentals first; introduce genre skeletons (e.g. boom-bap, breakbeat, Latin cross-rhythms, or idiom-specific chord progressions) as applied demonstrations of those fundamentals, never as disconnected visual templates.

## staged ear-to-grid transcription

Split ear transcription into two distinct stages across separate steps so each screen stays uncluttered and grades one clear skill:

1. **Stage 1 — macro feel estimation (outside the grid):** isolate tempo band, half-time vs double-time perception traps (where backbeat placement shifts felt speed), and straight vs swung feel using `audio_ab_compare`, `multiple_choice`, or a dedicated lightweight feel-matcher block. Never put BPM or swing sliders on `step_sequencer_16`.
2. **Stage 2 — hit & velocity construction (feel locked):** lock BPM and swing on reference-clip grid steps (`play target` vs `play mine`, `<= 4` active tracks) so working memory focuses purely on transcribing onsets and dynamics. Introduce `judge: [hits]` before tightening to `judge: [hits, velocity]`.

Apply the same macro-then-micro split to pitched courses: establish tonic/key/mode by ear first, then isolate one construction dimension at a time using deterministic scaffolds (`lockedNotes` for chord quality, `previousVoicing` ghosts for minimal-motion voice leading, `lockedRhythmSteps` for chord-tone targeting, `bar1Context` read-only call -> editable Bar 2 response) before fading to blank ear transcription. Never substitute open-ended rule/constraint grading DSLs for deterministic ear-matched or single-target drills.

## 2-bar call-and-response for variations & fills

- **Context before variation:** teach groove variations, turnaround fills, and musical cadences inside an audible phrase, never as isolated 1-bar fragments or sluggish 4-bar waits.
- **2-bar call-and-response loop (~4–6 s):** pair bar 1 as a steady, read-only anchor phrase ("call") with bar 2 as the editable 16-step variation or turnaround fill ("response"), looping seamlessly back onto bar 1 beat 1. Learners hear tension build in bar 2 and immediately verify whether it resolves cleanly onto beat 1.
- **Deterministic variation drills:** combine ear-matched partial or blank bar-2 completions with `audio_ab_compare` and `multiple_choice` diagnostic checks (e.g. distinguishing a turnaround that launches into beat 1 from one that obscures the downbeat).

## fading scaffolding & diagnostic errors

Progress learners from high support to independent recall, fading scaffolds as mastery rises to avoid the **expertise reversal effect**:

1. **Perceptual discrimination (`audio_ab_compare`):** two clips contrasting one dimension; prompt asks which clip has the target feature.
2. **Brief naming (`markdown_callout`):** attach the concise term and structural *why* immediately after the learner has heard it.
3. **Misconception diagnosis (`multiple_choice`):** check structural recognition and common confusions before asking the learner to build from scratch.
4. **Guided completion (partial editing):** pre-fill stable anchor tracks or early beats (backward fading: keep bar 1 or beats 1–2 intact while the learner completes the target layer or bar-2 turnaround). Grade `hits` before `velocity`.
5. **Independent construction (blank transcription):** blank target track(s) against a locked-feel reference clip with minimal or zero pre-filled anchors.

### diagnostic distractor rules

- Always leave `shuffleOptions: true` on `multiple_choice` so button position is never memorized.
- Design every wrong option around a plausible beginner misconception—never filler jokes or obviously absurd answers.
- Attach a descriptive snake_case `diagnosticTag` to every wrong option (e.g. `confuses_half_time_with_slow_bpm`, `confuses_eighths_with_sixteenths`, `places_ghost_on_downbeat`).
- Pair every graded step with a concise `explanation` that names the concrete cue separating the right answer from the trap.

### visual-widget alignment (direct manipulation over verbal coordinates)

- **Test grid placement on the interactive grid, not verbal MC labels:** never use verbal grid-coordinate labels (`row 3, col 1`, `cols 2 & 4`, `beat 2 (row 2, col 1)`) or verbal key/piano-roll index labels as `multiple_choice` options. Use `step_sequencer_16`, `piano_keyboard`, `chord_loop_builder`, or `melodic_sequencer` (`allowPlayTarget: false` for pure layout/tentpole placement, `allowPlayTarget: true` for ear-matched placement) so the learner manipulates the widget directly. Reserve `multiple_choice` for auditory diagnosis, conceptual *why* checks, and macro feel/harmonic classification.
- **Match copy to the rendered visual (`PatternPreview` vs. `step_sequencer_16`):** `PatternPreview` (`multiple_choice.props.patternPreview`) renders a **1×16 horizontal multi-track beat strip** (`beat 1 | 2 | 3 | 4` left to right), not a 4×4 grid. Never call `PatternPreview` a `"4x4"` grid or mention `row X, col Y` coordinates in `multiple_choice` prompts, options, hints, or explanations—refer to it as `"the 16-step preview"` or `"the beat strip"`. Likewise, never describe `keyboardPreview` or melodic contour strips using staff/clef terminology.
- **Keep pacing balanced after replacing verbal-grid MCs:** when converting a grid-coordinate MC into `step_sequencer_16`, interleave an auditory `multiple_choice` or `audio_ab_compare` so consecutive `step_sequencer_16` steps never exceed 2, and ensure adjacent sequencer steps do not duplicate the exact same target tap.

## spaced repetition, variation & anti-boredom

- **Rich Leitner pools (`1/3/7/16/35` days):** author 4–6 distinct items per concept in `pools/<conceptId>.yaml`, mixing block types and structural angles (discrimination, diagnosis, partial/blank construction) so reviews test the underlying concept rather than a single memorized prompt.
- **Variable practice ranges (`variation`):** specify `bpm`, `swing`, `kits`, and (for pitched courses) transposition/timbre ranges whenever that surface dimension is not the fixed contrast under test. Randomizing tempo, key, or timbre forces perceptual transfer instead of visual shape or static-pitch memorization.
  - Guardrails: do not randomize `swing` on an item contrasting straight vs swung; keep `bpm` musically legible (cap 16th-note melodic loops at `<= 118 BPM`); keep pitched pool transpositions within `[-4, +5]` semitones clamped inside LIL/register bounds (`>= C3` chords, `C4–A5` leads) and visible widget span; **never** transpose items testing a named key's visual black-key tentpoles; rotate clean synth timbres (`keys: ['epiano', 'pluck', 'organ']`, `lead: ['square_lead', 'warm_saw']`) starting in Unit 2+ pools.
- **Anti-boredom lesson pacing:**
  - Never place two `markdown_callout` steps back-to-back.
  - Avoid more than 2 consecutive steps of the same graded block type (exception: a brisk 2–3 step `audio_ab_compare` contrast burst where each step shifts context or narrows the contrast).
  - Alternate listening, diagnosing, and constructing so attention stays fresh across the 3–7 minute arc.
  - Calibrate desirable difficulty: open with a quick perceptual win to establish the anchor, then end with a clean transfer twist (changed tempo, stripped reference voice, or high-contrast distractor) so passing without failed items (straight to Leitner box 2) feels earned.
- **Honest prerequisite graphs:** list in `uses:` only concepts the lesson actively relies on, keeping the graph acyclic so Leitner box-2 unlocks gate difficulty naturally without artificial grind.

### spaced consolidation & same-day remediation

- **4:00 AM study-day rollover + 6-hour consolidation floor:** temporal-rhythm and auditory sequence learning consolidates overnight across sleep (not on an exact 24-hour stopwatch). Schedule Leitner day intervals against a **4:00 AM local study-day rollover** so evening sessions stay due the next morning without drifting later each day, paired with a **6-hour minimum consolidation floor** so late-night sessions (e.g., 3:55 AM) cannot bypass sleep by exploiting the rollover boundary.
- **Separate spaced verification from same-day remediation (Bjork vs. Bloom):** immediate retries, same-day lesson replays, and unscheduled practice drills (`Reschedule: off`) reflect working-memory retrieval strength, never durable storage strength—they must **never** promote Leitner boxes or extend `dueAt`. Route motivated learners into low-stakes corrective practice using varied pool items while requiring a spaced post-sleep retrieval to promote Box 1 → Box 2.
- **Transparent mastery gates & 3-try calibration:** keep Box ≥ 2 prerequisite locks (failing a step requires exhausting all 3 tries, making Box 1 a real mastery signal). Always name every blocking concept and its next spaced-review window on locked screens, and maintain 4–6 distinct varied items per pool so a 3-item corrective drill and the next morning's spaced review never repeat the exact same prompt verbatim.

## pre-ship authoring check

Before running `npm run compile-curriculum`, confirm every lesson and pool satisfies:

1. `estimatedMinutes` is `3`–`7`, testing one primary concept with short lowercase mobile copy.
2. Every new term is preceded or accompanied by an audible contrast (no silent front-loaded lecture stacks).
3. Every 16-step track string has strictly 16 characters from `{X, x, g, .}` (excluding `|`), and every sequencer step uses `<= 4` active tracks with locked BPM/swing.
4. Every `multiple_choice` wrong option carries a meaningful `diagnosticTag` and keeps `shuffleOptions: true`.
5. Every concept has 4–6 varied pool items with safe `variation` bounds where applicable.
6. Every grading rule is deterministic with one unambiguous 3-try reveal and colorblind-safe feedback semantics.
7. No `multiple_choice` option uses verbal `row X, col Y` / `cols 2 & 4` coordinates, and no `multiple_choice` with `patternPreview` calls the 1×16 beat strip a `"4x4"` grid.
8. Every comparative `multiple_choice` with `audio` uses a genuine 2-bar contrast clip (`bars: 2`, `bar2Tracks !== tracks`, `resolveDownbeat: false` for non-turnaround state contrasts, bar-explicit copy) rather than a single repeating bar—or uses `audio_ab_compare`.
9. Contrasted voices are acoustically unmasked on phone speakers (zero simultaneous `open_hat` + `hat` hits on the same step; layered target voices at `x`/`X`; `g` ghost hits placed off `X` low/mid masks).
10. Pitched items use 100% keyboard geometry + scale-degree numbers + pitched step-grids (zero sheet music, zero fretboard widgets, zero raw audio samples, zero open-ended rule DSLs; SPN notes normalized to MIDI `36–84`).
11. Pitched ear drills anchor tonal context (`1.2–2.2 s` drone/cadence), respect Plomp-Levelt LILs (`keys`/`pad` chords in `C3–G5` with `m3 >= E3`, `M3 >= D3`; `lead` in `C4–A5` below `4.2 kHz`; `>= P5` above `bass`), and set `matchMode` cleanly so octave-equivalent tonic hunts never false-fail.
12. Pitched `variation` keeps transpositions inside LIL/register/viewport bounds (disabled on named visual-landmark items), `piano_keyboard` keeps every tap target `>= 48 px` with zero horizontal scroll, and `melodic_sequencer` caps rows at `<= 6` × `4` editable columns per page.

## rules distilled from feedback

- **2026-12-29 — no verbal grid-coordinate `multiple_choice` options (`fb-my7xz0rc-vr42r6`):** never use verbal `row X, col Y` or `cols 2 & 4` labels as `multiple_choice` answer choices to check grid placement. use `step_sequencer_16` for interactive 4×4 grid placement, reserve `multiple_choice` for auditory or conceptual diagnosis, and never describe `PatternPreview`'s 1×16 horizontal strip as a "4x4" grid in prompts, hints, or explanations.
- **2026-12-29 — keep layered synth contrasts spectrally and dynamically unmasked (`fb-my7y8wsr-69tyl8`):** pure-synth voices follow a fixed phone-speaker spectral ladder (`kick < tom < rim < snare < clap < hat`/`open_hat`) with disjoint noise-buffer windows and a soft-clipped headroom bus. keep contrasted layered voices (e.g., `clap` over `snare`, `rim` over `snare`) at `x`/`X`, place `g` ghost hits off `X` low/mid masks on the same step, and never put `open_hat` and `hat` on the exact same step index (simultaneous `hat` mutes `open_hat`).
- **2026-12-29 — never imply a two-clip comparison on a single-clip `multiple_choice` (`fb-my853n0s-cyhyk7`):** `multiple_choice` has one `play clip` button. use `audio_ab_compare` to pick between two clips; to diagnose *why* a shift changes feel inside `multiple_choice`, encode both halves as a 2-bar contrast clip (`bars: 2`, `tracks` = baseline bar 1, `bar2Tracks` = shifted bar 2, `resolveDownbeat: false` for side-by-side state contrasts) and write bar-explicit (`bar 2` vs `bar 1`) prompts, options, and hints.
- **2026-12-30 — avoid octave-equivalent blind half-time/double-time MCs and teach grid-resolution strategy hands-on (`fb-myai9qnc-d9ozyh`):** an 8th-hat half-time clip (e.g., `156 bpm`, snare on beat 3) sounds identical to a 16th-hat standard clip at half the bpm (`78 bpm`, snare on 2 & 4). never mark the standard-backbeat option wrong in a blind `multiple_choice` unless the clip breaks octave equivalence (rapid 16th-note subdivisions impossible at the lower bpm on a 16-step grid) or includes a `patternPreview` strip. explain *why* producers choose each framing (grid resolution and room for rolls/pickups vs. backbeats per bar and coarser spacing), and pair listening/diagnosis steps with hands-on `step_sequencer_16` builds.
- **2026-12-31 — never scale a highpass cutoff upward with velocity on hi-hats (`fb-myb89xq5-ho35xf`):** raising a highpass cutoff on accented (`X`) hits strips out the `6–8.5 kHz` treble band where phone speakers carry hi-hat punch, shrinking `X` vs `x` contrast to `~1 dB` while lowering the highpass on `g` lets in midrange noise. keep highpass floors fixed above `clap`'s upper sheen (`5800–6000 Hz`) and shape velocity brightness directionally with a lowpass (`g < x < X`) plus clear gain, presence `Q`, and envelope separation—and when a learner flags an ear-training contrast as `too_hard`, verify the synthesized phone-band acoustic delta before assuming ear fatigue.
- **2027-01-01 — scale low-end saturation, pitch snap, and beater attack with velocity above phone-speaker bass rolloff (`fb-mycs8kvt-v1xydk`):** feeding an identical low sine sweep into a fixed pre-VCA waveshaper makes `X` and `x` kicks nearly indistinguishable on phone speakers (which roll off below `180–250 Hz`), especially after master soft-clipping compresses loud low-end peaks. give low voices per-velocity saturation drive, pitch-drop intensity, directional lowpass opening (staying below `tom`), and short beater-transient punch so `X` vs `x` keeps clear energy contrast above `180 Hz` even when layered with hats.
