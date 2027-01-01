import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { CompiledCourse, CompiledLesson } from '../../src/contract/index.ts';
import {
  buildCourseMapModel,
  buildMetroDagModel,
  buildParallelBusPath,
  createInitialProgress,
} from '../../src/engine/index.ts';

const HASH = 'a'.repeat(64);

function makeLesson(
  id: string,
  title: string,
  teaches: string[],
  uses: string[] = [],
  estimatedMinutes = 5,
): CompiledLesson {
  return {
    id,
    title,
    summary: `summary for ${title}`,
    estimatedMinutes,
    teaches,
    uses,
    steps: [
      {
        id: `${id}-s1`,
        blockType: 'markdown_callout',
        contentHash: HASH,
        props: { body: 'intro', emphasis: 'neutral', ctaLabel: 'continue' },
      },
    ],
  };
}

describe('buildParallelBusPath', () => {
  it('returns straight vertical segment when |x2 - x1| < 0.5', () => {
    assert.equal(buildParallelBusPath(180, 100, 180, 168, 0), 'M 180 100 L 180 168');
    assert.equal(buildParallelBusPath(180, 100, 180.3, 168, -6), 'M 174 100 L 174 168');
    assert.equal(buildParallelBusPath(180, 100, 180, 168, 13), 'M 193 100 L 193 168');
  });

  it('applies exact 45-degree tan(22.5 deg) miter offset and >= 12 px vertical lead-in', () => {
    const miter = Math.SQRT2 - 1;
    const x1 = 132;
    const y1 = 100;
    const x2 = 96;
    const y2 = 176;
    const offset = 6;
    const pathStr = buildParallelBusPath(x1, y1, x2, y2, offset);
    const matches = [...pathStr.matchAll(/[ML]\s+([-\d.]+)\s+([-\d.]+)/g)].map((m) => [
      Number(m[1]),
      Number(m[2]),
    ]);
    assert.equal(matches.length, 4);

    // dx = -36 (dir = -1), spanY = 76, diag = min(36, 52) = 36, midY = 138, m1 = 120, m2 = 156
    const expectedMiter = -(-1) * offset * miter;
    assert.equal(matches[0]![0], x1 + offset);
    assert.equal(matches[0]![1], y1);
    assert.equal(matches[1]![0], x1 + offset);
    assert.ok(Math.abs(matches[1]![1]! - (120 + expectedMiter)) < 0.02);
    assert.equal(matches[2]![0], x2 + offset);
    assert.ok(Math.abs(matches[2]![1]! - (156 + expectedMiter)) < 0.02);
    assert.equal(matches[3]![0], x2 + offset);
    assert.equal(matches[3]![1], y2);

    // Tight vertical span clamps diag to spanY - 24 preserving >= 12 px vertical lead-ins.
    const tight = buildParallelBusPath(132, 100, 228, 140, 0);
    const tightPts = [...tight.matchAll(/[ML]\s+([-\d.]+)\s+([-\d.]+)/g)].map((m) => [
      Number(m[1]),
      Number(m[2]),
    ]);
    assert.ok(tightPts[1]![1]! - tightPts[0]![1]! >= 12);
    assert.ok(tightPts[3]![1]! - tightPts[2]![1]! >= 12);
  });
});

