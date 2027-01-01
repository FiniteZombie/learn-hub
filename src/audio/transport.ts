import {
  isPitchedAudioSpec,
  midiToNoteName,
  noteNameToMidi,
  pitchClassToSemitone,
} from '../contract/index.ts';
import type {
  AudioSpecInput,
  DrumPattern,
  DrumTrackName,
  DrumVelocityChar,
  KeysTimbrePreset,
  LeadTimbrePreset,
  PatternAudioSpecInput,
  PitchedAudioSpecInput,
  PitchedEvent,
  PitchedEventInput,
} from '../contract/index.ts';
import {
  EMPTY_AUTO_LATENCY_ESTIMATE,
  clampAudioLatencyMs,
  computeAudioLatencyStatus,
  estimateContextAutoLatency,
} from './latency.ts';
import { PlayheadTracker, StepRingBuffer } from './playhead.ts';
import {
  clampBpm,
  clampSwing,
  computeOneShotTotalSteps,
  computeScheduledStepTime,
  computeStepDurationSec,
  createTanhCurve,
  parseDrumPattern,
  resolveStepPosition,
} from './timing.ts';
import {
  CADENCE_BREATH_SEC,
  CALIBRATION_CLICK_BPM,
  CALIBRATION_CLICK_HISTORY_LIMIT,
  CALIBRATION_CLICK_INTERVAL_SEC,
  LOOKAHEAD_INTERVAL_MS,
  PITCHED_BUS_GAIN,
  PITCHED_BUS_HPF_HZ,
  PITCHED_BUS_HPF_Q,
  SCHEDULE_AHEAD_SEC,
  START_EPSILON_SEC,
  TRACK_TRIGGER_ORDER,
} from './types.ts';
import type {
  AudioContextLike,
  AudioContextStateExtended,
  AudioDiagnostics,
  AudioEngineEnv,
  AudioLatencyConfig,
  AudioLatencyMode,
  AudioLatencyStatus,
  AudioNodeLike,
  AutoLatencyEstimate,
  CalibrationBeatEvent,
  CalibrationClickOptions,
  CalibrationClickSchedule,
  GainNodeLike,
  KeyboardPlaybackOptions,
  LiveFeelUpdate,
  LivePatternUpdate,
  LiveTransportOptions,
  PersistentDroneOptions,
  PlayheadDomTargets,
  ScheduledNoteWindow,
  ScheduledStepEvent,
  StopReason,
  TriggerPitchedNoteOptions,
  WakeLockSentinelLike,
  WakeLockStatus,
} from './types.ts';
import { VoiceBank } from './voices.ts';
import { scheduleFanfare } from './fanfare.ts';
import type { FanfareHandle, FanfareKind } from './fanfare.ts';

// Master bus adds headroom and gentle soft-clipping so stacked accent hits never hard-clip the DAC.
export const MASTER_HEADROOM_GAIN = 0.62;
const MASTER_SHAPER_CURVE = createTanhCurve(1.25);
const DRONE_FIFTH_GAIN_SCALE = Math.pow(10, -9 / 20); // -9 dB

function normalizePitchedEvent(event: PitchedEventInput): PitchedEvent {
  return {
    voice: event.voice,
    step: event.step,
    notes: event.notes,
    durationSteps: event.durationSteps ?? 4,
    velocity: event.velocity ?? 'x',
    strumMs: event.strumMs ?? 0,
  };
}

interface AudioWindow extends Window {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
}

interface ActiveSession {
  runId: number;
  bpm: number;
  swing: number;
  loop: boolean;
  phraseBars: 1 | 2;
  totalSteps: number;
  resolveDownbeat: boolean;
  tracks: DrumPattern | undefined;
  bar2Tracks: DrumPattern | undefined;
  getPattern: ((barIndex: 0 | 1) => DrumPattern) | undefined;
  runGain: GainNodeLike;
  pitchedRunGain: GainNodeLike | undefined;
  pitchedEventsByStep: Map<number, PitchedEvent[]> | undefined;
  resolvePitchedEvents: PitchedEvent[] | undefined;
  keysVoice: KeysTimbrePreset;
  leadVoice: LeadTimbrePreset;
  hasBar2Drums: boolean;
  maxPitchedEndTime: number;
  onStepScheduled: ((event: ScheduledStepEvent) => void) | undefined;
  onStop: ((reason: StopReason) => void) | undefined;
}

function defaultCreateAudioContext(): AudioContextLike | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const win = window as AudioWindow;
  const Ctor = win.AudioContext ?? win.webkitAudioContext ?? null;
  if (!Ctor) {
    return null;
  }
  return new Ctor() as unknown as AudioContextLike;
}

function normalizeAudioState(state: string | undefined): AudioContextStateExtended {
  if (!state) {
    return 'uninitialized';
  }
  if (
    state === 'running' ||
    state === 'suspended' ||
    state === 'closed' ||
    state === 'interrupted'
  ) {
    return state;
  }
  return 'suspended';
}

export class AudioEngine {
  private readonly env: Required<AudioEngineEnv>;
  private readonly voices = new VoiceBank();
  private readonly ringBuffer = new StepRingBuffer();
  private readonly playhead: PlayheadTracker;
  private readonly diagListeners = new Set<(diag: AudioDiagnostics) => void>();
  private readonly latencyListeners = new Set<(status: AudioLatencyStatus) => void>();

  private ctx: AudioContextLike | null = null;
  private masterGain: GainNodeLike | null = null;
  private masterBusCtx: AudioContextLike | null = null;
  private pitchedBusInput: AudioNodeLike | null = null;
  private pitchedBusCtx: AudioContextLike | null = null;
  private oneShotGain: GainNodeLike | null = null;
  private oneShotGainCtx: AudioContextLike | null = null;
  private pitchedOneShotGain: GainNodeLike | null = null;
  private pitchedOneShotGainCtx: AudioContextLike | null = null;
  private droneGain: GainNodeLike | null = null;
  private droneGainCtx: AudioContextLike | null = null;
  private droneVoiceIds: number[] = [];
  private droneTonicMidi: number | null = null;
  private droneOnStop: ((reason: StopReason) => void) | null = null;
  private sequenceGain: GainNodeLike | null = null;
  private sequenceGainCtx: AudioContextLike | null = null;
  private sequenceVoiceIds: number[] = [];
  private sequenceStopTimer: number | null = null;
  private sequenceOnStop: ((reason: StopReason) => void) | null = null;
  private sequenceRunId = 0;
  private droneRunId = 0;
  private calibrationActive = false;
  private calibrationRunId = 0;
  private calibrationTimer: number | null = null;
  private calibrationGain: GainNodeLike | null = null;
  private calibrationGainCtx: AudioContextLike | null = null;
  private calibrationBpm = CALIBRATION_CLICK_BPM;
  private calibrationIntervalSec = CALIBRATION_CLICK_INTERVAL_SEC;
  private calibrationStartedAt: number | null = null;
  private calibrationBeats: CalibrationBeatEvent[] = [];
  private calibrationOnStop: ((reason: StopReason) => void) | null = null;
  private fanfareGain: GainNodeLike | null = null;
  private fanfareGainCtx: AudioContextLike | null = null;
  private activeFanfare: FanfareHandle | null = null;
  private fanfareStopTimer: number | null = null;
  private activeSession: ActiveSession | null = null;
  private schedulerTimer: number | null = null;
  private stopTimer: number | null = null;
  private wakeLock: WakeLockSentinelLike | null = null;
  private wakeLockStatus: WakeLockStatus = 'unsupported';
  private removeVisibilityListener: (() => void) | null = null;
  private removeDeviceChangeListener: (() => void) | null = null;
  private boundContextStateHandler: (() => void) | null = null;

  private audioLatencyMode: AudioLatencyMode = 'auto';
  private manualAudioLatencyMs = 0;
  private autoLatencyEstimate: AutoLatencyEstimate = EMPTY_AUTO_LATENCY_ESTIMATE;

  private runId = 0;
  private fanfareRunId = 0;
  private scheduledSteps = 0;
  private catchUpBurstsPrevented = 0;
  private maxJitterMs = 0;
  private lastTickIntervalMs = 0;
  private lastTickWallMs: number | null = null;
  private visibilityStops = 0;
  private currentBpm = 100;
  private currentSwing = 0;
  private phraseBars: 1 | 2 = 1;

  constructor(env: AudioEngineEnv = {}) {
    this.env = {
      createAudioContext: env.createAudioContext ?? defaultCreateAudioContext,
      setInterval:
        env.setInterval ??
        ((fn, ms) => (typeof window !== 'undefined' ? window.setInterval(fn, ms) : 0)),
      clearInterval:
        env.clearInterval ??
        ((id) => {
          if (typeof window !== 'undefined') {
            window.clearInterval(id);
          }
        }),
      setTimeout:
        env.setTimeout ??
        ((fn, ms) => (typeof window !== 'undefined' ? window.setTimeout(fn, ms) : 0)),
      clearTimeout:
        env.clearTimeout ??
        ((id) => {
          if (typeof window !== 'undefined') {
            window.clearTimeout(id);
          }
        }),
      now:
        env.now ??
        (() => (typeof performance !== 'undefined' ? performance.now() : Date.now())),
      hasWakeLockSupport:
        env.hasWakeLockSupport ??
        (() => typeof navigator !== 'undefined' && 'wakeLock' in navigator),
      requestWakeLock:
        env.requestWakeLock ??
        (async () => {
          if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) {
            throw new Error('Wake Lock API unsupported');
          }
          return (await navigator.wakeLock.request('screen')) as unknown as WakeLockSentinelLike;
        }),
      getVisibilityState:
        env.getVisibilityState ??
        (() => (typeof document !== 'undefined' ? document.visibilityState : 'visible')),
      addVisibilityListener:
        env.addVisibilityListener ??
        ((cb) => {
          if (typeof document === 'undefined') {
            return () => {};
          }
          document.addEventListener('visibilitychange', cb);
          return () => {
            document.removeEventListener('visibilitychange', cb);
          };
        }),
      addDeviceChangeListener:
        env.addDeviceChangeListener ??
        ((cb) => {
          if (
            typeof navigator === 'undefined' ||
            !navigator.mediaDevices ||
            typeof navigator.mediaDevices.addEventListener !== 'function'
          ) {
            return () => {};
          }
          try {
            navigator.mediaDevices.addEventListener('devicechange', cb);
          } catch {
            return () => {};
          }
          return () => {
            try {
              navigator.mediaDevices.removeEventListener('devicechange', cb);
            } catch {
              // Ignore teardown errors on restricted mediaDevices implementations.
            }
          };
        }),
      requestAnimationFrame:
        env.requestAnimationFrame ??
        ((cb) => (typeof window !== 'undefined' ? window.requestAnimationFrame(cb) : 0)),
      cancelAnimationFrame:
        env.cancelAnimationFrame ??
        ((id) => {
          if (typeof window !== 'undefined') {
            window.cancelAnimationFrame(id);
          }
        }),
    };

