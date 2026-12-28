import { SWING_PRESET_IDS, SWING_PRESET_VALUES } from '../contract/index.ts';
import type {
  BlockResult,
  CompiledCourse,
  CompiledReviewPoolItem,
  ConceptProgress,
  DrumKit,
  ItemProgress,
  PatternAudioSpec,
  ProgressState,
  SwingPresetId,
} from '../contract/index.ts';
import {
  HEART_EARNED_PER_PASSED_REVIEW,
  LEITNER_BOX_DAYS,
  MAX_HEARTS,
  MAX_REVIEW_SESSION_ITEMS,
  REVIEW_PASS_XP,
} from './config.ts';
import { addDaysIso, getPreviousDateString, toLocalDateString } from './runner.ts';

export interface ReviewSessionItem {
  conceptId: string;
  item: CompiledReviewPoolItem;
  originalItemId: string;
  contentHash: string;
}

export interface ReviewOutcome {
  conceptId: string;
  itemId: string;
  passed: boolean;
  skipped: boolean;
  fromBox: number;
  toBox: number;
  nextDueAt: string;
  diagnosticTag?: string;
}

export interface ReviewSession {
  items: ReviewSessionItem[];
  index: number;
  completed: boolean;
  outcomes: ReviewOutcome[];
  passedCount: number;
  failedCount: number;
  skippedCount: number;
  xpEarned: number;
  heartsEarned: number;
}

export interface CreateReviewSessionOptions {
  nowIso?: string;
  rng?: () => number;
  maxItems?: number;
}

