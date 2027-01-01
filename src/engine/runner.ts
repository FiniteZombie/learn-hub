import { BLOCK_CATALOG, ProgressStateSchema, SettingsSchema } from '../contract/index.ts';
import type {
  BlockResult,
  CompiledCourse,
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
  INITIAL_TEACH_CLEAN_BOX,
  INITIAL_TEACH_FAIL_BOX,
  LEITNER_BOX_DAYS,
  LESSON_COMPLETION_XP,
  MAX_HEARTS,
  UNLOCK_MIN_BOX,
} from './config.ts';
import { scheduleStudyDayDueAt, toLocalDateString, toStudyDateString } from './schedule.ts';

export { toLocalDateString };

export interface LessonSession {
  lesson: CompiledLesson;
  steps: CompiledStep[];
  stepIndex: number;
  hadFailures: boolean;
  completed: boolean;
  results: Record<string, BlockResult>;
  skippedStepIds: string[];
}

export interface HomeLessonSelection {
  lesson: CompiledLesson;
  unlocked: boolean;
  completed: boolean;
  missingPrereqIds: string[];
  blockedByZeroHearts: boolean;
}

export interface MissingPrereqDetail {
  conceptId: string;
  title: string;
  box: number;
  requiredBox: number;
  dueAt?: string;
  isDueNow: boolean;
  practicedToday: boolean;
  teachingLessonId?: string;
  teachingCourseId?: string;
  isCrossCourse?: boolean;
}

export interface UpcomingReviewInfo {
  conceptId: string;
  title: string;
  box: number;
  dueAt: string;
}

