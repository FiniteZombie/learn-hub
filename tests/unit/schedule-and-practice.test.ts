import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type {
  CompiledCourse,
  CompiledLesson,
  CompiledReviewPoolItem,
  IdsLedger,
} from '../../src/contract/index.ts';
import { ProgressStateSchema } from '../../src/contract/index.ts';
import { parseProgressBackupJson } from '../../src/db/index.ts';
import {
  MAX_HEARTS,
  PRACTICE_COMPLETION_HEART_GAIN,
  PRACTICE_PASS_XP,
  advanceReviewSession,
  completeLesson,
  createInitialProgress,
  createPracticeSession,
  createReviewSession,
  formatReviewDueLabel,
  getMissingPrereqDetails,
  getNextUpcomingReview,
  getPracticeConceptCandidates,
  hasPracticeableConcepts,
  migrateProgressWithLedger,
  scheduleStudyDayDueAt,
  skipCurrentReviewItem,
  toStudyDateString,
} from '../../src/engine/index.ts';

const HASH_1 = '1'.repeat(64);
const HASH_2 = '2'.repeat(64);
const HASH_3 = '3'.repeat(64);
const HASH_4 = '4'.repeat(64);

function fixedRng(values: number[]): () => number {
  let idx = 0;
  return () => {
    const val = values[idx % values.length] ?? 0;
    idx += 1;
    return val;
  };
}

function makePoolItem(id: string, contentHash: string): CompiledReviewPoolItem {
  return {
    id,
    blockType: 'multiple_choice',
    contentHash,
    props: {
      prompt: `prompt ${id}`,
      options: [
        { id: 'yes', label: 'yes' },
        { id: 'no', label: 'no' },
      ],
      correctOptionId: 'yes',
      explanation: 'yes.',
      shuffleOptions: false,
    },
  };
}

function makeCourseFixture(): CompiledCourse {
  const lesson1: CompiledLesson = {
    id: 'lesson-one',
    title: 'lesson one',
    summary: 'intro',
    estimatedMinutes: 3,
    teaches: ['concept-a'],
    uses: [],
    steps: [
      {
        id: 'l1-s1',
        blockType: 'multiple_choice',
        contentHash: HASH_1,
        props: {
          prompt: 'pick a',
          options: [
            { id: 'a', label: 'a' },
            { id: 'b', label: 'b' },
          ],
          correctOptionId: 'a',
          explanation: 'a.',
          shuffleOptions: false,
        },
      },
    ],
  };

  const lesson2: CompiledLesson = {
    id: 'lesson-two',
    title: 'lesson two',
    summary: 'next',
    estimatedMinutes: 4,
    teaches: ['concept-b'],
    uses: ['concept-a'],
    steps: [
      {
        id: 'l2-s1',
        blockType: 'multiple_choice',
        contentHash: HASH_2,
        props: {
          prompt: 'pick b',
          options: [
            { id: 'a', label: 'a' },
            { id: 'b', label: 'b' },
          ],
          correctOptionId: 'b',
          explanation: 'b.',
          shuffleOptions: false,
        },
      },
    ],
  };

  const lesson3: CompiledLesson = {
    id: 'lesson-three',
    title: 'lesson three',
    summary: 'combo',
    estimatedMinutes: 4,
    teaches: ['concept-c'],
    uses: ['concept-a', 'concept-b'],
    steps: [
      {
        id: 'l3-s1',
        blockType: 'multiple_choice',
        contentHash: HASH_3,
        props: {
          prompt: 'pick c',
          options: [
            { id: 'a', label: 'a' },
            { id: 'b', label: 'b' },
          ],
          correctOptionId: 'a',
          explanation: 'a.',
          shuffleOptions: false,
        },
      },
    ],
  };

  return {
    id: 'test-course',
    title: 'test course',
    summary: 'schedule tests',
    concepts: [
      { id: 'concept-a', title: 'quarter-note pulse', summary: 'pulse' },
      { id: 'concept-b', title: 'backbeat gravity', summary: 'backbeat' },
      { id: 'concept-c', title: 'open-hat choke', summary: 'choke' },
    ],
    units: [
      {
        id: 'unit-1',
        title: 'unit 1',
        summary: 'first unit',
        lessonIds: ['lesson-one', 'lesson-two', 'lesson-three'],
      },
    ],
    upcomingUnits: [],
    lessons: {
      'lesson-one': lesson1,
      'lesson-two': lesson2,
      'lesson-three': lesson3,
    },
    pools: {
      'concept-a': {
        conceptId: 'concept-a',
        items: [
          makePoolItem('a-1', HASH_1),
          makePoolItem('a-2', HASH_2),
          makePoolItem('a-3', HASH_3),
          makePoolItem('a-4', HASH_4),
        ],
      },
      'concept-b': {
        conceptId: 'concept-b',
        items: [
          makePoolItem('b-1', HASH_1),
          makePoolItem('b-2', HASH_2),
          makePoolItem('b-3', HASH_3),
        ],
      },
      'concept-c': {
        conceptId: 'concept-c',
        items: [makePoolItem('c-1', HASH_1)],
      },
    },
  };
}

