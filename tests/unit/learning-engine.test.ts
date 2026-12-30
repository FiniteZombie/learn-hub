import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type {
  CompiledCourse,
  CompiledLesson,
  CompiledReviewPoolItem,
  IdsLedger,
} from '../../src/contract/index.ts';
import {
  DAILY_GOAL_OPTIONS,
  DEFAULT_DAILY_GOAL_XP,
  EXPORT_NUDGE_DAYS,
  HEART_EARNED_PER_PASSED_REVIEW,
  INITIAL_TEACH_CLEAN_BOX,
  INITIAL_TEACH_FAIL_BOX,
  LEITNER_BOX_DAYS,
  LESSON_COMPLETION_XP,
  MAX_HEARTS,
  MAX_REVIEW_SESSION_ITEMS,
  MAX_STEP_ATTEMPTS,
  MIN_SPACED_CONSOLIDATION_HOURS,
  PRACTICE_COMPLETION_HEART_GAIN,
  PRACTICE_PASS_XP,
  PRACTICE_SESSION_MAX_ITEMS,
  PRACTICE_TARGET_ITEMS_PER_CONCEPT,
  REVIEW_PASS_XP,
  STUDY_DAY_ROLLOVER_HOUR,
  UNLOCK_MIN_BOX,
  advanceLessonSession,
  advanceReviewSession,
  applyReviewVariation,
  clearStaleSkippedHashes,
  completeLesson,
  countDueReviews,
  createDefaultSettings,
  createInitialProgress,
  createLessonSession,
  createReviewSession,
  getDailyGoalProgress,
  getDueConceptIds,
  getOrderedCourseLessons,
  gradeFeelMatcher,
  gradeSequencerPattern,
  isLessonUnlocked,
  migrateProgressWithLedger,
  refillDailyHearts,
  refundWrongAnswerHeart,
  scheduleStudyDayDueAt,
  selectHomeLesson,
  shouldNudgeExport,
  skipCurrentLessonStep,
  skipCurrentReviewItem,
} from '../../src/engine/index.ts';

const HASH_1 = '1'.repeat(64);
const HASH_2 = '2'.repeat(64);
const HASH_3 = '3'.repeat(64);

function fixedRng(values: number[]): () => number {
  let idx = 0;
  return () => {
    const val = values[idx % values.length] ?? 0;
    idx += 1;
    return val;
  };
}

function makeCourseFixture(): CompiledCourse {
  const lesson1: CompiledLesson = {
    id: 'lesson-one',
    title: 'lesson one',
    summary: 'intro lesson',
    estimatedMinutes: 3,
    teaches: ['concept-a'],
    uses: [],
    steps: [
      {
        id: 'l1-s1',
        blockType: 'multiple_choice',
        contentHash: HASH_1,
        props: {
          prompt: 'pick one',
          options: [
            { id: 'a', label: 'a' },
            { id: 'b', label: 'b' },
          ],
          correctOptionId: 'a',
          explanation: 'a is right.',
          shuffleOptions: false,
        },
      },
      {
        id: 'l1-s2',
        blockType: 'multiple_choice',
        contentHash: HASH_2,
        props: {
          prompt: 'pick two',
          options: [
            { id: 'a', label: 'a' },
            { id: 'b', label: 'b' },
          ],
          correctOptionId: 'b',
          explanation: 'b is right.',
          shuffleOptions: false,
        },
      },
    ],
  };

  const lesson2: CompiledLesson = {
    id: 'lesson-two',
    title: 'lesson two',
    summary: 'depends on concept-a',
    estimatedMinutes: 4,
    teaches: ['concept-b'],
    uses: ['concept-a'],
    steps: [
      {
        id: 'l2-s1',
        blockType: 'multiple_choice',
        contentHash: HASH_3,
        props: {
          prompt: 'pick b',
          options: [
            { id: 'a', label: 'a' },
            { id: 'b', label: 'b' },
          ],
          correctOptionId: 'b',
          explanation: 'b is right.',
          shuffleOptions: false,
        },
      },
    ],
  };

  const poolItemA1: CompiledReviewPoolItem = {
    id: 'pool-a-1',
    blockType: 'multiple_choice',
    contentHash: HASH_1,
    variation: { bpm: [80, 120], swing: [0, 0.5], kits: ['808'] },
    props: {
      prompt: 'review a1',
      audio: {
        tracks: { kick: 'X...|....|X...|....' },
        resolveDownbeat: true,
        bpm: 100,
        swing: 0,
        bars: 1,
        kit: '808',
      },
      options: [
        { id: 'yes', label: 'yes' },
        { id: 'no', label: 'no' },
      ],
      correctOptionId: 'yes',
      explanation: 'yes.',
      shuffleOptions: false,
    },
  };

  const poolItemA2: CompiledReviewPoolItem = {
    id: 'pool-a-2',
    blockType: 'multiple_choice',
    contentHash: HASH_2,
    props: {
      prompt: 'review a2',
      options: [
        { id: 'yes', label: 'yes' },
        { id: 'no', label: 'no' },
      ],
      correctOptionId: 'yes',
      explanation: 'yes.',
      shuffleOptions: false,
    },
  };

  const poolItemB1: CompiledReviewPoolItem = {
    id: 'pool-b-1',
    blockType: 'multiple_choice',
    contentHash: HASH_3,
    props: {
      prompt: 'review b1',
      options: [
        { id: 'yes', label: 'yes' },
        { id: 'no', label: 'no' },
      ],
      correctOptionId: 'yes',
      explanation: 'yes.',
      shuffleOptions: false,
    },
  };

  return {
    id: 'test-course',
    title: 'test course',
    summary: 'unit test course',
    concepts: [
      { id: 'concept-a', title: 'concept a', summary: 'first concept' },
      { id: 'concept-b', title: 'concept b', summary: 'second concept' },
    ],
    units: [
      {
        id: 'unit-1',
        title: 'unit 1',
        summary: 'first unit',
        lessonIds: ['lesson-one', 'lesson-two'],
      },
    ],
    upcomingUnits: [],
    lessons: {
      'lesson-one': lesson1,
      'lesson-two': lesson2,
    },
    pools: {
      'concept-a': { conceptId: 'concept-a', items: [poolItemA1, poolItemA2] },
      'concept-b': { conceptId: 'concept-b', items: [poolItemB1] },
    },
  };
}

