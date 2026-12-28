# RFC-001: `step_sequencer_16`

- **Status:** approved
- **Date:** 2026-12-28
- **Author:** curriculum-architect (phase 1)
- **Unblocks:** `drum-sequencing` Units 1–5 (`u1-pulse-and-grid` through `u5-live-groove-transfer`)

## pedagogical problem

Existing Phase 0 blocks (`markdown_callout`, `multiple_choice`, `audio_ab_compare`) can orient learners, diagnose misconceptions, and test passive A/B ear discrimination, but they cannot teach active drum-pattern construction, Stage 2 ear-to-grid transcription, dynamic velocity sculpting (`X`/`x`/`g`), or 2-bar call-and-response turnaround fills.

Concrete interactions existing blocks cannot deliver:
1. **Beat-by-subdivision grid internalization (Unit 1):** tapping hits directly onto a 4×4 grid (rows = beats `1–4`, columns = `1 e & a`) while hearing the groove loop live so beat-function positions become tactile muscle memory.
2. **Stage 2 reference-clip ear transcription (Units 1–5):** toggling `play target` vs. `play mine` with BPM and swing locked on the step props so the learner isolates `kick`, `snare`, `hat`/`open_hat`, and `rim` hits by ear without cluttering the grid with tempo or swing sliders.
3. **Dynamic velocity hierarchy (Units 2–5):** long-pressing individual cells (~350 ms) to set `X` (accent), `x` (normal), or `g` (ghost) and hearing gain + filter cutoff + decay change immediately (e.g., turning flat `xxxx` 16th hats into `Xgxg` or placing `g` snare pickups on `2a`/`3e`/`4a`).
4. **2-bar call-and-response variations & turnaround fills (Units 3–5):** listening to a read-only `bar 1` base groove seamlessly enter an editable `bar 2` 16-step variation/fill and resolve back onto `bar 1` beat 1 in ~4–6 seconds.

## portrait layout and touch ergonomics

### viewport shell & chrome measurement (exact CSS audit)

Measured directly against `src/app/App.tsx` and `src/app/styles.css` in an active lesson step (`<div className="app-shell">` -> `<main className="screen">` -> `.lesson-topbar`, `.lesson-progress-bar`, `.lesson-body`):

- **Viewport & safe areas:** `.app-shell` uses `min-height: 100dvh` (never `100vh`) and pads with `env(safe-area-inset-top|right|bottom|left)` (`0 px` on Pixel 11 Pro standalone WebAPK and `360×800` Playwright viewports; `viewport-fit=cover` in `index.html`).
- **Outer lesson chrome outside `.lesson-body`:**
  - `.screen` top padding: `16 px`
  - `.lesson-topbar`: `48 px` nominal (`50 px` worst-case depending on `.btn` line-height font metrics; `FeedbackFlagButton` is `48 px` via `min-height: 48px; padding: 0 12px; line-height: 1`)
  - `.screen` flex gap (topbar -> progress bar): `16 px`
  - `.lesson-progress-bar`: `8 px` (`box-sizing: border-box`)
  - `.screen` flex gap (progress bar -> `.lesson-body`): `16 px`
  - **Top chrome above `.lesson-body` (`y` origin of `.lesson-body`):** `16 + 48 + 16 + 8 + 16 =` **`104 px`** nominal (`106 px` worst-case).
  - `.screen` bottom padding (below `.lesson-body`): **`16 px`** (so `.lesson-body` bottom sits at `y = 784 px` on `360×800` and `y = 800 px` on `411×816`).
  - **Total outer chrome:** **`120 px`** nominal (`122 px` worst-case).
- **Available `.lesson-body` height:**
  - **`411×816` (Pixel 11 Pro, DPR `2.625`):** `816 - 120 =` **`696 px`** (`694 px` worst-case).
  - **`360×800` (narrow portrait):** `800 - 120 =` **`680 px`** (`678 px` worst-case).
- **Available content width:**
  - **`411×816` lesson screen (`.screen` `16 px` side padding):** `411 - 32 =` **`379 px`**.
  - **`360×800` lesson screen (`.screen` `16 px` side padding):** `360 - 32 =` **`328 px`**.
  - **`360×800` `#/dev/playground` inner card (`PlaygroundView.tsx` adds `.card` padding/border):** **`302 px`** usable width (all horizontal rows use fluid `minmax(0, 1fr)` tracks and compact `13 px` single-line labels so `#/dev/playground` also passes `phase0.spec.ts` ergonomics with zero overflow or wrapping).

`step_sequencer_16` renders its own compact `.seq-shell` container inside `.lesson-body` (`data-block-type="step_sequencer_16"`, `display: flex; flex-direction: column; gap: 8px; padding: 0; flex: 1 1 auto; min-height: 0; width: 100%; max-width: 100%; overflow-x: hidden`) rather than inheriting `BLOCK_SHELL_STYLE`'s `16 px` gap or `BLOCK_FOOTER_STYLE`'s extra `12 px` top padding.

### why rectangular 4×4 cells (never square 88×88 px cells)

A square 4×4 grid at `411 px` width (`4 × 88.75 + 24 = 379 px` tall) plus prompt, 4-track overview, 2-bar strip, `48 px` track focus selector, `48 px` transport, feedback banner, and `52 px` CTA totals `> 770 px` inside `.lesson-body` (`> 890 px` total page height) and overflows vertically on both `411×816` and `360×800`. Sizing grid cell height to **`height: clamp(54px, calc(25dvh - 146px), 58px)`** evaluates to exactly **`54 px`** at `800 dvh` (`200 - 146`) and **`58 px`** at `816 dvh` (`204 - 146`), keeping every cell well above the `48 px` minimum (`47.5 px` smoke threshold) while guaranteeing zero vertical overflow in the worst-case state on both viewports.

### horizontal width budget (zero horizontal overflow)

