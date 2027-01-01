# RFC-005: `melodic_sequencer`

- **Status:** draft
- **Date:** 2026-12-31
- **Author:** curriculum-architect (phase 4)
- **Unblocks:** `melody-and-lead` Units 1–5 (1-bar rhythmic motifs, rests, contour, chord-tone targeting, passing glue, pentatonic + 1 spice note, sustained holds, 2-bar call-and-response phrasing, bass-lead pocket interlock)

## pedagogical problem

Existing `audio_ab_compare`, `multiple_choice`, and `markdown_callout` blocks handle passive ear contrast, structural diagnosis, and crisp naming, while `RFC-003` (`piano_keyboard`) trains scale-degree/voicing recall and `RFC-004` (`chord_loop_builder`) trains 2–4 bar harmonic slot sequencing. None of those blocks can train **time-aligned pitched melodic construction**—where *when* a note lands (syncopation, rests, pickups, bass-lead hocketing), *how long* it holds (staccato pluck vs. sustained target tone), and *which scale degree* it hits over a moving chord loop interact simultaneously.

Concrete interactions existing blocks cannot deliver:
1. **Groove-first rhythmic motifs & space (Unit 1):** carving syncopated 1–2 note hooks (`1` & `5`, or `1` & `b3`) and deleting "note soup" clutter on a pitched step-grid while hearing the locked groove breathe underneath.
2. **Chord-tone targeting & weak-beat passing glue (Unit 2):** choosing strong-beat chord tones (`1, 3, 5, 7`) on locked rhythmic slots (`lockedRhythmSteps`) with fading per-chord row highlights (`chordToneHints`), then bridging them with weak-beat passing/neighbor steps as chords shift.
3. **Pentatonic safety nets, 1 spice note & sustained phrasing (Unit 3):** working inside 6 curated scale-filtered pitch rows (`5` pentatonic + `1` blues `b5` / Dorian `6` / Mixolydian `b7` / leading `7`) and shaping note sustain length (`1–4` steps via long-press) without dragging tiny piano-roll edges.
4. **2-bar call-and-response phrasing & bass-lead pocket interlock (Units 4–5):** listening to a read-only `bar 1` melodic call over a locked drum/bass/chord loop, then building the `bar 2` ear-matched response (motif transposition, sequence/inversion, closed tonic landing, or bass-gap hocketing with read-only bass-onset markers) that resolves cleanly onto Bar 1 beat 1.

`melodic_sequencer` solves all four with **zero traditional sheet music** (100% scale-degree numbers + pitched step-grid), **zero open-ended rule/constraint grading DSLs** (strictly deterministic targets with unambiguous 3-try reveals), **zero real-time tap-timing judgement**, and **zero external dependencies**.

## portrait layout and touch ergonomics

### viewport shell & chrome measurement

Measured against the verified `.screen` lesson chrome in `src/app/styles.css` (`RFC-001`, `RFC-002`):
- **Viewport & safe areas:** `.app-shell` uses `min-height: var(--app-height)` (`100dvh` in browser tabs, `100svh` in `@media (display-mode: standalone)` per `src/app/styles.css` to guard against Android Chrome standalone WebAPK `100dvh` inflation `crbug.com/463721080`) with `env(safe-area-inset-top|right|bottom|left)` and `viewport-fit=cover`.
- **Outer lesson chrome outside `.lesson-body`:** `16 px` top padding + `48 px` `.lesson-topbar` (`50 px` worst-case) + `16 px` gap + `8 px` `.lesson-progress-bar` + `16 px` gap + `16 px` `.screen` bottom padding = **`120 px`** nominal (**`122 px`** worst-case).
- **Available `.lesson-body` height:** **`680 px`** at `360×800` (`678 px` worst-case, bottom at `y = 784 px`); **`696 px`** at `411×816` (`694 px` worst-case, bottom at `y = 800 px`).
- **Available usable width:**
  - `411×816` (Pixel 11 Pro standalone WebAPK, DPR `2.625`) lesson screen: `411 - 32 =` **`379 px`**.
  - `360×800` (`narrow-360`) lesson screen: `360 - 32 =` **`328 px`**.
  - `360×800` `#/dev/playground` inner `.card`: **`302 px`**.

`melodic_sequencer` mounts its own compact `.mseq-shell` container (`data-block-type="melodic_sequencer"`, `display: flex; flex-direction: column; gap: 6px; padding: 0; flex: 1 1 auto; min-height: 0; width: 100%; max-width: 100%; overflow-x: hidden`).

### why strictly 4 editable columns per page × `2–6` scale-filtered pitch rows (`MAX_PITCH_ROWS = 6`)

A naive portrait piano roll breaks `MIN_TOUCH_TARGET_PX = 47.5` (`tests/smoke/phase0.spec.ts`) or overflows vertically on both `360×800` and `411×816`:

| layout attempt | math at `360×800` (`328 px` wide, `326 px` grid height) | verdict |
| :--- | :--- | :--- |
| 16 columns side-by-side (`16th`) + `44 px` degree rail | `(328 - 44 - 6 - 45) / 16 = 14.6 px` wide | **FAILS** (`< 48 px`) |
| 8 columns side-by-side (`8th`) + `44 px` degree rail | `(328 - 44 - 6 - 21) / 8 = 32.1 px` wide (`38.5 px` @ `411`) | **FAILS** on both viewports |
| 12 chromatic rows stacked vertically | `18 + 12 × 48 + 44 = 638 px` tall | **OVERFLOWS** (`+312 px`) |
| 8 diatonic rows stacked vertically | `18 + 8 × 48 + 28 = 430 px` tall | **OVERFLOWS** (`+104 px`) |
| **4 columns/page × `2–6` scale-filtered rows** | **`66.5 × 48.0 px`** (`60.0 × 48.0 px` playground; `79.25 × 51.0 px` @ `411`) | **PASSES** `>= 48 × 48 px`, zero scroll |

Paging rules (stable manual paging, zero auto-flip):
- **`resolution: '8th'` (`8` steps/bar, default for U1–U3 & most 2-bar phrasing):** splits the bar into **2 half-bar pages** via a `1×2` `48 px`-tall page tab bar directly above the grid: `beats 1–2` (`1 | 1& | 2 | 2&`) and `beats 3–4` (`3 | 3& | 4 | 4&`).
- **`resolution: '16th'` (`16` steps/bar, U3–U5 pickups, anticipations & swung hip-hop):** splits the bar into **4 beat pages** via a `1×4` `48 px`-tall beat tab bar (`beat 1 | beat 2 | beat 3 | beat 4`), each showing `1 | e | & | a` across the 4 columns.
- **Stable manual paging:** playback illuminates a subtle active-page indicator on the page tabs and sweeps the top overview strip, but **never** auto-flips pages out from under the learner's thumb while editing.
- **Off-page error badges:** on failed attempts (`retry`), any unfocused page tab containing a missing onset, extra/wrong pitch, or sustain mismatch displays a compact red `×` or amber `!` corner badge so the learner never hunts blindly across pages.
- **Pitch-row rail (`44 px`, high-to-low):** `2` to `6` curated scale-filtered rows ordered high-to-low (like a DAW piano roll), labeled by canonical scale-degree number (`1'`, `b7`, `5`, `4`, `b3`, `1` — max 3 chars) plus an optional subtle micro-note sublabel (e.g. `e5`) when room permits, never staff notation.

