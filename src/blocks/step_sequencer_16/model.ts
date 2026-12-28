import {
  STEP_COUNT,
  normalizeStepPattern,
  parseStepPattern,
} from '../../contract/index.ts';
import type {
  BlockResult,
  DrumPattern,
  DrumTrackName,
  DrumVelocityChar,
  StepSequencer16Judge,
  StepSequencer16Props,
} from '../../contract/index.ts';
import { MAX_ATTEMPTS } from '../grading.ts';
import {
  EMPTY_STEP_PATTERN,
  TRACK_DISPLAY_ORDER,
  TRACK_FOCUS_ORDER,
  TRACK_SHORT_LABELS,
  formatStepPattern,
} from '../patternModel.ts';

export type CellDiffState = 'match' | 'missing' | 'extra' | 'wrong_velocity' | null;

export type SequencerPhase = 'idle' | 'retry' | 'passed' | 'revealed';

export interface TrackErrorSummary {
  track: DrumTrackName;
  missingCount: number;
  extraCount: number;
  wrongVelocityCount: number;
  badge: '×' | '!' | null;
  diffs: CellDiffState[];
}

export interface SequencerGradeResult {
  passed: boolean;
  diagnosticTag?: string;
  tracks: Partial<Record<DrumTrackName, TrackErrorSummary>>;
  totalMissing: number;
  totalExtra: number;
  totalWrongVelocity: number;
}

export interface SequencerState {
  phase: SequencerPhase;
  attempts: number;
  userTracks: DrumPattern;
  diffsByTrack: Partial<Record<DrumTrackName, CellDiffState[]>>;
  trackBadges: Partial<Record<DrumTrackName, '×' | '!' | null>>;
  lastDiagnosticTag: string | undefined;
  feedbackText: string;
}

export interface PopoverRect {
  left: number;
  top: number;
  width: number;
}

export const VELOCITY_POPOVER_WIDTH = 226;
export const VELOCITY_POPOVER_HEIGHT = 64;
export const LONG_PRESS_DELAY_MS = 350;
export const LONG_PRESS_MOVE_LIMIT_PX = 12;

export const VELOCITY_PICKER_OPTIONS: ReadonlyArray<{
  token: DrumVelocityChar;
  label: string;
}> = [
  { token: 'X', label: 'accent' },
  { token: 'x', label: 'hit' },
  { token: 'g', label: 'ghost' },
  { token: '.', label: 'off' },
];

export const BEAT_SUBDIVISION_LABELS = ['1', 'e', '&', 'a'] as const;

export function getActiveTracksInFocusOrder(pattern: DrumPattern): DrumTrackName[] {
  return TRACK_FOCUS_ORDER.filter((track) => pattern[track] !== undefined);
}

export function getActiveTracksInOverviewOrder(pattern: DrumPattern): DrumTrackName[] {
  return TRACK_DISPLAY_ORDER.filter((track) => pattern[track] !== undefined);
}

export function isVelocityJudged(judge: StepSequencer16Judge | readonly string[]): boolean {
  return judge.includes('velocity');
}

export function resolveInitialEditableTracks(props: StepSequencer16Props): DrumPattern {
  const lockedSet = new Set<DrumTrackName>(props.lockedTracks ?? []);
  const activeTracks = getActiveTracksInFocusOrder(props.targetTracks);
  const result: DrumPattern = {};

  for (const track of activeTracks) {
    const targetRaw = props.targetTracks[track];
    if (targetRaw === undefined) continue;

    if (lockedSet.has(track)) {
      result[track] = formatStepPattern(parseStepPattern(targetRaw));
      continue;
    }

    if (props.bar1Context !== undefined) {
      if (props.bar2Starter === 'copy_bar1') {
        const source = props.bar1Context[track] ?? EMPTY_STEP_PATTERN;
        result[track] = formatStepPattern(parseStepPattern(source));
      } else if (props.bar2Starter === 'custom') {
        const source = props.starterTracks?.[track] ?? EMPTY_STEP_PATTERN;
        result[track] = formatStepPattern(parseStepPattern(source));
      } else {
        result[track] = EMPTY_STEP_PATTERN;
      }
      continue;
    }

    const source = props.starterTracks?.[track] ?? EMPTY_STEP_PATTERN;
    result[track] = formatStepPattern(parseStepPattern(source));
  }

  return result;
}