    this.wakeLockStatus = this.env.hasWakeLockSupport() ? 'released' : 'unsupported';
    this.playhead = new PlayheadTracker(
      this.ringBuffer,
      () => this.getVisualAudioCurrentTime(),
      {
        requestAnimationFrame: this.env.requestAnimationFrame,
        cancelAnimationFrame: this.env.cancelAnimationFrame,
      },
    );
  }

  getLatencyStatus(): AudioLatencyStatus {
    return computeAudioLatencyStatus(
      {
        mode: this.audioLatencyMode,
        manualLatencyMs: this.manualAudioLatencyMs,
      },
      this.autoLatencyEstimate,
    );
  }

  setLatencyConfig(config: Partial<AudioLatencyConfig>): AudioLatencyStatus {
    let changed = false;
    if (config.mode !== undefined && config.mode !== this.audioLatencyMode) {
      this.audioLatencyMode = config.mode;
      changed = true;
    }
    if (config.manualLatencyMs !== undefined) {
      const clamped = clampAudioLatencyMs(config.manualLatencyMs);
      if (clamped !== this.manualAudioLatencyMs) {
        this.manualAudioLatencyMs = clamped;
        changed = true;
      }
    }
    const status = this.getLatencyStatus();
    if (changed) {
      this.emitLatencyStatus(status);
      this.emitDiagnostics();
    }
    return status;
  }

  subscribeLatencyStatus(listener: (status: AudioLatencyStatus) => void): () => void {
    this.latencyListeners.add(listener);
    listener(this.getLatencyStatus());
    return () => {
      this.latencyListeners.delete(listener);
    };
  }

  refreshLatencyEstimate(): AudioLatencyStatus {
    this.updateAutoLatencyEstimate(true);
    return this.getLatencyStatus();
  }

  getVisualAudioCurrentTime(): number | null {
    if (!this.ctx || this.ctx.state !== 'running') {
      return null;
    }
    return this.ctx.currentTime - this.getEffectiveLatencySec();
  }

  getDiagnostics(): AudioDiagnostics {
    const latency = this.getLatencyStatus();
    return {
      audioState: normalizeAudioState(this.ctx?.state),
      isPlaying: this.hasActiveAudio(),
      wakeLockStatus: this.wakeLockStatus,
      scheduledSteps: this.scheduledSteps,
      catchUpBurstsPrevented: this.catchUpBurstsPrevented,
      maxJitterMs: Number(this.maxJitterMs.toFixed(2)),
      lastTickIntervalMs: Number(this.lastTickIntervalMs.toFixed(2)),
      currentBpm: this.currentBpm,
      currentSwing: this.currentSwing,
      phraseBars: this.phraseBars,
      visibilityStops: this.visibilityStops,
      runId: this.runId,
      audioLatencyMode: latency.audioLatencyMode,
      autoLatencyMs: latency.autoLatencyMs,
      autoLatencySupported: latency.autoLatencySupported,
      manualAudioLatencyMs: latency.manualAudioLatencyMs,
      effectiveLatencyMs: latency.effectiveLatencyMs,
      isCalibrationClickActive: this.calibrationActive,
    };
  }

  subscribeDiagnostics(listener: (diag: AudioDiagnostics) => void): () => void {
    this.diagListeners.add(listener);
    listener(this.getDiagnostics());
    return () => {
      this.diagListeners.delete(listener);
    };
  }

  resetDiagnosticsCounters(): void {
    this.scheduledSteps = 0;
    this.catchUpBurstsPrevented = 0;
    this.maxJitterMs = 0;
    this.lastTickIntervalMs = 0;
    this.visibilityStops = 0;
    this.emitDiagnostics();
  }

  attachPlayhead(targets: PlayheadDomTargets): () => void {
    return this.playhead.attach(targets);
  }

  flushPlayheadFrame(): ScheduledStepEvent | null {
    return this.playhead.flushFrame();
  }

  getCurrentTime(): number | null {
    return this.ctx && this.ctx.state === 'running' ? this.ctx.currentTime : null;
  }

  getVoiceBank(): VoiceBank {
    return this.voices;
  }

  isCalibrationClickActive(): boolean {
    return this.calibrationActive;
  }

  getCalibrationClickSchedule(): CalibrationClickSchedule {
    return {
      active: this.calibrationActive,
      bpm: this.calibrationBpm,
      intervalSec: this.calibrationIntervalSec,
      startedAt: this.calibrationStartedAt,
      beats: [...this.calibrationBeats],
    };
  }

  async startCalibrationClick(options: CalibrationClickOptions = {}): Promise<boolean> {
    this.stopInternal('replaced', false, false);
    const runId = this.runId;
    const calRunId = (this.calibrationRunId += 1);

    if (this.env.getVisibilityState() === 'hidden') {
      this.emitDiagnostics();
      return false;
    }
    const ctx = this.getOrCreateContext();
    if (!ctx) {
      this.emitDiagnostics();
      return false;
    }
    try {
      await ctx.resume();
    } catch {
      this.emitDiagnostics();
      return false;
    }
    this.updateAutoLatencyEstimate(true);
    if (
      runId !== this.runId ||
      calRunId !== this.calibrationRunId ||
      this.env.getVisibilityState() === 'hidden' ||
      ctx.state !== 'running'
    ) {
      this.emitDiagnostics();
      return false;
    }

    const bpm = clampBpm(options.bpm ?? CALIBRATION_CLICK_BPM);
    const intervalSec = 60 / bpm;
    const accentEvery =
      options.accentEvery === undefined ? 4 : Math.max(0, Math.round(options.accentEvery));

    const clickGain = ctx.createGain();
    clickGain.gain.setValueAtTime(1, ctx.currentTime);
    clickGain.connect(this.getOrCreateMasterBus(ctx));

    let nextBeatTime = ctx.currentTime + START_EPSILON_SEC;
    let beatIndex = 0;

    this.calibrationActive = true;
    this.calibrationGain = clickGain;
    this.calibrationGainCtx = ctx;
    this.calibrationBpm = bpm;
    this.calibrationIntervalSec = intervalSec;
    this.calibrationStartedAt = nextBeatTime;
    this.calibrationBeats = [];
    this.calibrationOnStop = options.onStop ?? null;

    void this.acquireWakeLock(runId);

    const scheduleClickAhead = (): void => {
      if (
        !this.calibrationActive ||
        runId !== this.runId ||
        calRunId !== this.calibrationRunId ||
        this.env.getVisibilityState() === 'hidden' ||
        ctx.state !== 'running'
      ) {
        if (this.calibrationActive && calRunId === this.calibrationRunId) {
          this.stopInternal(
            this.env.getVisibilityState() === 'hidden'
              ? 'visibility_hidden'
              : 'context_not_running',
            false,
            false,
          );
        }
        return;
      }

      if (nextBeatTime < ctx.currentTime) {
        nextBeatTime = ctx.currentTime + START_EPSILON_SEC;
        this.catchUpBurstsPrevented += 1;
      }

      const horizon = ctx.currentTime + SCHEDULE_AHEAD_SEC;
      while (nextBeatTime <= horizon) {
        const isAccent = accentEvery > 1 && beatIndex % accentEvery === 0;
        this.voices.triggerVoice(ctx, clickGain, 'rim', isAccent ? 'X' : 'x', nextBeatTime);
        const beat: CalibrationBeatEvent = {
          beatIndex,
          time: nextBeatTime,
          isAccent,
        };
        this.calibrationBeats.push(beat);
        if (this.calibrationBeats.length > CALIBRATION_CLICK_HISTORY_LIMIT) {
          this.calibrationBeats.shift();
        }
        options.onBeatScheduled?.(beat);
        nextBeatTime += intervalSec;
        beatIndex += 1;
      }
    };

    scheduleClickAhead();
    if (this.calibrationActive && calRunId === this.calibrationRunId) {
      this.calibrationTimer = this.env.setInterval(scheduleClickAhead, LOOKAHEAD_INTERVAL_MS);
    }

    this.emitDiagnostics();
    return true;
  }

  stopCalibrationClick(reason: StopReason = 'manual'): void {
    this.stopCalibrationClickInternal(
      reason,
      !this.ctx || this.ctx.state !== 'running' || this.env.getVisibilityState() === 'hidden',
    );
    if (!this.hasActiveAudio()) {
      this.releaseWakeLock();
    }
    this.emitDiagnostics();
  }

  private getEffectiveLatencySec(): number {
    return this.getLatencyStatus().effectiveLatencySec;
  }

  private hasActiveAudio(): boolean {
    return (
      this.activeSession !== null ||
      this.sequenceGain !== null ||
      this.droneVoiceIds.length > 0 ||
      this.calibrationActive
    );
  }

  async triggerPitchedNote(
    options: TriggerPitchedNoteOptions,
  ): Promise<ScheduledNoteWindow | null> {
    if (this.env.getVisibilityState() === 'hidden') {
      return null;
    }
    const expectedRunId = this.runId;
    const ctx = this.getOrCreateContext();
    if (!ctx) {
      return null;
    }
    try {
      await ctx.resume();
    } catch {
      this.emitDiagnostics();
      return null;
    }
    this.updateAutoLatencyEstimate(true);
    if (
      expectedRunId !== this.runId ||
      this.env.getVisibilityState() === 'hidden' ||
      ctx.state !== 'running'
    ) {
      this.emitDiagnostics();
      return null;
    }
    const dest = this.getOrCreatePitchedOneShotGain(ctx);
    const startTime = ctx.currentTime + 0.005;
    const durationSec = Math.max(0.025, options.durationSec ?? 0.22);
    this.voices.triggerPitchedVoice(ctx, dest, {
      family: options.family ?? 'keys',
      midi: options.midi,
      startTime,
      durationSec,
      velocity: options.velocity ?? 'x',
      polyphonyCount: 1,
      keysVoice: options.keysVoice ?? 'epiano',
    });
    this.emitDiagnostics();
    return {
      midi: options.midi,
      startTime,
      endTime: startTime + durationSec,
    };
  }

  async startPersistentDrone(options: PersistentDroneOptions): Promise<boolean> {
    this.stopPersistentDroneInternal('replaced', false);
    const droneRunId = this.droneRunId;
    if (this.env.getVisibilityState() === 'hidden') {
      this.emitDiagnostics();
      return false;
    }
    const ctx = this.getOrCreateContext();
    if (!ctx) {
      this.emitDiagnostics();
      return false;
    }
    try {
      await ctx.resume();
    } catch {
      this.emitDiagnostics();
      return false;
    }
    this.updateAutoLatencyEstimate(true);
    if (
      droneRunId !== this.droneRunId ||
      this.env.getVisibilityState() === 'hidden' ||
      ctx.state !== 'running'
    ) {
      this.emitDiagnostics();
      return false;
    }

    const droneGain = ctx.createGain();
    droneGain.gain.setValueAtTime(1, ctx.currentTime);
    droneGain.connect(this.getOrCreatePitchedBus(ctx));
    const startTime = ctx.currentTime + 0.01;
    const includeFifth = Boolean(options.includeFifth);
    const polyphonyCount = includeFifth ? 2 : 1;

    const rootHandle = this.voices.triggerPitchedVoice(ctx, droneGain, {
      family: 'pad',
      midi: options.tonicMidi,
      startTime,
      durationSec: Number.POSITIVE_INFINITY,
      velocity: 'x',
      polyphonyCount,
      isTonicBass: true,
    });
    const ids = [rootHandle.id];
    if (includeFifth) {
      const fifthHandle = this.voices.triggerPitchedVoice(ctx, droneGain, {
        family: 'pad',
        midi: options.tonicMidi + 7,
        startTime,
        durationSec: Number.POSITIVE_INFINITY,
        velocity: 'x',
        polyphonyCount,
        gainScale: DRONE_FIFTH_GAIN_SCALE,
        isTonicBass: false,
      });
      ids.push(fifthHandle.id);
    }

    this.droneGain = droneGain;
    this.droneGainCtx = ctx;
    this.droneVoiceIds = ids;
    this.droneTonicMidi = options.tonicMidi;
    this.droneOnStop = options.onStop ?? null;

    void this.acquireWakeLock(this.runId);
    this.emitDiagnostics();
    return true;
  }

  stopPersistentDrone(reason: StopReason = 'manual'): void {
    this.stopPersistentDroneInternal(
      reason,
      !this.ctx || this.ctx.state !== 'running' || this.env.getVisibilityState() === 'hidden',
    );
    if (!this.hasActiveAudio()) {
      this.releaseWakeLock();
    }
    this.emitDiagnostics();
  }

  async playKeyboardSequence(options: KeyboardPlaybackOptions): Promise<boolean> {
    const backing = options.backingContext;
    const preserveDrone =
      this.droneVoiceIds.length > 0 &&
      (backing.type === 'none' ||
        (backing.type === 'drone' && noteNameToMidi(backing.tonicNote) === this.droneTonicMidi));

    this.stopInternal('replaced', false, preserveDrone);
    const runId = this.runId;
    const seqRunId = (this.sequenceRunId += 1);

    if (this.env.getVisibilityState() === 'hidden') {
      this.emitDiagnostics();
      return false;
    }
    const ctx = this.getOrCreateContext();
    if (!ctx) {
      this.emitDiagnostics();
      return false;
    }
    try {
      await ctx.resume();
    } catch {
      this.emitDiagnostics();
      return false;
    }
    this.updateAutoLatencyEstimate(true);
    if (
      runId !== this.runId ||
      seqRunId !== this.sequenceRunId ||
      this.env.getVisibilityState() === 'hidden' ||
      ctx.state !== 'running'
    ) {
      this.emitDiagnostics();
      return false;
    }

    const sortedNotes = [...new Set(options.notes)].sort((a, b) => a - b);
    const sortedPrev = options.previousVoicing
      ? [...new Set(options.previousVoicing)].sort((a, b) => a - b)
      : [];
    const baseTime = ctx.currentTime + START_EPSILON_SEC;
    const windows: ScheduledNoteWindow[] = [];

    const scheduleForeground = (
      dest: AudioNodeLike,
      fgStart: number,
      collectIds?: number[],
    ): { maxEnd: number; fgDuration: number } => {
      let maxEnd = fgStart;
      let fgDuration = 0;

      const pushNote = (
        midi: number,
        startTime: number,
        durationSec: number,
        polyCount: number,
        family: 'keys' | 'bass' = 'keys',
        trackWindow = true,
      ): void => {
        const handle = this.voices.triggerPitchedVoice(ctx, dest, {
          family,
          midi,
          startTime,
          durationSec,
          velocity: 'x',
          polyphonyCount: polyCount,
          keysVoice: options.keysVoice,
        });
        collectIds?.push(handle.id);
        if (handle.endTime > maxEnd) {
          maxEnd = handle.endTime;
        }
        if (trackWindow) {
          windows.push({ midi, startTime, endTime: startTime + durationSec });
        }
      };

      if (sortedNotes.length === 0) {
        return { maxEnd, fgDuration: 0 };
      }

      if (options.playPreviousThenMine && sortedPrev.length > 0) {
        const prevDur = 0.6;
        const gap = 0.08;
        const mineStart = fgStart + prevDur + gap;
        const mineDur = 0.9;
        for (const midi of sortedPrev) {
          pushNote(midi, fgStart, prevDur, sortedPrev.length, 'keys', true);
        }
        if (options.lockedBassMidi !== undefined) {
          pushNote(options.lockedBassMidi, mineStart, mineDur, 1, 'bass', false);
        }
        for (const midi of sortedNotes) {
          pushNote(midi, mineStart, mineDur, sortedNotes.length, 'keys', true);
        }
        fgDuration = prevDur + gap + mineDur;
      } else if (options.playbackStyle === 'block') {
        const dur = 1.0;
        if (options.lockedBassMidi !== undefined) {
          pushNote(options.lockedBassMidi, fgStart, dur, 1, 'bass', false);
        }
        for (const midi of sortedNotes) {
          pushNote(midi, fgStart, dur, sortedNotes.length, 'keys', true);
        }
        fgDuration = dur;
      } else if (options.playbackStyle === 'arpeggio') {
        const isScale = Boolean(options.isScale) || sortedNotes.length > 4;
        const stagger = isScale ? 0.16 : 0.08;
        const gate = sortedNotes.length === 1 ? 0.95 : isScale ? 0.32 : 0.65;
        if (options.lockedBassMidi !== undefined) {
          pushNote(
            options.lockedBassMidi,
            fgStart,
            (sortedNotes.length - 1) * stagger + gate,
            1,
            'bass',
            false,
          );
        }
        for (let i = 0; i < sortedNotes.length; i += 1) {
          pushNote(
            sortedNotes[i]!,
            fgStart + i * stagger,
            gate,
            isScale ? 1 : Math.min(4, sortedNotes.length),
            'keys',
            true,
          );
        }
        fgDuration = (sortedNotes.length - 1) * stagger + gate;
      } else {
        // arpeggio_then_block
        if (sortedNotes.length <= 1) {
          const dur = 1.0;
          if (options.lockedBassMidi !== undefined) {
            pushNote(options.lockedBassMidi, fgStart, dur, 1, 'bass', false);
          }
          pushNote(sortedNotes[0]!, fgStart, dur, 1, 'keys', true);
          fgDuration = dur;
        } else {
          const stagger = 0.08;
          const rollGate = 0.35;
          const breath = 0.2;
          const blockStart = fgStart + (sortedNotes.length - 1) * stagger + breath;
          const blockDur = 1.0;
          for (let i = 0; i < sortedNotes.length; i += 1) {
            pushNote(
              sortedNotes[i]!,
              fgStart + i * stagger,
              rollGate,
              Math.min(3, sortedNotes.length),
              'keys',
              true,
            );
          }
          if (options.lockedBassMidi !== undefined) {
            pushNote(options.lockedBassMidi, blockStart, blockDur, 1, 'bass', false);
          }
          for (const midi of sortedNotes) {
            pushNote(midi, blockStart, blockDur, sortedNotes.length, 'keys', true);
          }
          fgDuration = blockStart - fgStart + blockDur;
        }
      }

      return { maxEnd, fgDuration };
    };

    if (backing.type === 'groove') {
      const bpm = clampBpm(backing.bpm ?? 100);
      const swing = clampSwing(backing.swing ?? 0);
      const bars = backing.bars ?? 2;
      const stepSec = computeStepDurationSec(bpm);
      const totalSteps = bars * 16;

      const runGain = ctx.createGain();
      runGain.gain.setValueAtTime(1, ctx.currentTime);
      runGain.connect(this.getOrCreateMasterBus(ctx));

      const pitchedRunGain = ctx.createGain();
      pitchedRunGain.gain.setValueAtTime(1, ctx.currentTime);
      pitchedRunGain.connect(this.getOrCreatePitchedBus(ctx));

      const pitchedEventsByStep = new Map<number, PitchedEvent[]>();
      for (const rawEvent of backing.events) {
        const normalized = normalizePitchedEvent(rawEvent);
        const list = pitchedEventsByStep.get(normalized.step);
        if (list) {
          list.push(normalized);
        } else {
          pitchedEventsByStep.set(normalized.step, [normalized]);
        }
      }

      const fgOffsetSteps = options.selectionMode === 'single_note' ? 8 : 4;
      const fgStart = baseTime + fgOffsetSteps * stepSec;
      const { maxEnd } = scheduleForeground(pitchedRunGain, fgStart);
      if (windows.length > 0) {
        options.onNoteWindowsScheduled?.(windows);
      }

      const session: ActiveSession = {
        runId,
        bpm,
        swing,
        loop: false,
        phraseBars: bars,
        totalSteps,
        resolveDownbeat: false,
        tracks: backing.drums,
        bar2Tracks: undefined,
        getPattern: undefined,
        runGain,
        pitchedRunGain,
        pitchedEventsByStep,
        resolvePitchedEvents: undefined,
        keysVoice: options.keysVoice,
        leadVoice: 'square_lead',
        hasBar2Drums: false,
        maxPitchedEndTime: maxEnd,
        onStepScheduled: undefined,
        onStop: options.onStop,
      };
      return this.runSessionLoop(ctx, session, baseTime);
    }

    const seqGain = ctx.createGain();
    seqGain.gain.setValueAtTime(1, ctx.currentTime);
    seqGain.connect(this.getOrCreatePitchedBus(ctx));
    const seqIds: number[] = [];
    let maxEndTime = baseTime;
    let introOffsetSec = 0;

    if (backing.type === 'drone') {
      if (preserveDrone) {
        introOffsetSec = 0.08;
      } else {
        const introSec = backing.durationSec ?? 1.4;
        introOffsetSec = introSec;
        const tonicMidi = noteNameToMidi(backing.tonicNote);
        const includeFifth = backing.includeFifth ?? false;
        const estimatedFgDur = options.playPreviousThenMine && sortedPrev.length > 0
          ? 1.58
          : options.playbackStyle === 'arpeggio_then_block' && sortedNotes.length > 1
            ? (sortedNotes.length - 1) * 0.08 + 1.2
            : options.playbackStyle === 'arpeggio'
              ? (Math.max(1, sortedNotes.length) - 1) * (sortedNotes.length > 4 ? 0.16 : 0.08) + 0.65
              : 1.0;
        const droneDur = introSec + estimatedFgDur + 0.15;
        if (Number.isFinite(tonicMidi)) {
          const rootHandle = this.voices.triggerPitchedVoice(ctx, seqGain, {
            family: 'pad',
            midi: tonicMidi,
            startTime: baseTime,
            durationSec: droneDur,
            velocity: 'x',
            polyphonyCount: includeFifth ? 2 : 1,
            isTonicBass: true,
          });
          seqIds.push(rootHandle.id);
          maxEndTime = Math.max(maxEndTime, rootHandle.endTime);
          if (includeFifth) {
            const fifthHandle = this.voices.triggerPitchedVoice(ctx, seqGain, {
              family: 'pad',
              midi: tonicMidi + 7,
              startTime: baseTime,
              durationSec: droneDur,
              velocity: 'x',
              polyphonyCount: 2,
              gainScale: DRONE_FIFTH_GAIN_SCALE,
              isTonicBass: false,
            });
            seqIds.push(fifthHandle.id);
            maxEndTime = Math.max(maxEndTime, fifthHandle.endTime);
          }
        }
      }
    } else if (backing.type === 'cadence') {
      const introSec = backing.introSec ?? 1.8;
      introOffsetSec = introSec + CADENCE_BREATH_SEC;
      const chords = backing.chords;
      const chordSlot = introSec / chords.length;
      const gateSec = chordSlot * 0.85;
      for (let c = 0; c < chords.length; c += 1) {
        const chord = chords[c]!;
        const handles = this.voices.triggerPitchedEvent(
          ctx,
          seqGain,
          {
            voice: 'keys',
            step: 0,
            notes: chord,
            durationSteps: 4,
            velocity: 'x',
            strumMs: 0,
          },
          {
            startTime: baseTime + c * chordSlot,
            durationSec: gateSec,
            keysVoice: options.keysVoice,
            leadVoice: 'square_lead',
          },
        );
        for (const h of handles) {
          seqIds.push(h.id);
          maxEndTime = Math.max(maxEndTime, h.endTime);
        }
      }
    }

    const fg = scheduleForeground(seqGain, baseTime + introOffsetSec, seqIds);
    maxEndTime = Math.max(maxEndTime, fg.maxEnd);

    this.sequenceGain = seqGain;
    this.sequenceGainCtx = ctx;
    this.sequenceVoiceIds = seqIds;
    this.sequenceOnStop = options.onStop ?? null;

    if (windows.length > 0) {
      options.onNoteWindowsScheduled?.(windows);
    }

    void this.acquireWakeLock(runId);

    const cleanupMs = Math.max(
      60,
      Math.ceil((maxEndTime + this.getEffectiveLatencySec() - ctx.currentTime + 0.08) * 1000),
    );
    this.sequenceStopTimer = this.env.setTimeout(() => {
      if (seqRunId === this.sequenceRunId && this.sequenceGain === seqGain) {
        this.stopKeyboardSequenceInternal('ended', false);
        if (!this.hasActiveAudio()) {
          this.releaseWakeLock();
        }
        this.emitDiagnostics();
      }
    }, cleanupMs);

    this.emitDiagnostics();
    return true;
  }

  updateFeel(update: LiveFeelUpdate): void {
    if (!this.activeSession) {
      if (update.bpm !== undefined) {
        this.currentBpm = clampBpm(update.bpm);
      }
      if (update.swing !== undefined) {
        this.currentSwing = clampSwing(update.swing);
      }
      this.emitDiagnostics();
      return;
    }
    if (update.bpm !== undefined) {
      this.activeSession.bpm = clampBpm(update.bpm);
      this.currentBpm = this.activeSession.bpm;
    }
    if (update.swing !== undefined) {
      this.activeSession.swing = clampSwing(update.swing);
      this.currentSwing = this.activeSession.swing;
    }
    this.emitDiagnostics();
  }

  updatePatterns(update: LivePatternUpdate): void {
    if (!this.activeSession) {
      return;
    }
    if (update.tracks !== undefined) {
      this.activeSession.tracks = update.tracks;
    }
    if (update.bar2Tracks !== undefined) {
      this.activeSession.bar2Tracks = update.bar2Tracks;
      if (this.activeSession.phraseBars !== 2) {
        this.activeSession.phraseBars = 2;
        this.phraseBars = 2;
        this.emitDiagnostics();
      }
    }
  }

  async triggerOneShotVoice(
    track: DrumTrackName,
    token: DrumVelocityChar = 'x',
  ): Promise<boolean> {
    if (token === '.' || this.env.getVisibilityState() === 'hidden') {
      return false;
    }
    const expectedRunId = this.runId;
    const ctx = this.getOrCreateContext();
    if (!ctx) {
      return false;
    }
    try {
      await ctx.resume();
    } catch {
      this.emitDiagnostics();
      return false;
    }
    this.updateAutoLatencyEstimate(true);
    if (
      expectedRunId !== this.runId ||
      this.env.getVisibilityState() === 'hidden' ||
      ctx.state !== 'running'
    ) {
      this.emitDiagnostics();
      return false;
    }
    const dest = this.activeSession?.runGain ?? this.getOrCreateOneShotGain(ctx);
    this.voices.triggerVoice(ctx, dest, track, token, ctx.currentTime + 0.01);
    this.emitDiagnostics();
    return true;
  }

  async playFanfare(kind: FanfareKind): Promise<boolean> {
    this.stopInternal('replaced', false);
    const fanfareRunId = this.fanfareRunId;

    if (this.env.getVisibilityState() === 'hidden') {
      this.emitDiagnostics();
      return false;
    }

    const ctx = this.getOrCreateContext();
    if (!ctx) {
      this.emitDiagnostics();
      return false;
    }

    try {
      await ctx.resume();
    } catch {
      this.emitDiagnostics();
      return false;
    }
    this.updateAutoLatencyEstimate(true);

    if (
      fanfareRunId !== this.fanfareRunId ||
      this.env.getVisibilityState() === 'hidden' ||
      ctx.state !== 'running'
    ) {
      this.emitDiagnostics();
      return false;
    }

    const fanfareGain = ctx.createGain();
    fanfareGain.gain.setValueAtTime(1, ctx.currentTime);
    fanfareGain.connect(this.getOrCreateMasterBus(ctx));
    this.fanfareGain = fanfareGain;
    this.fanfareGainCtx = ctx;

    const handle = scheduleFanfare(
      ctx,
      fanfareGain,
      this.voices,
      kind,
      ctx.currentTime + START_EPSILON_SEC,
    );
    this.activeFanfare = handle;

    const cleanupMs = Math.max(80, Math.ceil((handle.durationSec + 0.15) * 1000));
    this.fanfareStopTimer = this.env.setTimeout(() => {
      if (fanfareRunId === this.fanfareRunId && this.activeFanfare === handle) {
        this.stopFanfareInternal(false);
      }
    }, cleanupMs);

    this.emitDiagnostics();
    return true;
  }

  stopFanfare(): void {
    this.stopFanfareInternal(
      !this.ctx || this.ctx.state !== 'running' || this.env.getVisibilityState() === 'hidden',
    );
    this.emitDiagnostics();
  }

  stopTransport(): void {
    this.stopInternal('manual', true);
  }

  async playAudio(spec: AudioSpecInput): Promise<boolean> {
    if (isPitchedAudioSpec(spec)) {
      return this.playPitched(spec);
    }
    return this.playPattern(spec);
  }

  async playPattern(spec: PatternAudioSpecInput): Promise<boolean> {
    const hasBar2 = spec.bar2Tracks !== undefined;
    return this.start({
      tracks: spec.tracks,
      ...(spec.bar2Tracks ? { bar2Tracks: spec.bar2Tracks } : {}),
      bpm: spec.bpm ?? 100,
      swing: spec.swing ?? 0,
      kit: spec.kit ?? '808',
      loop: false,
      bars: spec.bars ?? 1,
      resolveDownbeat: hasBar2 ? (spec.resolveDownbeat ?? true) : false,
    });
  }

  async playPitched(spec: PitchedAudioSpecInput): Promise<boolean> {
    this.stopInternal('replaced');
    const runId = this.runId;

    if (this.env.getVisibilityState() === 'hidden') {
      this.emitDiagnostics();
      return false;
    }

    const ctx = this.getOrCreateContext();
    if (!ctx) {
      this.emitDiagnostics();
      return false;
    }

    try {
      await ctx.resume();
    } catch {
      this.emitDiagnostics();
      return false;
    }
    this.updateAutoLatencyEstimate(true);

    if (
      runId !== this.runId ||
      this.env.getVisibilityState() === 'hidden' ||
      ctx.state !== 'running'
    ) {
      this.emitDiagnostics();
      return false;
    }

    const bpm = clampBpm(spec.bpm ?? 100);
    const swing = clampSwing(spec.swing ?? 0);
    const bars = spec.bars ?? 1;
    const resolveDownbeat = spec.resolveDownbeat ?? false;
    const keysVoice: KeysTimbrePreset = spec.keysVoice ?? 'epiano';
    const leadVoice: LeadTimbrePreset = spec.leadVoice ?? 'square_lead';
    const stepSec = computeStepDurationSec(bpm);
    const hasBar2Drums = spec.bar2Drums !== undefined;
    const phraseBars: 1 | 2 = bars >= 2 || hasBar2Drums || spec.bar2Events !== undefined ? 2 : 1;
    const totalSteps = bars * 16 + (resolveDownbeat ? 1 : 0);

    const runGain = ctx.createGain();
    runGain.gain.setValueAtTime(1, ctx.currentTime);
    runGain.connect(this.getOrCreateMasterBus(ctx));

    const pitchedRunGain = ctx.createGain();
    pitchedRunGain.gain.setValueAtTime(1, ctx.currentTime);
    pitchedRunGain.connect(this.getOrCreatePitchedBus(ctx));

    const pitchedEventsByStep = new Map<number, PitchedEvent[]>();
    const addEventAtStep = (targetStep: number, raw: PitchedEventInput): void => {
      const event = normalizePitchedEvent(raw);
      const list = pitchedEventsByStep.get(targetStep);
      if (list) {
        list.push(event);
      } else {
        pitchedEventsByStep.set(targetStep, [event]);
      }
    };
    for (const rawEvent of spec.events) {
      const normalized = normalizePitchedEvent(rawEvent);
      addEventAtStep(normalized.step, normalized);
    }
    if (spec.bar2Events) {
      for (const rawEvent of spec.bar2Events) {
        const normalized = normalizePitchedEvent(rawEvent);
        addEventAtStep(16 + normalized.step, normalized);
      }
    }

    let resolvePitchedEvents: PitchedEvent[] | undefined;
    if (resolveDownbeat) {
      const step0Events = (spec.events ?? [])
        .map(normalizePitchedEvent)
        .filter((ev) => ev.step === 0)
        .map((ev) => ({
          ...ev,
          durationSteps: Math.min(4, ev.durationSteps),
        }));
      if (step0Events.length > 0) {
        resolvePitchedEvents = step0Events;
      } else if (spec.keyContext) {
        const tonicMidi = 60 + pitchClassToSemitone(spec.keyContext.tonic);
        resolvePitchedEvents = [
          {
            voice: 'keys',
            step: 0,
            notes: [midiToNoteName(tonicMidi, spec.keyContext)],
            durationSteps: 4,
            velocity: 'x',
            strumMs: 0,
          },
        ];
      }
    }

    const introStart = ctx.currentTime + START_EPSILON_SEC;
    let introOffsetSec = 0;
    let maxPitchedEndTime = introStart;

    if (spec.contextIntro?.type === 'drone') {
      const introSec = spec.contextIntro.durationSec ?? 1.4;
      introOffsetSec = introSec;
      const tonicMidi = noteNameToMidi(spec.contextIntro.tonicNote);
      const includeFifth = spec.contextIntro.includeFifth ?? false;
      const droneDuration = introOffsetSec + totalSteps * stepSec;
      if (Number.isFinite(tonicMidi)) {
        const rootHandle = this.voices.triggerPitchedVoice(ctx, pitchedRunGain, {
          family: 'pad',
          midi: tonicMidi,
          startTime: introStart,
          durationSec: droneDuration,
          velocity: 'x',
          polyphonyCount: includeFifth ? 2 : 1,
          isTonicBass: true,
        });
        maxPitchedEndTime = Math.max(maxPitchedEndTime, rootHandle.endTime);
        if (includeFifth) {
          const fifthHandle = this.voices.triggerPitchedVoice(ctx, pitchedRunGain, {
            family: 'pad',
            midi: tonicMidi + 7,
            startTime: introStart,
            durationSec: droneDuration,
            velocity: 'x',
            polyphonyCount: 2,
            gainScale: DRONE_FIFTH_GAIN_SCALE,
            isTonicBass: false,
          });
          maxPitchedEndTime = Math.max(maxPitchedEndTime, fifthHandle.endTime);
        }
      }
    } else if (spec.contextIntro?.type === 'cadence') {
      const introSec = spec.contextIntro.introSec ?? 1.8;
      introOffsetSec = introSec + CADENCE_BREATH_SEC;
      const chords = spec.contextIntro.chords;
      const chordSlot = introSec / chords.length;
      const gateSec = chordSlot * 0.85;
      for (let c = 0; c < chords.length; c += 1) {
        const chord = chords[c]!;
        const chordStart = introStart + c * chordSlot;
        const handles = this.voices.triggerPitchedEvent(
          ctx,
          pitchedRunGain,
          {
            voice: 'keys',
            step: 0,
            notes: chord,
            durationSteps: 4,
            velocity: 'x',
            strumMs: 0,
          },
          {
            startTime: chordStart,
            durationSec: gateSec,
            keysVoice,
            leadVoice,
          },
        );
        for (const h of handles) {
          maxPitchedEndTime = Math.max(maxPitchedEndTime, h.endTime);
        }
      }
    }

    const session: ActiveSession = {
      runId,
      bpm,
      swing,
      loop: false,
      phraseBars,
      totalSteps,
      resolveDownbeat,
      tracks: spec.drums,
      bar2Tracks: spec.bar2Drums,
      getPattern: undefined,
      runGain,
      pitchedRunGain,
      pitchedEventsByStep,
      resolvePitchedEvents,
      keysVoice,
      leadVoice,
      hasBar2Drums,
      maxPitchedEndTime,
      onStepScheduled: undefined,
      onStop: undefined,
    };

    return this.runSessionLoop(ctx, session, introStart + introOffsetSec);
  }

  async start(options: LiveTransportOptions): Promise<boolean> {
    this.stopInternal('replaced');
    const runId = this.runId;

    if (this.env.getVisibilityState() === 'hidden') {
      this.emitDiagnostics();
      return false;
    }

    const ctx = this.getOrCreateContext();
    if (!ctx) {
      this.emitDiagnostics();
      return false;
    }

    try {
      // Android Chrome requires resume() inside every play handler.
      await ctx.resume();
    } catch {
      this.emitDiagnostics();
      return false;
    }
    this.updateAutoLatencyEstimate(true);

    // Abort if stopped, hidden, or context entered a non-running state (e.g. "interrupted").
    if (
      runId !== this.runId ||
      this.env.getVisibilityState() === 'hidden' ||
      ctx.state !== 'running'
    ) {
      this.emitDiagnostics();
      return false;
    }

    const loop = options.loop ?? true;
    const phraseBars: 1 | 2 = options.phraseBars ?? (options.bar2Tracks !== undefined ? 2 : 1);
    const hasBar2 = phraseBars === 2;
    const resolveDownbeat = !loop && hasBar2 ? (options.resolveDownbeat ?? true) : false;
    const totalSteps = loop
      ? Number.POSITIVE_INFINITY
      : computeOneShotTotalSteps({
          bars: options.bars,
          hasBar2,
          resolveDownbeat,
        });

    const bpm = clampBpm(options.bpm);
    const swing = clampSwing(options.swing ?? 0);

    const runGain = ctx.createGain();
    runGain.gain.setValueAtTime(1, ctx.currentTime);
    runGain.connect(this.getOrCreateMasterBus(ctx));

    const session: ActiveSession = {
      runId,
      bpm,
      swing,
      loop,
      phraseBars,
      totalSteps,
      resolveDownbeat,
      tracks: options.tracks,
      bar2Tracks: options.bar2Tracks,
      getPattern: options.getPattern,
      runGain,
      pitchedRunGain: undefined,
      pitchedEventsByStep: undefined,
      resolvePitchedEvents: undefined,
      keysVoice: 'epiano',
      leadVoice: 'square_lead',
      hasBar2Drums: false,
      maxPitchedEndTime: 0,
      onStepScheduled: options.onStepScheduled,
      onStop: options.onStop,
    };

    // Re-anchor every start/restart to currentTime + epsilon so resumed clocks never burst.
    return this.runSessionLoop(ctx, session, ctx.currentTime + START_EPSILON_SEC);
  }

  private runSessionLoop(
    ctx: AudioContextLike,
    session: ActiveSession,
    initialBaseStepTime: number,
  ): boolean {
    const runId = session.runId;
    this.activeSession = session;
    this.currentBpm = session.bpm;
    this.currentSwing = session.swing;
    this.phraseBars = session.phraseBars;
    this.lastTickWallMs = null;

    void this.acquireWakeLock(runId);

    let nextBaseStepTime = initialBaseStepTime;
    let globalStep = 0;
    let lastScheduledTime = nextBaseStepTime;

    this.playhead.start();

    const scheduleAhead = (): void => {
      if (
        runId !== this.runId ||
        this.activeSession !== session ||
        this.env.getVisibilityState() === 'hidden' ||
        ctx.state !== 'running'
      ) {
        if (this.activeSession === session) {
          this.stopInternal(
            this.env.getVisibilityState() === 'hidden'
              ? 'visibility_hidden'
              : 'context_not_running',
          );
        }
        return;
      }

      const wallNow = this.env.now();
      if (this.lastTickWallMs !== null) {
        const intervalMs = wallNow - this.lastTickWallMs;
        this.lastTickIntervalMs = intervalMs;
        const jitter = Math.abs(intervalMs - LOOKAHEAD_INTERVAL_MS);
        if (jitter > this.maxJitterMs) {
          this.maxJitterMs = jitter;
        }
      }
      this.lastTickWallMs = wallNow;

      // Guard against main-thread stalls using actual swung step time so slow swung tempos never false-trigger
      // and no step is ever scheduled in the past.
      const nextScheduledTime = computeScheduledStepTime(
        nextBaseStepTime,
        globalStep,
        session.bpm,
        session.swing,
      );
      if (nextScheduledTime < ctx.currentTime) {
        nextBaseStepTime = ctx.currentTime + START_EPSILON_SEC;
        this.catchUpBurstsPrevented += 1;
      }

      const horizon = ctx.currentTime + SCHEDULE_AHEAD_SEC;
      let scheduledInTick = 0;

      while (session.loop || globalStep < session.totalSteps) {
        const stepBpm = session.bpm;
        const stepSwing = session.swing;
        const stepSec = computeStepDurationSec(stepBpm);
        const scheduledTime = computeScheduledStepTime(
          nextBaseStepTime,
          globalStep,
          stepBpm,
          stepSwing,
        );

        if (scheduledTime > horizon) {
          break;
        }

        const isResolveDownbeat =
          !session.loop &&
          session.resolveDownbeat &&
          globalStep === session.totalSteps - 1;

        const pos = isResolveDownbeat
          ? { stepInPhrase: 0, stepInBar: 0, barIndex: 0 as const }
          : resolveStepPosition(globalStep, session.phraseBars);

        const rawPattern = session.getPattern
          ? session.getPattern(pos.barIndex)
          : pos.barIndex === 1 && session.bar2Tracks
            ? session.bar2Tracks
            : session.tracks;

        let kickOnStep = false;
        if (rawPattern) {
          const parsed = parseDrumPattern(rawPattern);
          for (const track of TRACK_TRIGGER_ORDER) {
            const steps = parsed[track];
            const token = steps?.[pos.stepInBar];
            if (token && token !== '.') {
              if (track === 'kick') {
                kickOnStep = true;
              }
              this.voices.triggerVoice(ctx, session.runGain, track, token, scheduledTime);
            }
          }
        }

        if (session.pitchedRunGain && session.pitchedEventsByStep) {
          const pitchedEvents = isResolveDownbeat
            ? session.resolvePitchedEvents
            : session.pitchedEventsByStep.get(globalStep);
          if (pitchedEvents) {
            for (const ev of pitchedEvents) {
              const handles = this.voices.triggerPitchedEvent(ctx, session.pitchedRunGain, ev, {
                startTime: scheduledTime,
                durationSec: ev.durationSteps * stepSec,
                keysVoice: session.keysVoice,
                leadVoice: session.leadVoice,
                duckForKick: kickOnStep && ev.voice === 'bass',
              });
              for (const h of handles) {
                if (h.endTime > session.maxPitchedEndTime) {
                  session.maxPitchedEndTime = h.endTime;
                }
              }
            }
          }
        }

        const event: ScheduledStepEvent = {
          globalStep,
          stepInPhrase: pos.stepInPhrase,
          stepInBar: pos.stepInBar,
          barIndex: pos.barIndex,
          time: scheduledTime,
          ...(isResolveDownbeat ? { isResolveDownbeat: true } : {}),
        };
        this.ringBuffer.push(event);
        this.scheduledSteps += 1;
        scheduledInTick += 1;
        lastScheduledTime = scheduledTime;
        session.onStepScheduled?.(event);

        nextBaseStepTime += stepSec;
        globalStep += 1;
      }

      if (scheduledInTick > 0) {
        this.emitDiagnostics();
      }

      if (!session.loop && globalStep >= session.totalSteps) {
        if (this.schedulerTimer !== null) {
          this.env.clearInterval(this.schedulerTimer);
          this.schedulerTimer = null;
        }
        const tailEndTime =
          Math.max(lastScheduledTime + 0.45, session.maxPitchedEndTime + 0.1) +
          this.getEffectiveLatencySec();
        const remainingMs = Math.max(50, (tailEndTime - ctx.currentTime) * 1000);
        this.stopTimer = this.env.setTimeout(() => {
          if (runId === this.runId && this.activeSession === session) {
            this.stopInternal('ended');
          }
        }, remainingMs);
      }
    };

    scheduleAhead();
    if (this.activeSession === session && (session.loop || globalStep < session.totalSteps)) {
      this.schedulerTimer = this.env.setInterval(scheduleAhead, LOOKAHEAD_INTERVAL_MS);
    }

    this.emitDiagnostics();
    return true;
  }

  stop(): void {
    this.stopInternal('manual', false);
  }

  dispose(): void {
    this.stopInternal('manual', false);
    this.removeVisibilityListener?.();
    this.removeVisibilityListener = null;
    this.removeDeviceChangeListener?.();
    this.removeDeviceChangeListener = null;
    if (this.ctx && this.boundContextStateHandler && this.ctx.removeEventListener) {
      this.ctx.removeEventListener('statechange', this.boundContextStateHandler);
    }
    this.boundContextStateHandler = null;
    this.diagListeners.clear();
    this.latencyListeners.clear();
  }

  private stopInternal(
    reason: StopReason,
    preserveFanfare = false,
    preserveDrone = false,
  ): void {
    this.runId += 1;
    const prevSession = this.activeSession;
    this.activeSession = null;

    if (this.schedulerTimer !== null) {
      this.env.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    if (this.stopTimer !== null) {
      this.env.clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }
    this.lastTickWallMs = null;

    const immediateDisconnect =
      reason === 'visibility_hidden' || !this.ctx || this.ctx.state !== 'running';

    this.stopCalibrationClickInternal(reason, immediateDisconnect);
    this.stopKeyboardSequenceInternal(reason, immediateDisconnect);

    if (!preserveDrone) {
      this.stopPersistentDroneInternal(reason, immediateDisconnect);
    }

    if (!preserveFanfare) {
      this.stopFanfareInternal(immediateDisconnect);
    }

    if (this.ctx) {
      const now = this.ctx.currentTime;
      // Preserve ringing fanfare or persistent drone voices when explicitly requested.
      if ((!preserveFanfare || this.activeFanfare === null) && !preserveDrone) {
        this.voices.silenceActiveVoices(now);
      }
      this.silenceOneShotGain(immediateDisconnect);
      if (!preserveDrone) {
        this.silencePitchedOneShotGain(immediateDisconnect);
      }
      if (prevSession) {
        const gainsToStop = prevSession.pitchedRunGain
          ? [prevSession.runGain, prevSession.pitchedRunGain]
          : [prevSession.runGain];
        for (const gainNode of gainsToStop) {
          gainNode.gain.cancelScheduledValues(now);
          if (!immediateDisconnect) {
            gainNode.gain.setTargetAtTime(0.0001, now, 0.003);
            this.env.setTimeout(() => {
              try {
                gainNode.disconnect?.();
              } catch {
                // Ignore already-disconnected gain nodes.
              }
            }, 30);
          } else {
            gainNode.gain.setValueAtTime(0.0001, now);
            try {
              gainNode.disconnect?.();
            } catch {
              // Ignore already-disconnected gain nodes.
            }
          }
        }
      }
    } else {
      this.silenceOneShotGain(true);
      this.silencePitchedOneShotGain(true);
      if (prevSession) {
        const gainsToDisconnect = prevSession.pitchedRunGain
          ? [prevSession.runGain, prevSession.pitchedRunGain]
          : [prevSession.runGain];
        for (const gainNode of gainsToDisconnect) {
          try {
            gainNode.disconnect?.();
          } catch {
            // Ignore already-disconnected gain nodes.
          }
        }
      }
    }

    this.playhead.stop();
    if (!preserveDrone) {
      this.releaseWakeLock();
    }

    if (prevSession) {
      prevSession.onStop?.(reason);
    }
    this.emitDiagnostics();
  }

  private stopCalibrationClickInternal(reason: StopReason, immediateDisconnect: boolean): void {
    this.calibrationRunId += 1;
    const wasActive = this.calibrationActive;
    this.calibrationActive = false;
    if (this.calibrationTimer !== null) {
      this.env.clearInterval(this.calibrationTimer);
      this.calibrationTimer = null;
    }
    const gain = this.calibrationGain;
    const ctx = this.calibrationGainCtx;
    const onStop = this.calibrationOnStop;
    this.calibrationGain = null;
    this.calibrationGainCtx = null;
    this.calibrationStartedAt = null;
    this.calibrationBeats = [];
    this.calibrationOnStop = null;

    if (gain) {
      if (ctx && !immediateDisconnect && ctx.state === 'running') {
        const now = ctx.currentTime;
        gain.gain.cancelScheduledValues(now);
        gain.gain.setTargetAtTime(0.0001, now, 0.003);
        this.env.setTimeout(() => {
          try {
            gain.disconnect?.();
          } catch {
            // Ignore already-disconnected gain nodes.
          }
        }, 30);
      } else {
        if (ctx) {
          gain.gain.cancelScheduledValues(ctx.currentTime);
          gain.gain.setValueAtTime(0.0001, ctx.currentTime);
        }
        try {
          gain.disconnect?.();
        } catch {
          // Ignore already-disconnected gain nodes.
        }
      }
    }

    if (onStop && (wasActive || gain !== null)) {
      onStop(reason);
    }
  }

  private stopPersistentDroneInternal(reason: StopReason, immediateDisconnect: boolean): void {
    this.droneRunId += 1;
    const ids = this.droneVoiceIds;
    const gain = this.droneGain;
    const ctx = this.droneGainCtx;
    const onStop = this.droneOnStop;
    this.droneVoiceIds = [];
    this.droneGain = null;
    this.droneGainCtx = null;
    this.droneTonicMidi = null;
    this.droneOnStop = null;

    if (ctx && ids.length > 0) {
      const now = ctx.currentTime;
      for (const id of ids) {
        this.voices.releasePitchedVoice(id, now);
      }
    }

    if (gain) {
      if (ctx && !immediateDisconnect && ctx.state === 'running') {
        const now = ctx.currentTime;
        gain.gain.cancelScheduledValues(now);
        gain.gain.setTargetAtTime(0.0001, now, 0.012);
        this.env.setTimeout(() => {
          try {
            gain.disconnect?.();
          } catch {
            // Ignore already-disconnected gain nodes.
          }
        }, 80);
      } else {
        if (ctx) {
          gain.gain.cancelScheduledValues(ctx.currentTime);
          gain.gain.setValueAtTime(0.0001, ctx.currentTime);
        }
        try {
          gain.disconnect?.();
        } catch {
          // Ignore already-disconnected gain nodes.
        }
      }
    }

    if (onStop && (ids.length > 0 || gain !== null)) {
      onStop(reason);
    }
  }

  private stopKeyboardSequenceInternal(reason: StopReason, immediateDisconnect: boolean): void {
    this.sequenceRunId += 1;
    if (this.sequenceStopTimer !== null) {
      this.env.clearTimeout(this.sequenceStopTimer);
      this.sequenceStopTimer = null;
    }
    const ids = this.sequenceVoiceIds;
    const gain = this.sequenceGain;
    const ctx = this.sequenceGainCtx;
    const onStop = this.sequenceOnStop;
    this.sequenceVoiceIds = [];
    this.sequenceGain = null;
    this.sequenceGainCtx = null;
    this.sequenceOnStop = null;

    if (ctx && ids.length > 0) {
      const now = ctx.currentTime;
      for (const id of ids) {
        this.voices.releasePitchedVoice(id, now);
      }
    }

    if (gain) {
      if (ctx && !immediateDisconnect && ctx.state === 'running') {
        const now = ctx.currentTime;
        gain.gain.cancelScheduledValues(now);
        gain.gain.setTargetAtTime(0.0001, now, 0.003);
        this.env.setTimeout(() => {
          try {
            gain.disconnect?.();
          } catch {
            // Ignore already-disconnected gain nodes.
          }
        }, 30);
      } else {
        if (ctx) {
          gain.gain.cancelScheduledValues(ctx.currentTime);
          gain.gain.setValueAtTime(0.0001, ctx.currentTime);
        }
        try {
          gain.disconnect?.();
        } catch {
          // Ignore already-disconnected gain nodes.
        }
      }
    }

    if (onStop && (ids.length > 0 || gain !== null)) {
      onStop(reason);
    }
  }

  private stopFanfareInternal(immediateDisconnect: boolean): void {
    this.fanfareRunId += 1;
    if (this.fanfareStopTimer !== null) {
      this.env.clearTimeout(this.fanfareStopTimer);
      this.fanfareStopTimer = null;
    }

    const handle = this.activeFanfare;
    this.activeFanfare = null;
    const gain = this.fanfareGain;
    const ctx = this.fanfareGainCtx;
    this.fanfareGain = null;
    this.fanfareGainCtx = null;

    if (handle && this.ctx) {
      handle.stop(this.ctx.currentTime, immediateDisconnect);
    }
    if (handle && this.ctx && this.activeSession === null) {
      this.voices.silenceActiveVoices(this.ctx.currentTime);
    }

    if (!gain) {
      return;
    }
    if (ctx && !immediateDisconnect && ctx.state === 'running') {
      const now = ctx.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0.0001, now, 0.003);
      this.env.setTimeout(() => {
        try {
          gain.disconnect?.();
        } catch {
          // Ignore already-disconnected gain nodes.
        }
      }, 30);
      return;
    }
    if (ctx) {
      gain.gain.cancelScheduledValues(ctx.currentTime);
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    }
    try {
      gain.disconnect?.();
    } catch {
      // Ignore already-disconnected gain nodes.
    }
  }

  private getOrCreateMasterBus(ctx: AudioContextLike): GainNodeLike {
    if (this.masterGain && this.masterBusCtx === ctx) {
      return this.masterGain;
    }
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(MASTER_HEADROOM_GAIN, ctx.currentTime);
    const masterShaper = ctx.createWaveShaper();
    masterShaper.curve = MASTER_SHAPER_CURVE;
    masterGain.connect(masterShaper);
    masterShaper.connect(ctx.destination);
    this.masterGain = masterGain;
    this.masterBusCtx = ctx;
    return masterGain;
  }

  getOrCreatePitchedBus(ctx: AudioContextLike): AudioNodeLike {
    if (this.pitchedBusInput && this.pitchedBusCtx === ctx) {
      return this.pitchedBusInput;
    }
    const hpf = ctx.createBiquadFilter();
    hpf.type = 'highpass';
    hpf.frequency.setValueAtTime(PITCHED_BUS_HPF_HZ, ctx.currentTime);
    hpf.Q.setValueAtTime(PITCHED_BUS_HPF_Q, ctx.currentTime);
    const busGain = ctx.createGain();
    busGain.gain.setValueAtTime(PITCHED_BUS_GAIN, ctx.currentTime);
    hpf.connect(busGain);
    busGain.connect(this.getOrCreateMasterBus(ctx));
    this.pitchedBusInput = hpf;
    this.pitchedBusCtx = ctx;
    return hpf;
  }

  private getOrCreateOneShotGain(ctx: AudioContextLike): GainNodeLike {
    if (this.oneShotGain && this.oneShotGainCtx === ctx) {
      return this.oneShotGain;
    }
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(1, ctx.currentTime);
    gain.connect(this.getOrCreateMasterBus(ctx));
    this.oneShotGain = gain;
    this.oneShotGainCtx = ctx;
    return gain;
  }

  private getOrCreatePitchedOneShotGain(ctx: AudioContextLike): GainNodeLike {
    if (this.pitchedOneShotGain && this.pitchedOneShotGainCtx === ctx) {
      return this.pitchedOneShotGain;
    }
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(1, ctx.currentTime);
    gain.connect(this.getOrCreatePitchedBus(ctx));
    this.pitchedOneShotGain = gain;
    this.pitchedOneShotGainCtx = ctx;
    return gain;
  }

  private silencePitchedOneShotGain(immediateDisconnect: boolean): void {
    const gain = this.pitchedOneShotGain;
    const ctx = this.pitchedOneShotGainCtx;
    this.pitchedOneShotGain = null;
    this.pitchedOneShotGainCtx = null;
    if (!gain) {
      return;
    }
    if (ctx && !immediateDisconnect && ctx.state === 'running') {
      const now = ctx.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0.0001, now, 0.003);
      this.env.setTimeout(() => {
        try {
          gain.disconnect?.();
        } catch {
          // Ignore already-disconnected gain nodes.
        }
      }, 30);
      return;
    }
    if (ctx) {
      gain.gain.cancelScheduledValues(ctx.currentTime);
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    }
    try {
      gain.disconnect?.();
    } catch {
      // Ignore already-disconnected gain nodes.
    }
  }

  private silenceOneShotGain(immediateDisconnect: boolean): void {
    const gain = this.oneShotGain;
    const ctx = this.oneShotGainCtx;
    this.oneShotGain = null;
    this.oneShotGainCtx = null;
    if (!gain) {
      return;
    }
    if (ctx && !immediateDisconnect && ctx.state === 'running') {
      const now = ctx.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0.0001, now, 0.003);
      this.env.setTimeout(() => {
        try {
          gain.disconnect?.();
        } catch {
          // Ignore already-disconnected gain nodes.
        }
      }, 30);
      return;
    }
    if (ctx) {
      gain.gain.cancelScheduledValues(ctx.currentTime);
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    }
    try {
      gain.disconnect?.();
    } catch {
      // Ignore already-disconnected gain nodes.
    }
  }

  private getOrCreateContext(): AudioContextLike | null {
    this.ensureVisibilityListener();
    this.ensureDeviceChangeListener();
    if (!this.ctx || this.ctx.state === 'closed') {
      if (this.ctx && this.boundContextStateHandler && this.ctx.removeEventListener) {
        this.ctx.removeEventListener('statechange', this.boundContextStateHandler);
      }
      this.boundContextStateHandler = null;
      this.masterGain = null;
      this.masterBusCtx = null;
      this.pitchedBusInput = null;
      this.pitchedBusCtx = null;
      this.oneShotGain = null;
      this.oneShotGainCtx = null;
      this.pitchedOneShotGain = null;
      this.pitchedOneShotGainCtx = null;
      this.droneGain = null;
      this.droneGainCtx = null;
      this.droneVoiceIds = [];
      this.droneTonicMidi = null;
      this.droneOnStop = null;
      this.sequenceGain = null;
      this.sequenceGainCtx = null;
      this.sequenceVoiceIds = [];
      this.sequenceOnStop = null;
      if (this.sequenceStopTimer !== null) {
        this.env.clearTimeout(this.sequenceStopTimer);
        this.sequenceStopTimer = null;
      }
      this.calibrationActive = false;
      if (this.calibrationTimer !== null) {
        this.env.clearInterval(this.calibrationTimer);
        this.calibrationTimer = null;
      }
      this.calibrationGain = null;
      this.calibrationGainCtx = null;
      this.calibrationStartedAt = null;
      this.calibrationBeats = [];
      this.calibrationOnStop = null;
      this.fanfareGain = null;
      this.fanfareGainCtx = null;
      this.activeFanfare = null;
      if (this.fanfareStopTimer !== null) {
        this.env.clearTimeout(this.fanfareStopTimer);
        this.fanfareStopTimer = null;
      }

      let created: AudioContextLike | null = null;
      try {
        created = this.env.createAudioContext();
      } catch {
        return null;
      }
      if (!created) {
        return null;
      }
      this.ctx = created;
      this.voices.resetContextCache();
      this.getOrCreateMasterBus(created);
      this.updateAutoLatencyEstimate(true);
      if (created.addEventListener) {
        const onStateChange = (): void => {
          if (this.ctx !== created) {
            return;
          }
          if (
            created.state !== 'running' &&
            (this.hasActiveAudio() || this.activeFanfare !== null)
          ) {
            this.updateAutoLatencyEstimate(false);
            this.stopInternal('context_not_running', false);
          } else {
            this.updateAutoLatencyEstimate(true);
            this.emitDiagnostics();
          }
        };
        this.boundContextStateHandler = onStateChange;
        created.addEventListener('statechange', onStateChange);
      }
    }
    return this.ctx;
  }

  private ensureVisibilityListener(): void {
    if (this.removeVisibilityListener) {
      return;
    }
    this.removeVisibilityListener = this.env.addVisibilityListener(() => {
      if (this.env.getVisibilityState() === 'hidden') {
        if (this.hasActiveAudio() || this.activeFanfare !== null) {
          if (this.activeSession !== null) {
            this.visibilityStops += 1;
          }
          this.stopInternal('visibility_hidden', false);
        } else {
          // Invalidate any in-flight play/calibration/fanfare calls awaiting resume() and silence ringing voices.
          this.runId += 1;
          this.droneRunId += 1;
          this.sequenceRunId += 1;
          this.calibrationRunId += 1;
          this.fanfareRunId += 1;
          if (this.ctx) {
            this.voices.silenceActiveVoices(this.ctx.currentTime);
          }
          this.silenceOneShotGain(true);
          this.silencePitchedOneShotGain(true);
          this.stopCalibrationClickInternal('visibility_hidden', true);
          this.stopPersistentDroneInternal('visibility_hidden', true);
          this.stopKeyboardSequenceInternal('visibility_hidden', true);
          this.stopFanfareInternal(true);
          this.releaseWakeLock();
          this.emitDiagnostics();
        }
        if (this.ctx && this.ctx.state !== 'closed' && this.ctx.state !== 'suspended') {
          void this.ctx.suspend().then(
            () => this.emitDiagnostics(),
            () => this.emitDiagnostics(),
          );
        }
      }
    });
  }

  private ensureDeviceChangeListener(): void {
    if (this.removeDeviceChangeListener) {
      return;
    }
    this.removeDeviceChangeListener = this.env.addDeviceChangeListener(() => {
      this.updateAutoLatencyEstimate(true);
    });
  }

  private updateAutoLatencyEstimate(emitOnChange: boolean): void {
    const next = estimateContextAutoLatency(this.ctx);
    const prev = this.autoLatencyEstimate;
    const changed =
      next.baseLatencyMs !== prev.baseLatencyMs ||
      next.outputLatencyMs !== prev.outputLatencyMs ||
      next.autoLatencyMs !== prev.autoLatencyMs ||
      next.autoLatencySupported !== prev.autoLatencySupported ||
      next.outputLatencySupported !== prev.outputLatencySupported;
    this.autoLatencyEstimate = next;
    if (changed && emitOnChange) {
      this.emitLatencyStatus(this.getLatencyStatus());
      this.emitDiagnostics();
    }
  }

  private emitLatencyStatus(status: AudioLatencyStatus): void {
    if (this.latencyListeners.size === 0) {
      return;
    }
    for (const listener of this.latencyListeners) {
      listener(status);
    }
  }

  private async acquireWakeLock(expectedRunId: number): Promise<void> {
    if (!this.env.hasWakeLockSupport()) {
      this.wakeLockStatus = 'unsupported';
      this.emitDiagnostics();
      return;
    }
    if (this.wakeLock) {
      return;
    }
    try {
      const sentinel = await this.env.requestWakeLock();
      if (expectedRunId !== this.runId || !this.hasActiveAudio()) {
        void sentinel.release().catch(() => {});
        return;
      }
      this.wakeLock = sentinel;
      this.wakeLockStatus = 'active';
      sentinel.addEventListener?.('release', () => {
        if (this.wakeLock === sentinel) {
          this.wakeLock = null;
          this.wakeLockStatus = 'released';
          this.emitDiagnostics();
        }
      });
      this.emitDiagnostics();
    } catch {
      if (expectedRunId === this.runId) {
        this.wakeLockStatus = 'error';
        this.emitDiagnostics();
      }
    }
  }

  private releaseWakeLock(): void {
    const current = this.wakeLock;
    this.wakeLock = null;
    if (current) {
      this.wakeLockStatus = 'released';
      void current.release().catch(() => {
        // Wake Lock release can throw if already released by the OS.
      });
    } else if (this.env.hasWakeLockSupport() && this.wakeLockStatus === 'active') {
      this.wakeLockStatus = 'released';
    }
  }

  private emitDiagnostics(): void {
    if (this.diagListeners.size === 0) {
      return;
    }
    const snapshot = this.getDiagnostics();
    for (const listener of this.diagListeners) {
      listener(snapshot);
    }
  }
}