### horizontal width budget (zero horizontal overflow across `302 px`, `328 px`, and `379 px`)

All interactive rows use fluid `minmax(0, 1fr)` tracks and compact single-line labels (`font-size: 0.8125rem` / `13 px`, `white-space: nowrap`) so zero buttons wrap or overflow even inside `#/dev/playground`'s `302 px` inner card:

| component | `360×800` playground (`302 px`) | `360×800` lesson (`328 px`) | `411×816` lesson (`379 px`) | ergonomics / invariant |
| :--- | :---: | :---: | :---: | :--- |
| grid row (`44 px` rail + `6 px` gutter + `4` cols + `3 × 4 px` col gaps) | **`60.0 px`** / cell | **`66.5 px`** / cell | **`79.25 px`** / cell | `44 + 6 + 4·W + 12 = width`; every cell `>= 60.0 px` wide |
| page switcher `8th` (`1×2`, `1 × 6 px` gap) | **`148.0 px`** / tab | **`161.0 px`** / tab | **`186.5 px`** / tab | `beats 1–2` \| `beats 3–4`, `height: 48px` |
| page switcher `16th` (`1×4`, `3 × 6 px` gaps) | **`71.0 px`** / tab | **`77.5 px`** / tab | **`90.25 px`** / tab | `beat 1`..`beat 4`, `padding: 0 6px`, `height: 48px` |
| transport + hint (`minmax(0, 1fr) minmax(0, 1fr) minmax(48px, auto)`, `2 × 6 px` gaps) | `118 + 118 + 54 + 12 = 302 px` | `131 + 131 + 54 + 12 = 328 px` | `156.5 + 156.5 + 54 + 12 = 379 px` | compact labels `▶ target` / `■ stop`, `▶ mine` / `■ stop`, `! hint` (`>= 54 × 48 px`, single-line with generous margin even at `302 px`) |
| floating duration popover (`allowSustain: true`) | `226 px <= 302 px` | `226 px <= 328 px` | `226 px <= 379 px` | `4 × 48 px` (`1\|2\|3\|4` steps) + `3 × 6 px` gaps + `16 px` pad; clamped `left = clamp(16, cellCenterX - 113, vw - 242)` |

### vertical height budget (worst case: 6 pitch rows + 2-bar `bar1Context` + `showBassOnsets` + 2-line prompt + active retry banner)

Tuning the top overview strip to `60 px` and budgeting `36 px` for the compact 2-line retry/reveal feedback banner (`12.5 px` text, `1.2` lh + `6 px` padding/border) secures **`+14 px` nominal (`+12 px` worst-case) vertical slack at `360×800`** while keeping every pitch cell `>= 48 px` tall and immune to Android WebAPK `100dvh` misreporting via `var(--app-height)`:

| vertical slot inside `.lesson-body` (`6 px` flex gap) | `360×800` (`680 px` budget) | `411×816` (`696 px` budget) | notes & invariants |
| :--- | :---: | :---: | :--- |
| 1. prompt (`15 px`, `1.2` lh, max 2 lines = `36 px`) + `4 px` + locked context chips (`20 px`, e.g. `e minor · 96 bpm · straight`) | `60 px` | `60 px` | read-only top zone; zero BPM/swing/key sliders |
| 2. compact full-phrase read-only mini piano-roll + bar/chord strip (`16 px` bar/chord header + `4 px` + `32 px` mini-roll + `8 px` bass-onset ticks) | `60 px` (`48 px` in 1-bar) | `60 px` (`48 px` in 1-bar) | `bar 1 · call (locked)` \| `bar 2 · response` + chord names (`Em \| G → Em`); live playhead sweep |
| 3. page switcher (`beats 1–2 \| beats 3–4` or `beat 1..4`) | `48 px` | `48 px` | `height: 48px; min-height: 48px`; shows off-page `×`/`!` badges on retry |
| 4. grid column header (`18 px`: `1 \| 1& \| 2 \| 2&` + active chord badge) + `6` pitch rows + `5 × 4 px` row gaps (`20 px`) | `326 px` (`48 px` rows) | `344 px` (`51 px` rows) | 6-row height uses `clamp(48px, calc(0.1875 * var(--app-height) - 102px), 51px)` (or `@media (min-height: 812px)` `48 -> 51 px`), never raw `dvh`, evaluating to exact `48 px` @ `800` & `51 px` @ `816` (`2–5` rows relax up to `56 px`) |
| 4 upper inter-slot gaps (`4 × 6 px`: slots 1→2, 2→3, 3→4, 4→bottom-stack) | `24 px` | `24 px` | uniform flex spacing |
| 5. `.mseq-bottom-stack` (`margin-top: auto`): transport + hint (`48 px`) + `6 px` + feedback banner (`36 px` worst-case / `18 px` idle) + `6 px` + `block-primary-cta` (`52 px`) | `148 px` (`130 px` idle) | `148 px` (`130 px` idle) | hints open in a dismissible overlay over slots 1–2 with a `>= 48 × 48 px` dismiss `<button>` so opening hints never causes vertical overflow |
| **subtotal inside `.lesson-body`** | **`666 px <= 680 px`** | **`684 px <= 696 px`** | **zero vertical overflow (`+14 px` nominal / `+12 px` worst-case @ `360×800`; `+12 px` / `+10 px` @ `411×816`; `+32 px` / `+30 px` idle)** |
| **outer chrome (`src/app/styles.css`)** | **`120 px`** (`122 px` max) | **`120 px`** (`122 px` max) | `.screen` padding + `.lesson-topbar` + `.lesson-progress-bar` + gaps |
| **total page height** | **`786 px <= 800 px`** | **`804 px <= 816 px`** | absorbs Android font-metric variance cleanly |
| **transport row top `y`** (pinned via `margin-top: auto`, bottom at `784` / `800 px`) | **`636 px`** (`79.5%` of `800`; `654 px` idle) | **`652 px`** (`79.9%` of `816`; `670 px` idle) | bottom-third thumb zone (`>= 533` / `>= 544 px`) |
| **`block-primary-cta` top `y`** | **`732 px`** (`91.5%` of `800`) | **`748 px`** (`91.7%` of `816`) | bottom-third thumb zone; passes smoke `y >= 0.5 * H` |

### monophonic editing, zero-drag sustain, Bar 1→Bar 2 context & touch guards

