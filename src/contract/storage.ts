import { z } from 'zod';
import { FeedbackPayloadSchema } from './feedback.ts';
import {
  ConceptIdSchema,
  CourseIdSchema,
  FeedbackIdSchema,
  LessonIdSchema,
  StepIdSchema,
} from './ids.ts';

const IsoTimestampSchema = z
  .string()
  .min(1)
  .describe('ISO-8601 timestamp string.');

const LocalDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .describe('Calendar date in YYYY-MM-DD format.');

export const ConceptProgressSchema = z
  .object({
    box: z
      .number()
      .int()
      .min(1)
      .max(5)
      .describe('Leitner review box (1-5: 1/3/7/16/35 study-day intervals).'),
    dueAt: IsoTimestampSchema.describe(
      'Next spaced review due timestamp (4:00 AM local study-day rollover with 6-hour consolidation floor).',
    ),
    lastReviewedAt: IsoTimestampSchema.optional(),
    lastPracticedAt: IsoTimestampSchema.optional().describe(
      'Most recent unscheduled extra-practice timestamp; never alters box or dueAt.',
    ),
    passCount: z.number().int().min(0).default(0),
    failCount: z.number().int().min(0).default(0),
  })
  .describe('Spaced-repetition scheduling state for one conceptId.');

export const LessonProgressSchema = z
  .object({
    completedAt: IsoTimestampSchema,
    completions: z.number().int().min(1).default(1),
    hadFailures: z.boolean().describe('True if any step ended failed on the most recent completion.'),
  })
  .describe('Completion record for one lessonId.');

export const ItemProgressSchema = z
  .object({
    attempts: z.number().int().min(0).default(0),
    passes: z.number().int().min(0).default(0),
    fails: z.number().int().min(0).default(0),
    lastDiagnosticTag: z.string().min(1).optional(),
    skippedContentHash: z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .optional()
      .describe('When flagged "answer seems wrong", skip this item until its compiled contentHash changes.'),
  })
  .describe('Per-item attempt history keyed by step or review pool item ID.');

export const ProgressStateSchema = z
  .object({
    version: z.literal(1),
    concepts: z.record(ConceptIdSchema, ConceptProgressSchema).default({}),
    lessons: z.record(LessonIdSchema, LessonProgressSchema).default({}),
    items: z.record(StepIdSchema, ItemProgressSchema).default({}),
    xp: z.number().int().min(0).default(0),
    hearts: z.number().int().min(0).default(5),
    heartsRefilledDate: LocalDateSchema.optional(),
    streakDays: z.number().int().min(0).default(0),
    lastPracticeDate: LocalDateSchema.optional(),
    dailyXp: z.number().int().min(0).default(0),
    dailyXpDate: LocalDateSchema.optional(),
  })
  .describe('Primary learner progress record persisted in IndexedDB.');

export const ProgressBackupEnvelopeSchema = z
  .object({
    app: z.literal('learn-hub'),
    formatVersion: z.literal(1),
    exportedAt: IsoTimestampSchema,
    progress: ProgressStateSchema,
  })
  .describe('Versioned JSON backup file envelope wrapping exported learner progress.');

export const ProgressBackupInputSchema = z
  .union([ProgressBackupEnvelopeSchema, ProgressStateSchema])
  .describe(
    'Accepted JSON payload when importing progress (versioned backup envelope or raw ProgressState).',
  );

export const ThemeModeSchema = z
  .enum(['dark', 'light', 'system'])
  .describe('Preferred UI color theme; system follows the OS prefers-color-scheme setting.');

export const ReviewScopeSchema = z
  .enum(['all', 'course'])
  .describe('Default Home review pill scope: global interleaved across all cities or filtered to active city.');

export const MIN_AUDIO_LATENCY_MS = 0;
export const MAX_AUDIO_LATENCY_MS = 600;

export const AudioLatencyModeSchema = z
  .enum(['auto', 'manual'])
  .describe(
    'Visual-to-audio latency compensation mode: auto uses browser latency estimates, manual uses a saved ms offset.',
  );

