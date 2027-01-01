import { useCallback, useMemo, useRef, useState } from 'react';
import type { CityThemeId, CompiledCourse, CompiledLesson, ProgressState, ReviewScope } from '../contract/index.ts';
import {
  ROADMAP_COURSES,
  UNLOCK_MIN_BOX,
  buildCourseMapModel,
  buildMetroDagModel,
  createInitialProgress,
  getDueConceptIds,
  resolveCourseDisplayMeta,
} from '../engine/index.ts';
import { CitySplitBar, ReturnTicketPill } from './CitySplitBar.tsx';
import type { CitySplitLaneSummary } from './CitySplitBar.tsx';
import {
  CourseMapLane,
  CourseMapView,
  SectorVerticalRail,
  buildSectorRailItems,
} from './CourseMapView.tsx';
import type { CourseMapScrollRequest, SectorJumpRequest } from './CourseMapView.tsx';
import { MetroDagDrawer } from './MetroDagDrawer.tsx';
import { NodeInspectorSheet } from './NodeInspectorSheet.tsx';
import { routeToHash } from './router.ts';
import type { AppRoute } from './router.ts';
import type { ResolvedTheme } from './theme.ts';

type FixturePreset = 'all-states' | 'multi-sector' | 'consolidating' | 'zero-hearts' | 'multi-course';

const DUMMY_HASH = '0'.repeat(64);
const CITY_THEMES: ReadonlyArray<{ id: CityThemeId; label: string }> = [
  { id: 'circuitry', label: 'circuit' },
  { id: 'jungle-canopy', label: 'jungle' },
  { id: 'neon-zen-creek', label: 'zen' },
  { id: 'eurorack', label: 'euro' },
  { id: 'vinyl-metro', label: 'vinyl' },
];

function makeDemoLesson(
  id: string,
  title: string,
  summary: string,
  teaches: string[],
  uses: string[] = [],
  estimatedMinutes = 5,
): CompiledLesson {
  return {
    id,
    title,
    summary,
    estimatedMinutes,
    teaches,
    uses,
    steps: [
      {
        id: `${id}-s1`,
        blockType: 'markdown_callout',
        contentHash: DUMMY_HASH,
        props: {
          body: 'throwaway preview entry.',
          emphasis: 'neutral',
          ctaLabel: 'continue',
        },
      },
    ],
  };
}

function buildDemoCourse(preset: Exclude<FixturePreset, 'multi-course'>): CompiledCourse {
  const concepts = [
    { id: 'demo-c1', title: 'steady pulse', summary: 'anchor beats cleanly.' },
    { id: 'demo-c2', title: 'backbeat anchor', summary: 'feel 2 and 4 lift.' },
    { id: 'demo-c3', title: 'hat density', summary: 'shift subdivisions smoothly.' },
    { id: 'demo-c4', title: 'offbeat lift', summary: 'shape open-hat energy.' },
    { id: 'demo-c5', title: 'tempo framing', summary: 'hear half and double time.' },
    { id: 'demo-c6', title: 'multi-track ear', summary: 'decode grooves in passes.' },
    { id: 'demo-c7', title: 'kick pickup', summary: 'anticipate strong beats.' },
    { id: 'demo-c8', title: 'accent contour', summary: 'balance loud and soft.' },
  ];

  const lessons: Record<string, CompiledLesson> = {
    'demo-l1': makeDemoLesson('demo-l1', 'pulse & grid', 'throwaway mastered tower fixture.', ['demo-c1'], [], 4),
    'demo-l2': makeDemoLesson('demo-l2', 'backbeat gravity', 'throwaway solid tower with skip-row uplink.', ['demo-c2'], ['demo-c1'], 5),
    'demo-l3': makeDemoLesson('demo-l3', 'subdivisions', 'throwaway due or consolidating tower fixture.', ['demo-c3'], ['demo-c2'], 5),
    'demo-l4': makeDemoLesson('demo-l4', 'offbeat choke', 'throwaway left-lane tower fixture.', ['demo-c4'], ['demo-c3'], 5),
    'demo-l5': makeDemoLesson('demo-l5', 'tempo framing', 'throwaway right-lane tower with skip-row link.', ['demo-c5'], ['demo-c2', 'demo-c3'], 5),
    'demo-l6': makeDemoLesson('demo-l6', '3-pass listening', 'throwaway ready or locked convergence fixture.', ['demo-c6'], ['demo-c4', 'demo-c5'], 6),
  };

  if (preset === 'multi-sector' || preset === 'all-states') {
    lessons['demo-l7'] = makeDemoLesson('demo-l7', 'kick anticipation', 'throwaway sector 2 relocked or locked tower.', ['demo-c7'], ['demo-c6'], 5);
    lessons['demo-l8'] = makeDemoLesson('demo-l8', 'velocity contour', 'throwaway sector 2 ready tower.', ['demo-c8'], ['demo-c3', 'demo-c7'], 6);
  }

  return {
    id: 'demo-synth-city',
    title: 'demo synth city',
    shortTitle: 'demo',
    cityTheme: 'circuitry',
    wave: 'live',
    motif: '◈',
    summary: 'throwaway fixture showcasing all lesson map states.',
    concepts,
    units: [
      {
        id: 'demo-sector-1',
        title: 'grid & pulse basics',
        summary: 'throwaway sector 1.',
        lessonIds: ['demo-l1', 'demo-l2', 'demo-l3', 'demo-l4', 'demo-l5', 'demo-l6'],
      },
      ...(preset === 'multi-sector' || preset === 'all-states'
        ? [
            {
              id: 'demo-sector-2',
              title: 'dynamics & phrasing',
              summary: 'throwaway sector 2.',
              lessonIds: ['demo-l7', 'demo-l8'],
            },
          ]
        : []),
    ],
    upcomingUnits: [
      { id: 'demo-sector-3', title: 'variation & turnaround', summary: 'upcoming placeholder district block.', lessonCount: 4 },
      { id: 'demo-sector-4', title: 'applied genre lenses', summary: 'upcoming placeholder district block.', lessonCount: 3 },
    ],
    lessons,
    pools: {},
  };
}