let sharedEngine: AudioEngine | null = null;

export function getSharedAudioEngine(): AudioEngine {
  if (!sharedEngine) {
    sharedEngine = new AudioEngine();
  }
  return sharedEngine;
}

export async function playPatternAudio(spec: AudioSpecInput): Promise<void> {
  await getSharedAudioEngine().playAudio(spec);
}

export const playAudioSpec = playPatternAudio;

export async function startLoopAudio(options: LiveTransportOptions): Promise<boolean> {
  return getSharedAudioEngine().start(options);
}

export function stopPatternAudio(): void {
  getSharedAudioEngine().stopTransport();
}

export async function playCelebrationFanfare(kind: FanfareKind): Promise<boolean> {
  return getSharedAudioEngine().playFanfare(kind);
}

export function stopCelebrationFanfare(): void {
  getSharedAudioEngine().stopFanfare();
}

export function updateLiveFeel(update: LiveFeelUpdate): void {
  getSharedAudioEngine().updateFeel(update);
}

export function updateLivePatterns(update: LivePatternUpdate): void {
  getSharedAudioEngine().updatePatterns(update);
}

export async function triggerVoiceAudition(
  track: DrumTrackName,
  token: DrumVelocityChar = 'x',
): Promise<boolean> {
  return getSharedAudioEngine().triggerOneShotVoice(track, token);
}