describe('gamification & Leitner config', () => {
  it('exposes all canonical tuning constants from config.ts', () => {
    assert.equal(MAX_HEARTS, 5);
    assert.equal(LESSON_COMPLETION_XP, 10);
    assert.equal(REVIEW_PASS_XP, 5);
    assert.equal(MAX_STEP_ATTEMPTS, 3);
    assert.deepEqual(LEITNER_BOX_DAYS, [1, 3, 7, 16, 35]);
    assert.equal(UNLOCK_MIN_BOX, 2);
    assert.equal(INITIAL_TEACH_CLEAN_BOX, 2);
    assert.equal(INITIAL_TEACH_FAIL_BOX, 1);
    assert.equal(HEART_EARNED_PER_PASSED_REVIEW, 1);
    assert.equal(MAX_REVIEW_SESSION_ITEMS, 10);
    assert.equal(DEFAULT_DAILY_GOAL_XP, 30);
    assert.deepEqual(DAILY_GOAL_OPTIONS, [15, 30, 50]);
    assert.equal(EXPORT_NUDGE_DAYS, 7);
    assert.equal(STUDY_DAY_ROLLOVER_HOUR, 4);
    assert.equal(MIN_SPACED_CONSOLIDATION_HOURS, 6);
    assert.equal(PRACTICE_PASS_XP, 2);
    assert.equal(PRACTICE_SESSION_MAX_ITEMS, 5);
    assert.equal(PRACTICE_TARGET_ITEMS_PER_CONCEPT, 3);
    assert.equal(PRACTICE_COMPLETION_HEART_GAIN, 1);
  });
});

