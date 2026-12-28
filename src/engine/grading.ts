import { STEP_COUNT, parseStepPattern } from '../contract/index.ts';
import type {
  DrumPattern,
  DrumTrackName,
  DrumVelocityChar,
  FeelMatcherJudge,
  StepSequencer16Judge,
  SwingPresetId,
} from '../contract/index.ts';

export type SequencerCellDiffStatus = 'correct' | 'missing' | 'extra' | 'velocity';

export interface SequencerCellDiff {
  track: DrumTrackName;
  step: number;
  status: SequencerCellDiffStatus;
  userToken: DrumVelocityChar;
  targetToken: DrumVelocityChar;
}

export interface SequencerGradeInput {
  userTracks: DrumPattern;
  targetTracks: DrumPattern;
  lockedTracks?: readonly DrumTrackName[];
  judge: StepSequencer16Judge;
}

export interface SequencerGradeResult {
  passed: boolean;
  missingCount: number;
  extraCount: number;
  velocityMismatchCount: number;
  cellDiffs: SequencerCellDiff[];
  diagnosticTag?: string;
}

export interface FeelMatcherGradeInput {
  userBpm: number;
  targetBpm: number;
  bpmTolerance?: number;
  userSwingPreset: SwingPresetId;
  targetSwingPreset: SwingPresetId;
  judge: FeelMatcherJudge;
}

export interface FeelMatcherGradeResult {
  passed: boolean;
  bpmPassed: boolean;
  swingPassed: boolean;
  resolvedBpmTolerance: number;
  diagnosticTag?: string;
}

const SYNCOPATED_KICK_STEPS = [6, 7, 10, 15] as const;
const DOWNBEAT_STEPS = [0, 4, 8, 12] as const;

function isHit(token: DrumVelocityChar): boolean {
  return token !== '.';
}

function getSteps(pattern: DrumPattern, track: DrumTrackName): DrumVelocityChar[] {
  const raw = pattern[track];
  if (raw === undefined) {
    return Array.from({ length: STEP_COUNT }, (): DrumVelocityChar => '.');
  }
  return parseStepPattern(raw);
}

function hasBackbeatOn1And3(
  editableTracks: DrumTrackName[],
  userTracks: DrumPattern,
  targetTracks: DrumPattern,
): boolean {
  if (!editableTracks.includes('snare')) {
    return false;
  }
  const target = getSteps(targetTracks, 'snare');
  const user = getSteps(userTracks, 'snare');
  const targetIsBackbeat =
    isHit(target[4]!) && isHit(target[12]!) && !isHit(target[0]!) && !isHit(target[8]!);
  return targetIsBackbeat && isHit(user[0]!) && isHit(user[8]!);
}

function hasGhostAsFullHit(
  editableTracks: DrumTrackName[],
  userTracks: DrumPattern,
  targetTracks: DrumPattern,
): boolean {
  for (const track of editableTracks) {
    const target = getSteps(targetTracks, track);
    const user = getSteps(userTracks, track);
    for (let i = 0; i < STEP_COUNT; i += 1) {
      if (target[i] === 'g' && (user[i] === 'X' || user[i] === 'x')) {
        return true;
      }
    }
  }
  return false;
}

function hasFlatAccentHierarchy(
  editableTracks: DrumTrackName[],
  userTracks: DrumPattern,
  targetTracks: DrumPattern,
): boolean {
  for (const track of editableTracks) {
    const target = getSteps(targetTracks, track);
    const user = getSteps(userTracks, track);
    let targetHasAccent = false;
    let targetHasNonAccent = false;
    const userVelocities = new Set<DrumVelocityChar>();
    for (let i = 0; i < STEP_COUNT; i += 1) {
      const t = target[i]!;
      const u = user[i]!;
      if (isHit(t)) {
        if (t === 'X') {
          targetHasAccent = true;
        } else {
          targetHasNonAccent = true;
        }
      }
      if (isHit(u)) {
        userVelocities.add(u);
      }
    }
    if (targetHasAccent && targetHasNonAccent && userVelocities.size === 1) {
      return true;
    }
  }
  return false;
}