function buildMultiCourseFixture(): { courses: CompiledCourse[]; progress: ProgressState; now: Date } {
  const now = new Date();
  const nowIso = now.toISOString();
  const pastIso = new Date(now.getTime() - 3_600_000).toISOString();
  const futureIso = new Date(now.getTime() + 4 * 86_400_000).toISOString();

  const poolFor = (id: string) => ({
    conceptId: id,
    items: [
      {
        id: `${id}-p1`,
        blockType: 'multiple_choice' as const,
        contentHash: DUMMY_HASH,
        props: {
          prompt: 'fixture review item',
          options: [
            { id: 'a', label: 'option a' },
            { id: 'b', label: 'option b' },
          ],
          correctOptionId: 'a',
          explanation: 'fixture.',
          shuffleOptions: false,
        },
      },
    ],
  });

  const drums: CompiledCourse = {
    id: 'drum-sequencing',
    title: 'drum sequencing',
    shortTitle: 'drums',
    cityTheme: 'circuitry',
    wave: 'live',
    motif: '◈',
    summary: 'fixture drum lane.',
    concepts: [
      { id: 'fx-d-pulse', title: 'pulse grid', summary: 'steady pulse.' },
      { id: 'fx-d-pocket', title: 'pocket groove', summary: 'offbeat pocket.' },
      { id: 'fx-d-drop', title: 'beat-4 dropout', summary: 'bar-end space.' },
    ],
    units: [
      { id: 'fx-drums-u1', title: 'pulse & pocket', summary: 'u1', lessonIds: ['fx-d1', 'fx-d2', 'fx-d3'] },
    ],
    upcomingUnits: [{ id: 'fx-drums-u2', title: 'genre lenses', summary: 'upcoming fixture.', lessonCount: 4 }],
    lessons: {
      'fx-d1': makeDemoLesson('fx-d1', 'pulse & grid', 'throwaway mastered drum tower.', ['fx-d-pulse']),
      'fx-d2': makeDemoLesson('fx-d2', 'pocket & offbeats', 'throwaway due drum tower.', ['fx-d-pocket'], ['fx-d-pulse']),
      'fx-d3': makeDemoLesson('fx-d3', 'beat-4 dropouts', 'throwaway ready drum tower.', ['fx-d-drop'], ['fx-d-pocket']),
    },
    pools: { 'fx-d-pulse': poolFor('fx-d-pulse'), 'fx-d-pocket': poolFor('fx-d-pocket'), 'fx-d-drop': poolFor('fx-d-drop') },
  };

  const keys: CompiledCourse = {
    id: 'keys-scales-and-ear',
    title: 'keys, scales & ear',
    shortTitle: 'keys',
    cityTheme: 'jungle-canopy',
    wave: 'wave-1',
    motif: '❖',
    summary: 'fixture keys lane.',
    concepts: [
      { id: 'fx-k-tonic', title: 'tonal center', summary: 'find home.' },
      { id: 'fx-k-third', title: 'major/minor 3rd', summary: 'color switch.' },
      { id: 'fx-k-penta', title: 'pentatonic map', summary: 'five-note landmarks.' },
    ],
    units: [
      { id: 'fx-keys-u1', title: 'tonal home', summary: 'u1', lessonIds: ['fx-k1', 'fx-k2', 'fx-k3'] },
    ],
    upcomingUnits: [{ id: 'fx-keys-u2', title: 'modes & color', summary: 'upcoming fixture.', lessonCount: 4 }],
    lessons: {
      'fx-k1': makeDemoLesson('fx-k1', 'find the tonic', 'throwaway solid keys tower.', ['fx-k-tonic']),
      'fx-k2': makeDemoLesson('fx-k2', 'major vs minor 3rd', 'throwaway blocking box-1 due keys tower.', ['fx-k-third'], ['fx-k-tonic']),
      'fx-k3': makeDemoLesson('fx-k3', 'pentatonic shapes', 'throwaway locked keys tower.', ['fx-k-penta'], ['fx-k-third']),
    },
    pools: { 'fx-k-tonic': poolFor('fx-k-tonic'), 'fx-k-third': poolFor('fx-k-third'), 'fx-k-penta': poolFor('fx-k-penta') },
  };

  const chords: CompiledCourse = {
    id: 'chords-and-progressions',
    title: 'chords & progressions',
    shortTitle: 'chords',
    cityTheme: 'neon-zen-creek',
    wave: 'wave-1',
    motif: '⛩',
    summary: 'fixture chords lane.',
    concepts: [
      { id: 'fx-c-triad', title: 'triad shapes', summary: 'root 3rd 5th.' },
      { id: 'fx-c-gravity', title: '4-bar gravity', summary: 'loop motion.' },
    ],
    units: [
      { id: 'fx-chords-u1', title: 'chord pillars', summary: 'u1', lessonIds: ['fx-c1', 'fx-c2'] },
    ],
    upcomingUnits: [{ id: 'fx-chords-u2', title: 'modal lifts', summary: 'upcoming fixture.', lessonCount: 3 }],
    lessons: {
      'fx-c1': makeDemoLesson('fx-c1', 'triad shapes', 'gated on keys box 2.', ['fx-c-triad'], ['fx-k-third']),
      'fx-c2': makeDemoLesson('fx-c2', '4-bar gravity loops', 'harmonic loops.', ['fx-c-gravity'], ['fx-c-triad']),
    },
    pools: { 'fx-c-triad': poolFor('fx-c-triad'), 'fx-c-gravity': poolFor('fx-c-gravity') },
  };

  const melody: CompiledCourse = {
    id: 'melody-and-lead',
    title: 'melody & lead',
    shortTitle: 'melody',
    cityTheme: 'eurorack',
    wave: 'wave-1',
    motif: '⊞',
    summary: 'fixture melody lane.',
    concepts: [
      { id: 'fx-m-motif', title: 'rhythm motifs', summary: '1-note hooks.' },
      { id: 'fx-m-call', title: 'call & answer', summary: '2-bar phrasing.' },
    ],
    units: [
      { id: 'fx-melody-u1', title: 'melodic hooks', summary: 'u1', lessonIds: ['fx-m1', 'fx-m2'] },
    ],
    upcomingUnits: [{ id: 'fx-melody-u2', title: 'synth solo arcs', summary: 'upcoming fixture.', lessonCount: 3 }],
    lessons: {
      'fx-m1': makeDemoLesson('fx-m1', '1-note rhythm motifs', 'gated on 3 sibling lines.', ['fx-m-motif'], ['fx-d-pocket', 'fx-k-penta', 'fx-c-triad']),
      'fx-m2': makeDemoLesson('fx-m2', '2-bar call & answer', 'melodic phrasing.', ['fx-m-call'], ['fx-m-motif']),
    },
    pools: { 'fx-m-motif': poolFor('fx-m-motif'), 'fx-m-call': poolFor('fx-m-call') },
  };

  const arrange: CompiledCourse = {
    id: 'loop-to-track-arrangement',
    title: 'loop-to-track arrangement',
    shortTitle: 'arrange',
    cityTheme: 'vinyl-metro',
    wave: 'wave-2',
    motif: '◎',
    summary: 'fixture arrange lane.',
    concepts: [{ id: 'fx-a-carve', title: '4-stem carving', summary: 'section contrast.' }],
    units: [
      { id: 'fx-arrange-u1', title: 'energy carving', summary: 'u1', lessonIds: ['fx-a1'] },
    ],
    upcomingUnits: [{ id: 'fx-arrange-u2', title: 'section arcs', summary: 'upcoming fixture.', lessonCount: 3 }],
    lessons: {
      'fx-a1': makeDemoLesson('fx-a1', '4-stem loop carving', 'gated on drums, chords, melody.', ['fx-a-carve'], ['fx-d-drop', 'fx-c-gravity', 'fx-m-call']),
    },
    pools: { 'fx-a-carve': poolFor('fx-a-carve') },
  };

  const progress = createInitialProgress();
  progress.hearts = 5;
  progress.lessons = {
    'fx-d1': { completedAt: pastIso, completions: 2, hadFailures: false },
    'fx-d2': { completedAt: pastIso, completions: 1, hadFailures: false },
    'fx-k1': { completedAt: pastIso, completions: 1, hadFailures: false },
    'fx-k2': { completedAt: nowIso, completions: 1, hadFailures: true },
  };
  progress.concepts = {
    'fx-d-pulse': { box: 5, dueAt: futureIso, lastReviewedAt: pastIso, passCount: 5, failCount: 0 },
    'fx-d-pocket': { box: 2, dueAt: pastIso, lastReviewedAt: pastIso, passCount: 1, failCount: 0 },
    'fx-k-tonic': { box: 3, dueAt: futureIso, lastReviewedAt: pastIso, passCount: 2, failCount: 0 },
    'fx-k-third': { box: 1, dueAt: pastIso, lastReviewedAt: nowIso, passCount: 0, failCount: 1 },
  };

  return { courses: [drums, keys, chords, melody, arrange], progress, now };
}

