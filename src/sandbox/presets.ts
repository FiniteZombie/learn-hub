import { StepPatternSchema, parseStepPattern } from '../contract/index.ts';
import type { DrumPattern, DrumTrackName, DrumVelocityChar } from '../contract/index.ts';
import { EMPTY_STEP_PATTERN } from '../blocks/patternModel.ts';

export const SANDBOX_VOICES: readonly DrumTrackName[] = [
  'kick',
  'snare',
  'hat',
  'open_hat',
  'clap',
  'rim',
  'tom',
];

export const SANDBOX_MIN_BPM = 60;
export const SANDBOX_MAX_BPM = 180;
export const SANDBOX_STORAGE_KEY = 'learn-hub:sandbox-state:v1';

export const SANDBOX_SWING_PRESETS: ReadonlyArray<{ label: string; value: number; pct: number }> = [
  { label: '0%', value: 0, pct: 0 },
  { label: '35%', value: 0.35, pct: 35 },
  { label: '55%', value: 0.55, pct: 55 },
  { label: '75%', value: 0.75, pct: 75 },
  { label: '95%', value: 0.95, pct: 95 },
];

export type SandboxBrushVelocity = Exclude<DrumVelocityChar, '.'>;
export type SandboxPatterns = Record<DrumTrackName, string>;

export interface SandboxPreset {
  id: string;
  label: string;
  description: string;
  bpm: number;
  swing: number;
  bars: 1 | 2;
  bar1: Partial<Record<DrumTrackName, string>>;
  bar2?: Partial<Record<DrumTrackName, string>>;
}

export interface SandboxState {
  presetId: string;
  bpm: number;
  swing: number;
  bars: 1 | 2;
  activeBar: 0 | 1;
  focusedTrack: DrumTrackName;
  brush: SandboxBrushVelocity;
  mutedTracks: Partial<Record<DrumTrackName, boolean>>;
  bar1: SandboxPatterns;
  bar2: SandboxPatterns;
}

export const SANDBOX_PRESETS: readonly SandboxPreset[] = [
  {
    id: 'blank',
    label: 'blank',
    description: 'empty 7-voice canvas',
    bpm: 110,
    swing: 0,
    bars: 1,
    bar1: {},
  },
  {
    id: 'basic-rock',
    label: 'basic rock',
    description: 'backbeat groove with bar 2 tom fill',
    bpm: 112,
    swing: 0,
    bars: 2,
    bar1: {
      kick: 'X...|....|X.x.|....',
      snare: '....|X...|....|X...',
      hat: 'x.x.|x.x.|x.x.|x.x.',
      open_hat: '....|....|....|..x.',
    },
    bar2: {
      kick: 'X...|....|X.x.|....',
      snare: '....|X...|....|X...',
      hat: 'x.x.|x.x.|x.x.|....',
      tom: '....|....|....|x.xX',
    },
  },
  {
    id: 'boom-bap',
    label: 'boom-bap',
    description: 'swung head-nodder with ghost snares',
    bpm: 90,
    swing: 0.55,
    bars: 2,
    bar1: {
      kick: 'X...|.x..|..x.|....',
      snare: '....|X..g|....|X..g',
      hat: 'x.x.|x.x.|x.x.|x.x.',
      open_hat: '....|....|..x.|....',
      rim: '....|....|....|.g..',
    },
    bar2: {
      kick: 'X...|...x|..X.|....',
      snare: '....|X..g|....|X.g.',
      hat: 'x.x.|x.x.|x.x.|x.x.',
      clap: '....|....|....|X...',
      rim: '..g.|....|....|....',
    },
  },
  {
    id: 'd-beat',
    label: 'd-beat',
    description: 'fast punk drive with choked open hat',
    bpm: 168,
    swing: 0,
    bars: 1,
    bar1: {
      kick: 'X..x|.x..|X..x|.x..',
      snare: '..X.|..X.|..X.|..X.',
      hat: '..x.|x.x.|..x.|x.x.',
      open_hat: 'X...|....|X...|....',
    },
  },
  {
    id: 'tresillo',
    label: 'tresillo',
    description: '3-3-2 pulse with rim and tom accents',
    bpm: 104,
    swing: 0,
    bars: 1,
    bar1: {
      kick: 'X...|..x.|....|x...',
      rim: 'X...|..X.|....|X...',
      clap: '....|X...|....|X...',
      hat: 'x.x.|x.x.|x.x.|x.x.',
      tom: '....|....|..x.|..g.',
    },
  },
  {
    id: 'cumbia',
    label: 'cumbia',
    description: 'offbeat kick, guira hat, and tumbao tom',
    bpm: 96,
    swing: 0,
    bars: 1,
    bar1: {
      kick: 'X...|..x.|X...|..x.',
      clap: '....|X...|....|X...',
      hat: 'x.xx|x.xx|x.xx|x.xx',
      rim: '....|x...|....|x...',
      tom: '....|...x|..x.|...x',
    },
  },
];