- **Monophonic column editing (1 note/step max):**
  - Tapping an empty cell places a 1-step note onset and immediately auditions that pitch on the `lead` voice (when transport is stopped).
  - Tapping a different pitch row in the same column moves the onset directly to the new row (auditioning the new pitch); tapping the active onset cell deletes it.
  - Tapping inside a sustained note's held tail on the *same* row trims the note back to end before that column; tapping a *different* row in a held tail column places a new onset there and automatically trims the earlier sustained note so overlapping polyphony is impossible.
- **Zero-drag note sustain (`allowSustain: true`, Units 3–5):**
  - **Units 1–2 (`allowSustain: false`):** long-press is disabled; every note is a crisp 1-step gate so beginners never trigger sustain menus accidentally.
  - **Units 3–5 (`allowSustain: true`):** long-pressing (`>= 350 ms`, cancelled if pointer moves `> 12 px`) any placed onset cell fires optional `navigator.vibrate?.(20)` and opens a floating **4-button discrete duration popover (`1` | `2` | `3` | `4` steps)**—reusing the exact `350 ms` long-press 4-button muscle memory already learned from `step_sequencer_16`'s velocity picker!
  - Duration options that would overflow the end of the bar (`step + d > stepCount`) are visibly disabled (or clamped to remaining steps in the bar); selecting a duration that reaches a later note automatically trims or truncates cleanly at the next onset (or overwrites only if confirmed—default: **clamp `maxDuration` to `Math.min(4, stepCount - step)` and auto-trim any earlier note overlapped when placing a new onset, and trim any overwritten later onsets strictly inside `[step + 1, step + d - 1]`** so the bar always stays 100% monophonic).
  - **Cross-page tie rendering:** sustained notes render as a connected horizontal pill (`●` solid onset head + lighter linked bar with `—` dash across held columns). When a hold crosses a page boundary (e.g., `2&` held into beat `3`), the last column of Page A renders a right tie cap (`→`) and the first column of Page B renders a linked continuation tail (`←—`).
  - **Post-long-press release guard:** identical to `RFC-001`—opening the popover sets a `longPressTriggered` ref that suppresses the releasing `pointerup` and any synthetic `click` on that cell so lifting the thumb never toggles the note or dismisses the popover.
- **Bar 1 read-only call → Bar 2 editable response (`bar1Context`):**
  - Mirrors `step_sequencer_16`: the top `60 px` overview strip splits into `bar 1 · call (locked)` (left) and `bar 2 · response` (right), showing the full 2-bar contour and chord changes at a glance.
  - The 4-column touch grid **always edits Bar 2 only** (zero Bar 1 edit toggle). During Bar 1 playback, the main grid dims subtly (`opacity: 0.80`, status `listening: bar 1 call`) while staying tappable so edits queue seamlessly for Bar 2.
  - Optional `showBassOnsets: true` (Unit 5 pocket interlock) renders crisp read-only bass-attack ticks along the bottom `8 px` rail of the top overview strip and subtle column-header tick dots on the active page so the learner can visually spot open bass gaps without adding a second editable instrument track.
- **Locked-rhythm mode (`lockedRhythmSteps`):**
  - For early Unit 2 pitch-only chord-tone drills, columns *not* listed in `lockedRhythmSteps` render as dimmed non-interactive `<div role="gridcell" aria-disabled="true">` rest cells (preserving `>= 48 px` row geometry without creating disabled button noise), while target columns display a subtle `↓` column-header lane marker so the learner focuses 100% on pitch choice.
- **Fading per-chord row highlights (`chordToneHints`):**
  - `'full'` *(early U2)*: highlights pitch rows whose pitch class (`midi % 12`) belongs to the active backing chord span on the currently viewed page/beat. If a bar changes chords between `beats 1–2` (`G`) and `beats 3–4` (`Em`), switching pages dynamically updates the highlighted rows!
  - `'tonic_only'` *(U1, U3, U4)*: marks only `isTonic: true` rows (`1`, `1'`) with a neutral white `★` landmark.
  - `'none'` *(late U2, U4–U5 capstones, Leitner review pools)*: neutral scale-degree labels only.
- **Mandatory Android Chrome touch guards** on `.mseq-shell`, `.mseq-grid`, and every cell `<button>`:
  - `onContextMenu={(e) => e.preventDefault()}`
  - `user-select: none; -webkit-user-select: none;`
  - `-webkit-touch-callout: none;`
  - `touch-action: manipulation;`
  - `overscroll-behavior-y: contain;`
- **Protected `tests/smoke/phase0.spec.ts` compatibility:**
  - Root container carries `data-block-type="melodic_sequencer"`.
  - Every visible `<button data-testid="...">` (page tabs, editable pitch cells, duration popover buttons, transport/hint buttons, hint-overlay dismiss button, primary CTA) clears `>= 48 × 48 px` (`>= MIN_TOUCH_TARGET_PX = 47.5`).
  - `data-testid="block-primary-cta"` (`check` in `idle`/`retry`, `continue` in `passed`/`revealed`) stays **enabled** in `idle` and `retry` (grading the current grid state on every tap) and sits at `y = 732 / 748 px` (`> 91%` viewport height, well past `0.5 * H`) so the protected smoke suite's 3-try reveal fallback advances `melodic_sequencer` cleanly without hanging.

### colorblind-safe states (token-only CSS variables, lowercase copy)

All states reference `src/app/styles.css` semantic tokens (zero inline hex literals below `.celebration-overlay`) and pair color with shape, border pattern, hatch, or glyph (never red vs. green alone):

| state | semantic token (`src/app/styles.css`) | visual pairing (shape / border / badge) |
| :--- | :--- | :--- |
| **active note onset (idle)** | `--good-hit` / `--good` (`#00b8e6` / `#00e5ff`), ink `--good-ink` | solid rounded pill + bold **`●`** onset dot |
| **sustained note tail (`dur > 1`)** | `--good-bg-solid` + `--good-border-soft` (`#7aefff`) | linked horizontal bar + **`—`** center dash (`→` right tie cap / `←—` left tail across pages) |
| **locked scaffold note (`lockedNotes`)** | `--surface-elevated` + `--border-strong` | muted diagonal-hatched pill + **`🔒`** badge; non-editable |
| **tonic landmark (`isTonic`)** | `--chrome-hi` (`#f8fafc`) | crisp white **`★`** badge on the `44 px` degree rail |
| **active chord-tone row (`chordToneHints: 'full'`)** | `--good` (`#00e5ff`) + `--good-bg` wash | `3 px` cyan left accent rail + **`●`** dot on degree label |
| **exact match (`retry` / `passed` / `revealed`)** | `--good` (`#00e5ff`) + `--good-bg-solid` | `2 px solid` cyan border + **`✓`** corner badge |
| **extra / wrong pitch (`retry`)** | `--bad` (`#ff5c72`) + `--bad-bg-solid` | `2 px solid` red border + bold **`×`** glyph + `45°` diagonal hatch |
| **missing onset (`retry` / `revealed`)** | `--bad` on `retry`; `--warn` (`#ffd13b`) on 3-try `revealed` | **`2 px dashed`** outline + hollow dashed **`◌`** glyph |
| **sustain mismatch / 3-try reveal delta** | `--warn` (`#ffd13b`) + `--warn-bg-solid` | `2 px solid` amber border + **`!`** badge (shows target duration pill on reveal) |
| **playhead active column** | `--playhead-ring` (`#f8fafc`) | `2 px` bright white column top cap + subtle wash toggled via DOM class outside React |

