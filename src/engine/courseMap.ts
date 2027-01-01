import type {
  CityThemeId,
  CompiledCourse,
  CompiledLesson,
  CourseWave,
  ProgressState,
  UpcomingUnitDefinition,
} from '../contract/index.ts';
import { UNLOCK_MIN_BOX } from './config.ts';
import { isLessonUnlocked, selectHomeLesson } from './runner.ts';
import { formatReviewDueLabel, toStudyDateString } from './schedule.ts';

export type MapTowerState =
  | 'mastered'
  | 'solid'
  | 'due'
  | 'consolidating'
  | 'ready'
  | 'zeroHearts'
  | 'locked'
  | 'relocked';

export type MapLane = 'single' | 'left' | 'right';
export type MapEdgeKind = 'local' | 'side-rail';
export type MapEdgeStatus = 'energized' | 'blocking' | 'unstarted';

export interface MapConceptDetail {
  conceptId: string;
  title: string;
  box: number;
  requiredBox: number;
  dueAt?: string;
  isDueNow: boolean;
  practicedToday: boolean;
}

export interface MapCrossCoursePrereq {
  conceptId: string;
  conceptTitle: string;
  sourceCourseId: string;
  sourceCourseShort: string;
  sourceCourseMotif: string;
  sourceLineNum: number;
  sourceLessonId: string;
  sourceLessonTitle: string;
  box: number;
  requiredBox: number;
  met: boolean;
  isDueNow: boolean;
  dueAt?: string;
}

