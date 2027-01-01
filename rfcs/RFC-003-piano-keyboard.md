# RFC-003: `piano_keyboard`

- **Status:** draft
- **Date:** 2026-12-31
- **Author:** curriculum-architect (phase 4)
- **Unblocks:** `keys-scales-and-ear` Units 1–5 (single-note tonic/degree/interval ear hunting + multi-key scale, pentatonic, and black-key tentpole builds) and `chords-and-progressions` Units 1–5 (multi-note triads, `sus2`/`sus4`, inversions, lazy-hand voice leading, `maj7`/`m7`/`7`/`add9`, compact shell and rootless voicings) — plus shared Wave 1 pitched contract primitives (`src/contract/pitch.ts`, `PitchedAudioSpecSchema`, `pitchedBus`) reused by `RFC-004` (`chord_loop_builder`) and `RFC-005` (`melodic_sequencer`).

## pedagogical problem

Existing blocks (`markdown_callout`, `multiple_choice`, `audio_ab_compare`, `step_sequencer_16`, `feel_matcher`) cover brief naming, categorical diagnosis, two-clip ear contrasts, and drum rhythm/feel construction, but none can train direct pitch-to-keyboard mapping, functional scale-degree hearing inside a key, non-C visual tentpole landmarks, or multi-note chord voicing and voice leading.

One unified `piano_keyboard` block solves both Course 2 and Course 3 with zero forked keyboard widgets, zero traditional sheet music (`VexFlow`), zero interactive fretboard widgets, zero real-time tap-timing grading, and zero open-ended rule DSLs:

1. **Functional ear hunting & tonal-center finding (`keys-scales-and-ear`, `selectionMode: 'single_note'`):** looping a short groove or `1.2–2.2 s` tonic drone (`1` or `1+5`), tapping candidate keys live to audition them directly against the tonal center, and locking tonic `1`, anchor `5`, quality switch `3`/`b3`, or tendency degrees (`4`, `b6`/`6`, `b7`/`7`) with octave-invariant `'pitch_class'` grading.
2. **Visual black-key tentpoles & parallel modal transforms (`keys-scales-and-ear`, `selectionMode: 'pitch_set'`):** tapping a non-C key's `1–3` black-key landmarks directly on the `2+3` island layout (`allowPlayTarget: false` for pure visual geometry—replacing verbal key-coordinate MCs banned by `PEDAGOGY_PLAYBOOK.md`) or transforming a pre-filled `starterNotes` scale by 1 finger (`b6 → 6` for Dorian, `7 → b7` for Mixolydian) while hearing `play mine` against `play target`.
3. **Chord quality, inversions & lazy-hand voice leading (`chords-and-progressions`, `selectionMode: 'pitch_set'`):** completing `1–5` `lockedNotes` shells with `3`/`b3`/`2`/`4`, building non-C triad visual shapes (`matchMode: 'pitch_class'`), targeting slash-bass inversions (`matchMode: 'pitch_class_with_bass'` + `lockedBassNote`), and moving smoothly from a ghosted `previousVoicing` (`C4–E4–G4` → `C4–F4–A4`, keeping `C4` glued) under strict `'exact_midi'` minimal-motion grading with `playPreviousThenMine` audition.

## portrait layout and touch ergonomics

### viewport shell, wide keyboard rail & `#/dev/playground` audit

Measured directly against `src/app/styles.css`, `src/app/App.tsx`, and `src/blocks/playground/PlaygroundView.tsx`:

- **Viewport & outer chrome:** `.app-shell` uses `min-height: var(--app-height)` (`100dvh`; `100svh` in standalone WebAPK per `crbug.com/463721080`) with `env(safe-area-inset-*)`. Outer lesson chrome is **`120 px`** nominal (`122 px` worst-case: `16 px` top pad + `48 px` `.lesson-topbar` + `16 px` gap + `8 px` `.lesson-progress-bar` + `16 px` gap + `16 px` bottom pad), leaving **`680 px`** inside `.lesson-body` at `360×800` (bottom at `y = 784 px`) and **`696 px`** at `411×816` (bottom at `y = 800 px`).
- **Why single-row `8–14` white keys fail on portrait phones:** standard `.lesson-body` width is `328 px` at `360 px` and `379 px` at `411 px`. Fitting `1.5–2` octaves (`12–14` white keys) in one horizontal row collapses white keys to `23–33 px` and black keys to `18–23 px`, violating `>= 48 px` targets by `35–45%`. Even `8` white keys (`C–C'`) drops to `43.0 px` at `360 px`.
- **Gesture-safe wide keyboard rail (`8 px` edge inset):** `.lesson-body` has no `overflow-x: hidden`. Setting `overflow-x: visible` on `.kb-shell` and applying `margin-inline: -8px; width: calc(100% + 16px)` solely to the keyboard tier container expands the keyboard canvas `8 px` into `.screen`'s `16 px` side padding on each edge—leaving an **`8 px` Android edge-back gesture inset** on left and right while strictly preserving `document.documentElement.scrollWidth <= window.innerWidth`:
  - **`360×800`:** `328 + 16 =` **`344 px`** keyboard rail → **`W = 49.14 px`** per white key (`344 / 7`).
  - **`411×816`:** `379 + 16 =` **`395 px`** keyboard rail → **`W = 56.43 px`** per white key (`395 / 7`).
- **`#/dev/playground` `302 px` inner card check:** in default `#/dev/playground` (without `?chrome=lesson`), `src/blocks/playground/PlaygroundView.tsx` wraps `<BlockRenderer>` in a `padding: 12px; border: 1px; maxWidth: '100%'; overflowX: 'hidden'` preview card, narrowing inner width to **`302 px`** (`302 / 7 = 43.1 px`, which collides with global `button { min-width: 48px }` in `src/app/styles.css` line 370!). Phase 5a fixes this cleanly in `PlaygroundView.tsx` (unprotected app file): switch `.playground-view` to `overflowX: 'visible'` (relying on `.app-shell` `overflow-x: hidden`) and give `piano_keyboard`'s preview stage `marginInline: -8px; width: calc(100% + 16px); maxWidth: 'none'; padding: 12px 8px; borderInline: 0; overflowX: 'visible'`. Its outer stage width becomes `344 px` (`395 px` @ `411`), its inner content box stays **`328 px`** (`379 px` @ `411`, identical to `.lesson-body`), and `.kb-manual-rail`'s `-8 px` bleed lands at exact **`344 px`** (`395 px` @ `411`, preserving the `8 px` gesture-safe inset on both sides with zero double-bleed and zero horizontal overflow). Transport buttons remain fluid down to `302 px` (`94 + 88 + 60 + 48 + 12 = 302 px`, `4 px` gaps) so even a narrow card never wraps.

### unified 7-white-key `C–B` tier (`1oct` and `2oct_stacked`)

Both modes share the exact same 7-white-key `C–B` octave geometry (`W = 49.14 px` @ `360 px`, `56.43 px` @ `411 px`), zero horizontal scroll, zero octave-page flipping, and unbroken `2+3` black-key visual islands:

1. **`range: '1oct'` (`12` keys: `C3–B3` or `C4–B4`):** single tier (`180 px` tall @ `360`, `184 px` @ `411`) for early `keys-scales-and-ear` Unit 1 C-anchored landmark and single-note drills.
2. **`range: '2oct_stacked'` (`24` keys: `C3–B4` or `C4–B5` — default for non-C keys, scales crossing `B → C`, and all chord/voicing drills):** dual-manual layout with **upper manual = higher octave (`C4–B4`)** stacked over **lower manual = lower octave (`C3–B3`)**, matching pitch-height intuition (up = higher), dual-manual organs, and `melodic_sequencer` rows. A read-only **`20 px` continuous 24-key linear minimap** directly above the manuals displays active/tonic/ghost notes left-to-right across the `B3 → C4` seam so linear keyboard spacing stays unmistakable while thumbs tap full-width `49–56 px` keys below.

### black-key geometry & `MIN_TOUCH_TARGET_PX = 47.5` smoke-test proof

Protected `tests/smoke/phase0.spec.ts` asserts `box.height >= 47.5` on every visible `button[data-testid]`, while `tests/e2e/*.spec.ts` (matching `feel-matcher.spec.ts`) asserts **both `box.width >= 47.5` and `box.height >= 47.5`** on every `button:visible`, and `src/app/styles.css` globally enforces `button { min-height: 48px; min-width: 48px }`.

A naive `0.66·W` (`32.4–37.2 px`) black-key `<button>` with `::before` hit-slop **fails** `button.boundingBox().width >= 47.5` because `getBoundingClientRect()` ignores pseudo-elements and conflicts with global `min-width: 48px`. Instead, `piano_keyboard` uses a **transparent `48 px` `<button>` hit-wrapper containing a centered `0.66·W` visual `.kb-key-cap`**:

- **Asymmetric real-piano black-key centers** (fraction of `W` across `[0, 7W]`):
  - 2-group: `C#/Db = 0.92·W`, `D#/Eb = 2.08·W` → spacing **`1.16·W`** (`57.00 px` @ `360`, `65.46 px` @ `411`).
  - 3-group: `F#/Gb = 3.90·W`, `G#/Ab = 5.00·W`, `A#/Bb = 6.10·W` → spacing **`1.10·W`** (`54.05 px` @ `360`, `62.07 px` @ `411`).
- **Exact button bounding boxes & non-overlap proof:**
  - Black-key `<button>` uses `width: 48px; min-width: 48px; background: transparent; border: 0; padding: 0; z-index: 2; display: flex; justify-content: center; align-items: stretch` centered on each asymmetric position (`left: calc(centerFrac * 100% / 7 - 24px)`).
  - Inside the `<button>`, `<span className="kb-key-cap" aria-hidden="true">` renders the raised obsidian key cap at **`0.66·W`** (`32.4 px` @ `360`, `37.2 px` @ `411`), leaving `21.7–24.6 px` visible white-key neck channels on `D`, `G`, `A` while giving `±7.8 px` (@ `360`) / `±5.4 px` (@ `411`) native horizontal hit-slop inside the `<button>`'s own `getBoundingClientRect()`.
  - **Minimum dead-zone clearance between neighboring `48 px` black-key `<button>`s:**
    - `F# ↔ G#` and `G# ↔ A#`: `54.05 - 48.0 =` **`6.05 px`** at `360 px`; `62.07 - 48.0 =` **`14.07 px`** at `411 px`.
    - `C# ↔ D#`: `57.00 - 48.0 =` **`9.00 px`** at `360 px`; `65.46 - 48.0 =` **`17.46 px`** at `411 px`.
    - Edge containment at `360 px`: `C#` left edge `45.21 - 24 = 21.21 px >= 0`; `A#` right edge `299.77 + 24 = 323.77 px <= 344 px`.
  - **Black-key height capped strictly `< 50%` of tier height (`48.5%`):**
    - `2oct_stacked`: **`66 px`** (`48.5%` of `136 px`) @ `360 px`; **`70 px`** (`48.6%` of `144 px`) @ `411 px`.
    - `1oct`: **`86 px`** (`47.8%` of `180 px`) @ `360 px`; **`88 px`** (`47.8%` of `184 px`) @ `411 px`.
    - **Dual payoff:** (1) every black-key `<button>` measures **`48.0 × 66 px` to `48.0 × 88 px`** (`>= 47.5 px` on BOTH axes!), AND (2) every white key's geometric center `(50%, 50%)` (`y = 68 px > 66 px` @ `360`, `y = 72 px > 70 px` @ `411`) lies **strictly below** the black keys, giving a **`49.1 × 70 px` (`360`) / `56.4 × 74 px` (`411`)** 100%-unobstructed lower thumb pad (`49.1 × 94 px` / `56.4 × 96 px` in `1oct`) and guaranteeing standard Playwright `locator.click()` on inner white keys (`D`, `G`, `A`) is never intercepted by flanking black keys!

### horizontal width budget (zero horizontal overflow)

| component | `360×800` lesson (`328 px` / `344 px` rail) | `360×800` playground (`328 px` / `344 px` stage) | `411×816` (`379 px` / `395 px` rail) | ergonomics / invariant |
| :--- | :--- | :--- | :--- | :--- |
| white keys (`7` per tier, `repeat(7, minmax(0, 1fr))`) | `49.14 × 136 px` (`180 px` in `1oct`) | `49.14 × 136 px` (`344 px` rail) | `56.43 × 144 px` (`184 px` in `1oct`) | `>= 48 px` width; unobstructed lower pad `>= 49.1 × 70 px` |
| black keys (`5` per tier, transparent `48 px` `<button>`) | `48.0 × 66 px` (`32.4 px` visual cap) | `48.0 × 66 px` (`32.4 px` visual cap) | `48.0 × 70 px` (`37.2 px` visual cap) | `>= 47.5 px` on both axes; `>= 6.05 px` inter-button gap |
| 24-key continuous linear minimap (`2oct_stacked`) | `344 × 20 px` (`24.6 px` white slot) | `344 × 20 px` | `395 × 20 px` (`28.2 px` white slot) | read-only `B3 → C4` visual bridge (`aria-hidden` + readout) |
| readout / counter bar (`pitch_set` + drone adds `48 px` `clear`) | `274 + 6 + 48 = 328 px` | `274 + 6 + 48 = 328 px` | `325 + 6 + 48 = 379 px` | single-line selected notes + `2 / 3 notes` counter |
| transport + hint row (`4` buttons: `▶ target` \| `▶ mine` \| `◉ drone`/`↺ clear` \| `! hint`) | `102 + 94 + 64 + 50 + 18 = 328 px` (`6 px` gaps) | `102 + 94 + 64 + 50 + 18 = 328 px` (`302 px`-safe) | `121 + 112 + 78 + 50 + 18 = 379 px` (`6 px` gaps) | `font-size: 0.8125rem` (`13 px`), `white-space: nowrap`, all `>= 48 × 48 px` |

*(When `allowPlayTarget: false`, `▶ target` is omitted and the remaining 2–3 buttons expand cleanly across `100%` width at `>= 96 px` each.)*

### vertical height budget (`2oct_stacked` worst case: 2-line prompt + `pitch_set` with both `drone` & `clear` + 2-line retry banner)

Slots 4–6 (`transport + feedback + block-primary-cta`) sit inside `.kb-bottom-stack` with `margin-top: auto; display: flex; flex-direction: column; gap: 8px`, pinning transport and primary CTA into the bottom third across both `1oct` and `2oct_stacked`:

| vertical slot inside `.lesson-body` (`8 px` flex gap) | `360×800` (`680 px` budget) | `411×816` (`696 px` budget) | notes & invariants |
| :--- | :---: | :---: | :--- |
| 1. prompt (`15 px`, `1.25` lh, max 2 lines) + context badge (`d minor · drone`) | `52 px` | `52 px` | read-only upper zone; hides key name if `showKeyBadge: false` |
| 2. 24-key linear minimap (`20 px`) + `4 px` gap + readout strip (`24 px` normal; `48 px` when `pitch_set` + `drone` hosts `clear`) | `48 px` (`72 px` max) | `48 px` (`72 px` max) | read-only (`1oct` omits minimap → `24 px`) |
| 3. `2oct_stacked` manuals (`2 × 136 px` + `10 px` rail gap @ `360`; `2 × 144 px` + `10 px` @ `411`) | `282 px` (`180 px` in `1oct`) | `298 px` (`184 px` in `1oct`) | `8 px` inset wide rail; upper `C4–B4` over lower `C3–B3` |
| 4–6. `.kb-bottom-stack` (`margin-top: auto`): transport (`48 px`) + `8 px` + feedback banner (`44 px` worst-case / `20 px` idle) + `8 px` + `block-primary-cta` (`52 px`) | `160 px` | `160 px` | hints open in a dismissible overlay over slots 1–2 (`>= 48 × 48 px` close `<button>`) so hints never overflow |
| 3 upper inter-slot gaps (`3 × 8 px`) | `24 px` | `24 px` | uniform flex rhythm |
| **subtotal inside `.lesson-body`** | **`566 px`** (`590 px` max) | **`582 px`** (`606 px` max) | **zero vertical overflow (`+90` to `+114 px` slack)** |
| **outer chrome (`src/app/styles.css`)** | **`120 px`** (`122 px` max) | **`120 px`** (`122 px` max) | `.screen` padding + `.lesson-topbar` + `.lesson-progress-bar` + gaps |
| **total page height** | **`686 px <= 800 px`** (`710 px` max) | **`702 px <= 816 px`** (`726 px` max) | **`+90 px` worst-case slack on both viewports** |
| **transport row top `y`** (bottom-stack anchored at `784` / `800 px`) | **`624 px`** (`78.0%` of `800`) | **`640 px`** (`78.4%` of `816`) | pinned in bottom third (`>= 533` / `>= 544 px`) |
| **`block-primary-cta` top `y`** | **`732 px`** (`91.5%` of `800`) | **`748 px`** (`91.7%` of `816`) | bottom-third thumb zone; passes smoke `y >= 0.5·H` |

### touch gestures, interaction modes & Android Chrome guards

- **`selectionMode: 'single_note'`:** tapping any key plays a `220 ms` `keys` one-shot (against active drone if toggled on) and moves the cyan selection directly to that key; tapping the already-selected key re-auditions without deselecting. Transport row is `[▶ target] [▶ mine] [◉ drone] [! hint]` (`clear` omitted).
- **`selectionMode: 'pitch_set'`:** tapping toggles a key ON/OFF (auditioning pitch on tap-on; soft `25 ms` damped tick on tap-off). Enforces `maxSelected` (when full, tapping an unselected key pulses the `3 / 3 notes` counter with amber warning rather than silently overwriting). `lockedNotes` render non-tappable with `🔒`, always sound in `play mine`, and survive `clear`. Transport row is `[▶ target] [▶ mine] [↺ clear] [! hint]` when `allowDroneToggle: false`, or `[▶ target] [▶ mine] [◉ drone] [! hint]` with a `48 × 48 px` `↺ clear` button on the right edge of the readout bar when `allowDroneToggle: true`.
- **Protected `tests/smoke/phase0.spec.ts` compatibility:** root wrapper carries `data-block-type="piano_keyboard"`, and `data-testid="block-primary-cta"` (`check` in `idle`/`retry`, `continue` in `passed`/`revealed`) stays **enabled** in `idle` and `retry` (grading the current selection on every tap, even if empty) so the protected smoke suite's 3-try reveal fallback advances `piano_keyboard` cleanly without hanging on a disabled CTA.
- **Mandatory Android Chrome touch guards** on `.kb-shell`, `.kb-manual-rail`, and every key `<button>`:
  - `onContextMenu={(e) => e.preventDefault()}`
  - `touch-action: manipulation`
  - `user-select: none; -webkit-user-select: none;`
  - `-webkit-touch-callout: none;`
  - `overscroll-behavior-y: contain;`
  - **Pointer-up drift guard (`<= 12 px`):** record `pointerdown` `(clientX, clientY)` and trigger pitch audition + selection commit on `pointerup` only when `hypot(dx, dy) <= 12` (zero accidental drags or scroll-swipe taps).

### colorblind-safe key state encoding (token-only CSS variables)

All styling uses `src/app/styles.css` theme tokens (never inline hex literals below `.celebration-overlay`) and pairs color with shape, border pattern, glyph, or luminance; all copy is lowercase. Because `--text` and `--surface-alt` invert between dark and light themes, Phase 5a adds four dedicated theme-aware keyboard cap tokens to both `:root, [data-theme='dark']` (`--kb-white-cap: #e2e8f0`, `--kb-white-ink: #0f172a`, `--kb-black-cap: #0b0f19`, `--kb-black-ink: #e2e8f0`) and `[data-theme='light']` (`--kb-white-cap: #ffffff`, `--kb-white-ink: #0f172a`, `--kb-black-cap: #1e293b`, `--kb-black-ink: #f8fafc`) so white keys always stay light and black keys always stay dark in both themes:

| key state | semantic token (`src/app/styles.css`) | visual pairing (shape / border / badge) |
| :--- | :--- | :--- |
| white key (idle) | `--kb-white-cap`, `--kb-white-ink`, `--border` edge | high luminance cap; subtle bottom-aligned label per `labelMode` |
| black key (idle) | `--kb-black-cap`, `--kb-black-ink`, `--border-strong` bevel | low luminance raised `0.66·W` cap (`z-index: 2`, `48.5%` height) |
| tonic landmark (`1`, unselected) | `--warn` (`#ffd13b`), `--warn-ink` | solid diamond **`◆`** badge + `3 px` bottom amber bar (`full`) or neutral center dot (`dot`) |
| `previousVoicing` ghost | `--muted` / `--border-strong` | `2 px dashed` slate outline + hollow **`○`** ring (switches to pinned cyan+ring when kept selected!) |
| locked anchor note | `--surface-elevated`, `--border-strong` | `2 px solid` muted border + **`🔒`** badge; non-tappable, sounds in `play mine` |
| active user selection | `--good` (`#00e5ff`), `--good-ink` (`#00131a`) | cyan cap fill + `--good-border-soft` inner glow + **`●`** dot (retains `◆` if tonic, adds `▼` if `highlightBassKey`) |
| correct match (pass / reveal) | `--good`, `--good-bg-solid` | `2 px solid` cyan border + **`✓`** corner badge |
| extra / wrong key (retry) | `--bad` (`#ff5c72`), `--bad-bg-solid` | `2 px solid` red border + bold **`×`** glyph + diagonal `45°` hatch stripes |
| missing target key (retry / reveal) | `--bad` on retry; `--warn` on 3-try reveal | **`2 px dashed`** outline + hollow dashed **`◌`** glyph + revealed degree/note badge |
| wrong octave / jump / mud (retry) | `--warn`, `--warn-bg-solid` | `2 px solid` amber border + **`!`** badge (`wrong octave`, `too low`, or `hand jumped`) |
| playhead / audition pulse | `--playhead-ring` (`#f8fafc`) | `2 px` bright outer glow ring toggled via DOM class outside React |

