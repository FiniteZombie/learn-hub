import { z } from 'zod';
import {
  CourseIdSchema,
  FeedbackIdSchema,
  LessonIdSchema,
  StepIdSchema,
} from './ids.ts';

export const FeedbackKindSchema = z
  .enum(['bug', 'feature'])
  .describe('Whether feedback reports a bug/lesson issue or proposes a feature/idea.');

export const FeedbackSourceSchema = z
  .enum(['flag_button', 'share_target', 'settings'])
  .describe('Whether feedback started from the in-lesson flag button, Android Share target, or settings.');

export const FeedbackTagSchema = z
  .enum([
    'confusing',
    'boring',
    'too_easy',
    'too_hard',
    'answer_seems_wrong',
    'sounds_bad',
    'new_feature',
    'ux_improvement',
    'course_idea',
    'sandbox_tool',
  ])
  .describe('Quick-tag buttons shown on the feedback form for bugs/lesson issues and feature requests.');

export const SafeAreaInsetsSchema = z
  .object({
    top: z.number().min(0),
    right: z.number().min(0),
    bottom: z.number().min(0),
    left: z.number().min(0),
  })
  .describe('Measured CSS env(safe-area-inset-*) values in CSS pixels.');

export const FeedbackDiagnosticsSchema = z
  .object({
    appVersion: z.string().min(1).describe('Deployed app version string.'),
    route: z.string().min(1).describe('Hash/path route active when feedback was opened.'),
    courseId: CourseIdSchema.optional(),
    lessonId: LessonIdSchema.optional(),
    stepId: StepIdSchema.optional(),
    itemContentHash: z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .optional(),
    itemAttempts: z
      .record(StepIdSchema, z.number().int().min(0))
      .default({})
      .describe('Map of itemId -> attempt count captured for triage context.'),
    viewport: z
      .object({
        width: z.number().positive(),
        height: z.number().positive(),
      })
      .describe('Actual CSS viewport dimensions reported by the device.'),
    dpr: z.number().positive().describe('window.devicePixelRatio at capture time.'),
    safeAreaInsets: SafeAreaInsetsSchema,
    userAgent: z.string().min(1).optional(),
    standalone: z.boolean().optional().describe('True when launched as an installed WebAPK.'),
  })
  .describe('Device and lesson diagnostics auto-attached to every feedback submission.');

export const FeedbackAttachmentMetaSchema = z
  .object({
    filename: z.string().min(1),
    mimeType: z.string().min(1),
    croppedStatusBar: z
      .boolean()
      .describe('True when the Android status bar region was cropped before upload.'),
  })
  .describe('Image metadata written into feedback.json; image bytes live beside it on the feedback branch.');

export const FeedbackPayloadSchema = z
  .object({
    id: FeedbackIdSchema,
    createdAt: z.string().min(1).describe('ISO-8601 submission timestamp.'),
    kind: FeedbackKindSchema.default('bug'),
    source: FeedbackSourceSchema,
    tags: z.array(FeedbackTagSchema).default([]),
    note: z.string().default(''),
    attachments: z.array(FeedbackAttachmentMetaSchema).default([]),
    diagnostics: FeedbackDiagnosticsSchema,
  })
  .refine(
    (payload) =>
      payload.tags.length > 0 ||
      payload.note.trim().length > 0 ||
      payload.attachments.length > 0,
    'Feedback must include at least one tag, note, or image attachment.',
  )
  .describe('JSON payload committed to inbox/<date>-<id>/feedback.json on the feedback branch.');

export type FeedbackKind = z.infer<typeof FeedbackKindSchema>;
export type FeedbackSource = z.infer<typeof FeedbackSourceSchema>;
export type FeedbackTag = z.infer<typeof FeedbackTagSchema>;
export type SafeAreaInsets = z.infer<typeof SafeAreaInsetsSchema>;
export type FeedbackDiagnostics = z.infer<typeof FeedbackDiagnosticsSchema>;
export type FeedbackAttachmentMeta = z.infer<typeof FeedbackAttachmentMetaSchema>;
export type FeedbackPayload = z.infer<typeof FeedbackPayloadSchema>;