function hasOpenHatUnchokedBleed(
  editableTracks: DrumTrackName[],
  userTracks: DrumPattern,
  targetTracks: DrumPattern,
): boolean {
  if (!editableTracks.includes('hat') || targetTracks.open_hat === undefined) {
    return false;
  }
  const targetOpen = getSteps(targetTracks, 'open_hat');
  const targetHat = getSteps(targetTracks, 'hat');
  const userHat = getSteps(userTracks, 'hat');
  for (let i = 0; i < STEP_COUNT; i += 1) {
    if (!isHit(targetOpen[i]!)) {
      continue;
    }
    // Check nearest closing hat within 1-2 steps (wrapping step 15 -> 0).
    for (const offset of [1, 2]) {
      const closeIdx = (i + offset) % STEP_COUNT;
      if (isHit(targetHat[closeIdx]!)) {
        if (!isHit(userHat[closeIdx]!)) {
          return true;
        }
        break;
      }
    }
  }
  return false;
}

function isCyclicAdjacent(a: number, b: number): boolean {
  const diff = Math.abs(a - b);
  return diff === 1 || diff === STEP_COUNT - 1;
}

function canMatchAdjacent(missing: number[], extra: number[]): boolean {
  const used = new Array<boolean>(extra.length).fill(false);
  const assign = (mi: number): boolean => {
    if (mi === missing.length) {
      return true;
    }
    const targetIdx = missing[mi]!;
    for (let ei = 0; ei < extra.length; ei += 1) {
      if (!used[ei] && isCyclicAdjacent(targetIdx, extra[ei]!)) {
        used[ei] = true;
        if (assign(mi + 1)) {
          return true;
        }
        used[ei] = false;
      }
    }
    return false;
  };
  return assign(0);
}

function hasShiftOffByOne(
  editableTracks: DrumTrackName[],
  userTracks: DrumPattern,
  targetTracks: DrumPattern,
): boolean {
  for (const track of editableTracks) {
    const target = getSteps(targetTracks, track);
    const user = getSteps(userTracks, track);
    const targetHits = new Set<number>();
    const userHits: number[] = [];
    const missing: number[] = [];
    const extra: number[] = [];
    for (let i = 0; i < STEP_COUNT; i += 1) {
      const tHit = isHit(target[i]!);
      const uHit = isHit(user[i]!);
      if (tHit) {
        targetHits.add(i);
      }
      if (uHit) {
        userHits.push(i);
      }
      if (tHit && !uHit) {
        missing.push(i);
      } else if (!tHit && uHit) {
        extra.push(i);
      }
    }
    if (targetHits.size === 0 || targetHits.size !== userHits.length || missing.length === 0) {
      continue;
    }
    const uniformShiftPlusOne = userHits.every((u) => targetHits.has((u + STEP_COUNT - 1) % STEP_COUNT));
    const uniformShiftMinusOne = userHits.every((u) => targetHits.has((u + 1) % STEP_COUNT));
    if (
      uniformShiftPlusOne ||
      uniformShiftMinusOne ||
      (missing.length === extra.length && canMatchAdjacent(missing, extra))
    ) {
      return true;
    }
  }
  return false;
}

function hasSyncopatedKickPulledToDownbeat(
  editableTracks: DrumTrackName[],
  userTracks: DrumPattern,
  targetTracks: DrumPattern,
): boolean {
  if (!editableTracks.includes('kick')) {
    return false;
  }
  const target = getSteps(targetTracks, 'kick');
  const user = getSteps(userTracks, 'kick');
  const missedOffbeat = SYNCOPATED_KICK_STEPS.some(
    (step) => isHit(target[step]!) && !isHit(user[step]!),
  );
  const addedDownbeat = DOWNBEAT_STEPS.some(
    (step) => !isHit(target[step]!) && isHit(user[step]!),
  );
  return missedOffbeat && addedDownbeat;
}