export function attachPlayhead(targets: PlayheadDomTargets): () => void {
  return getSharedAudioEngine().attachPlayhead(targets);
}

export function getAudioDiagnostics(): AudioDiagnostics {
  return getSharedAudioEngine().getDiagnostics();
}

export function subscribeAudioDiagnostics(
  listener: (diag: AudioDiagnostics) => void,
): () => void {
  return getSharedAudioEngine().subscribeDiagnostics(listener);
}

export function resetAudioDiagnostics(): void {
  getSharedAudioEngine().resetDiagnosticsCounters();
}

export function getAudioCurrentTime(): number | null {
  return getSharedAudioEngine().getCurrentTime();
}

export function getVisualAudioCurrentTime(): number | null {
  return getSharedAudioEngine().getVisualAudioCurrentTime();
}

export function setAudioLatencyConfig(config: Partial<AudioLatencyConfig>): AudioLatencyStatus {
  return getSharedAudioEngine().setLatencyConfig(config);
}

export function getAudioLatencyStatus(): AudioLatencyStatus {
  return getSharedAudioEngine().getLatencyStatus();
}

export function subscribeAudioLatencyStatus(
  listener: (status: AudioLatencyStatus) => void,
): () => void {
  return getSharedAudioEngine().subscribeLatencyStatus(listener);
}