## props schema and sanity checks

### Part A: shared Wave 1 pitched contract primitives (`src/contract/pitch.ts`, `pattern.ts`, `blocks.ts`)

Defined once in Phase 5a and shared across `RFC-003` (`piano_keyboard`), `RFC-004` (`chord_loop_builder`), and `RFC-005` (`melodic_sequencer`):

```ts
// src/contract/pitch.ts
import { z } from 'zod';

export const MIN_MIDI = 36; // C2 — hard phone-speaker floor (bass only)
export const MAX_MIDI = 84; // C6 — hard phone-speaker treble ceiling

export const NOTE_NAME_REGEX = /^[A-G][#b]?[2-6]$/;

export const NoteNameSchema = z
  .string()
  .regex(NOTE_NAME_REGEX, 'Use SPN note names in C2..C6 (e.g. "C4", "Eb3", "F#4").')
  .refine((s) => {
    const midi = noteNameToMidi(s);
    return midi >= MIN_MIDI && midi <= MAX_MIDI;
  }, 'Pitch must fall within MIDI 36..84 (C2..C6).')
  .describe('Canonical SPN pitch string normalized to integer MIDI 36..84 for enharmonic-safe grading.');

export const PITCH_CLASS_NAMES = [
  'C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'A#', 'Bb', 'B',
] as const;

export const PitchClassNameSchema = z
  .enum(PITCH_CLASS_NAMES)
  .describe('Named pitch class (0..11) with explicit sharp/flat spelling.');

export const SCALE_MODES = [
  'major',
  'minor',
  'dorian',
  'mixolydian',
  'pentatonic_major',
  'pentatonic_minor',
] as const;

export const ScaleModeSchema = z
  .enum(SCALE_MODES)
  .describe('Core practical scale or mode governing enharmonic spelling and degree labels.');

export const KeyContextSchema = z
  .strictObject({
    tonic: PitchClassNameSchema.describe('Tonal center pitch class (e.g. "D", "Eb", "F#").'),
    mode: ScaleModeSchema.describe('Active scale or mode relative to tonic.'),
  })
  .describe('Explicit key/mode envelope used for deterministic enharmonic spelling, degree badges, and drones.');

export const SCALE_DEGREES = [
  '1', 'b2', '2', 'b3', '3', '4', '#4', 'b5', '5', 'b6', '6', 'b7', '7',
  "1'", "2'", "3'", "4'", "5'",
] as const;

export const ScaleDegreeSchema = z
  .enum(SCALE_DEGREES)
  .describe('Canonical 12-token relative-to-major scale degree vocabulary plus upper-octave badges.');

export const PitchedVoiceFamilySchema = z
  .enum(['bass', 'keys', 'pad', 'lead'])
  .describe('Shared 4-family pure Web Audio synth voices routed through pitchedBus.');

export const KeysTimbrePresetSchema = z
  .enum(['epiano', 'pluck', 'organ'])
  .describe('Pure-synth keys timbre preset (default epiano; rotated in Unit 2+ review pools).');

export const BackingKeysVoiceSchema = z
  .enum(['epiano', 'pluck', 'organ', 'pad'])
  .describe('Static chord-backing synth voice for RFC-004 chord_loop_builder and RFC-005 melodic_sequencer (adds pad alongside keys presets).');

export const LeadTimbrePresetSchema = z
  .enum(['square_lead', 'warm_saw'])
  .describe('Pure-synth lead timbre preset (default square_lead; rotated in Unit 2+ review pools).');

export const PitchedEventSchema = z
  .strictObject({
    voice: PitchedVoiceFamilySchema,
    step: z.number().int().min(0).max(63).describe('0-based 16th-note onset step within the clip.'),
    notes: z.array(NoteNameSchema).min(1).max(6).describe('1 note for mono bass/lead; 1-6 notes for poly keys/pad.'),
    durationSteps: z.number().int().min(1).max(32).default(4).describe('Gate duration in 16th-note steps.'),
    velocity: z.enum(['X', 'x', 'g']).default('x').describe('Dynamic tier reusing drum X/x/g vocabulary.'),
    strumMs: z.number().min(0).max(120).default(0).describe('Optional upward roll stagger in ms for chord unmasking.'),
  })
  .describe('Single pitched note or chord event inside a PitchedAudioSpec.');

export const TonalContextIntroSchema = z
  .discriminatedUnion('type', [
    z.strictObject({
      type: z.literal('drone'),
      tonicNote: NoteNameSchema.describe('Low tonic pad note (C3..B3) anchoring pitch height.'),
      includeFifth: z.boolean().default(false).describe('Layer soft P5 above tonicNote at -9 dB.'),
      durationSec: z.number().min(1.0).max(2.2).default(1.4).describe('Lead-in duration before probe enters.'),
    }),
    z.strictObject({
      type: z.literal('cadence'),
      chords: z.array(z.array(NoteNameSchema).min(2).max(5)).min(2).max(4).describe('Compact 1-5-1 or I-IV-V-I chords.'),
      introSec: z.number().min(1.4).max(2.2).default(1.8).describe('Total cadence lead-in duration plus 0.35 s breath.'),
    }),
  ])
  .describe('Compact 1.2-2.2 s tonal-center lead-in so scale degrees and intervals are never tested cold.');

export const PitchedAudioSpecSchema = z
  .strictObject({
    kind: z.literal('pitched'),
    keyContext: KeyContextSchema.optional(),
    bpm: z.number().min(40).max(220).default(100),
    swing: z.number().min(0).max(1).default(0),
    bars: z.union([z.literal(1), z.literal(2), z.literal(4)]).default(1),
    resolveDownbeat: z.boolean().default(false).describe('Play final tonic downbeat resolution when true.'),
    contextIntro: TonalContextIntroSchema.optional(),
    kit: DrumKitSchema.default('808'),
    drums: DrumPatternSchema.optional().describe('Optional locked Bar 1 drum groove.'),
    bar2Drums: DrumPatternSchema.optional().describe('Optional Bar 2 drum groove for 2-bar contrasts.'),
    keysVoice: KeysTimbrePresetSchema.default('epiano'),
    leadVoice: LeadTimbrePresetSchema.default('square_lead'),
    events: z.array(PitchedEventSchema).min(1).describe('Bar 1 (or multi-bar) pitched synth events.'),
    bar2Events: z.array(PitchedEventSchema).optional().describe('Optional Bar 2 contrast events for 2-bar A->B multiple_choice clips.'),
  })
  .describe('Self-contained pure-synth pitched + optional drum clip for callouts, multiple_choice, and audio_ab_compare.');

export const KeyboardPreviewSchema = z
  .strictObject({
    range: z.enum(['1oct', '2oct_stacked']).default('1oct'),
    baseOctave: z.union([z.literal(3), z.literal(4)]).default(4),
    keyContext: KeyContextSchema.optional(),
    highlightedNotes: z.array(NoteNameSchema).min(1).max(12),
    bassNote: NoteNameSchema.optional(),
    tonicHighlight: z.enum(['full', 'dot', 'none']).default('full'),
    labelMode: z.enum(['degrees', 'note_names', 'tonic_only', 'none']).default('note_names'),
  })
  .describe('Read-only compact keyboard visual strip for multiple_choice and markdown_callout (pitched twin of patternPreview).');
```