| component | `360×800` lesson (`328 px`) / playground (`302 px`) | `411×816` (`379 px` usable) | ergonomics / invariant |
| :--- | :--- | :--- | :--- |
| 4×4 grid cells (`repeat(4, minmax(0, 1fr))`, `3 × 8 px` col gaps) | `76.0 px` (`69.5 px` in playground) | `88.75 px` | beat numbers `1–4` sit as inline top-left micro-badges in col-0 cells (zero side gutter) |
| `1×4` track focus selector (`repeat(N, minmax(0, 1fr))`, `3 × 6 px` gaps) | `77.5 px` (`71.0 px` in playground) | `90.25 px` | non-stacked `1×N` (`N <= 4`) horizontal row; compact single-line typography (`font-size: 0.8125rem` / `13 px`, `padding: 0 6px`, `gap: 4px`, `white-space: nowrap`); short lowercase labels (`kick`, `snare`, `hat`, `o-hat`, `clap`, `rim`, `tom`); **never** stacked `48 px` rows |
| compact 4-track overview (`36 px` label + `6 px` gap + 4 beat boxes) | `328 px` (`302 px` in playground via `minmax(0, 1fr)`) | `379 px` | read-only 16-step mini-lanes showing all active tracks (`<= 4`) |
| transport + hint row (`minmax(0, 1fr) minmax(0, 1fr) minmax(48px, auto)`, `2 × 6 px` gaps) | `131 + 131 + 54 + 12 = 328 px` (`118 + 118 + 54 + 12 = 302 px` in playground) | `156.5 + 156.5 + 54 + 12 = 379 px` | compact single-line typography (`font-size: 0.8125rem` / `13 px`, `padding: 0 8px`, `gap: 5px`, `white-space: nowrap`) so `■ stop target` (~`102 px` incl. pad), `■ stop mine`, and `! hint` (`54 px >= 48 px`) never wrap to 2 lines or overflow even at `302 px` |
| floating velocity picker popover | `226 px <= 302 px` | `226 px <= 379 px` | `4 × 48 px` buttons + `3 × 6 px` gaps + `16 px` pad; clamped horizontally via `left = clamp(16, cellCenterX - 226 / 2, viewportWidth - 226 - 16)` |

### vertical height budget (worst case: 4 active tracks + 2-bar mode + 2-line prompt + 2-line error banner)

Slots 5–7 (`transport + status/feedback + block-primary-cta`) live inside `.seq-bottom-stack` with `margin-top: auto; display: flex; flex-direction: column; gap: 8px; padding: 0`, so both transport controls and `block-primary-cta` stay pinned cleanly in the bottom third across every track count (`1–4`) and bar mode (`1–2`):

| vertical slot inside `.lesson-body` (`8 px` flex gap) | `360×800` (`680 px` budget) | `411×816` (`696 px` budget) | notes & invariants |
| :--- | :---: | :---: | :--- |
| 1. prompt (`15 px`, `1.25` lh, max 2 lines = `38 px`) + `4 px` gap + locked feel chips (`20 px`) | `62 px` | `62 px` | read-only top zone; locked pills e.g. `92 bpm · straight` / `88 bpm · swing 58%` (zero BPM/swing sliders) |
| 2. compact 4-track read-only overview + 2-bar phase strip | `88 px` (`68 px` in 1-bar) | `88 px` (`68 px` in 1-bar) | `14 px` chrome + `20 px` 2-bar phase strip + `4 × 12 px` mini-lanes + `6 px` lane gaps |
| 3. `1×N` (`N <= 4`) track focus selector | `48 px` | `48 px` | `height: 48px; min-height: 48px`; non-stacked; shows lock `🔒` and unfocused-track error badge (`×`/`!`) |
| 4. 4×4 focused grid (`18 px` `1 e & a` header + `4` rows + `3 × 6 px` row gaps) | `252 px` (`54 px` cells) | `268 px` (`58 px` cells) | `clamp(54px, calc(25dvh - 146px), 58px)` = exact `54 px` at `800 dvh` & `58 px` at `816 dvh` (`>= 48 px`) |
| 4 upper inter-slot gaps (`4 × 8 px`: slots 1->2, 2->3, 3->4, 4->bottom-stack) | `32 px` | `32 px` | uniform flex spacing |
| 5–7. `.seq-bottom-stack` (`margin-top: auto`): transport + hint (`48 px`) + `8 px` gap + status/feedback (`40 px` worst-case / `18 px` idle) + `8 px` gap + `block-primary-cta` (`52 px`) | `156 px` | `156 px` | hints open in a dismissible overlay over slots 1–2 with a `>= 48 × 48 px` dismiss `<button>` so opening hints never causes vertical overflow |
| **subtotal inside `.lesson-body`** | **`638 px`** | **`654 px`** | **fits with zero scroll** |
| **outer chrome (`src/app/styles.css`)** | **`120 px`** (`122 px` max) | **`120 px`** (`122 px` max) | `104 px` top chrome (`106 px` max) + `16 px` `.screen` bottom padding |
| **total page height** | **`758 px <= 800 px`** | **`774 px <= 816 px`** | **`+42 px` slack (`+40 px` worst-case)** on both viewports |
| **transport row top `y`** (pinned via `.seq-bottom-stack` bottom at `784` / `800 px`) | **`628 px`** (`78.5%` of `800`; `650 px` idle) | **`644 px`** (`78.9%` of `816`; `666 px` idle) | pinned in bottom third (`>= 533` / `>= 544 px`) across all track/bar counts |
| **`block-primary-cta` top `y`** | **`732 px`** (`91.5%` of `800`) | **`748 px`** (`91.7%` of `816`) | bottom-third thumb zone; passes smoke `y >= 0.5 * H` (`400` / `408 px`) |

### thumb reach, 2-bar phase UX & locked-feel transport

