import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  AudioEngine,
  CALIBRATION_CLICK_BPM,
  CALIBRATION_CLICK_HISTORY_LIMIT,
  CALIBRATION_CLICK_INTERVAL_SEC,
  MAX_AUDIO_LATENCY_MS,
  MIN_AUDIO_LATENCY_MS,
  PLAYHEAD_RING_CAPACITY,
  PlayheadTracker,
  START_EPSILON_SEC,
  StepRingBuffer,
  clampAudioLatencyMs,
  computeAudioLatencyStatus,
  computeCalibrationBlinkSnapshot,
  computeTapCalibration,
  estimateContextAutoLatency,
  matchTapToBeatOffsetMs,
} from '../../src/audio/index.ts';
import type {
  AudioBufferLike,
  AudioBufferSourceNodeLike,
  AudioContextLike,
  AudioLatencyStatus,
  AudioNodeLike,
  AudioParamLike,
  BiquadFilterNodeLike,
  CalibrationBeatEvent,
  GainNodeLike,
  OscillatorNodeLike,
  PlayheadElementLike,
  ScheduledStepEvent,
  StopReason,
  WakeLockSentinelLike,
  WaveShaperNodeLike,
} from '../../src/audio/index.ts';
import { evaluateSoundingNoteWindows } from '../../src/blocks/piano_keyboard/model.ts';
import type { TrackedNoteWindow } from '../../src/blocks/piano_keyboard/model.ts';
import { SettingsSchema } from '../../src/contract/index.ts';
import { createDefaultSettings } from '../../src/engine/runner.ts';

class FakeAudioParam implements AudioParamLike {
  value = 0;
  setValueAtTime(value: number): void {
    this.value = value;
  }
  linearRampToValueAtTime(): void {}
  exponentialRampToValueAtTime(): void {}
  setTargetAtTime(): void {}
  cancelScheduledValues(): void {}
}

class FakeGainNode implements GainNodeLike {
  readonly gain = new FakeAudioParam();
  disconnected = false;
  constructor() {
    this.gain.value = 1;
  }
  connect(): void {}
  disconnect(): void {
    this.disconnected = true;
  }
}

class FakeBiquadFilterNode implements BiquadFilterNodeLike {
  type: BiquadFilterType = 'lowpass';
  readonly frequency = new FakeAudioParam();
  readonly Q = new FakeAudioParam();
  connect(): void {}
}

class FakeOscillatorNode implements OscillatorNodeLike {
  type: OscillatorType = 'sine';
  readonly frequency = new FakeAudioParam();
  startedAt: number | null = null;
  stoppedAt: number[] = [];
  connect(): void {}
  start(when = 0): void {
    this.startedAt = when;
  }
  stop(when = 0): void {
    this.stoppedAt.push(when);
  }
}

class FakeBufferSourceNode implements AudioBufferSourceNodeLike {
  buffer: AudioBufferLike | null = null;
  startedAt: number | null = null;
  connect(): void {}
  start(when = 0): void {
    this.startedAt = when;
  }
  stop(): void {}
}

class FakeWaveShaperNode implements WaveShaperNodeLike {
  curve: Float32Array<ArrayBuffer> | null = null;
  connect(): void {}
}

class FakeAudioContext implements AudioContextLike {
  state = 'suspended';
  currentTime = 0;
  sampleRate = 48000;
  baseLatency: number | undefined = undefined;
  outputLatency: number | undefined = undefined;
  readonly destination: AudioNodeLike = { connect: () => {} };

  resumeCalls = 0;
  suspendCalls = 0;
  nextResumeState: string | null = 'running';
  resumeHook: (() => Promise<void>) | null = null;
  readonly oscs: FakeOscillatorNode[] = [];
  private readonly stateListeners = new Set<() => void>();

  getOutputTimestamp() {
    return { contextTime: this.currentTime, performanceTime: this.currentTime * 1000 };
  }

  async resume(): Promise<void> {
    this.resumeCalls += 1;
    if (this.resumeHook) {
      await this.resumeHook();
    }
    if (this.nextResumeState !== null) {
      this.state = this.nextResumeState;
    }
  }

  async suspend(): Promise<void> {
    this.suspendCalls += 1;
    this.state = 'suspended';
  }

  setState(next: string): void {
    this.state = next;
    for (const listener of this.stateListeners) {
      listener();
    }
  }