**Unified Wave 1 enum & union updates (`src/contract/blocks.ts` & `src/contract/pattern.ts`):**

- `AudioSpecSchema = z.union([PatternAudioSpecSchema, PitchedAudioSpecSchema])` replaces `PatternAudioSpecSchema` on `MarkdownCalloutPropsSchema.audioPreview`, `MultipleChoicePropsSchema.audio`, and `AudioClipSchema.audio` (100% backward-compatible with existing drum YAML because `PitchedAudioSpecSchema` is discriminated by `kind: 'pitched'`).
- `MultipleChoicePropsSchema` and `MarkdownCalloutPropsSchema` gain optional `keyboardPreview: KeyboardPreviewSchema.optional()`.
- `JudgeCriterionSchema` extends cleanly for all Wave 1 blocks:
  ```ts
  export const JudgeCriterionSchema = z
    .enum(['hits', 'velocity', 'swing', 'bpm', 'pitch', 'chord_slots', 'sustain'])
    .describe('Which musical dimensions grading checks on an interactive step.');
  ```
- `AudioAbFocusTagSchema` extends with Course 2 tags (plus Wave 1 slots detailed in `RFC-004` & `RFC-005`):
  ```ts
  export const AudioAbFocusTagSchema = z.enum([
    'hits', 'velocity', 'ghost_note', 'swing', 'tempo',
    // Course 2 (keys-scales-and-ear)
    'tonic', 'degree', 'mode', 'scale_tentpole',
    // Course 3 (chords-and-progressions — RFC-004)
    'chord_quality', 'inversion', 'voice_leading', 'extension', 'progression', 'bass_movement', 'register_mud',
    // Course 4 (melody-and-lead — RFC-005)
    'melody_space', 'chord_tone', 'spice_note', 'contour_cadence', 'register_pocket',
  ]);
  ```
- `VariationRangeSchema` (`src/contract/pattern.ts`) adds optional pitched review-pool variation bounds: `transposeSemitones?: [min, max]` (bounded `[-4, +5]`), `keys?: PitchClassName[]`, `keysVoices?: KeysTimbrePreset[]` (strictly `'epiano' | 'pluck' | 'organ'`, matching `PEDAGOGY_PLAYBOOK.md`; static `'pad'` beds use `BackingKeysVoiceSchema` and are never mixed into keys-timbre rotation), `leadVoices?: LeadTimbrePreset[]`, `octaveShift?: (0 | 1)[]`.

### Part B: `piano_keyboard` block schema (`src/contract/blocks.ts`)

```ts
export const KeyboardRangeSchema = z
  .enum(['1oct', '2oct_stacked'])
  .describe('7-white-key C-B tier: single octave (12 keys) or dual-manual stacked 2 octaves (24 keys + linear minimap).');

export const KeyboardSelectionModeSchema = z
  .enum(['single_note', 'pitch_set'])
  .describe('single_note moves selection on tap (ear/degree hunts); pitch_set toggles multi-note chords/scales.');

export const KeyboardMatchModeSchema = z
  .enum(['pitch_class', 'pitch_class_with_bass', 'exact_midi'])
  .describe('pitch_class = octave-agnostic; pitch_class_with_bass = pitch classes + lowest bass pc; exact_midi = exact octave/voicing.');

export const KeyboardPlaybackStyleSchema = z
  .enum(['arpeggio', 'block', 'arpeggio_then_block'])
  .describe('How multi-note selections play on play target / play mine (arpeggio_then_block unmasks phone-speaker chords).');

export const KeyboardBackingContextSchema = z
  .discriminatedUnion('type', [
    z.strictObject({ type: z.literal('none') }),
    z.strictObject({
      type: z.literal('drone'),
      tonicNote: NoteNameSchema.describe('Sustained pad tonic anchor (C3..B3).'),
      includeFifth: z.boolean().default(false),
      durationSec: z.number().min(1.0).max(2.2).default(1.4),
    }),
    z.strictObject({
      type: z.literal('cadence'),
      chords: z.array(z.array(NoteNameSchema).min(2).max(5)).min(2).max(4),
      introSec: z.number().min(1.4).max(2.2).default(1.8),
    }),
    z.strictObject({
      type: z.literal('groove'),
      bpm: z.number().min(60).max(160).default(100),
      swing: z.number().min(0).max(1).default(0),
      bars: z.union([z.literal(1), z.literal(2)]).default(2),
      kit: DrumKitSchema.default('808'),
      drums: DrumPatternSchema.optional(),
      events: z.array(PitchedEventSchema).min(1).describe('Locked bass/pad/keys groove loop behind ear-hunt drills.'),
    }),
  ])
  .describe('Tonal context establishing key/groove before and under play target / play mine.');

export const PianoKeyboardJudgeSchema = z
  .array(z.literal('pitch'))
  .min(1)
  .describe('Deterministic grading dimension for piano_keyboard.');

export const PianoKeyboardPropsSchema = z
  .strictObject({
    prompt: z.string().min(1).describe('Short lowercase instruction (<= 18 words, max 2 mobile lines).'),
    keyContext: KeyContextSchema.describe('Key/mode for enharmonic spelling, degree labels, and drone pitch.'),
    range: KeyboardRangeSchema.default('2oct_stacked'),
    baseOctave: z.union([z.literal(3), z.literal(4)]).default(3).describe('Lowest C octave (3 -> C3-B3/C3-B4; 4 -> C4-B4/C4-B5).'),
    selectionMode: KeyboardSelectionModeSchema,
    matchMode: KeyboardMatchModeSchema,
    playbackStyle: KeyboardPlaybackStyleSchema.default('arpeggio_then_block'),
    keysVoice: KeysTimbrePresetSchema.default('epiano'),
    targetNotes: z
      .array(NoteNameSchema)
      .min(1)
      .max(7)
      .describe('Canonical target SPN notes inside visible keyboard range (also used as visual 3-try reveal).'),
    starterNotes: z
      .array(NoteNameSchema)
      .max(7)
      .default([])
      .describe('Optional pre-toggled editable keys (e.g. Natural Minor before flipping b6 -> 6).'),
    lockedNotes: z
      .array(NoteNameSchema)
      .max(6)
      .default([])
      .describe('Optional non-editable anchor keys (e.g. 1 and 5 shell) included in play mine and grading.'),
    previousVoicing: z
      .array(NoteNameSchema)
      .min(2)
      .max(5)
      .optional()
      .describe('Optional read-only ghost chord overlay for lazy-hand voice-leading drills.'),
    playPreviousThenMine: z
      .boolean()
      .default(false)
      .describe('When previousVoicing is set, play previousVoicing (0.6 s) -> active/target chord (0.9 s).'),
    lockedBassNote: NoteNameSchema.optional().describe('Optional mono bass pitch (C2..G3) sounded underneath chords.'),
    maxSelected: z
      .number()
      .int()
      .min(1)
      .max(7)
      .optional()
      .describe('Optional cap on total active keys (including lockedNotes) in pitch_set mode.'),
    highlightBassKey: z
      .boolean()
      .default(false)
      .describe('Mark the lowest selected key with a ▼ bass indicator for inversion/slash drills.'),
    tonicHighlight: z.enum(['full', 'dot', 'none']).default('full'),
    labelMode: z.enum(['degrees', 'note_names', 'tonic_only', 'none']).default('degrees'),
    showKeyBadge: z.boolean().default(true).describe('False on blind ear-hunt steps so key name stays unspoiled.'),
    allowPlayTarget: z
      .boolean()
      .default(true)
      .describe('Show play target button (false for pure visual black-key tentpole geometry checks).'),
    allowDroneToggle: z
      .boolean()
      .default(false)
      .describe('Expose persistent ◉ drone audition toggle anchored to keyContext.tonic.'),
    backingContext: KeyboardBackingContextSchema.default({ type: 'none' }),
    visualLandmarkDrill: z
      .boolean()
      .default(false)
      .describe('True when testing named-key visual landmarks; forbids review-pool key transposition.'),
    explanation: z.string().min(1).describe('1-2 sentence lowercase explanation shown on pass or 3-try reveal.'),
  })
  .describe(
    'Teaches well: functional scale-degree/tonic ear hunting, visual black-key tentpoles, scale/mode builds, triads, inversions, and lazy-hand voice leading. Do not use for 4-bar chord progressions (use chord_loop_builder) or melodic rhythm grids (use melodic_sequencer).',
  );

export const PianoKeyboardStepSchema = z
  .object({
    ...StepCommonShape,
    blockType: z.literal('piano_keyboard'),
    judge: PianoKeyboardJudgeSchema.default(['pitch']),
    props: PianoKeyboardPropsSchema,
  })
  .describe('Graded portrait touch keyboard step shared across Courses 2 and 3.');
```