export function createEmptyPatterns(): SandboxPatterns {
  return {
    kick: EMPTY_STEP_PATTERN,
    snare: EMPTY_STEP_PATTERN,
    hat: EMPTY_STEP_PATTERN,
    open_hat: EMPTY_STEP_PATTERN,
    clap: EMPTY_STEP_PATTERN,
    rim: EMPTY_STEP_PATTERN,
    tom: EMPTY_STEP_PATTERN,
  };
}

export function expandPattern(partial: Partial<Record<DrumTrackName, string>>): SandboxPatterns {
  const expanded = createEmptyPatterns();
  for (const voice of SANDBOX_VOICES) {
    const raw = partial[voice];
    if (raw !== undefined && StepPatternSchema.safeParse(raw).success) {
      expanded[voice] = raw;
    }
  }
  return expanded;
}

export function getPresetById(presetId: string): SandboxPreset {
  return SANDBOX_PRESETS.find((preset) => preset.id === presetId) ?? SANDBOX_PRESETS[0]!;
}

export function createStateFromPreset(presetId: string): SandboxState {
  const preset = getPresetById(presetId);
  const bar1 = expandPattern(preset.bar1);
  const bar2 = preset.bar2 ? expandPattern(preset.bar2) : { ...bar1 };
  return {
    presetId: preset.id,
    bpm: clampSandboxBpm(preset.bpm),
    swing: clampSandboxSwing(preset.swing),
    bars: preset.bars,
    activeBar: 0,
    focusedTrack: 'kick',
    brush: 'x',
    mutedTracks: {},
    bar1,
    bar2,
  };
}

export function clampSandboxBpm(bpm: number): number {
  if (!Number.isFinite(bpm)) {
    return 110;
  }
  return Math.max(SANDBOX_MIN_BPM, Math.min(SANDBOX_MAX_BPM, Math.round(bpm)));
}

export function clampSandboxSwing(swing: number): number {
  if (!Number.isFinite(swing)) {
    return 0;
  }
  return Math.max(0, Math.min(1, swing));
}

export function hasTrackHits(pattern: string): boolean {
  return parseStepPattern(pattern).some((token) => token !== '.');
}

export function buildPlayablePattern(
  patterns: SandboxPatterns,
  mutedTracks: Partial<Record<DrumTrackName, boolean>>,
): DrumPattern {
  const result: Record<string, string> = {};
  for (const voice of SANDBOX_VOICES) {
    if (mutedTracks[voice]) {
      continue;
    }
    const raw = patterns[voice];
    if (hasTrackHits(raw)) {
      result[voice] = raw;
    }
  }
  // Keep at least one valid empty track key so DrumPattern stays well-formed when all voices are muted.
  if (Object.keys(result).length === 0) {
    return { kick: EMPTY_STEP_PATTERN };
  }
  return result as DrumPattern;
}

export function copyBar1ToBar2(state: SandboxState): SandboxState {
  return {
    ...state,
    bar2: { ...state.bar1 },
  };
}

export function clearTrackInBar(
  state: SandboxState,
  track: DrumTrackName,
  barIndex: 0 | 1,
): SandboxState {
  if (barIndex === 1) {
    return {
      ...state,
      bar2: {
        ...state.bar2,
        [track]: EMPTY_STEP_PATTERN,
      },
    };
  }
  return {
    ...state,
    bar1: {
      ...state.bar1,
      [track]: EMPTY_STEP_PATTERN,
    },
  };
}

export function clearAllInBar(state: SandboxState, barIndex: 0 | 1): SandboxState {
  if (barIndex === 1) {
    return {
      ...state,
      bar2: createEmptyPatterns(),
    };
  }
  return {
    ...state,
    bar1: createEmptyPatterns(),
  };
}

