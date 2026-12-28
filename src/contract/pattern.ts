import { z } from 'zod';

export const STEP_COUNT = 16;

export const DrumVelocityCharSchema = z
  .enum(['X', 'x', 'g', '.'])
  .describe('Step velocity token: X = accent, x = normal, g = ghost, . = off.');

export type DrumVelocityChar = z.infer<typeof DrumVelocityCharSchema>;

export function normalizeStepPattern(pattern: string): string {
  return pattern.replaceAll('|', '');
}

export function parseStepPattern(pattern: string): DrumVelocityChar[] {
  return normalizeStepPattern(pattern).split('') as DrumVelocityChar[];
}

export function patternHasHit(pattern: string): boolean {
  return /[Xxg]/.test(normalizeStepPattern(pattern));
}

export function patternHasGhost(pattern: string): boolean {
  return normalizeStepPattern(pattern).includes('g');
}

export function patternsEqual(a: string, b: string): boolean {
  return normalizeStepPattern(a) === normalizeStepPattern(b);
}

export const StepPatternSchema = z
  .string()
  .regex(/^[Xxg.|]+$/, 'Step pattern may only contain X, x, g, ., and | beat separators.')
  .refine(
    (s) => normalizeStepPattern(s).length === STEP_COUNT,
    'Step pattern must contain exactly 16 steps (excluding | separators).',
  )
  .describe(
    '16-step drum track string. X = accent, x = normal, g = ghost, . = off, | = optional beat separator (e.g. "X.x.|x.x.|X.x.|x.x.").',
  );

export const DrumTrackNameSchema = z
  .enum(['kick', 'snare', 'hat', 'clap'])
  .describe('Synthesized 808 drum voice track name.');

export type DrumTrackName = z.infer<typeof DrumTrackNameSchema>;

export const DrumKitSchema = z
  .enum(['808'])
  .describe('Synthesized drum kit preset. v1 supports 808 only.');

export const DrumPatternSchema = z
  .object({
    kick: StepPatternSchema.optional().describe('Kick drum 16-step pattern.'),
    snare: StepPatternSchema.optional().describe('Snare drum 16-step pattern.'),
    hat: StepPatternSchema.optional().describe('Hi-hat 16-step pattern.'),
    clap: StepPatternSchema.optional().describe('Clap 16-step pattern.'),
  })
  .refine(
    (p) => Object.values(p).some((track) => track !== undefined),
    'Drum pattern must define at least one track.',
  )
  .describe('One-bar 16-step drum pattern keyed by track name.');

export type DrumPattern = z.infer<typeof DrumPatternSchema>;

export const PatternAudioSpecSchema = z
  .object({
    tracks: DrumPatternSchema,
    bpm: z
      .number()
      .min(40)
      .max(220)
      .default(100)
      .describe('Playback tempo in beats per minute (40-220).'),
    swing: z
      .number()
      .min(0)
      .max(1)
      .default(0)
      .describe('Swing amount: 0 = straight 16ths, 1 = full triplet shuffle.'),
    bars: z
      .number()
      .int()
      .min(1)
      .max(4)
      .default(1)
      .describe('Number of bars to loop when played (1-4).'),
    kit: DrumKitSchema.default('808'),
  })
  .describe('Self-contained synthesized drum playback specification.');

export type PatternAudioSpec = z.infer<typeof PatternAudioSpecSchema>;

const NumberRangeSchema = z
  .tuple([z.number(), z.number()])
  .refine(([min, max]) => min <= max, 'Range minimum must be <= maximum.');

export const VariationRangeSchema = z
  .object({
    bpm: NumberRangeSchema.refine(
      ([min, max]) => min >= 40 && max <= 220,
      'BPM variation range must stay within 40-220.',
    )
      .optional()
      .describe('Randomized tempo range [min, max] BPM used during spaced-repetition reviews.'),
    swing: NumberRangeSchema.refine(
      ([min, max]) => min >= 0 && max <= 1,
      'Swing variation range must stay within 0-1.',
    )
      .optional()
      .describe('Randomized swing range [min, max] (0 = straight, 1 = full triplet shuffle).'),
    kits: z
      .array(DrumKitSchema)
      .min(1)
      .optional()
      .describe('Allowed drum kit presets to pick from during reviews.'),
  })
  .describe('Variation bounds applied by the review engine so items are not memorized by shape or tempo.');

export type VariationRange = z.infer<typeof VariationRangeSchema>;
