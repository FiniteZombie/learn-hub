import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { CompiledLesson, IdsLedger } from '../../src/contract/index.ts';
import { requestPersistentStorage } from '../../src/db/index.ts';
import {
  LESSON_COMPLETION_XP,
  MAX_HEARTS,
  advanceLessonSession,
  applyStepResult,
  clearStaleSkippedHashes,
  countDueReviews,
  createInitialProgress,
  createLessonSession,
  isLessonUnlocked,
  migrateProgressWithLedger,
  playPatternAudio,
  refillDailyHearts,
  refundWrongAnswerHeart,
  stopPatternAudio,
} from '../../src/engine/index.ts';

const HASH_A = 'a'.repeat(64);
const HASH_B = 'b'.repeat(64);
const HASH_C = 'c'.repeat(64);

const sampleLesson: CompiledLesson = {
  id: 'placeholder-loop',
  title: 'placeholder pulse check',
  summary: 'test lesson',
  estimatedMinutes: 3,
  teaches: ['pulse-check'],
  uses: [],
  steps: [
    {
      id: 'step-intro',
      blockType: 'markdown_callout',
      contentHash: HASH_A,
      props: {
        body: 'listen first',
        emphasis: 'neutral',
        ctaLabel: 'start',
      },
    },
    {
      id: 'step-mc',
      blockType: 'multiple_choice',
      contentHash: HASH_B,
      props: {
        prompt: 'how many steps in a beat?',
        options: [
          { id: 'two', label: '2' },
          { id: 'four', label: '4' },
        ],
        correctOptionId: 'four',
        explanation: 'four 16th steps per beat.',
        shuffleOptions: false,
      },
    },
  ],
};

describe('ID ledger migration', () => {
  it('migrates renamed concept and lesson IDs including chains and merges collisions', () => {
    const ledger: IdsLedger = {
      concepts: ['new-concept'],
      lessons: ['new-lesson'],
      renamed: {
        concepts: {
          'old-concept': 'mid-concept',
          'mid-concept': 'new-concept',
        },
        lessons: {
          'old-lesson': 'new-lesson',
        },
      },
      retired: { concepts: [], lessons: [] },
    };

    const initial = createInitialProgress('2026-12-27');
    initial.concepts['old-concept'] = {
      box: 2,
      dueAt: '2026-12-28T00:00:00.000Z',
      passCount: 2,
      failCount: 0,
    };
    initial.concepts['new-concept'] = {
      box: 1,
      dueAt: '2026-12-29T00:00:00.000Z',
      passCount: 1,
      failCount: 1,
    };
    initial.lessons['old-lesson'] = {
      completedAt: '2026-12-26T00:00:00.000Z',
      completions: 1,
      hadFailures: true,
    };
    initial.lessons['new-lesson'] = {
      completedAt: '2026-12-27T00:00:00.000Z',
      completions: 2,
      hadFailures: false,
    };

    const result = migrateProgressWithLedger(initial, ledger);
    assert.equal(result.changed, true);
    assert.equal(result.progress.concepts['old-concept'], undefined);
    assert.deepEqual(result.progress.concepts['new-concept'], {
      box: 2,
      dueAt: '2026-12-29T00:00:00.000Z',
      passCount: 3,
      failCount: 1,
    });
    assert.equal(result.progress.lessons['old-lesson'], undefined);
    assert.deepEqual(result.progress.lessons['new-lesson'], {
      completedAt: '2026-12-27T00:00:00.000Z',
      completions: 3,
      hadFailures: false,
    });
  });

  it('returns changed: false when no renamed keys are present', () => {
    const ledger: IdsLedger = {
      concepts: ['pulse-check'],
      lessons: ['placeholder-loop'],
      renamed: { concepts: {}, lessons: {} },
      retired: { concepts: [], lessons: [] },
    };
    const initial = createInitialProgress('2026-12-27');
    const result = migrateProgressWithLedger(initial, ledger);
    assert.equal(result.changed, false);
  });
});

describe('content-hash skip clearing and daily hearts', () => {
  it('clears skippedContentHash when compiled contentHash changes', () => {
    const initial = createInitialProgress('2026-12-27');
    initial.items['step-mc'] = {
      attempts: 3,
      passes: 0,
      fails: 1,
      skippedContentHash: HASH_B,
    };
    initial.items['step-intro'] = {
      attempts: 0,
      passes: 1,
      fails: 0,
      skippedContentHash: HASH_A,
    };

    const unchanged = clearStaleSkippedHashes(initial, {
      'step-mc': HASH_B,
      'step-intro': HASH_A,
    });
    assert.equal(unchanged.changed, false);

    const changed = clearStaleSkippedHashes(initial, {
      'step-mc': HASH_C,
      'step-intro': HASH_A,
    });
    assert.equal(changed.changed, true);
    assert.equal(changed.progress.items['step-mc']?.skippedContentHash, undefined);
    assert.equal(changed.progress.items['step-intro']?.skippedContentHash, HASH_A);
  });

  it('refills hearts when calendar date changes', () => {
    const initial = createInitialProgress('2026-12-26');
    initial.hearts = 1;

    const sameDay = refillDailyHearts(initial, '2026-12-26');
    assert.equal(sameDay.changed, false);
    assert.equal(sameDay.progress.hearts, 1);

    const nextDay = refillDailyHearts(initial, '2026-12-27');
    assert.equal(nextDay.changed, true);
    assert.equal(nextDay.progress.hearts, MAX_HEARTS);
    assert.equal(nextDay.progress.heartsRefilledDate, '2026-12-27');
  });
});

