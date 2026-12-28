import { SWING_PRESET_VALUES } from '../../contract/index.ts';
import type {
  BlockResult,
  FeelMatcherJudge,
  FeelMatcherProps,
  SwingPresetId,
} from '../../contract/index.ts';
import { MAX_ATTEMPTS } from '../grading.ts';

export const MIN_ENGINE_BPM = 40;
export const MAX_ENGINE_BPM = 220;

export type FeelPhase = 'idle' | 'retry' | 'passed' | 'revealed';

export interface FeelGradeResult {
  passed: boolean;
  bpmPassed: boolean;
  swingPassed: boolean;
  diagnosticTag?: string;
}

export interface FeelState {
  phase: FeelPhase;
  attempts: number;
  bpm: number;
  swingPreset: SwingPresetId;
  bpmFailed: boolean;
  swingFailed: boolean;
  lastDiagnosticTag: string | undefined;
  feedbackText: string;
}

export function resolveBpmTolerance(props: Pick<FeelMatcherProps, 'targetBpm' | 'bpmTolerance'>): number {
  return props.bpmTolerance ?? Math.max(8, Math.round(props.targetBpm * 0.08));
}

export function resolveMinJndBpmTolerance(targetBpm: number): number {
  return Math.max(5, Math.round(targetBpm * 0.06));
}

export function clampFeelBpm(bpm: number): number {
  return Math.max(MIN_ENGINE_BPM, Math.min(MAX_ENGINE_BPM, Math.round(bpm)));
}

export function applyBpmDelta(currentBpm: number, delta: number): number {
  return clampFeelBpm(currentBpm + delta);
}

export function applyOctaveFlip(currentBpm: number, direction: 'half' | 'double'): number {
  const raw = direction === 'half' ? currentBpm / 2 : currentBpm * 2;
  return clampFeelBpm(raw);
}

export function createFeelState(props: FeelMatcherProps): FeelState {
  return {
    phase: 'idle',
    attempts: 0,
    bpm: props.initialBpm,
    swingPreset: props.initialSwingPreset,
    bpmFailed: false,
    swingFailed: false,
    lastDiagnosticTag: undefined,
    feedbackText: '',
  };
}

export function diagnoseFeelFailure(
  userBpm: number,
  userSwingPreset: SwingPresetId,
  props: FeelMatcherProps,
  judge: FeelMatcherJudge,
  bpmPassed: boolean,
  swingPassed: boolean,
): string | undefined {
  if (judge.includes('bpm') && !bpmPassed) {
    if (Math.abs(userBpm - props.targetBpm * 0.5) <= props.targetBpm * 0.15) {
      return 'tempo_half_time_octave';
    }
    if (Math.abs(userBpm - props.targetBpm * 2) <= props.targetBpm * 0.3) {
      return 'tempo_double_time_octave';
    }
    return userBpm < props.targetBpm ? 'tempo_too_slow' : 'tempo_too_fast';
  }

  if (judge.includes('swing') && !swingPassed) {
    if (userSwingPreset === 'straight' || props.targetSwingPreset === 'straight') {
      return 'straight_vs_swing_missed';
    }
    return 'swing_amount_mismatch';
  }

  return undefined;
}

export function gradeFeelMatcher(
  userBpm: number,
  userSwingPreset: SwingPresetId,
  props: FeelMatcherProps,
  judge: FeelMatcherJudge,
): FeelGradeResult {
  const tolerance = resolveBpmTolerance(props);
  const bpmPassed = !judge.includes('bpm') || Math.abs(userBpm - props.targetBpm) <= tolerance;
  const swingPassed = !judge.includes('swing') || userSwingPreset === props.targetSwingPreset;
  const passed = bpmPassed && swingPassed;

  if (passed) {
    return { passed: true, bpmPassed, swingPassed };
  }

  const diagnosticTag = diagnoseFeelFailure(
    userBpm,
    userSwingPreset,
    props,
    judge,
    bpmPassed,
    swingPassed,
  );
  return {
    passed: false,
    bpmPassed,
    swingPassed,
    ...(diagnosticTag ? { diagnosticTag } : {}),
  };
}

export function formatFeelRetryFeedback(
  diagnosticTag: string | undefined,
  userSwingPreset: SwingPresetId,
  targetSwingPreset: SwingPresetId,
  attemptsLeft: number,
): string {
  const triesLabel = attemptsLeft === 1 ? '1 try left' : `${attemptsLeft} tries left`;

  switch (diagnosticTag) {
    case 'tempo_half_time_octave':
      return `× feels half-time — try ×2 (${triesLabel})`;
    case 'tempo_double_time_octave':
      return `× feels double-time — try ÷2 (${triesLabel})`;
    case 'tempo_too_slow':
      return `× too slow — bump bpm up (${triesLabel})`;
    case 'tempo_too_fast':
      return `× too fast — drop bpm down (${triesLabel})`;
    case 'straight_vs_swing_missed':
      return userSwingPreset === 'straight'
        ? `× too straight — try swing (${triesLabel})`
        : `× too swung — try straight (${triesLabel})`;
    case 'swing_amount_mismatch':
      return SWING_PRESET_VALUES[userSwingPreset] < SWING_PRESET_VALUES[targetSwingPreset]
        ? `× swing too light (${triesLabel})`
        : `× swing too heavy (${triesLabel})`;
    default:
      return `× not locked yet (${triesLabel})`;
  }
}

export function submitFeelAttempt(
  state: FeelState,
  props: FeelMatcherProps,
  judge: FeelMatcherJudge,
): FeelState {
  if (state.phase === 'passed' || state.phase === 'revealed') {
    return state;
  }

  const attempts = state.attempts + 1;
  const result = gradeFeelMatcher(state.bpm, state.swingPreset, props, judge);

  if (result.passed) {
    return {
      ...state,
      phase: 'passed',
      attempts,
      bpmFailed: false,
      swingFailed: false,
      lastDiagnosticTag: undefined,
      feedbackText: props.explanation,
    };
  }

  if (attempts >= MAX_ATTEMPTS) {
    return {
      ...state,
      phase: 'revealed',
      attempts,
      bpm: props.targetBpm,
      swingPreset: props.targetSwingPreset,
      bpmFailed: !result.bpmPassed,
      swingFailed: !result.swingPassed,
      lastDiagnosticTag: result.diagnosticTag,
      feedbackText: props.explanation,
    };
  }

  const left = Math.max(0, MAX_ATTEMPTS - attempts);
  return {
    ...state,
    phase: 'retry',
    attempts,
    bpmFailed: !result.bpmPassed,
    swingFailed: !result.swingPassed,
    lastDiagnosticTag: result.diagnosticTag,
    feedbackText: formatFeelRetryFeedback(
      result.diagnosticTag,
      state.swingPreset,
      props.targetSwingPreset,
      left,
    ),
  };
}

export function feelToBlockResult(state: FeelState): BlockResult {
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
