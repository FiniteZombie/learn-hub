# pedagogy playbook

Course-agnostic instructional design and anti-boredom rules for `learn-hub`. Designed for drum sequencing first and structured to transfer cleanly to music theory and future courses. Agents expand `## rules distilled from feedback` as owner feedback surfaces recurring patterns (`confusing`, `boring`, `too_easy`, `too_hard`).

## platform invariants & scope boundaries

- **No real-time tap-timing judgement:** never grade latency-sensitive tapping or live performance timing. Grade listening discrimination, diagnosis, feel matching, and step-grid or symbolic construction.
- **Strictly deterministic grading:** every graded step has one unambiguous canonical answer (or numeric tolerance band on dedicated feel-estimation steps) so the 3-try answer reveal always teaches cleanly. Never design open-ended rule or constraint grading DSLs that reject valid musical alternatives or make answer reveals ambiguous.
- **No DAW micro-timing or sample-pack bloat:** never author lessons that depend on per-hit unquantized timing nudges, 32nd/64th-note sample chops, acoustic sample packs, or unapproved dependencies. Drum courses synthesize from `<= 7` pure-synth voices total, and every `step_sequencer_16` step caps active tracks at `<= 4` with non-stacked `>= 48 px` track selectors.
- **Portrait phone ergonomics (`360x800` to `411x816` CSS px):** zero horizontal or vertical overflow, `>= 48 px` touch targets, instructions and read-only previews in the upper half, and primary actions (`play`, `check`, `continue`) in the bottom third (`>= 50%` viewport height). Never crowd BPM or swing sliders onto `step_sequencer_16`.
- **Colorblind-safe states:** never distinguish states with red vs green alone. Use blue/cyan = good, red = bad, yellow = warning, gray/white = neutral, and always pair color with shape, size, or brightness (e.g. missing hit = dashed outline, extra hit = `×`, velocity tiers differentiated by size, fill, and brightness).
- **Honest scope boundaries:** teach transferable fundamentals that the platform renders faithfully. When a real-world musical nuance sits outside the quantized 16-step synth (e.g. unquantized "drunk" micro-timing offsets, sample-chopped 32nd-note stutters, acoustic stick rebound), name the concept honestly in one line so the learner knows what to explore next on hardware or a DAW.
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
- **Progressive hints:** provide up to 3 short `hints` on challenging steps that narrow attention incrementally (1: point to the beat, layer, or register; 2: name the structural cue; 3: give a concrete anchor without handing away the full solution on hint 1).

## perception before symbol (audiation & internalization)

- **Sound before symbol:** sequence every new concept as **contrastive listening -> verbal label & rule -> diagnosis -> construction**. Let the learner hear a clean perceptual difference (`audio_ab_compare` or `audioPreview`) before naming the theory term or showing notation/step strings.
- **Contrasting cases ("a time for telling"):** pair two clips that differ *only* on the target feature (setting `focusTag` such as `hits`, `velocity`, `ghost_note`, `swing`, or `tempo` in rhythm, or minimal pitch/quality pairs in music theory). Hold tempo, kit, and unrelated tracks identical so the ear isolates the invariant before the follow-up `markdown_callout` names it.
- **Function-anchored internalization:** bind symbols to their functional position inside a metric or harmonic frame—not isolated arithmetic. On a 16-step rhythm grid, map hits to beat-function positions (`1 e & a` / Takadimi `ta ka di mi` across a 4x4 beat-by-subdivision layout) so learners internally hear (audiate) where a hit lands in the bar without needing real-time tap drills. In music theory, anchor intervals and chords to scale-degree function and tonic gravity the same way.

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

Apply the same macro-then-micro split to future courses (e.g. lock tonic/key/mode by ear first, then construct intervals or chord voicings inside that locked frame).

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

## spaced repetition, variation & anti-boredom

- **Rich Leitner pools (`1/3/7/16/35` days):** author 4–6 distinct items per concept in `pools/<conceptId>.yaml`, mixing block types and structural angles (discrimination, diagnosis, partial/blank construction) so reviews test the underlying concept rather than a single memorized prompt.
- **Variable practice ranges (`variation`):** specify `bpm`, `swing`, and `kits` ranges (staying within contract-supported values, e.g. `kits: ['808']` until more synth kits ship) whenever that surface dimension is not the fixed contrast under test. Randomizing tempo/timbre forces perceptual transfer instead of visual shape or static-tempo memorization.
  - Guardrail: do not randomize `swing` on an item whose contrast is straight vs swung, and keep `bpm` ranges within a musically legible band for that pattern.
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

## rules distilled from feedback

- **2026-12-29 — no verbal grid-coordinate `multiple_choice` options (`fb-my7xz0rc-vr42r6`):** never use verbal `row X, col Y` or `cols 2 & 4` labels as `multiple_choice` answer choices to check grid placement. use `step_sequencer_16` for interactive 4×4 grid placement, reserve `multiple_choice` for auditory or conceptual diagnosis, and never describe `PatternPreview`'s 1×16 horizontal strip as a "4x4" grid in prompts, hints, or explanations.