function clampRng(rng: () => number): number {
  const val = rng();
  if (!Number.isFinite(val)) {
    return 0;
  }
  return Math.min(0.999999, Math.max(0, val));
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function sampleInt(min: number, max: number, rng: () => number): number {
  return clamp(Math.round(min + clampRng(rng) * (max - min)), min, max);
}

function sampleSwing(min: number, max: number, rng: () => number): number {
  const raw = min + clampRng(rng) * (max - min);
  return clamp(Math.round(raw * 100) / 100, 0, 1);
}

function sampleKit(kits: readonly DrumKit[], rng: () => number): DrumKit {
  const idx = Math.floor(clampRng(rng) * kits.length);
  return kits[Math.min(kits.length - 1, idx)]!;
}

function nearestSwingPreset(value: number): SwingPresetId {
  let best: SwingPresetId = 'straight';
  let bestDist = Number.POSITIVE_INFINITY;
  for (const preset of SWING_PRESET_IDS) {
    const dist = Math.abs(SWING_PRESET_VALUES[preset] - value);
    if (dist < bestDist) {
      bestDist = dist;
      best = preset;
    }
  }
  return best;
}

function varyAudioSpec(
  audio: PatternAudioSpec,
  variation: NonNullable<CompiledReviewPoolItem['variation']>,
  rng: () => number,
  options: { varyBpm: boolean; varySwing: boolean },
): PatternAudioSpec {
  const next: PatternAudioSpec = { ...audio };
  if (variation.kits && variation.kits.length > 0) {
    next.kit = sampleKit(variation.kits, rng);
  }
  if (options.varyBpm && variation.bpm) {
    next.bpm = clamp(sampleInt(variation.bpm[0], variation.bpm[1], rng), 40, 220);
  }
  if (options.varySwing && variation.swing) {
    next.swing = sampleSwing(variation.swing[0], variation.swing[1], rng);
  }
  return next;
}

export function getDueConceptIds(
  progress: ProgressState,
  course?: CompiledCourse,
  nowIso: string = new Date().toISOString(),
): string[] {
  const due: Array<{ id: string; dueAt: string; box: number }> = [];
  for (const [conceptId, concept] of Object.entries(progress.concepts)) {
    if (course && course.pools[conceptId] === undefined) {
      continue;
    }
    if (concept.dueAt <= nowIso) {
      due.push({ id: conceptId, dueAt: concept.dueAt, box: concept.box });
    }
  }
  due.sort((a, b) => {
    if (a.dueAt !== b.dueAt) {
      return a.dueAt < b.dueAt ? -1 : 1;
    }
    if (a.box !== b.box) {
      return a.box - b.box;
    }
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
  return due.map((entry) => entry.id);
}

export function applyReviewVariation(
  item: CompiledReviewPoolItem,
  rng: () => number = Math.random,
): CompiledReviewPoolItem {
  const variation = item.variation;
  if (!variation) {
    return structuredClone(item);
  }

  switch (item.blockType) {
    case 'step_sequencer_16': {
      const nextProps = { ...item.props };
      if (variation.bpm) {
        nextProps.bpm = clamp(sampleInt(variation.bpm[0], variation.bpm[1], rng), 40, 220);
      }
      if (variation.swing) {
        nextProps.swing = sampleSwing(variation.swing[0], variation.swing[1], rng);
      }
      if (variation.kits && variation.kits.length > 0) {
        nextProps.kit = sampleKit(variation.kits, rng);
      }
      return {
        ...item,
        props: nextProps,
      };
    }

    case 'multiple_choice': {
      if (!item.props.audio) {
        return structuredClone(item);
      }
      return {
        ...item,
        props: {
          ...item.props,
          audio: varyAudioSpec(item.props.audio, variation, rng, {
            varyBpm: true,
            varySwing: true,
          }),
        },
      };
    }

    case 'audio_ab_compare': {
      const nextA: PatternAudioSpec = { ...item.props.clipA.audio };
      const nextB: PatternAudioSpec = { ...item.props.clipB.audio };

      if (variation.kits && variation.kits.length > 0) {
        const kit = sampleKit(variation.kits, rng);
        nextA.kit = kit;
        nextB.kit = kit;
      }

      if (variation.bpm && item.props.focusTag !== 'tempo') {
        const sampled = sampleInt(variation.bpm[0], variation.bpm[1], rng);
        const rawDelta = Math.round(sampled - nextA.bpm);
        const minDelta = Math.max(40 - nextA.bpm, 40 - nextB.bpm);
        const maxDelta = Math.min(220 - nextA.bpm, 220 - nextB.bpm);
        const delta = clamp(rawDelta, minDelta, maxDelta);
        nextA.bpm = clamp(nextA.bpm + delta, 40, 220);
        nextB.bpm = clamp(nextB.bpm + delta, 40, 220);
      }

      if (variation.swing && item.props.focusTag !== 'swing') {
        const swing = sampleSwing(variation.swing[0], variation.swing[1], rng);
        nextA.swing = swing;
        nextB.swing = swing;
      }

      return {
        ...item,
        props: {
          ...item.props,
          clipA: { ...item.props.clipA, audio: nextA },
          clipB: { ...item.props.clipB, audio: nextB },
        },
      };
    }

    case 'feel_matcher': {
      const nextProps = { ...item.props };
      if (variation.kits && variation.kits.length > 0) {
        nextProps.kit = sampleKit(variation.kits, rng);
      }
      if (variation.bpm && !item.judge.includes('bpm')) {
        const sampled = sampleInt(variation.bpm[0], variation.bpm[1], rng);
        const roundedBpm = clamp(Math.round(sampled / 5) * 5, 50, 210);
        nextProps.targetBpm = roundedBpm;
        nextProps.initialBpm = roundedBpm;
      }
      if (variation.swing && !item.judge.includes('swing')) {
        const sampledSwing = sampleSwing(variation.swing[0], variation.swing[1], rng);
        const preset = nearestSwingPreset(sampledSwing);
        nextProps.targetSwingPreset = preset;
        nextProps.initialSwingPreset = preset;
      }
      return {
        ...item,
        props: nextProps,
      };
    }
  }
}

export function createReviewSession(
  course: CompiledCourse,
  progress: ProgressState,
  options: CreateReviewSessionOptions = {},
): ReviewSession {
  const nowIso = options.nowIso ?? new Date().toISOString();
  const rng = options.rng ?? Math.random;
  const maxItems = options.maxItems ?? MAX_REVIEW_SESSION_ITEMS;

  const dueIds = getDueConceptIds(progress, course, nowIso).slice(0, Math.max(0, maxItems));
  const items: ReviewSessionItem[] = [];

  for (const conceptId of dueIds) {
    const pool = course.pools[conceptId];
    if (!pool || pool.items.length === 0) {
      continue;
    }
    const unskipped = pool.items.filter(
      (candidate) => progress.items[candidate.id]?.skippedContentHash !== candidate.contentHash,
    );
    const candidates = unskipped.length > 0 ? unskipped : pool.items;
    const pickedIndex = Math.floor(clampRng(rng) * candidates.length);
    const chosen = candidates[Math.min(candidates.length - 1, pickedIndex)]!;
    const varied = applyReviewVariation(chosen, rng);

    items.push({
      conceptId,
      item: varied,
      originalItemId: chosen.id,
      contentHash: chosen.contentHash,
    });
  }

  return {
    items,
    index: 0,
    completed: items.length === 0,
    outcomes: [],
    passedCount: 0,
    failedCount: 0,
    skippedCount: 0,
    xpEarned: 0,
    heartsEarned: 0,
  };
}

export function advanceReviewSession(
  session: ReviewSession,
  progress: ProgressState,
  result: BlockResult,
  now: Date = new Date(),
): { session: ReviewSession; progress: ProgressState } {
  const current = session.items[session.index];
  if (!current || session.completed) {
    return { session, progress };
  }

  const nowIso = now.toISOString();
  const today = toLocalDateString(now);

  const prevItem = progress.items[current.originalItemId] ?? {
    attempts: 0,
    passes: 0,
    fails: 0,
  };
  const nextItem: ItemProgress = {
    ...prevItem,
    attempts: prevItem.attempts + Math.max(0, result.attempts),
    passes: prevItem.passes + (result.passed ? 1 : 0),
    fails: prevItem.fails + (result.passed ? 0 : 1),
    ...(result.diagnosticTag !== undefined
      ? { lastDiagnosticTag: result.diagnosticTag }
      : {}),
  };

  const prevConcept = progress.concepts[current.conceptId];
  const fromBox = prevConcept?.box ?? 1;
  const toBox = result.passed ? Math.min(5, fromBox + 1) : Math.max(1, fromBox - 1);
  const intervalDays = LEITNER_BOX_DAYS[toBox - 1] ?? 1;
  const nextDueAt = addDaysIso(nowIso, intervalDays);

  const nextConcept: ConceptProgress = {
    box: toBox,
    dueAt: nextDueAt,
    lastReviewedAt: nowIso,
    passCount: (prevConcept?.passCount ?? 0) + (result.passed ? 1 : 0),
    failCount: (prevConcept?.failCount ?? 0) + (result.passed ? 0 : 1),
  };

  let nextHearts = progress.hearts;
  let heartGain = 0;
  let nextXp = progress.xp;
  let xpGain = 0;
  let nextDailyXp = progress.dailyXp;
  let nextDailyXpDate = progress.dailyXpDate;
  let nextStreakDays = progress.streakDays;
  let nextLastPracticeDate = progress.lastPracticeDate;

  if (result.passed) {
    nextHearts = Math.min(MAX_HEARTS, progress.hearts + HEART_EARNED_PER_PASSED_REVIEW);
    heartGain = nextHearts - progress.hearts;
    xpGain = REVIEW_PASS_XP;
    nextXp = progress.xp + REVIEW_PASS_XP;
    nextDailyXp =
      progress.dailyXpDate === today ? progress.dailyXp + REVIEW_PASS_XP : REVIEW_PASS_XP;
    nextDailyXpDate = today;

    if (progress.lastPracticeDate === today) {
      nextStreakDays = Math.max(1, progress.streakDays);
    } else if (progress.lastPracticeDate === getPreviousDateString(today)) {
      nextStreakDays = progress.streakDays + 1;
    } else {
      nextStreakDays = 1;
    }
    nextLastPracticeDate = today;
  } else {
    nextHearts = Math.max(0, progress.hearts - 1);
  }

  const outcome: ReviewOutcome = {
    conceptId: current.conceptId,
    itemId: current.originalItemId,
    passed: result.passed,
    skipped: false,
    fromBox,
    toBox,
    nextDueAt,
    ...(result.diagnosticTag !== undefined ? { diagnosticTag: result.diagnosticTag } : {}),
  };

  const nextIndex = session.index + 1;
  const completed = nextIndex >= session.items.length;

  return {
    session: {
      ...session,
      index: nextIndex,
      completed,
      outcomes: [...session.outcomes, outcome],
      passedCount: session.passedCount + (result.passed ? 1 : 0),
      failedCount: session.failedCount + (result.passed ? 0 : 1),
      xpEarned: session.xpEarned + xpGain,
      heartsEarned: session.heartsEarned + heartGain,
    },
    progress: {
      ...progress,
      concepts: {
        ...progress.concepts,
        [current.conceptId]: nextConcept,
      },
      items: {
        ...progress.items,
        [current.originalItemId]: nextItem,
      },
      hearts: nextHearts,
      xp: nextXp,
      dailyXp: nextDailyXp,
      ...(nextDailyXpDate !== undefined ? { dailyXpDate: nextDailyXpDate } : {}),
      streakDays: nextStreakDays,
      ...(nextLastPracticeDate !== undefined ? { lastPracticeDate: nextLastPracticeDate } : {}),
    },
  };
}

export function skipCurrentReviewItem(session: ReviewSession): ReviewSession {
  const current = session.items[session.index];
  if (!current || session.completed) {
    return session;
  }

  const nextIndex = session.index + 1;
  const outcome: ReviewOutcome = {
    conceptId: current.conceptId,
    itemId: current.originalItemId,
    passed: false,
    skipped: true,
    fromBox: 0,
    toBox: 0,
    nextDueAt: '',
  };

  return {
    ...session,
    index: nextIndex,
    completed: nextIndex >= session.items.length,
    outcomes: [...session.outcomes, outcome],
    skippedCount: session.skippedCount + 1,
  };
}
