import {
  CALIBRATION_CLICK_INTERVAL_SEC,
  MAX_AUDIO_LATENCY_MS,
  MIN_AUDIO_LATENCY_MS,
  TAP_CALIBRATION_MAX_SAMPLES,
  TAP_CALIBRATION_MIN_TAPS,
} from './types.ts';
import type {
  AudioContextLike,
  AudioLatencyConfig,
  AudioLatencyStatus,
  AutoLatencyEstimate,
  CalibrationBlinkSnapshot,
  CalibrationClickSchedule,
  TapCalibrationOptions,
  TapCalibrationResult,
} from './types.ts';

export const EMPTY_AUTO_LATENCY_ESTIMATE: AutoLatencyEstimate = {
  baseLatencyMs: 0,
  outputLatencyMs: 0,
  autoLatencyMs: 0,
  autoLatencySupported: false,
  outputLatencySupported: false,
};

export function clampAudioLatencyMs(ms: number): number {
  if (!Number.isFinite(ms)) {
    return MIN_AUDIO_LATENCY_MS;
  }
  return Math.min(MAX_AUDIO_LATENCY_MS, Math.max(MIN_AUDIO_LATENCY_MS, Math.round(ms)));
}

function sanitizePositiveSec(value: number | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
}

export function estimateContextAutoLatency(
  ctx: Pick<AudioContextLike, 'baseLatency' | 'outputLatency'> | null | undefined,
): AutoLatencyEstimate {
  if (!ctx) {
    return EMPTY_AUTO_LATENCY_ESTIMATE;
  }
  const baseSec = sanitizePositiveSec(ctx.baseLatency);
  const outputSec = sanitizePositiveSec(ctx.outputLatency);
  const baseLatencyMs = Math.round(baseSec * 1000);
  const outputLatencyMs = Math.round(outputSec * 1000);
  const autoLatencyMs = clampAudioLatencyMs(Math.round((baseSec + outputSec) * 1000));
  return {
    baseLatencyMs,
    outputLatencyMs,
    autoLatencyMs,
    autoLatencySupported: autoLatencyMs > 0,
    outputLatencySupported: outputLatencyMs > 0,
  };
}

export function computeAudioLatencyStatus(
  config: AudioLatencyConfig,
  estimate: AutoLatencyEstimate,
): AudioLatencyStatus {
  const manualAudioLatencyMs = clampAudioLatencyMs(config.manualLatencyMs);
  const effectiveLatencyMs =
    config.mode === 'manual' ? manualAudioLatencyMs : estimate.autoLatencyMs;
  return {
    audioLatencyMode: config.mode,
    manualAudioLatencyMs,
    baseLatencyMs: estimate.baseLatencyMs,
    outputLatencyMs: estimate.outputLatencyMs,
    autoLatencyMs: estimate.autoLatencyMs,
    autoLatencySupported: estimate.autoLatencySupported,
    outputLatencySupported: estimate.outputLatencySupported,
    effectiveLatencyMs,
    effectiveLatencySec: effectiveLatencyMs / 1000,
  };
}

function computeMedian(sortedAsc: readonly number[]): number {
  const n = sortedAsc.length;
  if (n === 0) {
    return 0;
  }
  const mid = Math.floor(n / 2);
  if (n % 2 === 1) {
    return sortedAsc[mid]!;
  }
  return (sortedAsc[mid - 1]! + sortedAsc[mid]!) / 2;
}

function inferIntervalSec(beatTimesSec: readonly number[], explicitIntervalSec?: number): number {
  if (
    explicitIntervalSec !== undefined &&
    Number.isFinite(explicitIntervalSec) &&
    explicitIntervalSec > 0
  ) {
    return explicitIntervalSec;
  }
  if (beatTimesSec.length >= 2) {
    const diffs: number[] = [];
    for (let i = 1; i < beatTimesSec.length; i += 1) {
      const diff = beatTimesSec[i]! - beatTimesSec[i - 1]!;
      if (Number.isFinite(diff) && diff > 0.05) {
        diffs.push(diff);
      }
    }
    if (diffs.length > 0) {
      diffs.sort((a, b) => a - b);
      return computeMedian(diffs);
    }
  }
  return CALIBRATION_CLICK_INTERVAL_SEC;
}

// Asymmetric periodic beat window [-anticipation, interval - anticipation) lets wired anticipation
// (~-150ms) and heavy Bluetooth output lag (+150..+450ms at 600ms period) resolve without wrap flips.
export function matchTapToBeatOffsetMs(
  tapTimeSec: number,
  beatTimesSec: readonly number[],
  intervalSec?: number,
): number | null {
  if (!Number.isFinite(tapTimeSec) || beatTimesSec.length === 0) {
    return null;
  }

  const periodSec = inferIntervalSec(beatTimesSec, intervalSec);
  const anticipationSec = Math.min(0.15, periodSec * 0.25);
  const maxPositiveSec = periodSec - anticipationSec;

  const candidates: number[] = [];
  for (const beat of beatTimesSec) {
    if (Number.isFinite(beat)) {
      candidates.push(beat);
    }
  }
  if (candidates.length === 0) {
    return null;
  }
  candidates.sort((a, b) => a - b);

  // Project one beat ahead so early anticipation taps arriving just before the lookahead horizon still match.
  const lastBeat = candidates[candidates.length - 1]!;
  if (tapTimeSec >= lastBeat + maxPositiveSec) {
    candidates.push(lastBeat + periodSec);
  }

  let matchedDeltaSec: number | null = null;
  for (const beatTime of candidates) {
    const deltaSec = tapTimeSec - beatTime;
    if (deltaSec >= -anticipationSec && deltaSec < maxPositiveSec) {
      matchedDeltaSec = deltaSec;
      break;
    }
  }

  if (matchedDeltaSec === null) {
    return null;
  }
  return matchedDeltaSec * 1000;
}