export function resolveInitialFocusTrack(props: StepSequencer16Props): DrumTrackName {
  const lockedSet = new Set<DrumTrackName>(props.lockedTracks ?? []);
  const activeTracks = getActiveTracksInFocusOrder(props.targetTracks);
  if (
    props.initialFocusTrack &&
    activeTracks.includes(props.initialFocusTrack) &&
    !lockedSet.has(props.initialFocusTrack)
  ) {
    return props.initialFocusTrack;
  }
  const firstUnlocked = activeTracks.find((track) => !lockedSet.has(track));
  return firstUnlocked ?? activeTracks[0] ?? 'kick';
}

export function createSequencerState(props: StepSequencer16Props): SequencerState {
  return {
    phase: 'idle',
    attempts: 0,
    userTracks: resolveInitialEditableTracks(props),
    diffsByTrack: {},
    trackBadges: {},
    lastDiagnosticTag: undefined,
    feedbackText: '',
  };
}

export function tapCellToken(current: DrumVelocityChar): DrumVelocityChar {
  return current === '.' ? 'x' : '.';
}

export function setTrackCellToken(
  tracks: DrumPattern,
  track: DrumTrackName,
  stepIndex: number,
  token: DrumVelocityChar,
): DrumPattern {
  const raw = tracks[track] ?? EMPTY_STEP_PATTERN;
  const steps = parseStepPattern(raw);
  if (stepIndex < 0 || stepIndex >= STEP_COUNT) {
    return tracks;
  }
  steps[stepIndex] = token;
  return {
    ...tracks,
    [track]: formatStepPattern(steps),
  };
}

export function computeCellDiff(
  userToken: DrumVelocityChar,
  targetToken: DrumVelocityChar,
  judgeVelocity: boolean,
): CellDiffState {
  if (judgeVelocity) {
    if (userToken === targetToken) {
      return userToken === '.' ? null : 'match';
    }
    if (userToken === '.' && targetToken !== '.') {
      return 'missing';
    }
    if (userToken !== '.' && targetToken === '.') {
      return 'extra';
    }
    return 'wrong_velocity';
  }

  const userHit = userToken !== '.';
  const targetHit = targetToken !== '.';
  if (userHit && targetHit) {
    return 'match';
  }
  if (!userHit && targetHit) {
    return 'missing';
  }
  if (userHit && !targetHit) {
    return 'extra';
  }
  return null;
}

function isHit(token: DrumVelocityChar | undefined): boolean {
  return token !== undefined && token !== '.';
}

function hasOpenHatUnchokedBleed(
  targetTracks: DrumPattern,
  userTracks: DrumPattern,
  bar1Context: DrumPattern | undefined,
  lockedSet: Set<DrumTrackName>,
): boolean {
  if (lockedSet.has('hat') || targetTracks.hat === undefined) {
    return false;
  }
  const targetHat = parseStepPattern(targetTracks.hat);
  const userHat = parseStepPattern(userTracks.hat ?? EMPTY_STEP_PATTERN);

  if (targetTracks.open_hat !== undefined) {
    const targetOpenHat = parseStepPattern(targetTracks.open_hat);
    for (let i = 0; i < STEP_COUNT; i += 1) {
      if (!isHit(targetOpenHat[i])) continue;
      for (const offset of [1, 2]) {
        const nextIdx = (i + offset) % STEP_COUNT;
        if (isHit(targetHat[nextIdx]) && !isHit(userHat[nextIdx])) {
          return true;
        }
      }
    }
  }

  // Handle Bar 1 end wrapping into Bar 2 start for 2-bar phrases.
  if (bar1Context?.open_hat !== undefined) {
    const bar1OpenHat = parseStepPattern(bar1Context.open_hat);
    for (let i = STEP_COUNT - 2; i < STEP_COUNT; i += 1) {
      if (!isHit(bar1OpenHat[i])) continue;
      for (const offset of [1, 2]) {
        const nextGlobal = i + offset;
        if (nextGlobal >= STEP_COUNT) {
          const bar2Idx = nextGlobal - STEP_COUNT;
          if (isHit(targetHat[bar2Idx]) && !isHit(userHat[bar2Idx])) {
            return true;
          }
        }
      }
    }
  }

  return false;
}