  createBuffer(_channels: number, length: number, sampleRate: number): AudioBufferLike {
    const data = new Float32Array(length);
    return {
      sampleRate,
      length,
      getChannelData: () => data,
    };
  }

  createBufferSource(): AudioBufferSourceNodeLike {
    return new FakeBufferSourceNode();
  }

  createOscillator(): OscillatorNodeLike {
    const osc = new FakeOscillatorNode();
    this.oscs.push(osc);
    return osc;
  }

  createBiquadFilter(): BiquadFilterNodeLike {
    return new FakeBiquadFilterNode();
  }

  createGain(): GainNodeLike {
    return new FakeGainNode();
  }

  createWaveShaper(): WaveShaperNodeLike {
    return new FakeWaveShaperNode();
  }

  addEventListener(type: string, listener: () => void): void {
    if (type === 'statechange') {
      this.stateListeners.add(listener);
    }
  }

  removeEventListener(type: string, listener: () => void): void {
    if (type === 'statechange') {
      this.stateListeners.delete(listener);
    }
  }
}

class FakeElement implements PlayheadElementLike {
  readonly classes = new Set<string>();
  readonly classList = {
    add: (...tokens: string[]) => {
      for (const token of tokens) this.classes.add(token);
    },
    remove: (...tokens: string[]) => {
      for (const token of tokens) this.classes.delete(token);
    },
  };
}

function createHarness(initialCtx?: FakeAudioContext) {
  const ctx = initialCtx ?? new FakeAudioContext();
  let visibilityState: DocumentVisibilityState = 'visible';
  let visibilityCb: (() => void) | null = null;
  let deviceChangeCb: (() => void) | null = null;
  let deviceChangeRemoved = false;
  let wallMs = 1000;
  let nextTimerId = 1;
  const intervals = new Map<number, () => void>();
  const timeouts = new Map<number, { fn: () => void; ms: number }>();
  const rafs = new Map<number, (ts: number) => void>();

  const wakeSentinel: WakeLockSentinelLike = {
    release: async () => {},
  };

  const engine = new AudioEngine({
    createAudioContext: () => ctx,
    setInterval: (fn) => {
      const id = nextTimerId++;
      intervals.set(id, fn);
      return id;
    },
    clearInterval: (id) => {
      intervals.delete(id);
    },
    setTimeout: (fn, ms) => {
      const id = nextTimerId++;
      timeouts.set(id, { fn, ms });
      return id;
    },
    clearTimeout: (id) => {
      timeouts.delete(id);
    },
    now: () => wallMs,
    hasWakeLockSupport: () => true,
    requestWakeLock: async () => wakeSentinel,
    getVisibilityState: () => visibilityState,
    addVisibilityListener: (cb) => {
      visibilityCb = cb;
      return () => {
        visibilityCb = null;
      };
    },
    addDeviceChangeListener: (cb) => {
      deviceChangeCb = cb;
      return () => {
        deviceChangeCb = null;
        deviceChangeRemoved = true;
      };
    },
    requestAnimationFrame: (cb) => {
      const id = nextTimerId++;
      rafs.set(id, cb);
      return id;
    },
    cancelAnimationFrame: (id) => {
      rafs.delete(id);
    },
  });

  return {
    ctx,
    engine,
    intervals,
    timeouts,
    setVisibility(next: DocumentVisibilityState) {
      visibilityState = next;
      visibilityCb?.();
    },
    fireDeviceChange() {
      deviceChangeCb?.();
    },
    isDeviceChangeRemoved() {
      return deviceChangeRemoved;
    },
    tickIntervals(advanceAudioSec = 0.025) {
      ctx.currentTime += advanceAudioSec;
      wallMs += advanceAudioSec * 1000;
      for (const fn of [...intervals.values()]) {
        fn();
      }
    },
  };
}

