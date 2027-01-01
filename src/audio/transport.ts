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
  AudioNodeLike,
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

  private ctx: AudioContextLike | null = null;
  private masterGain: GainNodeLike | null = null;
  private masterBusCtx: AudioContextLike | null = null;
  private pitchedBusInput: AudioNodeLike | null = null;
  private pitchedBusCtx: AudioContextLike | null = null;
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
        const tailEndTime = Math.max(lastScheduledTime + 0.45, session.maxPitchedEndTime + 0.1);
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
      this.pitchedBusInput = null;
      this.pitchedBusCtx = null;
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
