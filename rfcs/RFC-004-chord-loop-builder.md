# RFC-004: `chord_loop_builder`

- **Status:** draft
- **Date:** 2026-12-31
- **Author:** curriculum-architect (phase 4)
- **Unblocks:** `chords-and-progressions` Unit 2 Lesson 4 (`cp-u2-four-bar-harmonic-loops`) and Units 4–5 (2-bar modal vamps, 4-bar progressions, pedal points, borrowed lifts, turnarounds, and groove ear-decoding capstone)

## pedagogical problem

`piano_keyboard` (`RFC-003`) teaches **inside-one-chord geometry** (major/minor triads, `sus2`/`sus4`, 7ths, `add9`, shells) and **single chord-to-chord lazy-hand transitions** (`previousVoicing -> target`), while `audio_ab_compare` and `multiple_choice` handle passive discrimination and conceptual diagnosis. None of these blocks can teach **harmonic progression gravity across time**: hearing how a 2-bar modal vamp or 4-bar chord loop moves over a locked drum and bass groove, builds departure tension, and turns around cleanly into bar 1.

Concrete interactions existing blocks cannot deliver:
1. **4-bar harmonic gravity & ear-to-progression decoding (Unit 2 & Unit 5):** listening to a 4-bar groove (`play target`, e.g., `I–V–vi–IV` or `i–bVII–bVI–V7`), tapping individual bar slots (`bar 1`..`bar 4`) to spot-audition chords, placing labeled Roman-numeral chips (`I`, `IV`, `V`, `vi`, `bVII`, `iv`) into unlocked bars, and hearing the loop update live over locked drums and bass until `play mine` matches `play target`.
2. **2-bar modal vamps (Unit 4):** building compact 2-bar loops (`bars: 2`) such as Dorian `i7–IV` or Mixolydian `I–bVII` where a two-chord harmonic pendulum drives the whole groove without a `V -> I` cadence.
3. **Pedal points & slash-bass motion (Unit 2 & Unit 4):** hearing a static pedal bass (`pedalBassNote`, e.g., holding `1` across all 4 bars while upper triads shift `I -> IV/1 -> bVII/1 -> I`) or stepwise slash bass (`1 -> 7 -> 6`) without confusing a stationary/passing bass note for the chord's upper harmonic identity.
4. **Open vs. closed bar-4 turnarounds (Unit 4 & Unit 5):** contrasting a bar-4 turnaround that leans forward into bar 1 (`V`, `V7`, `bVII`, `iv`) against an early tonic landing (`I`/`i`) that stalls loop momentum—directly preparing the harmonic transitions needed for Wave 2 `loop-to-track-arrangement`.

Requiring learners to manually tap 12–16 individual notes on `piano_keyboard` to build a 4-bar loop would exhaust working memory on chord spelling instead of progression hearing. `chord_loop_builder` solves this with deterministic bar-slot selection, pre-voiced Plomp-Levelt-safe chord chips, zero drag-and-drop, zero open-ended reharmonization DSLs, and zero external dependencies.

## portrait layout and touch ergonomics

Measured against the exact `.screen` lesson chrome audited in `RFC-001` and `RFC-002` (`src/app/App.tsx`, `src/app/styles.css`): `.app-shell` uses `min-height: 100dvh` with `env(safe-area-inset-*)`; outer chrome is `16 px` top padding + `48 px` `.lesson-topbar` (`50 px` max) + `16 px` gap + `8 px` `.lesson-progress-bar` + `16 px` gap + `16 px` bottom padding = **`120 px`** nominal (`122 px` worst-case). That leaves **`680 px`** height inside `.lesson-body` at `360×800` (bottom at `y = 784 px`) and **`696 px`** at `411×816` (Pixel 11 Pro standalone WebAPK, DPR `2.625`, bottom at `y = 800 px`), with usable content widths of **`328 px`** (`360×800` lesson), **`302 px`** (`360×800` inside `#/dev/playground` `.card`), and **`379 px`** (`411×816` lesson).

`chord_loop_builder` renders a compact `.clb-shell` wrapper inside `.lesson-body` (`data-block-type="chord_loop_builder"`, `display: flex; flex-direction: column; gap: 8px; padding: 0; flex: 1 1 auto; min-height: 0; width: 100%; max-width: 100%; overflow-x: hidden`).

### horizontal width budget (zero horizontal overflow)

All interactive rows use fluid `minmax(0, 1fr)` tracks and compact single-line button typography (`font-size: 0.8125rem` / `13 px`, `padding: 0 8px`, `gap: 5px`, `white-space: nowrap`) so nothing wraps or overflows horizontally even at `#/dev/playground`'s `302 px` inner card width:

| component | `360×800` lesson (`328 px`) | `#/dev/playground` (`302 px`) | `411×816` (`379 px` usable) | touch target & layout rule |
| :--- | :---: | :---: | :---: | :--- |
| 4-bar slot strip (`bars: 4`, `1×4` grid: `6 px` gaps `< 400 px`, `8 px` gaps `>= 400 px`) | **`77.5 × 80 px`** (`3 × 6 px` gaps) | **`71.0 × 80 px`** (`3 × 6 px` gaps) | **`88.75 × 80 px`** (`3 × 8 px` gaps) | `>= 71.0 × 80 px` (`>= 48 px`); zero horizontal scroll |
| 2-bar slot strip (`bars: 2`, `1×2` grid, `8 px` gap) | **`160.0 × 80 px`** | **`147.0 × 80 px`** | **`185.5 × 80 px`** | used for Unit 4 modal 2-chord vamps |
| compact bass-contour + bar-playhead strip (`repeat(bars, minmax(0, 1fr))`) | `328 × 44 px` | `302 × 44 px` | `379 × 44 px` | read-only column-aligned visual strip (zero extra buttons) |
| chord palette (`2×3`, `5–6` chips, `8 px` gaps) | **`104.0 × 56 px`** (`2 × 8 px` gaps) | **`95.3 × 56 px`** (`2 × 8 px` gaps; `>= 95 px`) | **`121.0 × 56 px`** (`2 × 8 px` gaps) | `>= 95 × 56 px` (`>= 48 px`); 2 compact lines (`shape + roman` / optional `chordName`) |
| chord palette (`2×2`, `4` chips, `8 px` gap) | **`160.0 × 56 px`** | **`147.0 × 56 px`** | **`185.5 × 56 px`** | `3`-chip palettes use `1×3` at the `2×3` column widths |
| transport + hint row (`minmax(0, 1fr) minmax(0, 1fr) minmax(54px, auto)`, `2 × 6 px` gaps) | `131 + 131 + 54 + 12 = 328 px` | `118 + 118 + 54 + 12 = 302 px` | `156.5 + 156.5 + 54 + 12 = 379 px` | `play target` \| `play mine` \| `! hint` (`>= 54 × 48 px`, single-line; omits `play target` when `allowPlayTarget: false`) |

### vertical height budget (worst case: `bars: 4` + 6-chip `2×3` palette + 2-line prompt + 2-line retry/reveal banner)

Slots 5–7 live inside `.clb-bottom-stack` (`margin-top: auto; display: flex; flex-direction: column; gap: 8px; padding: 0`) so transport controls and `block-primary-cta` stay pinned in the bottom third across both `bars: 2` and `bars: 4`, and across 3-, 4-, and 6-chip palettes:

| vertical slot inside `.lesson-body` (`8 px` flex gap) | `360×800` (`680 px` budget) | `411×816` (`696 px` budget) | ergonomics & invariant check |
| :--- | :---: | :---: | :--- |
| 1. prompt (`14–15 px`, max 2 lines = `34 px`) + `4 px` gap + context pills (`18 px`: `a minor · 104 bpm · straight`) | `56 px` | `56 px` | read-only upper zone |
| 2. 4-bar slot strip (`1×4` or `1×2` grid) | `80 px` | `80 px` | `71.0–88.75 × 80 px` (`>= 48 px`) |
| 3. compact read-only bass-contour + bar-playhead strip | `44 px` | `44 px` | `4 px` playhead bar + `36 px` bass-degree rail (`1 → b7 → b6 → 5` or `?` blind mode) |
| 4. chord palette (`2×3`: `2 × 56 px` + `8 px` row gap; `56 px` for `1×3`) | `120 px` | `120 px` | `95.3–121.0 × 56 px` (`>= 48 px`) |
| 4 upper inter-slot gaps (`4 × 8 px`: 1→2, 2→3, 3→4, 4→bottom-stack) | `32 px` | `32 px` | uniform flex rhythm |
| 5–7. `.clb-bottom-stack` (`margin-top: auto`): transport + hint (`48 px`) + `8 px` gap + status/retry banner (`44 px` worst-case / `20 px` idle) + `8 px` gap + `block-primary-cta` (`52 px`) | `160 px` | `160 px` | hints open in a dismissible overlay over slots 1–3 with a `>= 48 × 48 px` dismiss `<button>` so opening hints never causes vertical scroll |
| **subtotal inside `.lesson-body`** | **`492 px`** | **`492 px`** | **zero vertical overflow** |
| **outer chrome (`src/app/styles.css`)** | **`120 px`** (`122 px` max) | **`120 px`** (`122 px` max) | `.screen` padding + `.lesson-topbar` + `.lesson-progress-bar` + gaps |
| **total page height** | **`612 px <= 800 px`** | **`612 px <= 816 px`** | **`+188 px` slack (`360×800`), `+204 px` slack (`411×816`)** |
| **transport row top `y`** (bottom-pinned at `784` / `800 px`) | **`624 px`** (`78.0%` of `800`; `648 px` idle) | **`640 px`** (`78.4%` of `816`; `664 px` idle) | bottom-third thumb zone (`>= 533` / `>= 544 px`) |
| **`block-primary-cta` top `y`** | **`732 px`** (`91.5%` of `800`) | **`748 px`** (`91.7%` of `816`) | bottom-third thumb zone; passes smoke `y >= 0.5 * H` (`400` / `408 px`) |

### thumb reach, tap-slot + tap-chip interaction & Android Chrome guards