## props schema and sanity checks

### shared Wave 1 pitched contract alignment (`RFC-003` / `RFC-004` / `RFC-005`)

`melodic_sequencer` builds directly on the shared Wave 1 pitched contract introduced in `RFC-003` (`src/contract/pitch.ts` + `src/contract/blocks.ts`):
- **Canonical pitch & key primitives:** imports `NoteNameSchema` (SPN `^[A-G][#b]?[2-6]$`, normalized to integer MIDI `36..84` via `noteNameToMidi()`), `PitchClassNameSchema`, `ScaleModeSchema`, `KeyContextSchema` (`{ tonic, mode }`), `LeadTimbrePresetSchema` (`'square_lead' | 'warm_saw'`), `BackingKeysVoiceSchema` (`'epiano' | 'pluck' | 'organ' | 'pad'`), and `PitchedAudioSpecSchema` (for `markdown_callout.audioPreview`, `multiple_choice.audio`, `audio_ab_compare.clipA/B`) directly from `src/contract/pitch.ts` (zero duplicated timbre enums across RFCs).
- **Unified `JudgeCriterionSchema`:** uses `'pitch'` and `'sustain'` from the unified Wave 1 enum `['hits', 'velocity', 'swing', 'bpm', 'pitch', 'chord_slots', 'sustain']` (`judge: ['pitch']` in U1–U2; `judge: ['pitch', 'sustain']` in U3–U5).
- **Melodic `AudioAbFocusTagSchema` additions:** adds `'melody_space' | 'chord_tone' | 'spice_note' | 'contour_cadence' | 'register_pocket'` alongside Course 2 (`tonic | degree | mode | scale_tentpole`) and Course 3 (`chord_quality | inversion | voice_leading | extension | progression | bass_movement | register_mud`) tags so `compile-curriculum` can verify audible melodic contrasts on `audio_ab_compare`.
- **Optional read-only melodic contour preview on `multiple_choice`:** adds `melodicContourPreview: MelodicContourPreviewSchema.optional()` to `MultipleChoicePropsSchema`, rendering the same compact read-only mini piano-roll strip used in `melodic_sequencer` slot 2 (matching `patternPreview` on drums and `keyboardPreview` on keys; never described as a "4×4 grid" or staff).

### block schema in `src/contract/blocks.ts`