describe('settings schema & default latency config', () => {
  it('parses legacy settings omitting audio latency fields with safe defaults', () => {
    const legacy = SettingsSchema.parse({
      version: 1,
      githubOwner: 'FiniteZombie',
      githubRepo: 'learn-hub',
      dailyGoalXp: 50,
      themeMode: 'light',
    });
    assert.equal(legacy.audioLatencyMode, 'auto');
    assert.equal(legacy.manualAudioLatencyMs, 0);

    const defaults = createDefaultSettings();
    assert.equal(defaults.audioLatencyMode, 'auto');
    assert.equal(defaults.manualAudioLatencyMs, 0);
  });

  it('rounds and clamps manualAudioLatencyMs into 0..600', () => {
    assert.equal(MIN_AUDIO_LATENCY_MS, 0);
    assert.equal(MAX_AUDIO_LATENCY_MS, 600);
    assert.equal(SettingsSchema.parse({ version: 1, manualAudioLatencyMs: -120 }).manualAudioLatencyMs, 0);
    assert.equal(SettingsSchema.parse({ version: 1, manualAudioLatencyMs: 999 }).manualAudioLatencyMs, 600);
    assert.equal(SettingsSchema.parse({ version: 1, manualAudioLatencyMs: 214.4 }).manualAudioLatencyMs, 214);
    assert.equal(SettingsSchema.parse({ version: 1, manualAudioLatencyMs: 214.6 }).manualAudioLatencyMs, 215);
    assert.equal(clampAudioLatencyMs(Number.NaN), 0);
    assert.equal(clampAudioLatencyMs(Number.POSITIVE_INFINITY), 0);
  });
});

describe('auto latency estimation and devicechange refresh', () => {
  it('handles missing, zero, NaN, negative, partial, and clamped latency values honestly', () => {
    assert.deepEqual(estimateContextAutoLatency(null), {
      baseLatencyMs: 0,
      outputLatencyMs: 0,
      autoLatencyMs: 0,
      autoLatencySupported: false,
      outputLatencySupported: false,
    });

    assert.deepEqual(
      estimateContextAutoLatency({ baseLatency: Number.NaN, outputLatency: -0.25 }),
      {
        baseLatencyMs: 0,
        outputLatencyMs: 0,
        autoLatencyMs: 0,
        autoLatencySupported: false,
        outputLatencySupported: false,
      },
    );

    assert.deepEqual(estimateContextAutoLatency({ baseLatency: 0, outputLatency: 0 }), {
      baseLatencyMs: 0,
      outputLatencyMs: 0,
      autoLatencyMs: 0,
      autoLatencySupported: false,
      outputLatencySupported: false,
    });

    assert.deepEqual(estimateContextAutoLatency({ baseLatency: 0.012, outputLatency: 0 }), {
      baseLatencyMs: 12,
      outputLatencyMs: 0,
      autoLatencyMs: 12,
      autoLatencySupported: true,
      outputLatencySupported: false,
    });

    assert.deepEqual(estimateContextAutoLatency({ baseLatency: 0.01, outputLatency: 0.185 }), {
      baseLatencyMs: 10,
      outputLatencyMs: 185,
      autoLatencyMs: 195,
      autoLatencySupported: true,
      outputLatencySupported: true,
    });

    const capped = estimateContextAutoLatency({ baseLatency: 0.05, outputLatency: 0.8 });
    assert.equal(capped.autoLatencyMs, 600);
    assert.equal(capped.autoLatencySupported, true);

    const status = computeAudioLatencyStatus(
      { mode: 'manual', manualLatencyMs: 225 },
      {
        baseLatencyMs: 10,
        outputLatencyMs: 180,
        autoLatencyMs: 190,
        autoLatencySupported: true,
        outputLatencySupported: true,
      },
    );
    assert.equal(status.effectiveLatencyMs, 225);
    assert.equal(status.effectiveLatencySec, 0.225);
  });

  it('refreshes auto latency on context create, resume, and devicechange, and cleans up on dispose', async () => {
    const { ctx, engine, fireDeviceChange, isDeviceChangeRemoved } = createHarness();
    ctx.baseLatency = 0.01;
    ctx.outputLatency = 0.14;

    const snapshots: AudioLatencyStatus[] = [];
    const unsubscribe = engine.subscribeLatencyStatus((s) => snapshots.push(s));
    assert.equal(snapshots.length, 1);
    assert.equal(snapshots[0]?.autoLatencySupported, false);
    assert.equal(snapshots[0]?.effectiveLatencyMs, 0);

    await engine.start({
      tracks: { kick: 'X...|....|X...|....' },
      bpm: 100,
      loop: true,
    });
    assert.equal(engine.getLatencyStatus().autoLatencyMs, 150);
    assert.equal(engine.getLatencyStatus().autoLatencySupported, true);
    assert.equal(engine.getLatencyStatus().effectiveLatencyMs, 150);
    assert.equal(engine.getDiagnostics().effectiveLatencyMs, 150);

    // Simulate switching from wired to Bluetooth headphones triggering devicechange.
    ctx.outputLatency = 0.24;
    fireDeviceChange();
    assert.equal(engine.getLatencyStatus().autoLatencyMs, 250);
    assert.equal(engine.getLatencyStatus().effectiveLatencyMs, 250);

    // Switching to manual overrides effective latency without losing auto estimate.
    engine.setLatencyConfig({ mode: 'manual', manualLatencyMs: 180 });
    assert.equal(engine.getLatencyStatus().autoLatencyMs, 250);
    assert.equal(engine.getLatencyStatus().manualAudioLatencyMs, 180);
    assert.equal(engine.getLatencyStatus().effectiveLatencyMs, 180);

    // Resume refreshes updated latency if output changed while suspended.
    engine.stop();
    ctx.outputLatency = 0.04;
    await engine.triggerOneShotVoice('kick', 'x');
    assert.equal(engine.getLatencyStatus().autoLatencyMs, 50);
    assert.equal(engine.getLatencyStatus().effectiveLatencyMs, 180);

    unsubscribe();
    engine.dispose();
    assert.equal(isDeviceChangeRemoved(), true);
  });
});

