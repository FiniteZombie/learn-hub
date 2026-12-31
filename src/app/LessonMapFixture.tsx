import { useMemo, useRef, useState } from 'react';
import type { CompiledCourse, CompiledLesson, ProgressState } from '../contract/index.ts';
import { buildCourseMapModel, createInitialProgress } from '../engine/index.ts';
import { CourseMapView } from './CourseMapView.tsx';
import type { CourseMapScrollRequest } from './CourseMapView.tsx';
import { NodeInspectorSheet } from './NodeInspectorSheet.tsx';
import { routeToHash } from './router.ts';
import type { AppRoute } from './router.ts';
import type { ResolvedTheme } from './theme.ts';

type FixturePreset = 'all-states' | 'multi-sector' | 'consolidating' | 'zero-hearts';

const DUMMY_HASH = '0'.repeat(64);

function makeDemoLesson(
  id: string,
  title: string,
  summary: string,
  teaches: string[],
  uses: string[],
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

function buildDemoCourse(preset: FixturePreset): CompiledCourse {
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
    'demo-l1': makeDemoLesson(
      'demo-l1',
      'pulse & grid',
      'throwaway mastered tower fixture.',
      ['demo-c1'],
      [],
      4,
    ),
    'demo-l2': makeDemoLesson(
      'demo-l2',
      'backbeat gravity',
      'throwaway solid tower with skip-row uplink.',
      ['demo-c2'],
      ['demo-c1'],
      5,
    ),
    'demo-l3': makeDemoLesson(
      'demo-l3',
      'subdivisions',
      'throwaway due or consolidating tower fixture.',
      ['demo-c3'],
      ['demo-c2'],
      5,
    ),
    'demo-l4': makeDemoLesson(
      'demo-l4',
      'offbeat choke',
      'throwaway left-lane tower fixture.',
      ['demo-c4'],
      ['demo-c3'],
      5,
    ),
    'demo-l5': makeDemoLesson(
      'demo-l5',
      'tempo framing',
      'throwaway right-lane tower with skip-row link.',
      ['demo-c5'],
      ['demo-c2', 'demo-c3'],
      5,
    ),
    'demo-l6': makeDemoLesson(
      'demo-l6',
      '3-pass listening',
      'throwaway ready or locked convergence fixture.',
      ['demo-c6'],
      ['demo-c4', 'demo-c5'],
      6,
    ),
  };

  if (preset === 'multi-sector' || preset === 'all-states') {
    lessons['demo-l7'] = makeDemoLesson(
      'demo-l7',
      'kick anticipation',
      'throwaway sector 2 relocked or locked tower.',
      ['demo-c7'],
      ['demo-c6'],
      5,
    );
    lessons['demo-l8'] = makeDemoLesson(
      'demo-l8',
      'velocity contour',
      'throwaway sector 2 ready tower.',
      ['demo-c8'],
      ['demo-c3', 'demo-c7'],
      6,
    );
  }

  return {
    id: 'demo-synth-city',
    title: 'demo synth city',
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
      {
        id: 'demo-sector-3',
        title: 'variation & turnaround',
        summary: 'upcoming placeholder district block.',
        lessonCount: 4,
      },
      {
        id: 'demo-sector-4',
        title: 'applied genre lenses',
        summary: 'upcoming placeholder district block.',
        lessonCount: 3,
      },
    ],
    lessons,
    pools: {},
  };
}

