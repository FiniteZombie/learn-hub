import { z } from 'zod';
import { IdSchema, StepIdSchema } from './ids.ts';
import {
  DrumKitSchema,
  DrumPatternSchema,
  DrumTrackNameSchema,
} from './pattern.ts';
import {
  AudioSpecSchema,
  KeyContextSchema,
  KeyboardPreviewSchema,
  KeysTimbrePresetSchema,
  NoteNameSchema,
  PitchedEventSchema,
} from './pitch.ts';

export const BlockResultSchema = z
  .object({
    passed: z.boolean().describe('True if the learner answered correctly within the attempt limit.'),
    attempts: z
      .number()
      .int()
      .min(0)
      .describe('Number of graded attempts spent on this step (3 failed attempts reveals the answer).'),
    diagnosticTag: z
      .string()
      .min(1)
      .optional()
      .describe('Optional tag identifying the specific misconception shown by the wrong answer.'),
  })
  .describe('Uniform completion result emitted by every interactive block.');

export type BlockResult = z.infer<typeof BlockResultSchema>;

export const JudgeCriterionSchema = z
  .enum(['hits', 'velocity', 'swing', 'bpm', 'pitch', 'chord_slots', 'sustain'])
  .describe('Which musical dimensions grading checks on an interactive step.');

export type JudgeCriterion = z.infer<typeof JudgeCriterionSchema>;

export const MarkdownCalloutPropsSchema = z
  .object({
    title: z.string().min(1).optional().describe('Optional short lowercase heading.'),
    body: z.string().min(1).describe('Concise markdown explanation kept short enough for one mobile screen.'),
    emphasis: z
      .enum(['neutral', 'tip', 'warning'])
      .default('neutral')
      .describe('Visual callout tone (uses blue/cyan, yellow, or neutral gray — never red vs green alone).'),
    audioPreview: AudioSpecSchema.optional().describe('Optional playable drum or pitched example illustrating the concept.'),
    keyboardPreview: KeyboardPreviewSchema.optional().describe('Optional read-only compact keyboard visual strip.'),
    ctaLabel: z
      .string()
      .min(1)
      .default('continue')
      .describe('Bottom-third primary action button label.'),
  })
  .describe(
    'Teaches well: brief orientation, naming a concept after an ear example, or recapping a rule with optional audio preview. Do not use for graded checks or long multi-screen lectures.',
  );

export const MultipleChoiceOptionSchema = z
  .object({
    id: IdSchema.describe('Unique option ID within this question.'),
    label: z.string().min(1).describe('Short tappable option label sized for a 360-410 px portrait phone.'),
    diagnosticTag: z
      .string()
      .min(1)
      .optional()
      .describe('Misconception tag emitted when the learner picks this wrong option.'),
  })
  .describe('Single choice button inside a multiple_choice step.');

export const MultipleChoicePropsSchema = z
  .object({
    prompt: z.string().min(1).describe('Question shown in the upper area of the screen.'),
    audio: AudioSpecSchema.optional().describe('Optional drum or pitched clip to listen to before answering.'),
    patternPreview: DrumPatternSchema.optional().describe('Optional read-only 16-step pattern visual.'),
    keyboardPreview: KeyboardPreviewSchema.optional().describe('Optional read-only compact keyboard visual strip.'),
    options: z
      .array(MultipleChoiceOptionSchema)
      .min(2)
      .max(6)
      .describe('2 to 6 distinct answer choices; keep labels short so each fits a >=48 px touch target.'),
    correctOptionId: IdSchema.describe('ID of the single correct option in options.'),
    explanation: z.string().min(1).describe('Brief feedback shown after answering or revealing.'),
    shuffleOptions: z
      .boolean()
      .default(true)
      .describe('Randomize option order at render time so learners do not memorize button position.'),
  })
  .describe(
    'Teaches well: naming heard rhythms, diagnosing groove problems, and concept checks with diagnostic distractors. Do not use when building a pattern directly (use a sequencer block) or pure A/B ear discrimination (use audio_ab_compare).',
  );

