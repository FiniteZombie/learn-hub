import { z } from 'zod';
import { FeedbackIdSchema, IdSchema } from './ids.ts';

const ISO_TIMESTAMP_WITH_TZ_REGEX =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;

export const ChangeEntryYamlSchema = z
  .object({
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Change entry date must use YYYY-MM-DD format.')
      .describe('Release/change date in YYYY-MM-DD format.'),
    timestamp: z
      .string()
      .regex(
        ISO_TIMESTAMP_WITH_TZ_REGEX,
        'Change entry timestamp must be ISO-8601 with explicit timezone (Z or ±HH:MM).',
      )
      .refine(
        (value) => !Number.isNaN(Date.parse(value)),
        'Change entry timestamp must be a valid calendar date and time.',
      )
      .optional()
      .describe(
        'Optional (recommended) ISO-8601 datetime with explicit timezone (UTC YYYY-MM-DDTHH:MM:SSZ recommended) for chronological sorting and local time display.',
      ),
    summary: z
      .string()
      .trim()
      .min(1)
      .describe('Short lowercase user-facing summary displayed in "what\'s new".'),
    feedbackIds: z
      .array(FeedbackIdSchema)
      .default([])
      .describe('Feedback item IDs addressed by this change; marks them "shipped" in the app.'),
    placeholders: z
      .array(z.string().trim().min(1))
      .default([])
      .describe('Temporary creative/copy/layout placeholders introduced by this PR for later feedback.'),
    version: z
      .string()
      .trim()
      .min(1)
      .optional()
      .describe('Optional app version tag associated with this entry.'),
  })
  .describe('Per-PR changelog fragment stored at changes/<slug>.yaml.');

export const CompiledWhatsNewEntrySchema = ChangeEntryYamlSchema.extend({
  slug: IdSchema.describe('Filename stem from changes/<slug>.yaml.'),
});

export const CompiledWhatsNewSchema = z
  .object({
    schemaVersion: z.literal(1),
    appVersion: z.string().min(1),
    entries: z.array(CompiledWhatsNewEntrySchema),
  })
  .describe('Compiled "what\'s new" feed emitted by scripts/compile-changes.ts.');

export type ChangeEntryYaml = z.infer<typeof ChangeEntryYamlSchema>;
export type CompiledWhatsNewEntry = z.infer<typeof CompiledWhatsNewEntrySchema>;
export type CompiledWhatsNew = z.infer<typeof CompiledWhatsNewSchema>;