```ts
import {
  BackingKeysVoiceSchema,
  KeyContextSchema,
  LeadTimbrePresetSchema,
  NoteNameSchema,
} from './pitch.ts';

export const MIN_PITCH_ROWS = 2;
export const MAX_PITCH_ROWS = 6;
export const LEAD_MIN_MIDI = 60; // C4
export const LEAD_MAX_MIDI = 81; // A5 (hard ceiling across engine is C6 = 84)
export const MAX_16TH_MELODIC_BPM = 118;

export const MelodicResolutionSchema = z
  .enum(['8th', '16th'])
  .describe('Step resolution of the editable melodic grid: 8th = 8 steps/bar (2 half-bar pages), 16th = 16 steps/bar (4 beat pages).');

export const ChordToneHintsSchema = z
  .enum(['full', 'tonic_only', 'none'])
  .describe('Scaffold level for pitch-row highlights: full = active chord tones per beat/page + tonic, tonic_only = tonic star only, none = neutral degrees.');

export const PitchRowSchema = z
  .strictObject({
    note: NoteNameSchema.describe('Canonical SPN pitch for this row (clamped to C4-A5 / MIDI 60..81).'),
    degreeLabel: z
      .string()
      .min(1)
      .max(3)
      .describe('Compact scale-degree label shown in the 44 px left rail (e.g. "1", "b3", "4", "b5", "5", "b7", "1\'").'),
    isTonic: z
      .boolean()
      .default(false)
      .describe('Marks tonic rows (1 or 1\') with a colorblind-safe white star landmark when hints are enabled.'),
  })
  .describe('Single scale-filtered pitch row in melodic_sequencer (ordered high-to-low).');

export const MelodicNoteEventSchema = z
  .strictObject({
    step: z
      .number()
      .int()
      .min(0)
      .max(15)
      .describe('0-based onset step within the bar (0..7 for 8th resolution, 0..15 for 16th resolution).'),
    note: NoteNameSchema.describe('Canonical SPN pitch matching one entry in pitchRows.'),
    durationSteps: z
      .number()
      .int()
      .min(1)
      .max(4)
      .default(1)
      .describe('Held length in grid steps (1..4; forced to 1 when allowSustain is false).'),
  })
  .describe('Single monophonic melodic note event.');

export const BackingChordSpanSchema = z
  .strictObject({
    startStep: z
      .number()
      .int()
      .min(0)
      .max(15)
      .describe('0-based 16th-note step index where this chord enters (0..15).'),
    durationSteps: z
      .number()
      .int()
      .min(1)
      .max(16)
      .describe('Chord sustain length in 16th-note steps (startStep + durationSteps <= 16).'),
    label: z
      .string()
      .min(1)
      .max(12)
      .describe('Short chord symbol shown in overview and grid header (e.g. "Em", "G", "Am7").'),
    voicing: z
      .array(NoteNameSchema)
      .min(2)
      .max(5)
      .describe('Pre-voiced keys/pad chord notes in C3-G5 passing Plomp-Levelt LILs; pitch classes drive chordToneHints.'),
  })
  .describe('Timed harmonic chord span inside a locked melodic backing bar.');

export const BackingBassEventSchema = z
  .strictObject({
    step: z
      .number()
      .int()
      .min(0)
      .max(15)
      .describe('0-based 16th-note bass onset step (0..15).'),
    note: NoteNameSchema.describe('Mono bass pitch in E2-G3 (MIDI 40..55; hard floor C2 = 36).'),
    durationSteps: z
      .number()
      .int()
      .min(1)
      .max(16)
      .default(2)
      .describe('Bass hold length in 16th-note steps.'),
  })
  .describe('Single monophonic bass note event in a locked melodic backing bar.');

export const BackingBarSchema = z
  .strictObject({
    drums: DrumPatternSchema.optional().describe('Optional locked 16-step drum groove (<= 4 tracks).'),
    chords: z
      .array(BackingChordSpanSchema)
      .min(1)
      .max(4)
      .describe('Ordered non-overlapping chord spans across the 16-step bar.'),
    bass: z
      .array(BackingBassEventSchema)
      .default([])
      .describe('Optional locked mono bassline; onset steps also drive showBassOnsets visual ticks.'),
  })
  .describe('One 16-step bar of locked drums + bass + chord backing.');

export const MelodicContourPreviewSchema = z
  .strictObject({
    keyContext: KeyContextSchema,
    resolution: MelodicResolutionSchema.default('8th'),
    pitchRows: z.array(PitchRowSchema).min(MIN_PITCH_ROWS).max(MAX_PITCH_ROWS),
    notes: z.array(MelodicNoteEventSchema).min(1),
    bar1Context: z.array(MelodicNoteEventSchema).min(1).optional(),
  })
  .describe('Compact read-only mini piano-roll contour visual for multiple_choice diagnosis steps.');

export const MelodicBackingLoopSchema = z
  .strictObject({
    kit: DrumKitSchema.default('808'),
    keysVoice: BackingKeysVoiceSchema.default('epiano').describe(
      'Locked backing chord timbre preset (shared BackingKeysVoiceSchema from src/contract/pitch.ts).',
    ),
    bar1: BackingBarSchema.describe('Locked backing for Bar 1 (also repeats on Bar 2 if bar2 is omitted).'),
    bar2: BackingBarSchema.optional().describe('Optional distinct Bar 2 backing for 2-bar harmonic motion (e.g. i -> bVI or i -> bIII -> i).'),
  })
  .describe('Locked 1-bar or 2-bar drums + bass + chords loop playing underneath play target and play mine.');

export const MelodicSequencerJudgeSchema = z
  .array(z.enum(['pitch', 'sustain']))
  .min(1)
  .describe('Deterministic grading dimensions for melodic_sequencer (pitch only in U1-U2; pitch + sustain in U3-U5).');

export const MelodicSequencerPropsSchema = z
  .strictObject({
    prompt: z
      .string()
      .min(1)
      .describe('Short lowercase instruction (<= 18 words, max 2 mobile lines).'),
    keyContext: KeyContextSchema.describe('Active tonic and scale/mode context shown read-only in the header chip.'),
    resolution: MelodicResolutionSchema.default('8th'),
    bpm: z
      .number()
      .min(50)
      .max(180)
      .describe('Locked tempo in BPM (capped <= 118 when resolution is 16th; read-only, no slider).'),
    swing: z
      .number()
      .min(0)
      .max(1)
      .default(0)
      .describe('Locked 16th-note swing amount 0-1 (read-only, no slider).'),
    leadVoice: LeadTimbrePresetSchema.default('square_lead'),
    backingLoop: MelodicBackingLoopSchema,
    pitchRows: z
      .array(PitchRowSchema)
      .min(MIN_PITCH_ROWS)
      .max(MAX_PITCH_ROWS)
      .describe('2 to 6 scale-filtered pitch rows ordered strictly high-to-low inside C4-A5 (MIDI 60..81).'),
    targetNotes: z
      .array(MelodicNoteEventSchema)
      .min(1)
      .describe('Canonical monophonic target melody for the editable bar (Bar 1 in 1-bar mode; Bar 2 in 2-bar mode).'),
    starterNotes: z
      .array(MelodicNoteEventSchema)
      .optional()
      .describe('Optional initial editable notes for partial completion, subtractive cleanup, or avoid-tone repair drills.'),
    lockedNotes: z
      .array(MelodicNoteEventSchema)
      .default([])
      .describe('Read-only anchor lead notes inside the editable bar (must be a proper subset of targetNotes).'),
    lockedRhythmSteps: z
      .array(z.number().int().min(0).max(15))
      .min(1)
      .optional()
      .describe('Optional whitelist of editable step columns for pitch-only chord-tone targeting drills; other columns stay dimmed rests.'),
    bar1Context: z
      .array(MelodicNoteEventSchema)
      .min(1)
      .optional()
      .describe('Optional read-only Bar 1 melodic call enabling 2-bar call-and-response mode (Bar 1 locked -> Bar 2 editable).'),
    bar2Starter: z
      .enum(['empty', 'copy_bar1', 'custom'])
      .default('empty')
      .describe(
        'In 2-bar mode (bar1Context set), selects whether Bar 2 starts blank (+ lockedNotes), copied from bar1Context, or from starterNotes. In 1-bar mode (bar1Context omitted), must stay "empty" and initial grid is merge(lockedNotes, starterNotes ?? []).',
      ),
    resolveDownbeat: z
      .boolean()
      .default(true)
      .describe('In 2-bar one-shot auditions, sound Bar 1 beat 1 (step 0) at the end of Bar 2 so open/closed cadences resolve audibly.'),
    allowSustain: z
      .boolean()
      .default(false)
      .describe('Enable 350 ms long-press 1-4 step duration popover (false in U1-U2; true in U3-U5).'),
    chordToneHints: ChordToneHintsSchema.default('tonic_only'),
    showBassOnsets: z
      .boolean()
      .default(false)
      .describe('Render read-only bass attack tick markers along the overview and column headers for U5 pocket-interlock drills.'),
    allowPlayTarget: z
      .boolean()
      .default(true)
      .describe('Show the "play target" reference-clip button for ear-matched melodic construction.'),
    explanation: z
      .string()
      .min(1)
      .describe('1-2 sentence lowercase explanation shown on pass or 3-try reveal.'),
  })
  .describe(
    'Teaches well: groove-first rhythmic motifs, rests, melodic contour, chord-tone targeting, pentatonic + 1 spice note, sustained phrasing, 2-bar call-and-response, and bass-lead pocket interlock. Do not use for open-ended free composition, chromatic 12-row piano rolls, or real-time tapping.',
  );

export const MelodicSequencerStepSchema = z
  .object({
    ...StepCommonShape,
    blockType: z.literal('melodic_sequencer'),
    judge: MelodicSequencerJudgeSchema.default(['pitch']),
    props: MelodicSequencerPropsSchema,
  })
  .describe('Graded 1-bar or 2-bar portrait melodic step-grid block.');
```

Also register `MelodicSequencerStepSchema` in `InteractiveStepSchema`, `StepSchema`, `BlockTypeSchema`, `BLOCK_CATALOG`, and `ReviewPoolItemSchema` (`src/contract/curriculum.ts`).

*Step-clock alignment note:* `backingLoop` (`drums`, `chords`, `bass`) always uses canonical 16th-note bar indices (`0..15`), while `targetNotes` / `starterNotes` / `lockedNotes` / `bar1Context` use the step's `resolution` (`0..7` for `'8th'`, `0..15` for `'16th'`). At runtime and compile time, an `'8th'` melodic event `{ step: k, durationSteps: d }` maps deterministically to 16th-note start `2 * k` and 16th-note duration `2 * d`, keeping 8th-note melodies locked cleanly to 16-step drum/bass/chord grooves.

### compiler sanity checks (`scripts/compile-curriculum.ts`)