export const AudioClipSchema = z
  .object({
    label: z.string().min(1).describe('Short button label for the clip (e.g. "clip a").'),
    audio: AudioSpecSchema,
  })
  .describe('Playable drum or pitched clip option inside an audio_ab_compare step.');

export const AudioAbFocusTagSchema = z
  .enum([
    'hits',
    'velocity',
    'ghost_note',
    'swing',
    'tempo',
    // Course 2 (keys-scales-and-ear)
    'tonic',
    'degree',
    'mode',
    'scale_tentpole',
    // Course 3 (chords-and-progressions)
    'chord_quality',
    'inversion',
    'voice_leading',
    'extension',
    'progression',
    'bass_movement',
    'register_mud',
    // Course 4 (melody-and-lead)
    'melody_space',
    'chord_tone',
    'spice_note',
    'contour_cadence',
    'register_pocket',
  ])
  .describe('Primary perceptual difference tested between clipA and clipB.');

export const AudioAbComparePropsSchema = z
  .object({
    prompt: z.string().min(1).describe('Ear-training prompt asking which clip demonstrates the target feature.'),
    clipA: AudioClipSchema,
    clipB: AudioClipSchema,
    correctChoice: z.enum(['A', 'B']).describe('Which clip matches the prompt.'),
    explanation: z.string().min(1).describe('Concise explanation comparing what changed between A and B.'),
    focusTag: AudioAbFocusTagSchema.optional().describe(
      'Optional perceptual target enabling compiler sanity checks (e.g. ghost_note requires a g step in the correct clip).',
    ),
  })
  .describe(
    'Teaches well: sound-before-symbol ear discrimination (hits, velocity, ghost notes, swing, tempo). Do not use for silent theory questions, 3+ way choices (use multiple_choice), or clip pairs that sound identical.',
  );

const StepCommonShape = {
  id: StepIdSchema,
  judge: z
    .array(JudgeCriterionSchema)
    .optional()
    .describe('Dimensions evaluated by grading (e.g. [hits] or [hits, velocity]).'),
  hints: z
    .array(z.string().min(1))
    .max(3)
    .optional()
    .describe('Up to 3 short progressive hints revealed on request.'),
  tags: z
    .array(z.string().min(1))
    .optional()
    .describe('Optional tags used by analytics and compiler sanity checks (e.g. "ghost_note").'),
};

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

export const SWING_PRESET_IDS = ['straight', 'light', 'pocket', 'shuffle'] as const;

export const SwingPresetIdSchema = z
  .enum(SWING_PRESET_IDS)
  .describe(
    'Discrete perceptual swing buckets: straight=0.00 (50%), light=0.25 (54%), pocket=0.50 (58%), shuffle=0.95 (66%).',
  );

export const SWING_PRESET_VALUES: Record<z.infer<typeof SwingPresetIdSchema>, number> = {
  straight: 0.0,
  light: 0.25,
  pocket: 0.5,
  shuffle: 0.95,
};

export const SWING_PRESET_LABELS: Record<z.infer<typeof SwingPresetIdSchema>, string> = {
  straight: 'straight 50%',
  light: 'light 54%',
  pocket: 'pocket 58%',
  shuffle: 'shuffle 66%',
};

export const FeelMatcherJudgeSchema = z
  .array(z.enum(['bpm', 'swing']))
  .min(1)
  .describe('Feel dimensions graded by feel_matcher (bpm, swing, or both).');