- **Zero drag-and-drop & zero long-press:** every interaction is a single crisp tap:
  1. **Tap a bar slot (`bar 1`..`bar 4`):** if unlocked, moves active focus to that bar (cyan focus ring + underline) and—if already filled—immediately auditions that single bar's chord (`~0.5 s` one-shot) so the learner can spot-check any bar without waiting 8–10 seconds for the whole loop. Tapping a **locked** slot (`lockedSlots`) keeps focus on the current editable slot and auditions the locked chord (`~0.5 s`) so the anchor bar is always hearable on demand.
  2. **Tap a palette chip:** writes that chip into the focused unlocked slot and immediately auditions it (or swaps it live into the running `play mine` loop ref with zero transport restart). **Smart auto-advance:** focus advances to the next *empty* unlocked slot (left-to-right); once all unlocked slots are filled, focus stays on the selected bar so the learner can audition alternative chords in-place without overwriting neighboring bars.
- **Minimum touch target & smoke compatibility (`tests/smoke/phase0.spec.ts`):**
  - Every visible `<button>` with a `data-testid` (bar slots `>= 71×80 px`, palette chips `>= 95×56 px`, transport buttons `>= 118×48 px`, hint & hint-dismiss buttons `>= 54×48 px`, `block-primary-cta` `52 px` tall) clears `MIN_TOUCH_TARGET_PX = 47.5` in both height and width.
  - `data-testid="block-primary-cta"` (`check` in `idle`/`retry`, `continue` in `passed`/`revealed`) stays **enabled** in `idle` and `retry` (grading the current slots—including empty slots as `chord_slot_empty`—on every tap) so the protected smoke suite's 3-try reveal fallback advances `chord_loop_builder` cleanly without hanging on a disabled button.
- **Mandatory Android Chrome touch guards** on `.clb-shell`, slot strip, palette grid, and every `<button>`:
  - `onContextMenu={(e) => e.preventDefault()}`
  - `touch-action: manipulation;`
  - `user-select: none; -webkit-user-select: none;`
  - `-webkit-touch-callout: none;`
  - `overscroll-behavior-y: contain;` on `.clb-shell`.

### colorblind-safe states (token-only CSS variables)

All styling uses `src/app/styles.css` semantic tokens (never raw hex literals below `.celebration-overlay`; never red vs. green alone; all copy lowercase) and pairs color with distinct micro-shapes, border patterns, and glyphs:

**Chord quality micro-shapes (shown on every palette chip and filled bar slot):**
- `major` → solid dot **`●`**
- `minor` → hollow ring **`○`**
- `seventh_ext` (`maj7`, `m7`, `7`, `add9`) → solid diamond **`◆`**
- `slash_pedal` (`V/7`, `IV/1`, `bVII/1`) → split square **`⧄`**
- `sus_power` (`sus2`, `sus4`, `5` power shell) → hollow triangle **`△`**

| slot / UI state | `src/app/styles.css` tokens | paired shape, border & badge |
| :--- | :--- | :--- |
| **empty unlocked slot (unfocused)** | `--surface`, `--border-strong`, `--muted` | `2 px dashed` neutral border + `bar N` label + `—` |
| **focused editable slot** | `--good-bg`, `--good`, `--text` | `2 px solid` cyan ring + `3 px` bottom cyan focus bar |
| **locked anchor slot** | `--surface-elevated`, `--border-strong`, `--text-muted` | `2 px solid` muted border + **`🔒`** corner badge (auditionable, read-only) |
| **filled slot (editing)** | `--surface-elevated`, `--border-strong`, `--text` | quality micro-shape (`● ○ ◆ ⧄ △`) + bold `romanLabel` + optional muted `chordName` |
| **correct match (pass / retry)** | `--good-bg-solid`, `--good`, `--good-text-soft` | `2 px solid` cyan border + **`✓`** corner badge |
| **wrong chord in slot (retry)** | `--bad-bg-solid`, `--bad`, `--bad-text-soft` | `2 px solid` red border + bold **`×`** corner badge + `45°` diagonal hatch |
| **empty slot on check (retry)** | `--bad-bg`, `--bad`, `--bad-text-soft` | **`2 px dashed`** red border + hollow dashed **`◌`** glyph + `empty` micro-label |
| **3-try revealed correction** | `--warn-bg-solid`, `--warn`, `--warn-text-soft` | `2 px solid` amber border + **`!`** corner badge + canonical target chip label |
| **active bar playhead** | `--playhead-ring` | `2 px` bright white outer glow ring toggled via DOM class outside React |

## props schema and sanity checks

### shared Wave 1 contract alignment (`src/contract/pitch.ts` & `src/contract/blocks.ts`)