1. **Pitch-row cap, ordering & register bounds:** `2 <= pitchRows.length <= 6` (`MAX_PITCH_ROWS = 6`), every row normalizes to a unique integer MIDI strictly within `60..81` (`C4..A5`, never exceeding hard ceiling `C6 = 84`), rows are strictly descending (`midi[i] > midi[i + 1]`), and any row with `isTonic: true` matches `keyContext.tonic` pitch class (`midi % 12 === tonicPc`).
2. **16th-note melodic tempo cap:** whenever `resolution === '16th'`, `bpm <= 118` (`MAX_16TH_MELODIC_BPM`) so rapid 16th contours remain perceptually legible on phone speakers.
3. **Monophonic, in-bounds & non-overlapping note streams:** for `targetNotes`, `starterNotes`, `lockedNotes`, and `bar1Context`:
   - `stepCount = resolution === '8th' ? 8 : 16`.
   - Every event satisfies `0 <= step < stepCount` and `step + durationSteps <= stepCount` (no note overflows the barline).
   - Sorted by `step`, every adjacent pair satisfies `prev.step + prev.durationSteps <= next.step` (strictly monophonic, zero overlapping lead notes).
   - Every event's normalized MIDI exists in `pitchRows` (enforces exact row membership while remaining enharmonic-safe).
4. **Sustain consistency:**
   - When `allowSustain: false`, every event across `targetNotes`, `starterNotes`, `lockedNotes`, and `bar1Context` must have `durationSteps === 1`, and `judge` must NOT contain `'sustain'`.
   - When `judge` includes `'sustain'`, `allowSustain` must be `true` and editable `targetNotes` (excluding `lockedNotes`) must contain at least one event with `durationSteps > 1` so sustain grading is non-trivial.
5. **Locked notes, 1-bar vs. 2-bar starter resolution & non-pre-solved guard:**
   - Every event in `lockedNotes` must appear identically (`step`, normalized MIDI, `durationSteps`) in `targetNotes`, leaving at least 1 editable target event outside `lockedNotes`.
   - **1-bar mode (`bar1Context === undefined`):** `bar2Starter` must remain `'empty'`, and the initial editable grid resolves deterministically to `merge(lockedNotes, starterNotes ?? [])` (so 1-bar partial completions, subtractive "note soup" cleanups, and avoid-tone repairs use `starterNotes` unambiguously).
   - **2-bar mode (`bar1Context` defined):** `bar2Starter === 'empty'` starts from `lockedNotes` (and forbids `starterNotes`); `bar2Starter === 'copy_bar1'` starts from `merge(lockedNotes, bar1Context)` (and forbids `starterNotes`); `bar2Starter === 'custom'` requires `starterNotes` and starts from `merge(lockedNotes, starterNotes)`. In all 2-bar steps, `targetNotes` (Bar 2) must differ from `bar1Context` (Bar 1) on at least one note/step/duration so 2-bar drills always teach an actual response.
   - In both modes, the resolved initial editable state must differ from `targetNotes` under the step's `judge` mode so no step spawns pre-solved.
6. **`lockedRhythmSteps` consistency:** when `lockedRhythmSteps` is set, indices must be unique, sorted, within `0..(stepCount - 1)`, and equal as a set to `targetNotes.map((e) => e.step)`; every onset in `starterNotes` and `lockedNotes` must lie in `lockedRhythmSteps`; `allowSustain` must be `false` (isolates single-dimension pitch targeting cleanly).
7. **Backing loop LILs & register clearance:**
   - Every chord span in `backingLoop.bar1.chords` (and `bar2.chords`) satisfies `startStep + durationSteps <= 16`, non-overlapping, with `voicing` pitches inside `C3–G5` (MIDI `48..79`) and passing Plomp-Levelt Lower Interval Limits (`m2 >= E4 [64]`, `M2 >= C4 [60]`, `m3 >= E3 [52]`, `M3 >= D3 [50]`, `P4/tritone >= C3 [48]`).
   - Every `bass` event stays monophonic, non-overlapping within `0..15`, inside `E2–G3` (MIDI `40..55`; hard floor `C2 = 36`), and maintains deterministic `min(voicingMidi) - bassMidi >= 7` (`>= P5`) against every overlapping chord span in the same bar.
   - When `showBassOnsets: true`, the editable bar's backing (`bar2 ?? bar1`) must contain at least one `bass` event.
8. **Review-pool `variation` transposition, timbre & BPM safety:**
   - Every candidate transposition offset in `variation.transposeSemitones` (within `[-4, +5]`) must keep ALL transposed `pitchRows` inside `C4–A5` (`60..81`), ALL transposed `backingLoop` chords inside `C3–G5` (`48..79`) while continuing to pass Plomp-Levelt LILs, and ALL transposed `bass` notes inside `E2–G3` (`40..55`) with `min(voicingMidi) - bassMidi >= 7`.
   - `variation.keysVoices` restricts rotation to `KeysTimbrePresetSchema` (`'epiano' | 'pluck' | 'organ'`, aligned with `RFC-003` & `RFC-004`), `variation.leadVoices` uses `LeadTimbrePresetSchema` (`'square_lead' | 'warm_saw'`), and `variation.bpm` upper bound must satisfy `maxBpm <= 118` whenever `resolution === '16th'`.
9. **Melodic `audio_ab_compare` focus-tag checks:** `melody_space` verifies distinct note counts / rest ratios between `clipA` and `clipB`; `register_pocket` verifies distinct lead octave bands (`< C4` vs. `C4–A5`); `chord_tone`, `spice_note`, and `contour_cadence` verify audible pitched differences between `clipA` and `clipB`.

## grading modes and uniform result

- **Strictly deterministic grading only (zero open-ended rule/constraint DSLs):**
  - `judge: ['pitch']` *(Units 1–2)*: normalizes each editable note to `{ step, midi }` (ignoring `durationSteps` and `lockedNotes` which are fixed). Passes iff the user's sorted onset list matches `targetNotes` 1-to-1 on every `step` and integer `midi` with zero missing and zero extra notes.
  - `judge: ['pitch', 'sustain']` *(Units 3–5)*: normalizes each editable note to `{ step, midi, durationSteps }`. Passes iff every onset matches `step`, integer `midi`, and exact `durationSteps` with zero missing and zero extra notes.
- **Per-cell visual diff & off-page badges (attempts 1–2, `retry` phase):**
  - On the active page: exact matches highlight cyan (`✓`), extra or wrong-pitch notes show red solid border + `×` + `45°` hatch, missing target onsets show red dashed outline + hollow `◌`, and notes with right `step` + `midi` but wrong `durationSteps` (`sustain` judged) show amber solid border + `!`.
  - Any unfocused page tab (`beats 1–2` / `beats 3–4` or `beat 1..4`) holding an error displays a compact red `×` (missing/extra/wrong pitch) or amber `!` (sustain mismatch) badge.
  - Editing a column immediately clears stale diff markers on that column so the learner can revise and tap `check`.