function isShiftOffByOne(
  userSteps: readonly DrumVelocityChar[],
  targetSteps: readonly DrumVelocityChar[],
): boolean {
  const userOnly: number[] = [];
  const targetOnly: number[] = [];
  let userCount = 0;
  let targetCount = 0;

  for (let i = 0; i < STEP_COUNT; i += 1) {
    const u = isHit(userSteps[i]);
    const t = isHit(targetSteps[i]);
    if (u) userCount += 1;
    if (t) targetCount += 1;
    if (u && !t) userOnly.push(i);
    if (!u && t) targetOnly.push(i);
  }

  if (userCount === 0 || userCount !== targetCount || userOnly.length === 0) {
    return false;
  }

  // Every misplaced hit must pair distinctly with a target-only hit at circular distance 1.
  const usedTargets = new Set<number>();
  const canMatch = (idx: number): boolean => {
    const u = userOnly[idx];
    if (u === undefined) return false;
    for (let j = 0; j < targetOnly.length; j += 1) {
      if (usedTargets.has(j)) continue;
      const t = targetOnly[j];
      if (t === undefined) continue;
      const diff = (u - t + STEP_COUNT) % STEP_COUNT;
      if (diff === 1 || diff === STEP_COUNT - 1) {
        usedTargets.add(j);
        return true;
      }
    }
    return false;
  };

  for (let i = 0; i < userOnly.length; i += 1) {
    if (!canMatch(i)) {
      return false;
    }
  }
  return true;
}

export function diagnoseSequencerFailure(
  userTracks: DrumPattern,
  props: StepSequencer16Props,
  judge: StepSequencer16Judge,
): string {
  const judgeVelocity = isVelocityJudged(judge);
  const lockedSet = new Set<DrumTrackName>(props.lockedTracks ?? []);
  const unlockedTracks = getActiveTracksInFocusOrder(props.targetTracks).filter(
    (track) => !lockedSet.has(track),
  );

  // 1. backbeat_on_1_and_3
  if (!lockedSet.has('snare') && props.targetTracks.snare !== undefined) {
    const targetSnare = parseStepPattern(props.targetTracks.snare);
    const userSnare = parseStepPattern(userTracks.snare ?? EMPTY_STEP_PATTERN);
    if (
      isHit(targetSnare[4]) &&
      isHit(targetSnare[12]) &&
      !isHit(targetSnare[0]) &&
      !isHit(targetSnare[8]) &&
      isHit(userSnare[0]) &&
      isHit(userSnare[8])
    ) {
      return 'backbeat_on_1_and_3';
    }
  }

  // 2. ghost_as_full_hit
  if (judgeVelocity) {
    for (const track of unlockedTracks) {
      const targetSteps = parseStepPattern(props.targetTracks[track] ?? EMPTY_STEP_PATTERN);
      const userSteps = parseStepPattern(userTracks[track] ?? EMPTY_STEP_PATTERN);
      for (let i = 0; i < STEP_COUNT; i += 1) {
        if (targetSteps[i] === 'g' && (userSteps[i] === 'X' || userSteps[i] === 'x')) {
          return 'ghost_as_full_hit';
        }
      }
    }
  }

  // Precompute whether all hit positions match across unlocked tracks.
  let allHitPositionsMatch = true;
  for (const track of unlockedTracks) {
    const targetSteps = parseStepPattern(props.targetTracks[track] ?? EMPTY_STEP_PATTERN);
    const userSteps = parseStepPattern(userTracks[track] ?? EMPTY_STEP_PATTERN);
    for (let i = 0; i < STEP_COUNT; i += 1) {
      if (isHit(targetSteps[i]) !== isHit(userSteps[i])) {
        allHitPositionsMatch = false;
        break;
      }
    }
    if (!allHitPositionsMatch) break;
  }

  // 3. accent_hierarchy_flat
  if (judgeVelocity && allHitPositionsMatch) {
    for (const track of unlockedTracks) {
      const targetSteps = parseStepPattern(props.targetTracks[track] ?? EMPTY_STEP_PATTERN);
      const userSteps = parseStepPattern(userTracks[track] ?? EMPTY_STEP_PATTERN);
      const targetHits = targetSteps.filter((tok) => tok !== '.');
      const userHits = userSteps.filter((tok) => tok !== '.');
      const hasAccent = targetHits.includes('X');
      const hasNonAccent = targetHits.some((tok) => tok !== 'X');
      const userDistinctTiers = new Set(userHits);
      if (hasAccent && hasNonAccent && userDistinctTiers.size === 1) {
        return 'accent_hierarchy_flat';
      }
    }
  }

  // 4. open_hat_unchoked_bleed
  if (hasOpenHatUnchokedBleed(props.targetTracks, userTracks, props.bar1Context, lockedSet)) {
    return 'open_hat_unchoked_bleed';
  }

  // 5. shift_off_by_one_16th
  for (const track of unlockedTracks) {
    const targetSteps = parseStepPattern(props.targetTracks[track] ?? EMPTY_STEP_PATTERN);
    const userSteps = parseStepPattern(userTracks[track] ?? EMPTY_STEP_PATTERN);
    if (isShiftOffByOne(userSteps, targetSteps)) {
      return 'shift_off_by_one_16th';
    }
  }

  // 6. syncopated_kick_pulled_to_downbeat
  if (!lockedSet.has('kick') && props.targetTracks.kick !== undefined) {
    const targetKick = parseStepPattern(props.targetTracks.kick);
    const userKick = parseStepPattern(userTracks.kick ?? EMPTY_STEP_PATTERN);
    const missedOffbeat = [6, 7, 10, 15].some(
      (idx) => isHit(targetKick[idx]) && !isHit(userKick[idx]),
    );
    const extraDownbeat = [0, 4, 8, 12].some(
      (idx) => !isHit(targetKick[idx]) && isHit(userKick[idx]),
    );
    if (missedOffbeat && extraDownbeat) {
      return 'syncopated_kick_pulled_to_downbeat';
    }
  }

  // 7. Fallback
  return allHitPositionsMatch && judgeVelocity
    ? 'sequencer_velocity_mismatch'
    : 'sequencer_hit_mismatch';
}