describe('gradeSequencerPattern', () => {
  it('passes hits-only regardless of velocity and ignores lockedTracks', () => {
    const res = gradeSequencerPattern({
      targetTracks: {
        kick: 'X...|....|X...|....',
        snare: '....|X...|....|X...',
      },
      userTracks: {
        kick: '....|....|....|....',
        snare: '....|g...|....|x...',
      },
      lockedTracks: ['kick'],
      judge: ['hits'],
    });
    assert.equal(res.passed, true);
    assert.equal(res.missingCount, 0);
    assert.equal(res.extraCount, 0);
    assert.equal(res.velocityMismatchCount, 0);
    assert.equal(res.diagnosticTag, undefined);
    assert.equal(res.cellDiffs.length, 16);
    assert.ok(res.cellDiffs.every((d) => d.track === 'snare'));
  });

  it('requires exact velocities when velocity is judged', () => {
    const res = gradeSequencerPattern({
      targetTracks: { snare: '....|X..g|....|X...' },
      userTracks: { snare: '....|X..x|....|X...' },
      judge: ['hits', 'velocity'],
    });
    assert.equal(res.passed, false);
    assert.equal(res.missingCount, 0);
    assert.equal(res.extraCount, 0);
    assert.equal(res.velocityMismatchCount, 1);
    assert.equal(res.diagnosticTag, 'ghost_as_full_hit');
    const diff = res.cellDiffs.find((d) => d.step === 7);
    assert.equal(diff?.status, 'velocity');
  });

  it('handles judge: [velocity] identically to exact hit+velocity matching', () => {
    const res = gradeSequencerPattern({
      targetTracks: { hat: 'X.x.|X.x.|X.x.|X.x.' },
      userTracks: { hat: 'x.x.|x.x.|x.x.|x.x.' },
      judge: ['velocity'],
    });
    assert.equal(res.passed, false);
    assert.equal(res.velocityMismatchCount, 4);
    assert.equal(res.diagnosticTag, 'accent_hierarchy_flat');
  });

  it('detects all 7 diagnosticTag priority branches in exact order', () => {
    // 1. backbeat_on_1_and_3
    assert.equal(
      gradeSequencerPattern({
        targetTracks: { snare: '....|X...|....|X...' },
        userTracks: { snare: 'X...|....|X...|....' },
        judge: ['hits'],
      }).diagnosticTag,
      'backbeat_on_1_and_3',
    );

    // 2. ghost_as_full_hit (beats accent_hierarchy_flat)
    assert.equal(
      gradeSequencerPattern({
        targetTracks: { snare: '....|X..g|....|X..g' },
        userTracks: { snare: '....|x..x|....|x..x' },
        judge: ['hits', 'velocity'],
      }).diagnosticTag,
      'ghost_as_full_hit',
    );

    // 3. accent_hierarchy_flat
    assert.equal(
      gradeSequencerPattern({
        targetTracks: { hat: 'X.x.|X.x.|X.x.|X.x.' },
        userTracks: { hat: 'X.X.|X.X.|X.X.|X.X.' },
        judge: ['hits', 'velocity'],
      }).diagnosticTag,
      'accent_hierarchy_flat',
    );

    // 4. open_hat_unchoked_bleed (including wrap step 15 -> 0)
    assert.equal(
      gradeSequencerPattern({
        targetTracks: {
          open_hat: '....|....|....|...x',
          hat: 'x.x.|x.x.|x.x.|....',
        },
        userTracks: {
          open_hat: '....|....|....|...x',
          hat: '..x.|x.x.|x.x.|....',
        },
        lockedTracks: ['open_hat'],
        judge: ['hits'],
      }).diagnosticTag,
      'open_hat_unchoked_bleed',
    );

    // 5. shift_off_by_one_16th (uniform +1 and cyclic 15 -> 0)
    assert.equal(
      gradeSequencerPattern({
        targetTracks: { kick: 'x...|....|x...|...x' },
        userTracks: { kick: 'xx..|....|.x..|....' },
        judge: ['hits'],
      }).diagnosticTag,
      'shift_off_by_one_16th',
    );
    assert.equal(
      gradeSequencerPattern({
        targetTracks: { kick: '....|x...|....|x...' },
        userTracks: { kick: '...x|....|...x|....' },
        judge: ['hits'],
      }).diagnosticTag,
      'shift_off_by_one_16th',
    );

    // 6. syncopated_kick_pulled_to_downbeat
    assert.equal(
      gradeSequencerPattern({
        targetTracks: { kick: 'X...|...x|..x.|....' },
        userTracks: { kick: 'X...|x...|x...|....' },
        judge: ['hits'],
      }).diagnosticTag,
      'syncopated_kick_pulled_to_downbeat',
    );

    // 7a. sequencer_velocity_mismatch (hits match, not ghost_as_full_hit, not flat)
    assert.equal(
      gradeSequencerPattern({
        targetTracks: { hat: 'X.x.|x.X.|X.x.|x.X.' },
        userTracks: { hat: 'x.X.|x.X.|X.x.|x.X.' },
        judge: ['hits', 'velocity'],
      }).diagnosticTag,
      'sequencer_velocity_mismatch',
    );

    // 7b. sequencer_hit_mismatch fallback
    assert.equal(
      gradeSequencerPattern({
        targetTracks: { kick: 'X...|....|X...|....' },
        userTracks: { kick: 'X...|....|....|....' },
        judge: ['hits'],
      }).diagnosticTag,
      'sequencer_hit_mismatch',
    );
  });
});