- **3-try answer reveal (`revealed` phase):**
  - On the 3rd failed `check`, lock all grid cells, snap the grid to exact `targetNotes` (retaining cyan `✓` on previously correct notes and marking newly revealed/corrected onsets in amber dashed `◌` / `!` with exact target duration pills), keep `play target` active so the learner can hear the answer, show `props.explanation`, switch `block-primary-cta` to amber `continue`, and emit `{ passed: false, attempts: 3, diagnosticTag }`.
- **Deterministic `diagnosticTag` priority classifier (computed on failed attempts from editable diffs):**
  1. `note_soup_zero_rests` — user placed notes on `>= 85%` of bar steps (`>= 7/8` in `8th` or `>= 14/16` in `16th`) while `targetNotes` occupies `<= 60%` of steps.
  2. `bar2_answer_left_hanging` — 2-bar mode (`bar1Context` present), `targetNotes`'s final note lands on tonic (`keyContext.tonic`) or the 3rd of the final backing chord span, while the user's final note lands on a different, unresolved degree.
  3. `strong_beat_avoid_tone` — on beat `1` (`step 0`) or beat `3` (`step 4` in `8th` / `step 8` in `16th`), `targetNotes` has a chord tone of the active backing chord span (`midi % 12 ∈ activeChordPitchClasses`), while the user placed a non-chord pitch on that exact step.
  4. `melodic_sustain_mismatch` — `judge` includes `'sustain'`, all `{ step, midi }` pairs match `targetNotes` 100%, and at least one note's `durationSteps` differs.
  5. `melodic_grid_pitch_off_by_one` — every mismatched onset sits on an exact target `step` (same onset step set) and its chosen row index in `pitchRows` is off by `±1` adjacent scale row.
  6. `melodic_grid_step_shift` — user note count and ordered `midi` sequence match `targetNotes`, and every misplaced onset is displaced by `±1` grid step (early or late by one 8th/16th).
  7. Fallback: `melodic_grid_mismatch`.
- **Uniform completion result:**
  - Passed on attempt `k ∈ {1, 2, 3}`: `{ passed: true, attempts: k }`.
  - Revealed after 3 failed attempts: `{ passed: false, attempts: 3, diagnosticTag }`.

## audio requirements

Reuses the shared Phase 5a `pitchedBus` (`HPF 45 Hz` → `GainNode(0.85)` → `masterGain (0.62)` → `WaveShaperNode tanh(1.25x)`) and the `src/audio/transport.ts` incremental lookahead scheduler (`RFC-001` / `RFC-003`):

- **Mono `lead` synth voice (`C4–A5`, MIDI `60..81`, strictly `< 4.2 kHz`):**
  - **`square_lead` (default):** `square` (`0.50`) + `sawtooth` (`0.35`) at `f0` (`0 cents` detune) → bus HP `220 Hz` (`Q=0.7`) → per-voice pitch-tracked LP (`Q=1.4`, envelope `min(4200, 6.5·f0)` → `min(2600, 4.2·f0)` over `70 ms`) → bus peaking EQ `+2.5 dB` @ `2100 Hz` (`Q=1.2`) → VCA ADSR `5 ms` linear attack / `90 ms` decay / `0.72` sustain / `55 ms` release (`tau = 18 ms`), nominal peak `0.28 * vel`.
  - **`warm_saw` (pool timbre variant):** `sawtooth` only, LP `2200 Hz`, `10 ms` linear attack, same bus HP `220 Hz` and `+2.5 dB` @ `2100 Hz` presence.
  - **Phone-speaker spectral clearance:** zero lead oscillator energy above `4.2 kHz` so `hat` / `open_hat` (`>= 5.8 kHz`) stay 100% unmasked; HP `220 Hz` keeps `bass` (`82–150 Hz`) and `kick` completely clean.
  - **Click-free mono voice stealing & note gate:** triggering a new `lead` note while one rings chokes the previous voice via `vca.gain.cancelScheduledValues(t)` + `vca.gain.setTargetAtTime(0.0001, t, 0.003)` (`tau = 3 ms`, oscillator stop at `t + 0.02 s`). Every note gate releases slightly early (`0.88 × durationSec` for 1-step notes, `durationSec - 0.015 s` for sustained `2–4` step holds) so repeated same-pitch notes articulate cleanly. Never read `.gain.value` during lookahead.
- **Locked backing loop layering (`drums` + `bass` + `keys`/`pad`):**
  - Plays `backingLoop.bar1` (steps `0..15`) and `backingLoop.bar2 ?? backingLoop.bar1` (steps `16..31` in 2-bar mode) through the existing 7-voice drum synth + Phase 5a mono `bass` (`E2–G3`, `saw+tri`, `LP 360–750 Hz`) + poly `keys`/`pad` (`C3–G5`, `baseGain / N^0.55` headroom scaling), staying strictly within the global `<= 24` active pitched-oscillator cap and below the `tanh(1.25x)` IMD knee.
- **`100 ms` lookahead scheduler & live mutable ref edits:**
  - `25 ms` `setInterval` scheduling `100 ms` ahead (`SCHEDULE_AHEAD_SEC = 0.1`) on an incremental 16th-note base-step cursor (`stepSec = 60 / bpm / 4`; odd 16th steps shifted by `swing * (stepSec / 3)`). `8th`-resolution lead notes map to even 16th indices (`2 * step`) so straight 8th melodies remain locked even over lightly swung 16th drum grooves.
  - While `play mine` loops, cell taps and duration edits write into `editableNotesRef.current`; upcoming steps `> 100 ms` ahead read the ref live with zero transport restart.
  - In 2-bar mode (`bar1Context` set), steps `0..15` play `bar1Context`, steps `16..31` play `editableNotesRef.current` (or `targetNotes` on `play target`), and step `31` wraps seamlessly to step `0` (`resolveDownbeat: true` sounds Bar 1 beat 1 on one-shot 2-bar auditions).
- **Cell tap audition:** tapping an empty cell or moving a pitch while transport is stopped fires a single `lead` one-shot (`0.28 s` gate) immediately; when `play mine` is already running, edits let the loop audition in context without double-triggering.
- **Zero-React-render rAF playhead:** bounded ring buffer (`size 64`) drives `.is-playhead`, `.is-bar1`, and `.is-bar2` DOM classes directly on the overview strip, active page tab, and visible column headers without `setState` ticks.
- **Mutual-exclusion transport & Android Chrome lifecycle:** tapping `play target` immediately stops `play mine` via `VoiceBank.silenceActiveVoices(now)` (and vice versa) and re-anchors to `ctx.currentTime + 0.03`. Creates `AudioContext` lazily on tap, calls `await ctx.resume()`, stops + `ctx.suspend()` on `visibilitychange` (`hidden`), treats non-`running` (`'interrupted'` / `'suspended'`) as stopped, and manages `navigator.wakeLock`.

## dependencies

`none` — zero npm packages outside `.github/dependency-allowlist.json` and zero external audio sample files.

## playground and verification plan

