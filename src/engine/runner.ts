import { BLOCK_CATALOG, ProgressStateSchema, SettingsSchema } from '../contract/index.ts';
import type {
  BlockResult,
  CompiledLesson,
  CompiledStep,
  ConceptProgress,
  IdsLedger,
  ItemProgress,
  LessonProgress,
  ProgressState,
  Settings,
  Step,
} from '../contract/index.ts';
import {
  DEFAULT_DAILY_GOAL_XP,
  EXPORT_NUDGE_DAYS,
  LEITNER_BOX_DAYS,
  LESSON_COMPLETION_XP,
  MAX_HEARTS,
} from './config.ts';

export interface LessonSession {
  lesson: CompiledLesson;
  steps: CompiledStep[];
  stepIndex: number;
  hadFailures: boolean;
  completed: boolean;
  results: Record<string, BlockResult>;
  skippedStepIds: string[];
}

export function toLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getPreviousDateString(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
  dt.setUTCDate(dt.getUTCDate() - 1);
  return dt.toISOString().slice(0, 10);
}

export function addDaysIso(baseIso: string, days: number): string {
  const ms = Date.parse(baseIso);
  const safeMs = Number.isFinite(ms) ? ms : Date.now();
  return new Date(safeMs + days * 86_400_000).toISOString();
}

export function createInitialProgress(today: string = toLocalDateString()): ProgressState {
  return ProgressStateSchema.parse({
    version: 1,
    concepts: {},
    lessons: {},
    items: {},
    xp: 0,
    hearts: MAX_HEARTS,
    heartsRefilledDate: today,
    streakDays: 0,
    dailyXp: 0,
    dailyXpDate: today,
  });
}

export function createDefaultSettings(): Settings {
  return SettingsSchema.parse({
    version: 1,
    githubOwner: 'FiniteZombie',
    githubRepo: 'learn-hub',
    dailyGoalXp: DEFAULT_DAILY_GOAL_XP,
    cropStatusBarDefault: true,
  });
}

export function resolveRenamedId(id: string, renameMap: Record<string, string>): string {
  let current = id;
  const visited = new Set<string>();
  while (!visited.has(current)) {
    visited.add(current);
    const next = renameMap[current];
    if (next === undefined) {
      break;
    }
    current = next;
  }
  return current;
}

function mergeConceptProgress(a: ConceptProgress, b: ConceptProgress): ConceptProgress {
  const lastReviewedAt =
    a.lastReviewedAt && b.lastReviewedAt
      ? a.lastReviewedAt >= b.lastReviewedAt
        ? a.lastReviewedAt
        : b.lastReviewedAt
      : (a.lastReviewedAt ?? b.lastReviewedAt);
  return {
    box: Math.max(a.box, b.box),
    dueAt: a.dueAt >= b.dueAt ? a.dueAt : b.dueAt,
    ...(lastReviewedAt !== undefined ? { lastReviewedAt } : {}),
    passCount: a.passCount + b.passCount,
    failCount: a.failCount + b.failCount,
  };
}

function mergeLessonProgress(a: LessonProgress, b: LessonProgress): LessonProgress {
  const newer = a.completedAt >= b.completedAt ? a : b;
  return {
    completedAt: newer.completedAt,
    completions: a.completions + b.completions,
    hadFailures: newer.hadFailures,
  };
}

export function migrateProgressWithLedger(
  progress: ProgressState,
  ledger: IdsLedger,
): { progress: ProgressState; changed: boolean } {
  let changed = false;
  const nextConcepts: Record<string, ConceptProgress> = {};
  for (const [rawId, entry] of Object.entries(progress.concepts)) {
    const targetId = resolveRenamedId(rawId, ledger.renamed.concepts);
    if (targetId !== rawId) {
      changed = true;
    }
    const existing = nextConcepts[targetId];
    nextConcepts[targetId] = existing ? mergeConceptProgress(existing, entry) : entry;
  }

  const nextLessons: Record<string, LessonProgress> = {};
  for (const [rawId, entry] of Object.entries(progress.lessons)) {
    const targetId = resolveRenamedId(rawId, ledger.renamed.lessons);
    if (targetId !== rawId) {
      changed = true;
    }
    const existing = nextLessons[targetId];
    nextLessons[targetId] = existing ? mergeLessonProgress(existing, entry) : entry;
  }

  if (!changed) {
    return { progress, changed: false };
  }

  return {
    progress: {
      ...progress,
      concepts: nextConcepts,
      lessons: nextLessons,
    },
    changed: true,
  };
}

