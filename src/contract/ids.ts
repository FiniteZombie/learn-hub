import { z } from 'zod';

export const IdSchema = z
  .string()
  .regex(/^[a-z0-9][a-z0-9-_]{1,63}$/)
  .describe(
    'Stable lowercase identifier (2-64 chars: a-z, 0-9, -, _). Never rename or delete without recording it in curricula/ids.ledger.json.',
  );

export const CourseIdSchema = IdSchema.describe('Unique identifier for a course directory and course.yaml.');
export const UnitIdSchema = IdSchema.describe('Unique identifier for a unit within a course.');
export const LessonIdSchema = IdSchema.describe(
  'Globally unique identifier for a lesson. Must match its filename lessons/<lessonId>.yaml and be tracked in curricula/ids.ledger.json.',
);
export const ConceptIdSchema = IdSchema.describe(
  'Globally unique identifier for a teachable concept. Must match its review pool filename pools/<conceptId>.yaml and be tracked in curricula/ids.ledger.json.',
);
export const StepIdSchema = IdSchema.describe('Globally unique identifier for a lesson step.');
export const PoolItemIdSchema = IdSchema.describe('Globally unique identifier for a review pool item.');
export const FeedbackIdSchema = IdSchema.describe('Unique identifier for a feedback item submitted from the app.');

export const IdsLedgerSchema = z
  .object({
    concepts: z
      .array(ConceptIdSchema)
      .describe('All currently active conceptIds across every course.'),
    lessons: z
      .array(LessonIdSchema)
      .describe('All currently active lessonIds across every course.'),
    renamed: z
      .object({
        concepts: z
          .record(ConceptIdSchema, ConceptIdSchema)
          .describe('Maps old conceptId -> new conceptId so stored user progress migrates on load.'),
        lessons: z
          .record(LessonIdSchema, LessonIdSchema)
          .describe('Maps old lessonId -> new lessonId so stored user progress migrates on load.'),
      })
      .describe('Historical ID renames applied to stored progress on load.'),
    retired: z
      .object({
        concepts: z
          .array(ConceptIdSchema)
          .describe('Previously shipped conceptIds intentionally removed from active curricula.'),
        lessons: z
          .array(LessonIdSchema)
          .describe('Previously shipped lessonIds intentionally removed from active curricula.'),
      })
      .describe('Previously shipped IDs that are no longer active and must not be reused.'),
  })
  .describe('Append-only registry of every conceptId and lessonId ever shipped.');

export type IdsLedger = z.infer<typeof IdsLedgerSchema>;