export interface DailyGoalProgress {
  earnedXp: number;
  goalXp: number;
  reached: boolean;
  ratio: number;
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
    cropStatusBarDefault: false,
    themeMode: 'dark',
    activeCourseId: 'drum-sequencing',
    reviewScope: 'all',
    audioLatencyMode: 'auto',
    manualAudioLatencyMs: 0,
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
  const lastPracticedAt =
    a.lastPracticedAt && b.lastPracticedAt
      ? a.lastPracticedAt >= b.lastPracticedAt
        ? a.lastPracticedAt
        : b.lastPracticedAt
      : (a.lastPracticedAt ?? b.lastPracticedAt);
  return {
    box: Math.max(a.box, b.box),
    dueAt: a.dueAt >= b.dueAt ? a.dueAt : b.dueAt,
    ...(lastReviewedAt !== undefined ? { lastReviewedAt } : {}),
    ...(lastPracticedAt !== undefined ? { lastPracticedAt } : {}),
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
  const retiredConcepts = new Set(ledger.retired.concepts);
  const retiredLessons = new Set(ledger.retired.lessons);

  const nextConcepts: Record<string, ConceptProgress> = {};
  for (const [rawId, entry] of Object.entries(progress.concepts)) {
    const targetId = resolveRenamedId(rawId, ledger.renamed.concepts);
    if (targetId !== rawId) {
      changed = true;
    }
    if (retiredConcepts.has(targetId) || retiredConcepts.has(rawId)) {
      changed = true;
      continue;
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
    if (retiredLessons.has(targetId) || retiredLessons.has(rawId)) {
      changed = true;
      continue;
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

export function skipCurrentLessonStep(session: LessonSession): LessonSession {
  const currentStep = session.steps[session.stepIndex];
  if (!currentStep || session.completed) {
    return session;
  }
  const nextIndex = session.stepIndex + 1;
  return {
    ...session,
    stepIndex: nextIndex,
    completed: nextIndex >= session.steps.length,
    skippedStepIds: [...session.skippedStepIds, currentStep.id],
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

  const nextConcepts: Record<string, ConceptProgress> = { ...progress.concepts };

  for (const conceptId of lesson.teaches) {
    const prevConcept = nextConcepts[conceptId];
    if (hadFailures) {
      const targetBox = INITIAL_TEACH_FAIL_BOX;
      const intervalDays = LEITNER_BOX_DAYS[targetBox - 1] ?? 1;
      nextConcepts[conceptId] = {
        box: targetBox,
        dueAt: scheduleStudyDayDueAt(now, intervalDays),
        lastReviewedAt: nowIso,
        ...(prevConcept?.lastPracticedAt !== undefined
          ? { lastPracticedAt: prevConcept.lastPracticedAt }
          : {}),
        passCount: prevConcept?.passCount ?? 0,
        failCount: (prevConcept?.failCount ?? 0) + 1,
      };
    } else if (!prevConcept) {
      const targetBox = INITIAL_TEACH_CLEAN_BOX;
      const intervalDays = LEITNER_BOX_DAYS[targetBox - 1] ?? 3;
      nextConcepts[conceptId] = {
        box: targetBox,
        dueAt: scheduleStudyDayDueAt(now, intervalDays),
        lastReviewedAt: nowIso,
        passCount: 1,
        failCount: 0,
      };
    } else if (prevConcept.box < INITIAL_TEACH_CLEAN_BOX) {
      if (prevConcept.dueAt > nowIso) {
        // Same-day clean replay before consolidation cannot bypass Leitner spacing to unlock box 2.
        nextConcepts[conceptId] = {
          ...prevConcept,
          lastPracticedAt: nowIso,
        };
      } else {
        const targetBox = INITIAL_TEACH_CLEAN_BOX;
        const intervalDays = LEITNER_BOX_DAYS[targetBox - 1] ?? 3;
        nextConcepts[conceptId] = {
          box: targetBox,
          dueAt: scheduleStudyDayDueAt(now, intervalDays),
          lastReviewedAt: nowIso,
          ...(prevConcept.lastPracticedAt !== undefined
            ? { lastPracticedAt: prevConcept.lastPracticedAt }
            : {}),
          passCount: prevConcept.passCount + 1,
          failCount: prevConcept.failCount,
        };
      }
    } else if (prevConcept.dueAt > nowIso) {
      nextConcepts[conceptId] = {
        ...prevConcept,
        lastPracticedAt: nowIso,
      };
    } else {
      const intervalDays = LEITNER_BOX_DAYS[prevConcept.box - 1] ?? 3;
      nextConcepts[conceptId] = {
        box: prevConcept.box,
        dueAt: scheduleStudyDayDueAt(now, intervalDays),
        lastReviewedAt: nowIso,
        ...(prevConcept.lastPracticedAt !== undefined
          ? { lastPracticedAt: prevConcept.lastPracticedAt }
          : {}),
        passCount: prevConcept.passCount + 1,
        failCount: prevConcept.failCount,
      };
    }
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
  return lesson.uses.every((conceptId) => (progress.concepts[conceptId]?.box ?? 0) >= UNLOCK_MIN_BOX);
}

export function getOrderedCourseLessons(course: CompiledCourse): CompiledLesson[] {
  const seen = new Set<string>();
  const ordered: CompiledLesson[] = [];
  for (const unit of course.units) {
    for (const lessonId of unit.lessonIds) {
      if (seen.has(lessonId)) {
        continue;
      }
      const lesson = course.lessons[lessonId];
      if (lesson) {
        seen.add(lessonId);
        ordered.push(lesson);
      }
    }
  }
  return ordered;
}

export function selectHomeLesson(
  course: CompiledCourse,
  progress: ProgressState,
): HomeLessonSelection | undefined {
  const ordered = getOrderedCourseLessons(course);
  if (ordered.length === 0) {
    return undefined;
  }

  const getMissingPrereqs = (lesson: CompiledLesson): string[] =>
    lesson.uses.filter((conceptId) => (progress.concepts[conceptId]?.box ?? 0) < UNLOCK_MIN_BOX);

  const firstUncompletedUnlocked = ordered.find(
    (lesson) => progress.lessons[lesson.id] === undefined && isLessonUnlocked(lesson, progress),
  );
  if (firstUncompletedUnlocked) {
    return {
      lesson: firstUncompletedUnlocked,
      unlocked: true,
      completed: false,
      missingPrereqIds: [],
      blockedByZeroHearts: progress.hearts === 0,
    };
  }

  const firstUncompleted = ordered.find((lesson) => progress.lessons[lesson.id] === undefined);
  if (firstUncompleted) {
    return {
      lesson: firstUncompleted,
      unlocked: false,
      completed: false,
      missingPrereqIds: getMissingPrereqs(firstUncompleted),
      blockedByZeroHearts: progress.hearts === 0,
    };
  }

  const practiceLesson = ordered.find((lesson) => isLessonUnlocked(lesson, progress)) ?? ordered[0]!;
  const missingPrereqIds = getMissingPrereqs(practiceLesson);
  return {
    lesson: practiceLesson,
    unlocked: missingPrereqIds.length === 0,
    completed: true,
    missingPrereqIds,
    blockedByZeroHearts: false,
  };
}

function toCourseList(
  input?: CompiledCourse | readonly CompiledCourse[],
): readonly CompiledCourse[] | undefined {
  if (!input) return undefined;
  return Array.isArray(input) ? input : [input as CompiledCourse];
}

function conceptInCoursesPools(
  conceptId: string,
  courses: readonly CompiledCourse[],
): boolean {
  return courses.some((course) => course.pools[conceptId] !== undefined);
}

export function countDueReviews(
  progress: ProgressState,
  nowIso: string = new Date().toISOString(),
  courseOrCourses?: CompiledCourse | readonly CompiledCourse[],
): number {
  const courses = toCourseList(courseOrCourses);
  let count = 0;
  for (const [conceptId, concept] of Object.entries(progress.concepts)) {
    if (courses && !conceptInCoursesPools(conceptId, courses)) {
      continue;
    }
    if (concept.dueAt <= nowIso) {
      count += 1;
    }
  }
  return count;
}

export function getMissingPrereqDetails(
  course: CompiledCourse,
  progress: ProgressState,
  lesson: CompiledLesson,
  now: Date = new Date(),
  allCourses?: readonly CompiledCourse[],
): MissingPrereqDetail[] {
  const safeNow = Number.isFinite(now.getTime()) ? now : new Date();
  const nowIso = safeNow.toISOString();
  const todayStudy = toStudyDateString(safeNow);
  const scopeCourses = allCourses && allCourses.length > 0 ? allCourses : [course];

  const conceptTitles = new Map<string, string>();
  const teachingLessonByConcept = new Map<string, string>();
  const teachingCourseByConcept = new Map<string, string>();

  for (const scopeCourse of scopeCourses) {
    for (const c of scopeCourse.concepts) {
      if (!conceptTitles.has(c.id)) {
        conceptTitles.set(c.id, c.title);
      }
    }
    const orderedLessons = getOrderedCourseLessons(scopeCourse);
    for (const candidate of orderedLessons) {
      for (const taughtId of candidate.teaches) {
        if (!teachingLessonByConcept.has(taughtId)) {
          teachingLessonByConcept.set(taughtId, candidate.id);
          teachingCourseByConcept.set(taughtId, scopeCourse.id);
        }
      }
    }
  }

  const missing: MissingPrereqDetail[] = [];
  const seen = new Set<string>();
  for (const conceptId of lesson.uses) {
    if (seen.has(conceptId)) {
      continue;
    }
    seen.add(conceptId);
    const entry = progress.concepts[conceptId];
    const box = entry?.box ?? 0;
    if (box >= UNLOCK_MIN_BOX) {
      continue;
    }
    const practicedAtDate = entry?.lastPracticedAt ? new Date(entry.lastPracticedAt) : null;
    const practicedToday = Boolean(
      practicedAtDate &&
        Number.isFinite(practicedAtDate.getTime()) &&
        toStudyDateString(practicedAtDate) === todayStudy,
    );
    const teachingLessonId = teachingLessonByConcept.get(conceptId);
    const teachingCourseId = teachingCourseByConcept.get(conceptId);
    const isCrossCourse =
      teachingCourseId !== undefined && teachingCourseId !== course.id;
    missing.push({
      conceptId,
      title: conceptTitles.get(conceptId) ?? conceptId,
      box,
      requiredBox: UNLOCK_MIN_BOX,
      ...(entry?.dueAt !== undefined ? { dueAt: entry.dueAt } : {}),
      isDueNow: Boolean(entry && entry.dueAt <= nowIso),
      practicedToday,
      ...(teachingLessonId !== undefined ? { teachingLessonId } : {}),
      ...(teachingCourseId !== undefined ? { teachingCourseId } : {}),
      ...(isCrossCourse ? { isCrossCourse: true } : {}),
    });
  }

  missing.sort((a, b) => {
    if (a.isDueNow !== b.isDueNow) {
      return a.isDueNow ? -1 : 1;
    }
    if (a.dueAt !== undefined && b.dueAt !== undefined && a.dueAt !== b.dueAt) {
      return a.dueAt < b.dueAt ? -1 : 1;
    }
    if (a.dueAt !== undefined && b.dueAt === undefined) {
      return -1;
    }
    if (a.dueAt === undefined && b.dueAt !== undefined) {
      return 1;
    }
    return a.conceptId < b.conceptId ? -1 : a.conceptId > b.conceptId ? 1 : 0;
  });

  return missing;
}

export function getNextUpcomingReview(
  progress: ProgressState,
  courseOrCourses?: CompiledCourse | readonly CompiledCourse[],
  nowIso: string = new Date().toISOString(),
): UpcomingReviewInfo | undefined {
  const courses = toCourseList(courseOrCourses);
  const conceptTitles = new Map<string, string>();
  if (courses) {
    for (const c of courses) {
      for (const def of c.concepts) {
        if (!conceptTitles.has(def.id)) {
          conceptTitles.set(def.id, def.title);
        }
      }
    }
  }
  let best: UpcomingReviewInfo | undefined;

  for (const [conceptId, concept] of Object.entries(progress.concepts)) {
    if (courses && !conceptInCoursesPools(conceptId, courses)) {
      continue;
    }
    if (concept.dueAt <= nowIso) {
      continue;
    }
    const candidate: UpcomingReviewInfo = {
      conceptId,
      title: conceptTitles.get(conceptId) ?? conceptId,
      box: concept.box,
      dueAt: concept.dueAt,
    };
    if (!best) {
      best = candidate;
      continue;
    }
    if (candidate.dueAt !== best.dueAt) {
      if (candidate.dueAt < best.dueAt) {
        best = candidate;
      }
      continue;
    }
    if (candidate.box !== best.box) {
      if (candidate.box < best.box) {
        best = candidate;
      }
      continue;
    }
    if (candidate.conceptId < best.conceptId) {
      best = candidate;
    }
  }

  return best;
}

export function getDailyGoalProgress(
  progress: ProgressState,
  settings: Settings,
  today: string = toLocalDateString(),
): DailyGoalProgress {
  const earnedXp = progress.dailyXpDate === today ? progress.dailyXp : 0;
  const goalXp = settings.dailyGoalXp;
  const ratio = goalXp > 0 ? Math.min(1, earnedXp / goalXp) : 1;
  return {
    earnedXp,
    goalXp,
    reached: earnedXp >= goalXp,
    ratio,
  };
}

export function shouldNudgeExport(
  settings: Settings,
  now: Date = new Date(),
  progress?: ProgressState,
): boolean {
  const thresholdMs = EXPORT_NUDGE_DAYS * 86_400_000;
  const nowMs = now.getTime();

  if (settings.backupNudgeDismissedAt) {
    const dismissedMs = Date.parse(settings.backupNudgeDismissedAt);
    if (Number.isFinite(dismissedMs) && nowMs - dismissedMs < thresholdMs) {
      return false;
    }
  }

  if (settings.lastExportedAt) {
    const lastMs = Date.parse(settings.lastExportedAt);
    if (!Number.isFinite(lastMs)) {
      return false;
    }
    return nowMs - lastMs >= thresholdMs;
  }

  if (!progress) {
    return false;
  }

  let earliestMs = Number.POSITIVE_INFINITY;
  for (const lesson of Object.values(progress.lessons)) {
    const completedMs = Date.parse(lesson.completedAt);
    if (Number.isFinite(completedMs) && completedMs < earliestMs) {
      earliestMs = completedMs;
    }
  }
  if (!Number.isFinite(earliestMs)) {
    return false;
  }
  return nowMs - earliestMs >= thresholdMs;
}

export function buildItemAttemptsMap(progress: ProgressState): Record<string, number> {
  const map: Record<string, number> = {};
  for (const [itemId, item] of Object.entries(progress.items)) {
    map[itemId] = item.attempts;
  }
  return map;
}