- **Strict separation from tempo/swing sliders:** BPM and swing are always fixed in `props` and rendered strictly as compact read-only chips (`96 bpm · straight`, `88 bpm · swing 58%`). Never place BPM sliders, swing sliders, or tap-tempo controls on `step_sequencer_16`.
- **`play target` vs. `play mine` mutual exclusion:** tapping `play target` stops `play mine` immediately (and vice versa) via `stopPatternAudio()` and re-anchors lookahead scheduling to `ctx.currentTime + 0.03`. The active button switches label and border to cyan (`■ stop target` / `■ stop mine`). On non-reference-clip drills (`targetAudioMode: 'hidden'`, if ever used, though reference-clip is default), `play target` is omitted and `play mine` fills the transport slot.
- **Live audition while editing:** toggling a cell or changing velocity while `play mine` runs writes into a mutable pattern ref read `100 ms` ahead by the scheduler, updating upcoming steps seamlessly without restarting the loop.
- **2-bar phrase-context mode (`bar1Context` present):**
  - The 4×4 touch grid **always edits Bar 2 only** (zero 32-step toggle, zero Bar 1 editing mode).
  - The `20 px` phase strip above the 4 mini-lanes splits into `bar 1 · base (locked)` (left) and `bar 2 · your fill` / `bar 2 · your variation` (right).
  - During steps `0–15` (`bar 1`), the left strip highlights neutral/cyan, the 4 mini-lanes show `bar 1` with a sweeping playhead indicator, and the 4×4 grid dims subtly (`opacity: 0.80`) with status `listening: bar 1 base` while staying tappable so edits queue for Bar 2.
  - During steps `16–31` (`bar 2`), the right strip highlights bright cyan (`#38bdf8`), the 4 mini-lanes flip to Bar 2's live tracks, and the active cell in the 4×4 grid pulses with the `#f8fafc` playhead ring.

### touch targets & 350 ms long-press ergonomics (Android Chrome)

- **Minimum target size:** every visible `<button>` (`exit`, `flag`, track tabs, 16 grid cells, velocity popover buttons, `play target`, `play mine`, `hint`, hint-overlay dismiss `<button>`, `block-primary-cta`) is `>= 48 × 48 px`.
- **Protected `tests/smoke/phase0.spec.ts` compatibility:** root wrapper carries `data-block-type="step_sequencer_16"`, and `data-testid="block-primary-cta"` (`check` in `idle`/`retry`, `continue` in `passed`/`revealed`) remains **enabled** in `idle` and `retry` (grading the current grid state on every tap) so the protected smoke suite's 3-try reveal fallback advances `step_sequencer_16` cleanly once Unit 1 ships.
- **Tap (`< 350 ms`):** turns **any active hit (`X`, `x`, or `g`) off to `.`**, and turns `.` on to `x` (normal hit) on the focused unlocked track. Turning any active velocity token directly off guarantees `copy_bar1` dropout drills with `judge: ['hits']` (where pre-filled `X`/`g` hits exist and long-press is disabled) always delete cleanly in one tap.
- **Long-press (`>= 350 ms`, cancelled if pointer moves `> 12 px` before timer fires):**
  - Enabled whenever `judge` includes `'velocity'` (or `allowVelocityEdit: true`); when grading `hits` only (`judge: ['hits']`), long-press is disabled so beginners in Unit 1 cannot accidentally enter ghost tokens before Unit 2 teaches velocity.
  - Fires optional `navigator.vibrate?.(20)` and opens a floating 4-button discrete velocity popover: `X` (`accent`), `x` (`hit`), `g` (`ghost`), `.` (`off`).
  - **Post-long-press release guard:** once the `>= 350 ms` timer opens the popover, set a `longPressTriggered` flag that suppresses the releasing `pointerup` and any subsequent synthetic `click` on that cell so lifting the thumb never toggles the cell or immediately dismisses the popover.
  - Each option is `48 × 48 px` (`popoverWidth = 226 px`), positioned horizontally via `left = clamp(16, cellCenterX - popoverWidth / 2, viewportWidth - popoverWidth - 16)` so column-0 and column-3 cells never clip at `360 px` width, and anchored `8 px` above the pressed row (or `8 px` below row 0 so it never clips under `.lesson-topbar`). Tapping outside or pressing Escape dismisses without changing the cell.
- **Mandatory Android Chrome guards on `.seq-shell`, `.seq-grid`, and every cell `<button>`:**
  - `onContextMenu={(e) => e.preventDefault()}`
  - `user-select: none; -webkit-user-select: none;`
  - `-webkit-touch-callout: none;`
  - `touch-action: manipulation;`
  - `overscroll-behavior-y: contain;` on the grid container.

### colorblind-safe states & lowercase UI copy

Uses the exact semantic palette in `src/blocks/theme.ts` and `src/blocks/patternModel.ts` (never red vs. green alone; every state pairs color with shape, size, fill, brightness, or glyph; all UI labels lowercase):

| state | token / condition | color (hex) | shape / size / icon |
| :--- | :--- | :--- | :--- |
| accent | `X` | cyan `#38bdf8`, border `#e0f2fe` | `18×18 px` rounded square (`4 px` radius), bright solid fill + `▲` mark |
| normal hit | `x` | sky `#0ea5e9`, border `#7dd3fc` | `13×13 px` solid filled circle |
| ghost | `g` | slate `#cbd5e1`, fill `transparent` | `10×10 px` hollow ring (`2 px` border) + `g` micro-label |
| rest | `.` | dim slate `#475569` | `4×4 px` dim center dot |
| correct (pass / reveal) | exact match | cyan `#38bdf8`, bg `#082f49` | `2 px solid` border + `✓` corner badge |
| missing hit | user `.`, target hit | red `#f87171`, bg transparent | `2 px dashed` outline + hollow dashed `◌` center glyph |
| extra hit | user hit, target `.` | red `#f87171`, bg `#450a0a` | `2 px solid` border + bold `×` glyph |
| wrong velocity | hit matches, velocity differs (`velocity` judged) | amber `#fbbf24`, bg `#451a03` | `2 px solid` border + `!` corner badge |
| playhead active | audio step currently sounding | white `#f8fafc` | `2 px` outer glow ring toggled via DOM class outside React |
| locked track tab | track in `lockedTracks` | muted `#94a3b8`, border `#334155` | `🔒` badge + non-editable grid cursor (`read-only track`) |