describe('PlayheadTracker delayed visual sync', () => {
  it('holds visual playhead before first compensated step and aligns highlights with latency', async () => {
    const { ctx, engine, tickIntervals } = createHarness();
    ctx.currentTime = 0;
    engine.setLatencyConfig({ mode: 'manual', manualLatencyMs: 200 });

    const seenSteps: ScheduledStepEvent[] = [];
    const stepEls = Array.from({ length: 16 }, () => new FakeElement());
    engine.attachPlayhead({
      getStepElements: (stepInBar) => [stepEls[stepInBar]],
      onStepChange: (ev) => {
        if (ev) seenSteps.push(ev);
      },
    });

    await engine.start({
      tracks: { kick: 'X...|X...|X...|X...' },
      bpm: 120,
      loop: true,
    });

    // Step 0 scheduled at 0.03s; with 200ms latency it should not flash until ctx.currentTime >= 0.23s.
    assert.equal(engine.getVisualAudioCurrentTime(), -0.2);
    assert.equal(engine.flushPlayheadFrame(), null);
    assert.equal(seenSteps.length, 0);

    // Advance in normal 25ms ticks up to 0.225s (visual time = 0.025s < 0.03s).
    for (let i = 0; i < 9; i += 1) {
      tickIntervals(0.025);
      assert.equal(engine.flushPlayheadFrame(), null);
    }
    assert.equal(seenSteps.length, 0);

    // Next 25ms tick reaches ctx.currentTime = 0.25s (visual time = 0.05s >= 0.03s -> step 0 due!).
    tickIntervals(0.025);
    const due0 = engine.flushPlayheadFrame();
    assert.ok(due0);
    assert.equal(due0.globalStep, 0);
    assert.equal(stepEls[0]!.classes.has('is-playhead'), true);

    // Step 1 at 120 BPM is 0.125s later (scheduled at 0.155s -> visually due at 0.355s).
    for (let i = 0; i < 4; i += 1) {
      tickIntervals(0.025); // up to 0.35s -> visualTime = 0.15s < 0.155s
      assert.equal(engine.flushPlayheadFrame(), null);
    }
    tickIntervals(0.025); // 0.375s -> visualTime = 0.175s >= 0.155s
    const due1 = engine.flushPlayheadFrame();
    assert.ok(due1);
    assert.equal(due1.globalStep, 1);
    assert.equal(stepEls[0]!.classes.has('is-playhead'), false);
    assert.equal(stepEls[1]!.classes.has('is-playhead'), true);

    engine.dispose();
  });

  it('handles max 600ms visual delay at 220 BPM without ring-buffer overflow or dropped steps', async () => {
    assert.ok(PLAYHEAD_RING_CAPACITY >= 64);
    const { ctx, engine, tickIntervals } = createHarness();
    ctx.currentTime = 1.0;
    engine.setLatencyConfig({ mode: 'manual', manualLatencyMs: 600 });

    const scheduled: ScheduledStepEvent[] = [];
    const visualSteps: ScheduledStepEvent[] = [];
    engine.attachPlayhead({
      onStepChange: (ev) => {
        if (ev) visualSteps.push(ev);
      },
    });

    await engine.start({
      tracks: { hat: 'xxxx|xxxx|xxxx|xxxx' },
      bpm: 220,
      loop: true,
      onStepScheduled: (ev) => scheduled.push(ev),
    });

    // At 220 BPM each 16th step is ~68.18ms. Advance 2.5s in 25ms scheduler ticks while flushing frames.
    for (let i = 0; i < 100; i += 1) {
      tickIntervals(0.025);
      engine.flushPlayheadFrame();
    }

    assert.ok(scheduled.length >= 32, `expected >= 32 scheduled steps, got ${scheduled.length}`);
    assert.ok(visualSteps.length >= 24, `expected >= 24 visual steps, got ${visualSteps.length}`);
    // Verify monotonic, gap-free visual step progression (no ring overflow dropping steps).
    for (let i = 0; i < visualSteps.length; i += 1) {
      assert.equal(visualSteps[i]!.globalStep, i);
    }
    // Verify audio scheduling time was NOT shifted by visual latency (step 0 still at 1.0 + START_EPSILON_SEC).
    assert.ok(Math.abs(scheduled[0]!.time - (1.0 + START_EPSILON_SEC)) < 1e-6);

    // Direct StepRingBuffer capacity check: pushing 16 steps ahead before reading drains cleanly in order.
    const ring = new StepRingBuffer();
    for (let s = 0; s < 32; s += 1) {
      ring.push({
        globalStep: s,
        stepInPhrase: s % 16,
        stepInBar: s % 16,
        barIndex: 0,
        time: 1.0 + s * (60 / 220 / 4),
      });
    }
    assert.equal(ring.size(), 32);
    const tracker = new PlayheadTracker(ring, () => 0.5);
    assert.equal(tracker.flushFrame(), null);
    assert.equal(ring.size(), 32);

    engine.dispose();
  });

  it('extends one-shot visual stop timer by effective latency so final steps finish visually', async () => {
    const { ctx, engine, timeouts, tickIntervals } = createHarness();
    ctx.currentTime = 0;
    engine.setLatencyConfig({ mode: 'manual', manualLatencyMs: 500 });

    await engine.start({
      tracks: { kick: 'X...|....|....|....' },
      bpm: 120,
      loop: false,
      bars: 1,
    });

    // Advance until all 16 steps are scheduled (~2.0s).
    for (let i = 0; i < 85; i += 1) {
      tickIntervals(0.025);
    }
    const pending = [...timeouts.values()];
    assert.ok(pending.length >= 1);
    const stopTimeout = pending[pending.length - 1]!;
    // Without latency tail (~450ms), with 500ms latency the timer must be >= 850ms beyond lastScheduledTime.
    assert.ok(stopTimeout.ms >= 800, `expected stop timer >= 800ms, got ${stopTimeout.ms}`);

    engine.dispose();
  });
});