describe('gradeFeelMatcher', () => {
  it('uses default tolerance max(8, round(targetBpm * 0.08)) and respects explicit override', () => {
    const passDefault = gradeFeelMatcher({
      userBpm: 92 + 8,
      targetBpm: 92,
      userSwingPreset: 'straight',
      targetSwingPreset: 'straight',
      judge: ['bpm'],
    });
    assert.equal(passDefault.resolvedBpmTolerance, 8);
    assert.equal(passDefault.passed, true);

    const highTempoTol = gradeFeelMatcher({
      userBpm: 162,
      targetBpm: 150,
      userSwingPreset: 'straight',
      targetSwingPreset: 'straight',
      judge: ['bpm'],
    });
    assert.equal(highTempoTol.resolvedBpmTolerance, 12);
    assert.equal(highTempoTol.passed, true);

    const failExplicit = gradeFeelMatcher({
      userBpm: 106,
      targetBpm: 100,
      bpmTolerance: 5,
      userSwingPreset: 'straight',
      targetSwingPreset: 'straight',
      judge: ['bpm'],
    });
    assert.equal(failExplicit.resolvedBpmTolerance, 5);
    assert.equal(failExplicit.passed, false);
    assert.equal(failExplicit.diagnosticTag, 'tempo_too_fast');
  });

  it('detects all 6 feel_matcher diagnosticTag priority branches', () => {
    assert.equal(
      gradeFeelMatcher({
        userBpm: 72,
        targetBpm: 148,
        userSwingPreset: 'straight',
        targetSwingPreset: 'pocket',
        judge: ['bpm', 'swing'],
      }).diagnosticTag,
      'tempo_half_time_octave',
    );
    assert.equal(
      gradeFeelMatcher({
        userBpm: 180,
        targetBpm: 88,
        userSwingPreset: 'straight',
        targetSwingPreset: 'shuffle',
        judge: ['bpm', 'swing'],
      }).diagnosticTag,
      'tempo_double_time_octave',
    );
    assert.equal(
      gradeFeelMatcher({
        userBpm: 95,
        targetBpm: 112,
        userSwingPreset: 'straight',
        targetSwingPreset: 'straight',
        judge: ['bpm'],
      }).diagnosticTag,
      'tempo_too_slow',
    );
    assert.equal(
      gradeFeelMatcher({
        userBpm: 128,
        targetBpm: 112,
        userSwingPreset: 'straight',
        targetSwingPreset: 'straight',
        judge: ['bpm'],
      }).diagnosticTag,
      'tempo_too_fast',
    );
    assert.equal(
      gradeFeelMatcher({
        userBpm: 92,
        targetBpm: 92,
        userSwingPreset: 'straight',
        targetSwingPreset: 'pocket',
        judge: ['bpm', 'swing'],
      }).diagnosticTag,
      'straight_vs_swing_missed',
    );
    assert.equal(
      gradeFeelMatcher({
        userBpm: 92,
        targetBpm: 92,
        userSwingPreset: 'pocket',
        targetSwingPreset: 'shuffle',
        judge: ['swing'],
      }).diagnosticTag,
      'swing_amount_mismatch',
    );
  });
});