## props schema and sanity checks

### contract updates in `src/contract/pattern.ts`

```ts
export const MAX_ACTIVE_TRACKS = 4;

export const DrumTrackNameSchema = z
  .enum(['kick', 'snare', 'hat', 'clap', 'open_hat', 'rim', 'tom'])
  .describe(
    'Pure-synth drum voice name (v1 ceiling: 7 voices total). Individual patterns cap active tracks at <= 4.',
  );

export const DrumPatternSchema = z
  .strictObject({
    kick: StepPatternSchema.optional().describe('Kick drum 16-step pattern.'),
    snare: StepPatternSchema.optional().describe('Snare drum 16-step pattern.'),
    hat: StepPatternSchema.optional().describe('Closed hi-hat 16-step pattern (chokes open_hat).'),
    clap: StepPatternSchema.optional().describe('Stacked noise clap 16-step pattern.'),
    open_hat: StepPatternSchema.optional().describe('Open hi-hat 16-step pattern (choked by hat).'),
    rim: StepPatternSchema.optional().describe('Woody rim/clave click 16-step pattern.'),
    tom: StepPatternSchema.optional().describe('Mid-low turnaround tom 16-step pattern.'),
  })
  .refine(
    (p) => Object.values(p).some((track) => track !== undefined),
    'Drum pattern must define at least one track.',
  )
  .refine(
    (p) => Object.values(p).filter((track) => track !== undefined).length <= MAX_ACTIVE_TRACKS,
    'Drum pattern may define at most 4 active tracks per step.',
  )
  .describe('One-bar 16-step drum pattern keyed by track name (1 to 4 active tracks; unknown voice keys rejected).');

export const PatternAudioSpecSchema = z
  .object({
    tracks: DrumPatternSchema,
    bar2Tracks: DrumPatternSchema.optional().describe(
      'Optional second 16-step bar for 2-bar call-and-response listening clips (audio_ab_compare, multiple_choice, markdown_callout).',
    ),
    resolveDownbeat: z
      .boolean()
      .default(true)
      .describe('When playing a one-shot 2-bar clip (bar2Tracks set), sound bar 1 step 0 at step 32 so turnarounds resolve cleanly.'),
    bpm: z.number().min(40).max(220).default(100),
    swing: z.number().min(0).max(1).default(0),
    bars: z.number().int().min(1).max(4).default(1),
    kit: DrumKitSchema.default('808'),
  })
  .describe('Self-contained synthesized 1-bar or 2-bar drum playback specification.');
```

### block schema in `src/contract/blocks.ts`

```ts
export const StepSequencer16JudgeSchema = z
  .array(z.enum(['hits', 'velocity']))
  .min(1)
  .describe('Deterministic grading dimensions for step_sequencer_16 (never bpm or swing).');

export const StepSequencer16PropsSchema = z
  .strictObject({
    prompt: z
      .string()
      .min(1)
      .describe('Short lowercase instruction (<= 18 words, max 2 mobile lines).'),
    bpm: z
      .number()
      .min(40)
      .max(220)
      .describe('Locked tempo in BPM (displayed read-only; no slider on this screen).'),
    swing: z
      .number()
      .min(0)
      .max(1)
      .default(0)
      .describe('Locked 16th-note swing amount 0-1 (displayed read-only; no slider on this screen).'),
    kit: DrumKitSchema.default('808'),
    targetTracks: DrumPatternSchema.describe(
      'Canonical 16-step answer pattern for the editable bar (Bar 1 in 1-bar mode; Bar 2 in 2-bar mode). Defines the active tracks (<= 4).',
    ),
    starterTracks: DrumPatternSchema.optional().describe(
      'Optional initial grid state for the editable bar (partial/scaffolded drills). Omitted active tracks start empty ("....|....|....|....").',
    ),
    lockedTracks: z
      .array(DrumTrackNameSchema)
      .max(3)
      .default([])
      .describe('Active tracks kept read-only as groove context (must leave >= 1 track editable).'),
    bar1Context: DrumPatternSchema.optional().describe(
      'Optional read-only Bar 1 anchor groove enabling 2-bar call-and-response mode (bar 1 locked -> bar 2 editable on the 4x4 grid).',
    ),
    bar2Starter: z
      .enum(['empty_unlocked', 'copy_bar1', 'custom'])
      .default('empty_unlocked')
      .describe(
        'In 2-bar mode, whether editable Bar 2 tracks start blank, copied from bar1Context, or from starterTracks.',
      ),
    bar2Label: z
      .enum(['your fill', 'your variation'])
      .default('your variation')
      .describe('Lowercase label shown on the Bar 2 segment of the 2-bar phase strip.'),
    initialFocusTrack: DrumTrackNameSchema.optional().describe(
      'Optional editable track focused initially (defaults to the first unlocked track in low-to-high order).',
    ),
    allowPlayTarget: z
      .boolean()
      .default(true)
      .describe('Show the "play target" reference-clip button for Stage 2 ear-to-grid transcription.'),
    explanation: z
      .string()
      .min(1)
      .describe('1-2 sentence lowercase explanation shown on pass or 3-try reveal.'),
  })
  .describe(
    'Teaches well: 16-step beat-by-subdivision construction, Stage 2 locked-feel reference-clip transcription, X/x/g velocity sculpting, and 2-bar call-and-response variations/fills. Do not use for BPM/swing estimation (use audio_ab_compare, multiple_choice, or feel_matcher) or open-ended composition.',
  );

export const StepSequencer16StepSchema = z
  .object({
    ...StepCommonShape,
    blockType: z.literal('step_sequencer_16'),
    judge: StepSequencer16JudgeSchema.default(['hits']),
    props: StepSequencer16PropsSchema,
  })
  .describe('Graded 16-step portrait drum sequencer step.');
```