`RFC-004` builds directly on the shared Wave 1 pitched primitives introduced with `RFC-003` (`piano_keyboard`) and reused by `RFC-005` (`melodic_sequencer`):
- **`NoteNameSchema` (`src/contract/pitch.ts`):** SPN regex `/^[A-G][#b]?[2-6]$/`, normalized deterministically to integer MIDI `36..84` (`C2..C6`) via `noteNameToMidi()` so enharmonic spellings (`C#4` vs. `Db4`) never diverge.
- **`KeyContextSchema`, `ScaleDegreeSchema`, `KeysTimbrePresetSchema`, & `BackingKeysVoiceSchema` (`src/contract/pitch.ts`):** shared key/mode envelope (`major | minor | dorian | mixolydian | pentatonic_major | pentatonic_minor`), canonical 12-token scale degrees (`1..7` + `1'..5'`), `KeysTimbrePresetSchema` (`epiano | pluck | organ`, used for review-pool `variation.keysVoices`), and `BackingKeysVoiceSchema` (`epiano | pluck | organ | pad`, used for static `props.keysVoice`).
- **`PitchedAudioSpecSchema`:** shared by `markdown_callout`, `multiple_choice`, and `audio_ab_compare` for Course 3 sound-before-symbol listening drills.
- **`JudgeCriterionSchema` (`src/contract/blocks.ts`):** extended across Wave 1 to `z.enum(['hits', 'velocity', 'swing', 'bpm', 'pitch', 'chord_slots', 'sustain'])`; `chord_loop_builder` uses `judge: ['chord_slots']`.
- **`AudioAbFocusTagSchema` (`src/contract/blocks.ts`):** extended with Course 3's 7 harmonic contrast tags: `'chord_quality' | 'inversion' | 'voice_leading' | 'extension' | 'progression' | 'bass_movement' | 'register_mud'` (alongside existing drum tags and Course 2/4 pitched tags).

### block schema in `src/contract/blocks.ts`

```ts
export const CHORD_QUALITY_SHAPES = [
  'major',
  'minor',
  'seventh_ext',
  'slash_pedal',
  'sus_power',
] as const;

export const ChordQualityShapeSchema = z
  .enum(CHORD_QUALITY_SHAPES)
  .describe(
    'Colorblind-safe quality micro-shape: major=●, minor=○, seventh_ext=◆, slash_pedal=⧄, sus_power=△.',
  );

export const CHORD_QUALITY_GLYPHS: Record<z.infer<typeof ChordQualityShapeSchema>, string> = {
  major: '●',
  minor: '○',
  seventh_ext: '◆',
  slash_pedal: '⧄',
  sus_power: '△',
};

export const ChipIdSchema = z
  .string()
  .regex(/^[a-z0-9][a-z0-9-_]{0,31}$/, 'Chip IDs must be 1-32 lowercase alphanumeric/hyphen/underscore chars.')
  .describe('Local palette chip identifier allowing 1-char Roman IDs such as "i" or "v".');

export const ChordPaletteChipSchema = z
  .strictObject({
    id: ChipIdSchema.describe('Unique chip identifier within this step palette (e.g. "i", "bvii", "v-slash-7").'),
    romanLabel: z
      .string()
      .min(1)
      .max(10)
      .describe('Scale-degree Roman numeral label shown on the chip and bar slot (e.g. "I", "vi", "V7", "V/7").'),
    chordName: z
      .string()
      .min(1)
      .max(12)
      .optional()
      .describe('Optional concert chord name shown when showNoteNames is true (e.g. "C", "Am", "G7", "G/B").'),
    qualityShape: ChordQualityShapeSchema,
    bassNote: NoteNameSchema.describe(
      'Canonical SPN bass pitch for this chip in E2-G3 (MIDI 40-55), overridden only when pedalBassNote is set.',
    ),
    voicing: z
      .array(NoteNameSchema)
      .min(2)
      .max(5)
      .describe(
        'Pre-voiced mid-register chord tones in C3-G5 (MIDI 48-79) passing Plomp-Levelt LILs (2 notes for power shells, 3-5 for triads/extensions).',
      ),
    bassDegreeLabel: ScaleDegreeSchema.describe(
      'Canonical scale-degree token rendered on the read-only bass-contour strip and checked by diagnostics (e.g. "1", "5", "b7", "7").',
    ),
  })
  .describe('Single tappable harmonic chip in the chord_loop_builder palette.');

export const ChordLoopBuilderJudgeSchema = z
  .array(z.enum(['chord_slots']))
  .min(1)
  .describe('Deterministic grading dimension for chord_loop_builder (exact bar-slot matching).');

export const ChordLoopBuilderPropsSchema = z
  .strictObject({
    prompt: z
      .string()
      .min(1)
      .describe('Short lowercase instruction (<= 18 words, max 2 mobile lines).'),
    keyContext: KeyContextSchema.describe('Home tonic and mode grounding Roman labels and diagnostic checks.'),
    bars: z
      .union([z.literal(2), z.literal(4)])
      .default(4)
      .describe('Number of harmonic bars in the loop (2 for modal vamps; 4 for standard progressions).'),
    bpm: z
      .number()
      .min(55)
      .max(180)
      .describe('Locked loop tempo in BPM (displayed read-only in the top context pill).'),
    swing: z
      .number()
      .min(0)
      .max(1)
      .default(0)
      .describe('Locked 16th-note swing amount 0-1 applied to the drum and bass groove.'),
    kit: DrumKitSchema.default('808'),
    drumGroove: DrumPatternSchema.describe(
      'Locked 1-bar 16-step drum groove (1-4 tracks) looped across all bars underneath bass and chords.',
    ),
    keysVoice: BackingKeysVoiceSchema.default('epiano').describe(
      'Static harmonic comping voice imported from src/contract/pitch.ts (epiano | pluck | organ | pad).',
    ),
    pedalBassNote: NoteNameSchema.optional().describe(
      'Optional static pedal bass pitch in E2-G3 (MIDI 40-55) held across all bars while upper chord voicings shift.',
    ),
    palette: z
      .array(ChordPaletteChipSchema)
      .min(3)
      .max(6)
      .describe('3 to 6 distinct tappable chord chips rendered in a 1x3, 2x2, or 2x3 portrait grid.'),
    targetSlots: z
      .array(ChipIdSchema)
      .min(2)
      .max(4)
      .describe('Canonical target chip IDs for each bar (length must equal bars).'),
    starterSlots: z
      .array(ChipIdSchema.nullable())
      .min(2)
      .max(4)
      .optional()
      .describe('Optional initial bar assignments (null = starts empty; length must equal bars).'),
    lockedSlots: z
      .array(z.number().int().min(0).max(3))
      .max(3)
      .default([])
      .describe('0-based bar indices locked read-only as harmonic anchors (must leave >= 1 slot editable).'),
    showNoteNames: z
      .boolean()
      .default(true)
      .describe('Display concert chordName alongside romanLabel (fades to false in U4-U5 degree transfer).'),
    showBassContour: z
      .boolean()
      .default(true)
      .describe('Show bass-degree tokens on the 44 px bass-contour strip (false hides degrees as "?" for blind ear drills).'),
    allowPlayTarget: z
      .boolean()
      .default(true)
      .describe('Show "play target" for ear-matching drills (false requires unambiguous functional prompt and locked context).'),
    explanation: z
      .string()
      .min(1)
      .describe('1-2 sentence lowercase explanation shown on pass or 3-try reveal.'),
  })
  .describe(
    'Teaches well: 2-bar modal vamps, 4-bar harmonic progression gravity, pedal points, borrowed lifts, and open vs closed turnarounds over a locked drum+bass groove. Do not use for individual chord voicing or finger-motion construction (use piano_keyboard).',
  );

export const ChordLoopBuilderStepSchema = z
  .object({
    ...StepCommonShape,
    blockType: z.literal('chord_loop_builder'),
    judge: ChordLoopBuilderJudgeSchema.default(['chord_slots']),
    props: ChordLoopBuilderPropsSchema,
  })
  .describe('Graded 2-bar or 4-bar harmonic progression builder step.');
```