describe('applyReviewVariation', () => {
  it('randomizes step_sequencer_16 without mutating original item', () => {
    const item: CompiledReviewPoolItem = {
      id: 'seq-var',
      blockType: 'step_sequencer_16',
      contentHash: HASH_1,
      judge: ['hits'],
      variation: { bpm: [80, 120], swing: [0.1, 0.5], kits: ['808'] },
      props: {
        prompt: 'build it',
        bpm: 100,
        swing: 0,
        kit: '808',
        targetTracks: { kick: 'X...|....|X...|....' },
        lockedTracks: [],
        bar2Starter: 'empty_unlocked',
        bar2Label: 'your variation',
        allowPlayTarget: true,
        explanation: 'done.',
      },
    };
    const varied = applyReviewVariation(item, fixedRng([0.5, 0.3333]));
    assert.equal(item.props.bpm, 100);
    assert.equal(item.props.swing, 0);
    assert.equal(varied.blockType, 'step_sequencer_16');
    assert.equal(varied.props.bpm, 100);
    assert.equal(varied.props.swing, 0.23);
    assert.equal(varied.props.kit, '808');
  });

  it('randomizes multiple_choice audio when present and leaves silent items intact', () => {
    const withAudio = {
      id: 'mc-var',
      blockType: 'multiple_choice' as const,
      contentHash: HASH_1,
      variation: { bpm: [90, 110] as [number, number], swing: [0, 0.4] as [number, number], kits: ['808' as const] },
      props: {
        prompt: 'listen',
        audio: {
          tracks: { kick: 'X...|....|X...|....' },
          resolveDownbeat: true,
          bpm: 100,
          swing: 0,
          bars: 1,
          kit: '808' as const,
        },
        options: [
          { id: 'a', label: 'a' },
          { id: 'b', label: 'b' },
        ],
        correctOptionId: 'a',
        explanation: 'a.',
        shuffleOptions: false,
      },
    } satisfies CompiledReviewPoolItem;
    const varied = applyReviewVariation(withAudio, fixedRng([0, 0.9, 0.5]));
    assert.equal(varied.blockType, 'multiple_choice');
    assert.equal(withAudio.props.audio?.bpm, 100);
    assert.equal(varied.props.audio?.bpm, 108);
    assert.equal(varied.props.audio?.swing, 0.2);

    const silent: CompiledReviewPoolItem = {
      ...withAudio,
      props: { ...withAudio.props, audio: undefined },
    };
    const silentVaried = applyReviewVariation(silent, fixedRng([0.9]));
    assert.equal(silentVaried.blockType, 'multiple_choice');
    assert.equal(silentVaried.props.audio, undefined);
  });

  it('respects audio_ab_compare focusTag for bpm and swing and preserves tempo delta', () => {
    const tempoFocus = {
      id: 'ab-tempo',
      blockType: 'audio_ab_compare' as const,
      contentHash: HASH_1,
      variation: { bpm: [70, 150] as [number, number], swing: [0.2, 0.6] as [number, number], kits: ['808' as const] },
      props: {
        prompt: 'which is faster?',
        focusTag: 'tempo' as const,
        clipA: {
          label: 'clip a',
          audio: {
            tracks: { kick: 'X...|....|X...|....' },
            resolveDownbeat: true,
            bpm: 90,
            swing: 0,
            bars: 1,
            kit: '808' as const,
          },
        },
        clipB: {
          label: 'clip b',
          audio: {
            tracks: { kick: 'X...|....|X...|....' },
            resolveDownbeat: true,
            bpm: 120,
            swing: 0,
            bars: 1,
            kit: '808' as const,
          },
        },
        correctChoice: 'B' as const,
        explanation: 'b is faster.',
      },
    } satisfies CompiledReviewPoolItem;
    const variedTempo = applyReviewVariation(tempoFocus, fixedRng([0.5, 0.5]));
    assert.equal(variedTempo.blockType, 'audio_ab_compare');
    assert.equal(variedTempo.props.clipA.audio.bpm, 90);
    assert.equal(variedTempo.props.clipB.audio.bpm, 120);
    assert.equal(variedTempo.props.clipA.audio.swing, 0.4);
    assert.equal(variedTempo.props.clipB.audio.swing, 0.4);

    const swingFocus: CompiledReviewPoolItem = {
      ...tempoFocus,
      variation: { bpm: [215, 220], swing: [0.2, 0.6], kits: ['808'] },
      props: {
        ...tempoFocus.props,
        focusTag: 'swing',
        clipA: {
          ...tempoFocus.props.clipA,
          audio: { ...tempoFocus.props.clipA.audio, bpm: 210, swing: 0 },
        },
        clipB: {
          ...tempoFocus.props.clipB,
          audio: { ...tempoFocus.props.clipB.audio, bpm: 190, swing: 0.6 },
        },
      },
    };
    const variedSwing = applyReviewVariation(swingFocus, fixedRng([0, 0.99, 0.5]));
    assert.equal(variedSwing.blockType, 'audio_ab_compare');
    // Delta is clamped so both stay <= 220 and the 20 BPM difference is preserved.
    assert.equal(variedSwing.props.clipA.audio.bpm, 220);
    assert.equal(variedSwing.props.clipB.audio.bpm, 200);
    assert.equal(variedSwing.props.clipA.audio.swing, 0);
    assert.equal(variedSwing.props.clipB.audio.swing, 0.6);

    const hitsFocus: CompiledReviewPoolItem = {
      ...tempoFocus,
      props: { ...tempoFocus.props, focusTag: 'hits' },
    };
    const variedHits = applyReviewVariation(hitsFocus, fixedRng([0.5, 0.5]));
    assert.equal(variedHits.blockType, 'audio_ab_compare');
    assert.equal(variedHits.props.clipB.audio.bpm - variedHits.props.clipA.audio.bpm, 30);
    assert.equal(variedHits.props.clipA.audio.swing, 0.4);
    assert.equal(variedHits.props.clipB.audio.swing, 0.4);
  });

  it('varies feel_matcher only on non-judged dimensions and snaps BPM/swing', () => {
    const swingJudged: CompiledReviewPoolItem = {
      id: 'fm-swing',
      blockType: 'feel_matcher',
      contentHash: HASH_1,
      judge: ['swing'],
      variation: { bpm: [83, 122], swing: [0.0, 0.95], kits: ['808'] },
      props: {
        prompt: 'match swing',
        tracks: { hat: 'x.x.|x.x.|x.x.|x.x.' },
        kit: '808',
        targetBpm: 95,
        initialBpm: 95,
        allowOctaveFlip: false,
        targetSwingPreset: 'pocket',
        initialSwingPreset: 'straight',
        swingPresets: ['straight', 'pocket', 'shuffle'],
        explanation: 'pocket.',
      },
    };
    const varied1 = applyReviewVariation(swingJudged, fixedRng([0.5, 0.95]));
    assert.equal(varied1.blockType, 'feel_matcher');
    assert.equal(varied1.props.targetBpm % 5, 0);
    assert.equal(varied1.props.targetBpm, varied1.props.initialBpm);
    assert.equal(varied1.props.targetSwingPreset, 'pocket');
    assert.equal(varied1.props.initialSwingPreset, 'straight');

    const bpmJudged: CompiledReviewPoolItem = {
      ...swingJudged,
      judge: ['bpm'],
      props: {
        ...swingJudged.props,
        targetBpm: 120,
        initialBpm: 90,
        targetSwingPreset: 'straight',
        initialSwingPreset: 'straight',
      },
    };
    const varied2 = applyReviewVariation(bpmJudged, fixedRng([0.5, 0.99]));
    assert.equal(varied2.blockType, 'feel_matcher');
    assert.equal(varied2.props.targetBpm, 120);
    assert.equal(varied2.props.initialBpm, 90);
    assert.equal(varied2.props.targetSwingPreset, 'shuffle');
    assert.equal(varied2.props.initialSwingPreset, 'shuffle');
  });
});