Also add `StepSequencer16StepSchema` to `InteractiveStepSchema`, `StepSchema`, `BlockTypeSchema`, `BLOCK_CATALOG`, and `ReviewPoolItemSchema` (extended with `variation: VariationRangeSchema.optional()`).

### display & focus tab ordering

- **Overview mini-lanes (top to bottom, high-to-low pitch like a drum score):** `['open_hat', 'hat', 'rim', 'clap', 'snare', 'tom', 'kick']` (also updates `TRACK_DISPLAY_ORDER` in `src/blocks/patternModel.ts`).
- **Track focus selector tabs (left to right, low-to-high 3-pass transcription order):** `['kick', 'snare', 'tom', 'clap', 'rim', 'hat', 'open_hat']` filtered to the step's active tracks (`<= 4`). Short lowercase labels: `kick`, `snare`, `tom`, `clap`, `rim`, `hat`, `o-hat`.

### compiler sanity checks (`scripts/compile-curriculum.ts`)

1. **7-voice & 4-track union cap:** every `DrumPattern` (including the union of track keys across `targetTracks`, `starterTracks`, and `bar1Context`, plus `tracks` and `bar2Tracks` in `PatternAudioSpec`) must use only the 7 approved voices and contain `>= 1` and `<= 4` distinct tracks.
2. **16-step strictness:** every track string in `targetTracks`, `starterTracks`, `bar1Context`, and `bar2Tracks` passes `StepPatternSchema` (strictly 16 non-`|` characters from `{X, x, g, .}`).
3. **Non-silent target:** `targetTracks` contains at least one hit (`[Xxg]`) across its editable tracks (and `bar1Context`, when present, contains at least one hit).
4. **Locked track integrity:** every track in `lockedTracks` must exist in `targetTracks`; `lockedTracks.length < activeTracks.length` (at least 1 track remains editable); for every locked track, its resolved starter pattern must equal `targetTracks[track]` (so locked tracks can never cause an unfixable failure).
5. **Non-trivial starter (never pre-solved):** resolved initial editable grid (`starterTracks`, or `bar1Context` when `bar2Starter === 'copy_bar1'`, or empty when `empty_unlocked`) must differ from `targetTracks` on at least one editable track/step under the step's `judge` mode.
6. **Velocity-judged non-triviality:** when `judge` includes `'velocity'`, editable `targetTracks` must contain at least 2 distinct non-rest velocity tokens (e.g., `X` and `g`, or `X` and `x`) so velocity grading is meaningful.
7. **2-bar non-identity:** when `bar1Context` is provided, `targetTracks` (Bar 2) must differ from `bar1Context` (Bar 1) on at least one track/step so 2-bar drills always teach an actual variation or turnaround fill.
8. **Track-key consistency:** `starterTracks` keys (if set) and `bar1Context` keys (if set) must each be a subset of `targetTracks` keys so every audible Bar 1 track appears in the `<= 4` overview lanes; `initialFocusTrack` (if set) must be an unlocked track in `targetTracks`; `bar2Starter === 'custom'` requires `starterTracks` to be set.
9. **Choke & ghost tag checks:** steps tagged `open_hat_choke` must contain an `open_hat` hit followed within 1–2 steps (wrapping step 15 -> 0 or Bar 2 step 31 -> Bar 1 step 0) by a `hat` hit; steps tagged `ghost_note` must contain at least one `g` token in `targetTracks`.
10. **Diagnostic tag hygiene:** all `diagnosticTag` strings across blocks match `^[a-z0-9_]+$`.

## grading modes and uniform result

- **Strictly deterministic grading only:**
  - `judge: ['hits']`: compares hit presence (`(userToken !== '.') === (targetToken !== '.')`) across every step `0..15` of every unlocked track. Any `X`, `x`, or `g` counts as a hit.
  - `judge: ['hits', 'velocity']` (or `['velocity']`): compares exact token equality (`userToken === targetToken`) across every step `0..15` of every unlocked track.
  - Zero open-ended rule/constraint DSLs; BPM and swing are locked and never graded by `step_sequencer_16`.
- **Per-cell visual diff & unfocused-track cues (attempts 1–2, `retry` phase):**
  - On the focused track: exact matches highlight cyan (`✓`), missing hits show red dashed outline + `◌`, extra hits show red solid border + `×`, and wrong-velocity hits (when `velocity` is judged) show amber border + `!`.
  - On any *unfocused* track tab that still contains errors: render a compact red `×` (missing/extra hit) or amber `!` (velocity mismatch) badge so the learner immediately sees which other track needs attention.
  - Inline feedback slot shows a crisp 1-line summary (e.g., `× 1 missing, 1 extra on kick (2 tries left)`).
  - Editing any cell clears stale cell diff markers for that cell so the learner can immediately revise and tap `check`.
- **3-try answer reveal (`revealed` phase):**
  - On the 3rd failed `check`, lock all grid cells, overlay the exact `targetTracks` tokens across every track (marking previously missing/corrected steps in amber/cyan so the delta stays visible), keep `play target` active so the learner can hear the answer, show `props.explanation`, change `block-primary-cta` to amber `continue`, and emit `{ passed: false, attempts: 3, diagnosticTag }`.