export function computeTapCalibration(
  tapTimesSec: readonly number[],
  beatTimesSec: readonly number[],
  options: TapCalibrationOptions = {},
): TapCalibrationResult {
  const minTapsRequired = Math.max(1, Math.round(options.minTapsRequired ?? TAP_CALIBRATION_MIN_TAPS));
  const maxSamples = Math.max(minTapsRequired, Math.round(options.maxSamples ?? TAP_CALIBRATION_MAX_SAMPLES));
  const outlierFloorMs = Math.max(10, options.outlierFloorMs ?? 45);
  const outlierMadMultiplier = Math.max(1, options.outlierMadMultiplier ?? 2.5);
  const periodSec = inferIntervalSec(beatTimesSec, options.intervalSec);

  const matchedOffsets: number[] = [];
  for (const tapTime of tapTimesSec) {
    const offsetMs = matchTapToBeatOffsetMs(tapTime, beatTimesSec, periodSec);
    if (offsetMs !== null) {
      matchedOffsets.push(offsetMs);
    }
  }

  const recentOffsets =
    matchedOffsets.length > maxSamples
      ? matchedOffsets.slice(matchedOffsets.length - maxSamples)
      : matchedOffsets;

  if (recentOffsets.length === 0) {
    return {
      sampleCount: 0,
      usedSampleCount: 0,
      discardedOutlierCount: 0,
      rawOffsetsMs: [],
      usedOffsetsMs: [],
      estimatedLatencyMs: null,
      ready: false,
      minTapsRequired,
    };
  }

  const sorted = [...recentOffsets].sort((a, b) => a - b);
  const median = computeMedian(sorted);

  let usedOffsets: number[];
  if (recentOffsets.length >= 4) {
    const absDevs = sorted.map((value) => Math.abs(value - median)).sort((a, b) => a - b);
    const mad = computeMedian(absDevs);
    const threshold = Math.max(outlierFloorMs, outlierMadMultiplier * mad);
    const filtered = recentOffsets.filter((value) => Math.abs(value - median) <= threshold);
    usedOffsets = filtered.length > 0 ? filtered : [median];
  } else {
    usedOffsets = [...recentOffsets];
  }

  const meanUsed = usedOffsets.reduce((sum, value) => sum + value, 0) / usedOffsets.length;
  const estimatedLatencyMs = clampAudioLatencyMs(meanUsed);

  return {
    sampleCount: recentOffsets.length,
    usedSampleCount: usedOffsets.length,
    discardedOutlierCount: recentOffsets.length - usedOffsets.length,
    rawOffsetsMs: recentOffsets.map((value) => Math.round(value)),
    usedOffsetsMs: usedOffsets.map((value) => Math.round(value)),
    estimatedLatencyMs,
    ready: usedOffsets.length >= minTapsRequired,
    minTapsRequired,
  };
}

export function computeCalibrationBlinkSnapshot(
  schedule: CalibrationClickSchedule,
  visualAudioTimeSec: number | null,
  pulseDurationSec = 0.11,
): CalibrationBlinkSnapshot {
  if (
    !schedule.active ||
    visualAudioTimeSec === null ||
    !Number.isFinite(visualAudioTimeSec) ||
    schedule.beats.length === 0
  ) {
    return {
      isLit: false,
      intensity: 0,
      beatIndex: null,
      isAccent: false,
    };
  }

  const safePulseSec = Math.max(0.02, pulseDurationSec);
  let latestDueBeat: (typeof schedule.beats)[number] | null = null;
  for (let i = schedule.beats.length - 1; i >= 0; i -= 1) {
    const beat = schedule.beats[i]!;
    if (beat.time <= visualAudioTimeSec) {
      latestDueBeat = beat;
      break;
    }
  }

  if (!latestDueBeat) {
    return {
      isLit: false,
      intensity: 0,
      beatIndex: null,
      isAccent: false,
    };
  }

  const elapsedSec = visualAudioTimeSec - latestDueBeat.time;
  if (elapsedSec < 0 || elapsedSec >= safePulseSec) {
    return {
      isLit: false,
      intensity: 0,
      beatIndex: latestDueBeat.beatIndex,
      isAccent: latestDueBeat.isAccent,
    };
  }

  return {
    isLit: true,
    intensity: Number(Math.max(0, 1 - elapsedSec / safePulseSec).toFixed(3)),
    beatIndex: latestDueBeat.beatIndex,
    isAccent: latestDueBeat.isAccent,
  };
}