export const FeelMatcherPropsSchema = z
  .strictObject({
    prompt: z.string().min(1).describe('Short lowercase instruction (<= 18 words, max 2 lines).'),
    tracks: DrumPatternSchema.describe(
      '1-bar drum groove shared by play target and play mine (1 to 4 active tracks).',
    ),
    bar2Tracks: DrumPatternSchema.optional().describe(
      'Optional Bar 2 pattern for 2-bar feel-matching clips.',
    ),
    kit: DrumKitSchema.default('808'),
    targetBpm: z.number().min(50).max(210).describe('Canonical target tempo in BPM.'),
    initialBpm: z
      .number()
      .min(50)
      .max(210)
      .describe('Starting BPM for play mine (equals targetBpm when bpm is not judged).'),
    bpmTolerance: z
      .number()
      .int()
      .min(5)
      .max(25)
      .optional()
      .describe(
        'Allowed ±BPM tolerance (defaults to max(8, round(targetBpm * 0.08)); must sit above 6% beginner JND).',
      ),
    allowOctaveFlip: z
      .boolean()
      .default(false)
      .describe('Show ÷2 and ×2 octave-framing buttons for half-time / double-time drills.'),
    targetSwingPreset: SwingPresetIdSchema.default('straight').describe(
      'Canonical target swing preset.',
    ),
    initialSwingPreset: SwingPresetIdSchema.default('straight').describe(
      'Starting swing preset for play mine.',
    ),
    swingPresets: z
      .array(SwingPresetIdSchema)
      .min(2)
      .max(4)
      .default(['straight', 'pocket', 'shuffle'])
      .describe(
        'Discrete swing choices shown when swing is judged (defaults to 3 wide-spaced JND-safe buckets).',
      ),
    explanation: z
      .string()
      .min(1)
      .describe('1-2 sentence lowercase explanation shown on pass or 3-try reveal.'),
  })
  .describe(
    'Teaches well: Stage 1 active ear-matching of tempo, half-time/double-time octave framing, and 16th-note swing feel outside the 4x4 grid. Do not use for hit/velocity editing (use step_sequencer_16).',
  );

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

export const MarkdownCalloutStepSchema = z
  .object({
    ...StepCommonShape,
    blockType: z.literal('markdown_callout'),
    props: MarkdownCalloutPropsSchema,
  })
  .describe('Non-graded callout step for brief instruction or recap.');

export const MultipleChoiceStepSchema = z
  .object({
    ...StepCommonShape,
    blockType: z.literal('multiple_choice'),
    props: MultipleChoicePropsSchema,
  })
  .describe('Graded single-select multiple-choice step.');

export const AudioAbCompareStepSchema = z
  .object({
    ...StepCommonShape,
    blockType: z.literal('audio_ab_compare'),
    props: AudioAbComparePropsSchema,
  })
  .describe('Graded two-clip ear discrimination step.');

export const StepSequencer16StepSchema = z
  .object({
    ...StepCommonShape,
    blockType: z.literal('step_sequencer_16'),
    judge: StepSequencer16JudgeSchema.default(['hits']),
    props: StepSequencer16PropsSchema,
  })
  .describe('Graded 16-step portrait drum sequencer step.');

export const FeelMatcherStepSchema = z
  .object({
    ...StepCommonShape,
    blockType: z.literal('feel_matcher'),
    judge: FeelMatcherJudgeSchema,
    props: FeelMatcherPropsSchema,
  })
  .describe('Graded Stage 1 tempo/swing feel-matching step.');

export const PianoKeyboardStepSchema = z
  .object({
    ...StepCommonShape,
    blockType: z.literal('piano_keyboard'),
    judge: PianoKeyboardJudgeSchema.default(['pitch']),
    props: PianoKeyboardPropsSchema,
  })
  .describe('Graded portrait touch keyboard step shared across Courses 2 and 3.');

export const InteractiveStepSchema = z
  .discriminatedUnion('blockType', [
    MultipleChoiceStepSchema,
    AudioAbCompareStepSchema,
    StepSequencer16StepSchema,
    FeelMatcherStepSchema,
    PianoKeyboardStepSchema,
  ])
  .describe('Any graded block allowed inside lessons and spaced-repetition review pools.');