export interface MapArrivalGate extends MapCrossCoursePrereq {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface MapArrivalPlatform {
  targetLessonId: string;
  l: number;
  t: number;
  w: number;
  h: number;
  ext: number;
  allMet: boolean;
  isMulti: boolean;
  gates: MapArrivalGate[];
  connectorEdge: MapEdge;
}

export interface MapTowerNode {
  lessonId: string;
  unitId: string;
  title: string;
  summary: string;
  estimatedMinutes: number;
  lane: MapLane;
  row: number;
  l: number;
  t: number;
  w: number;
  h: number;
  ext: number;
  cx: number;
  cy: number;
  state: MapTowerState;
  box: number;
  completed: boolean;
  unlocked: boolean;
  isDueNow: boolean;
  drilledToday: boolean;
  earliestDueAt?: string;
  dueLabel: string;
  taughtConcepts: MapConceptDetail[];
  prereqLessonIds: string[];
  crossCoursePrereqs: MapCrossCoursePrereq[];
  unlockLessonIds: string[];
  hiddenSideRailCount: number;
  sideRailSide: 'left' | 'right';
}

export interface MapEdge {
  id: string;
  fromLessonId: string;
  toLessonId: string;
  kind: MapEdgeKind;
  status: MapEdgeStatus;
  side: 'left' | 'right';
  centerPath?: string;
  curbLeftPath?: string;
  curbRightPath?: string;
  laneLeftPath?: string;
  laneRightPath?: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

export interface MapSectorHeader {
  unitId: string;
  sectorNumber: number;
  title: string;
  completedCount: number;
  totalCount: number;
  dueCount: number;
  y: number;
  h: number;
  ext: number;
}

export interface MapUpcomingSector {
  unitId: string;
  sectorNumber: number;
  title: string;
  summary: string;
  lessonCount: number;
  y: number;
  h: number;
  ext: number;
}

export interface MapSubBlock {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  h: number;
}

export interface CourseMapModel {
  courseId: string;
  cityTheme: CityThemeId;
  viewBoxWidth: 360;
  viewBoxHeight: number;
  focusLessonId: string;
  sectors: MapSectorHeader[];
  upcomingSectors: MapUpcomingSector[];
  nodes: MapTowerNode[];
  edges: MapEdge[];
  arrivalPlatforms: MapArrivalPlatform[];
  subBlocks: MapSubBlock[];
  upcomingDividerY?: number;
  isUpcomingCourse?: boolean;
}

export interface BuildCourseMapOptions {
  now?: Date;
  allCourses?: readonly CompiledCourse[];
  cityTheme?: CityThemeId;
}

export interface RoadmapCourseMeta {
  id: string;
  lineNum: number;
  title: string;
  shortTitle: string;
  motif: string;
  cityTheme: CityThemeId;
  wave: CourseWave;
  summary: string;
  upcomingUnits: UpcomingUnitDefinition[];
}

export const ROADMAP_COURSES: readonly RoadmapCourseMeta[] = [
  {
    id: 'drum-sequencing',
    lineNum: 1,
    title: 'drum sequencing',
    shortTitle: 'drums',
    motif: '◈',
    cityTheme: 'circuitry',
    wave: 'live',
    summary: '16-step grid fluency, dynamic pocket, swing, and 2-bar phrasing.',
    upcomingUnits: [],
  },
  {
    id: 'keys-scales-and-ear',
    lineNum: 2,
    title: 'keys, scales & ear',
    shortTitle: 'keys',
    motif: '❖',
    cityTheme: 'jungle-canopy',
    wave: 'wave-1',
    summary: 'tonic hunting by ear, scale degrees, keyboard landmarks, and modes.',
    upcomingUnits: [
      { id: 'keys-u1-tonal-home', title: 'tonal home & anchors', summary: 'find the tonic by ear and map 1, 5, and 3/b3.', lessonCount: 4 },
      { id: 'keys-u2-scales', title: 'scale geometry', summary: 'pentatonic shapes, black-key landmarks, and degree ear.', lessonCount: 4 },
      { id: 'keys-u3-non-c-keys', title: 'non-c tentpoles', summary: 'navigate common keys visually with black-key clusters.', lessonCount: 4 },
      { id: 'keys-u4-modes', title: 'modes & color', summary: 'contrast major, minor, dorian, and mixolydian moods.', lessonCount: 4 },
      { id: 'keys-u5-intervals', title: 'interval fluency', summary: 'hear and play functional scale degrees over a drone.', lessonCount: 3 },
    ],
  },
  {
    id: 'chords-and-progressions',
    lineNum: 3,
    title: 'chords & progressions',
    shortTitle: 'chords',
    motif: '⛩',
    cityTheme: 'neon-zen-creek',
    wave: 'wave-1',
    summary: 'triads, voice leading, extensions, and 4-bar harmonic loops.',
    upcomingUnits: [
      { id: 'chords-u1-pillars', title: 'triads & sus lifts', summary: 'stack root, 3rd, and 5th plus sus2/sus4 tension.', lessonCount: 4 },
      { id: 'chords-u2-motion', title: 'inversions & voice leading', summary: 'smooth lazy-hand transitions and slash bass movement.', lessonCount: 4 },
      { id: 'chords-u3-color', title: '7ths & extensions', summary: 'paint vibe with maj7, m7, dom7, and add9 colors.', lessonCount: 4 },
      { id: 'chords-u4-gravity', title: 'progression gravity', summary: 'build cycling 4-bar loops and modal two-chord vamps.', lessonCount: 4 },
      { id: 'chords-u5-borrow', title: 'borrowed lifts', summary: 'pedal points and borrowed chords for chorus turns.', lessonCount: 3 },
    ],
  },
  {
    id: 'melody-and-lead',
    lineNum: 4,
    title: 'melody & lead',
    shortTitle: 'melody',
    motif: '⊞',
    cityTheme: 'eurorack',
    wave: 'wave-1',
    summary: 'rhythmic motifs, chord-tone targeting, phrasing, and register separation.',
    upcomingUnits: [
      { id: 'melody-u1-motifs', title: 'groove-first motifs', summary: 'shape memorable 1–2 note rhythms and deliberate rests.', lessonCount: 4 },
      { id: 'melody-u2-targets', title: 'chord-tone targets', summary: 'land strong beats on chord pillars with passing glue.', lessonCount: 4 },
      { id: 'melody-u3-safety', title: 'pentatonic & spice', summary: 'improvise safely with modal and blues color notes.', lessonCount: 4 },
      { id: 'melody-u4-phrasing', title: 'call & answer contour', summary: 'pair question and answer bars with clear register lanes.', lessonCount: 4 },
    ],
  },
  {
    id: 'loop-to-track-arrangement',
    lineNum: 5,
    title: 'loop-to-track arrangement',
    shortTitle: 'arrange',
    motif: '◎',
    cityTheme: 'vinyl-metro',
    wave: 'wave-2',
    summary: 'subtractive 4-stem carving, transitions, and full section arcs.',
    upcomingUnits: [
      { id: 'arrange-u1-carve', title: '4-stem loop carving', summary: 'build section contrast by subtracting and muting stems.', lessonCount: 4 },
      { id: 'arrange-u2-transitions', title: 'transitions & cues', summary: 'beat-4 dropouts, fills, and harmonic re-rooting.', lessonCount: 4 },
      { id: 'arrange-u3-arcs', title: 'section miniatures', summary: 'shape pop, beat-tape, electronic, and dynamic arcs.', lessonCount: 4 },
    ],
  },
];

const ROADMAP_BY_ID = new Map(ROADMAP_COURSES.map((meta) => [meta.id, meta]));

export interface ResolvedCourseDisplayMeta {
  shortTitle: string;
  motif: string;
  cityTheme: CityThemeId;
  wave: CourseWave;
  lineNum: number;
}

export function resolveCourseDisplayMeta(
  course: Pick<CompiledCourse, 'id' | 'title' | 'shortTitle' | 'cityTheme' | 'wave' | 'motif'>,
  fallbackIndex = 0,
): ResolvedCourseDisplayMeta {
  const roadmap = ROADMAP_BY_ID.get(course.id);
  return {
    shortTitle: (course.shortTitle ?? roadmap?.shortTitle ?? course.title).toLowerCase(),
    motif: course.motif ?? roadmap?.motif ?? '◈',
    cityTheme: course.cityTheme ?? roadmap?.cityTheme ?? 'circuitry',
    wave: course.wave ?? roadmap?.wave ?? 'live',
    lineNum: roadmap?.lineNum ?? fallbackIndex + 1,
  };
}

export interface MetroDagStation {
  courseId: string;
  lineNum: number;
  title: string;
  shortTitle: string;
  motif: string;
  cityTheme: CityThemeId;
  wave: CourseWave;
  isLive: boolean;
  completedCount: number;
  totalCount: number;
  dueCount: number;
  crossBlockedCount: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface MetroDagBlocker {
  originCourseId: string;
  originLessonId: string;
  originLessonTitle: string;
  targetCourseId: string;
  targetLessonId: string;
  targetLessonTitle: string;
  conceptId: string;
  conceptTitle: string;
  box: number;
  requiredBox: number;
}

export interface MetroDagEdge {
  id: string;
  fromCourseId: string;
  toCourseId: string;
  path: string;
  status: 'energized' | 'blocking' | 'unstarted';
  gx?: number;
  gy?: number;
  blocker?: MetroDagBlocker;
}

export interface MetroDagModel {
  viewBoxWidth: 328;
  viewBoxHeight: 236;
  stations: MetroDagStation[];
  edges: MetroDagEdge[];
}

const VIEW_BOX_WIDTH = 360;
const SINGLE_RECT = { l: 24, w: 312, h: 56 } as const;
const LEFT_RECT = { l: 20, w: 152, h: 62 } as const;
const RIGHT_RECT = { l: 188, w: 152, h: 62 } as const;
const SECTOR_HEADER_H = 44;
const SECTOR_HEADER_EXT = 10;
const SECTOR_HEADER_GAP = 20;
const SINGLE_ROW_GAP = 68;
const DUAL_ROW_GAP = 76;
const UNIT_BOTTOM_MARGIN = 28;
const UPCOMING_H = 72;
const UPCOMING_EXT = 11;
const UPCOMING_GAP = 19;
const RAIL_LEFT_X = 8;
const RAIL_RIGHT_X = 352;
const RAIL_CHAMFER = 6;
const CURB_OFFSET = 13;
const LANE_OFFSET = 6;
const SPLIT_LEFT_X = 132;
const SPLIT_RIGHT_X = 228;

function fmt(value: number): string {
  return String(Math.round(value * 100) / 100);
}

export function buildParallelBusPath(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  offset: number,
): string {
  if (Math.abs(x2 - x1) < 0.5) {
    const x = fmt(x1 + offset);
    return `M ${x} ${fmt(y1)} L ${x} ${fmt(y2)}`;
  }

  const dir = x2 > x1 ? 1 : -1;
  const spanY = Math.max(0, y2 - y1);
  // Keep >= 12 px vertical lead-ins at both tower joints while preserving 45-degree bends.
  const diag = Math.min(Math.abs(x2 - x1), Math.max(0, spanY - 24));
  const midY = (y1 + y2) / 2;
  const m1 = midY - diag / 2;
  const m2 = midY + diag / 2;
  // Perpendicular offset along a 45-degree diagonal shifts Y by -dir * offset * tan(22.5 deg).
  const miterY = -dir * offset * (Math.SQRT2 - 1);

  return [
    `M ${fmt(x1 + offset)} ${fmt(y1)}`,
    `L ${fmt(x1 + offset)} ${fmt(m1 + miterY)}`,
    `L ${fmt(x2 + offset)} ${fmt(m2 + miterY)}`,
    `L ${fmt(x2 + offset)} ${fmt(y2)}`,
  ].join(' ');
}

function buildSideRailPath(
  from: MapTowerNode,
  to: MapTowerNode,
  side: 'left' | 'right',
): { centerPath: string; startX: number; startY: number; endX: number; endY: number } {
  const railX = side === 'right' ? RAIL_RIGHT_X : RAIL_LEFT_X;
  const inward = side === 'right' ? -1 : 1;
  const ch = RAIL_CHAMFER;

  const fromBlocked =
    (side === 'right' && from.lane === 'left') || (side === 'left' && from.lane === 'right');
  const toBlocked =
    (side === 'right' && to.lane === 'left') || (side === 'left' && to.lane === 'right');

  const startX = fromBlocked ? from.cx : side === 'right' ? from.l + from.w : from.l;
  const startY = fromBlocked ? from.t + from.h + from.ext : from.t + from.h / 2;
  const fromBusY = fromBlocked ? from.t + from.h + from.ext + 10 : startY;

  const endX = toBlocked ? to.cx : side === 'right' ? to.l + to.w : to.l;
  const endY = toBlocked ? to.t : to.t + to.h / 2;
  const toBusY = toBlocked ? to.t - 10 : endY;

  const dirY = toBusY >= fromBusY ? 1 : -1;
  const effectiveCh = Math.min(ch, Math.abs(toBusY - fromBusY) / 2);

  const segments: string[] = [`M ${fmt(startX)} ${fmt(startY)}`];
  if (fromBlocked) {
    segments.push(`L ${fmt(startX)} ${fmt(fromBusY)}`);
  }
  segments.push(`L ${fmt(railX + inward * effectiveCh)} ${fmt(fromBusY)}`);
  segments.push(`L ${fmt(railX)} ${fmt(fromBusY + dirY * effectiveCh)}`);
  segments.push(`L ${fmt(railX)} ${fmt(toBusY - dirY * effectiveCh)}`);
  segments.push(`L ${fmt(railX + inward * effectiveCh)} ${fmt(toBusY)}`);
  segments.push(`L ${fmt(endX)} ${fmt(toBusY)}`);
  if (toBlocked) {
    segments.push(`L ${fmt(endX)} ${fmt(endY)}`);
  }

  return {
    centerPath: segments.join(' '),
    startX,
    startY,
    endX,
    endY,
  };
}

function getBoxExtrusionHeight(box: number): number {
  if (box >= 5) return 30;
  if (box === 4) return 26;
  if (box === 3) return 22;
  if (box === 2) return 18;
  if (box === 1) return 15;
  return 10;
}

function deriveTowerState(
  completed: boolean,
  unlocked: boolean,
  hearts: number,
  isDueNow: boolean,
  box: number,
): MapTowerState {
  if (!completed) {
    if (!unlocked) return 'locked';
    if (hearts === 0) return 'zeroHearts';
    return 'ready';
  }
  if (!unlocked) return 'relocked';
  if (isDueNow) return 'due';
  if (box >= 5) return 'mastered';
  if (box >= 2) return 'solid';
  return 'consolidating';
}

function deriveTowerExtrusion(state: MapTowerState, box: number): number {
  const boxHeight = getBoxExtrusionHeight(box);
  switch (state) {
    case 'locked':
      return 10;
    case 'ready':
    case 'zeroHearts':
      return 16;
    case 'relocked':
    case 'due':
      return Math.max(15, boxHeight);
    case 'mastered':
    case 'solid':
    case 'consolidating':
      return boxHeight;
  }
}

function deriveEdgeStatus(upstreamBox: number): MapEdgeStatus {
  if (upstreamBox >= UNLOCK_MIN_BOX) return 'energized';
  if (upstreamBox === 1) return 'blocking';
  return 'unstarted';
}

function uniqueOrdered(values: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const val of values) {
    if (!seen.has(val)) {
      seen.add(val);
      result.push(val);
    }
  }
  return result;
}

const ARRIVAL_SINGLE_H = 74;
const ARRIVAL_MULTI_H = 106;
const ARRIVAL_EXT = 12;
const ARRIVAL_ROAD_GAP = 54;

export function buildCourseMapModel(
  course: CompiledCourse,
  progress: ProgressState,
  options: BuildCourseMapOptions = {},
): CourseMapModel {
  const now = options.now ?? new Date();
  const safeNow = Number.isFinite(now.getTime()) ? now : new Date();
  const nowIso = safeNow.toISOString();
  const todayStudy = toStudyDateString(safeNow);
  const displayMeta = resolveCourseDisplayMeta(course);
  const cityTheme = options.cityTheme ?? displayMeta.cityTheme;
  const scopeCourses =
    options.allCourses && options.allCourses.length > 0 ? options.allCourses : [course];

  const globalConceptInfo = new Map<
    string,
    {
      conceptTitle: string;
      courseId: string;
      courseShort: string;
      courseMotif: string;
      lineNum: number;
      lessonId: string;
      lessonTitle: string;
    }
  >();

  for (let cIdx = 0; cIdx < scopeCourses.length; cIdx += 1) {
    const scopeCourse = scopeCourses[cIdx]!;
    const meta = resolveCourseDisplayMeta(scopeCourse, cIdx);
    const localTitles = new Map(scopeCourse.concepts.map((c) => [c.id, c.title.toLowerCase()]));
    for (const unit of scopeCourse.units) {
      for (const lessonId of unit.lessonIds) {
        const lesson = scopeCourse.lessons[lessonId];
        if (!lesson) continue;
        for (const conceptId of lesson.teaches) {
          if (!globalConceptInfo.has(conceptId)) {
            globalConceptInfo.set(conceptId, {
              conceptTitle: localTitles.get(conceptId) ?? conceptId,
              courseId: scopeCourse.id,
              courseShort: meta.shortTitle,
              courseMotif: meta.motif,
              lineNum: meta.lineNum,
              lessonId: lesson.id,
              lessonTitle: lesson.title.toLowerCase(),
            });
          }
        }
      }
    }
  }

  const conceptTitles = new Map(course.concepts.map((c) => [c.id, c.title.toLowerCase()]));
  const conceptToLesson = new Map<string, string>();
  const lessonUnitIndex = new Map<string, number>();

  for (let uIdx = 0; uIdx < course.units.length; uIdx += 1) {
    const unit = course.units[uIdx]!;
    for (const lessonId of unit.lessonIds) {
      const lesson = course.lessons[lessonId];
      if (!lesson) continue;
      if (!lessonUnitIndex.has(lessonId)) {
        lessonUnitIndex.set(lessonId, uIdx);
      }
      for (const conceptId of lesson.teaches) {
        if (!conceptToLesson.has(conceptId)) {
          conceptToLesson.set(conceptId, lessonId);
        }
      }
    }
  }

  const prereqMap = new Map<string, string[]>();
  const crossPrereqMap = new Map<string, MapCrossCoursePrereq[]>();
  const unlockMap = new Map<string, string[]>();
  for (const lesson of Object.values(course.lessons)) {
    const prereqIds = uniqueOrdered(
      lesson.uses
        .map((conceptId) => conceptToLesson.get(conceptId))
        .filter((id): id is string => id !== undefined && id !== lesson.id),
    );
    prereqMap.set(lesson.id, prereqIds);
    for (const prereqId of prereqIds) {
      const list = unlockMap.get(prereqId) ?? [];
      if (!list.includes(lesson.id)) {
        list.push(lesson.id);
      }
      unlockMap.set(prereqId, list);
    }

    const crossItems: MapCrossCoursePrereq[] = [];
    const seenCrossConcepts = new Set<string>();
    for (const conceptId of lesson.uses) {
      if (seenCrossConcepts.has(conceptId) || conceptToLesson.has(conceptId)) {
        continue;
      }
      const info = globalConceptInfo.get(conceptId);
      if (!info || info.courseId === course.id) continue;
      seenCrossConcepts.add(conceptId);
      const entry = progress.concepts[conceptId];
      const box = entry?.box ?? 0;
      crossItems.push({
        conceptId,
        conceptTitle: info.conceptTitle,
        sourceCourseId: info.courseId,
        sourceCourseShort: info.courseShort,
        sourceCourseMotif: info.courseMotif,
        sourceLineNum: info.lineNum,
        sourceLessonId: info.lessonId,
        sourceLessonTitle: info.lessonTitle,
        box,
        requiredBox: UNLOCK_MIN_BOX,
        met: box >= UNLOCK_MIN_BOX,
        isDueNow: Boolean(entry && entry.dueAt <= nowIso),
        ...(entry?.dueAt !== undefined ? { dueAt: entry.dueAt } : {}),
      });
    }
    crossPrereqMap.set(lesson.id, crossItems);
  }

  const sectors: MapSectorHeader[] = [];
  const upcomingSectors: MapUpcomingSector[] = [];
  const nodes: MapTowerNode[] = [];
  const nodeById = new Map<string, MapTowerNode>();
  const arrivalPlatforms: MapArrivalPlatform[] = [];
  const subBlocks: MapSubBlock[] = [];
  const unitMaxRow = new Map<string, number>();
  let firstLessonId = '';
  let cursorY = 14;

  for (let uIdx = 0; uIdx < course.units.length; uIdx += 1) {
    const unit = course.units[uIdx]!;
    const unitLessons: CompiledLesson[] = unit.lessonIds
      .map((id) => course.lessons[id])
      .filter((lesson): lesson is CompiledLesson => lesson !== undefined);
    const unitLessonSet = new Set(unitLessons.map((l) => l.id));
    const unitOrderIndex = new Map(unitLessons.map((l, idx) => [l.id, idx]));

    if (!firstLessonId && unitLessons[0]) {
      firstLessonId = unitLessons[0].id;
    }

    // Intra-unit longest-path depth assignment with declared-order tie-breaking.
    const depthMemo = new Map<string, number>();
    const visiting = new Set<string>();
    const computeDepth = (lessonId: string): number => {
      const cached = depthMemo.get(lessonId);
      if (cached !== undefined) return cached;
      if (visiting.has(lessonId)) return 0;
      visiting.add(lessonId);
      const intraPrereqs = (prereqMap.get(lessonId) ?? []).filter((pid) => unitLessonSet.has(pid));
      const depth =
        intraPrereqs.length === 0 ? 0 : 1 + Math.max(...intraPrereqs.map((pid) => computeDepth(pid)));
      visiting.delete(lessonId);
      depthMemo.set(lessonId, depth);
      return depth;
    };

    const buckets = new Map<number, CompiledLesson[]>();
    for (const lesson of unitLessons) {
      const d = computeDepth(lesson.id);
      const bucket = buckets.get(d) ?? [];
      bucket.push(lesson);
      buckets.set(d, bucket);
    }

    const sortedDepths = [...buckets.keys()].sort((a, b) => a - b);
    const rows: CompiledLesson[][] = [];
    for (const depth of sortedDepths) {
      const bucket = (buckets.get(depth) ?? []).sort(
        (a, b) => (unitOrderIndex.get(a.id) ?? 0) - (unitOrderIndex.get(b.id) ?? 0),
      );
      for (let i = 0; i < bucket.length; i += 2) {
        rows.push(bucket.slice(i, i + 2));
      }
    }

    const headerY = cursorY;
    cursorY += SECTOR_HEADER_H + SECTOR_HEADER_EXT + SECTOR_HEADER_GAP;

    let completedCount = 0;
    let dueCount = 0;
    let prevRowWasDual = false;
    let prevRowMaxBottom: number | null = null;

    for (let rowIdx = 0; rowIdx < rows.length; rowIdx += 1) {
      const rowLessons = rows[rowIdx]!;
      const isDual = rowLessons.length === 2;

      // Insert a Subway Arrival Platform above the first row lesson that requires cross-course prerequisites.
      const rowCrossTarget = rowLessons.find(
        (lesson) => (crossPrereqMap.get(lesson.id)?.length ?? 0) > 0,
      );
      if (rowIdx === 0 && rowCrossTarget) {
        const crossItems = crossPrereqMap.get(rowCrossTarget.id) ?? [];
        const isMulti = crossItems.length > 1;
        const platH = isMulti ? ARRIVAL_MULTI_H : ARRIVAL_SINGLE_H;
        const platY = cursorY + 10;
        const platL = 24;
        const platW = 312;
        const allMet = crossItems.every((item) => item.met);
        const gates: MapArrivalGate[] = crossItems.map((item, gIdx) => {
          if (!isMulti) {
            return { ...item, x: platL, y: platY, w: platW, h: platH };
          }
          const gap = 6;
          const cardPad = 6;
          const count = crossItems.length;
          const gw = (platW - cardPad * 2 - gap * (count - 1)) / count;
          const gx = platL + cardPad + gIdx * (gw + gap);
          return { ...item, x: gx, y: platY + 32, w: gw, h: 64 };
        });
        const targetCx = isDual
          ? rowLessons[0]?.id === rowCrossTarget.id
            ? LEFT_RECT.l + LEFT_RECT.w / 2
            : RIGHT_RECT.l + RIGHT_RECT.w / 2
          : SINGLE_RECT.l + SINGLE_RECT.w / 2;
        const startX = targetCx;
        const startY = platY + platH + ARRIVAL_EXT;
        const endY = platY + platH + ARRIVAL_EXT + ARRIVAL_ROAD_GAP;
        arrivalPlatforms.push({
          targetLessonId: rowCrossTarget.id,
          l: platL,
          t: platY,
          w: platW,
          h: platH,
          ext: ARRIVAL_EXT,
          allMet,
          isMulti,
          gates,
          connectorEdge: {
            id: `portal-${rowCrossTarget.id}`,
            fromLessonId: 'arrival-platform',
            toLessonId: rowCrossTarget.id,
            kind: 'local',
            status: allMet ? 'energized' : 'blocking',
            side: targetCx > VIEW_BOX_WIDTH / 2 ? 'right' : 'left',
            centerPath: buildParallelBusPath(startX, startY, targetCx, endY, 0),
            curbLeftPath: buildParallelBusPath(startX, startY, targetCx, endY, -CURB_OFFSET),
            curbRightPath: buildParallelBusPath(startX, startY, targetCx, endY, CURB_OFFSET),
            laneLeftPath: buildParallelBusPath(startX, startY, targetCx, endY, -LANE_OFFSET),
            laneRightPath: buildParallelBusPath(startX, startY, targetCx, endY, LANE_OFFSET),
            startX,
            startY,
            endX: targetCx,
            endY,
          },
        });
        cursorY = endY;
      }

      if (prevRowMaxBottom !== null) {
        const plazaCenterY = (prevRowMaxBottom + cursorY) / 2;
        if (prevRowWasDual || isDual) {
          subBlocks.push({ cx: 180, cy: plazaCenterY, rx: 32, ry: 16, h: 6 });
        } else {
          subBlocks.push({ cx: 48, cy: plazaCenterY, rx: 24, ry: 12, h: 5 });
          subBlocks.push({ cx: 312, cy: plazaCenterY, rx: 24, ry: 12, h: 5 });
        }
      }

      let rowMaxBottom = cursorY;
      for (let colIdx = 0; colIdx < rowLessons.length; colIdx += 1) {
        const lesson = rowLessons[colIdx]!;
        const lane: MapLane = isDual ? (colIdx === 0 ? 'left' : 'right') : 'single';
        const rect = lane === 'single' ? SINGLE_RECT : lane === 'left' ? LEFT_RECT : RIGHT_RECT;
        const completed = progress.lessons[lesson.id] !== undefined;
        const unlocked = isLessonUnlocked(lesson, progress);

        if (completed) {
          completedCount += 1;
        }

        const taughtConcepts: MapConceptDetail[] = lesson.teaches.map((conceptId) => {
          const entry = progress.concepts[conceptId];
          const practicedAtDate = entry?.lastPracticedAt ? new Date(entry.lastPracticedAt) : null;
          const practicedToday = Boolean(
            practicedAtDate &&
              Number.isFinite(practicedAtDate.getTime()) &&
              toStudyDateString(practicedAtDate) === todayStudy,
          );
          return {
            conceptId,
            title: conceptTitles.get(conceptId) ?? conceptId,
            box: entry?.box ?? 0,
            requiredBox: UNLOCK_MIN_BOX,
            ...(entry?.dueAt !== undefined ? { dueAt: entry.dueAt } : {}),
            isDueNow: Boolean(entry && entry.dueAt <= nowIso),
            practicedToday,
          };
        });

        const box =
          taughtConcepts.length > 0 ? Math.min(...taughtConcepts.map((c) => c.box)) : 0;
        const isDueNow = taughtConcepts.some((c) => c.isDueNow);
        const drilledToday = taughtConcepts.some((c) => c.practicedToday);
        const dueDates = taughtConcepts
          .map((c) => c.dueAt)
          .filter((value): value is string => value !== undefined)
          .sort();
        const earliestDueAt = dueDates[0];
        const dueLabel = earliestDueAt ? formatReviewDueLabel(earliestDueAt, safeNow) : '';

        if (isDueNow) {
          dueCount += 1;
        }

        const state = deriveTowerState(completed, unlocked, progress.hearts, isDueNow, box);
        const ext = deriveTowerExtrusion(state, box);
        const bottom = cursorY + rect.h + ext;
        if (bottom > rowMaxBottom) {
          rowMaxBottom = bottom;
        }

        const node: MapTowerNode = {
          lessonId: lesson.id,
          unitId: unit.id,
          title: lesson.title.toLowerCase(),
          summary: lesson.summary.toLowerCase(),
          estimatedMinutes: lesson.estimatedMinutes,
          lane,
          row: rowIdx,
          l: rect.l,
          t: cursorY,
          w: rect.w,
          h: rect.h,
          ext,
          cx: rect.l + rect.w / 2,
          cy: cursorY + rect.h / 2,
          state,
          box,
          completed,
          unlocked,
          isDueNow,
          drilledToday,
          ...(earliestDueAt !== undefined ? { earliestDueAt } : {}),
          dueLabel,
          taughtConcepts,
          prereqLessonIds: prereqMap.get(lesson.id) ?? [],
          crossCoursePrereqs: crossPrereqMap.get(lesson.id) ?? [],
          unlockLessonIds: unlockMap.get(lesson.id) ?? [],
          hiddenSideRailCount: 0,
          sideRailSide: lane === 'right' ? 'right' : 'left',
        };
        nodes.push(node);
        nodeById.set(lesson.id, node);
      }

      prevRowMaxBottom = rowMaxBottom;
      prevRowWasDual = isDual;
      if (rowIdx < rows.length - 1) {
        const nextRowIsDual = (rows[rowIdx + 1]?.length ?? 0) === 2;
        cursorY = rowMaxBottom + (isDual || nextRowIsDual ? DUAL_ROW_GAP : SINGLE_ROW_GAP);
      } else {
        cursorY = rowMaxBottom + UNIT_BOTTOM_MARGIN;
      }
    }

    unitMaxRow.set(unit.id, Math.max(0, rows.length - 1));
    sectors.push({
      unitId: unit.id,
      sectorNumber: uIdx + 1,
      title: unit.title.toLowerCase(),
      completedCount,
      totalCount: unitLessons.length,
      dueCount,
      y: headerY,
      h: SECTOR_HEADER_H,
      ext: SECTOR_HEADER_EXT,
    });
  }

  let upcomingDividerY: number | undefined;
  if (course.upcomingUnits.length > 0) {
    upcomingDividerY = cursorY + 12;
    cursorY += 44;
    for (let i = 0; i < course.upcomingUnits.length; i += 1) {
      const upcoming = course.upcomingUnits[i]!;
      upcomingSectors.push({
        unitId: upcoming.id,
        sectorNumber: course.units.length + i + 1,
        title: upcoming.title.toLowerCase(),
        summary: upcoming.summary.toLowerCase(),
        lessonCount: upcoming.lessonCount,
        y: cursorY,
        h: UPCOMING_H,
        ext: UPCOMING_EXT,
      });
      cursorY += UPCOMING_H + UPCOMING_EXT;
      if (i < course.upcomingUnits.length - 1) {
        cursorY += UPCOMING_GAP;
      }
    }
  }

  const viewBoxHeight = cursorY + 32;

  const edges: MapEdge[] = [];
  let skipRailToggle = 0;

  for (const toNode of nodes) {
    for (const fromId of toNode.prereqLessonIds) {
      const fromNode = nodeById.get(fromId);
      if (!fromNode) continue;

      const fromUnitIdx = lessonUnitIndex.get(fromNode.lessonId) ?? 0;
      const toUnitIdx = lessonUnitIndex.get(toNode.lessonId) ?? 0;
      const sameUnitAdjacent = fromNode.unitId === toNode.unitId && toNode.row - fromNode.row === 1;
      const crossUnitAdjacent =
        toUnitIdx === fromUnitIdx + 1 &&
        fromNode.row === (unitMaxRow.get(fromNode.unitId) ?? 0) &&
        toNode.row === 0;
      const kind: MapEdgeKind = sameUnitAdjacent || crossUnitAdjacent ? 'local' : 'side-rail';
      const status = deriveEdgeStatus(fromNode.box);
      const edgeId = `${fromNode.lessonId}->${toNode.lessonId}`;

      if (kind === 'local') {
        let startX = fromNode.cx;
        let endX = toNode.cx;
        if (fromNode.lane === 'single' && toNode.lane !== 'single') {
          startX = toNode.lane === 'left' ? SPLIT_LEFT_X : SPLIT_RIGHT_X;
        }
        if (fromNode.lane !== 'single' && toNode.lane === 'single') {
          endX = fromNode.lane === 'left' ? SPLIT_LEFT_X : SPLIT_RIGHT_X;
        }
        const startY = fromNode.t + fromNode.h + fromNode.ext;
        const endY = toNode.t;
        const side: 'left' | 'right' =
          fromNode.lane === 'right' || toNode.lane === 'right' ? 'right' : 'left';

        edges.push({
          id: edgeId,
          fromLessonId: fromNode.lessonId,
          toLessonId: toNode.lessonId,
          kind,
          status,
          side,
          centerPath: buildParallelBusPath(startX, startY, endX, endY, 0),
          curbLeftPath: buildParallelBusPath(startX, startY, endX, endY, -CURB_OFFSET),
          curbRightPath: buildParallelBusPath(startX, startY, endX, endY, CURB_OFFSET),
          laneLeftPath: buildParallelBusPath(startX, startY, endX, endY, -LANE_OFFSET),
          laneRightPath: buildParallelBusPath(startX, startY, endX, endY, LANE_OFFSET),
          startX,
          startY,
          endX,
          endY,
        });
      } else {
        let side: 'left' | 'right';
        if (fromNode.lane === 'right' || toNode.lane === 'right') {
          side = 'right';
        } else if (fromNode.lane === 'left' || toNode.lane === 'left') {
          side = 'left';
        } else {
          side = skipRailToggle % 2 === 0 ? 'right' : 'left';
          skipRailToggle += 1;
        }

        const railGeom = buildSideRailPath(fromNode, toNode, side);
        fromNode.hiddenSideRailCount += 1;
        toNode.hiddenSideRailCount += 1;
        fromNode.sideRailSide = side;
        toNode.sideRailSide = side;

        edges.push({
          id: edgeId,
          fromLessonId: fromNode.lessonId,
          toLessonId: toNode.lessonId,
          kind,
          status,
          side,
          centerPath: railGeom.centerPath,
          startX: railGeom.startX,
          startY: railGeom.startY,
          endX: railGeom.endX,
          endY: railGeom.endY,
        });
      }
    }
  }

  const focusLessonId = selectHomeLesson(course, progress)?.lesson.id ?? firstLessonId;

  return {
    courseId: course.id,
    cityTheme,
    viewBoxWidth: VIEW_BOX_WIDTH,
    viewBoxHeight,
    focusLessonId,
    sectors,
    upcomingSectors,
    nodes,
    edges,
    arrivalPlatforms,
    subBlocks,
    ...(upcomingDividerY !== undefined ? { upcomingDividerY } : {}),
  };
}

export function buildUpcomingCourseMapModel(meta: RoadmapCourseMeta): CourseMapModel {
  const upcomingSectors: MapUpcomingSector[] = [];
  const subBlocks: MapSubBlock[] = [];
  let cursorY = 26;

  const upcomingDividerY = cursorY + 6;
  cursorY += 38;

  for (let i = 0; i < meta.upcomingUnits.length; i += 1) {
    const unit = meta.upcomingUnits[i]!;
    upcomingSectors.push({
      unitId: unit.id,
      sectorNumber: i + 1,
      title: unit.title.toLowerCase(),
      summary: unit.summary.toLowerCase(),
      lessonCount: unit.lessonCount,
      y: cursorY,
      h: UPCOMING_H,
      ext: UPCOMING_EXT,
    });
    if (i % 2 === 0) {
      subBlocks.push({ cx: 74, cy: cursorY + UPCOMING_H + UPCOMING_EXT + 14, rx: 30, ry: 15, h: 6 });
    } else {
      subBlocks.push({ cx: 286, cy: cursorY + UPCOMING_H + UPCOMING_EXT + 14, rx: 30, ry: 15, h: 6 });
    }
    cursorY += UPCOMING_H + UPCOMING_EXT + UPCOMING_GAP + 14;
  }

  return {
    courseId: meta.id,
    cityTheme: meta.cityTheme,
    viewBoxWidth: VIEW_BOX_WIDTH,
    viewBoxHeight: Math.max(460, cursorY + 48),
    focusLessonId: '',
    sectors: [],
    upcomingSectors,
    nodes: [],
    edges: [],
    arrivalPlatforms: [],
    subBlocks,
    upcomingDividerY,
    isUpcomingCourse: true,
  };
}

const METRO_STATION_COORDS: ReadonlyArray<{
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}> = [
  { id: 'drum-sequencing', x: 10, y: 12, w: 126, h: 48 },
  { id: 'keys-scales-and-ear', x: 192, y: 12, w: 126, h: 48 },
  { id: 'melody-and-lead', x: 14, y: 108, w: 126, h: 48 },
  { id: 'chords-and-progressions', x: 192, y: 92, w: 126, h: 48 },
  { id: 'loop-to-track-arrangement', x: 98, y: 178, w: 134, h: 48 },
];

const METRO_DAG_EDGE_SPECS: ReadonlyArray<{
  id: string;
  from: string;
  to: string;
  path: string;
  gx: number;
  gy: number;
}> = [
  { id: 'keys->chords', from: 'keys-scales-and-ear', to: 'chords-and-progressions', path: 'M 255 60 L 255 92', gx: 255, gy: 76 },
  { id: 'drums->melody', from: 'drum-sequencing', to: 'melody-and-lead', path: 'M 73 60 L 73 108', gx: 73, gy: 84 },
  { id: 'keys->melody', from: 'keys-scales-and-ear', to: 'melody-and-lead', path: 'M 192 42 L 154 80 L 154 114 L 140 114', gx: 154, gy: 86 },
  { id: 'chords->melody', from: 'chords-and-progressions', to: 'melody-and-lead', path: 'M 192 124 L 140 124', gx: 166, gy: 124 },
  { id: 'drums->arrange', from: 'drum-sequencing', to: 'loop-to-track-arrangement', path: 'M 32 60 L 32 168 L 66 202 L 98 202', gx: 50, gy: 186 },
  { id: 'melody->arrange', from: 'melody-and-lead', to: 'loop-to-track-arrangement', path: 'M 77 156 L 112 191', gx: 92, gy: 167 },
  { id: 'chords->arrange', from: 'chords-and-progressions', to: 'loop-to-track-arrangement', path: 'M 255 140 L 255 180 L 232 202', gx: 255, gy: 162 },
];

const PREFERRED_METRO_GATE_BY_TARGET: Record<string, string> = {
  'chords-and-progressions': 'keys->chords',
  'melody-and-lead': 'chords->melody',
  'loop-to-track-arrangement': 'chords->arrange',
};

export function buildMetroDagModel(
  courses: readonly CompiledCourse[],
  progress: ProgressState,
  options: { now?: Date } = {},
): MetroDagModel {
  const now = options.now ?? new Date();
  const safeNow = Number.isFinite(now.getTime()) ? now : new Date();
  const nowIso = safeNow.toISOString();
  const liveById = new Map(courses.map((course) => [course.id, course]));

  const conceptOwner = new Map<
    string,
    { courseId: string; lessonId: string; lessonTitle: string; conceptTitle: string }
  >();
  for (const course of courses) {
    const titles = new Map(course.concepts.map((c) => [c.id, c.title.toLowerCase()]));
    for (const unit of course.units) {
      for (const lessonId of unit.lessonIds) {
        const lesson = course.lessons[lessonId];
        if (!lesson) continue;
        for (const conceptId of lesson.teaches) {
          if (!conceptOwner.has(conceptId)) {
            conceptOwner.set(conceptId, {
              courseId: course.id,
              lessonId: lesson.id,
              lessonTitle: lesson.title.toLowerCase(),
              conceptTitle: titles.get(conceptId) ?? conceptId,
            });
          }
        }
      }
    }
  }

  const stations: MetroDagStation[] = METRO_STATION_COORDS.map((coord) => {
    const roadmap = ROADMAP_BY_ID.get(coord.id)!;
    const live = liveById.get(coord.id);
    if (!live) {
      return {
        courseId: roadmap.id,
        lineNum: roadmap.lineNum,
        title: roadmap.title,
        shortTitle: roadmap.shortTitle,
        motif: roadmap.motif,
        cityTheme: roadmap.cityTheme,
        wave: roadmap.wave,
        isLive: false,
        completedCount: 0,
        totalCount: 0,
        dueCount: 0,
        crossBlockedCount: 0,
        x: coord.x,
        y: coord.y,
        w: coord.w,
        h: coord.h,
      };
    }

    const meta = resolveCourseDisplayMeta(live);
    let totalCount = 0;
    let completedCount = 0;
    let dueCount = 0;
    let crossBlockedCount = 0;

    for (const unit of live.units) {
      for (const lessonId of unit.lessonIds) {
        const lesson = live.lessons[lessonId];
        if (!lesson) continue;
        totalCount += 1;
        if (progress.lessons[lessonId] !== undefined) {
          completedCount += 1;
        }
        const unlocked = isLessonUnlocked(lesson, progress);
        const isDue = lesson.teaches.some((conceptId) => {
          const entry = progress.concepts[conceptId];
          return Boolean(entry && entry.dueAt <= nowIso);
        });
        if (unlocked && isDue) {
          dueCount += 1;
        }
        const hasUnmetCross = lesson.uses.some((conceptId) => {
          const owner = conceptOwner.get(conceptId);
          return owner && owner.courseId !== live.id && (progress.concepts[conceptId]?.box ?? 0) < UNLOCK_MIN_BOX;
        });
        if (hasUnmetCross) {
          crossBlockedCount += 1;
        }
      }
    }

    return {
      courseId: live.id,
      lineNum: meta.lineNum,
      title: live.title.toLowerCase(),
      shortTitle: meta.shortTitle,
      motif: meta.motif,
      cityTheme: meta.cityTheme,
      wave: meta.wave,
      isLive: true,
      completedCount,
      totalCount,
      dueCount,
      crossBlockedCount,
      x: coord.x,
      y: coord.y,
      w: coord.w,
      h: coord.h,
    };
  });

  const edges: MetroDagEdge[] = METRO_DAG_EDGE_SPECS.map((spec) => {
    const toCourse = liveById.get(spec.to);
    if (!toCourse) {
      return {
        id: spec.id,
        fromCourseId: spec.from,
        toCourseId: spec.to,
        path: spec.path,
        status: 'unstarted',
      };
    }

    const relevantDeps: MetroDagBlocker[] = [];
    for (const unit of toCourse.units) {
      for (const lessonId of unit.lessonIds) {
        const lesson = toCourse.lessons[lessonId];
        if (!lesson) continue;
        for (const conceptId of lesson.uses) {
          const owner = conceptOwner.get(conceptId);
          if (!owner || owner.courseId !== spec.from) continue;
          const box = progress.concepts[conceptId]?.box ?? 0;
          relevantDeps.push({
            originCourseId: toCourse.id,
            originLessonId: lesson.id,
            originLessonTitle: lesson.title.toLowerCase(),
            targetCourseId: owner.courseId,
            targetLessonId: owner.lessonId,
            targetLessonTitle: owner.lessonTitle,
            conceptId,
            conceptTitle: owner.conceptTitle,
            box,
            requiredBox: UNLOCK_MIN_BOX,
          });
        }
      }
    }

    if (relevantDeps.length === 0) {
      return {
        id: spec.id,
        fromCourseId: spec.from,
        toCourseId: spec.to,
        path: spec.path,
        status: 'energized',
      };
    }

    const firstUnmet = relevantDeps.find((dep) => dep.box < dep.requiredBox);
    if (!firstUnmet) {
      return {
        id: spec.id,
        fromCourseId: spec.from,
        toCourseId: spec.to,
        path: spec.path,
        status: 'energized',
      };
    }

    return {
      id: spec.id,
      fromCourseId: spec.from,
      toCourseId: spec.to,
      path: spec.path,
      status: 'blocking',
      gx: spec.gx,
      gy: spec.gy,
      blocker: firstUnmet,
    };
  });

  // Keep at most one tappable ! b2 toll gate per blocked target station to avoid label overlap.
  const blockingByTarget = new Map<string, MetroDagEdge[]>();
  for (const edge of edges) {
    if (edge.status === 'blocking') {
      const list = blockingByTarget.get(edge.toCourseId) ?? [];
      list.push(edge);
      blockingByTarget.set(edge.toCourseId, list);
    }
  }
  for (const [targetId, blockingList] of blockingByTarget) {
    if (blockingList.length <= 1) continue;
    const preferredId = PREFERRED_METRO_GATE_BY_TARGET[targetId];
    const keeper =
      blockingList.find((e) => e.id === preferredId) ?? blockingList[0]!;
    for (const edge of blockingList) {
      if (edge !== keeper) {
        delete edge.gx;
        delete edge.gy;
      }
    }
  }

  return {
    viewBoxWidth: 328,
    viewBoxHeight: 236,
    stations,
    edges,
  };
}
