import type { BlockResult } from '../contract/index.ts';

export const MAX_ATTEMPTS = 3;

export type GradePhase = 'idle' | 'retry' | 'passed' | 'revealed';

export interface GradeState<T extends string = string> {
  phase: GradePhase;
  attempts: number;
  selectedId: T | null;
  wrongIds: T[];
  lastDiagnosticTag: string | undefined;
}

export function createGradeState<T extends string = string>(): GradeState<T> {
  return {
    phase: 'idle',
    attempts: 0,
    selectedId: null,
    wrongIds: [],
    lastDiagnosticTag: undefined,
  };
}

export function isTerminalPhase(phase: GradePhase): boolean {
  return phase === 'passed' || phase === 'revealed';
}

export function selectOption<T extends string>(
  state: GradeState<T>,
  optionId: T,
): GradeState<T> {
  if (isTerminalPhase(state.phase)) {
    return state;
  }
  return {
    ...state,
    selectedId: optionId,
  };
}

export function submitChoice<T extends string>(
  state: GradeState<T>,
  correctId: T,
  diagnosticTag?: string,
): GradeState<T> {
  if (isTerminalPhase(state.phase) || state.selectedId === null) {
    return state;
  }

  const chosen = state.selectedId;
  const attempts = state.attempts + 1;

  if (chosen === correctId) {
    return {
      phase: 'passed',
      attempts,
      selectedId: chosen,
      wrongIds: state.wrongIds,
      lastDiagnosticTag: undefined,
    };
  }

  const wrongIds = state.wrongIds.includes(chosen)
    ? state.wrongIds
    : [...state.wrongIds, chosen];

  if (attempts >= MAX_ATTEMPTS) {
    return {
      phase: 'revealed',
      attempts,
      selectedId: chosen,
      wrongIds,
      lastDiagnosticTag: diagnosticTag,
    };
  }

  // Clear selection so the learner actively picks another answer on retry.
  return {
    phase: 'retry',
    attempts,
    selectedId: null,
    wrongIds,
    lastDiagnosticTag: diagnosticTag,
  };
}

export function attemptsRemaining(state: Pick<GradeState, 'attempts'>): number {
  return Math.max(0, MAX_ATTEMPTS - state.attempts);
}

export function toBlockResult(state: GradeState): BlockResult {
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

export function computeAbDiagnosticTag(focusTag?: string): string {
  return focusTag ? `missed_${focusTag}` : 'ab_mismatch';
}

export function shuffleOptionsList<T>(
  items: readonly T[],
  rng: () => number = Math.random,
): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const current = copy[i];
    const swap = copy[j];
    if (current !== undefined && swap !== undefined) {
      copy[i] = swap;
      copy[j] = current;
    }
  }
  return copy;
}