function buildDemoProgress(preset: FixturePreset, now: Date): ProgressState {
  const nowIso = now.toISOString();
  const pastIso = new Date(now.getTime() - 3_600_000).toISOString();
  const tomorrow4am = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    4,
    0,
    0,
    0,
  ).toISOString();
  const inThreeDays = new Date(now.getTime() + 3 * 86_400_000).toISOString();
  const inThirtyFiveDays = new Date(now.getTime() + 35 * 86_400_000).toISOString();
  const progress = createInitialProgress();

  if (preset === 'consolidating') {
    progress.hearts = 4;
    progress.lessons['demo-l1'] = { completedAt: nowIso, completions: 1, hadFailures: true };
    progress.concepts['demo-c1'] = {
      box: 1,
      dueAt: tomorrow4am,
      lastReviewedAt: nowIso,
      lastPracticedAt: nowIso,
      passCount: 0,
      failCount: 1,
    };
    return progress;
  }

  if (preset === 'zero-hearts') {
    progress.hearts = 0;
    progress.lessons['demo-l1'] = { completedAt: nowIso, completions: 1, hadFailures: false };
    progress.concepts['demo-c1'] = {
      box: 3,
      dueAt: inThreeDays,
      lastReviewedAt: nowIso,
      passCount: 2,
      failCount: 0,
    };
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
      progress.concepts[cid] = {
        box,
        dueAt,
        lastReviewedAt: nowIso,
        passCount: box,
        failCount: 0,
      };
    }
    return progress;
  }

  // all-states: showcases mastered, solid, due, consolidating + drilled, ready, relocked, locked, upcoming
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
    'demo-c4': {
      box: 1,
      dueAt: tomorrow4am,
      lastReviewedAt: nowIso,
      lastPracticedAt: nowIso,
      passCount: 0,
      failCount: 1,
    },
    'demo-c7': { box: 2, dueAt: inThreeDays, lastReviewedAt: nowIso, passCount: 1, failCount: 0 },
  };
  return progress;
}

export interface LessonMapFixtureProps {
  resolvedTheme: ResolvedTheme;
  onBack: () => void;
}

const PRESET_OPTIONS: ReadonlyArray<{ id: FixturePreset; label: string }> = [
  { id: 'all-states', label: 'all states' },
  { id: 'multi-sector', label: 'multi sector' },
  { id: 'consolidating', label: 'box 1 wait' },
  { id: 'zero-hearts', label: 'zero hearts' },
];

export function LessonMapFixture({ resolvedTheme, onBack }: LessonMapFixtureProps) {
  const [preset, setPreset] = useState<FixturePreset>('all-states');
  const [inspectedLessonId, setInspectedLessonId] = useState<string | null>(null);
  const [lastAction, setLastAction] = useState<string>('tap any tower to inspect');
  const [scrollRequest, setScrollRequest] = useState<CourseMapScrollRequest | null>(null);
  const scrollSeqRef = useRef(0);

  const now = useMemo(() => new Date(), []);
  const course = useMemo(() => buildDemoCourse(preset), [preset]);
  const progress = useMemo(() => buildDemoProgress(preset, now), [preset, now]);
  const model = useMemo(() => buildCourseMapModel(course, progress, { now }), [course, now, progress]);

  const inspectedNode = useMemo(
    () =>
      inspectedLessonId
        ? model.nodes.find((node) => node.lessonId === inspectedLessonId) ?? null
        : null,
    [inspectedLessonId, model.nodes],
  );

  const dueCount = useMemo(
    () => model.nodes.filter((node) => node.isDueNow).length,
    [model.nodes],
  );

  const handleFixtureNavigate = (route: AppRoute) => {
    setLastAction(`would navigate: ${routeToHash(route)}`);
  };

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

        <div className="map-fixture-presets" role="group" aria-label="map fixture presets">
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
                  setPreset(opt.id);
                  setLastAction(`preset: ${opt.label}`);
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <p className="map-fixture-status" data-testid="map-fixture-last-action">
          {lastAction}
        </p>
      </div>

      <CourseMapView
        model={model}
        resolvedTheme={resolvedTheme}
        inspectedLessonId={inspectedLessonId}
        hydrated
        onSelectTower={setInspectedLessonId}
        onDismissInspect={() => setInspectedLessonId(null)}
        bottomOverlay={
          inspectedNode ? (
            <NodeInspectorSheet
              node={inspectedNode}
              allNodes={model.nodes}
              dueReviewCount={dueCount}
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
    </main>
  );
}