Also register `PianoKeyboardStepSchema` in `InteractiveStepSchema`, `StepSchema`, `BlockTypeSchema`, `BLOCK_CATALOG`, and `ReviewPoolItemSchema`.

### Part C: compiler sanity checks (`scripts/compile-curriculum.ts`)

1. **SPN → integer MIDI bounds, voice registers & step bounds:** normalize every SPN string via `noteNameToMidi()` into integer `36..84` (`C2..C6`). Enforce `lockedBassNote` in `36..55` (`C2–G3`; warn below `E2` `40`), `backingContext` `bass` events in `36..55`, `keys`/`pad` in `48..79`, `lead` in `60..81` (hard cap `84`). For `backingContext.groove.events` and `PitchedAudioSpec.events`, require `event.step < bars * 16` (and for `PitchedAudioSpec.bar2Events`, `event.step < 16`) so no event ever falls past the clip length.
2. **Visible keyboard window check:** compute visible MIDI window `[baseMidi, baseMidi + (range === '1oct' ? 11 : 23)]` where `baseMidi = (baseOctave + 1) * 12` (`48` for `C3`, `60` for `C4`). Reject any note in `targetNotes`, `starterNotes`, `lockedNotes`, or `previousVoicing` outside this span (or duplicate MIDI entries within any array).
3. **Mode, cardinality & non-pre-solved checks:**
   - `selectionMode === 'single_note'` requires `targetNotes.length === 1`, `lockedNotes.length === 0`, `previousVoicing === undefined`, `playPreviousThenMine === false`, and `matchMode !== 'pitch_class_with_bass'`.
   - `lockedNotes` must be a strict subset of `targetNotes` (under `matchMode`), disjoint from `starterNotes`; `maxSelected` (if set) must be `>= targetNotes.length`.
   - Initial active set (`lockedNotes ∪ starterNotes`) MUST NOT already satisfy `targetNotes` under `matchMode`.
   - `playPreviousThenMine === true` requires `previousVoicing` to be defined.
4. **Plomp-Levelt Lower Interval Limits (LILs):** whenever `selectionMode === 'pitch_set'` with `playbackStyle !== 'arpeggio'` (and on `previousVoicing`, `backingContext.cadence.chords`, and every polyphonic `PitchedAudioSpec` chord event unless tagged `register_mud_demo`), sort sounding chord MIDI ascending and verify every pairwise interval respects:
   - `m2` (`1` st): bottom note `>= 64` (`E4`)
   - `M2` (`2` st): bottom note `>= 60` (`C4`)
   - `m3` (`3` st): bottom note `>= 52` (`E3`) *(hard error `< 50` `D3`, warning `50–51`)*
   - `M3` (`4` st): bottom note `>= 50` (`D3`) *(hard error `< 48` `C3`, warning `48–49`)*
   - `P4` / tritone (`5–6` st): bottom note `>= 48` (`C3`)
   - When `lockedBassNote` is set, verify `min(voicingMidi) - lockedBassMidi >= 7` (`>= P5` clearance between mono bass and lowest chord tone).
5. **`previousVoicing` minimal-motion uniqueness check:** when `previousVoicing` is defined and `matchMode === 'exact_midi'`, enumerate every voicing of `targetNotes`'s pitch-class set inside the visible keyboard window (matching `targetNotes.length` and bass constraints if any) and compute `voiceDistance(prev, cand) = sum(|prev[i] - cand[i]|)` across sorted MIDI voices. Fail compile unless `targetNotes` achieves the **strictly unique minimum total semitone motion**—guaranteeing zero ambiguous voice-leading answers!
6. **Tonal-center framing guard:** whenever `selectionMode === 'single_note'` and `allowPlayTarget === true`, require `backingContext.type !== 'none'` (drone `>= 1.0 s`, cadence `1.4–2.2 s`, or groove) so no scale-degree ear probe is ever tested cold.
7. **Review-pool `variation` transposition & visual-landmark safety:**
   - Reject `variation.keys` or `variation.transposeSemitones` on any `piano_keyboard` item with `visualLandmarkDrill: true` or `allowPlayTarget: false` (never transpose named-key visual tentpole items!).
   - Bound `transposeSemitones` strictly within `[-4, +5]` and simulate every allowed transposition key/offset at compile time to prove all transposed notes stay inside the visible keyboard window, MIDI `36..84`, and Plomp-Levelt LILs.
8. **Shared `PitchedAudioSpec` checks:** verify `audio_ab_compare` pitched clips differ acoustically on their declared `focusTag` (`tonic`, `degree`, `mode`, `scale_tentpole`, etc.), verify comparative `multiple_choice` prompts backed by `PitchedAudioSpec` supply `bars: 2` with `bar2Events !== events`, and reject verbal key-coordinate MC options (e.g. `"3rd black key"`, `"key 6"`).

## grading modes and uniform result

- **Supported `judge` criteria:** strictly `['pitch']` (within unified Wave 1 `JudgeCriterionSchema`).
- **Deterministic matching over `userMidi = sortUnique(lockedMidi ∪ selectedMidi)` vs. `targetMidi = sortUnique(targetNotes)`:**
  - `'exact_midi'`: passes iff `userMidi.length === targetMidi.length && userMidi.every((m, i) => m === targetMidi[i])`.
  - `'pitch_class'`: passes iff `sortUnique(userMidi.map(pc))` equals `sortUnique(targetMidi.map(pc))` (and `userMidi.length === targetMidi.length` when `selectionMode === 'pitch_set'` to catch doubled-octave bloat).
  - `'pitch_class_with_bass'`: passes iff `'pitch_class'` passes AND `pc(userMidi[0]) === pc(targetMidi[0])`.
