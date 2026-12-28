import { z } from 'zod';
import { IdSchema } from './ids.ts';

export const IsoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must use YYYY-MM-DD format.')
  .describe('Calendar date in YYYY-MM-DD format.');

export const RoadmapItemStatusSchema = z
  .enum(['done', 'in_progress', 'planned', 'deferred'])
  .describe('Lifecycle status of a capability or milestone on the roadmap.');

export const RoadmapSessionStatusSchema = z
  .enum(['done', 'in_progress', 'next', 'planned'])
  .describe('Execution status of a driver session. At most one session may be "next".');

const NonEmptyStringSchema = z.string().trim().min(1);

const PromptStringSchema = z
  .string()
  .min(1)
  .refine((value) => value.trim().length > 0, 'Prompt must not be blank.');

export const RoadmapItemSchema = z
  .object({
    id: IdSchema.describe('Unique identifier for this roadmap item.'),
    title: NonEmptyStringSchema.describe('Concise lowercase title for the item.'),
    phase: NonEmptyStringSchema.describe('Phase label such as "phase 0", "phase 3", or "deferred".'),
    status: RoadmapItemStatusSchema,
    summary: NonEmptyStringSchema.describe('Plain-English summary of what this item delivers or defers.'),
    scope: z
      .array(NonEmptyStringSchema)
      .min(1)
      .describe('Specific capabilities included (or explicitly deferred) so feedback triage can detect coverage.'),
    sessionId: IdSchema.optional().describe('Driver session ID responsible for delivering this item, if any.'),
    docsRefs: z
      .array(NonEmptyStringSchema)
      .default([])
      .describe('Repo-relative documentation or RFC paths relevant to this item.'),
    prNumbers: z
      .array(z.number().int().positive())
      .optional()
      .describe('Merged GitHub PR numbers that delivered this item.'),
  })
  .describe('Tracked milestone, feature, unit, or deferred capability in the roadmap.');

export const RoadmapSessionSchema = z
  .object({
    id: IdSchema.describe('Unique identifier for this session (e.g. "session-8").'),
    number: z.number().int().positive().describe('Sequential human-facing session number.'),
    title: NonEmptyStringSchema.describe('Short descriptive session title.'),
    phase: NonEmptyStringSchema.describe('Phase this session belongs to.'),
    status: RoadmapSessionStatusSchema,
    summary: NonEmptyStringSchema.describe('One-line goal and rationale for running this session.'),
    where: NonEmptyStringSchema.describe('Where the session runs (e.g. laptop path or Remote Agent).'),
    model: NonEmptyStringSchema.describe('Recommended agent/model configuration for this session.'),
    command: NonEmptyStringSchema.optional().describe('Slash command used to launch the session, if any.'),
    prompt: PromptStringSchema.optional().describe('Copy-ready prompt for the session, preserving line breaks.'),
    ownerNextSteps: z
      .array(NonEmptyStringSchema)
      .default([])
      .describe('Manual owner follow-ups after the session completes (empty when none are needed).'),
    coversRoadmapIds: z
      .array(IdSchema)
      .default([])
      .describe('IDs of roadmapItems addressed by this session.'),
    prNumbers: z
      .array(z.number().int().positive())
      .optional()
      .describe('Merged GitHub PR numbers produced by this session.'),
    completedAt: IsoDateSchema.optional().describe('YYYY-MM-DD date when this session completed.'),
  })
  .describe('Self-contained fresh-conversation driver session.');

export const ModelRoutingRuleSchema = z
  .object({
    role: NonEmptyStringSchema.describe('Workflow shape (e.g. single-thread, swarm, deep timing).'),
    model: NonEmptyStringSchema.describe('Exact model or Orchestrator configuration.'),
    when: NonEmptyStringSchema.describe('When to pick this configuration.'),
  })
  .describe('Model selection guidance for running learn-hub sessions.');

export const OperatingRulesSchema = z
  .object({
    summary: NonEmptyStringSchema.optional().describe('Optional framing sentence for the rules.'),
    principles: z
      .array(NonEmptyStringSchema)
      .min(1)
      .describe('Core operating rules for unsupervised ship-first execution.'),
    models: z
      .array(ModelRoutingRuleSchema)
      .min(1)
      .describe('Model routing table matching the owner workflow.'),
  })
  .describe('Session execution rules and model defaults.');

export const SetupGroupSchema = z
  .object({
    id: IdSchema.describe('Unique identifier for this one-time setup group.'),
    title: NonEmptyStringSchema.describe('Setup surface name (e.g. Antigravity laptop, GitHub, Remote).'),
    description: NonEmptyStringSchema.optional().describe('Optional context for this setup group.'),
    steps: z
      .array(NonEmptyStringSchema)
      .min(1)
      .describe('Ordered one-time setup steps.'),
  })
  .describe('One-time environment setup checklist group.');

export const SteadyStateEntrySchema = z
  .object({
    id: IdSchema.describe('Unique identifier for this steady-state or future-course guide entry.'),
    title: NonEmptyStringSchema.describe('Concise lowercase title for this recurring workflow.'),
    description: NonEmptyStringSchema.describe('When and how to use this workflow.'),
    where: NonEmptyStringSchema.optional().describe('Where this workflow runs.'),
    model: NonEmptyStringSchema.optional().describe('Recommended model configuration.'),
    command: NonEmptyStringSchema.optional().describe('Slash command, if applicable.'),
    prompt: PromptStringSchema.optional().describe('Copy-ready template prompt or command.'),
    bullets: z
      .array(NonEmptyStringSchema)
      .default([])
      .describe('Supporting steps or scenarios for this workflow.'),
  })
  .describe('Recurring post-bootstrap workflow or Phase 4 template entry.');

export const RoadmapPlanSchema = z
  .object({
    version: z.literal(1).describe('Schema version for roadmap/plan.yaml.'),
    updatedAt: IsoDateSchema.describe('Date of the latest roadmap update.'),
    currentPhase: NonEmptyStringSchema.describe('Human-readable summary of the active project phase.'),
    nextSessionId: IdSchema.describe('Session ID to run next; must resolve to an entry in sessions.'),
    defaultExecutionAgent: NonEmptyStringSchema.describe('Default single-thread execution agent.'),
    operatingRules: OperatingRulesSchema,
    setupGroups: z.array(SetupGroupSchema).min(1),
    roadmapItems: z.array(RoadmapItemSchema).min(1),
    sessions: z.array(RoadmapSessionSchema).min(1),
    steadyState: z.array(SteadyStateEntrySchema).min(1),
  })
  .describe('Single source of truth for the learn-hub roadmap, driver sessions, setup, and rules.');

export type RoadmapItemStatus = z.infer<typeof RoadmapItemStatusSchema>;
export type RoadmapSessionStatus = z.infer<typeof RoadmapSessionStatusSchema>;
export type RoadmapItem = z.infer<typeof RoadmapItemSchema>;
export type RoadmapSession = z.infer<typeof RoadmapSessionSchema>;
export type ModelRoutingRule = z.infer<typeof ModelRoutingRuleSchema>;
export type OperatingRules = z.infer<typeof OperatingRulesSchema>;
export type SetupGroup = z.infer<typeof SetupGroupSchema>;
export type SteadyStateEntry = z.infer<typeof SteadyStateEntrySchema>;
export type RoadmapPlan = z.infer<typeof RoadmapPlanSchema>;