export function clearStaleSkippedHashes(
  progress: ProgressState,
  itemHashes: Record<string, string>,
): { progress: ProgressState; changed: boolean } {
  let changed = false;
  const nextItems: Record<string, ItemProgress> = {};

  for (const [itemId, item] of Object.entries(progress.items)) {
    const compiledHash = itemHashes[itemId];
    if (
      item.skippedContentHash !== undefined &&
      compiledHash !== undefined &&
      item.skippedContentHash !== compiledHash
    ) {
      changed = true;
      const { skippedContentHash: _cleared, ...rest } = item;
      nextItems[itemId] = rest;
    } else {
      nextItems[itemId] = item;
    }
  }

  if (!changed) {
    return { progress, changed: false };
  }

  return {
    progress: {
      ...progress,
      items: nextItems,
    },
    changed: true,
  };
}

export function refillDailyHearts(
  progress: ProgressState,
  today: string = toLocalDateString(),
): { progress: ProgressState; changed: boolean } {
  if (progress.heartsRefilledDate === today) {
    return { progress, changed: false };
  }
  return {
    progress: {
      ...progress,
      hearts: MAX_HEARTS,
      heartsRefilledDate: today,
    },
    changed: true,
  };
}

export function isStepInteractive(step: Step | CompiledStep): boolean {
  return BLOCK_CATALOG[step.blockType].interactive;
}

export function createLessonSession(
  lesson: CompiledLesson,
  progress?: ProgressState,
): LessonSession {
  const skippedStepIds: string[] = [];
  const activeSteps: CompiledStep[] = [];

  for (const step of lesson.steps) {
    const skippedHash = progress?.items[step.id]?.skippedContentHash;
    if (skippedHash !== undefined && skippedHash === step.contentHash) {
      skippedStepIds.push(step.id);
      continue;
    }
    activeSteps.push(step);
  }

  return {
    lesson,
    steps: activeSteps,
    stepIndex: 0,
    hadFailures: false,
    completed: activeSteps.length === 0,
    results: {},
    skippedStepIds,
  };
}

export function applyStepResult(
  progress: ProgressState,
  step: CompiledStep,
  result: BlockResult,
): ProgressState {
  const interactive = isStepInteractive(step);
  const prevItem = progress.items[step.id] ?? {
    attempts: 0,
    passes: 0,
    fails: 0,
  };

  const nextItem: ItemProgress = {
    ...prevItem,
    attempts: prevItem.attempts + Math.max(0, result.attempts),
    passes: prevItem.passes + (result.passed ? 1 : 0),
    fails: prevItem.fails + (!result.passed && interactive ? 1 : 0),
    ...(result.diagnosticTag !== undefined
      ? { lastDiagnosticTag: result.diagnosticTag }
      : {}),
  };

  const nextHearts =
    interactive && !result.passed ? Math.max(0, progress.hearts - 1) : progress.hearts;

  return {
    ...progress,
    hearts: nextHearts,
    items: {
      ...progress.items,
      [step.id]: nextItem,
    },
  };
}