describe('Leitner reviews, unlocks, hearts, and re-locking', () => {
  it('progresses Leitner intervals 1/3/7/16/35 days, earns XP/hearts/streak, and demotes on fail', () => {
    const course = makeCourseFixture();
    const t0 = new Date('2026-12-01T12:00:00.000Z');
    let progress = createInitialProgress('2026-12-01');
    progress.hearts = 0;
    progress.concepts['concept-a'] = {
      box: 1,
      dueAt: '2026-12-01T10:00:00.000Z',
      passCount: 0,
      failCount: 0,
    };

    const session0 = createReviewSession(course, progress, {
      nowIso: t0.toISOString(),
      rng: fixedRng([0]),
    });
    assert.equal(session0.items.length, 1);

    // 0 hearts blocks new lesson while review stays open and earns 1 heart back.
    const homeBefore = selectHomeLesson(course, progress);
    assert.equal(homeBefore?.blockedByZeroHearts, true);

    const expectedDays = [3, 7, 16, 35, 35];
    let currentTime = t0;
    for (let i = 0; i < expectedDays.length; i += 1) {
      progress.concepts['concept-a']!.dueAt = currentTime.toISOString();
      const s = createReviewSession(course, progress, {
        nowIso: currentTime.toISOString(),
        rng: fixedRng([0]),
      });
      const step = advanceReviewSession(s, progress, { passed: true, attempts: 1 }, currentTime);
      progress = step.progress;
      const expectedBox = Math.min(5, i + 2);
      assert.equal(progress.concepts['concept-a']?.box, expectedBox);
      assert.equal(
        progress.concepts['concept-a']?.dueAt,
        scheduleStudyDayDueAt(currentTime, expectedDays[i]!),
      );
      assert.equal(step.session.xpEarned, REVIEW_PASS_XP);
      currentTime = new Date(currentTime.getTime() + 86_400_000);
    }

    assert.equal(progress.hearts, MAX_HEARTS);
    assert.equal(progress.xp, REVIEW_PASS_XP * 5);
    assert.equal(progress.streakDays, 5);

    // Failing from box 5 -> 4 -> 3 -> 2 -> 1 -> 1 re-locks lesson-two when below box 2.
    const lessonTwo = course.lessons['lesson-two']!;
    assert.equal(isLessonUnlocked(lessonTwo, progress), true);
    progress.concepts['concept-a']!.box = 2;
    progress.concepts['concept-a']!.dueAt = currentTime.toISOString();
    const failSession = createReviewSession(course, progress, {
      nowIso: currentTime.toISOString(),
      rng: fixedRng([0]),
    });
    const failed = advanceReviewSession(
      failSession,
      progress,
      { passed: false, attempts: 3, diagnosticTag: 'oops' },
      currentTime,
    );
    assert.equal(failed.progress.concepts['concept-a']?.box, 1);
    assert.equal(failed.progress.hearts, MAX_HEARTS - 1);
    assert.equal(failed.progress.items['pool-a-1']?.lastDiagnosticTag, 'oops');
    assert.equal(isLessonUnlocked(lessonTwo, failed.progress), false);

    // Mark lesson-one completed so selectHomeLesson surfaces the re-locked lesson-two.
    const afterL1 = {
      ...failed.progress,
      lessons: {
        'lesson-one': {
          completedAt: currentTime.toISOString(),
          completions: 1,
          hadFailures: false,
        },
      },
    };
    const homeAfterRelock = selectHomeLesson(course, afterL1);
    assert.equal(homeAfterRelock?.lesson.id, 'lesson-two');
    assert.equal(homeAfterRelock?.unlocked, false);
    assert.deepEqual(homeAfterRelock?.missingPrereqIds, ['concept-a']);
  });

  it('skips flagged review items without losing hearts or demoting, and prefers unskipped items', () => {
    const course = makeCourseFixture();
    let progress = createInitialProgress('2026-12-01');
    progress.hearts = 2;
    progress.concepts['concept-a'] = {
      box: 2,
      dueAt: '2026-12-01T00:00:00.000Z',
      passCount: 1,
      failCount: 0,
    };
    progress.items['pool-a-1'] = {
      attempts: 1,
      passes: 0,
      fails: 1,
      skippedContentHash: HASH_1,
    };

    const session = createReviewSession(course, progress, {
      nowIso: '2026-12-01T12:00:00.000Z',
      rng: fixedRng([0]),
    });
    assert.equal(session.items[0]?.originalItemId, 'pool-a-2');

    const skipped = skipCurrentReviewItem(session);
    assert.equal(skipped.completed, true);
    assert.equal(skipped.skippedCount, 1);
    assert.equal(skipped.failedCount, 0);
    assert.equal(progress.hearts, 2);
    assert.equal(progress.concepts['concept-a']?.box, 2);

    // Fallback when every item in pool is skipped.
    progress.items['pool-a-2'] = {
      attempts: 1,
      passes: 0,
      fails: 0,
      skippedContentHash: HASH_2,
    };
    const fallbackSession = createReviewSession(course, progress, {
      nowIso: '2026-12-01T12:00:00.000Z',
      rng: fixedRng([0]),
    });
    assert.equal(fallbackSession.items.length, 1);
  });

  it('filters unknown/retired concepts when course is supplied and sorts by earliest dueAt then box', () => {
    const course = makeCourseFixture();
    const progress = createInitialProgress('2026-12-10');
    progress.concepts['retired-concept'] = {
      box: 1,
      dueAt: '2026-12-01T00:00:00.000Z',
      passCount: 0,
      failCount: 0,
    };
    progress.concepts['concept-b'] = {
      box: 3,
      dueAt: '2026-12-05T00:00:00.000Z',
      passCount: 2,
      failCount: 0,
    };
    progress.concepts['concept-a'] = {
      box: 1,
      dueAt: '2026-12-05T00:00:00.000Z',
      passCount: 0,
      failCount: 1,
    };

    const dueIds = getDueConceptIds(progress, course, '2026-12-10T00:00:00.000Z');
    assert.deepEqual(dueIds, ['concept-a', 'concept-b']);
    assert.equal(countDueReviews(progress, '2026-12-10T00:00:00.000Z', course), 2);
    assert.equal(countDueReviews(progress, '2026-12-10T00:00:00.000Z'), 3);
  });
});

