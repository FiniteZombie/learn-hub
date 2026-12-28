# RFC-002: `feel_matcher`

- **Status:** approved
- **Date:** 2026-12-28
- **Author:** curriculum-architect (phase 1)
- **Unblocks:** `drum-sequencing` Stage 1 active ear-matching in Units 1–5 (optional upgrade for `u1-tempo-feel-framing` & `u2-swing-and-pocket`; required for full two-stage transcription in `u3-staged-phrase-transcription` and Units 4–5)

## pedagogical problem

Section 1's ear-to-grid transcription goal splits transcription into two clean stages:
1. **Stage 1 (macro feel, outside the grid):** lock a heard groove's tempo feel (including half-time vs. double-time backbeat framing) and 16th-note swing pocket without real-time tap-timing.
2. **Stage 2 (micro grid, on `step_sequencer_16`):** transcribe track hits and velocity with BPM and swing already locked so tempo/swing sliders never crowd the 4×4 grid.

Existing `audio_ab_compare` and `multiple_choice` handle *passive* categorical recognition (A vs. B swing, BPM band picking, half-time grid diagnosis) well—and Units 1–2 can ship with them if `RFC-001` lands first—but they cannot train **active feel matching**. In real composing and transcription, the learner must listen to a target groove, actively dial a reference groove's BPM (`-10`/`-5`/`+5`/`+10` + `÷2`/`×2` octave flip) and/or discrete swing bucket (`straight`, `pocket`, `shuffle`) until `play mine` locks into `play target`, and learn to catch half-time/double-time octave traps (`70 bpm` vs. `140 bpm` half-time) by ear.

`feel_matcher` solves this in ~200 LOC with zero external dependencies, zero real-time tap-timing judgement, and zero fragile `1 BPM` continuous sliders.

## portrait layout and touch ergonomics

Measured against the same `.screen` lesson chrome audited in `RFC-001` (`src/app/App.tsx`, `src/app/styles.css`): `104 px` top chrome (`106 px` worst-case) + `16 px` `.screen` bottom padding = `120 px` nominal (`122 px` worst-case) outer chrome, leaving **`680 px`** inside `.lesson-body` at `360×800` (bottom at `y = 784 px`) and **`696 px`** at `411×816` (bottom at `y = 800 px`), with `328 px` (`302 px` inside `#/dev/playground`) and `379 px` usable widths under `100dvh` and `env(safe-area-inset-*)`.

### horizontal width budget (zero horizontal overflow)

All button rows use fluid `minmax(0, 1fr)` tracks and compact single-line typography (`font-size: 0.8125rem` / `13 px`, `padding: 0 8px`, `gap: 5px`, `white-space: nowrap`) so `■ stop target`, `■ stop mine`, and `! hint` never wrap to 2 lines or overflow even at `#/dev/playground`'s `302 px` inner card width:

| component | `360×800` lesson (`328 px`) / playground (`302 px`) | `411×816` (`379 px` usable) | notes |
| :--- | :--- | :--- | :--- |
| BPM readout + octave row (`÷2` \| `100 bpm` \| `×2`, `2 × 6 px` gaps) | `56 + 204 + 56 + 12 = 328 px` (`56 + 178 + 56 + 12 = 302 px` in playground) | `64 + 239 + 64 + 12 = 379 px` | `÷2`/`×2` buttons `>= 56 × 48 px` (omitted if `allowOctaveFlip: false`) |
| BPM stepper row (`repeat(4, minmax(0, 1fr))`, `-10`, `-5`, `+5`, `+10`, `3 × 6 px` gaps) | `77.5 px` (`71.0 px` in playground) | `90.25 px` | coarse discrete `5 BPM` steppers; never `1 BPM` sliders |
| swing preset pills (`2×2` grid for 4 presets or `1×3` for 3 presets, `6 px` gaps) | `161 px` / `148 px` (`2×2`) or `105 px` / `96.6 px` (`1×3`) | `186.5 px` (`2×2`) or `122 px` (`1×3`) | short lowercase labels (`straight 50%`, `light 54%`, `pocket 58%`, `shuffle 66%`) |
| transport + hint row (`minmax(0, 1fr) minmax(0, 1fr) minmax(48px, auto)`, `2 × 6 px` gaps) | `131 + 131 + 54 + 12 = 328 px` (`118 + 118 + 54 + 12 = 302 px` in playground) | `156.5 + 156.5 + 54 + 12 = 379 px` | `play target` \| `play mine` \| `! hint` (all `>= 54 × 48 px`, single-line) |

### vertical height budget (worst case: `judge: [bpm, swing]` + `allowOctaveFlip: true` + 4 swing presets + 2-line prompt + 2-line error banner)