export function gradeSequencer(
  userTracks: DrumPattern,
  props: StepSequencer16Props,
  judge: StepSequencer16Judge,
): SequencerGradeResult {
  const judgeVelocity = isVelocityJudged(judge);
  const lockedSet = new Set<DrumTrackName>(props.lockedTracks ?? []);
  const activeTracks = getActiveTracksInFocusOrder(props.targetTracks);

  const trackSummaries: Partial<Record<DrumTrackName, TrackErrorSummary>> = {};
  let totalMissing = 0;
  let totalExtra = 0;
  let totalWrongVelocity = 0;

  for (const track of activeTracks) {
    const targetSteps = parseStepPattern(props.targetTracks[track] ?? EMPTY_STEP_PATTERN);
    const userSteps = parseStepPattern(userTracks[track] ?? EMPTY_STEP_PATTERN);

    if (lockedSet.has(track)) {
      trackSummaries[track] = {
        track,
        missingCount: 0,
        extraCount: 0,
        wrongVelocityCount: 0,
        badge: null,
        diffs: new Array<CellDiffState>(STEP_COUNT).fill(null),
      };
      continue;
    }

    const diffs: CellDiffState[] = [];
    let missingCount = 0;
    let extraCount = 0;
    let wrongVelocityCount = 0;

    for (let i = 0; i < STEP_COUNT; i += 1) {
      const diff = computeCellDiff(userSteps[i] ?? '.', targetSteps[i] ?? '.', judgeVelocity);
      diffs.push(diff);
      if (diff === 'missing') missingCount += 1;
      else if (diff === 'extra') extraCount += 1;
      else if (diff === 'wrong_velocity') wrongVelocityCount += 1;
    }

    const badge: '×' | '!' | null =
      missingCount > 0 || extraCount > 0
        ? '×'
        : wrongVelocityCount > 0
          ? '!'
          : null;

    totalMissing += missingCount;
    totalExtra += extraCount;
    totalWrongVelocity += wrongVelocityCount;

    trackSummaries[track] = {
      track,
      missingCount,
      extraCount,
      wrongVelocityCount,
      badge,
      diffs,
    };
  }

  const passed = totalMissing === 0 && totalExtra === 0 && totalWrongVelocity === 0;
  return {
    passed,
    ...(passed ? {} : { diagnosticTag: diagnoseSequencerFailure(userTracks, props, judge) }),
    tracks: trackSummaries,
    totalMissing,
    totalExtra,
    totalWrongVelocity,
  };
}

