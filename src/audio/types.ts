import { MAX_AUDIO_LATENCY_MS, MIN_AUDIO_LATENCY_MS } from '../contract/index.ts';
import type {
  AudioLatencyMode,
  DrumPattern,
  DrumTrackName,
  DrumVelocityChar,
  KeyboardBackingContext,
  KeyboardPlaybackStyle,
  KeyboardSelectionMode,
  KeysTimbrePreset,
  PitchedVoiceFamily,
} from '../contract/index.ts';

export { MAX_AUDIO_LATENCY_MS, MIN_AUDIO_LATENCY_MS };
export type { AudioLatencyMode };

export const LOOKAHEAD_INTERVAL_MS = 25;
export const SCHEDULE_AHEAD_SEC = 0.1;
export const START_EPSILON_SEC = 0.03;
// 128 slots holds >8s of 16th-note steps even at 220 BPM, leaving ample headroom for 600ms visual delay.
export const PLAYHEAD_RING_CAPACITY = 128;
export const MIN_BPM = 40;
export const MAX_BPM = 220;

export const CALIBRATION_CLICK_BPM = 100;
export const CALIBRATION_CLICK_INTERVAL_SEC = 60 / CALIBRATION_CLICK_BPM;
export const CALIBRATION_CLICK_HISTORY_LIMIT = 64;
export const TAP_CALIBRATION_MIN_TAPS = 4;
export const TAP_CALIBRATION_MAX_SAMPLES = 12;

export const PITCHED_BUS_HPF_HZ = 45;
export const PITCHED_BUS_HPF_Q = 0.7;
export const PITCHED_BUS_GAIN = 0.85;
export const MAX_ACTIVE_PITCHED_OSCILLATORS = 24;
export const MIN_PITCHED_ATTACK_SEC = 0.005;
export const VOICE_STEAL_TAU_SEC = 0.003;
export const CADENCE_BREATH_SEC = 0.35;

// Schedule open_hat before hat so simultaneous hits on the same step choke immediately.
export const TRACK_TRIGGER_ORDER: readonly DrumTrackName[] = [
  'kick',
  'snare',
  'tom',
  'clap',
  'rim',
  'open_hat',
  'hat',
];

export interface VelocityParams {
  gain: number;
  decayScale: number;
  filterScale: number;
}

export type ActiveVelocityChar = Exclude<DrumVelocityChar, '.'>;

export type AudioContextStateExtended =
  | 'uninitialized'
  | 'suspended'
  | 'running'
  | 'closed'
  | 'interrupted';

export type WakeLockStatus = 'unsupported' | 'released' | 'active' | 'error';

export type StopReason =
  | 'manual'
  | 'ended'
  | 'visibility_hidden'
  | 'context_not_running'
  | 'replaced';

export interface AudioTimestampLike {
  readonly contextTime?: number;
  readonly performanceTime?: number;
}

export interface AudioLatencyConfig {
  mode: AudioLatencyMode;
  manualLatencyMs: number;
}

export interface AutoLatencyEstimate {
  readonly baseLatencyMs: number;
  readonly outputLatencyMs: number;
  readonly autoLatencyMs: number;
  readonly autoLatencySupported: boolean;
  readonly outputLatencySupported: boolean;
}

export interface AudioLatencyStatus extends AutoLatencyEstimate {
  readonly audioLatencyMode: AudioLatencyMode;
  readonly manualAudioLatencyMs: number;
  readonly effectiveLatencyMs: number;
  readonly effectiveLatencySec: number;
}

export interface CalibrationBeatEvent {
  readonly beatIndex: number;
  readonly time: number;
  readonly isAccent: boolean;
}

export interface CalibrationClickOptions {
  bpm?: number;
  accentEvery?: number;
  onBeatScheduled?: (beat: CalibrationBeatEvent) => void;
  onStop?: (reason: StopReason) => void;
}