### `#/dev/playground` fixtures (throwaway data)
1. **1-bar locked-rhythm chord-tone drill (`resolution: '8th'`, `judge: ['pitch']`):** 5 rows (`1, b3, 4, 5, b7`), `chordToneHints: 'full'`, `lockedRhythmSteps: [0, 2, 4, 6]`, `allowSustain: false` — verifies locked rest columns, dynamic chord-tone row rails, and single-tap monophonic editing.
2. **1-bar 16th-note sustain + blues spice drill (`resolution: '16th'`, `judge: ['pitch', 'sustain']`):** 6 rows (`1, b3, 4, b5, 5, b7`), `bpm: 94`, `swing: 0.50`, `allowSustain: true`, `showBassOnsets: true` — verifies `1×4` beat tabs (`beat 1..4`), `350 ms` long-press 4-button duration popover, cross-page `→` / `←—` ties, and bass-onset ticks.
3. **2-bar worst-case call-and-response fixture (`resolution: '8th'`, `judge: ['pitch', 'sustain']`):** 6 rows (`1, b3, 4, 5, b7, 1'`), `bar1Context` + mid-bar Bar 2 chord change (`G -> Em`), `showBassOnsets: true`, 2-line prompt — verifies exact worst-case `360×800` / `411×816` vertical budget (`+14 px` / `+12 px` nominal slack), off-page `×`/`!` error badges, and 3-try reveal.

### unit & e2e verification
- **Unit tests (`tests/unit/`):**
  - `melodic_sequencer` deterministic grader (`pitch` vs. `pitch+sustain`), enharmonic MIDI equivalence (`C#4 === Db4`), monophonic overlap auto-trimming, 3-try reveal state machine, and all 7 `diagnosticTag` priority branches.
  - Compiler sanity checks (`compile-curriculum.ts`): `2 <= pitchRows <= 6`, strictly descending `C4–A5` bounds, `16th` `bpm <= 118` cap, non-overlapping note streams, `allowSustain: false` / `'sustain'` guard, `lockedRhythmSteps` set match, backing LIL enforcement, and `variation` transposition safety.
  - Scheduler helper tests: `8th -> 16th` step mapping, cross-page tie span segmentation, live ref mutation, mono `lead` voice steal timing (`tau = 3 ms`), and `VoiceBank.silenceActiveVoices(now)`.
- **Playwright specs (`tests/e2e/melodic-sequencer.spec.ts` — never editing CODEOWNERS-protected `tests/smoke/`):**
  - Run across both `pixel-11-pro` (`411×816`, DPR `2.625`) and `narrow-360` (`360×800`) projects, plus `#/dev/playground` (`302 px` inner card).
  - Assert `documentElement.scrollWidth <= window.innerWidth` AND `documentElement.scrollHeight <= window.innerHeight` on the worst-case 6-row 2-bar fixture in idle, retry-error, open-hint-overlay, open-duration-popover, and 3-try-reveal states.
  - Assert every visible `<button>` clears `>= 47.5 px` in height and width and `block-primary-cta` sits in the bottom third (`box.y >= 0.66 * viewportHeight`).
  - Verify single-tap monophonic placement/move/delete, `350 ms` long-press opens duration popover without native context menu and stays clamped inside viewport bounds on column 0 / column 3 / row 0 / row 5, cross-page tie markers render when holding step 3 (`2&`) for 2 steps, off-page error badges appear on unfocused tabs during retry, and 3 failed checks lock the grid, reveal `targetNotes`, and emit `{ passed: false, attempts: 3, diagnosticTag }`.

## appendix: example yaml payload

2-bar `bar1Context` call-and-response step in `E minor` (`Em -> G -> Em`) demonstrating mid-bar dynamic `chordToneHints: 'full'`, `allowSustain: true` (`judge: ['pitch', 'sustain']`), `showBassOnsets: true`, and LIL-verified backing chords:

```yaml
- id: ml-u4-call-response-close-tonic
  blockType: "melodic_sequencer"
  judge:
    - pitch
    - sustain
  hints:
    - "listen to bar 1's open ending on 5, then match how bar 2 answers over G into Em."
    - "beats 1-2 step down the highlighted G chord tones (b7, 5, b3) using bar 1's exact rhythm."
    - "on page beats 3-4, land home on 1 (e4) on beat 3 and long-press it to hold for 2 steps."
  props:
    prompt: "match the bar 2 response that echoes bar 1's rhythm and closes on tonic 1."
    keyContext:
      tonic: "E"
      mode: "minor"
    resolution: "8th"
    bpm: 96
    swing: 0
    leadVoice: "square_lead"
    backingLoop:
      kit: "808"
      keysVoice: "epiano"
      bar1:
        drums:
          kick:  "X...|..x.|X...|...."
          snare: "....|X...|....|X..."
          hat:   "x.x.|x.x.|x.x.|x.x."
        chords:
          - startStep: 0
            durationSteps: 16
            label: "Em"
            voicing: ["E3", "G3", "B3"]
        bass:
          - step: 0
            note: "E2"
            durationSteps: 6
          - step: 6
            note: "E2"
            durationSteps: 2
          - step: 8
            note: "E2"
            durationSteps: 4
      bar2:
        drums:
          kick:  "X...|..x.|X...|...."
          snare: "....|X...|....|X..."
          hat:   "x.x.|x.x.|x.x.|x.x."
        chords:
          - startStep: 0
            durationSteps: 8
            label: "G"
            voicing: ["D3", "G3", "B3"]
          - startStep: 8
            durationSteps: 8
            label: "Em"
            voicing: ["E3", "G3", "B3"]
        bass:
          - step: 0
            note: "G2"
            durationSteps: 6
          - step: 6
            note: "G2"
            durationSteps: 2
          - step: 8
            note: "E2"
            durationSteps: 6
    pitchRows:
      - note: "E5"
        degreeLabel: "1'"
        isTonic: true
      - note: "D5"
        degreeLabel: "b7"
      - note: "B4"
        degreeLabel: "5"
      - note: "A4"
        degreeLabel: "4"
      - note: "G4"
        degreeLabel: "b3"
      - note: "E4"
        degreeLabel: "1"
        isTonic: true
    bar1Context:
      - step: 0
        note: "E4"
        durationSteps: 1
      - step: 2
        note: "G4"
        durationSteps: 1
      - step: 3
        note: "A4"
        durationSteps: 1
      - step: 4
        note: "B4"
        durationSteps: 2
    targetNotes:
      - step: 0
        note: "D5"
        durationSteps: 1
      - step: 2
        note: "B4"
        durationSteps: 1
      - step: 3
        note: "G4"
        durationSteps: 1
      - step: 4
        note: "E4"
        durationSteps: 2
    bar2Starter: "empty"
    resolveDownbeat: true
    allowSustain: true
    chordToneHints: "full"
    showBassOnsets: true
    allowPlayTarget: true
    explanation: "bar 1 hangs open on 5 (b4), while bar 2 echoes the same rhythm down the G chord tones and holds tonic 1 (e4) on beat 3 to close the phrase."
```