describe('calibration click loop and visual blink snapshot', () => {
  it('schedules steady Web Audio clicks with 4-beat accents, bounded history, exclusivity, and visibility stop', async () => {
    const { ctx, engine, setVisibility, tickIntervals } = createHarness();
    ctx.currentTime = 2.0;

    let loopStopReason: StopReason | null = null;
    await engine.start({
      tracks: { kick: 'X...|....|X...|....' },
      bpm: 100,
      loop: true,
      onStop: (reason) => {
        loopStopReason = reason;
      },
    });

    const beats: CalibrationBeatEvent[] = [];
    let calStopReason: StopReason | null = null;
    const started = await engine.startCalibrationClick({
      onBeatScheduled: (b) => beats.push(b),
      onStop: (reason) => {
        calStopReason = reason;
      },
    });
    assert.equal(started, true);
    assert.equal(loopStopReason, 'replaced');
    assert.equal(engine.isCalibrationClickActive(), true);
    assert.equal(engine.getDiagnostics().isCalibrationClickActive, true);
    assert.equal(engine.getDiagnostics().isPlaying, true);

    const schedule = engine.getCalibrationClickSchedule();
    assert.equal(schedule.active, true);
    assert.equal(schedule.bpm, CALIBRATION_CLICK_BPM);
    assert.ok(Math.abs(schedule.intervalSec - CALIBRATION_CLICK_INTERVAL_SEC) < 1e-6);
    assert.equal(beats.length, 1);
    assert.equal(beats[0]!.beatIndex, 0);
    assert.equal(beats[0]!.isAccent, true);

    // Advance 4 seconds (6+ beats at 600ms interval).
    for (let i = 0; i < 160; i += 1) {
      tickIntervals(0.025);
    }
    assert.ok(beats.length >= 6);
    assert.equal(beats[1]!.isAccent, false);
    assert.equal(beats[4]!.isAccent, true);
    assert.ok(Math.abs(beats[1]!.time - beats[0]!.time - 0.6) < 1e-6);

    // Starting another playback stops calibration click cleanly.
    await engine.start({
      tracks: { kick: 'X...|....|....|....' },
      bpm: 100,
      loop: true,
    });
    assert.equal(calStopReason, 'replaced');
    assert.equal(engine.isCalibrationClickActive(), false);

    // Restart calibration click and verify visibilitychange -> hidden stops it and suspends ctx.
    calStopReason = null;
    await engine.startCalibrationClick({
      onStop: (reason) => {
        calStopReason = reason;
      },
    });
    assert.equal(engine.isCalibrationClickActive(), true);
    setVisibility('hidden');
    assert.equal(calStopReason, 'visibility_hidden');
    assert.equal(engine.isCalibrationClickActive(), false);
    assert.equal(ctx.suspendCalls >= 1, true);

    // Bounded history check over > CALIBRATION_CLICK_HISTORY_LIMIT beats.
    setVisibility('visible');
    await engine.startCalibrationClick({ bpm: 220 });
    for (let i = 0; i < 900; i += 1) {
      tickIntervals(0.025);
    }
    assert.equal(engine.getCalibrationClickSchedule().beats.length, CALIBRATION_CLICK_HISTORY_LIMIT);

    engine.dispose();
  });

  it('computes visual blink snapshot shifted live by effective latency', () => {
    const schedule = {
      active: true,
      bpm: 100,
      intervalSec: 0.6,
      startedAt: 1.0,
      beats: [
        { beatIndex: 0, time: 1.0, isAccent: true },
        { beatIndex: 1, time: 1.6, isAccent: false },
      ],
    };

    // Before beat 0 reaches visual time -> not lit.
    assert.equal(computeCalibrationBlinkSnapshot(schedule, 0.99).isLit, false);
    // At beat 0 visual time (i.e. rawAudioTime = 1.20 with 200ms latency -> visualTime = 1.00) -> lit!
    const lit0 = computeCalibrationBlinkSnapshot(schedule, 1.02, 0.1);
    assert.equal(lit0.isLit, true);
    assert.equal(lit0.beatIndex, 0);
    assert.equal(lit0.isAccent, true);
    assert.ok(lit0.intensity > 0.7 && lit0.intensity < 0.9);
    // After pulse window -> dark.
    const dark = computeCalibrationBlinkSnapshot(schedule, 1.15, 0.1);
    assert.equal(dark.isLit, false);
    assert.equal(dark.beatIndex, 0);
    // Inactive schedule -> dark.
    assert.equal(computeCalibrationBlinkSnapshot({ ...schedule, active: false }, 1.02).isLit, false);
  });
});