Register `ChordLoopBuilderStepSchema` in `InteractiveStepSchema`, `StepSchema`, `BlockTypeSchema`, `BLOCK_CATALOG`, and `ReviewPoolItemSchema`.

### compiler sanity checks (`scripts/compile-curriculum.ts`)

1. **Slot array lengths match `bars`:** `targetSlots.length === bars`; if `starterSlots` is present, `starterSlots.length === bars`.
2. **Palette ID uniqueness & referential integrity:** every `chip.id` in `palette` is unique; every ID in `targetSlots` and every non-null ID in `starterSlots` exists in `palette`. When `showNoteNames === true`, every chip in `palette` must define a non-empty `chordName`.
3. **Locked-slot & non-pre-solved invariant:** every index in `lockedSlots` is unique and `< bars`; `lockedSlots.length <= bars - 1` (at least `1` editable bar remains); if `starterSlots` is set and non-null at a locked index `i`, `starterSlots[i] === targetSlots[i]`; resolved initial slots (locked indices filled from `targetSlots`, unlocked indices from `starterSlots ?? null`) must **not** equal `targetSlots`.
4. **Voicing register & Plomp-Levelt LILs:** normalize every `chip.voicing` note via `noteNameToMidi()` and sort ascending:
   - No duplicate MIDI pitches inside a voicing; every pitch satisfies **`48 <= midi <= 79`** (`C3..G5`).
   - Every pitch pair `(low, high)` within an octave (`1 <= high - low <= 11`) must obey Plomp-Levelt LIL floors:
     - `m2` (`1` st): `low >= 64` (`E4`)
     - `M2` (`2` st): `low >= 60` (`C4`)
     - `m3` (`3` st): `low >= 52` (`E3`)
     - `M3` (`4` st): `low >= 50` (`D3`)
     - `P4` / tritone (`5–6` st): `low >= 48` (`C3`)
5. **Bass register & `>= P5` bass-to-voicing clearance:**
   - Every `chip.bassNote` and optional `pedalBassNote` must satisfy **`40 <= midi <= 55`** (`E2..G3`).
   - Effective bass pitch (`pedalBassNote ?? chip.bassNote`) must satisfy **`min(voicingMidi) - effectiveBassMidi >= 7`** (`>= P5`) deterministically so bass harmonics never collide with lower chord tones or 3rds on phone speakers (every Appendix chip passes: `12, 12, 16, 16, 7, 7` semitones).
6. **Audible chip distinctness & unmasked drum groove:**
   - Every chip in `palette` must have a unique audible `(effectiveBassMidi, sortedVoicingMidi)` tuple (no duplicate or silent chips; when `pedalBassNote` is set, every chip must have a distinct `voicing` so pedal-point choices sound clearly different).
   - `drumGroove` must pass `DrumPatternSchema`, contain at least one audible hit, and never place `open_hat` and `hat` on the exact same 16th-step index.