export interface CalibrationClickSchedule {
  readonly active: boolean;
  readonly bpm: number;
  readonly intervalSec: number;
  readonly startedAt: number | null;
  readonly beats: readonly CalibrationBeatEvent[];
}

export interface CalibrationBlinkSnapshot {
  readonly isLit: boolean;
  readonly intensity: number;
  readonly beatIndex: number | null;
  readonly isAccent: boolean;
}

export interface TapCalibrationOptions {
  intervalSec?: number;
  minTapsRequired?: number;
  maxSamples?: number;
  outlierFloorMs?: number;
  outlierMadMultiplier?: number;
}

export interface TapCalibrationResult {
  readonly sampleCount: number;
  readonly usedSampleCount: number;
  readonly discardedOutlierCount: number;
  readonly rawOffsetsMs: readonly number[];
  readonly usedOffsetsMs: readonly number[];
  readonly estimatedLatencyMs: number | null;
  readonly ready: boolean;
  readonly minTapsRequired: number;
}

export interface ScheduledStepEvent {
  globalStep: number;
  stepInPhrase: number;
  stepInBar: number;
  barIndex: 0 | 1;
  time: number;
  isResolveDownbeat?: boolean;
}

export interface AudioDiagnostics {
  audioState: AudioContextStateExtended;
  isPlaying: boolean;
  wakeLockStatus: WakeLockStatus;
  scheduledSteps: number;
  catchUpBurstsPrevented: number;
  maxJitterMs: number;
  lastTickIntervalMs: number;
  currentBpm: number;
  currentSwing: number;
  phraseBars: 1 | 2;
  visibilityStops: number;
  runId: number;
  audioLatencyMode: AudioLatencyMode;
  autoLatencyMs: number;
  autoLatencySupported: boolean;
  manualAudioLatencyMs: number;
  effectiveLatencyMs: number;
  isCalibrationClickActive: boolean;
}

export interface LiveTransportOptions {
  tracks: DrumPattern;
  bar2Tracks?: DrumPattern;
  getPattern?: (barIndex: 0 | 1) => DrumPattern;
  phraseBars?: 1 | 2;
  bpm: number;
  swing?: number;
  kit?: '808';
  loop?: boolean;
  bars?: number;
  resolveDownbeat?: boolean;
  onStepScheduled?: (event: ScheduledStepEvent) => void;
  onStop?: (reason: StopReason) => void;
}

export interface LiveFeelUpdate {
  bpm?: number;
  swing?: number;
}

export interface LivePatternUpdate {
  tracks?: DrumPattern;
  bar2Tracks?: DrumPattern;
}

export interface AudioParamLike {
  value: number;
  setValueAtTime(value: number, startTime: number): unknown;
  linearRampToValueAtTime(value: number, endTime: number): unknown;
  exponentialRampToValueAtTime(value: number, endTime: number): unknown;
  setTargetAtTime(target: number, startTime: number, timeConstant: number): unknown;
  cancelScheduledValues(cancelTime: number): unknown;
}

export interface AudioNodeLike {
  connect(destination: AudioNodeLike): unknown;
  disconnect?(): void;
}

export interface GainNodeLike extends AudioNodeLike {
  readonly gain: AudioParamLike;
}

export interface BiquadFilterNodeLike extends AudioNodeLike {
  type: BiquadFilterType;
  readonly frequency: AudioParamLike;
  readonly Q: AudioParamLike;
  readonly gain?: AudioParamLike;
}

export interface OscillatorNodeLike extends AudioNodeLike {
  type: OscillatorType;
  readonly frequency: AudioParamLike;
  start(when?: number): void;
  stop(when?: number): void;
}

export interface AudioBufferLike {
  readonly sampleRate: number;
  readonly length: number;
  getChannelData(channel: number): Float32Array;
}