export function refreshAudioLatencyEstimate(): AudioLatencyStatus {
  return getSharedAudioEngine().refreshLatencyEstimate();
}

export async function startCalibrationClick(options?: CalibrationClickOptions): Promise<boolean> {
  return getSharedAudioEngine().startCalibrationClick(options);
}

export function stopCalibrationClick(): void {
  getSharedAudioEngine().stopCalibrationClick();
}

export function isCalibrationClickActive(): boolean {
  return getSharedAudioEngine().isCalibrationClickActive();
}

export function getCalibrationClickSchedule(): CalibrationClickSchedule {
  return getSharedAudioEngine().getCalibrationClickSchedule();
}

export async function triggerKeyboardNote(
  options: TriggerPitchedNoteOptions,
): Promise<ScheduledNoteWindow | null> {
  return getSharedAudioEngine().triggerPitchedNote(options);
}

export async function startKeyboardDrone(
  options: PersistentDroneOptions,
): Promise<boolean> {
  return getSharedAudioEngine().startPersistentDrone(options);
}

export function stopKeyboardDrone(): void {
  getSharedAudioEngine().stopPersistentDrone();
}

export async function playKeyboardSequence(
  options: KeyboardPlaybackOptions,
): Promise<boolean> {
  return getSharedAudioEngine().playKeyboardSequence(options);
}