7. **`allowPlayTarget: false` functional unambiguity guardrail:**
   - When `allowPlayTarget === false`, require `lockedSlots.length >= Math.max(1, bars - 2)` (at least bar 1 locked in 2-bar mode; at least 2 bars locked in 4-bar mode, or bars `0..bars-2` locked for a turnaround prompt) so the prompt + locked harmonic context uniquely determines one canonical chip per unlocked bar without ear-reference playback.
8. **Review-pool `variation` bounds (`pools/<conceptId>.yaml`):**
   - `variation.bpm`: capped within `±10%` of base `bpm` inside `[55, 180]`.
   - `variation.keysVoices`: strictly `KeysTimbrePresetSchema` (`['epiano', 'pluck', 'organ']`, matching `RFC-003` `VariationRangeSchema` and `PEDAGOGY_PLAYBOOK.md`; steps authoring static `keysVoice: 'pad'` omit `variation.keysVoices` so pad washes are not rotated into percussive keys).
   - `variation.transposeSemitones` / `variation.keys`: compiler simulates every candidate transposition (within `[-4, +5]` semitones, wrapping `bassNote`/`pedalBassNote` by `±12` to stay in `E2–G3` and `voicing` by `±12` to stay in `C3–G5`), rejecting the pool item if **any** allowed key violates Plomp-Levelt LILs, register bounds (`40..55` bass, `48..79` voicing), or `min(voicingMidi) - effectiveBassMidi >= 7`. Also reject transposition when `showNoteNames: true` and `prompt` names a specific concert key or chord letter.

## grading modes and uniform result

- **Supported `judge` criterion:** `['chord_slots']`.
- **Deterministic exact slot grading:** `passed` is `true` iff `userSlots[i] === targetSlots[i]` for every bar `i` in `0..bars - 1`.
- **Wrong-answer feedback visuals:**
  - Exact match in slot `i`: cyan `--good` `2 px solid` border + `✓`.
  - Wrong chip in slot `i`: red `--bad` `2 px solid` border + `×` + `45°` diagonal hatch.
  - Empty slot `i` (`null`): red `--bad` `2 px dashed` border + hollow dashed `◌` glyph.
- **Deterministic `diagnosticTag` priority classifier on failure** (evaluated strictly in order from highest-value harmonic misconception to generic fallback):
  1. `closes_turnaround_early_on_tonic` — final bar (`bars - 1`) is filled and wrong, the user's final-bar chip is a non-slash tonic chord (`bassMidi % 12 === tonicPc` and `qualityShape !== 'slash_pedal'`, e.g., `I` / `i` / `Imaj7`), and the target final-bar chip is a non-tonic turnaround chord. Retry cue: `× bar ${bars} lands home early — try an open turnaround`.
  2. `mistakes_bass_note_for_chord_root` — `pedalBassNote` is unset, and any wrong filled slot targets a slash chord (`targetChip.qualityShape === 'slash_pedal'`) where the user's chip shares the same bass pitch class (`userBassMidi % 12 === targetBassMidi % 12`) with a non-slash chord (`qualityShape !== 'slash_pedal'`). Retry cue: `× bass steps smoothly, but check the upper chord identity`.
  3. `confuses_pedal_bass_with_static_chord` — `pedalBassNote` is set, `targetSlots` changes chords across bars, and any wrong filled slot repeats `targetSlots[0]` (the bar-1 anchor chord) on a bar whose target chord moved. Retry cue: `× bass holds the pedal, but the upper chord shifts`.
  4. `confuses_dorian_lift_with_natural_minor` — any wrong filled slot targets major `IV` (`targetChip.bassDegreeLabel === '4'` and `targetChip.qualityShape === 'major'`) in a `'dorian'` or `'minor'` `keyContext` and the user placed minor `iv` (`userChip.bassDegreeLabel === '4'` and `userChip.qualityShape === 'minor'`). Retry cue: `× listen for the bright dorian lift on IV`.
  5. `hears_minor_loop_as_relative_major` — `keyContext.mode` is `'minor'` or `'dorian'`, and any wrong filled slot targets tonic `i` (`bassDegreeLabel === '1'`, `qualityShape === 'minor'`) while the user placed relative major `bIII` (`bassDegreeLabel === 'b3'`, `qualityShape === 'major'`). Retry cue: `× feel minor i as home instead of relative major`.
  6. `chord_slot_empty` — one or more unlocked slots are `null` on check. Retry cue: `◌ fill every bar slot before checking`.
  7. `chord_slot_mismatch` — fallback when all slots are filled and one or more unlocked slots differ from `targetSlots`. Retry cue: `× ${wrongCount} ${wrongCount === 1 ? 'bar' : 'bars'} off — audition against play target`.
- **3-try answer reveal:** attempts 1–2 display the diagnostic retry cue plus tries remaining (`(2 tries left)` / `(1 try left)`) and highlight each slot's match/wrong/empty state while keeping controls editable (the learner can still tap slots/chips or `play target`). On attempt 3 failed, lock all slots and palette chips, populate every missed slot with its canonical `targetSlots[i]` chip styled in amber `--warn` + `!` badge, keep `play target` playable, display `explanation`, switch `block-primary-cta` to amber `continue`, and emit `{ passed: false, attempts: 3, diagnosticTag }`.
- **Uniform result (`BlockResultSchema`):** `{ passed, attempts, diagnosticTag? }`.