describe('buildCourseMapModel', () => {
  it('wraps depth buckets > 2 into max-2-column rows and stacks upcomingUnits', () => {
    const course: CompiledCourse = {
      id: 'wide-course',
      title: 'wide course',
      summary: 'tests wrapping',
      concepts: [
        { id: 'c0', title: 'c0', summary: 's0' },
        { id: 'c1', title: 'c1', summary: 's1' },
        { id: 'c2', title: 'c2', summary: 's2' },
        { id: 'c3', title: 'c3', summary: 's3' },
        { id: 'c4', title: 'c4', summary: 's4' },
      ],
      units: [
        {
          id: 'u1',
          title: 'unit one',
          summary: 'u1',
          lessonIds: ['l0', 'l1', 'l2', 'l3', 'l4'],
        },
      ],
      upcomingUnits: [
        { id: 'u2', title: 'unit two', summary: 'future 2', lessonCount: 4 },
        { id: 'u3', title: 'unit three', summary: 'future 3', lessonCount: 3 },
      ],
      lessons: {
        l0: makeLesson('l0', 'root', ['c0']),
        l1: makeLesson('l1', 'branch a', ['c1'], ['c0']),
        l2: makeLesson('l2', 'branch b', ['c2'], ['c0']),
        l3: makeLesson('l3', 'branch c', ['c3'], ['c0']),
        l4: makeLesson('l4', 'merge', ['c4'], ['c1', 'c2', 'c3']),
      },
      pools: {},
    };

    const model = buildCourseMapModel(course, createInitialProgress('2026-12-30'), {
      now: new Date(2026, 11, 30, 10, 0),
    });

    const node = (id: string) => model.nodes.find((n) => n.lessonId === id)!;
    assert.equal(node('l0').row, 0);
    assert.equal(node('l0').lane, 'single');
    assert.equal(node('l1').row, 1);
    assert.equal(node('l1').lane, 'left');
    assert.equal(node('l2').row, 1);
    assert.equal(node('l2').lane, 'right');
    assert.equal(node('l3').row, 2);
    assert.equal(node('l3').lane, 'single');
    assert.equal(node('l4').row, 3);
    assert.equal(node('l4').lane, 'single');

    assert.equal(model.upcomingSectors.length, 2);
    assert.equal(model.upcomingSectors[0]?.sectorNumber, 2);
    assert.equal(model.upcomingSectors[1]?.sectorNumber, 3);
    assert.ok(model.upcomingDividerY !== undefined);
    assert.ok(model.upcomingSectors[0]!.y > model.upcomingDividerY!);
    assert.ok(model.upcomingSectors[1]!.y > model.upcomingSectors[0]!.y);
    assert.equal(model.focusLessonId, 'l0');
  });

  it('aggregates multi-concept lessons, prioritizes due over mastered/solid, and marks relocked with preserved height', () => {
    const now = new Date(2026, 11, 30, 10, 0);
    const pastIso = new Date(now.getTime() - 3_600_000).toISOString();
    const futureIso = new Date(now.getTime() + 5 * 86_400_000).toISOString();
    const nowIso = now.toISOString();

    const course: CompiledCourse = {
      id: 'state-course',
      title: 'state course',
      summary: 'tests tower states',
      concepts: [
        { id: 'c1', title: 'one', summary: 's' },
        { id: 'c2', title: 'two', summary: 's' },
        { id: 'c3', title: 'three', summary: 's' },
        { id: 'c4', title: 'four', summary: 's' },
      ],
      units: [
        { id: 'u1', title: 'unit one', summary: 'u1', lessonIds: ['l1', 'l2', 'l3'] },
      ],
      upcomingUnits: [],
      lessons: {
        l1: makeLesson('l1', 'prereq', ['c1']),
        l2: makeLesson('l2', 'multi', ['c2', 'c3']),
        l3: makeLesson('l3', 'relocked', ['c4'], ['c1']),
      },
      pools: {},
    };

    const progress = createInitialProgress('2026-12-30');
    progress.lessons = {
      l1: { completedAt: nowIso, completions: 1, hadFailures: true },
      l2: { completedAt: nowIso, completions: 1, hadFailures: false },
      l3: { completedAt: nowIso, completions: 1, hadFailures: false },
    };
    progress.concepts = {
      c1: { box: 1, dueAt: futureIso, lastReviewedAt: nowIso, passCount: 0, failCount: 1 },
      c2: { box: 5, dueAt: futureIso, lastReviewedAt: nowIso, passCount: 5, failCount: 0 },
      c3: {
        box: 3,
        dueAt: pastIso,
        lastReviewedAt: nowIso,
        lastPracticedAt: nowIso,
        passCount: 2,
        failCount: 0,
      },
      c4: { box: 4, dueAt: futureIso, lastReviewedAt: nowIso, passCount: 3, failCount: 0 },
    };

    const model = buildCourseMapModel(course, progress, { now });
    const l1 = model.nodes.find((n) => n.lessonId === 'l1')!;
    const l2 = model.nodes.find((n) => n.lessonId === 'l2')!;
    const l3 = model.nodes.find((n) => n.lessonId === 'l3')!;

    assert.equal(l1.state, 'consolidating');
    assert.equal(l1.ext, 15);
    assert.equal(l2.box, 3);
    assert.equal(l2.isDueNow, true);
    assert.equal(l2.drilledToday, true);
    assert.equal(l2.state, 'due');
    assert.equal(l2.ext, 22);
    assert.equal(l3.state, 'relocked');
    assert.equal(l3.ext, 26); // preserves box 4 height
    assert.equal(model.sectors[0]?.dueCount, 1);
  });

  it('classifies adjacent-unit edges as local and skip-row/skip-unit edges as side-rail with accurate counts', () => {
    const course: CompiledCourse = {
      id: 'edge-course',
      title: 'edge course',
      summary: 'tests edges',
      concepts: [
        { id: 'c1', title: 'c1', summary: 's' },
        { id: 'c2', title: 'c2', summary: 's' },
        { id: 'c3', title: 'c3', summary: 's' },
        { id: 'c4', title: 'c4', summary: 's' },
        { id: 'c5', title: 'c5', summary: 's' },
      ],
      units: [
        { id: 'u1', title: 'u1', summary: 'u1', lessonIds: ['l1', 'l2', 'l3'] },
        { id: 'u2', title: 'u2', summary: 'u2', lessonIds: ['l4', 'l5'] },
      ],
      upcomingUnits: [],
      lessons: {
        l1: makeLesson('l1', 'one', ['c1']),
        l2: makeLesson('l2', 'two', ['c2'], ['c1']),
        l3: makeLesson('l3', 'three', ['c3'], ['c1', 'c2']),
        l4: makeLesson('l4', 'four', ['c4'], ['c3']),
        l5: makeLesson('l5', 'five', ['c5'], ['c1', 'c4']),
      },
      pools: {},
    };

    const progress = createInitialProgress('2026-12-30');
    const now = new Date(2026, 11, 30, 10, 0);
    progress.concepts['c1'] = {
      box: 2,
      dueAt: new Date(now.getTime() + 86_400_000).toISOString(),
      passCount: 1,
      failCount: 0,
    };

    const model = buildCourseMapModel(course, progress, { now });
    const edge = (from: string, to: string) =>
      model.edges.find((e) => e.fromLessonId === from && e.toLessonId === to)!;

    assert.equal(edge('l1', 'l2').kind, 'local');
    assert.equal(edge('l1', 'l2').status, 'energized');
    assert.equal(edge('l1', 'l3').kind, 'side-rail');
    assert.equal(edge('l3', 'l4').kind, 'local'); // adjacent unit boundary
    assert.equal(edge('l1', 'l5').kind, 'side-rail'); // cross-unit skip

    const node = (id: string) => model.nodes.find((n) => n.lessonId === id)!;
    assert.equal(node('l1').hiddenSideRailCount, 2);
    assert.equal(node('l3').hiddenSideRailCount, 1);
    assert.equal(node('l5').hiddenSideRailCount, 1);
    assert.equal(node('l2').hiddenSideRailCount, 0);
  });

  it('builds Arrival Platforms for cross-course prereqs and transitions Metro DAG edge states', () => {
    const now = new Date(2026, 11, 30, 10, 0);
    const futureIso = new Date(now.getTime() + 3 * 86_400_000).toISOString();

    const keys: CompiledCourse = {
      id: 'keys-scales-and-ear',
      title: 'keys, scales & ear',
      shortTitle: 'keys',
      cityTheme: 'jungle-canopy',
      wave: 'wave-1',
      summary: 'keys',
      concepts: [{ id: 'k-third', title: 'major/minor 3rd', summary: 's' }],
      units: [{ id: 'k-u1', title: 'u1', summary: 'u1', lessonIds: ['k-l1'] }],
      upcomingUnits: [],
      lessons: { 'k-l1': makeLesson('k-l1', 'major vs minor 3rd', ['k-third']) },
      pools: {},
    };

    const chords: CompiledCourse = {
      id: 'chords-and-progressions',
      title: 'chords & progressions',
      shortTitle: 'chords',
      cityTheme: 'neon-zen-creek',
      wave: 'wave-1',
      summary: 'chords',
      concepts: [{ id: 'c-triad', title: 'triad shapes', summary: 's' }],
      units: [{ id: 'c-u1', title: 'u1', summary: 'u1', lessonIds: ['c-l1'] }],
      upcomingUnits: [],
      lessons: { 'c-l1': makeLesson('c-l1', 'triad shapes', ['c-triad'], ['k-third']) },
      pools: {},
    };

    // Unstarted -> blocking edge & blocked Arrival Platform.
    const progBox1 = createInitialProgress('2026-12-30');
    progBox1.concepts['k-third'] = {
      box: 1,
      dueAt: futureIso,
      passCount: 0,
      failCount: 1,
    };

    const chordsMapBlocked = buildCourseMapModel(chords, progBox1, {
      now,
      allCourses: [keys, chords],
    });
    assert.equal(chordsMapBlocked.arrivalPlatforms.length, 1);
    assert.equal(chordsMapBlocked.arrivalPlatforms[0]?.allMet, false);
    assert.equal(chordsMapBlocked.nodes[0]?.crossCoursePrereqs[0]?.sourceCourseId, 'keys-scales-and-ear');
    assert.equal(chordsMapBlocked.nodes[0]?.crossCoursePrereqs[0]?.met, false);

    const dagBlocked = buildMetroDagModel([keys, chords], progBox1, { now });
    const edgeBlocked = dagBlocked.edges.find((e) => e.id === 'keys->chords')!;
    assert.equal(edgeBlocked.status, 'blocking');
    assert.equal(edgeBlocked.blocker?.targetLessonId, 'k-l1');
    const arrangeEdge = dagBlocked.edges.find((e) => e.id === 'chords->arrange')!;
    assert.equal(arrangeEdge.status, 'unstarted');
    assert.equal(dagBlocked.stations.find((s) => s.courseId === 'loop-to-track-arrangement')?.isLive, false);

    // Box 2 -> energized edge & energized Arrival Platform.
    const progBox2 = createInitialProgress('2026-12-30');
    progBox2.concepts['k-third'] = {
      box: 2,
      dueAt: futureIso,
      passCount: 1,
      failCount: 0,
    };
    const chordsMapOpen = buildCourseMapModel(chords, progBox2, {
      now,
      allCourses: [keys, chords],
    });
    assert.equal(chordsMapOpen.arrivalPlatforms[0]?.allMet, true);
    assert.equal(chordsMapOpen.nodes[0]?.crossCoursePrereqs[0]?.met, true);

    const dagOpen = buildMetroDagModel([keys, chords], progBox2, { now });
    assert.equal(dagOpen.edges.find((e) => e.id === 'keys->chords')?.status, 'energized');
  });
});