- **Deterministic `diagnosticTag` priority classifier on failure:**
  - *`selectionMode === 'single_note'` (empty check → `keyboard_no_selection`):*
    1. `keyboard_octave_mismatch` — `exact_midi` failed, `pc(user) === pc(target)`.
    2. `mistakes_fifth_for_tonic` — target degree is `1` and user degree is `5` in `keyContext`.
    3. `mistakes_fourth_for_fifth` — `(target, user)` is `(5, 4)` or `(4, 5)`.
    4. `confuses_major_and_minor_third` — `(target, user)` is `(3, b3)` or `(b3, 3)`.
    5. `confuses_leading_tone_and_flat_seventh` — `(target, user)` is `(7, b7)` or `(b7, 7)`.
    6. `confuses_dorian_with_natural_minor` — `keyContext.mode === 'dorian'`, target `6`, user `b6`.
    7. `confuses_mixolydian_with_major` — `keyContext.mode === 'mixolydian'`, target `b7`, user `7`.
    8. `keyboard_off_by_one_semitone` — chromatic distance `=== 1` semitone.
    9. `confuses_pitch_height_with_degree` — fallback single-note ear mismatch.
  - *`selectionMode === 'pitch_set'` (empty check → `keyboard_no_selection`):*
    1. `stacks_chord_in_bass_mud` — pitch-class set matches target, `exact_midi` failed with `min(userMidi) < 48` or an LIL violation.
    2. `jumps_to_root_position` — `previousVoicing` present, pitch-class set matches target, `exact_midi` failed with higher total voice-leading motion than `targetMidi`.
    3. `mistakes_bass_note_for_chord_root` — `pitch_class_with_bass` failed solely on lowest bass pitch class.
    4. `keyboard_octave_mismatch` — `exact_midi` failed with matching pitch-class set (no mud / no `previousVoicing` jump).
    5. `overcrowds_extension_voicing` — `userMidi.length > targetMidi.length` and user pitch classes are a superset of target pitch classes.
    6. `confuses_add9_with_sus2` — target has `{1, 2, 3/b3, 5}` relative to root and user played `{1, 2, 5}` omitting the third.
    7. `confuses_sus2_and_sus4` — `{1, 5}` match; `2` swapped with `4`.
    8. `confuses_sus_with_minor_or_major` — `{1, 5}` match; `{2|4}` swapped with `{b3|3}`.
    9. `confuses_major_and_minor_triad` — `{1, 5}` match; `3` swapped with `b3`.
    10. `confuses_maj7_with_dom7` — major triad `{1, 3, 5}` matches; `7` swapped with `b7`.
    11. `white_key_shape_bias` (when `playbackStyle !== 'arpeggio'`) or `treats_white_keys_as_only_key` (scales/tentpoles) — target contains `>= 1` black key and user selected exclusively white keys.
    12. `confuses_dorian_with_natural_minor` / `confuses_mixolydian_with_major` — scale build differs strictly by `b6 ↔ 6` or `7 ↔ b7`.
    13. `keyboard_pitch_set_mismatch` — deterministic catch-all.
- **Wrong-answer feedback shapes & 3-try reveal rule:**
  - Attempts 1–2 (`retry`): mark extra/wrong keys red solid `×` + `45°` hatch; in `pitch_set`, show missing target count in the banner (`1 missing, 1 extra`) on try 1 and dashed red `◌` outlines on try 2 (avoiding full spoiler on try 1); in `single_note`, give concise directional/functional copy (`off by 1 semitone — compare against play target`, `wrong octave — try higher`) without highlighting the exact target key.
  - Attempt 3 failed (`revealed`): lock all keys, display canonical `targetNotes` in `--good` cyan (`✓`) with missed keys ringed in `--warn` amber dashed `◌`, auto-play `play target` (when `allowPlayTarget: true`), show `explanation`, switch CTA to amber `continue`, and emit `{ passed: false, attempts: 3, diagnosticTag }`.
- **Uniform result:** `{ passed, attempts, diagnosticTag? }`.

## audio requirements

Phase 5a adds the shared **`pitchedBus`** and 4 pure-synth voice families inside `src/audio/` (reused verbatim by `RFC-004` and `RFC-005` using only existing `AudioContextLike` primitives):

- **Shared headroom bus (`src/audio/transport.ts`):** all pitched voices route through `pitchedBus` (`BiquadFilterNode` HPF `45 Hz`, `Q = 0.7` DC/sub guard → `GainNode(0.85)`) into existing `masterGain` (`MASTER_HEADROOM_GAIN = 0.62`) → `WaveShaperNode` (`tanh(1.25 * x)`). Effective pre-shaper gain is `0.527`, keeping simultaneous chords + bass + drums strictly below the IMD saturation knee (`|x| <= 0.45`).
- **4 pure-synth voice families (`src/audio/pitchedVoices.ts`, phone-speaker unmasked):**
  - **`bass` (mono, cap `1`, `E2–G3` / floor `C2` `36`):** `sawtooth` (`0.55`) + `triangle` (`0.45`) at `0 cents` → `tanh(1.4x)` (strong H2–H4 above `200 Hz` phone-speaker rolloff) → LP `Q = 1.6`, env `min(1600, max(650, 7·f0))` → `min(750, max(360, 3.5·f0))` (`90 ms`), ADSR `5 / 120 / 0.68 / 45 ms`, peak `0.36 * vel` (optional `-3 dB` / `45 ms` duck when `kick` shares a step).
  - **`keys` (poly, cap `8`, `C3–G5` / `48–79`):** presets `epiano` (default: `triangle 0.70 + sawtooth 0.22` at `0 cents` + `sine 2·f0 0.18` `55 ms` tine, bus HP `140 Hz`, per-voice LP `Q = 0.8` `min(3400, 6·f0)` → `min(1800, 3.2·f0)` over `180 ms`, ADSR `6 / 280 / 0.45 / 90 ms`), `pluck` (`D = 160 ms`, `S = 0.10`, tine `0.26`), and `organ` (`sine f0 0.60 + tri 2·f0 0.25 + sine 3·f0 0.12`, `S = 0.85`, LP `2000 Hz`).
  - **`pad` (poly, cap `6`, `C3–E5` / `48–76`):** `sawtooth (-5 cents, 0.50) + triangle (+5 cents, 0.50)` → bus HP `180 Hz` → dark LP `1200 Hz` (`Q = 0.6`), ADSR `80 / 150 / 0.85 / 220 ms`, sits `-6 to -9 dB` under `keys`/`lead` (`0.18 / N^0.55`).
  - **`lead` (mono, cap `1`, `C4–A5` / cap `C6` `84`):** presets `square_lead` (default: `square 0.50 + sawtooth 0.35`, `0 cents`, bus HP `220 Hz` → LP `Q = 1.4` `min(4200, 6.5·f0)` → `min(2600, 4.2·f0)` over `70 ms` → peaking `+2.5 dB` @ `2100 Hz` `Q = 1.2`, ADSR `5 / 90 / 0.72 / 55 ms`, peak `0.28 * vel`) and `warm_saw` (`sawtooth` only, LP `2200 Hz`, `10 ms` attack). Zero pitched energy above `4.2 kHz` so `hat`/`open_hat` (`>= 5.8 kHz`) stay 100% unmasked.