## audio requirements

Extends `src/audio/transport.ts` and shares the Phase 5a `pitchedBus` pure-synth engine (`docs/research/pitched-music-foundations.md`):

- **2-bar (`32`-step) and 4-bar (`64`-step) lookahead scheduler:**
  - Generalize `ActiveSession.phraseBars` in `src/audio/transport.ts` from `1 | 2` to **`1 | 2 | 4`** (`totalSteps = phraseBars * 16`), keeping the proven `LOOKAHEAD_INTERVAL_MS = 25`, `SCHEDULE_AHEAD_SEC = 0.10` (`100 ms` lookahead), and `START_EPSILON_SEC = 0.03` clock with `clampBpm`/`clampSwing` timing.
  - Loop `drumGroove` seamlessly every 16 steps (`stepInBar = globalStep % 16`), computing `barIndex = Math.floor(globalStep / 16) % bars`.
- **Live mutable ref slot swaps mid-loop (zero transport restart):**
  - While `play mine` loops, the scheduler reads the current slot assignment for `barIndex` from a mutable React ref (`getBarChord(barIndex) => ChordPaletteChip | null`) `100 ms` ahead of each step.
  - Replacing a chip in an upcoming bar applies automatically at that bar's downbeat with zero transport restart or phase jitter.
  - Replacing a chip in the **currently sounding bar** chokes the active bar's ringing `keys`/`pad` and `bass` voices cleanly (`tau = 0.003 s`) and triggers the newly chosen chip at `ctx.currentTime + 0.015` while the drum clock runs uninterrupted.
  - An empty unlocked slot (`null`) plays the locked `drumGroove` (and `pedalBassNote` if set) with silent keys so the learner hears the exact open harmonic gap.
- **Tap-slot / tap-chip one-shot audition (`~0.5 s`):**
  - When transport is stopped, tapping any palette chip or any filled/locked bar slot plays a crisp **`~0.5 s`** one-shot audition (`effectiveBass` + `voicing` via `keysVoice`) routed through `oneShotGain -> pitchedBus -> masterGain`. Rapid taps steal prior audition voices via `tau = 0.003 s` so polyphony never accumulates.
- **Shared Phase 5a `pitchedBus` synthesis, polyphony & unmasking:**
  - Route `bass` and `keysVoice` (`epiano` | `pluck` | `organ` | `pad`) through `pitchedBus` (`HPF 45 Hz` → `GainNode(0.85)`) → `masterGain` (`MASTER_HEADROOM_GAIN = 0.62`) → `WaveShaperNode(tanh(1.25x))` alongside the 7 pure-synth drum voices (`src/audio/voices.ts`).
  - **Bar-level articulation:** at `stepInBar === 0`, trigger `voicing` on `keysVoice` (sustained across the bar minus a `40 ms` release tail for `pad`/`organ`; beat-1 attack + subtle beat-3 `0.78×` vel re-articulation on `stepInBar === 8` for `epiano`/`pluck` so harmonic rhythm breathes with the groove). Trigger mono `bass` at `stepInBar === 0` plus any accented/normal `drumGroove.kick` hits (`X`/`x`) with a `-3 dB` (`45 ms`) transient dip whenever `kick` shares the step.
  - **Polyphony scaling & anti-click:** scale every chord note by **`perNoteGain = baseGain / Math.pow(Math.max(1, N), 0.55)`** (`keys = 0.34 / N^0.55`, `pad = 0.18 / N^0.55`), enforce minimum linear attack **`>= 5 ms`**, enforce voice caps (`keys <= 8`, `pad <= 6`, mono `bass = 1`, global ceiling **`<= 24` active pitched oscillators**), and never read `.gain.value` during lookahead (release/steal strictly via `cancelScheduledValues(t)` + `setTargetAtTime(0.0001, t, tau)`).
- **Mutual exclusion & Android lifecycle hooks:**
  - `play target` vs. `play mine` are mutually exclusive: tapping either stops the other via `stop()`, calls **`VoiceBank.silenceActiveVoices(now)`** (silencing all ringing chords, bass, and one-shot auditions immediately), and re-anchors scheduling to `ctx.currentTime + 0.03`.
  - Call `ctx.resume()` on tap; on `visibilitychange` hidden or `AudioContext` `interrupted`/non-`running`, immediately stop transport, call `VoiceBank.silenceActiveVoices(now)`, and `ctx.suspend()`; acquire/release Screen Wake Lock identically to `RFC-001`.
  - Update the bar-slot playhead ring and `44 px` bass-contour progress bar via `PlayheadTracker` DOM classes outside React render loops.

## dependencies

`none` — zero npm packages outside `.github/dependency-allowlist.json` and zero external audio samples. Reuses pure React, the shared Phase 5a `pitchedBus` pure-synth voices, and the `src/audio/transport.ts` lookahead scheduler.

## playground and verification plan