describe('tap-calibration math', () => {
  const beats = [1.0, 1.6, 2.2, 2.8, 3.4, 4.0, 4.6, 5.2];

  it('measures +180ms Bluetooth latency without negative wrap-around (-420ms)', () => {
    const offset = matchTapToBeatOffsetMs(1.18, beats, 0.6);
    assert.ok(offset !== null);
    assert.equal(Math.round(offset), 180);

    const result = computeTapCalibration([1.175, 1.785, 2.38, 2.982], beats, { intervalSec: 0.6 });
    assert.equal(result.sampleCount, 4);
    assert.equal(result.usedSampleCount, 4);
    assert.equal(result.discardedOutlierCount, 0);
    assert.equal(result.estimatedLatencyMs, 181);
    assert.equal(result.ready, true);
  });

  it('supports wired anticipation (~0ms) and heavy Bluetooth offsets (250ms and 380ms)', () => {
    // Wired headphones: slight human anticipation + jitter around 0ms -> clamps cleanly to ~0..2ms.
    const wired = computeTapCalibration([0.98, 1.61, 2.19, 2.805], beats, { intervalSec: 0.6 });
    assert.equal(wired.ready, true);
    assert.ok(wired.estimatedLatencyMs !== null && wired.estimatedLatencyMs <= 5);

    // 250ms Bluetooth latency
    const bt250 = computeTapCalibration([1.245, 1.855, 2.45, 3.052], beats, { intervalSec: 0.6 });
    assert.equal(bt250.ready, true);
    assert.equal(bt250.estimatedLatencyMs, 251);

    // Heavy 380ms Bluetooth latency (beyond half-interval 300ms, still resolves to +380ms not -220ms!)
    const bt380 = computeTapCalibration([1.375, 1.985, 2.58, 3.182], beats, { intervalSec: 0.6 });
    assert.equal(bt380.ready, true);
    assert.equal(bt380.estimatedLatencyMs, 381);

    // Lookahead boundary projection: early tap 50ms before the next unscheduled beat (5.8) -> -50ms.
    const projected = matchTapToBeatOffsetMs(5.75, beats, 0.6);
    assert.ok(projected !== null);
    assert.equal(Math.round(projected), -50);
  });

  it('trims extreme outliers via MAD, tracks readiness, caps recent window, and clamps 0..600ms', () => {
    // Not ready below minTapsRequired (4), but still returns live estimate.
    const early = computeTapCalibration([1.19, 1.79], beats, { intervalSec: 0.6 });
    assert.equal(early.sampleCount, 2);
    assert.equal(early.ready, false);
    assert.equal(early.estimatedLatencyMs, 190);

    // Single wild outlier + early anticipation outlier discarded cleanly.
    const noisy = computeTapCalibration([1.18, 1.785, 2.378, 2.982, 3.82, 3.91], beats, {
      intervalSec: 0.6,
    });
    assert.equal(noisy.sampleCount, 6);
    assert.equal(noisy.discardedOutlierCount, 2);
    assert.equal(noisy.usedSampleCount, 4);
    assert.equal(noisy.estimatedLatencyMs, 181);
    assert.equal(noisy.ready, true);

    // Clamps strongly negative anticipation average to 0ms.
    const allEarly = computeTapCalibration([0.92, 1.52, 2.13, 2.72], beats, { intervalSec: 0.6 });
    assert.equal(allEarly.estimatedLatencyMs, 0);

    // Clamps >600ms offset on slow 1.0s beat grid to MAX_AUDIO_LATENCY_MS (600ms).
    const slowBeats = [1.0, 2.0, 3.0, 4.0];
    const clampedHigh = computeTapCalibration([1.72, 2.71, 3.73, 4.72], slowBeats, {
      intervalSec: 1.0,
    });
    assert.equal(clampedHigh.estimatedLatencyMs, MAX_AUDIO_LATENCY_MS);
  });
});