- **Polyphony scaling, anti-click & voice stealing:**
  - Simultaneous note scaling: `perNoteGain = baseGain / Math.pow(Math.max(1, N), 0.55)` (`1` note `1.00×`, `3` notes `0.55×`, `4` notes `0.47×`, `5` notes `0.41×`).
  - Anti-click envelopes: initialize `vca.gain.value = 0.0001` before `setValueAtTime(0.0001, t)`; every pitched voice uses `>= 5 ms` (`0.005 s`) linear attack; never read `.gain.value` during lookahead—always choke/steal via `cancelScheduledValues(t)` + `setTargetAtTime(0.0001, t, tau)` (`tau = 0.003 s` steal) and stop oscillators at `t + 5 * tau + 0.01`.
  - Global cap: **`<= 24` active pitched oscillators** across all families; poly steal priority = (1) oldest releasing voice, else (2) oldest active non-tonic-bass voice.
- **`piano_keyboard` playback & lifecycle choreography:**
  - Key tap: immediate `220 ms` `keys` one-shot (`ctx.currentTime + 0.005`) while optional persistent `◉ drone` (`pad` `1` or `1+5` at `-9 dB`) sustains smoothly underneath.
  - `play target` vs. `play mine` mutual exclusion re-anchored to `ctx.currentTime + 0.03`: plays `backingContext` (`drone` `1.2–2.2 s`, `cadence`, or `groove` loop via `100 ms` lookahead) then target/selected pitches per `playbackStyle` (`arpeggio` `160 ms` scale / `80 ms` chord stagger; `block` `1.0 s`; `arpeggio_then_block` `80 ms` roll → `0.20 s` breath → `1.0 s` sustain), or `previousVoicing` (`0.6 s`) → `0.08 s` → candidate/target (`0.9 s`) when `playPreviousThenMine: true`, layered over `lockedBassNote` if set.
  - Sounding keys pulse `.kb-key-sounding` (`--playhead-ring`) synced to `AudioContext.currentTime` outside React state.
  - Lifecycle: `AudioContext.resume()` on user tap, **`VoiceBank.silenceActiveVoices(now)`** chokes every ringing pitched voice (including live taps and persistent drones) on `stop()`, step change, unmount, `visibilitychange` hidden, or `AudioContext` `interrupted`, paired with Wake Lock release.

## dependencies

`none` — zero npm packages outside `.github/dependency-allowlist.json` and zero external audio samples.

## playground and verification plan

- **`#/dev/playground` fixtures (throwaway data):**
  1. `kb-ear-degree-1oct`: `1oct` (`C4–B4`), `single_note`, `matchMode: 'pitch_class'`, `allowDroneToggle: true`, `backingContext: { type: 'drone', tonicNote: 'C3' }`.
  2. `kb-scale-dorian-2oct`: `2oct_stacked` (`C3–B4`), `pitch_set`, `matchMode: 'exact_midi'`, `allowDroneToggle: true` (worst-case vertical height with `drone` in transport + `48 × 48 px` `clear` on readout bar).
  3. `kb-voice-leading-2oct`: `2oct_stacked` (`C3–B4`), `pitch_set`, `matchMode: 'exact_midi'`, `previousVoicing` ghosts, `playPreviousThenMine: true`, `lockedBassNote: 'F2'`, `playbackStyle: 'arpeggio_then_block'`.
  4. `kb-tentpole-visual`: `2oct_stacked` (`C3–B4`), `pitch_set`, `allowPlayTarget: false`, `labelMode: 'none'`, `tonicHighlight: 'none'`, `visualLandmarkDrill: true`.
- **Unit tests (`tests/unit/`):**
  - `pitch.test.ts`: SPN → MIDI normalization (`C2=36..C6=84`), enharmonic equivalence (`C#4 === Db4`), parent-major spelling without `##`/`bb`, Plomp-Levelt LIL validator.
  - `piano-keyboard-grading.test.ts`: all 3 `matchMode`s, every `diagnosticTag` priority branch, `previousVoicing` minimal-motion uniqueness compiler check, `visualLandmarkDrill` transposition rejection, and 3-try reveal state machine.
  - `pitched-synth.test.ts`: `N^-0.55` polyphony gain math, `>= 5 ms` attack ramp enforcement, `<= 24` oscillator ceiling + voice stealing, and `VoiceBank.silenceActiveVoices(now)` cleanup.
- **Playwright specs (`tests/e2e/piano-keyboard.spec.ts`):** run across both `pixel-11-pro` (`411×816`) and `narrow-360` (`360×800`) in `?chrome=lesson` and default `#/dev/playground`, asserting zero horizontal/vertical overflow, **every visible `<button>` (including all 10 black keys!) satisfies `box.width >= 47.5` AND `box.height >= 47.5`**, zero bounding-box overlap between neighboring black-key `<button>`s, unobstructed default `.click()` on inner white keys (`D`, `G`, `A`), bottom-third `block-primary-cta` (`y >= 0.667 * H`), `drone`/`clear` controls, `previousVoicing` pinned shared-tone state, and 3-try reveal emitting exact `{ passed, attempts, diagnosticTag }`.

## appendix: example yaml payload

### A. `keys-scales-and-ear` — `single_note` ear-degree drill (`pitch_class` over drone)

```yaml
- id: kse-u1-ear-minor-third-d
  blockType: "piano_keyboard"
  judge:
    - pitch
  hints:
    - "tap ◉ drone to hold d underneath, then compare play target against your key."
    - "listen for the dark, inward pull just 3 semitones above d."
    - "count 3 half steps up from the d landmark (skipping 2 keys between them)."
  props:
    prompt: "hear the target note over the d drone, then tap it on the keys."
    keyContext:
      tonic: "D"
      mode: "minor"
    range: "2oct_stacked"
    baseOctave: 3
    selectionMode: "single_note"
    matchMode: "pitch_class"
    playbackStyle: "arpeggio"
    keysVoice: "epiano"
    targetNotes:
      - "F4"
    tonicHighlight: "full"
    labelMode: "tonic_only"
    showKeyBadge: true
    allowPlayTarget: true
    allowDroneToggle: true
    backingContext:
      type: "drone"
      tonicNote: "D3"
      includeFifth: true
      durationSec: 1.4
    explanation: "f is the minor third (b3) in d minor—3 semitones above d, giving the hollow 1-5 shell its dark mood."
```

### B. `chords-and-progressions` — `pitch_set` lazy-hand voice-leading drill (`exact_midi`)

```yaml
- id: cp-u2-lazy-hand-c-to-f
  blockType: "piano_keyboard"
  judge:
    - pitch
  hints:
    - "look at the dashed ghost ring on c4—f major shares that exact note."
    - "keep c4 glued in place and slide e4 and g4 up by the smallest steps."
    - "e4 steps up 1 semitone to f4, and g4 steps up 2 semitones to a4."
  props:
    prompt: "move from the ghosted c triad to f major with minimal hand motion."
    keyContext:
      tonic: "C"
      mode: "major"
    range: "2oct_stacked"
    baseOctave: 3
    selectionMode: "pitch_set"
    matchMode: "exact_midi"
    playbackStyle: "arpeggio_then_block"
    keysVoice: "epiano"
    targetNotes:
      - "C4"
      - "F4"
      - "A4"
    previousVoicing:
      - "C4"
      - "E4"
      - "G4"
    playPreviousThenMine: true
    lockedBassNote: "F2"
    maxSelected: 3
    highlightBassKey: false
    tonicHighlight: "dot"
    labelMode: "note_names"
    showKeyBadge: true
    allowPlayTarget: true
    allowDroneToggle: false
    backingContext:
      type: "none"
    explanation: "keeping c4 pinned while stepping e4 -> f4 and g4 -> a4 lands cleanly on f major (2nd inversion) in just 3 total semitones."
```