function buildDemoProgress(preset: Exclude<FixturePreset, 'multi-course'>, now: Date): ProgressState {
  const nowIso = now.toISOString();
  const pastIso = new Date(now.getTime() - 3_600_000).toISOString();
  const tomorrow4am = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 4, 0, 0, 0).toISOString();
  const inThreeDays = new Date(now.getTime() + 3 * 86_400_000).toISOString();
  const inThirtyFiveDays = new Date(now.getTime() + 35 * 86_400_000).toISOString();
  const progress = createInitialProgress();

  if (preset === 'consolidating') {
    progress.hearts = 4;
    progress.lessons['demo-l1'] = { completedAt: nowIso, completions: 1, hadFailures: true };
    progress.concepts['demo-c1'] = { box: 1, dueAt: tomorrow4am, lastReviewedAt: nowIso, lastPracticedAt: nowIso, passCount: 0, failCount: 1 };
    return progress;
  }

  if (preset === 'zero-hearts') {
    progress.hearts = 0;
    progress.lessons['demo-l1'] = { completedAt: nowIso, completions: 1, hadFailures: false };
    progress.concepts['demo-c1'] = { box: 3, dueAt: inThreeDays, lastReviewedAt: nowIso, passCount: 2, failCount: 0 };
    return progress;
  }

  if (preset === 'multi-sector') {
    progress.hearts = 5;
    for (const [lid, cid, box, dueAt] of [
      ['demo-l1', 'demo-c1', 5, inThirtyFiveDays],
      ['demo-l2', 'demo-c2', 4, inThreeDays],
      ['demo-l3', 'demo-c3', 3, inThreeDays],
      ['demo-l4', 'demo-c4', 2, pastIso],
      ['demo-l5', 'demo-c5', 2, inThreeDays],
      ['demo-l6', 'demo-c6', 2, inThreeDays],
    ] as const) {
      progress.lessons[lid] = { completedAt: nowIso, completions: 1, hadFailures: false };
      progress.concepts[cid] = { box, dueAt, lastReviewedAt: nowIso, passCount: box, failCount: 0 };
    }
    return progress;
  }

  progress.hearts = 4;
  progress.lessons = {
    'demo-l1': { completedAt: nowIso, completions: 2, hadFailures: false },
    'demo-l2': { completedAt: nowIso, completions: 1, hadFailures: false },
    'demo-l3': { completedAt: nowIso, completions: 1, hadFailures: false },
    'demo-l4': { completedAt: nowIso, completions: 1, hadFailures: true },
    'demo-l7': { completedAt: nowIso, completions: 1, hadFailures: false },
  };
  progress.concepts = {
    'demo-c1': { box: 5, dueAt: inThirtyFiveDays, lastReviewedAt: nowIso, passCount: 5, failCount: 0 },
    'demo-c2': { box: 3, dueAt: inThreeDays, lastReviewedAt: nowIso, passCount: 2, failCount: 0 },
    'demo-c3': { box: 2, dueAt: pastIso, lastReviewedAt: nowIso, passCount: 1, failCount: 0 },
    'demo-c4': { box: 1, dueAt: tomorrow4am, lastReviewedAt: nowIso, lastPracticedAt: nowIso, passCount: 0, failCount: 1 },
    'demo-c7': { box: 2, dueAt: inThreeDays, lastReviewedAt: nowIso, passCount: 1, failCount: 0 },
  };
  return progress;
}

