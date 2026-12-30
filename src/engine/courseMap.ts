import type { CompiledCourse, CompiledLesson, ProgressState } from '../contract/index.ts';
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
  viewBoxWidth: 360;
  viewBoxHeight: number;
  focusLessonId: string;
  sectors: MapSectorHeader[];
  upcomingSectors: MapUpcomingSector[];
  nodes: MapTowerNode[];
  edges: MapEdge[];
  subBlocks: MapSubBlock[];
  upcomingDividerY?: number;
}

export interface BuildCourseMapOptions {
  now?: Date;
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

export function buildCourseMapModel(
  course: CompiledCourse,
  progress: ProgressState,
  options: BuildCourseMapOptions = {},
): CourseMapModel {
  const now = options.now ?? new Date();
  const safeNow = Number.isFinite(now.getTime()) ? now : new Date();
  const nowIso = safeNow.toISOString();
  const todayStudy = toStudyDateString(safeNow);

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
  }

  const sectors: MapSectorHeader[] = [];
  const upcomingSectors: MapUpcomingSector[] = [];
  const nodes: MapTowerNode[] = [];
  const nodeById = new Map<string, MapTowerNode>();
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
    viewBoxWidth: VIEW_BOX_WIDTH,
    viewBoxHeight,
    focusLessonId,
    sectors,
    upcomingSectors,
    nodes,
    edges,
    subBlocks,
    ...(upcomingDividerY !== undefined ? { upcomingDividerY } : {}),
  };
}