describe('study-day rollover scheduling and labels', () => {
  it('rolls study dates at 4:00 AM local time including year boundaries', () => {
    assert.equal(toStudyDateString(new Date(2026, 0, 1, 3, 59)), '2025-12-31');
    assert.equal(toStudyDateString(new Date(2026, 0, 1, 4, 0)), '2026-01-01');
    assert.equal(toStudyDateString(new Date(2026, 11, 29, 23, 30)), '2026-12-29');
    assert.equal(toStudyDateString(new Date(2026, 11, 30, 1, 15)), '2026-12-29');
    assert.equal(toStudyDateString(new Date(2026, 11, 30, 4, 5)), '2026-12-30');
  });

  it('schedules Box 1..5 to 4:00 AM local rollover while honoring the 6-hour consolidation floor', () => {
    // 8:00 AM -> next day 4:00 AM (20h away, beats 6h floor).
    const morning = new Date(2026, 5, 10, 8, 0);
    assert.equal(scheduleStudyDayDueAt(morning, 1), new Date(2026, 5, 11, 4, 0).toISOString());

    // 9:30 PM -> next morning 4:00 AM (6.5h away, beats 6h floor without evening drift).
    const evening = new Date(2026, 5, 10, 21, 30);
    assert.equal(scheduleStudyDayDueAt(evening, 1), new Date(2026, 5, 11, 4, 0).toISOString());

    // 11:30 PM -> 6h floor pushes past 4:00 AM to 5:30 AM.
    const lateNight = new Date(2026, 5, 10, 23, 30);
    assert.equal(scheduleStudyDayDueAt(lateNight, 1), new Date(2026, 5, 11, 5, 30).toISOString());

    // 1:30 AM -> study date is previous day, rollover would be 4:00 AM (2.5h), floor pushes to 7:30 AM.
    const pastMidnight = new Date(2026, 5, 11, 1, 30);
    assert.equal(
      scheduleStudyDayDueAt(pastMidnight, 1),
      new Date(2026, 5, 11, 7, 30).toISOString(),
    );

    // 3:55 AM -> rollover exploit blocked by 6h floor -> 9:55 AM.
    const preRollover = new Date(2026, 5, 11, 3, 55);
    assert.equal(
      scheduleStudyDayDueAt(preRollover, 1),
      new Date(2026, 5, 11, 9, 55).toISOString(),
    );

    // 4:05 AM -> next day 4:00 AM.
    const postRollover = new Date(2026, 5, 11, 4, 5);
    assert.equal(
      scheduleStudyDayDueAt(postRollover, 1),
      new Date(2026, 5, 12, 4, 0).toISOString(),
    );

    // Longer Leitner intervals (3/7/16/35 study days).
    for (const days of [3, 7, 16, 35]) {
      assert.equal(
        scheduleStudyDayDueAt(evening, days),
        new Date(2026, 5, 10 + days, 4, 0).toISOString(),
      );
    }
  });

  it('formats human-readable lowercase local due labels', () => {
    const now = new Date(2026, 5, 10, 10, 0);
    assert.equal(formatReviewDueLabel('not-a-timestamp', now), 'scheduled');
    assert.equal(formatReviewDueLabel(new Date(2026, 5, 10, 9, 59).toISOString(), now), 'due now');
    assert.equal(formatReviewDueLabel(new Date(2026, 5, 10, 10, 0).toISOString(), now), 'due now');
    assert.equal(formatReviewDueLabel(new Date(2026, 5, 10, 10, 42).toISOString(), now), 'in 42m');
    assert.equal(
      formatReviewDueLabel(new Date(2026, 5, 10, 13, 15).toISOString(), now),
      'today 1:15 pm',
    );
    assert.equal(
      formatReviewDueLabel(new Date(2026, 5, 11, 4, 0).toISOString(), now),
      'tomorrow 4:00 am',
    );
    assert.equal(
      formatReviewDueLabel(new Date(2026, 5, 13, 4, 0).toISOString(), now),
      'in 3 days',
    );
  });
});

