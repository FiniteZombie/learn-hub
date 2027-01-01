import { STEP_COUNT, parseStepPattern } from '../contract/index.ts';
import type { DrumPattern, DrumTrackName, DrumVelocityChar } from '../contract/index.ts';
import { MAX_BPM, MIN_BPM, TRACK_TRIGGER_ORDER } from './types.ts';
import type { ActiveVelocityChar, VelocityParams } from './types.ts';

export const VELOCITY_PARAMS: Record<ActiveVelocityChar, VelocityParams> = {
  X: { gain: 1.0, decayScale: 1.15, filterScale: 1.25 },
  x: { gain: 0.62, decayScale: 1.0, filterScale: 1.0 },
  g: { gain: 0.28, decayScale: 0.58, filterScale: 0.42 },
};

export function clampBpm(bpm: number): number {
  if (!Number.isFinite(bpm)) {
    return 100;
  }
  return Math.max(MIN_BPM, Math.min(MAX_BPM, bpm));
}

export function clampSwing(swing: number): number {
  if (!Number.isFinite(swing)) {
    return 0;
  }
  return Math.max(0, Math.min(1, swing));
}

export function computeStepDurationSec(bpm: number): number {
  return 60 / clampBpm(bpm) / 4;
}

// Swing delays odd 0-based 16th steps (e and a) linearly from 50% (0) to 66.7% (1).
export function computeSwingOffsetSec(bpm: number, swing: number): number {
  return clampSwing(swing) * (computeStepDurationSec(bpm) / 3);
}

export function computeScheduledStepTime(
  baseTime: number,
  globalStep: number,
  bpm: number,
  swing: number,
): number {
  return globalStep % 2 === 1 ? baseTime + computeSwingOffsetSec(bpm, swing) : baseTime;
}

export function resolveStepPosition(
  globalStep: number,
  phraseBars: 1 | 2,
): { stepInPhrase: number; stepInBar: number; barIndex: 0 | 1 } {
  const phraseLen = phraseBars === 2 ? STEP_COUNT * 2 : STEP_COUNT;
  const stepInPhrase = ((globalStep % phraseLen) + phraseLen) % phraseLen;
  const barIndex: 0 | 1 = phraseBars === 2 && stepInPhrase >= STEP_COUNT ? 1 : 0;
  const stepInBar = stepInPhrase % STEP_COUNT;
  return { stepInPhrase, stepInBar, barIndex };
}

export function computeOneShotTotalSteps(options: {
  bars?: number;
  hasBar2: boolean;
  resolveDownbeat?: boolean;
}): number {
  const bars = Math.max(1, Math.min(4, Math.round(options.bars ?? 1)));
  if (options.hasBar2) {
    const phraseCycles = Math.max(1, Math.ceil(bars / 2));
    const baseSteps = phraseCycles * STEP_COUNT * 2;
    return options.resolveDownbeat === false ? baseSteps : baseSteps + 1;
  }
  return bars * STEP_COUNT;
}

export function createTanhCurve(drive: number, samples = 256): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(new ArrayBuffer(samples * Float32Array.BYTES_PER_ELEMENT));
  for (let i = 0; i < samples; i += 1) {
    const x = (i * 2) / (samples - 1) - 1;
    curve[i] = Math.tanh(drive * x);
  }
  return curve;
}

export type ParsedDrumPattern = Partial<Record<DrumTrackName, DrumVelocityChar[]>>;

export function parseDrumPattern(pattern: DrumPattern): ParsedDrumPattern {
  const parsed: ParsedDrumPattern = {};
  for (const track of TRACK_TRIGGER_ORDER) {
    const raw = pattern[track];
    if (raw !== undefined) {
      parsed[track] = parseStepPattern(raw);
    }
  }
  return parsed;
}
