import { z } from 'zod';
import { IdSchema, StepIdSchema } from './ids.ts';
import { DrumPatternSchema, PatternAudioSpecSchema } from './pattern.ts';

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
  .enum(['hits', 'velocity', 'swing'])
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
    audioPreview: PatternAudioSpecSchema.optional().describe('Optional playable drum example illustrating the concept.'),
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
    audio: PatternAudioSpecSchema.optional().describe('Optional drum pattern to listen to before answering.'),
    patternPreview: DrumPatternSchema.optional().describe('Optional read-only 16-step pattern visual.'),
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
    audio: PatternAudioSpecSchema,
  })
  .describe('Playable drum clip option inside an audio_ab_compare step.');

export const AudioAbFocusTagSchema = z
  .enum(['hits', 'velocity', 'ghost_note', 'swing', 'tempo'])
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

export const InteractiveStepSchema = z
  .discriminatedUnion('blockType', [MultipleChoiceStepSchema, AudioAbCompareStepSchema])
  .describe('Any graded block allowed inside lessons and spaced-repetition review pools.');

export const StepSchema = z
  .discriminatedUnion('blockType', [
    MarkdownCalloutStepSchema,
    MultipleChoiceStepSchema,
    AudioAbCompareStepSchema,
  ])
  .describe('Any lesson step block supported by the current contract.');

export const BlockTypeSchema = z
  .enum(['markdown_callout', 'multiple_choice', 'audio_ab_compare'])
  .describe('Registered blockType identifiers in the current contract.');

export type BlockType = z.infer<typeof BlockTypeSchema>;
export type MarkdownCalloutProps = z.infer<typeof MarkdownCalloutPropsSchema>;
export type MultipleChoiceOption = z.infer<typeof MultipleChoiceOptionSchema>;
export type MultipleChoiceProps = z.infer<typeof MultipleChoicePropsSchema>;
export type AudioClip = z.infer<typeof AudioClipSchema>;
export type AudioAbCompareProps = z.infer<typeof AudioAbComparePropsSchema>;
export type MarkdownCalloutStep = z.infer<typeof MarkdownCalloutStepSchema>;
export type MultipleChoiceStep = z.infer<typeof MultipleChoiceStepSchema>;
export type AudioAbCompareStep = z.infer<typeof AudioAbCompareStepSchema>;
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
};