describe('anti-cramming replay guards and unscheduled practice drills', () => {
  it('blocks same-day clean lesson replay from inflating Box 1 or rescheduling Box 4 early', () => {
    const course = makeCourseFixture();
    const lesson1 = course.lessons['lesson-one']!;
    const evening = new Date(2026, 5, 10, 21, 0);
    const sameNight = new Date(2026, 5, 10, 21, 30);
    const nextMorning = new Date(2026, 5, 11, 8, 0);

    // Fail first attempt -> Box 1 due tomorrow 4:00 AM.
    let progress = createInitialProgress('2026-06-10');
    progress = completeLesson(progress, lesson1, true, evening);
    const initialDue = progress.concepts['concept-a']!.dueAt;
    assert.equal(progress.concepts['concept-a']?.box, 1);
    assert.equal(initialDue, new Date(2026, 5, 11, 4, 0).toISOString());

    // Clean replay 30 minutes later -> stays Box 1 with identical dueAt, sets lastPracticedAt.
    progress = completeLesson(progress, lesson1, false, sameNight);
    assert.equal(progress.concepts['concept-a']?.box, 1);
    assert.equal(progress.concepts['concept-a']?.dueAt, initialDue);
    assert.equal(progress.concepts['concept-a']?.passCount, 0);
    assert.equal(progress.concepts['concept-a']?.failCount, 1);
    assert.equal(progress.concepts['concept-a']?.lastPracticedAt, sameNight.toISOString());

    // Clean replay next morning after dueAt -> spaced retrieval promotes Box 1 -> Box 2.
    progress = completeLesson(progress, lesson1, false, nextMorning);
    assert.equal(progress.concepts['concept-a']?.box, 2);
    assert.equal(progress.concepts['concept-a']?.dueAt, scheduleStudyDayDueAt(nextMorning, 3));
    assert.equal(progress.concepts['concept-a']?.passCount, 1);

    // Box 4 early replay preserves box and dueAt; overdue replay reschedules cleanly.
    const box4Due = new Date(2026, 5, 25, 4, 0).toISOString();
    progress.concepts['concept-a'] = {
      box: 4,
      dueAt: box4Due,
      lastReviewedAt: nextMorning.toISOString(),
      passCount: 4,
      failCount: 0,
    };
    const earlyReplay = new Date(2026, 5, 15, 12, 0);
    progress = completeLesson(progress, lesson1, false, earlyReplay);
    assert.equal(progress.concepts['concept-a']?.box, 4);
    assert.equal(progress.concepts['concept-a']?.dueAt, box4Due);
    assert.equal(progress.concepts['concept-a']?.lastPracticedAt, earlyReplay.toISOString());

    const overdueReplay = new Date(2026, 5, 26, 12, 0);
    progress = completeLesson(progress, lesson1, false, overdueReplay);
    assert.equal(progress.concepts['concept-a']?.box, 4);
    assert.equal(progress.concepts['concept-a']?.dueAt, scheduleStudyDayDueAt(overdueReplay, 16));
    assert.equal(progress.concepts['concept-a']?.passCount, 5);
  });

  it('builds varied round-robin practice drills and skips flagged items safely', () => {
    const course = makeCourseFixture();
    const progress = createInitialProgress('2026-06-10');
    progress.concepts['concept-a'] = {
      box: 1,
      dueAt: new Date(2026, 5, 11, 4, 0).toISOString(),
      passCount: 0,
      failCount: 1,
    };
    progress.concepts['concept-b'] = {
      box: 2,
      dueAt: new Date(2026, 5, 13, 4, 0).toISOString(),
      passCount: 1,
      failCount: 0,
    };
    progress.items['a-1'] = {
      attempts: 1,
      passes: 0,
      fails: 1,
      skippedContentHash: HASH_1,
    };

    assert.equal(hasPracticeableConcepts(createInitialProgress('2026-06-10'), course), false);
    assert.equal(hasPracticeableConcepts(progress, course), true);
    assert.deepEqual(
      getPracticeConceptCandidates(progress, course, { prioritizeConceptIds: ['concept-b'] }),
      ['concept-b', 'concept-a'],
    );
    assert.deepEqual(getPracticeConceptCandidates(progress, course), ['concept-a', 'concept-b']);

    // 1 blocking concept draws up to 3 distinct unskipped items.
    const single = createPracticeSession(course, progress, {
      conceptIds: ['concept-a'],
      rng: fixedRng([0.2, 0.7, 0.4, 0.9]),
    });
    assert.equal(single.mode, 'practice');
    assert.deepEqual(single.targetConceptIds, ['concept-a']);
    assert.equal(single.items.length, 3);
    assert.equal(new Set(single.items.map((item) => item.originalItemId)).size, 3);
    assert.ok(single.items.every((item) => item.originalItemId !== 'a-1'));

    // Multi-concept drill interleaves round-robin up to 5 distinct items.
    const multi = createPracticeSession(course, progress, {
      conceptIds: ['concept-a', 'concept-b'],
      rng: fixedRng([0.1, 0.5, 0.8]),
    });
    assert.equal(multi.items.length, 5);
    assert.equal(multi.items[0]?.conceptId, 'concept-a');
    assert.equal(multi.items[1]?.conceptId, 'concept-b');
    assert.equal(multi.items[2]?.conceptId, 'concept-a');
    assert.equal(multi.items[3]?.conceptId, 'concept-b');
    assert.equal(multi.items[4]?.conceptId, 'concept-a');

    // Flagged skip preserves mode and targetConceptIds.
    const skipped = skipCurrentReviewItem(single);
    assert.equal(skipped.mode, 'practice');
    assert.deepEqual(skipped.targetConceptIds, ['concept-a']);
    assert.equal(skipped.skippedCount, 1);

    // Fallback when every pool item is skipped.
    progress.items['c-1'] = {
      attempts: 1,
      passes: 0,
      fails: 0,
      skippedContentHash: HASH_1,
    };
    const fallback = createPracticeSession(course, progress, {
      conceptIds: ['concept-c'],
      rng: fixedRng([0]),
    });
    assert.equal(fallback.items.length, 1);
  });

  it('keeps box/dueAt/counts invariant, costs 0 hearts on miss, awards XP and +1 heart on completion', () => {
    const course = makeCourseFixture();
    const dueAt = new Date(2026, 5, 11, 4, 0).toISOString();
    const lastReviewedAt = new Date(2026, 5, 10, 21, 0).toISOString();
    const drillNow = new Date(2026, 5, 10, 21, 45);
    let progress = createInitialProgress('2026-06-10');
    progress.hearts = 0;
    progress.concepts['concept-a'] = {
      box: 1,
      dueAt,
      lastReviewedAt,
      passCount: 0,
      failCount: 1,
    };

    let session = createPracticeSession(course, progress, {
      conceptIds: ['concept-a'],
      rng: fixedRng([0.3, 0.6, 0.9]),
    });

    // Miss 1 -> zero heart loss, zero box/dueAt/failCount change.
    let step = advanceReviewSession(
      session,
      progress,
      { passed: false, attempts: 3, diagnosticTag: 'miss' },
      drillNow,
    );
    session = step.session;
    progress = step.progress;
    assert.equal(progress.hearts, 0);
    assert.equal(progress.xp, 0);
    assert.equal(progress.concepts['concept-a']?.box, 1);
    assert.equal(progress.concepts['concept-a']?.dueAt, dueAt);
    assert.equal(progress.concepts['concept-a']?.lastReviewedAt, lastReviewedAt);
    assert.equal(progress.concepts['concept-a']?.passCount, 0);
    assert.equal(progress.concepts['concept-a']?.failCount, 1);
    assert.equal(progress.concepts['concept-a']?.lastPracticedAt, drillNow.toISOString());

    // Pass 2 -> earns PRACTICE_PASS_XP per pass, no heart until completion.
    step = advanceReviewSession(session, progress, { passed: true, attempts: 1 }, drillNow);
    session = step.session;
    progress = step.progress;
    assert.equal(progress.hearts, 0);
    assert.equal(progress.xp, PRACTICE_PASS_XP);

    // Final step passed -> completes drill, awards +1 heart back, boxes still unchanged.
    step = advanceReviewSession(session, progress, { passed: true, attempts: 1 }, drillNow);
    session = step.session;
    progress = step.progress;
    assert.equal(session.completed, true);
    assert.equal(session.xpEarned, PRACTICE_PASS_XP * 2);
    assert.equal(session.heartsEarned, PRACTICE_COMPLETION_HEART_GAIN);
    assert.equal(progress.hearts, 1);
    assert.equal(progress.streakDays, 1);
    assert.equal(progress.concepts['concept-a']?.box, 1);
    assert.equal(progress.concepts['concept-a']?.dueAt, dueAt);
    assert.equal(progress.concepts['concept-a']?.passCount, 0);
    assert.equal(progress.concepts['concept-a']?.failCount, 1);

    // Full-hearts or all-failed practice drill awards 0 extra hearts.
    let fullProgress = { ...progress, hearts: MAX_HEARTS };
    let fullSession = createPracticeSession(course, fullProgress, {
      conceptIds: ['concept-a'],
      maxItems: 1,
      rng: fixedRng([0]),
    });
    const fullRes = advanceReviewSession(
      fullSession,
      fullProgress,
      { passed: true, attempts: 1 },
      drillNow,
    );
    assert.equal(fullRes.session.heartsEarned, 0);
    assert.equal(fullRes.progress.hearts, MAX_HEARTS);

    let zeroPassProgress = { ...progress, hearts: 0 };
    let zeroPassSession = createPracticeSession(course, zeroPassProgress, {
      conceptIds: ['concept-a'],
      maxItems: 1,
      rng: fixedRng([0]),
    });
    const zeroPassRes = advanceReviewSession(
      zeroPassSession,
      zeroPassProgress,
      { passed: false, attempts: 3 },
      drillNow,
    );
    assert.equal(zeroPassRes.session.heartsEarned, 0);
    assert.equal(zeroPassRes.progress.hearts, 0);
  });
});