| vertical slot inside `.lesson-body` (`8 px` flex gap) | `360×800` (`680 px` budget) | `411×816` (`696 px` budget) | notes & invariants |
| :--- | :---: | :---: | :--- |
| 1. prompt (`15 px`, `1.25` lh, max 2 lines) | `38 px` | `38 px` | read-only top zone |
| 2. BPM readout + `÷2` / `×2` octave row | `48 px` | `48 px` | `height: 48px`; readout shows current bpm + framing hint if enabled |
| 3. BPM discrete stepper row (`-10` \| `-5` \| `+5` \| `+10`) | `48 px` | `48 px` | `height: 48px; min-height: 48px` |
| 4. swing bucket selector (`16 px` label + `4 px` gap + `2 × 48 px` rows + `6 px` row gap) | `122 px` (`68 px` for 3 presets) | `122 px` (`68 px` for 3 presets) | `2×2` grid of `48 px` buttons |
| 5. bottom action stack (`margin-top: auto`): transport + hint row (`48 px`) + `8 px` gap + feedback banner (`40 px`) + `8 px` gap + `block-primary-cta` (`52 px`) | `156 px` | `156 px` | pins transport & primary CTA cleanly into the bottom third |
| 4 upper inter-slot gaps (`4 × 8 px`) | `32 px` | `32 px` | uniform flex spacing |
| **subtotal inside `.lesson-body`** | **`444 px`** | **`444 px`** | **zero vertical overflow** |
| **outer chrome (`src/app/styles.css`)** | **`120 px`** (`122 px` max) | **`120 px`** (`122 px` max) | `.screen` padding + `.lesson-topbar` + `.lesson-progress-bar` + gaps |
| **total page height** | **`564 px <= 800 px`** | **`564 px <= 816 px`** | **`+236 px` slack (`360×800`), `+252 px` slack (`411×816`)** |
| **transport row top `y`** | **`628 px`** (`78.5%` of `800`) | **`644 px`** (`78.9%` of `816`) | bottom-third thumb zone (`>= 533` / `>= 544 px`) |
| **`block-primary-cta` top `y`** | **`732 px`** (`91.5%` of `800`) | **`748 px`** (`91.7%` of `816`) | bottom-third thumb zone; passes smoke `y >= 0.5 * H` |

### touch & colorblind-safe semantics

- Every visible `<button>` (including any hint-overlay dismiss `<button>`) is `>= 48 × 48 px` with `touch-action: manipulation`, `user-select: none`, `-webkit-touch-callout: none`, and `onContextMenu` `preventDefault`. No drag sliders or long-press gestures are required.
- **Protected `tests/smoke/phase0.spec.ts` compatibility:** root wrapper carries `data-block-type="feel_matcher"`, and `data-testid="block-primary-cta"` (`check` in `idle`/`retry`, `continue` in `passed`/`revealed`) stays **enabled** in `idle` and `retry` (grading the current BPM/swing controls on every tap) so the protected smoke suite's 3-try reveal fallback advances `feel_matcher` cleanly without hanging on a disabled CTA.
- Colorblind-safe states (never red vs. green alone, all copy lowercase):
  - active transport / selected swing bucket / matched dimension: cyan `#38bdf8` `2 px solid` border + `#082f49` fill + `●` / `✓` glyph.
  - out-of-tolerance dimension on retry: red `#f87171` `2 px solid` border + `×` glyph with directional cue (`too slow`, `too fast`, `half-time octave`, `double-time octave`, or `wrong swing feel`).
  - 3-try revealed state: amber `#fbbf24` `2 px solid` border + `!` badge with controls snapped to exact target BPM & swing.

## props schema and sanity checks

### contract updates in `src/contract/blocks.ts`

Extend `JudgeCriterionSchema` to include `'bpm'`:

```ts
export const JudgeCriterionSchema = z
  .enum(['hits', 'velocity', 'swing', 'bpm'])
  .describe('Which musical dimensions grading checks on an interactive step.');
```

Add discrete swing preset constants and `FeelMatcherPropsSchema`:

```ts
export const SwingPresetIdSchema = z
  .enum(['straight', 'light', 'pocket', 'shuffle'])
  .describe('Discrete perceptual swing buckets: straight=0.00 (50%), light=0.25 (54%), pocket=0.50 (58%), shuffle=0.95 (66%).');

export const SWING_PRESET_VALUES: Record<z.infer<typeof SwingPresetIdSchema>, number> = {
  straight: 0.0,
  light: 0.25,
  pocket: 0.5,
  shuffle: 0.95,
};

export const FeelMatcherJudgeSchema = z
  .array(z.enum(['bpm', 'swing']))
  .min(1)
  .describe('Feel dimensions graded by feel_matcher (bpm, swing, or both).');

export const FeelMatcherPropsSchema = z
  .strictObject({
    prompt: z.string().min(1).describe('Short lowercase instruction (<= 18 words, max 2 lines).'),
    tracks: DrumPatternSchema.describe('1-bar drum groove shared by play target and play mine (1 to 4 active tracks).'),
    bar2Tracks: DrumPatternSchema.optional().describe('Optional Bar 2 pattern for 2-bar feel-matching clips.'),
    kit: DrumKitSchema.default('808'),
    targetBpm: z.number().min(50).max(210).describe('Canonical target tempo in BPM.'),
    initialBpm: z.number().min(50).max(210).describe('Starting BPM for play mine (equals targetBpm when bpm is not judged).'),
    bpmTolerance: z
      .number()
      .int()
      .min(5)
      .max(25)
      .optional()
      .describe('Allowed ±BPM tolerance (defaults to max(8, round(targetBpm * 0.08)); must sit above 6% beginner JND).'),
    allowOctaveFlip: z
      .boolean()
      .default(false)
      .describe('Show ÷2 and ×2 octave-framing buttons for half-time / double-time drills.'),
    targetSwingPreset: SwingPresetIdSchema.default('straight').describe('Canonical target swing preset.'),
    initialSwingPreset: SwingPresetIdSchema.default('straight').describe('Starting swing preset for play mine.'),
    swingPresets: z
      .array(SwingPresetIdSchema)
      .min(2)
      .max(4)
      .default(['straight', 'pocket', 'shuffle'])
      .describe('Discrete swing choices shown when swing is judged (defaults to 3 wide-spaced JND-safe buckets).'),
    explanation: z.string().min(1).describe('1-2 sentence lowercase explanation shown on pass or 3-try reveal.'),
  })
  .describe(
    'Teaches well: Stage 1 active ear-matching of tempo, half-time/double-time octave framing, and 16th-note swing feel outside the 4x4 grid. Do not use for hit/velocity editing (use step_sequencer_16).',
  );

export const FeelMatcherStepSchema = z
  .object({
    ...StepCommonShape,
    blockType: z.literal('feel_matcher'),
    judge: FeelMatcherJudgeSchema,
    props: FeelMatcherPropsSchema,
  })
  .describe('Graded Stage 1 tempo/swing feel-matching step.');
```

Also register `FeelMatcherStepSchema` in `InteractiveStepSchema`, `StepSchema`, `BlockTypeSchema`, `BLOCK_CATALOG`, and `ReviewPoolItemSchema`.

### compiler sanity checks (`scripts/compile-curriculum.ts`)

1. **Non-silent pattern & `<= 4` tracks:** `tracks` (and union with `bar2Tracks` if set) passes `DrumPatternSchema` and contains at least one hit.
2. **JND-safe BPM tolerance:** when `judge` includes `'bpm'`, resolved `bpmTolerance` must be `>= Math.max(5, Math.round(targetBpm * 0.06))` (protects against sub-JND 2–3 BPM grading traps) and `Math.abs(initialBpm - targetBpm) > bpmTolerance` (never starts pre-solved).
3. **Locked non-judged dimension:** if `judge` omits `'bpm'`, `initialBpm === targetBpm`; if `judge` omits `'swing'`, `initialSwingPreset === targetSwingPreset`.
4. **Swing preset validity & audibility:** when `judge` includes `'swing'`, `swingPresets` must contain both `targetSwingPreset` and `initialSwingPreset` with no duplicates, `initialSwingPreset !== targetSwingPreset`, and `tracks` (or `bar2Tracks`) must contain at least one hit on an odd 0-based index (`e` or `a` step) so 16th-note swing is actually audible!
5. **Octave bounds:** when `allowOctaveFlip: true`, `Math.round(targetBpm / 2) >= 40` or `Math.round(targetBpm * 2) <= 220` so at least one octave flip stays within engine bounds (`[40, 220]`).
6. **Review-pool `variation` safety:** on `feel_matcher` pool items, reject `variation.bpm` whenever `judge` includes `'bpm'` (prevents randomized `targetBpm` landing inside `initialBpm ± bpmTolerance` and spawning pre-solved) and reject `variation.swing` whenever `judge` includes `'swing'` (prevents jittering across discrete swing buckets).

## grading modes and uniform result

- **Deterministic tolerance / exact-bucket checks:**
  - `bpm` passes iff `Math.abs(userBpm - targetBpm) <= bpmTolerance`.
  - `swing` passes iff `userSwingPreset === targetSwingPreset`.
  - Overall step passes iff every criterion listed in `judge` passes simultaneously.