describe('runner helpers, ledger retirement, daily goal, and export nudge', () => {
  it('prunes retired concepts and lessons including renamed-then-retired IDs', () => {
    const ledger: IdsLedger = {
      concepts: ['active-concept'],
      lessons: ['active-lesson'],
      renamed: {
        concepts: { 'old-c': 'retired-c' },
        lessons: { 'old-l': 'retired-l' },
      },
      retired: {
        concepts: ['retired-c'],
        lessons: ['retired-l'],
      },
    };
    const progress = createInitialProgress('2026-12-01');
    progress.concepts['old-c'] = {
      box: 2,
      dueAt: '2026-12-02T00:00:00.000Z',
      passCount: 1,
      failCount: 0,
    };
    progress.concepts['active-concept'] = {
      box: 2,
      dueAt: '2026-12-02T00:00:00.000Z',
      passCount: 1,
      failCount: 0,
    };
    progress.lessons['old-l'] = {
      completedAt: '2026-12-01T00:00:00.000Z',
      completions: 1,
      hadFailures: false,
    };
    progress.lessons['active-lesson'] = {
      completedAt: '2026-12-01T00:00:00.000Z',
      completions: 1,
      hadFailures: false,
    };

    const migrated = migrateProgressWithLedger(progress, ledger);
    assert.equal(migrated.changed, true);
    assert.deepEqual(Object.keys(migrated.progress.concepts), ['active-concept']);
    assert.deepEqual(Object.keys(migrated.progress.lessons), ['active-lesson']);
  });

  it('does not demote a box-4 concept on clean lesson replay and supports mid-lesson step skip', () => {
    const course = makeCourseFixture();
    const lesson = course.lessons['lesson-one']!;
    const now = new Date('2026-12-10T12:00:00.000Z');
    let progress = createInitialProgress('2026-12-10');
    progress.concepts['concept-a'] = {
      box: 4,
      dueAt: '2026-12-10T00:00:00.000Z',
      passCount: 4,
      failCount: 0,
    };

    const replayed = completeLesson(progress, lesson, false, now);
    assert.equal(replayed.concepts['concept-a']?.box, 4);

    const session0 = createLessonSession(lesson, progress);
    const skipped = skipCurrentLessonStep(session0);
    assert.equal(skipped.stepIndex, 1);
    assert.deepEqual(skipped.skippedStepIds, ['l1-s1']);
    const refunded = refundWrongAnswerHeart(progress, 'l1-s1', HASH_1);
    const cleared = clearStaleSkippedHashes(refunded, { 'l1-s1': HASH_3 });
    assert.equal(cleared.changed, true);
    assert.equal(cleared.progress.items['l1-s1']?.skippedContentHash, undefined);
  });

  it('orders course lessons, computes daily goal progress, and handles export nudges', () => {
    const course = makeCourseFixture();
    assert.deepEqual(
      getOrderedCourseLessons(course).map((l) => l.id),
      ['lesson-one', 'lesson-two'],
    );

    const settings = createDefaultSettings();
    assert.equal(settings.cropStatusBarDefault, false);
    let progress = createInitialProgress('2026-12-01');
    const now = new Date('2026-12-15T12:00:00.000Z');

    // Never nudge brand-new empty profile.
    assert.equal(shouldNudgeExport(settings, now, progress), false);

    // Completed lesson >= 7 days ago with no export -> nudge.
    progress.lessons['lesson-one'] = {
      completedAt: '2026-12-01T12:00:00.000Z',
      completions: 1,
      hadFailures: false,
    };
    assert.equal(shouldNudgeExport(settings, now, progress), true);

    // Dismissed within 7 days -> suppress nudge.
    assert.equal(
      shouldNudgeExport(
        { ...settings, backupNudgeDismissedAt: '2026-12-12T12:00:00.000Z' },
        now,
        progress,
      ),
      false,
    );

    // Exported >= 7 days ago -> nudge; < 7 days ago -> no nudge.
    assert.equal(
      shouldNudgeExport(
        { ...settings, lastExportedAt: '2026-12-07T12:00:00.000Z' },
        now,
      ),
      true,
    );
    assert.equal(
      shouldNudgeExport(
        { ...settings, lastExportedAt: '2026-12-14T12:00:00.000Z' },
        now,
      ),
      false,
    );

    // Daily goal progress.
    progress.dailyXpDate = '2026-12-15';
    progress.dailyXp = 15;
    assert.deepEqual(getDailyGoalProgress(progress, settings, '2026-12-15'), {
      earnedXp: 15,
      goalXp: 30,
      reached: false,
      ratio: 0.5,
    });
    assert.deepEqual(getDailyGoalProgress(progress, settings, '2026-12-16'), {
      earnedXp: 0,
      goalXp: 30,
      reached: false,
      ratio: 0,
    });

    // Ensure refillDailyHearts and advanceLessonSession remain wired cleanly.
    const refilled = refillDailyHearts({ ...progress, hearts: 0 }, '2026-12-16');
    assert.equal(refilled.progress.hearts, MAX_HEARTS);
    const l1 = createLessonSession(course.lessons['lesson-one']!, refilled.progress);
    const afterStep1 = advanceLessonSession(
      l1,
      refilled.progress,
      { passed: true, attempts: 1 },
      now,
    );
    assert.equal(afterStep1.session.stepIndex, 1);

    // Scoped review session includes only requested due concepts and rejects non-due concepts.
    const dueProgress = createInitialProgress('2026-12-15');
    dueProgress.concepts = {
      'concept-a': {
        box: 2,
        dueAt: '2026-12-14T00:00:00.000Z',
        passCount: 1,
        failCount: 0,
      },
      'concept-b': {
        box: 1,
        dueAt: '2026-12-16T04:00:00.000Z',
        passCount: 0,
        failCount: 1,
      },
    };
    const scoped = createReviewSession(course, dueProgress, {
      conceptIds: ['concept-a', 'concept-b'],
      nowIso: now.toISOString(),
      rng: fixedRng([0]),
    });
    assert.deepEqual(
      scoped.items.map((item) => item.conceptId),
      ['concept-a'],
    );
  });
});
