import { z } from 'zod';
import {
  ConceptIdSchema,
  CourseIdSchema,
  IdsLedgerSchema,
  LessonIdSchema,
  UnitIdSchema,
} from './ids.ts';
import { VariationRangeSchema } from './pitch.ts';
import {
  AudioAbCompareStepSchema,
  FeelMatcherStepSchema,
  MultipleChoiceStepSchema,
  PianoKeyboardStepSchema,
  StepSchema,
  StepSequencer16StepSchema,
} from './blocks.ts';

export const ContentHashSchema = z
  .string()
  .regex(/^[a-f0-9]{64}$/)
  .describe('Deterministic SHA-256 hex digest of normalized item content. Clears "answer seems wrong" skips when changed.');

export const ConceptDefinitionSchema = z
  .object({
    id: ConceptIdSchema,
    title: z.string().min(1).describe('Short lowercase concept name shown in course metadata.'),
    summary: z.string().min(1).describe('One-line description of what mastery of this concept means.'),
  })
  .describe('Concept node inside the course prerequisite graph.');

export const UnitDefinitionSchema = z
  .object({
    id: UnitIdSchema,
    title: z.string().min(1).describe('Short lowercase unit label.'),
    summary: z.string().min(1).describe('One-line goal for the unit.'),
    lessonIds: z
      .array(LessonIdSchema)
      .min(1)
      .describe('Ordered lessonIds belonging to this unit.'),
  })
  .describe('Ordered group of lessons inside a course.');

export const UpcomingUnitDefinitionSchema = z
  .object({
    id: UnitIdSchema,
    title: z.string().min(1).describe('Short lowercase upcoming unit label.'),
    summary: z.string().min(1).describe('One-line spoiler-free focus summary for the upcoming unit.'),
    lessonCount: z
      .number()
      .int()
      .min(1)
      .max(20)
      .describe('Planned number of lessons in this upcoming unit.'),
  })
  .describe('Planned future unit rendered as a dimmed horizon district block on the lesson map until authored.');

export const CityThemeIdSchema = z
  .enum(['circuitry', 'jungle-canopy', 'neon-zen-creek', 'eurorack', 'vinyl-metro'])
  .describe('Visual synth-city architecture theme assigned to a course map.');

export const CourseWaveSchema = z
  .enum(['live', 'wave-1', 'wave-2'])
  .describe('Curriculum rollout wave for a course.');

export const CourseYamlSchema = z
  .object({
    id: CourseIdSchema,
    title: z.string().min(1).describe('Short lowercase course title.'),
    shortTitle: z
      .string()
      .min(1)
      .optional()
      .describe('Compact lowercase city label for the split bar and Metro DAG.'),
    cityTheme: CityThemeIdSchema.default('circuitry').describe(
      'Visual synth-city architecture theme for this course.',
    ),
    wave: CourseWaveSchema.default('live').describe('Curriculum rollout wave.'),
    motif: z
      .string()
      .min(1)
      .optional()
      .describe('Single-glyph city motif shown in headers, split bar, and Metro DAG.'),
    summary: z.string().min(1).describe('Brief course overview.'),
    concepts: z
      .array(ConceptDefinitionSchema)
      .min(1)
      .describe('All concepts declared by this course. Every concept must be taught and have a review pool.'),
    units: z
      .array(UnitDefinitionSchema)
      .min(1)
      .describe('Ordered course units.'),
    upcomingUnits: z
      .array(UpcomingUnitDefinitionSchema)
      .default([])
      .describe('Ordered unauthored future units displayed as dimmed horizon blocks.'),
  })
  .describe('Top-level course manifest stored at curricula/<courseId>/course.yaml.');

export const LessonYamlSchema = z
  .object({
    id: LessonIdSchema,
    title: z.string().min(1).describe('Short lowercase lesson title.'),
    summary: z.string().min(1).describe('Brief one-line description of the lesson.'),
    estimatedMinutes: z
      .number()
      .min(3)
      .max(7)
      .describe('Expected completion time in minutes (must stay within 3-7 minutes).'),
    teaches: z
      .array(ConceptIdSchema)
      .min(1)
      .describe('Concepts introduced by this lesson.'),
    uses: z
      .array(ConceptIdSchema)
      .default([])
      .describe('Prerequisite concepts required to unlock this lesson (must be taught elsewhere without cycles).'),
    steps: z
      .array(StepSchema)
      .min(1)
      .describe('Ordered sequence of lesson steps played as authored.'),
  })
  .describe('Lesson file stored at curricula/<courseId>/lessons/<lessonId>.yaml.');