export function formatRetrySummary(
  result: SequencerGradeResult,
  focusedTrack: DrumTrackName,
  attemptsLeft: number,
): string {
  const focusSummary = result.tracks[focusedTrack];
  const focusHasError =
    focusSummary &&
    (focusSummary.missingCount > 0 ||
      focusSummary.extraCount > 0 ||
      focusSummary.wrongVelocityCount > 0);

  const summary = focusHasError
    ? focusSummary
    : Object.values(result.tracks).find(
        (entry) =>
          entry !== undefined &&
          (entry.missingCount > 0 || entry.extraCount > 0 || entry.wrongVelocityCount > 0),
      );

  const triesLabel = attemptsLeft === 1 ? '1 try left' : `${attemptsLeft} tries left`;

  if (!summary) {
    return `× check pattern (${triesLabel})`;
  }

  const parts: string[] = [];
  if (summary.missingCount > 0) parts.push(`${summary.missingCount} missing`);
  if (summary.extraCount > 0) parts.push(`${summary.extraCount} extra`);
  if (summary.wrongVelocityCount > 0) parts.push(`${summary.wrongVelocityCount} velocity`);

  const prefix = summary.missingCount > 0 || summary.extraCount > 0 ? '×' : '!';
  return `${prefix} ${parts.join(', ')} on ${TRACK_SHORT_LABELS[summary.track]} (${triesLabel})`;
}

export function editSequencerCell(
  state: SequencerState,
  track: DrumTrackName,
  stepIndex: number,
  nextToken: DrumVelocityChar,
): SequencerState {
  if (state.phase === 'passed' || state.phase === 'revealed') {
    return state;
  }

  const nextTracks = setTrackCellToken(state.userTracks, track, stepIndex, nextToken);
  const existingDiffs = state.diffsByTrack[track];
  if (!existingDiffs) {
    return {
      ...state,
      userTracks: nextTracks,
    };
  }

  const updatedDiffs = [...existingDiffs];
  updatedDiffs[stepIndex] = null;

  return {
    ...state,
    userTracks: nextTracks,
    diffsByTrack: {
      ...state.diffsByTrack,
      [track]: updatedDiffs,
    },
  };
}

export function clearSequencerTrack(
  state: SequencerState,
  track: DrumTrackName,
  lockedTracks: readonly DrumTrackName[] = [],
): SequencerState {
  if (state.phase === 'passed' || state.phase === 'revealed') {
    return state;
  }
  if (lockedTracks.includes(track) || state.userTracks[track] === undefined) {
    return state;
  }

  const nextTracks: DrumPattern = {
    ...state.userTracks,
    [track]: EMPTY_STEP_PATTERN,
  };
  const nextDiffs =
    state.diffsByTrack[track] !== undefined
      ? {
          ...state.diffsByTrack,
          [track]: new Array<CellDiffState>(STEP_COUNT).fill(null),
        }
      : state.diffsByTrack;
  const nextBadges =
    state.trackBadges[track] !== undefined
      ? {
          ...state.trackBadges,
          [track]: null,
        }
      : state.trackBadges;

  return {
    ...state,
    userTracks: nextTracks,
    diffsByTrack: nextDiffs,
    trackBadges: nextBadges,
  };
}