export const StepSchema = z
  .discriminatedUnion('blockType', [
    MarkdownCalloutStepSchema,
    MultipleChoiceStepSchema,
    AudioAbCompareStepSchema,
    StepSequencer16StepSchema,
    FeelMatcherStepSchema,
    PianoKeyboardStepSchema,
  ])
  .describe('Any lesson step block supported by the current contract.');

export const BlockTypeSchema = z
  .enum([
    'markdown_callout',
    'multiple_choice',
    'audio_ab_compare',
    'step_sequencer_16',
    'feel_matcher',
    'piano_keyboard',
  ])
  .describe('Registered blockType identifiers in the current contract.');

export type BlockType = z.infer<typeof BlockTypeSchema>;
export type MarkdownCalloutProps = z.infer<typeof MarkdownCalloutPropsSchema>;
export type MultipleChoiceOption = z.infer<typeof MultipleChoiceOptionSchema>;
export type MultipleChoiceProps = z.infer<typeof MultipleChoicePropsSchema>;
export type AudioClip = z.infer<typeof AudioClipSchema>;
export type AudioAbCompareProps = z.infer<typeof AudioAbComparePropsSchema>;
export type StepSequencer16Judge = z.infer<typeof StepSequencer16JudgeSchema>;
export type StepSequencer16Props = z.infer<typeof StepSequencer16PropsSchema>;
export type SwingPresetId = z.infer<typeof SwingPresetIdSchema>;
export type FeelMatcherJudge = z.infer<typeof FeelMatcherJudgeSchema>;
export type FeelMatcherProps = z.infer<typeof FeelMatcherPropsSchema>;
export type KeyboardRange = z.infer<typeof KeyboardRangeSchema>;
export type KeyboardSelectionMode = z.infer<typeof KeyboardSelectionModeSchema>;
export type KeyboardMatchMode = z.infer<typeof KeyboardMatchModeSchema>;
export type KeyboardPlaybackStyle = z.infer<typeof KeyboardPlaybackStyleSchema>;
export type KeyboardBackingContext = z.infer<typeof KeyboardBackingContextSchema>;
export type PianoKeyboardJudge = z.infer<typeof PianoKeyboardJudgeSchema>;
export type PianoKeyboardProps = z.infer<typeof PianoKeyboardPropsSchema>;
export type MarkdownCalloutStep = z.infer<typeof MarkdownCalloutStepSchema>;
export type MultipleChoiceStep = z.infer<typeof MultipleChoiceStepSchema>;
export type AudioAbCompareStep = z.infer<typeof AudioAbCompareStepSchema>;
export type StepSequencer16Step = z.infer<typeof StepSequencer16StepSchema>;
export type FeelMatcherStep = z.infer<typeof FeelMatcherStepSchema>;
export type PianoKeyboardStep = z.infer<typeof PianoKeyboardStepSchema>;
export type InteractiveStep = z.infer<typeof InteractiveStepSchema>;
export type Step = z.infer<typeof StepSchema>;

export const BLOCK_CATALOG: Record<
  BlockType,
  { interactive: boolean; description: string }
> = {
  markdown_callout: {
    interactive: false,
    description: MarkdownCalloutPropsSchema.description ?? '',
  },
  multiple_choice: {
    interactive: true,
    description: MultipleChoicePropsSchema.description ?? '',
  },
  audio_ab_compare: {
    interactive: true,
    description: AudioAbComparePropsSchema.description ?? '',
  },
  step_sequencer_16: {
    interactive: true,
    description: StepSequencer16PropsSchema.description ?? '',
  },
  feel_matcher: {
    interactive: true,
    description: FeelMatcherPropsSchema.description ?? '',
  },
  piano_keyboard: {
    interactive: true,
    description: PianoKeyboardPropsSchema.description ?? '',
  },
};