- **Deterministic `diagnosticTag` priority on failure:**
  1. `tempo_half_time_octave` — `bpm` failed and `Math.abs(userBpm - targetBpm * 0.5) <= targetBpm * 0.15`.
  2. `tempo_double_time_octave` — `bpm` failed and `Math.abs(userBpm - targetBpm * 2) <= targetBpm * 0.30`.
  3. `tempo_too_slow` — `bpm` failed and `userBpm < targetBpm`.
  4. `tempo_too_fast` — `bpm` failed and `userBpm > targetBpm`.
  5. `straight_vs_swing_missed` — `swing` failed and one of `{user, target}` is `'straight'` while the other is swung.
  6. `swing_amount_mismatch` — `swing` failed between two swung presets (e.g. `pocket` vs. `shuffle`).
- **3-try answer reveal:** attempts 1–2 display concise directional feedback (e.g., `× feels half-time — try ×2 (2 tries left)` or `× swing too straight (1 try left)`); on attempt 3 failed, lock controls, snap BPM readout and swing pill to exact `targetBpm` and `targetSwingPreset`, play the matched groove, display `explanation`, switch CTA to amber `continue`, and emit `{ passed: false, attempts: 3, diagnosticTag }`.
- **Uniform result:** `{ passed, attempts, diagnosticTag? }`.

## audio requirements

Reuses the `src/engine/synth.ts` lookahead scheduler from `RFC-001` with one lightweight addition:
- **Incremental phase-cursor lookahead for live BPM/swing updates:** never compute step timestamps as `startTime + globalStep * stepSec` while `bpm` can mutate—doing so jumps timestamps seconds into the past on `+BPM`/`×2` (causing a catch-up burst) or seconds into the future on `-BPM`/`÷2` (causing a dead-air stall). Instead, maintain an incremental cursor `nextBaseStepTime` initialized to `ctx.currentTime + 0.03` on play start. For each scheduled step `globalStep`:
  - Read current `{ bpm, swing }` from the live mutable ref (clamping `bpm` to `[40, 220]`).
  - Compute `currentStepSec = 60 / bpm / 4` and `swingOffsetSec = swing * (currentStepSec / 3)`.
  - Schedule the step at `scheduledTime = nextBaseStepTime + (globalStep % 2 === 1 ? swingOffsetSec : 0)`.
  - Advance `nextBaseStepTime += currentStepSec` and `globalStep += 1`.
  This guarantees tapping `-10`/`-5`/`+5`/`+10`, `÷2`/`×2`, or a swing preset pill while `play mine` loops applies smoothly on the very next scheduled step (`<= 100 ms` latency) with zero catch-up burst and zero dead-air freeze.
- Mutual-exclusion `play target` vs. `play mine`, `AudioContext` `resume()` on tap, `visibilitychange` stop + `suspend()`, non-`running` treated as stopped, `currentTime + 0.03` re-anchor, and Wake Lock follow `RFC-001` identically.

## dependencies

`none` — zero npm packages outside `.github/dependency-allowlist.json` and zero external audio samples.

## playground and verification plan

- **`#/dev/playground` fixtures (throwaway data):**
  1. Half-time octave drill (`judge: [bpm]`, `allowOctaveFlip: true`, target `148 bpm` half-time, initial `80 bpm`).
  2. Swing pocket drill (`judge: [swing]`, 3 presets `[straight, pocket, shuffle]`, target `pocket`, initial `straight`).
  3. Combined Stage 1 feel drill (`judge: [bpm, swing]`, `allowOctaveFlip: true`, 4 presets, tests worst-case vertical layout).
- **Unit tests (`tests/unit/`):** BPM tolerance JND check, `tempo_half_time_octave`/`tempo_double_time_octave` detection, swing audibility compiler check (rejects 8th-only swing-judged items), 3-try reveal state machine.
- **Playwright specs (`tests/e2e/feel-matcher.spec.ts`):** verify zero horizontal and zero vertical overflow across `pixel-11-pro` (`411×816`) and `narrow-360` (`360×800`), `>= 47.5 px` targets, bottom-third transport & CTA, octave flip clamping, and 3-try reveal.

## appendix: example yaml payload

```yaml
- id: u3-stage1-feel-swung-funk
  blockType: "feel_matcher"
  judge:
    - bpm
    - swing
  hints:
    - "tap play target, then adjust bpm in 5 bpm steps until the pulse locks."
    - "listen to the quiet 16th ghost snares — they lean behind straight."
    - "target sits near 92 bpm with pocket (58%) swing."
  props:
    prompt: "match the target groove's tempo and swing pocket."
    tracks:
      kick:  "X...|...x|..x.|...."
      snare: "....|X..g|.g..|X..g"
      hat:   "X.x.|X.xg|X.x.|X.xg"
    kit: "808"
    targetBpm: 92
    initialBpm: 120
    bpmTolerance: 8
    allowOctaveFlip: true
    targetSwingPreset: pocket
    initialSwingPreset: straight
    swingPresets:
      - straight
      - pocket
      - shuffle
    explanation: "92 bpm with 58% pocket swing delays the e and a ghost snares without turning into a heavy shuffle."
```