describe('piano keyboard visual sync vs immediate tap audition', () => {
  it('delays scheduled sequence highlights by visual latency while keeping direct key taps immediate', () => {
    const windows: TrackedNoteWindow[] = [
      { midi: 60, startTime: 1.0, endTime: 1.4, clock: 'visual' },
      { midi: 64, startTime: 1.0, endTime: 1.22, clock: 'raw' },
    ];

    // At rawNow = 1.05 with 200ms latency (visualNow = 0.85):
    // Direct tap (64) lights up immediately; scheduled sequence note (60) waits until heard!
    const early = evaluateSoundingNoteWindows(windows, 1.05, 0.85);
    assert.equal(early.soundingMidi.has(64), true);
    assert.equal(early.soundingMidi.has(60), false);
    assert.equal(early.hasRemaining, true);

    // At rawNow = 1.30 (visualNow = 1.10):
    // Direct tap (64) finished; scheduled sequence note (60) is now sounding in sync with audio!
    const delayed = evaluateSoundingNoteWindows(windows, 1.3, 1.1);
    assert.equal(delayed.soundingMidi.has(64), false);
    assert.equal(delayed.soundingMidi.has(60), true);
    assert.equal(delayed.hasRemaining, true);

    // After both expire (rawNow = 1.70, visualNow = 1.50): nothing sounding or remaining.
    const done = evaluateSoundingNoteWindows(windows, 1.7, 1.5);
    assert.equal(done.soundingMidi.size, 0);
    assert.equal(done.hasRemaining, false);
  });
});