- **`#/dev/playground` fixtures (throwaway data):**
  1. **Unit 2 4-bar pop/indie progression (`bars: 4`, `lockedSlots: [0, 1]`, `showNoteNames: true`, `showBassContour: true`, 4 chips `2×2`):** tests partial scaffold, tap-slot/tap-chip audition, smart auto-advance focus, and live mid-loop slot swaps.
  2. **Unit 4 2-bar Dorian vamp (`bars: 2`, `lockedSlots: [0]`, `keysVoice: 'organ'`, `showNoteNames: false`, 4 chips `2×2`):** tests `1×2` vamp geometry, 32-step scheduler loop, and `confuses_dorian_lift_with_natural_minor` diagnosis.
  3. **Unit 4/5 worst-case 4-bar minor/borrowed turnaround (`bars: 4`, `lockedSlots: []`, `showNoteNames: true`, `showBassContour: true`, 6 chips `2×3`, 2-line prompt):** tests maximum vertical & horizontal density at `302 px` playground width, `360×800`, and `411×816`, plus pedal-point (`pedalBassNote: 'A2'`) and empty-slot 3-try reveal paths.
- **Unit tests (`tests/unit/`):**
  - Schema & compiler sanity checks: invalid slot lengths, invalid chip IDs, missing palette IDs, all-locked slots, pre-solved starter, Plomp-Levelt LIL failures (`m2 < E4`, `M2 < C4`, `m3 < E3`, `M3 < D3`), out-of-range bass (`< E2` or `> G3`), `min(voicingMidi) - effectiveBassMidi < 7` clearance failures, duplicate audible chips, `allowPlayTarget: false` blank guard, and review-pool transposition LIL/register validation.
  - Grading & `diagnosticTag` priority classifier tests exercising all 7 diagnostic tags in priority order + 3-try reveal locking and uniform `BlockResult` output.
  - Scheduler & voice-bank unit tests: `32`-step and `64`-step bar wrapping, live mutable ref swap without phase drift, `<= 24` oscillator ceiling under rapid chip taps, and `VoiceBank.silenceActiveVoices(now)` cleanup on stop/visibility hide.
- **Playwright specs (`tests/e2e/chord-loop-builder.spec.ts`):**
  - Run across both `pixel-11-pro` (`411×816`) and `narrow-360` (`360×800`), plus `#/dev/playground` (`302 px` card):
    - Assert `scrollWidth <= innerWidth` and `scrollHeight <= innerHeight` across idle, focused, retry error banner, hint overlay, and 3-try reveal states.
    - Assert every visible `button[data-testid]` clears `MIN_TOUCH_TARGET_PX = 47.5` in height and width.
    - Assert transport row and `block-primary-cta` sit in the bottom third (`box.y >= 0.5 * viewportHeight`) and CTA stays enabled in `idle`/`retry`.
    - Exercise tap-slot + tap-chip placement, smart auto-advance stop once filled, locked-slot immutability, `contextmenu` prevention, and 3-try reveal -> `continue`.

## appendix: example yaml payload

```yaml
- id: cp-u4-minor-turnaround-loop
  blockType: "chord_loop_builder"
  judge:
    - chord_slots
  hints:
    - "listen to the bass line stepping down across bars 1 to 3 before bar 4 pulls back home."
    - "bars 2 and 3 descend by whole steps from minor home; bar 4 adds a gritty dominant pull."
    - "avoid landing back on minor home in bar 4 — keep the turnaround open into bar 1."
  props:
    prompt: "build the 4-bar minor progression and open turnaround you hear."
    keyContext:
      tonic: A
      mode: minor
    bars: 4
    bpm: 102
    swing: 0
    kit: "808"
    drumGroove:
      kick:  "X...|....|..X.|...."
      snare: "....|X...|....|X..."
      hat:   "x.x.|x.x.|x.x.|x.x."
    keysVoice: epiano
    palette:
      - id: i
        romanLabel: "i"
        chordName: "Am"
        qualityShape: minor
        bassNote: "A2"
        voicing: ["A3", "C4", "E4"]
        bassDegreeLabel: "1"
      - id: bvii
        romanLabel: "bVII"
        chordName: "G"
        qualityShape: major
        bassNote: "G2"
        voicing: ["G3", "B3", "D4"]
        bassDegreeLabel: "b7"
      - id: bvi
        romanLabel: "bVI"
        chordName: "F"
        qualityShape: major
        bassNote: "F2"
        voicing: ["A3", "C4", "F4"]
        bassDegreeLabel: "b6"
      - id: v7
        romanLabel: "V7"
        chordName: "E7"
        qualityShape: seventh_ext
        bassNote: "E2"
        voicing: ["G#3", "D4", "E4"]
        bassDegreeLabel: "5"
      - id: iv
        romanLabel: "iv"
        chordName: "Dm"
        qualityShape: minor
        bassNote: "D3"
        voicing: ["A3", "D4", "F4"]
        bassDegreeLabel: "4"
      - id: biii
        romanLabel: "bIII"
        chordName: "C"
        qualityShape: major
        bassNote: "C3"
        voicing: ["G3", "C4", "E4"]
        bassDegreeLabel: "b3"
    targetSlots:
      - i
      - bvii
      - bvi
      - v7
    starterSlots:
      - i
      - null
      - null
      - null
    lockedSlots:
      - 0
    showNoteNames: true
    showBassContour: true
    allowPlayTarget: true
    explanation: "i-bVII-bVI walks the bass smoothly down to b6, then V7 raises the leading tone to pull right back into bar 1."
```