export interface LessonMapFixtureProps {
  resolvedTheme: ResolvedTheme;
  onBack: () => void;
}

const PRESET_OPTIONS: ReadonlyArray<{ id: FixturePreset; label: string }> = [
  { id: 'all-states', label: 'states' },
  { id: 'multi-sector', label: 'sectors' },
  { id: 'consolidating', label: 'box 1' },
  { id: 'zero-hearts', label: '0 hearts' },
  { id: 'multi-course', label: '5-city' },
];

export function LessonMapFixture({ resolvedTheme, onBack }: LessonMapFixtureProps) {
  const [preset, setPreset] = useState<FixturePreset>('all-states');
  const [themeOverride, setThemeOverride] = useState<CityThemeId>('circuitry');
  const [inspectedLessonId, setInspectedLessonId] = useState<string | null>(null);
  const [lastAction, setLastAction] = useState<string>('tap any tower to inspect');
  const [scrollRequest, setScrollRequest] = useState<CourseMapScrollRequest | null>(null);
  const [sectorJumpRequest, setSectorJumpRequest] = useState<SectorJumpRequest | null>(null);
  const [activeCourseId, setActiveCourseId] = useState<string>('drum-sequencing');
  const [metroDagOpen, setMetroDagOpen] = useState<boolean>(false);
  const [reviewScope, setReviewScope] = useState<ReviewScope>('all');
  const [reviewPopoverOpen, setReviewPopoverOpen] = useState<boolean>(false);
  const [activeSectorByCourse, setActiveSectorByCourse] = useState<Record<string, string>>({});
  const [returnTicket, setReturnTicket] = useState<{
    fromCourseId: string;
    fromCourseShort: string;
    fromLessonId: string;
    fromLessonTitle: string;
    prereqConceptId?: string;
  } | null>(null);

  const scrollSeqRef = useRef(0);
  const sectorSeqRef = useRef(0);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const suppressTrackScrollRef = useRef(false);
  const suppressTrackTimerRef = useRef<number | null>(null);

  const now = useMemo(() => new Date(), []);
  const singlePreset = preset === 'multi-course' ? 'all-states' : preset;
  const singleCourse = useMemo(() => buildDemoCourse(singlePreset), [singlePreset]);
  const singleProgress = useMemo(() => buildDemoProgress(singlePreset, now), [singlePreset, now]);
  const singleModel = useMemo(
    () => buildCourseMapModel(singleCourse, singleProgress, { now, cityTheme: themeOverride }),
    [singleCourse, now, singleProgress, themeOverride],
  );

  const multiData = useMemo(() => buildMultiCourseFixture(), []);
  const multiLanes = useMemo(() => {
    return ROADMAP_COURSES.map((meta, idx) => {
      const course = multiData.courses.find((c) => c.id === meta.id)!;
      const display = resolveCourseDisplayMeta(course, idx);
      const model = buildCourseMapModel(course, multiData.progress, {
        now: multiData.now,
        allCourses: multiData.courses,
        cityTheme: display.cityTheme,
      });
      let completedCount = 0;
      let dueCount = 0;
      let crossBlockedCount = 0;
      for (const node of model.nodes) {
        if (node.completed) completedCount += 1;
        if (node.isDueNow && node.unlocked) dueCount += 1;
        if (node.crossCoursePrereqs.some((p) => !p.met)) crossBlockedCount += 1;
      }
      return {
        courseId: course.id,
        shortTitle: display.shortTitle,
        title: course.title.toLowerCase(),
        motif: display.motif,
        cityTheme: display.cityTheme,
        liveCourse: course,
        model,
        completedCount,
        totalCount: model.nodes.length,
        dueCount,
        crossBlockedCount,
        isUpcoming: false,
      };
    });
  }, [multiData]);

  const metroDagModel = useMemo(
    () => buildMetroDagModel(multiData.courses, multiData.progress, { now: multiData.now }),
    [multiData],
  );

  const scrollTrackTo = useCallback(
    (courseId: string, smooth: boolean) => {
      const el = trackRef.current;
      const idx = multiLanes.findIndex((lane) => lane.courseId === courseId);
      if (!el || idx < 0 || el.clientWidth === 0) return;
      suppressTrackScrollRef.current = true;
      if (suppressTrackTimerRef.current !== null) {
        window.clearTimeout(suppressTrackTimerRef.current);
      }
      el.scrollTo({ left: idx * el.clientWidth, behavior: smooth ? 'smooth' : 'auto' });
      suppressTrackTimerRef.current = window.setTimeout(() => {
        suppressTrackScrollRef.current = false;
        suppressTrackTimerRef.current = null;
      }, smooth ? 700 : 120);
    },
    [multiLanes],
  );

  const handleFixtureCrossJump = useCallback(
    (
      targetCourseId: string,
      targetLessonId: string,
      originCourseId: string,
      originLessonId: string,
      prereqConceptId?: string,
    ) => {
      const originLane = multiLanes.find((l) => l.courseId === originCourseId);
      const originNode = originLane?.model.nodes.find((n) => n.lessonId === originLessonId);
      if (originLane && originNode && originCourseId !== targetCourseId) {
        setReturnTicket({
          fromCourseId: originCourseId,
          fromCourseShort: originLane.shortTitle,
          fromLessonId: originLessonId,
          fromLessonTitle: originNode.title,
          ...(prereqConceptId ? { prereqConceptId } : {}),
        });
      }
      setActiveCourseId(targetCourseId);
      setMetroDagOpen(false);
      setReviewPopoverOpen(false);
      scrollTrackTo(targetCourseId, true);
      setInspectedLessonId(targetLessonId);
      scrollSeqRef.current += 1;
      setScrollRequest({ lessonId: targetLessonId, courseId: targetCourseId, seq: scrollSeqRef.current });
      setLastAction(`jumped -> ${targetCourseId}:${targetLessonId}`);
    },
    [multiLanes, scrollTrackTo],
  );

  const singleInspectedNode = useMemo(
    () => (inspectedLessonId ? singleModel.nodes.find((n) => n.lessonId === inspectedLessonId) ?? null : null),
    [inspectedLessonId, singleModel.nodes],
  );

  const multiInspected = useMemo(() => {
    if (!inspectedLessonId) return null;
    for (const lane of multiLanes) {
      const found = lane.model.nodes.find((n) => n.lessonId === inspectedLessonId);
      if (found) return { node: found, allNodes: lane.model.nodes, courseId: lane.courseId };
    }
    return null;
  }, [inspectedLessonId, multiLanes]);

  const handleFixtureNavigate = (route: AppRoute) => {
    setLastAction(`would navigate: ${routeToHash(route)}`);
  };

  const singleDueCount = useMemo(
    () => singleModel.nodes.filter((node) => node.isDueNow).length,
    [singleModel.nodes],
  );

  const activeMultiLane = multiLanes.find((l) => l.courseId === activeCourseId) ?? multiLanes[0]!;
  const multiGlobalDue = getDueConceptIds(multiData.progress, multiData.courses, multiData.now.toISOString());
  const multiLocalDue = getDueConceptIds(multiData.progress, activeMultiLane.liveCourse, multiData.now.toISOString());
  const multiDisplayDue = reviewScope === 'all' ? multiGlobalDue.length : multiLocalDue.length;
  const activeSectorItems = buildSectorRailItems(activeMultiLane.model);
  const splitBarLanes: CitySplitLaneSummary[] = multiLanes.map((l) => ({
    courseId: l.courseId,
    shortTitle: l.shortTitle,
    title: l.title,
    motif: l.motif,
    cityTheme: l.cityTheme,
    completedCount: l.completedCount,
    totalCount: l.totalCount,
    dueCount: l.dueCount,
    crossBlockedCount: l.crossBlockedCount,
    isUpcoming: false,
  }));

  return (
    <main className="screen screen-with-nav home-map-screen" data-testid="lesson-map-fixture-screen">
      <div className="home-map-hud">
        <header className="app-header">
          <button
            type="button"
            className="btn btn-ghost map-fixture-back"
            data-testid="map-fixture-back"
            onClick={onBack}
          >
            × dev
          </button>
          <h1 className="app-title" style={{ fontSize: '1.05rem', flex: 1, textAlign: 'center' }}>
            map state gallery
          </h1>
          <span className="badge badge-good">{resolvedTheme}</span>
        </header>

        <div className="map-fixture-themes" role="group" aria-label="map fixture presets">
          {PRESET_OPTIONS.map((opt) => {
            const active = preset === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                data-testid={`map-fixture-preset-${opt.id}`}
                className={`map-preset-pill${active ? ' map-preset-pill-active' : ''}`}
                onClick={() => {
                  setInspectedLessonId(null);
                  setMetroDagOpen(false);
                  setReviewPopoverOpen(false);
                  setReturnTicket(null);
                  setPreset(opt.id);
                  setLastAction(`preset: ${opt.label}`);
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {preset !== 'multi-course' && (
          <div className="map-fixture-themes" role="group" aria-label="city theme preview">
            {CITY_THEMES.map((t) => {
              const active = themeOverride === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={active}
                  data-testid={`map-fixture-theme-${t.id}`}
                  className={`map-preset-pill${active ? ' map-preset-pill-active' : ''}`}
                  onClick={() => {
                    setThemeOverride(t.id);
                    setLastAction(`theme: ${t.id}`);
                  }}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        )}

        <p className="map-fixture-status" data-testid="map-fixture-last-action">
          {lastAction}
        </p>
      </div>

      {preset !== 'multi-course' ? (
        <CourseMapView
          model={singleModel}
          cityTheme={themeOverride}
          resolvedTheme={resolvedTheme}
          inspectedLessonId={inspectedLessonId}
          hydrated
          onSelectTower={setInspectedLessonId}
          onDismissInspect={() => setInspectedLessonId(null)}
          bottomOverlay={
            singleInspectedNode ? (
              <NodeInspectorSheet
                node={singleInspectedNode}
                allNodes={singleModel.nodes}
                dueReviewCount={singleDueCount}
                onClose={() => setInspectedLessonId(null)}
                onJumpToTower={(lessonId) => {
                  setInspectedLessonId(lessonId);
                  scrollSeqRef.current += 1;
                  setScrollRequest({ lessonId, seq: scrollSeqRef.current });
                }}
                onNavigate={handleFixtureNavigate}
              />
            ) : null
          }
          scrollRequest={scrollRequest}
        />
      ) : (
        <div className="course-map-stage">
          <div
            ref={trackRef}
            className="city-lanes-track"
            data-testid="multi-course-track"
            onScroll={() => {
              if (suppressTrackScrollRef.current || metroDagOpen) return;
              const el = trackRef.current;
              if (!el || el.clientWidth === 0) return;
              const idx = Math.max(
                0,
                Math.min(multiLanes.length - 1, Math.round(el.scrollLeft / el.clientWidth)),
              );
              const next = multiLanes[idx];
              if (next && next.courseId !== activeCourseId) {
                setActiveCourseId(next.courseId);
                setInspectedLessonId(null);
              }
            }}
          >
            {multiLanes.map((lane) => (
              <CourseMapLane
                key={lane.courseId}
                model={lane.model}
                cityTheme={lane.cityTheme}
                motif={lane.motif}
                resolvedTheme={resolvedTheme}
                isActive={lane.courseId === activeMultiLane.courseId}
                inspectedLessonId={inspectedLessonId}
                hydrated
                hasTopOverlay
                scrollRequest={scrollRequest}
                sectorJumpRequest={sectorJumpRequest}
                onSelectTower={(lessonId) => {
                  setActiveCourseId(lane.courseId);
                  setInspectedLessonId(lessonId);
                  setMetroDagOpen(false);
                  setReviewPopoverOpen(false);
                }}
                onSelectPortalGate={(gate, targetLessonId) =>
                  handleFixtureCrossJump(
                    gate.sourceCourseId,
                    gate.sourceLessonId,
                    lane.courseId,
                    targetLessonId,
                    gate.conceptId,
                  )
                }
                onDismissInspect={() => setInspectedLessonId(null)}
                onMapBackgroundTap={() => {
                  setMetroDagOpen(false);
                  setReviewPopoverOpen(false);
                }}
                onScrollStateChange={(cid, secId) =>
                  setActiveSectorByCourse((prev) =>
                    prev[cid] === secId ? prev : { ...prev, [cid]: secId },
                  )
                }
              />
            ))}
          </div>

          <div className="map-edge-vignette-top" aria-hidden="true" />
          <div className="map-edge-vignette-bottom" aria-hidden="true" />

          <div className="map-overlay-top">
            <div className="map-top-corners">
              <span className="map-corner-stats-pill map-glass-strong">
                <span className="map-stat-good">{`${activeMultiLane.motif} ${activeMultiLane.shortTitle}`}</span>
              </span>
              <button
                type="button"
                className="map-right-pill map-right-pill-due"
                data-testid="review-scope-toggle-pill"
                aria-expanded={reviewPopoverOpen}
                onClick={() => setReviewPopoverOpen((open) => !open)}
              >
                {`● ${multiDisplayDue} due · ${reviewScope === 'all' ? 'all' : activeMultiLane.shortTitle}`}
              </button>
            </div>
            {reviewPopoverOpen && (
              <section
                className="map-stats-popover map-glass-strong"
                data-testid="review-scope-popover"
                aria-label="review scope"
              >
                <div className="review-scope-tabs" role="group" aria-label="review queue scope">
                  <button
                    type="button"
                    className={`review-scope-btn${reviewScope === 'all' ? ' active' : ''}`}
                    data-testid="review-scope-all"
                    aria-pressed={reviewScope === 'all'}
                    onClick={() => setReviewScope('all')}
                  >
                    {`all cities (${multiGlobalDue.length})`}
                  </button>
                  <button
                    type="button"
                    className={`review-scope-btn${reviewScope === 'course' ? ' active' : ''}`}
                    data-testid="review-scope-course"
                    aria-pressed={reviewScope === 'course'}
                    onClick={() => setReviewScope('course')}
                  >
                    {`${activeMultiLane.shortTitle} (${multiLocalDue.length})`}
                  </button>
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-block"
                  data-testid="start-review-cta"
                  onClick={() => {
                    setReviewPopoverOpen(false);
                    setLastAction(
                      reviewScope === 'all'
                        ? 'would navigate: #/review'
                        : `would navigate: #/review?course=${activeMultiLane.courseId}`,
                    );
                  }}
                >
                  {`▶ start review (${multiDisplayDue})`}
                </button>
              </section>
            )}
          </div>

          <SectorVerticalRail
            items={activeSectorItems}
            activeSectorId={
              activeSectorByCourse[activeMultiLane.courseId] ?? activeSectorItems[0]?.unitId ?? ''
            }
            hidden={Boolean(multiInspected) || metroDagOpen}
            onJumpSector={(sec) => {
              sectorSeqRef.current += 1;
              setActiveSectorByCourse((prev) => ({
                ...prev,
                [activeMultiLane.courseId]: sec.unitId,
              }));
              setSectorJumpRequest({
                unitId: sec.unitId,
                y: sec.y,
                courseId: activeMultiLane.courseId,
                seq: sectorSeqRef.current,
              });
            }}
          />

          <div className="map-thumb-dock">
            {returnTicket && (
              <ReturnTicketPill
                fromCourseShort={returnTicket.fromCourseShort}
                fromLessonTitle={returnTicket.fromLessonTitle}
                isReady={Boolean(
                  returnTicket.prereqConceptId &&
                    (multiData.progress.concepts[returnTicket.prereqConceptId]?.box ?? 0) >= UNLOCK_MIN_BOX,
                )}
                onReturn={() => {
                  const target = returnTicket;
                  setReturnTicket(null);
                  setActiveCourseId(target.fromCourseId);
                  scrollTrackTo(target.fromCourseId, true);
                  setInspectedLessonId(target.fromLessonId);
                  scrollSeqRef.current += 1;
                  setScrollRequest({
                    lessonId: target.fromLessonId,
                    courseId: target.fromCourseId,
                    seq: scrollSeqRef.current,
                  });
                  setLastAction(`returned -> ${target.fromCourseId}:${target.fromLessonId}`);
                }}
                onDismiss={() => setReturnTicket(null)}
              />
            )}

            {multiInspected ? (
              <NodeInspectorSheet
                node={multiInspected.node}
                allNodes={multiInspected.allNodes}
                dueReviewCount={multiGlobalDue.length}
                onClose={() => setInspectedLessonId(null)}
                onJumpToTower={(lessonId) => {
                  setInspectedLessonId(lessonId);
                  scrollSeqRef.current += 1;
                  setScrollRequest({
                    lessonId,
                    courseId: multiInspected.courseId,
                    seq: scrollSeqRef.current,
                  });
                }}
                onCrossCourseJump={(prereq, originLessonId) =>
                  handleFixtureCrossJump(
                    prereq.sourceCourseId,
                    prereq.sourceLessonId,
                    multiInspected.courseId,
                    originLessonId,
                    prereq.conceptId,
                  )
                }
                onNavigate={handleFixtureNavigate}
              />
            ) : (
              <>
                {metroDagOpen && (
                  <MetroDagDrawer
                    model={metroDagModel}
                    activeCourseId={activeMultiLane.courseId}
                    onSelectStation={(courseId) => {
                      setActiveCourseId(courseId);
                      setMetroDagOpen(false);
                      scrollTrackTo(courseId, true);
                    }}
                    onSelectBlocker={(blocker) =>
                      handleFixtureCrossJump(
                        blocker.targetCourseId,
                        blocker.targetLessonId,
                        blocker.originCourseId,
                        blocker.originLessonId,
                        blocker.conceptId,
                      )
                    }
                    onClose={() => setMetroDagOpen(false)}
                  />
                )}
                <CitySplitBar
                  lanes={splitBarLanes}
                  activeCourseId={activeMultiLane.courseId}
                  metroDagOpen={metroDagOpen}
                  isResting={!metroDagOpen && !returnTicket}
                  onSelectLane={(courseId) => {
                    setActiveCourseId(courseId);
                    setMetroDagOpen(false);
                    scrollTrackTo(courseId, true);
                  }}
                  onToggleMetroDag={() => {
                    setMetroDagOpen((open) => !open);
                    setReviewPopoverOpen(false);
                  }}
                />
              </>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