export function computeTapTempoBpm(
  tapTimestampsMs: readonly number[],
  maxGapMs = 2500,
): number | null {
  if (tapTimestampsMs.length < 2) {
    return null;
  }

  // Keep only the contiguous trailing cluster separated by <= maxGapMs so pauses reset tempo cleanly.
  const cluster: number[] = [tapTimestampsMs[tapTimestampsMs.length - 1]!];
  for (let i = tapTimestampsMs.length - 2; i >= 0; i -= 1) {
    const curr = tapTimestampsMs[i + 1]!;
    const prev = tapTimestampsMs[i]!;
    const gap = curr - prev;
    if (gap <= 0 || gap > maxGapMs) {
      break;
    }
    cluster.push(prev);
    if (cluster.length >= 6) {
      break;
    }
  }

  if (cluster.length < 2) {
    return null;
  }

  const totalSpanMs = cluster[0]! - cluster[cluster.length - 1]!;
  const avgIntervalMs = totalSpanMs / (cluster.length - 1);
  if (avgIntervalMs <= 0) {
    return null;
  }
  return clampSandboxBpm(60000 / avgIntervalMs);
}

function isVoiceName(value: unknown): value is DrumTrackName {
  return typeof value === 'string' && SANDBOX_VOICES.includes(value as DrumTrackName);
}

function isBrushVelocity(value: unknown): value is SandboxBrushVelocity {
  return value === 'X' || value === 'x' || value === 'g';
}

function sanitizePatterns(raw: unknown, fallback: SandboxPatterns): SandboxPatterns {
  if (!raw || typeof raw !== 'object') {
    return { ...fallback };
  }
  const source = raw as Record<string, unknown>;
  const result = { ...fallback };
  for (const voice of SANDBOX_VOICES) {
    const candidate = source[voice];
    if (typeof candidate === 'string' && StepPatternSchema.safeParse(candidate).success) {
      result[voice] = candidate;
    }
  }
  return result;
}

function sanitizeMutedTracks(raw: unknown): Partial<Record<DrumTrackName, boolean>> {
  if (!raw || typeof raw !== 'object') {
    return {};
  }
  const source = raw as Record<string, unknown>;
  const result: Partial<Record<DrumTrackName, boolean>> = {};
  for (const voice of SANDBOX_VOICES) {
    if (source[voice] === true) {
      result[voice] = true;
    }
  }
  return result;
}

export function serializeSandboxState(state: SandboxState): string {
  return JSON.stringify(state);
}

export function deserializeSandboxState(raw: string | null): SandboxState {
  const fallback = createStateFromPreset('basic-rock');
  if (!raw) {
    return fallback;
  }
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') {
      return fallback;
    }
    const presetId =
      typeof parsed.presetId === 'string' &&
      SANDBOX_PRESETS.some((preset) => preset.id === parsed.presetId)
        ? parsed.presetId
        : 'blank';
    const bars: 1 | 2 = parsed.bars === 2 ? 2 : 1;
    const activeBar: 0 | 1 = bars === 2 && parsed.activeBar === 1 ? 1 : 0;
    const focusedTrack: DrumTrackName = isVoiceName(parsed.focusedTrack)
      ? parsed.focusedTrack
      : 'kick';
    const brush: SandboxBrushVelocity = isBrushVelocity(parsed.brush) ? parsed.brush : 'x';
    const empty = createEmptyPatterns();
    const bar1 = sanitizePatterns(parsed.bar1, empty);
    const bar2 = sanitizePatterns(parsed.bar2, bar1);

    return {
      presetId,
      bpm: typeof parsed.bpm === 'number' ? clampSandboxBpm(parsed.bpm) : fallback.bpm,
      swing: typeof parsed.swing === 'number' ? clampSandboxSwing(parsed.swing) : fallback.swing,
      bars,
      activeBar,
      focusedTrack,
      brush,
      mutedTracks: sanitizeMutedTracks(parsed.mutedTracks),
      bar1,
      bar2,
    };
  } catch {
    return fallback;
  }
}

export function loadSandboxState(): SandboxState {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createStateFromPreset('basic-rock');
    }
    return deserializeSandboxState(window.localStorage.getItem(SANDBOX_STORAGE_KEY));
  } catch {
    return createStateFromPreset('basic-rock');
  }
}

export function saveSandboxState(state: SandboxState): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }
    window.localStorage.setItem(SANDBOX_STORAGE_KEY, serializeSandboxState(state));
  } catch {
    // Ignore storage quota or private-mode access errors.
  }
}
