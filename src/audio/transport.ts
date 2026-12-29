import type {
  DrumPattern,
  DrumTrackName,
  DrumVelocityChar,
  PatternAudioSpecInput,
} from '../contract/index.ts';
import { PlayheadTracker, StepRingBuffer } from './playhead.ts';
import {
  clampBpm,
  clampSwing,
  computeOneShotTotalSteps,
  computeScheduledStepTime,
  computeStepDurationSec,
  parseDrumPattern,
  resolveStepPosition,
} from './timing.ts';
import {
  LOOKAHEAD_INTERVAL_MS,
  SCHEDULE_AHEAD_SEC,
  START_EPSILON_SEC,
  TRACK_TRIGGER_ORDER,
} from './types.ts';
import type {
  AudioContextLike,
  AudioContextStateExtended,
  AudioDiagnostics,
  AudioEngineEnv,
  GainNodeLike,
  LiveFeelUpdate,
  LivePatternUpdate,
  LiveTransportOptions,
  PlayheadDomTargets,
  ScheduledStepEvent,
  StopReason,
  WakeLockSentinelLike,
  WakeLockStatus,
} from './types.ts';
import { VoiceBank, createTanhCurve } from './voices.ts';
import { scheduleFanfare } from './fanfare.ts';
import type { FanfareHandle, FanfareKind } from './fanfare.ts';

// Master bus adds headroom and gentle soft-clipping so stacked accent hits never hard-clip the DAC.
export const MASTER_HEADROOM_GAIN = 0.62;
const MASTER_SHAPER_CURVE = createTanhCurve(1.25);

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
  tracks: DrumPattern;
  bar2Tracks: DrumPattern | undefined;
  getPattern: ((barIndex: 0 | 1) => DrumPattern) | undefined;
  runGain: GainNodeLike;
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

  private ctx: AudioContextLike | null = null;
  private masterGain: GainNodeLike | null = null;
  private masterBusCtx: AudioContextLike | null = null;
  private oneShotGain: GainNodeLike | null = null;
  private oneShotGainCtx: AudioContextLike | null = null;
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
  private boundContextStateHandler: (() => void) | null = null;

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
      () => (this.ctx && this.ctx.state === 'running' ? this.ctx.currentTime : null),
      {
        requestAnimationFrame: this.env.requestAnimationFrame,
        cancelAnimationFrame: this.env.cancelAnimationFrame,
      },
    );
  }

  getDiagnostics(): AudioDiagnostics {
    return {
      audioState: normalizeAudioState(this.ctx?.state),
      isPlaying: this.activeSession !== null,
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

  getVoiceBank(): VoiceBank {
    return this.voices;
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
      onStepScheduled: options.onStepScheduled,
      onStop: options.onStop,
    };

    this.activeSession = session;
    this.currentBpm = bpm;
    this.currentSwing = swing;
    this.phraseBars = phraseBars;
    this.lastTickWallMs = null;

    void this.acquireWakeLock(runId);

    // Re-anchor every start/restart to currentTime + epsilon so resumed clocks never burst.
    let nextBaseStepTime = ctx.currentTime + START_EPSILON_SEC;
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

        const parsed = parseDrumPattern(rawPattern);
        for (const track of TRACK_TRIGGER_ORDER) {
          const steps = parsed[track];
          const token = steps?.[pos.stepInBar];
          if (token && token !== '.') {
            this.voices.triggerVoice(ctx, session.runGain, track, token, scheduledTime);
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
        const remainingMs = Math.max(50, (lastScheduledTime - ctx.currentTime + 0.45) * 1000);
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
    if (this.ctx && this.boundContextStateHandler && this.ctx.removeEventListener) {
      this.ctx.removeEventListener('statechange', this.boundContextStateHandler);
    }
    this.boundContextStateHandler = null;
    this.diagListeners.clear();
  }

  private stopInternal(reason: StopReason, preserveFanfare = false): void {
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

    if (!preserveFanfare) {
      this.stopFanfareInternal(immediateDisconnect);
    }

    if (this.ctx) {
      const now = this.ctx.currentTime;
      // Preserve ringing fanfare voices when unmounting a block right after triggering lesson fanfare.
      if (!preserveFanfare || this.activeFanfare === null) {
        this.voices.silenceActiveVoices(now);
      }
      this.silenceOneShotGain(immediateDisconnect);
      if (prevSession) {
        prevSession.runGain.gain.cancelScheduledValues(now);
        if (!immediateDisconnect) {
          prevSession.runGain.gain.setTargetAtTime(0.0001, now, 0.003);
          const gainToDisconnect = prevSession.runGain;
          this.env.setTimeout(() => {
            try {
              gainToDisconnect.disconnect?.();
            } catch {
              // Ignore already-disconnected gain nodes.
            }
          }, 30);
        } else {
          prevSession.runGain.gain.setValueAtTime(0.0001, now);
          try {
            prevSession.runGain.disconnect?.();
          } catch {
            // Ignore already-disconnected gain nodes.
          }
        }
      }
    } else {
      this.silenceOneShotGain(true);
      if (prevSession) {
        try {
          prevSession.runGain.disconnect?.();
        } catch {
          // Ignore already-disconnected gain nodes.
        }
      }
    }

    this.playhead.stop();
    this.releaseWakeLock();

    if (prevSession) {
      prevSession.onStop?.(reason);
    }
    this.emitDiagnostics();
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
    if (!this.ctx || this.ctx.state === 'closed') {
      if (this.ctx && this.boundContextStateHandler && this.ctx.removeEventListener) {
        this.ctx.removeEventListener('statechange', this.boundContextStateHandler);
      }
      this.boundContextStateHandler = null;
      this.masterGain = null;
      this.masterBusCtx = null;
      this.oneShotGain = null;
      this.oneShotGainCtx = null;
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
      if (created.addEventListener) {
        const onStateChange = (): void => {
          if (this.ctx !== created) {
            return;
          }
          if (
            created.state !== 'running' &&
            (this.activeSession !== null || this.activeFanfare !== null)
          ) {
            this.stopInternal('context_not_running', false);
          } else {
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
        if (this.activeSession !== null || this.activeFanfare !== null) {
          if (this.activeSession !== null) {
            this.visibilityStops += 1;
          }
          this.stopInternal('visibility_hidden', false);
        } else {
          // Invalidate any in-flight start()/triggerOneShotVoice()/playFanfare() awaiting resume() and silence ringing voices.
          this.runId += 1;
          this.fanfareRunId += 1;
          if (this.ctx) {
            this.voices.silenceActiveVoices(this.ctx.currentTime);
          }
          this.silenceOneShotGain(true);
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
      if (expectedRunId !== this.runId || this.activeSession === null) {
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

export async function playPatternAudio(spec: PatternAudioSpecInput): Promise<void> {
  await getSharedAudioEngine().playPattern(spec);
}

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