export function gradeSequencerPattern({
  userTracks,
  targetTracks,
  lockedTracks = [],
  judge,
}: SequencerGradeInput): SequencerGradeResult {
  const lockedSet = new Set<DrumTrackName>(lockedTracks);
  const judgeVelocity = judge.includes('velocity');
  const editableTracks = (Object.keys(targetTracks) as DrumTrackName[]).filter(
    (track) => targetTracks[track] !== undefined && !lockedSet.has(track),
  );

  let missingCount = 0;
  let extraCount = 0;
  let velocityMismatchCount = 0;
  const cellDiffs: SequencerCellDiff[] = [];

  for (const track of editableTracks) {
    const targetSteps = getSteps(targetTracks, track);
    const userSteps = getSteps(userTracks, track);
    for (let step = 0; step < STEP_COUNT; step += 1) {
      const targetToken = targetSteps[step]!;
      const userToken = userSteps[step]!;
      const targetHit = isHit(targetToken);
      const userHit = isHit(userToken);

      let status: SequencerCellDiffStatus = 'correct';
      if (!userHit && targetHit) {
        status = 'missing';
        missingCount += 1;
      } else if (userHit && !targetHit) {
        status = 'extra';
        extraCount += 1;
      } else if (userHit && targetHit && judgeVelocity && userToken !== targetToken) {
        status = 'velocity';
        velocityMismatchCount += 1;
      }

      cellDiffs.push({
        track,
        step,
        status,
        userToken,
        targetToken,
      });
    }
  }

  const hitsMatched = missingCount === 0 && extraCount === 0;
  const passed = judgeVelocity ? hitsMatched && velocityMismatchCount === 0 : hitsMatched;

  if (passed) {
    return {
      passed: true,
      missingCount,
      extraCount,
      velocityMismatchCount,
      cellDiffs,
    };
  }

  let diagnosticTag: string;
  if (hasBackbeatOn1And3(editableTracks, userTracks, targetTracks)) {
    diagnosticTag = 'backbeat_on_1_and_3';
  } else if (judgeVelocity && hasGhostAsFullHit(editableTracks, userTracks, targetTracks)) {
    diagnosticTag = 'ghost_as_full_hit';
  } else if (
    judgeVelocity &&
    hitsMatched &&
    hasFlatAccentHierarchy(editableTracks, userTracks, targetTracks)
  ) {
    diagnosticTag = 'accent_hierarchy_flat';
  } else if (hasOpenHatUnchokedBleed(editableTracks, userTracks, targetTracks)) {
    diagnosticTag = 'open_hat_unchoked_bleed';
  } else if (hasShiftOffByOne(editableTracks, userTracks, targetTracks)) {
    diagnosticTag = 'shift_off_by_one_16th';
  } else if (hasSyncopatedKickPulledToDownbeat(editableTracks, userTracks, targetTracks)) {
    diagnosticTag = 'syncopated_kick_pulled_to_downbeat';
  } else if (hitsMatched && velocityMismatchCount > 0) {
    diagnosticTag = 'sequencer_velocity_mismatch';
  } else {
    diagnosticTag = 'sequencer_hit_mismatch';
  }

  return {
    passed: false,
    missingCount,
    extraCount,
    velocityMismatchCount,
    cellDiffs,
    diagnosticTag,
  };
}

export function gradeFeelMatcher({
  userBpm,
  targetBpm,
  bpmTolerance,
  userSwingPreset,
  targetSwingPreset,
  judge,
}: FeelMatcherGradeInput): FeelMatcherGradeResult {
  const resolvedBpmTolerance = bpmTolerance ?? Math.max(8, Math.round(targetBpm * 0.08));
  const judgeBpm = judge.includes('bpm');
  const judgeSwing = judge.includes('swing');

  const bpmPassed = !judgeBpm || Math.abs(userBpm - targetBpm) <= resolvedBpmTolerance;
  const swingPassed = !judgeSwing || userSwingPreset === targetSwingPreset;
  const passed = bpmPassed && swingPassed;

  if (passed) {
    return {
      passed: true,
      bpmPassed,
      swingPassed,
      resolvedBpmTolerance,
    };
  }

  let diagnosticTag: string;
  if (!bpmPassed && Math.abs(userBpm - targetBpm * 0.5) <= targetBpm * 0.15) {
    diagnosticTag = 'tempo_half_time_octave';
  } else if (!bpmPassed && Math.abs(userBpm - targetBpm * 2) <= targetBpm * 0.3) {
    diagnosticTag = 'tempo_double_time_octave';
  } else if (!bpmPassed && userBpm < targetBpm) {
    diagnosticTag = 'tempo_too_slow';
  } else if (!bpmPassed && userBpm > targetBpm) {
    diagnosticTag = 'tempo_too_fast';
  } else if (
    !swingPassed &&
    (userSwingPreset === 'straight') !== (targetSwingPreset === 'straight')
  ) {
    diagnosticTag = 'straight_vs_swing_missed';
  } else {
    diagnosticTag = 'swing_amount_mismatch';
  }

  return {
    passed: false,
    bpmPassed,
    swingPassed,
    resolvedBpmTolerance,
    diagnosticTag,
  };
}