describe('lesson runner grading, hearts, XP, streak, and unlocks', () => {
  it('does not lose hearts on non-interactive steps and loses 1 heart on failed interactive steps', () => {
    const initial = createInitialProgress('2026-12-27');
    const afterCallout = applyStepResult(initial, sampleLesson.steps[0]!, {
      passed: false,
      attempts: 0,
    });
    assert.equal(afterCallout.hearts, MAX_HEARTS);

    const afterFail = applyStepResult(afterCallout, sampleLesson.steps[1]!, {
      passed: false,
      attempts: 3,
      diagnosticTag: 'confuses_beats',
    });
    assert.equal(afterFail.hearts, MAX_HEARTS - 1);
    assert.equal(afterFail.items['step-mc']?.fails, 1);
    assert.equal(afterFail.items['step-mc']?.lastDiagnosticTag, 'confuses_beats');
  });

  it('advances clean lesson to box 2, awards XP, and sets streak', () => {
    const now = new Date('2026-12-27T12:00:00.000Z');
    const initial = createInitialProgress('2026-12-26');
    initial.lastPracticeDate = '2026-12-26';
    initial.streakDays = 2;

    const session0 = createLessonSession(sampleLesson, initial);
    const step1 = advanceLessonSession(session0, initial, { passed: true, attempts: 0 }, now);
    assert.equal(step1.session.completed, false);
    assert.equal(step1.session.stepIndex, 1);

    const step2 = advanceLessonSession(
      step1.session,
      step1.progress,
      { passed: true, attempts: 1 },
      now,
    );
    assert.equal(step2.session.completed, true);
    assert.equal(step2.progress.xp, LESSON_COMPLETION_XP);
    assert.equal(step2.progress.dailyXp, LESSON_COMPLETION_XP);
    assert.equal(step2.progress.streakDays, 3);
    assert.equal(step2.progress.concepts['pulse-check']?.box, 2);
    assert.equal(step2.progress.lessons['placeholder-loop']?.hadFailures, false);
    assert.equal(step2.progress.hearts, MAX_HEARTS);
  });

  it('places concept in box 1 when any interactive step failed', () => {
    const now = new Date('2026-12-27T12:00:00.000Z');
    const initial = createInitialProgress('2026-12-27');
    const session0 = createLessonSession(sampleLesson, initial);
    const step1 = advanceLessonSession(session0, initial, { passed: true, attempts: 0 }, now);
    const step2 = advanceLessonSession(
      step1.session,
      step1.progress,
      { passed: false, attempts: 3 },
      now,
    );
    assert.equal(step2.session.completed, true);
    assert.equal(step2.progress.hearts, MAX_HEARTS - 1);
    assert.equal(step2.progress.concepts['pulse-check']?.box, 1);
    assert.equal(step2.progress.lessons['placeholder-loop']?.hadFailures, true);
  });

  it('skips items whose skippedContentHash matches current hash and refunds heart', () => {
    const initial = createInitialProgress('2026-12-27');
    initial.hearts = 3;
    const refunded = refundWrongAnswerHeart(initial, 'step-mc', HASH_B);
    assert.equal(refunded.hearts, 4);
    assert.equal(refunded.items['step-mc']?.skippedContentHash, HASH_B);

    const session = createLessonSession(sampleLesson, refunded);
    assert.deepEqual(session.skippedStepIds, ['step-mc']);
    assert.equal(session.steps.length, 1);
  });

  it('checks prerequisite unlocks and due reviews count', () => {
    const lockedLesson: CompiledLesson = {
      ...sampleLesson,
      id: 'next-lesson',
      uses: ['pulse-check'],
    };
    const initial = createInitialProgress('2026-12-27');
    assert.equal(isLessonUnlocked(lockedLesson, initial), false);

    initial.concepts['pulse-check'] = {
      box: 2,
      dueAt: '2026-12-27T00:00:00.000Z',
      passCount: 1,
      failCount: 0,
    };
    assert.equal(isLessonUnlocked(lockedLesson, initial), true);
    assert.equal(countDueReviews(initial, '2026-12-27T12:00:00.000Z'), 1);
    assert.equal(countDueReviews(initial, '2026-12-26T12:00:00.000Z'), 0);
  });
});

describe('browser-optional storage and audio helpers', () => {
  it('requestPersistentStorage handles missing, resolving, and rejecting APIs safely', async () => {
    assert.equal(await requestPersistentStorage({}), false);
    assert.equal(
      await requestPersistentStorage({ persist: async () => true }),
      true,
    );
    assert.equal(
      await requestPersistentStorage({
        persist: async () => {
          throw new Error('blocked');
        },
      }),
      false,
    );
  });

  it('playPatternAudio and stopPatternAudio are safe no-ops without AudioContext', async () => {
    await playPatternAudio({
      bpm: 100,
      swing: 0,
      bars: 1,
      kit: '808',
      tracks: { kick: 'X...|X...|X...|X...' },
    });
    stopPatternAudio();
  });
});
