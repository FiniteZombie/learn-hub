# keys, scales & ear: curriculum research notes

Research specification for Phase 4 `curricula/keys-scales-and-ear/blueprint.md`, `rfcs/RFC-003-piano-keyboard.md`, lesson YAML authoring, and Leitner review pools. Grounded in `docs/specs/music-curriculum-roadmap.md`, `AGENTS.md`, and `.agents/skills/curriculum-architect/PEDAGOGY_PLAYBOOK.md`.

---

## 1. learner starting point & scope boundaries

### starting strengths & priority gaps

- **Existing comfort zone (leverage immediately):** strong bass & groove intuition; once told the key and anchored on `1` + `5` on an instrument, can already intuit playable lines around a groove. Works across hardware grooveboxes (**OP-1**, **Dirtywave M8**), DAWs, **synth keys**, **guitar**, and **bass**.
- **Priority gaps closed by this course:**
  1. **Tonic hunting by ear:** hearing where "home" (`1`) sits inside a moving groove or chord loop—even when the loop starts on `IV`, `V`, `bVI`, or `bVII`—so live jams do not stall waiting for someone to call out the key.
  2. **Functional scale-degree hearing inside a key (not isolated 2-note interval trivia):** hearing every note by its *gravitational pull* toward `1` and `5` inside an established tonal center (`3` bright rest vs. `b3` dark rest, `4` leaning down to `3`/`b3`, `7` magnetizing up a semitone to `1`, `b7` relaxed groove tension, `6` Dorian lift vs. `b6` dark pull to `5`). Decontextualized 2-note interval flashcards fail in real jams because the same 4-semitone jump sounds completely different as `1–3` in major, `b3–5` in minor, or `b6–1` in natural minor.
  3. **Visual keyboard geometry & non-C black-key tentpoles:** breaking the "C major all-white crutch." Instead of memorizing 7 note letters per key, the learner anchors every non-C key to its **1–3 visual black-key tentpoles** inside the `2+3` black-key island layout (e.g., `D` major's twin black `3`/`7` tentpoles `F#`/`C#`, `Eb` major's black `1`/`4`/`5` triangle `Eb`/`Ab`/`Bb`, `G` major's lone `F#` magnet).
  4. **Core practical scales & modes:** **Major** (Ionian), **Natural Minor** (Aeolian), **Minor & Major Pentatonic**, **Dorian** (`1 2 b3 4 5 6 b7`), and **Mixolydian** (`1 2 3 4 5 6 b7`). These six pitch collections cover the vast majority of pop/indie, electronic, hip-hop, funk, and post-hardcore jams without conservatory mode-chart overload.

### locked invariants & honest scope boundaries

- **Notation system:** 100% keyboard geometry + scale-degree numbers (`1, 2, b3, 3, 4, 5, b6, 6, b7, 7`) + pitch-name anchors (`C, D, Eb, F#...`). Zero traditional sheet music (no staves, clefs, key-signature sharps/flats memorization, or `VexFlow`).
- **Deterministic grading only:** every graded step has one unambiguous canonical answer (single pitch/pitch-class, exact pitch set, or multiple-choice/A-B selection) with clean 3-try answer reveal—never open-ended "improvise a scale" constraint DSLs.
- **Zero fretboard widgets, zero raw audio samples, zero live timing/pitch mic input:** pure Web Audio synthesis (`keys`/`pad`, `bass`, `lead`, locked drums) tuned for phone speakers; portrait `360×800` to `411×816` CSS px zero overflow with `>= 48 px` touch targets and colorblind-safe states (blue/cyan = good, red = bad, yellow = warning, gray/white = neutral + shape/size/brightness).

| out-of-scope skill | why the phone app stops here | honest off-phone next step |
| :--- | :--- | :--- |
| **real-time sight-singing / mic pitch tracking** | phone mic latency, room noise, and vocal register variance make deterministic grading noisy and frustrating | hum `1`, `5`, and target scale degrees out loud while tapping `play target` and during live jams |
| **2-octave piano fingering & thumb-under speed** | portrait touch keys teach visual geometry, pitch-class landmarks, and ear-to-key mapping—not physical wrist/finger technique | drill slow 1-octave tentpole runs on synth keys or OP-1 mini-keys using Section 5 bridges |
| **interactive guitar / bass fretboard widgets** | duplicating a second pitch widget splits screen space and engineering focus without adding new musical concepts | transfer degree formulas (`1–b3–4–5–b7`, `+6`, `+b7`) directly onto strings via Section 5 bridges and the future off-phone drill sheet |
| **exotic / jazz / classical scales** (Harmonic/Melodic Minor, Phrygian, Lydian, Locrian, diminished, whole-tone) | front-loading 7-mode charts dilutes daily jam fluency on Major, Minor, Pentatonic, Dorian, and Mixolydian | once the 4-mode parallel switch (`3/b3`, `6/b6`, `7/b7`) is fluent, apply the same single-degree shift to Phrygian (`b2`) or Lydian (`#4`) |
| **real-time jam reaction speed** | touch latency and Bluetooth delay rule out timed live-response scoring | lock the ear compass deterministically in-app first, then test speed by finding keys along to shuffled playlists on an instrument |

---

## 2. pedagogical progression (5 units, 19 lessons, 19 concepts)

Each lesson teaches strictly one `conceptId`, runs **4–7 minutes** (5–8 steps), and pairs 1-to-1 with a spaced-repetition review pool (`pools/<conceptId>.yaml`, 4–6 varied items). **`keys-scales-and-ear` Lesson 1 has `uses: []`** so it runs in parallel with `drum-sequencing` from day one.

### unit overview & cross-course unlock map

| unit id | title | focus | lessons | cross-course unlock role |
| :--- | :--- | :--- | :---: | :--- |
| `unit-1-tonic-and-third` | tonic gravity, `1–5` anchors & the `3`/`b3` switch | `2+3` black-key landmarks, semitone/whole-step geometry, hearing tonic `1` home, locking `5`, flipping `3` vs. `b3` | 4 | **unlocks `chords-and-progressions` U1** (strict Box `>= 2` from Lesson 1) |
| `unit-2-pentatonics-and-degrees` | pentatonic frames & functional scale degrees | minor & major pentatonic jam nets, full 7-note Major & Natural Minor scale-degree tendency gravity (`4->3`, `7->1`, `b6->5`) | 4 | **unlocks `melody-and-lead` U1** (strict Box `>= 2`, alongside `drum-sequencing` U1–U3 & `chords-and-progressions` U1–U2) |
| `unit-3-non-c-key-tentpoles` | visual black-key tentpoles across real keys | 1-accidental keys (`G/Em`, `F/Dm`), sharp keys (`D/Bm`, `A/F#m`, `E`), flat keys (`Bb/Gm`, `Eb/Cm`, `Ab/Fm`), relative vs. parallel keys | 4 | downstream (parallel study already open) |
| `unit-4-dorian-and-mixolydian` | modal color: dorian & mixolydian | parallel single-degree modal switches (`+6` Dorian, `+b7` Mixolydian) + non-white-key modal tentpoles | 4 | downstream *(optional bridge into late modal units of Courses 3–4)* |
| `unit-5-modal-ear-and-key-switching` | modal ear compass & live jam key hunting | 2-question 4-mode ear flowchart, non-tonic-starting loops (`IV`/`bVI`/`bVII`/`V` traps), blind key & mode transfer capstone | 3 | course capstone |

### cross-course handoff contract (units 1–2)

To guarantee early parallel play without bottlenecking sibling courses behind Units 3–5:

1. **Unit 1 -> `chords-and-progressions` U1:**
   - Handoff `conceptId`s: `keyboard-black-key-landmarks`, `tonic-home-gravity`, `root-fifth-anchor`, `major-minor-third-switch`.
   - *Practical wiring:* `chords-and-progressions` Lesson 1 declares `uses: [major-minor-third-switch]` (which transitively guarantees all four Unit 1 concepts reached Box `>= 2` cleanly, or explicitly lists `[root-fifth-anchor, major-minor-third-switch]` for crystal-clear locked-card diagnostics). Because `1–5` power-chord frames and the `3`/`b3` quality switch are already internalized by ear and on keys, `chords-and-progressions` can jump straight into major/minor triads, `sus2`/`sus4`, and power chords without rehashing basic keyboard literacy.
2. **Unit 2 -> `melody-and-lead` U1:**
   - Handoff `conceptId`s: `minor-pentatonic-frame`, `major-pentatonic-frame`, `major-scale-degree-gravity`, `natural-minor-degree-gravity`.
   - *Practical wiring:* `melody-and-lead` Lesson 1 declares `uses:` pointing to `minor-pentatonic-frame` and `natural-minor-degree-gravity` (or `[major-scale-degree-gravity, natural-minor-degree-gravity]`, which transitively guarantees both pentatonics plus all Unit 1 foundations) alongside early `drum-sequencing` and `chords-and-progressions` U1–U2 handoffs.
3. **Units 3–5 stay cleanly downstream:** non-C sharp/flat tentpoles, Dorian/Mixolydian modes, and blind non-tonic-start key hunting deepen real-world jam mastery in parallel while never blocking Courses 3 or 4 from opening.

### acyclic prerequisite DAG (`teaches` / `uses`)

Every `uses:` edge points strictly backward to an earlier lesson. Controlled parallel branching inside Units 3 and 4 avoids artificial single-file grind while keeping prerequisite mastery honest.

```text
Unit 1 (unit-1-tonic-and-third)  ──> unlocks chords-and-progressions U1
  keyboard-black-key-landmarks (uses: [])
    └─> tonic-home-gravity (uses: [keyboard-black-key-landmarks])
          └─> root-fifth-anchor (uses: [tonic-home-gravity])
                └─> major-minor-third-switch (uses: [root-fifth-anchor])

Unit 2 (unit-2-pentatonics-and-degrees)  ──> unlocks melody-and-lead U1
  minor-pentatonic-frame (uses: [major-minor-third-switch])
    ├─> major-pentatonic-frame (uses: [minor-pentatonic-frame])
    │     └─> major-scale-degree-gravity (uses: [major-pentatonic-frame])
    └───────────┴─> natural-minor-degree-gravity (uses: [minor-pentatonic-frame, major-scale-degree-gravity])

Unit 3 (unit-3-non-c-key-tentpoles)
  one-accidental-key-tentpoles (uses: [major-scale-degree-gravity, natural-minor-degree-gravity])
    ├─> sharp-key-tentpoles (uses: [one-accidental-key-tentpoles])
    └─> flat-key-tentpoles (uses: [one-accidental-key-tentpoles])
          └─> relative-vs-parallel-keys (uses: [sharp-key-tentpoles, flat-key-tentpoles])

Unit 4 (unit-4-dorian-and-mixolydian)
  dorian-mode-color (uses: [natural-minor-degree-gravity, relative-vs-parallel-keys])
    └─> dorian-key-tentpoles (uses: [dorian-mode-color])
  mixolydian-mode-color (uses: [major-scale-degree-gravity, relative-vs-parallel-keys])
    └─> mixolydian-key-tentpoles (uses: [mixolydian-mode-color])

Unit 5 (unit-5-modal-ear-and-key-switching)
  four-mode-ear-compass (uses: [dorian-key-tentpoles, mixolydian-key-tentpoles])
    └─> non-tonic-key-hunting (uses: [four-mode-ear-compass])
          └─> key-and-mode-jam-transfer (uses: [non-tonic-key-hunting])
```

### unit-by-unit lesson arc & rationale

#### unit 1 (`unit-1-tonic-and-third`): tonic gravity, `1–5` anchors & the `3`/`b3` switch

*Order rationale:* orient visually on the keyboard first (1 quick lesson), lock tonic gravity (`1`) immediately so every subsequent note is heard inside a key, anchor `5` next to leverage the owner's bass/groove comfort zone, then flip `3`/`b3` inside that `1–5` shell to unlock `chords-and-progressions`.

1. **`u1-keyboard-landmarks`** (`4 min`) — `teaches: [keyboard-black-key-landmarks]`, `uses: []`
   - *Core:* `2+3` black-key islands as the visual compass (`C` left of 2-group, `F` left of 3-group, `D` between 2-group), octave equivalence (same chroma, higher/lower height), and half-step (adjacent key, including `E–F` and `B–C` with no black key) vs. whole-step (skip 1 key) geometry.
2. **`u1-tonic-home-gravity`** (`5 min`) — `teaches: [tonic-home-gravity]`, `uses: [keyboard-black-key-landmarks]`
   - *Core:* hearing "home" (`1`) as tonal gravity inside a short groove/vamp—contrasting phrases that resolve on `1` vs. hang open on `5`, `2`, or `b7`, then auditioning `piano_keyboard` against a looping groove to find `1` by ear.
3. **`u1-fifth-anchor-frame`** (`5 min`) — `teaches: [root-fifth-anchor]`, `uses: [tonic-home-gravity]`
   - *Core:* locking `5` (7 semitones up / 5 semitones down from `1`)—hearing its hollow, fused consonance vs. `1` (home) and `4` (soft upward rub), eliminating the `5`-vs-`1` confusion, and finding `5` on the keyboard from white- and black-key roots (`C->G`, `D->A`, `F->C`, `Bb->F`, `E->B`).
4. **`u1-major-minor-third-switch`** (`5 min`) — `teaches: [major-minor-third-switch]`, `uses: [root-fifth-anchor]`
   - *Core:* the 1-semitone mood switch inside `1–5`: bright `3` (4 semitones) vs. dark `b3` (3 semitones). Ear A/B over locked `1–5` drones/grooves, octave-invariant `3`/`b3` identification, and direct `3 ↔ b3` toggling on `piano_keyboard` across 4–5 keys.

#### unit 2 (`unit-2-pentatonics-and-degrees`): pentatonic frames & functional scale degrees

*Order rationale:* teach pentatonics *before* 7-note scales because removing the two sharpest half-step tendency notes (`2`/`b6` in minor, `4`/`7` in major) gives an instant 5-note jam frame; then add the missing half-step magnets (`4`, `7`, `2`, `b6`) one scale at a time so their gravitational pull is unmistakable.

5. **`u2-minor-pentatonic-frame`** (`5 min`) — `teaches: [minor-pentatonic-frame]`, `uses: [major-minor-third-switch]`
   - *Core:* `1, b3, 4, 5, b7`—expanding `1–b3–5` with `4` (gentle lift) and `b7` (grooving whole-step cushion below `1`). Builds the frame in `A` minor (all white) AND immediately transfers to `D` minor, `E` minor, and `C` minor (`Eb, Bb`) so pentatonic never fossilizes into "white keys."
6. **`u2-major-pentatonic-frame`** (`5 min`) — `teaches: [major-pentatonic-frame]`, `uses: [minor-pentatonic-frame]`
   - *Core:* `1, 2, 3, 5, 6`—expanding `1–3–5` with `2` (open step above home) and `6` (warm nostalgic lift above `5`). Contrasts major vs. minor pentatonic over identical grooves and previews why `C` major pentatonic and `A` minor pentatonic sound totally different despite sharing 5 white keys.
7. **`u2-major-scale-gravity`** (`6 min`) — `teaches: [major-scale-degree-gravity]`, `uses: [major-pentatonic-frame]`
   - *Core:* adding Major's two half-step magnets to major pentatonic: `4` (pulls down a semitone into `3`) and `7` (leading tone pulling up a semitone into `1`). Functional ear identification of all 7 degrees (`1 2 3 4 5 6 7`) grouped as stable pillars (`1, 3, 5`) vs. active tendencies (`2, 4, 6, 7`).
8. **`u2-natural-minor-gravity`** (`6 min`) — `teaches: [natural-minor-degree-gravity]`, `uses: [minor-pentatonic-frame, major-scale-degree-gravity]`
   - *Core:* adding Natural Minor's two tension notes to minor pentatonic: `2` (bridges `1` and `b3`) and `b6` (heavy, melancholic half-step pull down into `5`). Contrasts `b6 -> 5` dark gravity against `6 -> 5` major warmth, and `b7` whole-step groove feel against major `7 -> 1`.

#### unit 3 (`unit-3-non-c-key-tentpoles`): visual black-key tentpoles across real keys

*Order rationale:* once degree function is internalized in Units 1–2, systematically retire the C-major crutch by grouping non-C keys by **visual black-key tentpole shape** (1-black -> sharp guitar/indie keys -> flat synth/hip-hop keys -> relative vs. parallel mental model).

9. **`u3-one-accidental-keys`** (`5 min`) — `teaches: [one-accidental-key-tentpoles]`, `uses: [major-scale-degree-gravity, natural-minor-degree-gravity]`
   - *Core:* the tentpole method on the two 1-black-key pairs: **`G` major / `E` minor** (lone black `F#` = `7` in `G`, `2` in `Em`) and **`F` major / `D` minor** (lone black `Bb` = `4` in `F`, `b6` in `Dm`). Ear A/B exposes what happens when you "forget" the lone black tentpole (`F` natural drops `G` into Mixolydian; `B` natural turns `F` sharp/tritone).
10. **`u3-sharp-key-tentpoles`** (`6 min`) — `teaches: [sharp-key-tentpoles]`, `uses: [one-accidental-key-tentpoles]`
    - *Core:* high-frequency guitar/indie/post-hardcore sharp keys on keyboard: **`D` major / `B` minor** (twin black `F#, C#` = `3` & `7` in `D`), **`A` major / `F#` minor** (`C#, F#, G#` = `3, 6, 7` in `A`), and **`E` major / `C#` minor** (four black keys `F#, G#, C#, D#` leaving only `E, A, B` as white pillars `1, 4, 5`!).
11. **`u3-flat-key-tentpoles`** (`6 min`) — `teaches: [flat-key-tentpoles]`, `uses: [one-accidental-key-tentpoles]`
    - *Core:* high-frequency electronic/hip-hop/synth flat keys: **`Bb` major / `G` minor** (`Bb, Eb` = black `1, 4` in `Bb` / black `b3, b6` in `Gm`), **`Eb` major / `C` minor** (`Bb, Eb, Ab` = black `1, 4, 5` triangle in `Eb` / black `b3, b6, b7` triad in `Cm`), and **`Ab` major / `F` minor** (`Bb, Eb, Ab, Db` leaving `C, F, G` as white anchors).
12. **`u3-relative-vs-parallel-keys`** (`6 min`) — `teaches: [relative-vs-parallel-keys]`, `uses: [sharp-key-tentpoles, flat-key-tentpoles]`
    - *Core:* cleanly separates **relative pairs** (identical keyboard tentpoles, tonic shifts 3 semitones: `G/Em`, `Eb/Cm`, `D/Bm`) from **parallel pairs** (identical tonic `1` & `5`, mode flips `3/6/7 ↔ b3/b6/b7`: `D maj / D min`, `C maj / C min`). Proves by ear that shifting the bass drone under an unchanged melody flips major ↔ minor instantly.

#### unit 4 (`unit-4-dorian-and-mixolydian`): modal color — dorian & mixolydian

*Order rationale:* teach modes via **parallel single-degree alteration** (changing 1 note from Natural Minor or Major on the same tonic), NEVER via the conservatory "start C major on D" shortcut—because live ears hear Dorian as "cool minor with raised `6`" and Mixolydian as "swagger major with `b7`."

13. **`u4-dorian-raised-sixth`** (`6 min`) — `teaches: [dorian-mode-color]`, `uses: [natural-minor-degree-gravity, relative-vs-parallel-keys]`
    - *Core:* Dorian = Natural Minor + raised **`6`** (`1 2 b3 4 5 6 b7`). Contrasts `b6 -> 5` dark drag against `6`'s cool, funky, bittersweet lift over locked minor grooves (house, funk, hip-hop, post-hardcore vamps); learner transforms Natural Minor into Dorian by flipping `b6 -> 6` on `piano_keyboard`.
14. **`u4-dorian-across-keys`** (`5 min`) — `teaches: [dorian-key-tentpoles]`, `uses: [dorian-mode-color]`
    - *Core:* breaks the "Dorian = D white keys" trap by mapping the raised-`6` tentpole across practical keys: `D` Dorian (all white), `A` Dorian (`F#` = `6`), `E` Dorian (`F#, C#` with `C#` = `6`), `G` Dorian (`Bb` + white `E` = `6`), and `C` Dorian (`Eb, Bb` + white `A` = `6`).
15. **`u4-mixolydian-flat-seventh`** (`6 min`) — `teaches: [mixolydian-mode-color]`, `uses: [major-scale-degree-gravity, relative-vs-parallel-keys]`
    - *Core:* Mixolydian = Major + lowered **`b7`** (`1 2 3 4 5 6 b7`). Contrasts major `7 -> 1` classical snap against `b7`'s hypnotic rock/indie/electronic swagger while proving `3` stays bright major; learner flips `7 -> b7` on `piano_keyboard`.
16. **`u4-mixolydian-across-keys`** (`5 min`) — `teaches: [mixolydian-key-tentpoles]`, `uses: [mixolydian-mode-color]`
    - *Core:* breaks the "Mixolydian = G white keys" trap across `G` Mixolydian (all white), `D` Mixolydian (`F#` = `3`, white `C` = `b7`), `A` Mixolydian (`C#, F#`, white `G` = `b7`), `E` Mixolydian (`F#, G#, C#`, white `D` = `b7`), and `C` Mixolydian (lone black `Bb` = `b7`).

#### unit 5 (`unit-5-modal-ear-and-key-switching`): modal ear compass & live jam key hunting

*Order rationale:* synthesize keyboard tentpoles and functional ear into fast real-world jam habits—diagnosing all 4 modes on any root, avoiding non-tonic-start illusions, and tracking mid-song key/mode shifts.

17. **`u5-four-mode-ear-compass`** (`6 min`) — `teaches: [four-mode-ear-compass]`, `uses: [dorian-key-tentpoles, mixolydian-key-tentpoles]`
    - *Core:* locks the 2-step jam decision tree on a shared tonic: **Step 1:** hear `3` (Major family) vs. `b3` (Minor family). **Step 2:** if Major family -> `7` (Major) vs. `b7` (Mixolydian); if Minor family -> `b6` (Natural Minor) vs. `6` (Dorian).
18. **`u5-non-tonic-start-key-hunting`** (`6 min`) — `teaches: [non-tonic-key-hunting]`, `uses: [four-mode-ear-compass]`
    - *Core:* defeats the #1 live-jam trap—loops starting on `IV`, `bVI`, `bVII`, or `V` (e.g., `F–G–Am` or `Bb–C–Dm` or `G–D–A`). Trains the 3-step ear hunt on `piano_keyboard`: locate where the phrase *rests* (`1`), test `5` above it, then confirm `3`/`b3` + `6`/`b7`.
19. **`u5-key-switching-transfer`** (`7 min`) — `teaches: [key-and-mode-jam-transfer]`, `uses: [non-tonic-key-hunting]`
    - *Core:* course capstone—unseen grooves in arbitrary sharp/flat keys plus parallel mode-switch sections (e.g., Verse in `E` Natural Minor -> Chorus lifting into `E` Dorian, or `D` Major -> `D` Mixolydian breakdown). Learner hunts `1`, classifies mode, and builds the exact signature tentpoles on `piano_keyboard`.

### sound-before-symbol, fading scaffolds & Leitner pool variation

- **Sound-before-symbol lesson rhythm:**
  1. Open with a minimal-pair `audio_ab_compare` holding tempo, drum groove, bass pattern, and tonic identical while changing *only* the target degree or tonal center.
  2. Follow with one concise `markdown_callout` (2–4 lines + playable `audioPreview`) naming the degree/tentpole and *why* it pulls that way.
  3. Run a `multiple_choice` auditory diagnosis check targeting 2–3 high-frequency misconceptions.
  4. Move to scaffolded `piano_keyboard` construction (partial `starterNotes` / `lockedNotes`, tonic highlighted), then fade scaffolds on the final transfer step.
- **4-tier fading scaffold ladder on `piano_keyboard`:**
  1. *Anchored:* tonic key highlighted (`1` badge) + degree labels on `lockedNotes` (`1`, `5`) + continuous tonic drone.
  2. *Tonic-dot only:* neutral dot marks tonic key, zero degree labels shown; learner hears and places target degrees.
  3. *Key-named, bare keys:* prompt names key/mode (`d dorian`), zero visual highlights on keys; learner relies on `2+3` black-key tentpoles and ear.
  4. *Blind ear-hunt:* zero key name and zero key markers; learner loops the backing groove, auditions keys freely, and locks `1` or the target signature degree by ear.
- **Leitner review pool variations (`pools/<conceptId>.yaml`, 4–6 items per concept):**
  - *Key transposition (`transpositionKeys`):* vary the tonic across keys (bounded within `[-4, +5]` semitones and clamped to Plomp-Levelt Lower Interval Limits and voice register bounds) whenever the tested skill is functional/intervallic (Units 1–2 ear degrees, Unit 4–5 mode discrimination). Guardrail: **never** randomize the key on an item specifically testing a named visual tentpole (e.g., "select the 2 black-key tentpoles of `D` major").
  - *Timbre & register rotation:* rotate probe/melody voice across `keys` (`C3–G5`, presets `['epiano', 'pluck', 'organ']`), `lead` (`C4–A5`, `E4–G5` sweet spot), and `bass` (`E2–G3` with strong 2nd–4th harmonics) so Leitner reviews test *functional degree chroma*, never one memorized raw frequency.
  - *Backing context variation:* mix sustained `1–5` pad drones, pulsed bass+drum grooves, and 2-chord vamps so ear recognition transfers from clean study drones to live jams.

---

## 3. diagnostic misconceptions & `diagnosticTag` catalog

Every wrong `multiple_choice` option and deterministic `piano_keyboard` failure rule maps to one snake_case `diagnosticTag` below so feedback names the exact perceptual or geometric trap.

| `diagnosticTag` | misconception | auditory / structural cue separating right from wrong | primary units / blocks |
| :--- | :--- | :--- | :--- |
| `confuses_pitch_height_with_degree` | assumes a higher pitch must be a brighter or higher-numbered degree (e.g., hearing high `b3` as `3`, or low `5` below `1` as `4`/`b3`) | degree function is octave-invariant pitch-class pull toward `1`; low `5` still fuses hollow with `1`, and high `b3` still darkens the tonic | U1–U2 (`audio_ab_compare`, `multiple_choice`, `piano_keyboard`) |
| `mistakes_fifth_for_tonic` | picks `5` as `1` when a groove lingers on dominant tension or plays a `5 -> 1` bass pickup | stopping on `5` feels suspended and unfinished; dropping to `1` settles with zero remaining pull | U1, U5 (`multiple_choice`, `piano_keyboard`) |
| `mistakes_first_chord_for_tonic` | assumes the very first bass note or chord on bar 1 beat 1 is automatically the key tonic (`1`) | many grooves open on `IV`, `bVI`, `bVII`, or `V`; test which note feels at rest when sustained across the whole loop and where phrases end | U1, U5 (`multiple_choice`, `piano_keyboard`) |
| `mistakes_fourth_for_fifth` | confuses `4` (5 semitones above `1`) with `5` (7 semitones above `1`) | `5` locks transparently into `1` with zero friction; `4` carries gentle upward tension that leans down into `3`/`b3` | U1–U2 (`multiple_choice`, `piano_keyboard`) |
| `confuses_major_and_minor_third` | swaps `3` (4 semitones) and `b3` (3 semitones) by ear or by miscounting across white-key semitones | `3` opens the `1–5` shell into bright major stability; `b3` immediately darkens it—always count black + white keys along the top edge | U1, U4–U5 (`audio_ab_compare`, `multiple_choice`, `piano_keyboard`) |
| `misses_missing_black_key_semitone` | assumes every adjacent white-key pair is a whole step, forgetting `E–F` and `B–C` have no black key between them | `E->F` and `B->C` are 1 semitone (half step); building a whole step from `E` or `B` must climb onto `F#` or `C#` | U1, U3 (`multiple_choice`, `piano_keyboard`) |
| `confuses_2_and_3_black_key_islands` | mixes up `C` vs. `F` (left of 2-group vs. 3-group) or loses orientation inside black-key clusters | `C–D–E` always wraps the **2-black-key pair**; `F–G–A–B` always wraps the **3-black-key trio** | U1, U3 (`piano_keyboard`) |
| `treats_white_keys_as_only_key` | defaults to all white keys in a non-C key (e.g., playing `F` natural in `G` major or `B` natural in `F` major) | dropping `F# -> F` in `G` kills the `7 -> 1` half-step pull (turns Mixolydian); raising `Bb -> B` in `F` creates a sharp `#4` tritone against `F` | U2–U3 (`multiple_choice`, `piano_keyboard`) |
| `black_key_visual_disorientation` | misplaces scale tentpoles in denser sharp/flat keys (`D`, `Eb`, `F#`, `Ab`) because visual geometry looks inverted from `C` | lock the 2–3 black-key tentpoles first (e.g., `D` major's twin right-edge black keys `F#`/`C#`; `Eb` major's black `1-4-5` triangle `Eb-Ab-Bb`), then connect white keys | U3–U4 (`multiple_choice`, `piano_keyboard`) |
| `confuses_pentatonic_gap_with_missing_tonic` | mistakes pentatonic's 5-note spacing for an incomplete/tonic-less scale, or drops `1` instead of tension degrees | pentatonic always keeps `1–3–5` (major) or `1–b3–5` (minor) intact; it removes only the two sharpest half-step pulls (`4, 7` in major; `2, b6` in minor) | U2 (`multiple_choice`, `piano_keyboard`) |
| `confuses_leading_tone_and_flat_seventh` | confuses `7` (1 semitone below `1`) with `b7` (2 semitones below `1`) | `7` scrapes urgently below the octave `1` demanding resolution up; `b7` leaves a full whole-step cushion and sits comfortably in a groove | U2, U4–U5 (`audio_ab_compare`, `multiple_choice`, `piano_keyboard`) |
| `confuses_relative_major_and_minor` | treats relative keys (`C` maj / `A` min, `Eb` maj / `C` min) as the same sound because they share identical piano keys | same key set ≠ same tonic; the bass drone/cadence decides whether `1–3–5` (bright major) or `1–b3–5` (dark minor) rules the groove | U2–U3 (`audio_ab_compare`, `multiple_choice`) |
| `confuses_parallel_and_relative_shift` | keeps the same note set when asked for a parallel shift, or keeps the same tonic when asked for a relative key | **parallel** locks `1` & `5` and flips `3/6/7 ↔ b3/b6/b7` (new black keys); **relative** locks the exact keyboard keys and moves `1` by 3 semitones | U3–U4 (`multiple_choice`, `piano_keyboard`) |
| `confuses_dorian_with_natural_minor` | plays `b6` instead of raised `6` in Dorian, or misses the `b6 -> 6` lift by ear | natural minor `b6` sits a tense half-step above `5` and pulls down darkly; Dorian `6` sits a whole-step above `5`, giving a cool, open funk/house lift | U4–U5 (`audio_ab_compare`, `multiple_choice`, `piano_keyboard`) |
| `confuses_dorian_with_major` | hears Dorian's bright raised `6` and labels the groove Major, missing the minor `b3` | always run ear-compass Step 1 (`3` vs. `b3`) first—Dorian keeps a dark `1–b3–5` minor core underneath its bright `6` | U4–U5 (`multiple_choice`) |
| `confuses_mixolydian_with_minor` | hears Mixolydian's bluesy/dark `b7` and labels the groove Minor or Dorian, missing bright `3` | Mixolydian keeps a bright `1–3–5` major core; only the top degree drops from `7` to `b7` | U4–U5 (`multiple_choice`) |
| `confuses_mixolydian_with_major` | misses lowered `b7` in Mixolydian and plays/hears classical `7` instead | listen just under the octave `1`: major `7` pulls tightly up 1 semitone, while Mixolydian `b7` sits a relaxed whole step below `1` | U4–U5 (`audio_ab_compare`, `multiple_choice`, `piano_keyboard`) |
| `treats_mode_as_white_key_only` | equates Dorian with "D white keys" or Mixolydian with "G white keys" and fails to transpose the degree formula | modes are parallel degree formulas relative to `1`, not white-key shortcuts (`C` Dorian keeps `Eb` & `Bb` and raises `Ab -> A`; `D` Mixolydian keeps `F#` and drops `C# -> C`) | U4–U5 (`multiple_choice`, `piano_keyboard`) |
| `keyboard_off_by_one_semitone` | deterministic `piano_keyboard` fallback when user pitch is strictly `±1` semitone from target | near-miss ear tuning or accidental boundary slip—audition `play mine` back-to-back against `play target` to hear the half-step rub | U1–U5 (`piano_keyboard`) |
| `keyboard_pitch_set_mismatch` | deterministic `piano_keyboard` fallback when multi-key scale/tentpole selection has missing or extra keys outside a named modal trap | compare ascending `play mine` arpeggio against `play target` and check dashed missing (`◌`) / extra (`×`) markers | U1–U5 (`piano_keyboard`) |

---

## 4. block needs for Phase 4 (`RFC-003: piano_keyboard`) + existing blocks

### primary new block: `piano_keyboard` (`RFC-003`)

`piano_keyboard` is shared across `keys-scales-and-ear` (single-note ear match + scale/tentpole selection) and `chords-and-progressions` (multi-note triad/inversion/extension voicing). Designing one unified contract in Phase 4 avoids duplicate keyboard widgets or breaking schema migrations.

#### interaction modes required by `keys-scales-and-ear`

| mode (`selectionMode`) | learner task | tap & audition behavior | `play target` vs. `play mine` |
| :--- | :--- | :--- | :--- |
| `single_note` | tonic hunting, `5` anchor finding, single scale-degree ear matching (`3`/`b3`, `4`, `6`/`b6`, `7`/`b7`) | tapping a key immediately auditions its pitch over/against the tonal reference AND moves the active cyan selection to that key (zero clunky "audition vs. select" mode switch) | `play target` plays backing context (drone/groove/vamp) + target probe note/phrase; `play mine` plays the exact same backing context + learner's selected pitch |
| `pitch_set` | building pentatonic frames, selecting a key's 1–3 black-key tentpoles, transformative edits (`Natural Minor` -> flip `b6` to `6` for Dorian; `Major` -> flip `7` to `b7` for Mixolydian) | tapping toggles a key on/off while auditioning its pitch; supports `starterNotes` (pre-toggled editable keys) and `lockedNotes` (read-only anchor keys such as `1` and `5`) | `play target` plays backing drone + ascending target scale/arpeggio; `play mine` plays backing drone + learner's selected keys in ascending pitch order *(reused by `chords-and-progressions` via `playbackStyle: 'arpeggio' | 'block' | 'arpeggio_then_block'`)* |

#### key props & deterministic grading contract (inputs for `RFC-003`)

- **Grading precision (`matchMode`):**
  - `'pitch_class'` *(default for `single_note` tonic/degree ear hunts across `2oct_stacked`)*: accepts any octave of the target pitch class so tapping `C4` or `C5` to identify tonic `C` never triggers an unfair octave failure.
  - `'pitch_class_with_bass'` *(Course 3 chord/inversion reuse)*: requires matching pitch classes plus the exact lowest bass pitch class (for slash chords and inversions).
  - `'exact_midi'` *(used for ordered scale spans inside a defined octave window or exact-register chord voicings in Course 3)*: requires exact MIDI note match, emitting `keyboard_octave_mismatch` if pitch class is right but octave is wrong.
- **Fading visual scaffolds:**
  - `tonicHighlight`: `'full'` (amber `◆` diamond badge + `1` micro-label) | `'dot'` (subtle neutral anchor dot) | `'none'` (blind ear hunt).
  - `labelMode`: `'degrees'` (`1, b3, 5...`) | `'note_names'` (`C, D, Eb...`) | `'tonic_only'` | `'none'` (pure `2+3` black-key geometry).
  - `allowPlayTarget`: `boolean` (default `true` for ear matching; `false` for pure visual keyboard-geometry checks like "tap the 2 black-key tentpoles of `D` major"—strictly replacing verbal key-index MCs per `PEDAGOGY_PLAYBOOK.md` visual-widget alignment!).
- **Portrait `360–411 px` touch-target geometry (`range: '1oct' | '2oct_stacked'` — aligned with `docs/research/pitched-music-foundations.md`):**
  - Uses one unified **7-white-key `C–B` octave tier** at `8 px` gesture-safe inset (`49.1 px` white keys @ `360 px`, `56.4 px` @ `411 px`; `>= 48×61 px` unobstructed lower thumb pads and asymmetric `32.4–37.2 px` visual / `42.4–47.2 px` hit-slop × `75–99 px` black keys). Single-row `8+` white-key layouts fail `< 48 px` at `360 px` and are banned.
  - **`1oct`** (`12` keys, `180 px` tall): early Unit 1 `C`-anchored landmark and single-note drills.
  - **`2oct_stacked`** (dual-manual `C4–B4` upper over `C3–B3` lower + `20 px` continuous 24-key linear minimap above the keys; `562/680 px` @ `360×800`, `578/696 px` @ `411×816`): default for all non-C keys (`D`, `Eb`, `F#`, `Ab`...), full `1 -> 1'` scales crossing `B3 -> C4`, and Course 3 voicings—keeping unbroken `2+3` black-key islands visible simultaneously with zero horizontal scroll or octave-page flips.
- **3-try reveal & colorblind-safe states (token-only CSS variables):**
  - Idle/active landmarks: tonic `1` uses `--warn` amber `◆` diamond + `1` micro-label; `lockedNotes` show a solid muted border + `🔒` badge; user selection fills `--good` cyan + `●` dot (preserving `◆` if tonic).
  - Attempts 1–2 (`retry`): marks extra/wrong keys with `--bad` red border + bold `×` + `45°` hatch stripes; in `pitch_set`, marks missing keys with red dashed `2 px` outline + hollow `◌` (or count summary `1 missing, 1 extra`); in `single_note`, gives concise directional/functional feedback (`too low — try higher`, `off by 1 semitone`) without spoiling the exact key on try 1.
  - Attempt 3 failed (`revealed`): locks the keyboard, displays exact target keys in `--good` cyan (`✓`) and missing corrections in `--warn` amber dashed `◌`, keeps `play target` active so the learner hears the revealed pitch/scale, switches primary CTA to `continue` (amber), and emits `{ passed: false, attempts: 3, diagnosticTag }`.
  - Active audio playback highlights sounding keys with a crisp white `--playhead-ring` outer glow synced to Web Audio scheduling outside React state.
  - Bottom-third layout mirrors `step_sequencer_16`: read-only context chip strip (key/mode or `"ear hunt"` + backing feel) + `20 px` linear minimap/readout + keyboard in mid-zone + `48 px` transport row (`[play target] [play mine] [drone] [hint]`, swapping `drone` -> `clear` when `pitch_set` has no tonic drone) + `52 px` `block-primary-cta` anchored in the bottom third (`y >= 50%` viewport height).

### existing blocks (`audio_ab_compare`, `multiple_choice`, `markdown_callout`) & pitched extensions

Existing blocks carry ~50–60% of every lesson (opening contrasts, naming, auditory diagnosis, and anti-boredom pacing so consecutive `piano_keyboard` steps never exceed 2). To serve all Wave 1 pitched courses cleanly, Phase 4 needs three small backward-compatible schema additions in `src/contract/`:

1. **Unified `PitchedAudioSpec` alongside `PatternAudioSpecSchema`:**
   - Allows `audio_ab_compare` (`clipA.audio`, `clipB.audio`), `multiple_choice` (`audio`), and `markdown_callout` (`audioPreview`) to play either existing drum patterns OR pitched clips (backing `pad`/`bass`/`drum` context + pitched melody/arpeggio/chord events + `bars: 1 | 2` with `resolveDownbeat` / `bar2` contrast support).
   - Preserves the playbook's 2-bar A→B contrast rule for `multiple_choice` (e.g., Bar 1 = Natural Minor `b6`, Bar 2 = Dorian raised `6` over an identical locked groove -> ask *why* Bar 2 lifted brighter).
2. **Pitched `focusTag`s on `audio_ab_compare`:**
   - Extend `AudioAbFocusTagSchema` with pitched tags (`tonic`, `degree`, `quality`, `mode`, `scale_tentpole`) so `compile-curriculum` can verify Clip A and Clip B actually differ on the tested pitched dimension and never ship acoustically identical pairs.
3. **Optional read-only `keyboardPreview` on `multiple_choice` (and `markdown_callout`):**
   - Compact non-interactive keyboard strip highlighting specific keys/degrees (the pitched equivalent of `patternPreview` for drums), used to pair visual black-key tentpoles with conceptual diagnosis—while strictly banning verbal key-coordinate MC options (any "which key is X?" placement question uses `piano_keyboard` with `allowPlayTarget: false`).

---

## 5. off-phone practice bridges (1–2 lines each)

Crisp physical-instrument transfer drills to embed inside unit recaps and the future off-phone practice drill sheet (zero in-app fretboard widget or mic grading required).

### unit 1 — tonic gravity, `1–5` anchors & the `3`/`b3` switch
- **OP-1 / Dirtywave M8:** loop a 1-bar bass drone on any note (`1`), lock `5` (7 semitones up) on beat 3, then alternate `3` (+4) and `b3` (+3) on the OP-1 mini-keys or M8 phrase editor to hear the mood flip live.
- **Synth keys:** close your eyes, feel the `2+3` black-key islands to land on `C` or `F` without looking, then play `1–5–3` and drop `3` one key left to `b3` across 3 different roots.
- **Guitar / bass:** pick any fret on the E or A string as `1`, grab `5` one string higher and 2 frets up, then slide between `b3` (+3 frets on the same string) and `3` (+4 frets) over a looper or backing track.

### unit 2 — pentatonic frames & functional scale degrees
- **OP-1 / Dirtywave M8:** program a 2-bar minor drum+bass groove on one root, restrict your melody track to the 5 minor-pentatonic notes (`1, b3, 4, 5, b7`), then drop in a single `b6` resolving down to `5` on bar 2 to feel half-step gravity.
- **Synth keys:** hold a low `1–5` left-hand drone in `A` minor (all white) and `C` minor (`Eb, Bb`); play `1–b3–4–5–b7` right-hand riffs, then add `7 -> 1` in major to feel the magnet pull home.
- **Guitar / bass:** play a 1-string pentatonic groove from any root (`0–3–5–7–10` frets for minor, `0–2–4–7–9` for major) so you hear degree distances linearly before tying them to multi-string box shapes.

### unit 3 — visual black-key tentpoles across real keys
- **OP-1 / Dirtywave M8:** pick one non-C key per session (`D` maj = `F#/C#`, `Eb` maj = `Eb/Ab/Bb`) and build a 4-bar sketch strictly in that key without using transpose—let the black-key tentpoles guide your fingers.
- **Synth keys:** before playing a full scale in `D`, `A`, `Bb`, or `Eb`, tap *only* the key's 2–3 black-key tentpoles as a visual chord block, then play the scale around those locked landmarks.
- **Guitar / bass:** play a backing track in `G` major and then `E` minor back-to-back using the exact same fret notes; notice how anchoring your phrase endings on `G` vs. `E` flips the entire mood.

### unit 4 — modal color: dorian & mixolydian
- **OP-1 / Dirtywave M8:** set a hypnotic 1-chord minor groove (`Dm` or `Am`) and alternate a 2-bar loop using `b6` vs. raised `6` (Dorian)—or a major groove (`G` or `D`) swapping `7` vs. `b7` (Mixolydian)—to hear modal flavor instantly.
- **Synth keys:** hold a `C–G` left-hand bass drone, play `C` minor pentatonic (`C–Eb–F–G–Bb`), and lean deliberately on white-key `A` (`6`) for instant `C` Dorian—then flip `Eb -> E` for `C` Mixolydian.
- **Guitar / bass:** over a single minor groove (e.g., `E` minor or `A` minor), jam minor pentatonic and spotlight the raised `6` (2 frets above `5`) on beat 3 to unlock instant funk/house/post-hardcore Dorian lift.

### unit 5 — modal ear compass & live jam key hunting
- **OP-1 / Dirtywave M8:** shuffle a playlist, hold a single synth note on OP-1/M8 until it disappears peacefully into the song (`1`), then run the 2-step ear compass (`3`/`b3`, then `6`/`b6` or `7`/`b7`) before sketching a counter-groove.
- **Synth keys:** put a random track on speakers, hunt `1` with one finger in the bass register, verify `5` above it, and test `3`/`b3` + `6`/`b7`—even if the song starts on a non-tonic chord.
- **Guitar / bass:** slide one finger up the E or A string along with an unfamiliar jam loop until you hit the note that feels completely at rest (`1`), confirm `5` one string up (+2 frets), and jam `1–5–b3/3` immediately.