export const SettingsSchema = z
  .object({
    version: z.literal(1),
    githubPat: z
      .string()
      .optional()
      .describe('Fine-grained GitHub PAT (contents: write, learn-hub repo only) for feedback uploads.'),
    githubOwner: z.string().min(1).default('FiniteZombie'),
    githubRepo: z.string().min(1).default('learn-hub'),
    dailyGoalXp: z.number().int().min(5).max(500).default(30),
    cropStatusBarDefault: z
      .boolean()
      .default(false)
      .describe('Default-off toggle that crops Android notification previews from shared screenshots when enabled.'),
    themeMode: ThemeModeSchema.default('dark').describe(
      'Preferred color theme (OLED dark default, crisp light, or follow system).',
    ),
    activeCourseId: CourseIdSchema.default('drum-sequencing').describe(
      'Most recently viewed city lane persisted across sessions.',
    ),
    reviewScope: ReviewScopeSchema.default('all').describe(
      'Global interleaved due queue across all courses or filtered to the active course.',
    ),
    audioLatencyMode: AudioLatencyModeSchema.default('auto').describe(
      'Audio visual-sync compensation mode (auto browser estimate or manual calibrated offset).',
    ),
    manualAudioLatencyMs: z
      .number()
      .finite()
      .transform((value) =>
        Math.min(MAX_AUDIO_LATENCY_MS, Math.max(MIN_AUDIO_LATENCY_MS, Math.round(value))),
      )
      .default(0)
      .describe(
        'Manual audio output latency compensation offset in milliseconds, integer-clamped to 0..600.',
      ),
    lastExportedAt: IsoTimestampSchema.optional(),
    backupNudgeDismissedAt: IsoTimestampSchema.optional().describe(
      'Timestamp when the weekly home-screen progress backup nudge was last dismissed.',
    ),
    lastSeenWhatsNewVersion: z.string().min(1).optional(),
  })
  .describe('Local device settings persisted in IndexedDB.');

export const FeedbackOutboxAttachmentSchema = z
  .object({
    filename: z.string().min(1),
    mimeType: z.string().min(1),
    croppedStatusBar: z.boolean(),
    base64Data: z
      .string()
      .min(1)
      .describe('Base64-encoded image payload queued locally for GitHub Contents API upload.'),
  })
  .describe('Queued image binary stored alongside a feedback outbox entry.');

export const FeedbackOutboxStatusSchema = z
  .enum(['queued', 'uploading', 'sent', 'failed'])
  .describe('Local upload lifecycle state; shipped status is derived by matching feedbackId against whats-new.json.');

export const FeedbackTriageStatusSchema = z
  .enum(['awaiting_triage', 'triaged'])
  .describe('Remote triage status derived from feedback branch inbox/ vs processed/ folders.');

export const FeedbackOutboxEntrySchema = z
  .object({
    id: FeedbackIdSchema,
    payload: FeedbackPayloadSchema,
    attachments: z.array(FeedbackOutboxAttachmentSchema).default([]),
    status: FeedbackOutboxStatusSchema.default('queued'),
    queuedAt: IsoTimestampSchema,
    sentAt: IsoTimestampSchema.optional(),
    triageStatus: FeedbackTriageStatusSchema.optional().describe(
      'Last known triage status from the feedback branch.',
    ),
    triageCheckedAt: IsoTimestampSchema.optional().describe(
      'ISO-8601 timestamp of the last feedback branch triage status check.',
    ),
    shippedInVersion: z.string().min(1).optional(),
    lastError: z.string().min(1).optional(),
    retryCount: z.number().int().min(0).default(0),
  })
  .describe('Offline feedback queue record stored in IndexedDB until committed to the feedback branch.');

export type ConceptProgress = z.infer<typeof ConceptProgressSchema>;
export type LessonProgress = z.infer<typeof LessonProgressSchema>;
export type ItemProgress = z.infer<typeof ItemProgressSchema>;
export type ProgressState = z.infer<typeof ProgressStateSchema>;
export type ProgressBackupEnvelope = z.infer<typeof ProgressBackupEnvelopeSchema>;
export type ProgressBackupInput = z.infer<typeof ProgressBackupInputSchema>;
export type ThemeMode = z.infer<typeof ThemeModeSchema>;
export type ReviewScope = z.infer<typeof ReviewScopeSchema>;
export type AudioLatencyMode = z.infer<typeof AudioLatencyModeSchema>;
export type Settings = z.infer<typeof SettingsSchema>;
export type FeedbackOutboxAttachment = z.infer<typeof FeedbackOutboxAttachmentSchema>;
export type FeedbackOutboxStatus = z.infer<typeof FeedbackOutboxStatusSchema>;
export type FeedbackTriageStatus = z.infer<typeof FeedbackTriageStatusSchema>;
export type FeedbackOutboxEntry = z.infer<typeof FeedbackOutboxEntrySchema>;