export function completeLesson(
  progress: ProgressState,
  lesson: CompiledLesson,
  hadFailures: boolean,
  now: Date = new Date(),
): ProgressState {
  const nowIso = now.toISOString();
  const today = toLocalDateString(now);
  const prevLesson = progress.lessons[lesson.id];

  const nextLessons: Record<string, LessonProgress> = {
    ...progress.lessons,
    [lesson.id]: {
      completedAt: nowIso,
      completions: (prevLesson?.completions ?? 0) + 1,
      hadFailures,
    },
  };

  const targetBox = hadFailures ? 1 : 2;
  const intervalDays = LEITNER_BOX_DAYS[targetBox - 1] ?? 1;
  const nextConcepts: Record<string, ConceptProgress> = { ...progress.concepts };

  for (const conceptId of lesson.teaches) {
    const prevConcept = nextConcepts[conceptId];
    nextConcepts[conceptId] = {
      box: targetBox,
      dueAt: addDaysIso(nowIso, intervalDays),
      lastReviewedAt: nowIso,
      passCount: (prevConcept?.passCount ?? 0) + (hadFailures ? 0 : 1),
      failCount: (prevConcept?.failCount ?? 0) + (hadFailures ? 1 : 0),
    };
  }

  const dailyXp =
    progress.dailyXpDate === today
      ? progress.dailyXp + LESSON_COMPLETION_XP
      : LESSON_COMPLETION_XP;

  let streakDays = progress.streakDays;
  if (progress.lastPracticeDate === today) {
    streakDays = Math.max(1, progress.streakDays);
  } else if (progress.lastPracticeDate === getPreviousDateString(today)) {
    streakDays = progress.streakDays + 1;
  } else {
    streakDays = 1;
  }

  return {
    ...progress,
    lessons: nextLessons,
    concepts: nextConcepts,
    xp: progress.xp + LESSON_COMPLETION_XP,
    dailyXp,
    dailyXpDate: today,
    streakDays,
    lastPracticeDate: today,
  };
}

export function advanceLessonSession(
  session: LessonSession,
  progress: ProgressState,
  result: BlockResult,
  now: Date = new Date(),
): { session: LessonSession; progress: ProgressState } {
  const currentStep = session.steps[session.stepIndex];
  if (!currentStep || session.completed) {
    return { session, progress };
  }

  const interactive = isStepInteractive(currentStep);
  const stepFailed = interactive && !result.passed;
  const nextHadFailures = session.hadFailures || stepFailed;
  const nextResults = { ...session.results, [currentStep.id]: result };

  let nextProgress = applyStepResult(progress, currentStep, result);
  const nextIndex = session.stepIndex + 1;
  const completed = nextIndex >= session.steps.length;

  if (completed) {
    nextProgress = completeLesson(nextProgress, session.lesson, nextHadFailures, now);
  }

  return {
    session: {
      ...session,
      stepIndex: nextIndex,
      hadFailures: nextHadFailures,
      completed,
      results: nextResults,
    },
    progress: nextProgress,
  };
}

export function refundWrongAnswerHeart(
  progress: ProgressState,
  itemId: string | undefined,
  itemContentHash: string | undefined,
): ProgressState {
  const nextHearts = Math.min(MAX_HEARTS, progress.hearts + 1);
  if (!itemId) {
    return { ...progress, hearts: nextHearts };
  }

  const prevItem = progress.items[itemId] ?? {
    attempts: 0,
    passes: 0,
    fails: 0,
  };

  const nextItem: ItemProgress = {
    ...prevItem,
    ...(itemContentHash !== undefined ? { skippedContentHash: itemContentHash } : {}),
  };

  return {
    ...progress,
    hearts: nextHearts,
    items: {
      ...progress.items,
      [itemId]: nextItem,
    },
  };
}

export function isLessonUnlocked(lesson: CompiledLesson, progress: ProgressState): boolean {
  return lesson.uses.every((conceptId) => (progress.concepts[conceptId]?.box ?? 0) >= 2);
}

export function countDueReviews(
  progress: ProgressState,
  nowIso: string = new Date().toISOString(),
): number {
  let count = 0;
  for (const concept of Object.values(progress.concepts)) {
    if (concept.dueAt <= nowIso) {
      count += 1;
    }
  }
  return count;
}

export function shouldNudgeExport(settings: Settings, now: Date = new Date()): boolean {
  if (!settings.lastExportedAt) {
    return false;
  }
  const lastMs = Date.parse(settings.lastExportedAt);
  if (!Number.isFinite(lastMs)) {
    return false;
  }
  return now.getTime() - lastMs >= EXPORT_NUDGE_DAYS * 86_400_000;
}

export function buildItemAttemptsMap(progress: ProgressState): Record<string, number> {
  const map: Record<string, number> = {};
  for (const [itemId, item] of Object.entries(progress.items)) {
    map[itemId] = item.attempts;
  }
  return map;
}