export function clearSequencerAll(
  state: SequencerState,
  lockedTracks: readonly DrumTrackName[] = [],
): SequencerState {
  if (state.phase === 'passed' || state.phase === 'revealed') {
    return state;
  }

  const lockedSet = new Set<DrumTrackName>(lockedTracks);
  const nextTracks: DrumPattern = { ...state.userTracks };
  const nextDiffs: Partial<Record<DrumTrackName, CellDiffState[]>> = { ...state.diffsByTrack };
  const nextBadges: Partial<Record<DrumTrackName, '×' | '!' | null>> = { ...state.trackBadges };
  let changed = false;
  let diffsChanged = false;
  let badgesChanged = false;

  for (const trackKey of Object.keys(state.userTracks)) {
    const track = trackKey as DrumTrackName;
    if (lockedSet.has(track) || state.userTracks[track] === undefined) {
      continue;
    }
    nextTracks[track] = EMPTY_STEP_PATTERN;
    changed = true;
    if (nextDiffs[track] !== undefined) {
      nextDiffs[track] = new Array<CellDiffState>(STEP_COUNT).fill(null);
      diffsChanged = true;
    }
    if (nextBadges[track] !== undefined) {
      nextBadges[track] = null;
      badgesChanged = true;
    }
  }

  if (!changed) {
    return state;
  }

  return {
    ...state,
    userTracks: nextTracks,
    diffsByTrack: diffsChanged ? nextDiffs : state.diffsByTrack,
    trackBadges: badgesChanged ? nextBadges : state.trackBadges,
  };
}

export function submitSequencerAttempt(
  state: SequencerState,
  props: StepSequencer16Props,
  judge: StepSequencer16Judge,
  focusedTrack: DrumTrackName,
): SequencerState {
  if (state.phase === 'passed' || state.phase === 'revealed') {
    return state;
  }

  const attempts = state.attempts + 1;
  const result = gradeSequencer(state.userTracks, props, judge);

  const diffsByTrack: Partial<Record<DrumTrackName, CellDiffState[]>> = {};
  const trackBadges: Partial<Record<DrumTrackName, '×' | '!' | null>> = {};

  for (const [trackKey, summary] of Object.entries(result.tracks)) {
    const track = trackKey as DrumTrackName;
    if (!summary) continue;
    diffsByTrack[track] = summary.diffs;
    trackBadges[track] = summary.badge;
  }

  if (result.passed) {
    return {
      ...state,
      phase: 'passed',
      attempts,
      diffsByTrack,
      trackBadges: {},
      lastDiagnosticTag: undefined,
      feedbackText: props.explanation,
    };
  }

  if (attempts >= MAX_ATTEMPTS) {
    const revealedTracks: DrumPattern = {};
    for (const track of getActiveTracksInFocusOrder(props.targetTracks)) {
      const raw = props.targetTracks[track];
      if (raw !== undefined) {
        revealedTracks[track] = formatStepPattern(parseStepPattern(raw));
      }
    }
    return {
      ...state,
      phase: 'revealed',
      attempts,
      userTracks: revealedTracks,
      diffsByTrack,
      trackBadges,
      lastDiagnosticTag: result.diagnosticTag,
      feedbackText: props.explanation,
    };
  }

  const left = Math.max(0, MAX_ATTEMPTS - attempts);
  return {
    ...state,
    phase: 'retry',
    attempts,
    diffsByTrack,
    trackBadges,
    lastDiagnosticTag: result.diagnosticTag,
    feedbackText: formatRetrySummary(result, focusedTrack, left),
  };
}

export function sequencerToBlockResult(state: SequencerState): BlockResult {
  if (state.phase === 'passed') {
    return {
      passed: true,
      attempts: state.attempts,
    };
  }
  return {
    passed: false,
    attempts: state.attempts,
    ...(state.lastDiagnosticTag ? { diagnosticTag: state.lastDiagnosticTag } : {}),
  };
}

export function computePopoverPosition(
  cellRect: { left: number; top: number; bottom: number; width: number },
  viewportWidth: number,
  rowIndex: number,
  popoverWidth = VELOCITY_POPOVER_WIDTH,
  popoverHeight = VELOCITY_POPOVER_HEIGHT,
): PopoverRect {
  const cellCenterX = cellRect.left + cellRect.width / 2;
  const maxLeft = Math.max(16, viewportWidth - popoverWidth - 16);
  const left = Math.max(16, Math.min(cellCenterX - popoverWidth / 2, maxLeft));
  const top = rowIndex === 0 ? cellRect.bottom + 8 : cellRect.top - popoverHeight - 8;
  return { left, top, width: popoverWidth };
}

export function patternsMatchNormalized(a: string, b: string): boolean {
  return normalizeStepPattern(a) === normalizeStepPattern(b);
}