- **Deterministic `diagnosticTag` priority (computed on failed attempts from editable track diffs):**
  1. `backbeat_on_1_and_3` — `snare` target hits beats 2 & 4 (`steps 4, 12`) while user hits beats 1 & 3 (`steps 0, 8`).
  2. `ghost_as_full_hit` — `velocity` judged and any target `g` step was entered as `X` or `x`.
  3. `accent_hierarchy_flat` — `velocity` judged, all hit positions match, target contains both `X` and non-`X` hits on a track, and user entered uniform single-tier velocity on that track.
  4. `open_hat_unchoked_bleed` — target contains `hat` choke immediately after `open_hat` and user omitted that closing `hat` hit.
  5. `shift_off_by_one_16th` — user hit count matches target on an errored track and every misplaced hit is shifted by `±1` step.
  6. `syncopated_kick_pulled_to_downbeat` — `kick` target has an offbeat/anticipation (`2&`, `2a`, `3&`, `4a`) that user missed while adding an extra downbeat (`1`, `2`, `3`, or `4`).
  7. Fallback: `sequencer_velocity_mismatch` (if all hit positions match but velocity differs) or `sequencer_hit_mismatch`.
- **Uniform completion result:**
  - Passed on attempt `k ∈ {1, 2, 3}`: `{ passed: true, attempts: k }`.
  - Revealed after 3 failed attempts: `{ passed: false, attempts: 3, diagnosticTag }`.

## audio requirements

Extends `src/engine/synth.ts` (keeping zero external samples and zero new packages):

### final v1 7-voice pure-synth palette

All noise-based voices reuse the single cached white-noise `AudioBuffer` generated at `ctx.sampleRate`. All low-frequency drums include phone-speaker upper harmonics so grooves stay legible on Pixel 11 Pro micro-speakers (which roll off steeply below `200–400 Hz`):