export const ReviewPoolItemSchema = z
  .discriminatedUnion('blockType', [
    MultipleChoiceStepSchema.extend({
      variation: VariationRangeSchema.optional(),
    }),
    AudioAbCompareStepSchema.extend({
      variation: VariationRangeSchema.optional(),
    }),
    StepSequencer16StepSchema.extend({
      variation: VariationRangeSchema.optional(),
    }),
    FeelMatcherStepSchema.extend({
      variation: VariationRangeSchema.optional(),
    }),
    PianoKeyboardStepSchema.extend({
      variation: VariationRangeSchema.optional(),
    }),
  ])
  .describe('Single interactive review item with optional tempo/swing/kit variation ranges.');

export const ReviewPoolYamlSchema = z
  .object({
    conceptId: ConceptIdSchema,
    items: z
      .array(ReviewPoolItemSchema)
      .min(1)
      .describe('Review items for spaced repetition (target 4-6 items per real concept).'),
  })
  .describe('Concept review pool stored at curricula/<courseId>/pools/<conceptId>.yaml.');

export const CompiledStepSchema = z.intersection(
  StepSchema,
  z.object({ contentHash: ContentHashSchema }),
);

export const CompiledReviewPoolItemSchema = z.intersection(
  ReviewPoolItemSchema,
  z.object({ contentHash: ContentHashSchema }),
);

export const CompiledLessonSchema = z.object({
  id: LessonIdSchema,
  title: z.string().min(1),
  summary: z.string().min(1),
  estimatedMinutes: z.number().min(3).max(7),
  teaches: z.array(ConceptIdSchema).min(1),
  uses: z.array(ConceptIdSchema),
  steps: z.array(CompiledStepSchema).min(1),
});

export const CompiledReviewPoolSchema = z.object({
  conceptId: ConceptIdSchema,
  items: z.array(CompiledReviewPoolItemSchema).min(1),
});

export const CompiledCourseSchema = z.object({
  id: CourseIdSchema,
  title: z.string().min(1),
  shortTitle: z.string().min(1).optional(),
  cityTheme: CityThemeIdSchema.optional(),
  wave: CourseWaveSchema.optional(),
  motif: z.string().min(1).optional(),
  summary: z.string().min(1),
  concepts: z.array(ConceptDefinitionSchema).min(1),
  units: z.array(UnitDefinitionSchema).min(1),
  upcomingUnits: z.array(UpcomingUnitDefinitionSchema).default([]),
  lessons: z.record(LessonIdSchema, CompiledLessonSchema),
  pools: z.record(ConceptIdSchema, CompiledReviewPoolSchema),
});

export const CompiledCurriculumBundleSchema = z
  .object({
    schemaVersion: z.literal(1),
    ledger: IdsLedgerSchema,
    courses: z.array(CompiledCourseSchema).min(1),
  })
  .describe('Deterministic compiled curriculum artifact emitted by scripts/compile-curriculum.ts.');

export type CityThemeId = z.infer<typeof CityThemeIdSchema>;
export type CourseWave = z.infer<typeof CourseWaveSchema>;
export type ConceptDefinition = z.infer<typeof ConceptDefinitionSchema>;
export type UnitDefinition = z.infer<typeof UnitDefinitionSchema>;
export type UpcomingUnitDefinition = z.infer<typeof UpcomingUnitDefinitionSchema>;
export type CourseYaml = z.infer<typeof CourseYamlSchema>;
export type LessonYaml = z.infer<typeof LessonYamlSchema>;
export type ReviewPoolItem = z.infer<typeof ReviewPoolItemSchema>;
export type ReviewPoolYaml = z.infer<typeof ReviewPoolYamlSchema>;
export type CompiledStep = z.infer<typeof CompiledStepSchema>;
export type CompiledReviewPoolItem = z.infer<typeof CompiledReviewPoolItemSchema>;
export type CompiledLesson = z.infer<typeof CompiledLessonSchema>;
export type CompiledReviewPool = z.infer<typeof CompiledReviewPoolSchema>;
export type CompiledCourse = z.infer<typeof CompiledCourseSchema>;
export type CompiledCurriculumBundle = z.infer<typeof CompiledCurriculumBundleSchema>;