describe('missing prerequisite details, upcoming review, and backwards-compatible storage', () => {
  it('resolves missing prereq titles, due/practicedToday flags, sorting, and next upcoming review', () => {
    const course = makeCourseFixture();
    const now = new Date(2026, 5, 10, 21, 0);
    const progress = createInitialProgress('2026-06-10');
    progress.concepts['concept-a'] = {
      box: 1,
      dueAt: new Date(2026, 5, 11, 4, 0).toISOString(),
      lastPracticedAt: new Date(2026, 5, 10, 20, 30).toISOString(),
      passCount: 0,
      failCount: 1,
    };
    progress.concepts['concept-b'] = {
      box: 1,
      dueAt: new Date(2026, 5, 10, 12, 0).toISOString(),
      passCount: 0,
      failCount: 1,
    };

    const details = getMissingPrereqDetails(course, progress, course.lessons['lesson-three']!, now);
    assert.deepEqual(
      details.map((d) => ({
        conceptId: d.conceptId,
        title: d.title,
        isDueNow: d.isDueNow,
        practicedToday: d.practicedToday,
        teachingLessonId: d.teachingLessonId,
      })),
      [
        {
          conceptId: 'concept-b',
          title: 'backbeat gravity',
          isDueNow: true,
          practicedToday: false,
          teachingLessonId: 'lesson-two',
        },
        {
          conceptId: 'concept-a',
          title: 'quarter-note pulse',
          isDueNow: false,
          practicedToday: true,
          teachingLessonId: 'lesson-one',
        },
      ],
    );

    const upcoming = getNextUpcomingReview(progress, course, now.toISOString());
    assert.deepEqual(upcoming, {
      conceptId: 'concept-a',
      title: 'quarter-note pulse',
      box: 1,
      dueAt: new Date(2026, 5, 11, 4, 0).toISOString(),
    });
  });

  it('parses legacy ProgressState without lastPracticedAt and preserves newest on ledger merge', () => {
    const legacy = {
      version: 1,
      concepts: {
        'old-c': {
          box: 1,
          dueAt: '2026-06-11T11:00:00.000Z',
          passCount: 0,
          failCount: 1,
        },
      },
      lessons: {},
      items: {},
      xp: 10,
      hearts: 4,
      streakDays: 1,
      dailyXp: 10,
      dailyXpDate: '2026-06-10',
    };

    const parsed = ProgressStateSchema.parse(legacy);
    assert.equal(parsed.concepts['old-c']?.lastPracticedAt, undefined);

    const ledger: IdsLedger = {
      concepts: ['new-c'],
      lessons: [],
      renamed: { concepts: { 'old-c': 'new-c' }, lessons: {} },
      retired: { concepts: [], lessons: [] },
    };
    const imported = parseProgressBackupJson(JSON.stringify(legacy), ledger, {}, '2026-06-10');
    assert.equal(imported.concepts['new-c']?.box, 1);
    assert.equal(imported.concepts['new-c']?.lastPracticedAt, undefined);

    const withPracticed = {
      ...parsed,
      concepts: {
        'old-c': {
          ...parsed.concepts['old-c']!,
          lastPracticedAt: '2026-06-10T20:00:00.000Z',
        },
        'new-c': {
          box: 1,
          dueAt: '2026-06-11T11:00:00.000Z',
          lastPracticedAt: '2026-06-10T22:00:00.000Z',
          passCount: 0,
          failCount: 1,
        },
      },
    };
    const merged = migrateProgressWithLedger(withPracticed, ledger);
    assert.equal(merged.changed, true);
    assert.equal(merged.progress.concepts['new-c']?.lastPracticedAt, '2026-06-10T22:00:00.000Z');
  });

  it('scopes createReviewSession strictly to currently due requested concepts and preserves batch mode when omitted', () => {
    const course = makeCourseFixture();
    const now = new Date(2026, 5, 10, 10, 0);
    const nowIso = now.toISOString();
    const overdueIso = new Date(now.getTime() - 3_600_000).toISOString();
    const futureIso = new Date(now.getTime() + 86_400_000).toISOString();

    const progress = createInitialProgress('2026-06-10');
    progress.concepts = {
      'concept-a': { box: 2, dueAt: overdueIso, passCount: 1, failCount: 0 },
      'concept-b': { box: 1, dueAt: futureIso, passCount: 0, failCount: 1 },
      'concept-c': { box: 3, dueAt: overdueIso, passCount: 2, failCount: 0 },
    };

    const fullBatch = createReviewSession(course, progress, { nowIso, rng: fixedRng([0]) });
    assert.equal(fullBatch.targetConceptIds, undefined);
    assert.deepEqual(
      fullBatch.items.map((item) => item.conceptId),
      ['concept-a', 'concept-c'],
    );

    // Scoped to one due concept -> returns only that concept.
    const scopedSingle = createReviewSession(course, progress, {
      conceptIds: ['concept-c', 'concept-c'],
      nowIso,
      rng: fixedRng([0]),
    });
    assert.deepEqual(scopedSingle.targetConceptIds, ['concept-c']);
    assert.deepEqual(
      scopedSingle.items.map((item) => item.conceptId),
      ['concept-c'],
    );

    // Scoped to non-due consolidating box-1 and unknown IDs -> returns empty (cannot promote early).
    const scopedBlocked = createReviewSession(course, progress, {
      conceptIds: ['concept-b', 'unknown-concept'],
      nowIso,
      rng: fixedRng([0]),
    });
    assert.deepEqual(scopedBlocked.targetConceptIds, ['concept-b', 'unknown-concept']);
    assert.equal(scopedBlocked.items.length, 0);
    assert.equal(scopedBlocked.completed, true);
  });

  it('interleaves multi-course due reviews globally, supports courseId filter, and marks cross-course prereqs', () => {
    const courseA = makeCourseFixture();
    const courseB: CompiledCourse = {
      id: 'course-b',
      title: 'course b',
      summary: 'sibling',
      concepts: [{ id: 'concept-x', title: 'tonal home', summary: 'tonic' }],
      units: [{ id: 'u-b', title: 'u b', summary: 'u b', lessonIds: ['lesson-x'] }],
      upcomingUnits: [],
      lessons: {
        'lesson-x': {
          id: 'lesson-x',
          title: 'find tonic',
          summary: 's',
          estimatedMinutes: 4,
          teaches: ['concept-x'],
          uses: ['concept-a'],
          steps: [
            {
              id: 'lx-s1',
              blockType: 'multiple_choice',
              contentHash: HASH_1,
              props: {
                prompt: 'pick',
                options: [
                  { id: 'a', label: 'a' },
                  { id: 'b', label: 'b' },
                ],
                correctOptionId: 'a',
                explanation: 'a.',
                shuffleOptions: false,
              },
            },
          ],
        },
      },
      pools: {
        'concept-x': {
          conceptId: 'concept-x',
          items: [makePoolItem('x-1', HASH_1)],
        },
      },
    };

    const now = new Date(2026, 5, 10, 10, 0);
    const nowIso = now.toISOString();
    const oldest = new Date(now.getTime() - 7_200_000).toISOString();
    const older = new Date(now.getTime() - 5_400_000).toISOString();
    const recent = new Date(now.getTime() - 3_600_000).toISOString();

    const progress = createInitialProgress('2026-06-10');
    progress.concepts = {
      'concept-a': { box: 1, dueAt: oldest, passCount: 0, failCount: 1 },
      'concept-b': { box: 2, dueAt: older, passCount: 1, failCount: 0 },
      'concept-x': { box: 2, dueAt: recent, passCount: 1, failCount: 0 },
    };

    const interleaved = createReviewSession([courseA, courseB], progress, {
      nowIso,
      rng: fixedRng([0]),
    });
    assert.deepEqual(
      interleaved.items.map((item) => item.conceptId),
      ['concept-a', 'concept-x', 'concept-b'],
    );

    const onlyB = createReviewSession([courseA, courseB], progress, {
      courseId: 'course-b',
      nowIso,
      rng: fixedRng([0]),
    });
    assert.deepEqual(
      onlyB.items.map((item) => item.conceptId),
      ['concept-x'],
    );

    const missing = getMissingPrereqDetails(
      courseB,
      progress,
      courseB.lessons['lesson-x']!,
      now,
      [courseA, courseB],
    );
    assert.equal(missing[0]?.teachingCourseId, 'test-course');
    assert.equal(missing[0]?.isCrossCourse, true);
  });
});