1. **`kick` (core 808):** `sine` `148 -> 42 Hz` (`0.11 s`) routed through optional mild `WaveShaperNode` (`tanh(1.3 * x)`, cached 256-sample curve for phone-speaker warmth) -> `lowpass` (`Math.max(160, 420 * vel.filterScale)`) -> VCA (`0.004 s` attack, `0.24 * vel.decayScale` exp decay).
2. **`snare` (core 808):** white noise -> `bandpass` (`Math.max(850, 1850 * vel.filterScale)`, Q `0.9`) -> VCA (`0.16 * vel.decayScale`) + `triangle` body `195 -> 118 Hz` (`0.09 * vel.decayScale`).
3. **`hat` (core 808, chokes `open_hat`):** white noise -> `highpass` (`Math.max(2200, 6200 * vel.filterScale)`) -> VCA (`0.001 s` attack, `0.065 * vel.decayScale`).
4. **`clap` (core 808):** 3 staggered noise bursts (`0`, `12`, `24 ms`) -> `bandpass` (`Math.max(800, 1450 * vel.filterScale)`, Q `1.2`) -> VCA (`0.025 s` / `0.14 s` tail × `vel.decayScale`).
5. **`open_hat` (expansion #5 — metallic 6-oscillator 808 bank + audio-time choke):**
   - 6 `square` oscillators at TR-808 inharmonic ratios `[2.0, 3.0, 4.16, 5.43, 6.79, 8.21] × 260 Hz` (each scaled `1/6`) summed with `20%` white noise -> `bandpass` (`8500 Hz`, Q `1.1`) -> `highpass` (`Math.max(3200, 6500 * vel.filterScale)`) -> VCA (`0.002 s` attack to `0.38 * vel.gain`, exp decay `0.32 * vel.decayScale`).
   - **Lookahead-safe choke & trigger order:** track `activeOpenHat: { vca: GainNode; startTime: number; endTime: number; oscs: OscillatorNode[] } | null`. Within any single step, schedule `open_hat` **before** `hat` (e.g., `TRACK_TRIGGER_ORDER = ['kick', 'snare', 'tom', 'clap', 'rim', 'open_hat', 'hat']`) so simultaneous `open_hat` + `hat` hits choke immediately rather than letting `open_hat` fire after `hat`. Whenever `hat` (or another `open_hat`) is scheduled at `time` and `activeOpenHat && time >= activeOpenHat.startTime && time < activeOpenHat.endTime`, call `activeOpenHat.vca.gain.cancelScheduledValues(time)` and `activeOpenHat.vca.gain.setTargetAtTime(0.0001, time, 0.003)` (never `setValueAtTime(vca.gain.value, time)` because `.value` reads current audio time ~100 ms early and clicks), and stop choked oscillators at `time + 0.025`. Works identically across bar boundaries (step 15 -> 0 and Bar 2 step 31 -> Bar 1 step 0).
   - **Clean stop teardown:** `stopPatternAudio()` immediately ramps down and stops any ringing `activeOpenHat` (`cancelScheduledValues(now)` + `setTargetAtTime(0.0001, now, 0.003)` + `oscs.stop(now + 0.02)`), resets `activeOpenHat = null`, cancels the rAF playhead handle, clears the scheduled-step ring buffer, and removes `.is-playhead`, `.is-bar1`, and `.is-bar2` DOM classes so toggling `play mine` ↔ `play target` never bleeds an open-hat tail or leaves stale playhead rings.
6. **`rim` (expansion #6 — woody rimshot / clave click):**
   - Shell layer: `triangle` `480 Hz` + `sine` `1680 Hz` (`0.45×`) -> `bandpass` (`Math.max(900, 1250 * vel.filterScale)`, Q `2.8`) -> VCA (`0.0015 s` attack to `0.62 * vel.gain`, exp decay `0.028 * vel.decayScale`).
   - Stick layer: noise -> `bandpass` (`Math.max(1400, 2800 * vel.filterScale)`, Q `2.0`) -> VCA (`0.001 s` attack to `0.36 * vel.gain`, exp decay `0.016 * vel.decayScale`).
7. **`tom` (expansion #7 — tuned turnaround tom):**
   - Primary `sine` `210 -> 115 Hz` (`0.055 s`) + secondary `triangle` at `2×` frequency (`-12 dB`) + `12 ms` bandpassed noise attack (`750 Hz`, Q `1.5`, `0.20 * vel.gain`) -> cached `WaveShaperNode` (`tanh(1.6 * x)`) -> `lowpass` (`Math.max(380, 950 * vel.filterScale)`) -> VCA (`0.003 s` attack to `0.78 * vel.gain`, exp decay `0.26 * vel.decayScale`).

### velocity-to-timbre mapping (`X`, `x`, `g`)

Uses `VELOCITY_PARAMS` (`X`: `{ gain: 1.0, decayScale: 1.15, filterScale: 1.25 }`, `x`: `{ gain: 0.72, decayScale: 1.0, filterScale: 1.0 }`, `g`: `{ gain: 0.28, decayScale: 0.58, filterScale: 0.42 }`) with explicit phone-speaker cutoff floors so ghost notes sound quieter, shorter, and duller without vanishing below speaker rolloff:

| voice | `X` (accent) | `x` (normal) | `g` (ghost) | filter floor |
| :--- | :--- | :--- | :--- | :--- |
| `kick` | `525 Hz` LPF, `276 ms` | `420 Hz`, `240 ms` | `176 Hz`, `139 ms` | `>= 160 Hz` LPF |
| `snare` | `2310 Hz` BPF, `184 ms` | `1850 Hz`, `160 ms` | `850 Hz`, `93 ms` | `>= 850 Hz` BPF |
| `hat` | `7750 Hz` HPF, `75 ms` | `6200 Hz`, `65 ms` | `2600 Hz`, `38 ms` | `>= 2200 Hz` HPF |
| `open_hat` | `8125 Hz` HPF, `368 ms` | `6500 Hz`, `320 ms` | `3200 Hz`, `186 ms` | `>= 3200 Hz` HPF |
| `clap` | `1810 Hz` BPF, `161 ms` | `1450 Hz`, `140 ms` | `800 Hz`, `81 ms` | `>= 800 Hz` BPF |
| `rim` | `1560 Hz` BPF, `32 ms` | `1250 Hz`, `28 ms` | `900 Hz`, `16 ms` | `>= 900 Hz` BPF |
| `tom` | `1188 Hz` LPF, `299 ms` | `950 Hz`, `260 ms` | `400 Hz`, `151 ms` | `>= 380 Hz` LPF |

### lookahead clock, 2-bar scheduling, rAF playhead & Android Chrome lifecycle

- **Lookahead clock:** `25 ms` `setInterval` scheduling `100 ms` ahead (`SCHEDULE_AHEAD_SEC = 0.1`) on `AudioContext.currentTime`, advancing an incremental base-step cursor (`nextBaseStepTime += stepSec`, initialized to `ctx.currentTime + 0.03` on start) so `RFC-002` can also share the exact same scheduler for live BPM changes without timestamp jumps.
- **Swing math:** `stepSec = 60 / bpm / 4`; `swingOffsetSec = swing * (stepSec / 3)`. Applied to 0-based odd indices (`index % 2 === 1`, i.e., 1-based steps `2, 4, 6, 8, 10, 12, 14, 16` = the `e` and `a` subdivisions), mapping `swing ∈ [0, 1]` linearly to `50%–66.7%` MPC swing.
- **Seamless 1-bar & 2-bar looping:**
  - In continuous loop mode (`play target` / `play mine`), `globalStep` increments `0, 1, 2, ...` with `phraseLen = bar1Context ? 32 : 16` and `stepInPhrase = globalStep % phraseLen`.
  - In 2-bar mode, steps `0..15` read `bar1Context` and steps `16..31` read `editablePatternRef.current` (so mid-loop cell edits take effect seamlessly on upcoming steps `> 100 ms` ahead). Step `31` wraps directly to step `32` (`bar 1` beat 1) on the hardware clock with zero gap.
  - For one-shot 2-bar audition clips (`PatternAudioSpec` with `bar2Tracks`), when `resolveDownbeat: true`, schedule steps `0..31` plus step `32` (`bar 1` step `0` hits) so fills resolve audibly without requiring a full second loop.
- **Zero-React-render rAF playhead:** the scheduler pushes `{ stepInPhrase, barIndex: 0 | 1, time }` into a bounded ring buffer (size 64). A `requestAnimationFrame` loop compares `entry.time <= ctx.currentTime` and toggles `.is-playhead`, `.is-bar1`, and `.is-bar2` CSS classes directly on DOM element refs (never calling `setState` at 16th-note rates).
- **Android Chrome lifecycle:**
  - Create `AudioContext` lazily on first user tap; call `await ctx.resume()` inside every play handler.
  - On `visibilitychange` (`hidden`), immediately stop transport, cancel rAF playhead, clear pending lookahead queue, release Wake Lock, and call `ctx.suspend()` (never auto-resume on return).
  - Treat any `ctx.state !== 'running'` (including `'interrupted'` or `'suspended'`) as stopped inside both `play` and every `scheduleAhead` tick.
  - Re-anchor every restart to `ctx.currentTime + 0.03` (`START_EPSILON_SEC`) so suspended clocks never fire catch-up bursts.
  - Acquire `navigator.wakeLock?.request('screen')` while playing and release on stop or `visibilitychange`.

## dependencies

`none` — zero npm packages outside `.github/dependency-allowlist.json` and zero external audio sample files.

## playground and verification plan

### `#/dev/playground` fixtures (throwaway data)
1. **1-bar partial (`judge: [hits]`):** 3 tracks (`kick`, `snare`, `hat`), `kick`/`hat` locked, `snare` blank, `allowPlayTarget: true`.
2. **1-bar velocity transcription (`judge: [hits, velocity]`):** 3 tracks blank boom-bap groove (`86 bpm`, `swing: 0.60`), tests 350 ms long-press velocity picker and `X`/`x`/`g` rendering.
3. **2-bar 4-track turnaround fill (`judge: [hits, velocity]`):** `bar1Context` (4 tracks: `kick`, `snare`, `hat`, `tom`), `bar2Starter: copy_bar1`, `bar2Label: 'your fill'`, tests worst-case vertical budget and Bar 1 -> Bar 2 phase strip.
4. **3-try reveal & unfocused-track badge fixture:** verifies error badges on unfocused track tabs on tries 1–2 and locked answer reveal on try 3.

### unit & e2e tests
- **Unit tests (`tests/unit/`):**
  - `step_sequencer_16` deterministic grader (`hits` vs. `hits+velocity`), 3-try reveal state machine, and every `diagnosticTag` priority branch.
  - `DrumPatternSchema` 7-voice enum and `<= 4` active-track cap + `compile-curriculum.ts` sanity checks (2-bar track-key union `<= 4`, locked track invariants, velocity non-triviality, pre-solved starter rejection, `open_hat_choke` wrap check).
  - Audio timing helper tests (2-bar step timestamps, odd-index swing offset, `resolveDownbeat` step 32, lookahead-safe `open_hat` choke scheduling).
- **Playwright specs (`tests/e2e/step-sequencer-16.spec.ts` — never editing CODEOWNERS-protected `tests/smoke/`):**
  - Run across both `pixel-11-pro` (`411×816`, DPR `2.625`) and `narrow-360` (`360×800`) projects.
  - Assert `documentElement.scrollWidth <= window.innerWidth` AND `documentElement.scrollHeight <= window.innerHeight` (zero horizontal AND zero vertical overflow) on worst-case 4-track 2-bar fixture in idle, retry-error, open-hint-overlay, and 3-try-reveal states.
  - Assert every visible `<button>` has height `>= 47.5 px` (`48 px` nominal) and `block-primary-cta` sits in the bottom third (`box.y >= 0.66 * viewportHeight`).
  - Verify tap toggles `.` ↔ `x`, 350 ms pointer hold opens velocity popover without triggering browser context menu, popover stays inside viewport bounds on col 0 / col 3 / row 0 / row 3, and 3 failed attempts reveal target and emit `{ passed: false, attempts: 3, diagnosticTag }`.

## appendix: example yaml payload

### 1. 1-bar guided partial completion (`judge: [hits]`, locked anchor tracks)

```yaml
- id: u1-backbeat-place-snare
  blockType: "step_sequencer_16"
  judge:
    - hits
  hints:
    - "count four beats from top row to bottom row."
    - "backbeats sit on rows 2 and 4 in column 1."
    - "tap row 2 col 1 and row 4 col 1 on the snare track."
  props:
    prompt: "place the backbeat snare on beats 2 and 4."
    bpm: 100
    swing: 0
    kit: "808"
    targetTracks:
      kick:  "X...|....|X...|...."
      snare: "....|X...|....|X..."
      hat:   "x.x.|x.x.|x.x.|x.x."
    starterTracks:
      kick:  "X...|....|X...|...."
      snare: "....|....|....|...."
      hat:   "x.x.|x.x.|x.x.|x.x."
    lockedTracks:
      - kick
      - hat
    initialFocusTrack: snare
    allowPlayTarget: true
    explanation: "snare hits on beats 2 and 4 answer the 1 and 3 kick anchor."
```

### 2. 1-bar Stage 2 reference-clip transcription (`judge: [hits, velocity]`, locked swing)

```yaml
- id: u4-boom-bap-transcribe
  blockType: "step_sequencer_16"
  judge:
    - hits
    - velocity
  tags:
    - ghost_note
  hints:
    - "transcribe in three passes: kick, then snare, then hat."
    - "long-press weak 16ths on snare for quiet ghost notes (g)."
    - "kick lands on 1, 2a, and 3&; snare has ghosts on 2a, 3e, and 4a."
  props:
    prompt: "transcribe this swung boom-bap pocket by ear."
    bpm: 86
    swing: 0.6
    kit: "808"
    targetTracks:
      kick:  "X...|...x|..x.|...."
      snare: "....|X..g|.g..|X..g"
      hat:   "X.x.|X.xg|X.x.|X.xg"
    allowPlayTarget: true
    explanation: "syncopated 2a/3& kicks and quiet g snare pickups lock into the 60% swing pocket."
```

### 3. 2-bar call-and-response turnaround fill (`bar1Context` + editable Bar 2, 4 active tracks)

```yaml
- id: u3-fill-beat4-snare-tom
  blockType: "step_sequencer_16"
  judge:
    - hits
    - velocity
  hints:
    - "listen through bar 1, then focus on beat 4 of bar 2."
    - "clear beat 4 hat so the snare-to-tom turnaround breathes."
    - "snare hits 4 and 4e (Xx), then tom rises on 4& and 4a (xX)."
  props:
    prompt: "match the bar 2 beat-4 snare-to-tom turnaround fill."
    bpm: 104
    swing: 0
    kit: "808"
    bar1Context:
      kick:  "X...|....|X...|...."
      snare: "....|X...|....|X..."
      hat:   "x.x.|x.x.|x.x.|x.x."
      tom:   "....|....|....|...."
    targetTracks:
      kick:  "X...|....|X...|...."
      snare: "....|X...|....|Xx.."
      hat:   "x.x.|x.x.|x.x.|...."
      tom:   "....|....|....|..xX"
    bar2Starter: copy_bar1
    bar2Label: "your fill"
    lockedTracks:
      - kick
    initialFocusTrack: tom
    allowPlayTarget: true
    explanation: "dropping beat 4 hat and rising from snare into accented tom launches cleanly back into bar 1 beat 1."
```