export interface AudioBufferSourceNodeLike extends AudioNodeLike {
  buffer: AudioBufferLike | null;
  start(when?: number, offset?: number, duration?: number): void;
  stop(when?: number): void;
}

export interface WaveShaperNodeLike extends AudioNodeLike {
  curve: Float32Array<ArrayBuffer> | null;
}

export interface AudioContextLike {
  readonly state: string;
  readonly currentTime: number;
  readonly sampleRate: number;
  readonly destination: AudioNodeLike;
  readonly baseLatency?: number;
  readonly outputLatency?: number;
  getOutputTimestamp?(): AudioTimestampLike;
  resume(): Promise<void>;
  suspend(): Promise<void>;
  createBuffer(numberOfChannels: number, length: number, sampleRate: number): AudioBufferLike;
  createBufferSource(): AudioBufferSourceNodeLike;
  createOscillator(): OscillatorNodeLike;
  createBiquadFilter(): BiquadFilterNodeLike;
  createGain(): GainNodeLike;
  createWaveShaper(): WaveShaperNodeLike;
  addEventListener?(type: string, listener: () => void): void;
  removeEventListener?(type: string, listener: () => void): void;
}

export interface WakeLockSentinelLike {
  release(): Promise<void>;
  addEventListener?(type: string, listener: () => void): void;
  removeEventListener?(type: string, listener: () => void): void;
}

export interface AudioEngineEnv {
  createAudioContext?: () => AudioContextLike | null;
  setInterval?: (fn: () => void, ms: number) => number;
  clearInterval?: (id: number) => void;
  setTimeout?: (fn: () => void, ms: number) => number;
  clearTimeout?: (id: number) => void;
  now?: () => number;
  requestWakeLock?: () => Promise<WakeLockSentinelLike>;
  hasWakeLockSupport?: () => boolean;
  getVisibilityState?: () => DocumentVisibilityState;
  addVisibilityListener?: (cb: () => void) => () => void;
  addDeviceChangeListener?: (cb: () => void) => () => void;
  requestAnimationFrame?: (cb: (timestamp: number) => void) => number;
  cancelAnimationFrame?: (id: number) => void;
}

export interface ClassListLike {
  add(...tokens: string[]): void;
  remove(...tokens: string[]): void;
}

export interface PlayheadElementLike {
  readonly classList: ClassListLike;
}

export type PlayheadElementRef =
  | PlayheadElementLike
  | null
  | undefined
  | (() => PlayheadElementLike | null | undefined);

export interface PlayheadDomTargets {
  rootElement?: PlayheadElementRef;
  getStepElements?: (
    stepInBar: number,
    barIndex: 0 | 1,
  ) => Iterable<PlayheadElementLike | null | undefined>;
  bar1Element?: PlayheadElementRef;
  bar2Element?: PlayheadElementRef;
  onStepChange?: (event: ScheduledStepEvent | null) => void;
}

export interface ScheduledNoteWindow {
  readonly midi: number;
  readonly startTime: number;
  readonly endTime: number;
}

export interface TriggerPitchedNoteOptions {
  midi: number;
  family?: PitchedVoiceFamily;
  keysVoice?: KeysTimbrePreset;
  durationSec?: number;
  velocity?: ActiveVelocityChar;
}

export interface PersistentDroneOptions {
  tonicMidi: number;
  includeFifth?: boolean;
  onStop?: (reason: StopReason) => void;
}

export interface KeyboardPlaybackOptions {
  notes: readonly number[];
  previousVoicing?: readonly number[];
  playPreviousThenMine?: boolean;
  lockedBassMidi?: number;
  selectionMode: KeyboardSelectionMode;
  playbackStyle: KeyboardPlaybackStyle;
  keysVoice: KeysTimbrePreset;
  backingContext: KeyboardBackingContext;
  isScale?: boolean;
  onNoteWindowsScheduled?: (windows: readonly ScheduledNoteWindow[]) => void;
  onStop?: (reason: StopReason) => void;
}
