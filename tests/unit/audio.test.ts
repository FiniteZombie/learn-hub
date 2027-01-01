import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { stringify as stringifyYaml } from 'yaml';
import { compileCurriculum } from '../../scripts/compile-curriculum.ts';
import {
  AudioEngine,
  CLAP_BURST_OFFSETS,
  HAT_HIGHPASS_HZ,
  KICK_VELOCITY_PROFILES,
  LOOKAHEAD_INTERVAL_MS,
  MASTER_HEADROOM_GAIN,
  NOISE_BUFFER_OFFSETS,
  NOISE_DURATION_SEC,
  OPEN_HAT_HIGHPASS_HZ,
  PLAYHEAD_RING_CAPACITY,
  PlayheadTracker,
  RIM_VELOCITY_PROFILES,
  START_EPSILON_SEC,
  StepRingBuffer,
  TOM_VELOCITY_PROFILES,
  TRACK_TRIGGER_ORDER,
  VELOCITY_PARAMS,
  VoiceBank,
  clampBpm,
  clampSwing,
  computeOneShotTotalSteps,
  computeScheduledStepTime,
  computeStepDurationSec,
  computeSwingOffsetSec,
  computeVoiceTimbre,
  resolveStepPosition,
} from '../../src/audio/index.ts';
import type {
  AudioBufferLike,
  AudioBufferSourceNodeLike,
  AudioContextLike,
  AudioNodeLike,
  AudioParamLike,
  BiquadFilterNodeLike,
  GainNodeLike,
  OscillatorNodeLike,
  PlayheadElementLike,
  ScheduledStepEvent,
  StopReason,
  WakeLockSentinelLike,
  WaveShaperNodeLike,
} from '../../src/audio/index.ts';
import {
  DRUM_TRACK_NAMES,
  DrumPatternSchema,
  PatternAudioSpecSchema,
} from '../../src/contract/index.ts';
import type { DrumTrackName } from '../../src/contract/index.ts';

interface ParamCall {
  op: 'set' | 'linear' | 'exp' | 'target' | 'cancel';
  value?: number;
  time: number;
  tc?: number;
}

class FakeAudioParam implements AudioParamLike {
  value = 0;
  readonly calls: ParamCall[] = [];

  setValueAtTime(value: number, startTime: number): void {
    this.value = value;
    this.calls.push({ op: 'set', value, time: startTime });
  }

  linearRampToValueAtTime(value: number, endTime: number): void {
    this.calls.push({ op: 'linear', value, time: endTime });
  }

  exponentialRampToValueAtTime(value: number, endTime: number): void {
    this.calls.push({ op: 'exp', value, time: endTime });
  }

  setTargetAtTime(target: number, startTime: number, timeConstant: number): void {
    this.calls.push({ op: 'target', value: target, time: startTime, tc: timeConstant });
  }

  cancelScheduledValues(cancelTime: number): void {
    this.calls.push({ op: 'cancel', time: cancelTime });
  }
}

class FakeGainNode implements GainNodeLike {
  readonly gain = new FakeAudioParam();
  readonly connectedTo: AudioNodeLike[] = [];
  disconnected = false;
  constructor() {
    // Match Web Audio API GainNode default intrinsic value (1.0).
    this.gain.value = 1;
  }
  connect(dest: AudioNodeLike): void {
    this.connectedTo.push(dest);
  }
  disconnect(): void {
    this.disconnected = true;
  }
}

class FakeBiquadFilterNode implements BiquadFilterNodeLike {
  type: BiquadFilterType = 'lowpass';
  readonly frequency = new FakeAudioParam();
  readonly Q = new FakeAudioParam();
  readonly connectedTo: AudioNodeLike[] = [];
  connect(dest: AudioNodeLike): void {
    this.connectedTo.push(dest);
  }
}

class FakeOscillatorNode implements OscillatorNodeLike {
  type: OscillatorType = 'sine';
  readonly frequency = new FakeAudioParam();
  startedAt: number | null = null;
  stoppedAt: number[] = [];
  readonly connectedTo: AudioNodeLike[] = [];
  connect(dest: AudioNodeLike): void {
    this.connectedTo.push(dest);
  }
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
  startedOffset: number | undefined = undefined;
  startedDuration: number | undefined = undefined;
  stoppedAt: number[] = [];
  readonly connectedTo: AudioNodeLike[] = [];
  connect(dest: AudioNodeLike): void {
    this.connectedTo.push(dest);
  }
  start(when = 0, offset?: number, duration?: number): void {
    this.startedAt = when;
    this.startedOffset = offset;
    this.startedDuration = duration;
  }
  stop(when = 0): void {
    this.stoppedAt.push(when);
  }
}

class FakeWaveShaperNode implements WaveShaperNodeLike {
  curve: Float32Array<ArrayBuffer> | null = null;
  readonly connectedTo: AudioNodeLike[] = [];
  connect(dest: AudioNodeLike): void {
    this.connectedTo.push(dest);
  }
}

class FakeAudioContext implements AudioContextLike {
  state = 'suspended';
  currentTime = 0;
  sampleRate: number;
  readonly destination: AudioNodeLike = { connect: () => {} };

  resumeCalls = 0;
  suspendCalls = 0;
  nextResumeState: string | null = 'running';

  readonly buffers: AudioBufferLike[] = [];
  readonly oscs: FakeOscillatorNode[] = [];
  readonly sources: FakeBufferSourceNode[] = [];
  readonly filters: FakeBiquadFilterNode[] = [];
  readonly gains: FakeGainNode[] = [];
  readonly shapers: FakeWaveShaperNode[] = [];

  private readonly stateListeners = new Set<() => void>();

  constructor(sampleRate = 48000) {
    this.sampleRate = sampleRate;
  }

  async resume(): Promise<void> {
    this.resumeCalls += 1;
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
    const buffer: AudioBufferLike = {
      sampleRate,
      length,
      getChannelData: () => data,
    };
    this.buffers.push(buffer);
    return buffer;
  }

  createBufferSource(): AudioBufferSourceNodeLike {
    const node = new FakeBufferSourceNode();
    this.sources.push(node);
    return node;
  }

  createOscillator(): OscillatorNodeLike {
    const node = new FakeOscillatorNode();
    this.oscs.push(node);
    return node;
  }

  createBiquadFilter(): BiquadFilterNodeLike {
    const node = new FakeBiquadFilterNode();
    this.filters.push(node);
    return node;
  }

  createGain(): GainNodeLike {
    const node = new FakeGainNode();
    this.gains.push(node);
    return node;
  }

  createWaveShaper(): WaveShaperNodeLike {
    const node = new FakeWaveShaperNode();
    this.shapers.push(node);
    return node;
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
      for (const t of tokens) this.classes.add(t);
    },
    remove: (...tokens: string[]) => {
      for (const t of tokens) this.classes.delete(t);
    },
  };
}

function createFakeTimers() {
  let nextId = 1;
  const intervals = new Map<number, { fn: () => void; ms: number }>();
  const timeouts = new Map<number, { fn: () => void; ms: number }>();
  const rafs = new Map<number, (ts: number) => void>();

  return {
    intervals,
    timeouts,
    rafs,
    setInterval: (fn: () => void, ms: number) => {
      const id = nextId++;
      intervals.set(id, { fn, ms });
      return id;
    },
    clearInterval: (id: number) => {
      intervals.delete(id);
    },
    setTimeout: (fn: () => void, ms: number) => {
      const id = nextId++;
      timeouts.set(id, { fn, ms });
      return id;
    },
    clearTimeout: (id: number) => {
      timeouts.delete(id);
    },
    requestAnimationFrame: (cb: (ts: number) => void) => {
      const id = nextId++;
      rafs.set(id, cb);
      return id;
    },
    cancelAnimationFrame: (id: number) => {
      rafs.delete(id);
    },
    runIntervals() {
      for (const { fn } of [...intervals.values()]) {
        fn();
      }
    },
    runTimeouts() {
      for (const [id, { fn }] of [...timeouts.entries()]) {
        timeouts.delete(id);
        fn();
      }
    },
    runRaf(ts = 0) {
      for (const [id, cb] of [...rafs.entries()]) {
        rafs.delete(id);
        cb(ts);
      }
    },
  };
}

describe('audio timing and swing math', () => {
  it('clamps BPM and swing safely on out-of-range or non-finite inputs', () => {
    assert.equal(clampBpm(20), 40);
    assert.equal(clampBpm(300), 220);
    assert.equal(clampBpm(Number.NaN), 100);
    assert.equal(clampBpm(Number.POSITIVE_INFINITY), 100);

    assert.equal(clampSwing(-0.5), 0);
    assert.equal(clampSwing(2), 1);
    assert.equal(clampSwing(Number.NaN), 0);
  });

  it('computes 16th-note step duration and linear 50%-66.7% MPC swing on odd steps only', () => {
    const stepSec = computeStepDurationSec(120);
    assert.equal(stepSec, 0.125);

    assert.equal(computeSwingOffsetSec(120, 0), 0);
    assert.ok(Math.abs(computeSwingOffsetSec(120, 1) - 0.125 / 3) < 1e-9);

    // Even steps (0, 2) stay on grid; odd step (1) shifts by 1/3 step -> exact 2:1 triplet ratio.
    const t0 = computeScheduledStepTime(1.0, 0, 120, 1);
    const t1 = computeScheduledStepTime(1.0 + stepSec, 1, 120, 1);
    const t2 = computeScheduledStepTime(1.0 + 2 * stepSec, 2, 120, 1);
    assert.equal(t0, 1.0);
    assert.equal(t2, 1.25);
    assert.ok(Math.abs((t1 - t0) / (t2 - t1) - 2) < 1e-9);
  });

  it('resolves 1-bar and 2-bar step positions and one-shot totals cleanly', () => {
    assert.deepEqual(resolveStepPosition(0, 1), { stepInPhrase: 0, stepInBar: 0, barIndex: 0 });
    assert.deepEqual(resolveStepPosition(16, 1), { stepInPhrase: 0, stepInBar: 0, barIndex: 0 });
    assert.deepEqual(resolveStepPosition(15, 2), { stepInPhrase: 15, stepInBar: 15, barIndex: 0 });
    assert.deepEqual(resolveStepPosition(16, 2), { stepInPhrase: 16, stepInBar: 0, barIndex: 1 });
    assert.deepEqual(resolveStepPosition(31, 2), { stepInPhrase: 31, stepInBar: 15, barIndex: 1 });
    assert.deepEqual(resolveStepPosition(32, 2), { stepInPhrase: 0, stepInBar: 0, barIndex: 0 });

    assert.equal(computeOneShotTotalSteps({ bars: 1, hasBar2: false }), 16);
    assert.equal(computeOneShotTotalSteps({ bars: 2, hasBar2: false }), 32);
    assert.equal(computeOneShotTotalSteps({ bars: 1, hasBar2: true, resolveDownbeat: true }), 33);
    assert.equal(computeOneShotTotalSteps({ bars: 1, hasBar2: true, resolveDownbeat: false }), 32);
  });
});

describe('7-voice pure synth bank and velocity-to-timbre mapping', () => {
  it('enforces phone-speaker filter floors and monotonic X > x > g timbre across all 7 voices', () => {
    const floors: Record<DrumTrackName, number> = {
      kick: 160,
      snare: 850,
      hat: 2200,
      open_hat: 3200,
      clap: 800,
      rim: 900,
      tom: 380,
    };

    assert.equal(DRUM_TRACK_NAMES.length, 7);
    for (const track of DRUM_TRACK_NAMES) {
      const accent = computeVoiceTimbre(track, 'X');
      const normal = computeVoiceTimbre(track, 'x');
      const ghost = computeVoiceTimbre(track, 'g');

      assert.ok(accent.gain > normal.gain && normal.gain > ghost.gain, `${track} gain ordering`);
      assert.ok(
        accent.decaySec > normal.decaySec && normal.decaySec > ghost.decaySec,
        `${track} decay ordering`,
      );
      assert.ok(
        accent.filterHz > normal.filterHz && normal.filterHz > ghost.filterHz,
        `${track} filter ordering`,
      );
      assert.ok(ghost.filterHz >= floors[track], `${track} ghost cutoff meets phone floor`);
    }
  });

  it('builds noise buffer at ctx.sampleRate, caches it, and synthesizes all 7 voices cleanly', () => {
    const bank = new VoiceBank();
    const ctx48 = new FakeAudioContext(48000);
    const dest = ctx48.createGain();

    for (const track of DRUM_TRACK_NAMES) {
      bank.triggerVoice(ctx48, dest, track, 'X', 1.0);
      bank.triggerVoice(ctx48, dest, track, 'g', 1.5);
    }

    assert.equal(ctx48.buffers.length, 1, 'noise buffer should be cached per context/sampleRate');
    assert.equal(ctx48.buffers[0]?.sampleRate, 48000);
    assert.equal(ctx48.buffers[0]?.length, Math.floor(48000 * NOISE_DURATION_SEC));

    // Rebuilds when sampleRate changes.
    const ctx44 = new FakeAudioContext(44100);
    bank.triggerVoice(ctx44, ctx44.createGain(), 'snare', 'x', 0.5);
    assert.equal(ctx44.buffers.length, 1);
    assert.equal(ctx44.buffers[0]?.sampleRate, 44100);
  });

  it('separates clap spectrally and temporally above snare and orders the 7-voice spectrum', () => {
    for (const token of ['X', 'x', 'g'] as const) {
      const snare = computeVoiceTimbre('snare', token);
      const clap = computeVoiceTimbre('clap', token);
      const clapEndSec = CLAP_BURST_OFFSETS[CLAP_BURST_OFFSETS.length - 1]! + clap.decaySec;

      assert.ok(
        clap.filterHz > snare.filterHz,
        `clap filterHz (${clap.filterHz}) must sit above snare (${snare.filterHz}) at ${token}`,
      );
      assert.ok(
        clapEndSec - snare.decaySec >= 0.05,
        `clap tail (${clapEndSec.toFixed(3)}s) must bloom at least 50ms past snare (${snare.decaySec.toFixed(3)}s) at ${token}`,
      );
    }

    // Confirm monotonic spectral separation across normal and accent hits.
    for (const token of ['x', 'X'] as const) {
      const kick = computeVoiceTimbre('kick', token);
      const tom = computeVoiceTimbre('tom', token);
      const rim = computeVoiceTimbre('rim', token);
      const snare = computeVoiceTimbre('snare', token);
      const clap = computeVoiceTimbre('clap', token);
      const hat = computeVoiceTimbre('hat', token);
      assert.ok(
        kick.filterHz < tom.filterHz &&
          tom.filterHz < rim.filterHz &&
          rim.filterHz < snare.filterHz &&
          snare.filterHz < clap.filterHz &&
          clap.filterHz < hat.filterHz,
        `spectral ladder violated at ${token}`,
      );
      assert.ok(clap.filterHz - snare.filterHz >= 1000, `clap must clear snare by >=1 kHz at ${token}`);
    }

    // Rim shell overtone sits off snare crack (1600 Hz) and stick transient clears clap (2600 Hz).
    const bank = new VoiceBank();
    const ctx = new FakeAudioContext(48000);
    bank.triggerVoice(ctx, ctx.createGain(), 'rim', 'x', 1.0);
    const overtoneFreq = ctx.oscs[1]?.frequency.value;
    const stickFilterFreq = ctx.filters[1]?.frequency.value;
    assert.equal(overtoneFreq, 1120);
    assert.ok((stickFilterFreq ?? 0) > computeVoiceTimbre('clap', 'x').filterHz);
  });

  it('schedules 4-burst clap flam with dual-band sheen and non-overlapping noise offsets across all noise voices', () => {
    const bank = new VoiceBank();
    const clapCtx = new FakeAudioContext(48000);
    bank.triggerVoice(clapCtx, clapCtx.createGain(), 'clap', 'X', 2.0);

    assert.equal(clapCtx.sources.length, 4, 'clap must trigger 4 staggered noise bursts');
    assert.equal(clapCtx.filters.length, 2, 'clap uses presence bandpass plus parallel upper sheen');
    assert.equal(clapCtx.filters[0]?.type, 'bandpass');
    assert.equal(clapCtx.filters[0]?.frequency.value, 3250);
    assert.equal(clapCtx.filters[1]?.type, 'bandpass');
    assert.equal(clapCtx.filters[1]?.frequency.value, 5500);

    const expectedStarts = CLAP_BURST_OFFSETS.map((o) => 2.0 + o);
    clapCtx.sources.forEach((src, i) => {
      assert.ok(Math.abs((src.startedAt ?? -1) - expectedStarts[i]!) < 1e-9);
      assert.equal(src.startedOffset, NOISE_BUFFER_OFFSETS.clapBursts[i]);
    });

    // Simultaneous accent hit of all 7 voices: 9 noise buffer sources, all disjoint inside NOISE_DURATION_SEC.
    const allCtx = new FakeAudioContext(48000);
    const dest = allCtx.createGain();
    for (const track of DRUM_TRACK_NAMES) {
      bank.triggerVoice(allCtx, dest, track, 'X', 1.0);
    }

    assert.equal(allCtx.sources.length, 9, 'snare(1)+hat(1)+open_hat(1)+clap(4)+rim(1)+tom(1)');
    const windows = allCtx.sources.map((src) => {
      const start = src.startedAt ?? 0;
      const stop = src.stoppedAt[0] ?? start;
      const offset = src.startedOffset;
      assert.equal(typeof offset, 'number', 'every noise voice must pass an explicit buffer offset');
      return { offset: offset!, end: offset! + (stop - start) };
    });

    windows.sort((a, b) => a.offset - b.offset);
    for (let i = 0; i < windows.length; i += 1) {
      const curr = windows[i]!;
      assert.ok(curr.offset >= 0 && curr.end <= NOISE_DURATION_SEC, `window ${i} exceeds buffer`);
      if (i > 0) {
        const prev = windows[i - 1]!;
        assert.ok(
          curr.offset > prev.end,
          `noise buffer window ${i} (${curr.offset}) overlaps previous end (${prev.end})`,
        );
      }
    }
  });

  it('routes loop and audition outputs through a soft-clipping master headroom bus', async () => {
    const timers = createFakeTimers();
    const fakeCtx = new FakeAudioContext(48000);
    const engine = new AudioEngine({
      createAudioContext: () => fakeCtx,
      setInterval: timers.setInterval,
      clearInterval: timers.clearInterval,
      setTimeout: timers.setTimeout,
      clearTimeout: timers.clearTimeout,
      requestAnimationFrame: timers.requestAnimationFrame,
      cancelAnimationFrame: timers.cancelAnimationFrame,
      hasWakeLockSupport: () => false,
    });

    await engine.start({
      tracks: {
        kick: 'X...|....|X...|....',
        snare: '....|X...|....|X...',
        clap: '....|X...|....|X...',
        hat: 'X...|X...|X...|X...',
      },
      bpm: 120,
      loop: true,
    });

    const masterGain = fakeCtx.gains[0]!;
    const masterShaper = fakeCtx.shapers[0]!;
    const runGain = fakeCtx.gains[1]!;
    assert.equal(masterGain.gain.value, MASTER_HEADROOM_GAIN);
    assert.ok(MASTER_HEADROOM_GAIN < 1);
    assert.ok(masterGain.connectedTo.includes(masterShaper));
    assert.ok(masterShaper.connectedTo.includes(fakeCtx.destination));
    assert.ok(runGain.connectedTo.includes(masterGain));

    assert.ok(masterShaper.curve !== null && masterShaper.curve.length >= 2);
    for (let i = 0; i < masterShaper.curve.length; i += 1) {
      const sample = masterShaper.curve[i]!;
      assert.ok(Math.abs(sample) < 1.0, 'master soft-clipper curve must stay strictly below 1.0');
      if (i > 0) {
        assert.ok(sample >= masterShaper.curve[i - 1]!, 'master soft-clipper curve must be monotonic');
      }
    }

    // Stacked accents across all voices stay below unity before soft-clipping.
    const kickAccent = computeVoiceTimbre('kick', 'X').gain;
    const snareAccent = computeVoiceTimbre('snare', 'X').gain + 0.22;
    const clapAccent = computeVoiceTimbre('clap', 'X').gain;
    const hatAccent = computeVoiceTimbre('hat', 'X').gain;
    const rimAccent = RIM_VELOCITY_PROFILES.X.gain + RIM_VELOCITY_PROFILES.X.stickGain;
    const tomAccent = computeVoiceTimbre('tom', 'X').gain;
    assert.ok((snareAccent + clapAccent) * MASTER_HEADROOM_GAIN < 1.0);
    assert.ok((kickAccent + hatAccent) * MASTER_HEADROOM_GAIN < 1.0);
    assert.ok((snareAccent + hatAccent) * MASTER_HEADROOM_GAIN < 1.0);
    assert.ok((rimAccent + hatAccent) * MASTER_HEADROOM_GAIN < 1.0);
    assert.ok((rimAccent + snareAccent) * MASTER_HEADROOM_GAIN < 1.0);
    assert.ok((tomAccent + hatAccent) * MASTER_HEADROOM_GAIN < 1.0);
    assert.ok((tomAccent + snareAccent) * MASTER_HEADROOM_GAIN < 1.0);

    // Audition oneShotGain also routes through masterGain.
    engine.stop();
    const gainsBeforeAudition = fakeCtx.gains.length;
    await engine.triggerOneShotVoice('clap', 'X');
    const oneShotGain = fakeCtx.gains[gainsBeforeAudition]!;
    assert.ok(oneShotGain.connectedTo.includes(masterGain));
    engine.dispose();
  });

  it('chokes open_hat safely on audio time when hat fires after or simultaneously', () => {
    assert.ok(
      TRACK_TRIGGER_ORDER.indexOf('open_hat') < TRACK_TRIGGER_ORDER.indexOf('hat'),
      'open_hat must trigger before hat on the same step',
    );

    const bank = new VoiceBank();
    const ctx = new FakeAudioContext(48000);
    const dest = ctx.createGain();

    bank.triggerVoice(ctx, dest, 'open_hat', 'X', 1.0);
    assert.ok(bank.getActiveOpenHat() !== null);
    assert.equal(ctx.oscs.length, 6, 'open_hat creates 6 metallic square oscillators');

    // Hat fires 125ms later -> lookahead-safe choke via cancelScheduledValues + setTargetAtTime.
    bank.triggerVoice(ctx, dest, 'hat', 'x', 1.125);
    assert.equal(bank.getActiveOpenHat(), null);

    // Find the VCA gain node that received the choke automation.
    const chokedGain = ctx.gains.find((g) =>
      g.gain.calls.some((c) => c.op === 'cancel' && c.time === 1.125),
    );
    assert.ok(chokedGain, 'open_hat VCA should cancel scheduled values at choke time');
    assert.ok(
      chokedGain.gain.calls.some((c) => c.op === 'target' && Math.abs(c.time - 1.002) < 1e-9),
      'open_hat VCA decay uses setTargetAtTime at startTime + 0.002 so cancelScheduledValues preserves prior decay',
    );
    assert.ok(
      chokedGain.gain.calls.some(
        (c) => c.op === 'target' && c.time === 1.125 && c.value === 0.0001 && c.tc === 0.003,
      ),
      'open_hat VCA should use setTargetAtTime(0.0001, time, 0.003) without reading .value',
    );
    for (const osc of ctx.oscs) {
      assert.ok(osc.stoppedAt.includes(1.15), 'open_hat oscillators stop at chokeTime + 0.025');
    }

    // Simultaneous open_hat + hat on the same timestamp cancels cleanly at startTime with zero gain pop.
    const gainsBeforeSimultaneous = ctx.gains.length;
    const oscsBeforeSimultaneous = ctx.oscs.length;
    bank.triggerVoice(ctx, dest, 'open_hat', 'x', 2.0);
    assert.ok(bank.getActiveOpenHat() !== null);
    bank.triggerVoice(ctx, dest, 'hat', 'x', 2.0);
    assert.equal(bank.getActiveOpenHat(), null);
    const simultaneousVca = ctx.gains
      .slice(gainsBeforeSimultaneous)
      .find((g) => g.gain.calls.some((c) => c.op === 'cancel' && c.time === 2.0));
    assert.ok(simultaneousVca, 'simultaneous open_hat VCA should cancel scheduled attack');
    assert.equal(
      simultaneousVca.gain.value,
      0.0001,
      'open_hat VCA intrinsic gain must be initialized near zero rather than Web Audio default 1.0',
    );
    assert.ok(
      simultaneousVca.gain.calls.some((c) => c.op === 'set' && c.time === 2.0 && c.value === 0.0001),
      'simultaneous choke clamps gain to 0.0001 instead of decaying from default 1.0',
    );
    for (const osc of ctx.oscs.slice(oscsBeforeSimultaneous)) {
      assert.ok(osc.stoppedAt.includes(2.0), 'simultaneous choke stops oscillators at startTime');
    }

    // Two open_hats scheduled inside the same lookahead window: stop() before the second still silences the first.
    const oscsBeforeDouble = ctx.oscs.length;
    bank.triggerVoice(ctx, dest, 'open_hat', 'X', 3.0);
    bank.triggerVoice(ctx, dest, 'open_hat', 'X', 3.08);
    bank.silenceActiveVoices(3.02);
    assert.equal(bank.getActiveOpenHat(), null);
    const firstBatch = ctx.oscs.slice(oscsBeforeDouble, oscsBeforeDouble + 6);
    for (const osc of firstBatch) {
      assert.ok(
        osc.stoppedAt.some((t) => Math.abs(t - 3.04) < 1e-6),
        'earlier lookahead-choked open_hat must also stop immediately on silenceActiveVoices(now)',
      );
    }
  });

  it('keeps highpass floors fixed on hat/open_hat and never raises highpass cutoff on accents across all 7 voices', () => {
    const bank = new VoiceBank();

    // Global velocity spread gives every voice meaningful X > x > g gain separation.
    assert.ok(
      VELOCITY_PARAMS.X.gain / VELOCITY_PARAMS.x.gain >= 1.5,
      'VELOCITY_PARAMS X/x gain ratio should provide at least +3.5 dB accent lift',
    );
    assert.ok(
      VELOCITY_PARAMS.x.gain / VELOCITY_PARAMS.g.gain >= 2.0,
      'VELOCITY_PARAMS x/g gain ratio should keep ghost notes clearly softer than normal hits',
    );

    // No voice may invert brightness by pushing a highpass cutoff higher on X or lower on g.
    for (const track of DRUM_TRACK_NAMES) {
      const highpassFreqs = (['g', 'x', 'X'] as const).map((token) => {
        const ctx = new FakeAudioContext(48000);
        bank.triggerVoice(ctx, ctx.createGain(), track, token, 1.0);
        return ctx.filters.filter((f) => f.type === 'highpass').map((f) => f.frequency.value);
      });
      const [gHps, xHps, accentHps] = highpassFreqs as [number[], number[], number[]];
      assert.equal(gHps.length, xHps.length);
      assert.equal(xHps.length, accentHps.length);
      for (let i = 0; i < xHps.length; i += 1) {
        assert.ok(
          accentHps[i]! <= xHps[i]!,
          `${track} highpass #${i} must not rise on X (${accentHps[i]}) vs x (${xHps[i]})`,
        );
        assert.ok(
          gHps[i]! >= xHps[i]!,
          `${track} highpass #${i} must not drop on g (${gHps[i]}) vs x (${xHps[i]})`,
        );
      }
    }

    // Closed hat: noise -> fixed highpass (> clap upper sheen) -> velocity lowpass -> vca.
    const clapSheenAtAccent = 4400 * VELOCITY_PARAMS.X.filterScale;
    assert.ok(
      HAT_HIGHPASS_HZ > clapSheenAtAccent,
      `HAT_HIGHPASS_HZ (${HAT_HIGHPASS_HZ}) must sit above clap accent sheen (${clapSheenAtAccent})`,
    );
    assert.ok(
      OPEN_HAT_HIGHPASS_HZ > clapSheenAtAccent,
      `OPEN_HAT_HIGHPASS_HZ (${OPEN_HAT_HIGHPASS_HZ}) must sit above clap accent sheen (${clapSheenAtAccent})`,
    );

    const hatSnapshots = (['g', 'x', 'X'] as const).map((token) => {
      const ctx = new FakeAudioContext(48000);
      const dest = ctx.createGain();
      bank.triggerVoice(ctx, dest, 'hat', token, 1.0);
      assert.equal(ctx.filters.length, 2, `hat(${token}) should chain fixed highpass + velocity lowpass`);
      const [hp, lp] = ctx.filters as [FakeBiquadFilterNode, FakeBiquadFilterNode];
      const vca = ctx.gains[1]!;
      assert.equal(hp.type, 'highpass');
      assert.equal(lp.type, 'lowpass');
      assert.equal(hp.frequency.value, HAT_HIGHPASS_HZ);
      assert.ok(ctx.sources[0]!.connectedTo.includes(hp));
      assert.ok(hp.connectedTo.includes(lp));
      assert.ok(lp.connectedTo.includes(vca));
      assert.ok(vca.connectedTo.includes(dest));
      return {
        token,
        hpHz: hp.frequency.value,
        hpQ: hp.Q.value,
        lpHz: lp.frequency.value,
        peakGain: vca.gain.calls.find((c) => c.op === 'linear')?.value ?? 0,
      };
    });

    const [hatG, hatXNorm, hatXAcc] = hatSnapshots as [
      (typeof hatSnapshots)[number],
      (typeof hatSnapshots)[number],
      (typeof hatSnapshots)[number],
    ];
    assert.ok(hatXAcc.lpHz > hatXNorm.lpHz && hatXNorm.lpHz > hatG.lpHz, 'hat lowpass opens g < x < X');
    assert.ok(hatXAcc.hpQ > hatXNorm.hpQ && hatXNorm.hpQ > hatG.hpQ, 'hat presence Q rises g < x < X');
    assert.equal(hatXAcc.peakGain, computeVoiceTimbre('hat', 'X').gain);
    assert.equal(hatXNorm.peakGain, computeVoiceTimbre('hat', 'x').gain);
    assert.equal(hatG.peakGain, computeVoiceTimbre('hat', 'g').gain);

    // Open hat: bandpass(8500) -> fixed highpass(6000) -> velocity lowpass(g < x < X) -> vca.
    const openHatLowpasses = (['g', 'x', 'X'] as const).map((token) => {
      const ctx = new FakeAudioContext(48000);
      const dest = ctx.createGain();
      bank.triggerVoice(ctx, dest, 'open_hat', token, 1.0);
      assert.equal(ctx.filters.length, 3, `open_hat(${token}) chains bandpass -> highpass -> lowpass`);
      const [bp, hp, lp] = ctx.filters as [
        FakeBiquadFilterNode,
        FakeBiquadFilterNode,
        FakeBiquadFilterNode,
      ];
      assert.equal(bp.type, 'bandpass');
      assert.equal(bp.frequency.value, 8500);
      assert.equal(hp.type, 'highpass');
      assert.equal(hp.frequency.value, OPEN_HAT_HIGHPASS_HZ);
      assert.equal(lp.type, 'lowpass');
      assert.ok(bp.connectedTo.includes(hp));
      assert.ok(hp.connectedTo.includes(lp));
      return lp.frequency.value;
    });
    assert.ok(
      openHatLowpasses[2]! > openHatLowpasses[1]! && openHatLowpasses[1]! > openHatLowpasses[0]!,
      'open_hat lowpass opens g < x < X',
    );
  });

  it('delivers clear phone-speaker band (<=10 kHz) acoustic contrast between X, x, and g on hat and open_hat', () => {
    // Evaluate W3C Web Audio BiquadFilterNode squared magnitude response at frequency f (48 kHz).
    function biquadMagSq(type: BiquadFilterType, f0: number, Q: number, f: number): number {
      const fs = 48000;
      const w0 = (2 * Math.PI * f0) / fs;
      const w = (2 * Math.PI * f) / fs;
      const cosw0 = Math.cos(w0);
      const sinw0 = Math.sin(w0);
      let b0 = 1;
      let b1 = 0;
      let b2 = 0;
      let a0 = 1;
      let a1 = 0;
      let a2 = 0;
      if (type === 'highpass' || type === 'lowpass') {
        const qLin = Math.pow(10, Q / 20);
        const alpha = sinw0 / (2 * qLin);
        if (type === 'highpass') {
          b0 = (1 + cosw0) / 2;
          b1 = -(1 + cosw0);
          b2 = (1 + cosw0) / 2;
        } else {
          b0 = (1 - cosw0) / 2;
          b1 = 1 - cosw0;
          b2 = (1 - cosw0) / 2;
        }
        a0 = 1 + alpha;
        a1 = -2 * cosw0;
        a2 = 1 - alpha;
      } else if (type === 'bandpass') {
        const alpha = sinw0 / (2 * Q);
        b0 = alpha;
        b1 = 0;
        b2 = -alpha;
        a0 = 1 + alpha;
        a1 = -2 * cosw0;
        a2 = 1 - alpha;
      }
      const cosw = Math.cos(w);
      const sinw = Math.sin(w);
      const cos2w = Math.cos(2 * w);
      const sin2w = Math.sin(2 * w);
      const numRe = b0 + b1 * cosw + b2 * cos2w;
      const numIm = -(b1 * sinw + b2 * sin2w);
      const denRe = a0 + a1 * cosw + a2 * cos2w;
      const denIm = -(a1 * sinw + a2 * sin2w);
      return (numRe * numRe + numIm * numIm) / (denRe * denRe + denIm * denIm);
    }

    function measureHatPhoneBand(token: 'g' | 'x' | 'X') {
      const bank = new VoiceBank();
      const ctx = new FakeAudioContext(48000);
      bank.triggerVoice(ctx, ctx.createGain(), 'hat', token, 1.0);
      const timbre = computeVoiceTimbre('hat', token);
      const bins = 480;
      let pow10k = 0;
      for (let i = 1; i <= bins; i += 1) {
        const f = (i / bins) * 24000;
        if (f > 10000) continue;
        let m2 = 1;
        for (const flt of ctx.filters) {
          m2 *= biquadMagSq(flt.type, flt.frequency.value, flt.Q.value, f);
        }
        pow10k += m2;
      }
      const rms10k = Math.sqrt(((timbre.gain * timbre.gain) / 3) * (pow10k / bins));
      const energy10k = Math.sqrt(rms10k * rms10k * timbre.decaySec);
      return { rms10k, energy10k, timbre };
    }

    const hatG = measureHatPhoneBand('g');
    const hatXNorm = measureHatPhoneBand('x');
    const hatXAcc = measureHatPhoneBand('X');

    const db = (a: number, b: number) => 20 * Math.log10(a / b);
    assert.ok(
      db(hatXAcc.rms10k, hatXNorm.rms10k) >= 5.5,
      `hat X/x <=10 kHz peak RMS delta (${db(hatXAcc.rms10k, hatXNorm.rms10k).toFixed(2)} dB) must be >= 5.5 dB`,
    );
    assert.ok(
      db(hatXAcc.energy10k, hatXNorm.energy10k) >= 8.0,
      `hat X/x <=10 kHz integrated energy delta (${db(hatXAcc.energy10k, hatXNorm.energy10k).toFixed(2)} dB) must be >= 8.0 dB`,
    );
    assert.ok(
      db(hatXNorm.rms10k, hatG.rms10k) >= 7.0,
      `hat x/g <=10 kHz peak RMS delta (${db(hatXNorm.rms10k, hatG.rms10k).toFixed(2)} dB) must be >= 7.0 dB`,
    );
    assert.ok(
      hatXAcc.timbre.decaySec >= hatXNorm.timbre.decaySec * 1.6,
      'hat X decay should feel noticeably looser than normal x tick',
    );
    assert.ok(
      hatXAcc.timbre.decaySec < computeVoiceTimbre('open_hat', 'x').decaySec * 0.5,
      'hat X decay must stay less than half of open_hat(x) so accents never mimic open_hat',
    );

    // Open hat also achieves >= 4.0 dB <=10 kHz peak RMS contrast on X vs x and >= 7.0 dB on x vs g.
    function measureOpenHatPhoneBand(token: 'g' | 'x' | 'X') {
      const bank = new VoiceBank();
      const ctx = new FakeAudioContext(48000);
      bank.triggerVoice(ctx, ctx.createGain(), 'open_hat', token, 1.0);
      const timbre = computeVoiceTimbre('open_hat', token);
      const oscFreqs = ctx.oscs.map((o) => o.frequency.value);
      let pow10k = 0;
      for (const f0 of oscFreqs) {
        for (let k = 1; k * f0 <= 10000; k += 2) {
          const f = k * f0;
          const amp = 4 / (Math.PI * k) / oscFreqs.length;
          let m2 = 1;
          for (const flt of ctx.filters) {
            m2 *= biquadMagSq(flt.type, flt.frequency.value, flt.Q.value, f);
          }
          pow10k += ((amp * amp) / 2) * m2;
        }
      }
      return timbre.gain * Math.sqrt(pow10k);
    }

    const ohG = measureOpenHatPhoneBand('g');
    const ohXNorm = measureOpenHatPhoneBand('x');
    const ohXAcc = measureOpenHatPhoneBand('X');
    assert.ok(
      db(ohXAcc, ohXNorm) >= 4.0,
      `open_hat X/x <=10 kHz RMS delta (${db(ohXAcc, ohXNorm).toFixed(2)} dB) must be >= 4.0 dB`,
    );
    assert.ok(
      db(ohXNorm, ohG) >= 7.0,
      `open_hat x/g <=10 kHz RMS delta (${db(ohXNorm, ohG).toFixed(2)} dB) must be >= 7.0 dB`,
    );
  });

  it('delivers clear phone-speaker band (>=180 Hz) and post-master contrast between X, x, and g on kick', () => {
    const bank = new VoiceBank();

    // Verify per-velocity graph wiring: velocity-scaled saturation curves, pitch sweep, lowpass, and beater transient.
    const snapshots = (['g', 'x', 'X'] as const).map((token) => {
      const ctx = new FakeAudioContext(48000);
      const dest = ctx.createGain();
      bank.triggerVoice(ctx, dest, 'kick', token, 1.0);

      assert.equal(ctx.filters.length, 1, `kick(${token}) uses one velocity lowpass`);
      assert.equal(ctx.shapers.length, 1, `kick(${token}) uses one velocity-scaled waveshaper`);
      const filter = ctx.filters[0]!;
      const shaper = ctx.shapers[0]!;
      const bodyOsc = ctx.oscs[0]!;
      const vca = ctx.gains[1]!;
      assert.equal(filter.type, 'lowpass');
      assert.ok(shaper.curve !== null && shaper.curve.length >= 2);
      assert.ok(shaper.connectedTo.includes(filter));
      assert.ok(filter.connectedTo.includes(vca));
      assert.ok(vca.connectedTo.includes(dest));

      // Probe shaper nonlinearity at +0.5 input (index ~75% along [-1, 1] curve) to verify drive scales with velocity.
      const probeIdx = Math.round(((0.5 + 1) / 2) * (shaper.curve.length - 1));
      const clickOsc = ctx.oscs[1] ?? null;
      const clickVca = ctx.gains[2] ?? null;
      if (token === 'g') {
        assert.equal(clickOsc, null, 'ghost kick omits beater click oscillator');
      } else {
        assert.ok(clickOsc !== null && clickVca !== null, `kick(${token}) includes triangle beater transient`);
        assert.equal(clickOsc.type, 'triangle');
        assert.ok(clickVca.connectedTo.includes(filter));
      }

      return {
        token,
        pitchStartHz: bodyOsc.frequency.calls.find((c) => c.op === 'set')?.value ?? 0,
        lowpassHz: filter.frequency.value,
        peakGain: vca.gain.calls.find((c) => c.op === 'linear')?.value ?? 0,
        shaperHalfOut: shaper.curve[probeIdx] ?? 0,
        clickPeakGain: clickVca?.gain.calls.find((c) => c.op === 'linear')?.value ?? 0,
      };
    });

    const [kickG, kickXNorm, kickXAcc] = snapshots as [
      (typeof snapshots)[number],
      (typeof snapshots)[number],
      (typeof snapshots)[number],
    ];
    assert.ok(
      kickXAcc.pitchStartHz > kickXNorm.pitchStartHz && kickXNorm.pitchStartHz > kickG.pitchStartHz,
      'kick pitch-drop start rises g < x < X',
    );
    assert.ok(
      kickXAcc.shaperHalfOut > kickXNorm.shaperHalfOut &&
        kickXNorm.shaperHalfOut > kickG.shaperHalfOut,
      'kick waveshaper saturation drive rises g < x < X',
    );
    assert.ok(
      kickXAcc.lowpassHz > kickXNorm.lowpassHz && kickXNorm.lowpassHz > kickG.lowpassHz,
      'kick lowpass opens g < x < X',
    );
    assert.ok(
      kickXAcc.clickPeakGain > kickXNorm.clickPeakGain &&
        kickXNorm.clickPeakGain > kickG.clickPeakGain,
      'kick beater click gain rises g < x < X',
    );
    assert.ok(
      KICK_VELOCITY_PROFILES.X.decaySec >= KICK_VELOCITY_PROFILES.x.decaySec * 1.35,
      'kick X decay should feel noticeably fuller than normal x',
    );
    assert.ok(
      KICK_VELOCITY_PROFILES.x.decaySec >= KICK_VELOCITY_PROFILES.g.decaySec * 1.5,
      'kick x decay should stay clearly fuller than ghost g',
    );

    // Discrete-time DSP check through MASTER_HEADROOM_GAIN + tanh(1.25x) soft-clipper, solo and layered with hat(x).
    const fs = 48000;
    function makeBiquad(type: 'lowpass' | 'highpass', f0: number, qDb: number) {
      const w0 = (2 * Math.PI * f0) / fs;
      const cosw0 = Math.cos(w0);
      const sinw0 = Math.sin(w0);
      const qLin = Math.pow(10, qDb / 20);
      const alpha = sinw0 / (2 * qLin);
      const b0Raw = type === 'lowpass' ? (1 - cosw0) / 2 : (1 + cosw0) / 2;
      const b1Raw = type === 'lowpass' ? 1 - cosw0 : -(1 + cosw0);
      const b2Raw = b0Raw;
      const a0 = 1 + alpha;
      const b0 = b0Raw / a0;
      const b1 = b1Raw / a0;
      const b2 = b2Raw / a0;
      const a1 = (-2 * cosw0) / a0;
      const a2 = (1 - alpha) / a0;
      let x1 = 0;
      let x2 = 0;
      let y1 = 0;
      let y2 = 0;
      return (x: number) => {
        const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
        x2 = x1;
        x1 = x;
        y2 = y1;
        y1 = y;
        return y;
      };
    }

    function measureKickPostMaster(token: 'g' | 'x' | 'X', withLayeredHatX: boolean) {
      const p = KICK_VELOCITY_PROFILES[token];
      const totalSamples = Math.floor(0.34 * fs);
      const lp = makeBiquad('lowpass', p.lowpassHz, p.lowpassQ);
      const phoneHp = makeBiquad('highpass', 180, 0);
      const phoneLp = makeBiquad('lowpass', 1400, 0);
      const hatHp = makeBiquad('highpass', HAT_HIGHPASS_HZ, 0.5);
      const hatLp = makeBiquad('lowpass', 9200, 0);
      const hatTimbre = computeVoiceTimbre('hat', 'x');
      let seed = 12345;
      const nextRand = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return (seed / 0xffffffff) * 2 - 1;
      };

      let bodyPhase = 0;
      let clickPhase = 0;
      let sumAll = 0;
      let sumPhoneKickBand = 0;
      let peakAll = 0;

      for (let i = 0; i < totalSamples; i += 1) {
        const t = i / fs;
        const f =
          t < p.pitchDropSec
            ? p.pitchStartHz * Math.pow(p.pitchEndHz / p.pitchStartHz, t / p.pitchDropSec)
            : p.pitchEndHz;
        bodyPhase += (2 * Math.PI * f) / fs;
        const body = Math.tanh(p.shaperDrive * Math.sin(bodyPhase));

        let click = 0;
        if (p.clickGain > 0 && p.clickDecaySec > 0 && t < p.clickDecaySec) {
          const cf =
            p.clickStartHz * Math.pow(p.clickEndHz / p.clickStartHz, t / p.clickDecaySec);
          clickPhase += (2 * Math.PI * cf) / fs;
          const tri = (2 / Math.PI) * Math.asin(Math.sin(clickPhase));
          const cEnv =
            t < 0.002
              ? 0.0001 + (p.clickGain - 0.0001) * (t / 0.002)
              : p.clickGain *
                Math.pow(0.0001 / p.clickGain, (t - 0.002) / (p.clickDecaySec - 0.002));
          click = tri * cEnv;
        }

        const vcaEnv =
          t < 0.004
            ? 0.0001 + (p.gain - 0.0001) * (t / 0.004)
            : t < p.decaySec
              ? p.gain * Math.pow(0.0001 / p.gain, (t - 0.004) / (p.decaySec - 0.004))
              : 0;
        let mix = lp(body + click) * vcaEnv;

        if (withLayeredHatX && t < hatTimbre.decaySec) {
          const hEnv =
            t < 0.001
              ? 0.0001 + (hatTimbre.gain - 0.0001) * (t / 0.001)
              : hatTimbre.gain *
                Math.pow(0.0001 / hatTimbre.gain, (t - 0.001) / (hatTimbre.decaySec - 0.001));
          mix += hatLp(hatHp(nextRand())) * hEnv;
        }

        const out = Math.tanh(1.25 * MASTER_HEADROOM_GAIN * mix);
        const phoneBand = phoneLp(phoneHp(out));
        sumAll += out * out;
        sumPhoneKickBand += phoneBand * phoneBand;
        peakAll = Math.max(peakAll, Math.abs(out));
      }

      return {
        energyAll: Math.sqrt(sumAll / fs),
        energyPhoneBand: Math.sqrt(sumPhoneKickBand / fs),
        peakAll,
      };
    }

    const db = (a: number, b: number) => 20 * Math.log10(a / b);

    const soloG = measureKickPostMaster('g', false);
    const soloXNorm = measureKickPostMaster('x', false);
    const soloXAcc = measureKickPostMaster('X', false);
    assert.ok(
      db(soloXAcc.energyAll, soloXNorm.energyAll) >= 6.5,
      `solo kick X/x full-band energy delta (${db(soloXAcc.energyAll, soloXNorm.energyAll).toFixed(2)} dB) must be >= 6.5 dB`,
    );
    assert.ok(
      db(soloXAcc.energyPhoneBand, soloXNorm.energyPhoneBand) >= 9.0,
      `solo kick X/x phone-band (180-1400 Hz) energy delta (${db(soloXAcc.energyPhoneBand, soloXNorm.energyPhoneBand).toFixed(2)} dB) must be >= 9.0 dB`,
    );
    assert.ok(
      db(soloXAcc.peakAll, soloXNorm.peakAll) >= 5.0,
      `solo kick X/x post-master peak delta (${db(soloXAcc.peakAll, soloXNorm.peakAll).toFixed(2)} dB) must be >= 5.0 dB`,
    );
    assert.ok(
      db(soloXNorm.energyAll, soloG.energyAll) >= 8.0,
      `solo kick x/g full-band energy delta (${db(soloXNorm.energyAll, soloG.energyAll).toFixed(2)} dB) must be >= 8.0 dB`,
    );
    assert.ok(
      db(soloXNorm.energyPhoneBand, soloG.energyPhoneBand) >= 9.0,
      `solo kick x/g phone-band energy delta (${db(soloXNorm.energyPhoneBand, soloG.energyPhoneBand).toFixed(2)} dB) must be >= 9.0 dB`,
    );

    const layeredXNorm = measureKickPostMaster('x', true);
    const layeredXAcc = measureKickPostMaster('X', true);
    assert.ok(
      db(layeredXAcc.energyPhoneBand, layeredXNorm.energyPhoneBand) >= 9.0,
      `kick+hat(x) X/x phone-band energy delta (${db(layeredXAcc.energyPhoneBand, layeredXNorm.energyPhoneBand).toFixed(2)} dB) must be >= 9.0 dB`,
    );
    assert.ok(
      db(layeredXAcc.peakAll, layeredXNorm.peakAll) >= 4.5,
      `kick+hat(x) X/x post-master peak delta (${db(layeredXAcc.peakAll, layeredXNorm.peakAll).toFixed(2)} dB) must be >= 4.5 dB`,
    );
  });

  it('delivers clear phone-speaker band (300-6000 Hz) and post-master contrast between X, x, and g on rim', () => {
    const bank = new VoiceBank();

    // Verify per-velocity graph wiring: aligned 1120 Hz shell overtone, velocity-scaled saturation, directional lowpass, and stick transient.
    const snapshots = (['g', 'x', 'X'] as const).map((token) => {
      const ctx = new FakeAudioContext(48000);
      const dest = ctx.createGain();
      bank.triggerVoice(ctx, dest, 'rim', token, 1.0);

      assert.equal(ctx.oscs.length, 2, `rim(${token}) uses body triangle + shell sine oscillators`);
      assert.equal(ctx.shapers.length, 1, `rim(${token}) uses one velocity-scaled shell waveshaper`);
      assert.equal(ctx.filters.length, 2, `rim(${token}) uses shell lowpass + stick bandpass`);
      assert.equal(ctx.sources.length, 1, `rim(${token}) uses one stick noise source`);

      const [bodyOsc, overtoneOsc] = ctx.oscs as [FakeOscillatorNode, FakeOscillatorNode];
      const [shellFilter, stickFilter] = ctx.filters as [
        FakeBiquadFilterNode,
        FakeBiquadFilterNode,
      ];
      const shellShaper = ctx.shapers[0]!;
      const stickNoise = ctx.sources[0]!;
      // gains[0] is dest; triggerRim creates shellMix, shellVca, bodyGain, overtoneGain, stickVca.
      const shellMix = ctx.gains[1]!;
      const shellVca = ctx.gains[2]!;
      const bodyGain = ctx.gains[3]!;
      const overtoneGain = ctx.gains[4]!;
      const stickVca = ctx.gains[5]!;

      assert.equal(bodyOsc.type, 'triangle');
      assert.equal(overtoneOsc.type, 'sine');
      assert.equal(overtoneOsc.frequency.value, 1120);
      assert.equal(shellFilter.type, 'lowpass');
      assert.equal(stickFilter.type, 'bandpass');
      assert.ok(shellShaper.curve !== null && shellShaper.curve.length >= 2);
      assert.ok(bodyOsc.connectedTo.includes(bodyGain));
      assert.ok(bodyGain.connectedTo.includes(shellMix));
      assert.ok(overtoneOsc.connectedTo.includes(overtoneGain));
      assert.ok(overtoneGain.connectedTo.includes(shellMix));
      assert.ok(shellMix.connectedTo.includes(shellShaper));
      assert.ok(shellShaper.connectedTo.includes(shellFilter));
      assert.ok(shellFilter.connectedTo.includes(shellVca));
      assert.ok(shellVca.connectedTo.includes(dest));
      assert.ok(stickNoise.connectedTo.includes(stickFilter));
      assert.ok(stickFilter.connectedTo.includes(stickVca));
      assert.ok(stickVca.connectedTo.includes(dest));
      assert.equal(stickNoise.startedOffset, NOISE_BUFFER_OFFSETS.rimStick);

      const probeIdx = Math.round(((0.5 + 1) / 2) * (shellShaper.curve.length - 1));
      return {
        token,
        shellFilterHz: shellFilter.frequency.value,
        shellFilterQ: shellFilter.Q.value,
        shaperHalfOut: shellShaper.curve[probeIdx] ?? 0,
        bodyGain: bodyGain.gain.value,
        overtoneGain: overtoneGain.gain.value,
        shellPeakGain: shellVca.gain.calls.find((c) => c.op === 'linear')?.value ?? 0,
        stickFilterHz: stickFilter.frequency.value,
        stickPeakGain: stickVca.gain.calls.find((c) => c.op === 'linear')?.value ?? 0,
      };
    });

    const [rimG, rimXNorm, rimXAcc] = snapshots as [
      (typeof snapshots)[number],
      (typeof snapshots)[number],
      (typeof snapshots)[number],
    ];
    assert.ok(
      rimXAcc.shellFilterHz > rimXNorm.shellFilterHz && rimXNorm.shellFilterHz > rimG.shellFilterHz,
      'rim shell lowpass opens g < x < X',
    );
    assert.ok(
      rimXAcc.shellFilterQ > rimXNorm.shellFilterQ && rimXNorm.shellFilterQ > rimG.shellFilterQ,
      'rim shell presence Q rises g < x < X',
    );
    assert.ok(
      rimXAcc.shaperHalfOut > rimXNorm.shaperHalfOut && rimXNorm.shaperHalfOut > rimG.shaperHalfOut,
      'rim waveshaper saturation drive rises g < x < X',
    );
    assert.ok(
      rimXAcc.overtoneGain > rimXNorm.overtoneGain && rimXNorm.overtoneGain > rimG.overtoneGain,
      'rim 1120 Hz overtone presence rises g < x < X',
    );
    assert.ok(
      rimXAcc.stickFilterHz > rimXNorm.stickFilterHz && rimXNorm.stickFilterHz > rimG.stickFilterHz,
      'rim stick transient filter opens g < x < X',
    );
    assert.ok(
      rimXAcc.stickPeakGain > rimXNorm.stickPeakGain && rimXNorm.stickPeakGain > rimG.stickPeakGain,
      'rim stick transient gain rises g < x < X',
    );
    assert.ok(
      RIM_VELOCITY_PROFILES.X.decaySec <= 0.05,
      'rim accent decay must stay an ultra-short dry click distinct from snare and clap',
    );

    const fs = 48000;
    function makeBiquad(type: 'lowpass' | 'highpass' | 'bandpass', f0: number, qParam: number) {
      const w0 = (2 * Math.PI * f0) / fs;
      const cosw0 = Math.cos(w0);
      const sinw0 = Math.sin(w0);
      let b0Raw: number;
      let b1Raw: number;
      let b2Raw: number;
      let alpha: number;
      if (type === 'bandpass') {
        alpha = sinw0 / (2 * qParam);
        b0Raw = alpha;
        b1Raw = 0;
        b2Raw = -alpha;
      } else {
        const qLin = Math.pow(10, qParam / 20);
        alpha = sinw0 / (2 * qLin);
        b0Raw = type === 'lowpass' ? (1 - cosw0) / 2 : (1 + cosw0) / 2;
        b1Raw = type === 'lowpass' ? 1 - cosw0 : -(1 + cosw0);
        b2Raw = b0Raw;
      }
      const a0 = 1 + alpha;
      const b0 = b0Raw / a0;
      const b1 = b1Raw / a0;
      const b2 = b2Raw / a0;
      const a1 = (-2 * cosw0) / a0;
      const a2 = (1 - alpha) / a0;
      let x1 = 0;
      let x2 = 0;
      let y1 = 0;
      let y2 = 0;
      return (x: number) => {
        const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
        x2 = x1;
        x1 = x;
        y2 = y1;
        y1 = y;
        return y;
      };
    }

    function measureRimPostMaster(token: 'g' | 'x' | 'X', withLayeredHatX: boolean) {
      const p = RIM_VELOCITY_PROFILES[token];
      const totalSamples = Math.floor(0.08 * fs);
      const shellLp = makeBiquad('lowpass', p.shellFilterHz, p.shellFilterQ);
      const stickBp = makeBiquad('bandpass', p.stickFilterHz, p.stickFilterQ);
      const phoneHp = makeBiquad('highpass', 300, 0);
      const phoneLp = makeBiquad('lowpass', 6000, 0);
      const upperHp = makeBiquad('highpass', 1300, 0);
      const upperLp = makeBiquad('lowpass', 6000, 0);
      const hiHp = makeBiquad('highpass', 800, 0);
      const loLp = makeBiquad('lowpass', 800, 0);
      const hatHp = makeBiquad('highpass', HAT_HIGHPASS_HZ, 0.5);
      const hatLp = makeBiquad('lowpass', 9200, 0);
      const hatTimbre = computeVoiceTimbre('hat', 'x');
      let seedStick = 98765;
      let seedHat = 54321;
      const nextStick = () => {
        seedStick = (seedStick * 1664525 + 1013904223) >>> 0;
        return (seedStick / 0xffffffff) * 2 - 1;
      };
      const nextHat = () => {
        seedHat = (seedHat * 1664525 + 1013904223) >>> 0;
        return (seedHat / 0xffffffff) * 2 - 1;
      };

      let bodyPhase = 0;
      let overtonePhase = 0;
      let sumAll = 0;
      let sumPhone = 0;
      let sumUpper = 0;
      let sumHi = 0;
      let sumLo = 0;
      let peakAll = 0;

      for (let i = 0; i < totalSamples; i += 1) {
        const t = i / fs;
        bodyPhase += (2 * Math.PI * p.bodyHz) / fs;
        overtonePhase += (2 * Math.PI * p.overtoneHz) / fs;
        const bodyTri = (2 / Math.PI) * Math.asin(Math.sin(bodyPhase));
        const shellRaw = p.bodyGain * bodyTri + p.overtoneGain * Math.sin(overtonePhase);
        const shellShaped = Math.tanh(p.shaperDrive * Math.max(-1, Math.min(1, shellRaw)));
        const shellEnv =
          t < 0.0015
            ? 0.0001 + (p.gain - 0.0001) * (t / 0.0015)
            : t < p.decaySec
              ? p.gain * Math.pow(0.0001 / p.gain, (t - 0.0015) / (p.decaySec - 0.0015))
              : 0;
        let mix = shellLp(shellShaped) * shellEnv;

        if (t < p.stickDecaySec) {
          const stickEnv =
            t < 0.001
              ? 0.0001 + (p.stickGain - 0.0001) * (t / 0.001)
              : p.stickGain *
                Math.pow(0.0001 / p.stickGain, (t - 0.001) / (p.stickDecaySec - 0.001));
          mix += stickBp(nextStick()) * stickEnv;
        }

        if (withLayeredHatX && t < hatTimbre.decaySec) {
          const hEnv =
            t < 0.001
              ? 0.0001 + (hatTimbre.gain - 0.0001) * (t / 0.001)
              : hatTimbre.gain *
                Math.pow(0.0001 / hatTimbre.gain, (t - 0.001) / (hatTimbre.decaySec - 0.001));
          mix += hatLp(hatHp(nextHat())) * hEnv;
        }

        const out = Math.tanh(1.25 * MASTER_HEADROOM_GAIN * mix);
        const phone = phoneLp(phoneHp(out));
        const upper = upperLp(upperHp(out));
        const hi = hiHp(out);
        const lo = loLp(out);
        sumAll += out * out;
        sumPhone += phone * phone;
        sumUpper += upper * upper;
        sumHi += hi * hi;
        sumLo += lo * lo;
        peakAll = Math.max(peakAll, Math.abs(out));
      }

      return {
        energyAll: Math.sqrt(sumAll / fs),
        energyPhoneBand: Math.sqrt(sumPhone / fs),
        energyUpperCrack: Math.sqrt(sumUpper / fs),
        woodyHiLoDb: 20 * Math.log10(Math.sqrt(sumHi) / Math.sqrt(sumLo)),
        peakAll,
      };
    }

    const db = (a: number, b: number) => 20 * Math.log10(a / b);

    const soloG = measureRimPostMaster('g', false);
    const soloXNorm = measureRimPostMaster('x', false);
    const soloXAcc = measureRimPostMaster('X', false);
    assert.ok(
      db(soloXAcc.energyAll, soloXNorm.energyAll) >= 7.0,
      `solo rim X/x full-band energy delta (${db(soloXAcc.energyAll, soloXNorm.energyAll).toFixed(2)} dB) must be >= 7.0 dB`,
    );
    assert.ok(
      db(soloXAcc.energyPhoneBand, soloXNorm.energyPhoneBand) >= 7.0,
      `solo rim X/x phone-band (300-6000 Hz) energy delta (${db(soloXAcc.energyPhoneBand, soloXNorm.energyPhoneBand).toFixed(2)} dB) must be >= 7.0 dB`,
    );
    assert.ok(
      db(soloXAcc.energyUpperCrack, soloXNorm.energyUpperCrack) >= 7.5,
      `solo rim X/x upper-crack (1300-6000 Hz) energy delta (${db(soloXAcc.energyUpperCrack, soloXNorm.energyUpperCrack).toFixed(2)} dB) must be >= 7.5 dB`,
    );
    assert.ok(
      db(soloXAcc.peakAll, soloXNorm.peakAll) >= 6.0,
      `solo rim X/x post-master peak delta (${db(soloXAcc.peakAll, soloXNorm.peakAll).toFixed(2)} dB) must be >= 6.0 dB`,
    );
    assert.ok(
      db(soloXNorm.energyPhoneBand, soloG.energyPhoneBand) >= 8.0,
      `solo rim x/g phone-band energy delta (${db(soloXNorm.energyPhoneBand, soloG.energyPhoneBand).toFixed(2)} dB) must be >= 8.0 dB`,
    );
    assert.ok(
      soloXNorm.woodyHiLoDb >= 2.5 && soloXAcc.woodyHiLoDb >= 3.0,
      `rim must keep >800 Hz woody overtone dominant over 480 Hz body (x=${soloXNorm.woodyHiLoDb.toFixed(2)} dB, X=${soloXAcc.woodyHiLoDb.toFixed(2)} dB)`,
    );

    const layeredXNorm = measureRimPostMaster('x', true);
    const layeredXAcc = measureRimPostMaster('X', true);
    assert.ok(
      db(layeredXAcc.energyPhoneBand, layeredXNorm.energyPhoneBand) >= 7.0,
      `rim+hat(x) X/x phone-band energy delta (${db(layeredXAcc.energyPhoneBand, layeredXNorm.energyPhoneBand).toFixed(2)} dB) must be >= 7.0 dB`,
    );
    assert.ok(
      db(layeredXAcc.peakAll, layeredXNorm.peakAll) >= 5.0,
      `rim+hat(x) X/x post-master peak delta (${db(layeredXAcc.peakAll, layeredXNorm.peakAll).toFixed(2)} dB) must be >= 5.0 dB`,
    );
  });

  it('delivers clear phone-speaker band (180-2500 Hz) and post-master contrast between X, x, and g on tom', () => {
    const bank = new VoiceBank();

    // Verify per-velocity graph wiring: velocity-scaled pitch drop, 2nd harmonic mix, waveshaper drive, post-shaper attack, and lowpass.
    const snapshots = (['g', 'x', 'X'] as const).map((token) => {
      const ctx = new FakeAudioContext(48000);
      const dest = ctx.createGain();
      bank.triggerVoice(ctx, dest, 'tom', token, 1.0);

      assert.equal(ctx.oscs.length, 2, `tom(${token}) uses sine primary + triangle 2nd harmonic`);
      assert.equal(ctx.shapers.length, 1, `tom(${token}) uses one velocity-scaled waveshaper`);
      assert.equal(ctx.filters.length, 2, `tom(${token}) uses voice lowpass + stick attack bandpass`);
      assert.equal(ctx.sources.length, 1, `tom(${token}) uses one attack noise source`);

      const [primaryOsc, harmonicOsc] = ctx.oscs as [FakeOscillatorNode, FakeOscillatorNode];
      const [filter, attackFilter] = ctx.filters as [FakeBiquadFilterNode, FakeBiquadFilterNode];
      const shaper = ctx.shapers[0]!;
      const attackNoise = ctx.sources[0]!;
      // gains[0] is dest; triggerTom creates mix, harmonicGain, attackGain, vca.
      const mix = ctx.gains[1]!;
      const harmonicGain = ctx.gains[2]!;
      const attackGain = ctx.gains[3]!;
      const vca = ctx.gains[4]!;

      assert.equal(primaryOsc.type, 'sine');
      assert.equal(harmonicOsc.type, 'triangle');
      assert.equal(filter.type, 'lowpass');
      assert.equal(attackFilter.type, 'bandpass');
      assert.ok(shaper.curve !== null && shaper.curve.length >= 2);
      assert.ok(primaryOsc.connectedTo.includes(mix));
      assert.ok(harmonicOsc.connectedTo.includes(harmonicGain));
      assert.ok(harmonicGain.connectedTo.includes(mix));
      assert.ok(mix.connectedTo.includes(shaper));
      assert.ok(shaper.connectedTo.includes(filter));
      assert.ok(attackNoise.connectedTo.includes(attackFilter));
      assert.ok(attackFilter.connectedTo.includes(attackGain));
      assert.ok(attackGain.connectedTo.includes(filter));
      assert.ok(filter.connectedTo.includes(vca));
      assert.ok(vca.connectedTo.includes(dest));
      assert.equal(attackNoise.startedOffset, NOISE_BUFFER_OFFSETS.tomAttack);

      const pitchStartHz = primaryOsc.frequency.calls.find((c) => c.op === 'set')?.value ?? 0;
      const harmonicStartHz = harmonicOsc.frequency.calls.find((c) => c.op === 'set')?.value ?? 0;
      assert.equal(harmonicStartHz, pitchStartHz * 2);

      const probeIdx = Math.round(((0.5 + 1) / 2) * (shaper.curve.length - 1));
      return {
        token,
        pitchStartHz,
        harmonicGain: harmonicGain.gain.value,
        shaperHalfOut: shaper.curve[probeIdx] ?? 0,
        lowpassHz: filter.frequency.value,
        attackHz: attackFilter.frequency.value,
        attackPeakGain: attackGain.gain.calls.find((c) => c.op === 'linear')?.value ?? 0,
        peakGain: vca.gain.calls.find((c) => c.op === 'linear')?.value ?? 0,
      };
    });

    const [tomG, tomXNorm, tomXAcc] = snapshots as [
      (typeof snapshots)[number],
      (typeof snapshots)[number],
      (typeof snapshots)[number],
    ];
    assert.ok(
      tomXAcc.pitchStartHz > tomXNorm.pitchStartHz && tomXNorm.pitchStartHz > tomG.pitchStartHz,
      'tom pitch-drop start rises g < x < X',
    );
    assert.ok(
      tomXAcc.harmonicGain > tomXNorm.harmonicGain && tomXNorm.harmonicGain > tomG.harmonicGain,
      'tom 2nd harmonic mix rises g < x < X',
    );
    assert.ok(
      tomXAcc.shaperHalfOut > tomXNorm.shaperHalfOut && tomXNorm.shaperHalfOut > tomG.shaperHalfOut,
      'tom waveshaper saturation drive rises g < x < X',
    );
    assert.ok(
      tomXAcc.lowpassHz > tomXNorm.lowpassHz && tomXNorm.lowpassHz > tomG.lowpassHz,
      'tom lowpass opens g < x < X',
    );
    assert.ok(
      tomXAcc.attackHz > tomXNorm.attackHz && tomXNorm.attackHz > tomG.attackHz,
      'tom attack transient filter opens g < x < X',
    );
    assert.ok(
      tomXAcc.attackPeakGain > tomXNorm.attackPeakGain &&
        tomXNorm.attackPeakGain > tomG.attackPeakGain,
      'tom attack transient gain rises g < x < X',
    );
    assert.ok(
      TOM_VELOCITY_PROFILES.X.decaySec >= TOM_VELOCITY_PROFILES.x.decaySec * 1.4,
      'tom X decay should ring noticeably fuller than normal x',
    );
    assert.ok(
      TOM_VELOCITY_PROFILES.x.decaySec >= TOM_VELOCITY_PROFILES.g.decaySec * 1.5,
      'tom x decay should stay clearly fuller than ghost g',
    );

    const fs = 48000;
    function makeBiquad(type: 'lowpass' | 'highpass' | 'bandpass', f0: number, qParam: number) {
      const w0 = (2 * Math.PI * f0) / fs;
      const cosw0 = Math.cos(w0);
      const sinw0 = Math.sin(w0);
      let b0Raw: number;
      let b1Raw: number;
      let b2Raw: number;
      let alpha: number;
      if (type === 'bandpass') {
        alpha = sinw0 / (2 * qParam);
        b0Raw = alpha;
        b1Raw = 0;
        b2Raw = -alpha;
      } else {
        const qLin = Math.pow(10, qParam / 20);
        alpha = sinw0 / (2 * qLin);
        b0Raw = type === 'lowpass' ? (1 - cosw0) / 2 : (1 + cosw0) / 2;
        b1Raw = type === 'lowpass' ? 1 - cosw0 : -(1 + cosw0);
        b2Raw = b0Raw;
      }
      const a0 = 1 + alpha;
      const b0 = b0Raw / a0;
      const b1 = b1Raw / a0;
      const b2 = b2Raw / a0;
      const a1 = (-2 * cosw0) / a0;
      const a2 = (1 - alpha) / a0;
      let x1 = 0;
      let x2 = 0;
      let y1 = 0;
      let y2 = 0;
      return (x: number) => {
        const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
        x2 = x1;
        x1 = x;
        y2 = y1;
        y1 = y;
        return y;
      };
    }

    function measureTomPostMaster(token: 'g' | 'x' | 'X', withLayeredHatX: boolean) {
      const p = TOM_VELOCITY_PROFILES[token];
      const totalSamples = Math.floor(0.38 * fs);
      const lp = makeBiquad('lowpass', p.lowpassHz, p.lowpassQ);
      const atkBp = makeBiquad('bandpass', p.attackHz, p.attackQ);
      const phoneHp = makeBiquad('highpass', 180, 0);
      const phoneLp = makeBiquad('lowpass', 2500, 0);
      const upperHp = makeBiquad('highpass', 450, 0);
      const upperLp = makeBiquad('lowpass', 2500, 0);
      const hatHp = makeBiquad('highpass', HAT_HIGHPASS_HZ, 0.5);
      const hatLp = makeBiquad('lowpass', 9200, 0);
      const hatTimbre = computeVoiceTimbre('hat', 'x');
      let seedAtk = 12345;
      let seedHat = 54321;
      const nextAtk = () => {
        seedAtk = (seedAtk * 1664525 + 1013904223) >>> 0;
        return (seedAtk / 0xffffffff) * 2 - 1;
      };
      const nextHat = () => {
        seedHat = (seedHat * 1664525 + 1013904223) >>> 0;
        return (seedHat / 0xffffffff) * 2 - 1;
      };

      let primaryPhase = 0;
      let harmonicPhase = 0;
      let sumAll = 0;
      let sumPhone = 0;
      let sumUpper = 0;
      let peakAll = 0;

      for (let i = 0; i < totalSamples; i += 1) {
        const t = i / fs;
        const f1 =
          t < p.pitchDropSec
            ? p.pitchStartHz * Math.pow(p.pitchEndHz / p.pitchStartHz, t / p.pitchDropSec)
            : p.pitchEndHz;
        primaryPhase += (2 * Math.PI * f1) / fs;
        harmonicPhase += (2 * Math.PI * (f1 * 2)) / fs;
        const tri = (2 / Math.PI) * Math.asin(Math.sin(harmonicPhase));
        const bodyRaw = Math.sin(primaryPhase) + p.harmonicGain * tri;
        const body = Math.tanh(p.shaperDrive * Math.max(-1, Math.min(1, bodyRaw)));

        let attack = 0;
        if (t < p.attackDecaySec) {
          const aEnv =
            t < 0.001
              ? 0.0001 + (p.attackGain - 0.0001) * (t / 0.001)
              : p.attackGain *
                Math.pow(0.0001 / p.attackGain, (t - 0.001) / (p.attackDecaySec - 0.001));
          attack = atkBp(nextAtk()) * aEnv;
        }

        const vcaEnv =
          t < 0.003
            ? 0.0001 + (p.gain - 0.0001) * (t / 0.003)
            : t < p.decaySec
              ? p.gain * Math.pow(0.0001 / p.gain, (t - 0.003) / (p.decaySec - 0.003))
              : 0;
        let mix = lp(body + attack) * vcaEnv;

        if (withLayeredHatX && t < hatTimbre.decaySec) {
          const hEnv =
            t < 0.001
              ? 0.0001 + (hatTimbre.gain - 0.0001) * (t / 0.001)
              : hatTimbre.gain *
                Math.pow(0.0001 / hatTimbre.gain, (t - 0.001) / (hatTimbre.decaySec - 0.001));
          mix += hatLp(hatHp(nextHat())) * hEnv;
        }

        const out = Math.tanh(1.25 * MASTER_HEADROOM_GAIN * mix);
        const phone = phoneLp(phoneHp(out));
        const upper = upperLp(upperHp(out));
        sumAll += out * out;
        sumPhone += phone * phone;
        sumUpper += upper * upper;
        peakAll = Math.max(peakAll, Math.abs(out));
      }

      return {
        energyAll: Math.sqrt(sumAll / fs),
        energyPhoneBand: Math.sqrt(sumPhone / fs),
        energyUpperMid: Math.sqrt(sumUpper / fs),
        peakAll,
      };
    }

    const db = (a: number, b: number) => 20 * Math.log10(a / b);

    const soloG = measureTomPostMaster('g', false);
    const soloXNorm = measureTomPostMaster('x', false);
    const soloXAcc = measureTomPostMaster('X', false);
    assert.ok(
      db(soloXAcc.energyAll, soloXNorm.energyAll) >= 6.5,
      `solo tom X/x full-band energy delta (${db(soloXAcc.energyAll, soloXNorm.energyAll).toFixed(2)} dB) must be >= 6.5 dB`,
    );
    assert.ok(
      db(soloXAcc.energyPhoneBand, soloXNorm.energyPhoneBand) >= 6.5,
      `solo tom X/x phone-band (180-2500 Hz) energy delta (${db(soloXAcc.energyPhoneBand, soloXNorm.energyPhoneBand).toFixed(2)} dB) must be >= 6.5 dB`,
    );
    assert.ok(
      db(soloXAcc.energyUpperMid, soloXNorm.energyUpperMid) >= 9.0,
      `solo tom X/x upper-mid (450-2500 Hz) energy delta (${db(soloXAcc.energyUpperMid, soloXNorm.energyUpperMid).toFixed(2)} dB) must be >= 9.0 dB`,
    );
    assert.ok(
      db(soloXAcc.peakAll, soloXNorm.peakAll) >= 5.5,
      `solo tom X/x post-master peak delta (${db(soloXAcc.peakAll, soloXNorm.peakAll).toFixed(2)} dB) must be >= 5.5 dB`,
    );
    assert.ok(
      db(soloXNorm.energyAll, soloG.energyAll) >= 8.0,
      `solo tom x/g full-band energy delta (${db(soloXNorm.energyAll, soloG.energyAll).toFixed(2)} dB) must be >= 8.0 dB`,
    );
    assert.ok(
      db(soloXNorm.energyPhoneBand, soloG.energyPhoneBand) >= 8.5,
      `solo tom x/g phone-band energy delta (${db(soloXNorm.energyPhoneBand, soloG.energyPhoneBand).toFixed(2)} dB) must be >= 8.5 dB`,
    );

    const layeredXNorm = measureTomPostMaster('x', true);
    const layeredXAcc = measureTomPostMaster('X', true);
    assert.ok(
      db(layeredXAcc.energyPhoneBand, layeredXNorm.energyPhoneBand) >= 6.5,
      `tom+hat(x) X/x phone-band energy delta (${db(layeredXAcc.energyPhoneBand, layeredXNorm.energyPhoneBand).toFixed(2)} dB) must be >= 6.5 dB`,
    );
    assert.ok(
      db(layeredXAcc.peakAll, layeredXNorm.peakAll) >= 4.0,
      `tom+hat(x) X/x post-master peak delta (${db(layeredXAcc.peakAll, layeredXNorm.peakAll).toFixed(2)} dB) must be >= 4.0 dB`,
    );
  });
});

describe('outside-React ring buffer and rAF PlayheadTracker', () => {
  it('enforces bounded ring buffer capacity and drains due steps in order', () => {
    const ring = new StepRingBuffer(4);
    for (let i = 0; i < 6; i += 1) {
      ring.push({
        globalStep: i,
        stepInPhrase: i,
        stepInBar: i,
        barIndex: 0,
        time: i * 0.1,
      });
    }
    assert.equal(ring.size(), 4);
    // Oldest two (0, 1) were overwritten; draining at 0.35 returns step 3.
    const due = ring.drainUpTo(0.35);
    assert.equal(due?.globalStep, 3);
    assert.equal(ring.size(), 2);
    assert.equal(ring.drainUpTo(0.35), null);
    assert.equal(ring.drainUpTo(0.6)?.globalStep, 5);
    assert.equal(ring.size(), 0);
  });

  it('toggles .is-playhead, .is-bar1, and .is-bar2 directly on DOM elements and clears on stop', () => {
    const timers = createFakeTimers();
    const ring = new StepRingBuffer(PLAYHEAD_RING_CAPACITY);
    let now = 0;
    const tracker = new PlayheadTracker(ring, () => now, {
      requestAnimationFrame: timers.requestAnimationFrame,
      cancelAnimationFrame: timers.cancelAnimationFrame,
    });

    const root = new FakeElement();
    const bar1 = new FakeElement();
    const bar2 = new FakeElement();
    const cells = Array.from({ length: 16 }, () => new FakeElement());
    const observed: Array<ScheduledStepEvent | null> = [];

    tracker.attach({
      rootElement: root,
      bar1Element: bar1,
      bar2Element: bar2,
      getStepElements: (step) => [cells[step]],
      onStepChange: (ev) => observed.push(ev),
    });

    ring.push({ globalStep: 0, stepInPhrase: 0, stepInBar: 0, barIndex: 0, time: 0.1 });
    ring.push({ globalStep: 16, stepInPhrase: 16, stepInBar: 0, barIndex: 1, time: 2.1 });

    tracker.start();
    assert.equal(timers.rafs.size, 1);

    now = 0.05;
    timers.runRaf();
    assert.equal(cells[0]?.classes.has('is-playhead'), false);

    now = 0.12;
    timers.runRaf();
    assert.equal(cells[0]?.classes.has('is-playhead'), true);
    assert.equal(root.classes.has('is-bar1'), true);
    assert.equal(bar1.classes.has('is-playhead'), true);
    assert.equal(bar2.classes.has('is-playhead'), false);

    now = 2.15;
    timers.runRaf();
    assert.equal(root.classes.has('is-bar1'), false);
    assert.equal(root.classes.has('is-bar2'), true);
    assert.equal(bar1.classes.has('is-playhead'), false);
    assert.equal(bar2.classes.has('is-playhead'), true);

    tracker.stop();
    assert.equal(timers.rafs.size, 0);
    assert.equal(cells[0]?.classes.has('is-playhead'), false);
    assert.equal(root.classes.has('is-bar1'), false);
    assert.equal(root.classes.has('is-bar2'), false);
    assert.equal(bar2.classes.has('is-playhead'), false);
    assert.equal(observed[observed.length - 1], null);
  });

  it('prevents zombie rAF loops when stop() is called inside onStepChange and cleans up step classes on detach', () => {
    const timers = createFakeTimers();
    const ring = new StepRingBuffer(PLAYHEAD_RING_CAPACITY);
    let now = 0.2;
    const tracker = new PlayheadTracker(ring, () => now, {
      requestAnimationFrame: timers.requestAnimationFrame,
      cancelAnimationFrame: timers.cancelAnimationFrame,
    });

    const cell = new FakeElement();
    let dynamicBar2: FakeElement | null = null;
    const detach = tracker.attach({
      bar2Element: () => dynamicBar2,
      getStepElements: () => [cell],
      onStepChange: (ev) => {
        if (ev?.globalStep === 1) {
          tracker.stop();
        }
      },
    });

    ring.push({ globalStep: 0, stepInPhrase: 0, stepInBar: 0, barIndex: 1, time: 0.1 });
    dynamicBar2 = new FakeElement();
    tracker.start();
    timers.runRaf();
    assert.equal(cell.classes.has('is-playhead'), true);
    assert.equal(dynamicBar2.classes.has('is-playhead'), true);

    // Detaching while active must clear step .is-playhead as well as bar classes.
    detach();
    assert.equal(cell.classes.has('is-playhead'), false);
    assert.equal(dynamicBar2.classes.has('is-playhead'), false);

    // Re-attach and verify synchronous stop() inside onStepChange leaves zero pending rAFs.
    tracker.attach({
      onStepChange: (ev) => {
        if (ev?.globalStep === 1) {
          tracker.stop();
        }
      },
    });
    ring.push({ globalStep: 1, stepInPhrase: 1, stepInBar: 1, barIndex: 0, time: 0.15 });
    timers.runRaf();
    assert.equal(timers.rafs.size, 0, 'stop() inside onStepChange must not reschedule rAF');
  });
});

describe('AudioEngine transport, 2-bar phrases, live BPM/swing, and Android lifecycle', () => {
  it('creates AudioContext lazily on first tap and calls resume() on every play', async () => {
    const timers = createFakeTimers();
    let createdCount = 0;
    let fakeCtx: FakeAudioContext | null = null;

    const engine = new AudioEngine({
      createAudioContext: () => {
        createdCount += 1;
        fakeCtx = new FakeAudioContext(48000);
        return fakeCtx;
      },
      setInterval: timers.setInterval,
      clearInterval: timers.clearInterval,
      setTimeout: timers.setTimeout,
      clearTimeout: timers.clearTimeout,
      requestAnimationFrame: timers.requestAnimationFrame,
      cancelAnimationFrame: timers.cancelAnimationFrame,
      hasWakeLockSupport: () => false,
    });

    assert.equal(createdCount, 0);
    assert.equal(engine.getDiagnostics().audioState, 'uninitialized');

    const ok1 = await engine.start({
      tracks: { kick: 'X...|X...|X...|X...' },
      bpm: 120,
      loop: true,
    });
    assert.equal(ok1, true);
    assert.equal(createdCount, 1);
    assert.equal(fakeCtx!.resumeCalls, 1);
    assert.equal(timers.intervals.size, 1);
    assert.equal([...timers.intervals.values()][0]?.ms, LOOKAHEAD_INTERVAL_MS);

    engine.stop();
    const ok2 = await engine.start({
      tracks: { kick: 'X...|X...|X...|X...' },
      bpm: 120,
      loop: true,
    });
    assert.equal(ok2, true);
    assert.equal(createdCount, 1, 'reuses existing non-closed AudioContext');
    assert.equal(fakeCtx!.resumeCalls, 2, 'calls resume() on every play handler');
    engine.dispose();
  });

  it('plays 2-bar phrases seamlessly into Bar 2 and wraps back to Bar 1 beat 1 without gaps', async () => {
    const timers = createFakeTimers();
    const fakeCtx = new FakeAudioContext(48000);
    const events: ScheduledStepEvent[] = [];

    const engine = new AudioEngine({
      createAudioContext: () => fakeCtx,
      setInterval: timers.setInterval,
      clearInterval: timers.clearInterval,
      setTimeout: timers.setTimeout,
      clearTimeout: timers.clearTimeout,
      requestAnimationFrame: timers.requestAnimationFrame,
      cancelAnimationFrame: timers.cancelAnimationFrame,
      hasWakeLockSupport: () => false,
    });

    let liveBar2Tom = '....|....|....|..xX';
    await engine.start({
      tracks: {
        kick: 'X...|....|X...|....',
        open_hat: '....|....|....|...x',
      },
      bar2Tracks: {
        kick: 'X...|....|X...|....',
        hat: 'x...|....|....|....',
        tom: liveBar2Tom,
      },
      getPattern: (barIndex) =>
        barIndex === 0
          ? { kick: 'X...|....|X...|....', open_hat: '....|....|....|...x' }
          : { kick: 'X...|....|X...|....', hat: 'x...|....|....|....', tom: liveBar2Tom },
      bpm: 120,
      swing: 0,
      loop: true,
      onStepScheduled: (ev) => events.push(ev),
    });

    // Advance virtual clock through 34 steps (120 BPM -> 0.125s/step = 4.25s).
    for (let ms = 25; ms <= 4300; ms += 25) {
      if (ms === 1800) {
        // Edit Bar 2 pattern live mid-loop before step 16 is scheduled.
        liveBar2Tom = 'x...|....|....|..xX';
      }
      fakeCtx.currentTime = ms / 1000;
      timers.runIntervals();
    }

    assert.ok(events.length >= 34);
    assert.equal(events[0]?.barIndex, 0);
    assert.equal(events[0]?.stepInBar, 0);
    assert.equal(events[15]?.barIndex, 0);
    assert.equal(events[15]?.stepInBar, 15);
    assert.equal(events[16]?.barIndex, 1);
    assert.equal(events[16]?.stepInBar, 0);
    assert.equal(events[31]?.barIndex, 1);
    assert.equal(events[31]?.stepInBar, 15);
    assert.equal(events[32]?.barIndex, 0);
    assert.equal(events[32]?.stepInBar, 0);

    // Every consecutive step is spaced by exactly 0.125s with zero gap across bar wrap.
    for (let i = 1; i < 34; i += 1) {
      const dt = (events[i]?.time ?? 0) - (events[i - 1]?.time ?? 0);
      assert.ok(Math.abs(dt - 0.125) < 1e-6, `step ${i} delta ${dt} should be 0.125s`);
    }

    // One-shot 2-bar clip with resolveDownbeat schedules 33 steps (0..31 + Bar 1 step 0).
    const oneShotEvents: ScheduledStepEvent[] = [];
    fakeCtx.currentTime = 10;
    await engine.start({
      tracks: { kick: 'X...|....|X...|....' },
      bar2Tracks: { tom: '....|....|....|..xX' },
      bpm: 120,
      loop: false,
      resolveDownbeat: true,
      onStepScheduled: (ev) => oneShotEvents.push(ev),
    });
    for (let ms = 25; ms <= 4500; ms += 25) {
      fakeCtx.currentTime = 10 + ms / 1000;
      timers.runIntervals();
    }
    assert.equal(oneShotEvents.length, 33);
    assert.equal(oneShotEvents[32]?.barIndex, 0);
    assert.equal(oneShotEvents[32]?.stepInBar, 0);
    assert.equal(oneShotEvents[32]?.isResolveDownbeat, true);
    engine.dispose();
  });

  it('applies live BPM and swing updates smoothly without catch-up bursts or dead-air stalls', async () => {
    const timers = createFakeTimers();
    const fakeCtx = new FakeAudioContext(48000);
    const events: ScheduledStepEvent[] = [];

    const engine = new AudioEngine({
      createAudioContext: () => fakeCtx,
      setInterval: timers.setInterval,
      clearInterval: timers.clearInterval,
      setTimeout: timers.setTimeout,
      clearTimeout: timers.clearTimeout,
      requestAnimationFrame: timers.requestAnimationFrame,
      cancelAnimationFrame: timers.cancelAnimationFrame,
      hasWakeLockSupport: () => false,
    });

    await engine.start({
      tracks: { hat: 'x.x.|x.x.|x.x.|x.x.' },
      bpm: 100,
      swing: 0,
      loop: true,
      onStepScheduled: (ev) => events.push(ev),
    });

    // Run 1 second at 100 BPM.
    for (let ms = 25; ms <= 1000; ms += 25) {
      fakeCtx.currentTime = ms / 1000;
      timers.runIntervals();
    }
    const countBeforeDouble = events.length;

    // Double BPM to 200 and add pocket swing mid-loop!
    engine.updateFeel({ bpm: 200, swing: 0.5 });

    for (let ms = 1025; ms <= 1600; ms += 25) {
      fakeCtx.currentTime = ms / 1000;
      timers.runIntervals();
    }

    // Halve BPM to 60 mid-loop!
    engine.updateFeel({ bpm: 60, swing: 0 });
    for (let ms = 1625; ms <= 2600; ms += 25) {
      fakeCtx.currentTime = ms / 1000;
      timers.runIntervals();
    }

    assert.ok(events.length > countBeforeDouble + 8);
    assert.equal(engine.getDiagnostics().catchUpBurstsPrevented, 0);

    // Timestamps must be strictly monotonic and never jump backward or stall > 0.35s.
    for (let i = 1; i < events.length; i += 1) {
      const dt = (events[i]?.time ?? 0) - (events[i - 1]?.time ?? 0);
      assert.ok(dt > 0.04, `step ${i} must never burst/overlap (dt=${dt})`);
      assert.ok(dt < 0.35, `step ${i} must never stall (dt=${dt})`);
    }
    engine.dispose();
  });

  it('hardens Android lifecycle: visibilitychange stop+suspend, never auto-resume, re-anchor with zero catch-up burst, interrupted state, and Wake Lock', async () => {
    const timers = createFakeTimers();
    const fakeCtx = new FakeAudioContext(48000);
    let visibility: DocumentVisibilityState = 'visible';
    const visHolder: { cb: (() => void) | null } = { cb: null };
    let wakeLockReleases = 0;
    let wakeLockRequests = 0;
    const stopReasons: StopReason[] = [];
    const scheduled: ScheduledStepEvent[] = [];

    const engine = new AudioEngine({
      createAudioContext: () => fakeCtx,
      setInterval: timers.setInterval,
      clearInterval: timers.clearInterval,
      setTimeout: timers.setTimeout,
      clearTimeout: timers.clearTimeout,
      requestAnimationFrame: timers.requestAnimationFrame,
      cancelAnimationFrame: timers.cancelAnimationFrame,
      getVisibilityState: () => visibility,
      addVisibilityListener: (cb) => {
        visHolder.cb = cb;
        return () => {
          visHolder.cb = null;
        };
      },
      hasWakeLockSupport: () => true,
      requestWakeLock: async (): Promise<WakeLockSentinelLike> => {
        wakeLockRequests += 1;
        return {
          release: async () => {
            wakeLockReleases += 1;
          },
        };
      },
    });

    await engine.start({
      tracks: { kick: 'X...|X...|X...|X...' },
      bpm: 120,
      loop: true,
      onStepScheduled: (ev) => scheduled.push(ev),
      onStop: (reason) => stopReasons.push(reason),
    });

    // Wait a microtask for wakeLock promise.
    await Promise.resolve();
    assert.equal(wakeLockRequests, 1);
    assert.equal(engine.getDiagnostics().wakeLockStatus, 'active');

    for (let ms = 25; ms <= 250; ms += 25) {
      fakeCtx.currentTime = ms / 1000;
      timers.runIntervals();
    }
    const countBeforeHide = scheduled.length;
    assert.ok(countBeforeHide > 0);
    assert.equal(engine.getDiagnostics().catchUpBurstsPrevented, 0);

    // Simulate page hide (user locks phone or switches apps on Android Chrome).
    visibility = 'hidden';
    visHolder.cb?.();

    assert.equal(engine.getDiagnostics().isPlaying, false);
    assert.equal(engine.getDiagnostics().visibilityStops, 1);
    assert.equal(engine.getDiagnostics().wakeLockStatus, 'released');
    assert.equal(wakeLockReleases, 1);
    assert.equal(fakeCtx.suspendCalls, 1);
    assert.equal(stopReasons[stopReasons.length - 1], 'visibility_hidden');
    assert.equal(timers.intervals.size, 0);

    // Simulate page becoming visible again after 30 seconds — must NEVER auto-resume!
    fakeCtx.currentTime = 30.0;
    visibility = 'visible';
    visHolder.cb?.();
    assert.equal(engine.getDiagnostics().isPlaying, false);
    assert.equal(scheduled.length, countBeforeHide);

    // User taps play again: first scheduled note re-anchors to currentTime + START_EPSILON_SEC (30.03s), ZERO burst!
    const eventsAfterRestart: ScheduledStepEvent[] = [];
    await engine.start({
      tracks: { kick: 'X...|X...|X...|X...' },
      bpm: 120,
      loop: true,
      onStepScheduled: (ev) => eventsAfterRestart.push(ev),
      onStop: (reason) => stopReasons.push(reason),
    });
    assert.equal(eventsAfterRestart.length, 1, 'initial tick schedules only notes within 100ms lookahead');
    assert.ok(
      Math.abs((eventsAfterRestart[0]?.time ?? 0) - (30.0 + START_EPSILON_SEC)) < 1e-6,
      'restart re-anchors to currentTime + START_EPSILON_SEC',
    );
    assert.equal(engine.getDiagnostics().catchUpBurstsPrevented, 0);

    // Simulate OS moving AudioContext to "interrupted" mid-playback -> treated as stopped!
    fakeCtx.setState('interrupted');
    assert.equal(engine.getDiagnostics().isPlaying, false);
    assert.equal(engine.getDiagnostics().audioState, 'interrupted');
    assert.equal(stopReasons[stopReasons.length - 1], 'context_not_running');

    // Attempting to start while context stays "interrupted" after resume() aborts safely.
    fakeCtx.nextResumeState = 'interrupted';
    const startedWhileInterrupted = await engine.start({
      tracks: { kick: 'X...|X...|X...|X...' },
      bpm: 120,
      loop: true,
    });
    assert.equal(startedWhileInterrupted, false);
    assert.equal(engine.getDiagnostics().isPlaying, false);

    engine.dispose();
  });

  it('releases Wake Lock even if stop() happens before requestWakeLock() resolves', async () => {
    const timers = createFakeTimers();
    const fakeCtx = new FakeAudioContext(48000);
    const lockHolder: { resolve: ((sentinel: WakeLockSentinelLike) => void) | null } = {
      resolve: null,
    };
    let released = false;

    const engine = new AudioEngine({
      createAudioContext: () => fakeCtx,
      setInterval: timers.setInterval,
      clearInterval: timers.clearInterval,
      setTimeout: timers.setTimeout,
      clearTimeout: timers.clearTimeout,
      requestAnimationFrame: timers.requestAnimationFrame,
      cancelAnimationFrame: timers.cancelAnimationFrame,
      hasWakeLockSupport: () => true,
      requestWakeLock: () =>
        new Promise<WakeLockSentinelLike>((resolve) => {
          lockHolder.resolve = resolve;
        }),
    });

    await engine.start({
      tracks: { kick: 'X...|X...|X...|X...' },
      bpm: 120,
      loop: true,
    });
    engine.stop();

    lockHolder.resolve?.({
      release: async () => {
        released = true;
      },
    });
    await Promise.resolve();
    assert.equal(released, true, 'late-resolving Wake Lock sentinel must be released immediately');
    engine.dispose();
  });

  it('re-anchors cleanly instead of firing a catch-up burst after a sudden main-thread stall', async () => {
    const timers = createFakeTimers();
    const fakeCtx = new FakeAudioContext(48000);
    const events: ScheduledStepEvent[] = [];

    const engine = new AudioEngine({
      createAudioContext: () => fakeCtx,
      setInterval: timers.setInterval,
      clearInterval: timers.clearInterval,
      setTimeout: timers.setTimeout,
      clearTimeout: timers.clearTimeout,
      requestAnimationFrame: timers.requestAnimationFrame,
      cancelAnimationFrame: timers.cancelAnimationFrame,
      hasWakeLockSupport: () => false,
    });

    await engine.start({
      tracks: { kick: 'X...|X...|X...|X...' },
      bpm: 120,
      loop: true,
      onStepScheduled: (ev) => events.push(ev),
    });
    assert.equal(events.length, 1);

    // Simulate a 2-second main-thread stall while ctx.currentTime kept advancing.
    fakeCtx.currentTime = 2.0;
    timers.runIntervals();

    // Must re-anchor to 2.0 + START_EPSILON_SEC instead of bursting 16 missed steps!
    assert.equal(events.length, 2);
    assert.ok(Math.abs((events[1]?.time ?? 0) - (2.0 + START_EPSILON_SEC)) < 1e-6);
    assert.equal(engine.getDiagnostics().catchUpBurstsPrevented, 1);
    engine.dispose();
  });

  it('never false-triggers the stall guard at 40 BPM + 100% swing and never schedules notes in the past', async () => {
    const timers = createFakeTimers();
    const fakeCtx = new FakeAudioContext(48000);
    const events: ScheduledStepEvent[] = [];

    const engine = new AudioEngine({
      createAudioContext: () => fakeCtx,
      setInterval: timers.setInterval,
      clearInterval: timers.clearInterval,
      setTimeout: timers.setTimeout,
      clearTimeout: timers.clearTimeout,
      requestAnimationFrame: timers.requestAnimationFrame,
      cancelAnimationFrame: timers.cancelAnimationFrame,
      hasWakeLockSupport: () => false,
    });

    await engine.start({
      tracks: { hat: 'xxxx|xxxx|xxxx|xxxx' },
      bpm: 40,
      swing: 1.0,
      loop: true,
      onStepScheduled: (ev) => events.push(ev),
    });

    // Step 0 scheduled at 0.030; nextBaseStepTime = 0.405; Step 1 actual swung time = 0.405 + 0.125 = 0.530.
    // Even with a 35ms late tick at t = 0.460, Step 1 is still 70ms in the future and must NOT false-trigger stall guard!
    fakeCtx.currentTime = 0.46;
    timers.runIntervals();

    assert.equal(events.length, 2);
    assert.ok(Math.abs((events[1]?.time ?? 0) - 0.53) < 1e-6);
    assert.equal(engine.getDiagnostics().catchUpBurstsPrevented, 0);

    // Every scheduled step must be >= ctx.currentTime even after a 40ms overrun.
    fakeCtx.currentTime = 0.95; // Step 2 base time is 0.780 (< 0.95) -> must re-anchor >= 0.95.
    timers.runIntervals();
    assert.ok((events[2]?.time ?? 0) >= 0.95);
    assert.equal(engine.getDiagnostics().catchUpBurstsPrevented, 1);
    engine.dispose();
  });

  it('aborts in-flight start() if page hides and returns while resume() is pending, and disconnects one-shot/loop gains on hide', async () => {
    const timers = createFakeTimers();
    const resumeHolder: { resolve: (() => void) | null } = { resolve: null };
    const fakeCtx = new FakeAudioContext(48000);
    fakeCtx.resume = () => {
      fakeCtx.resumeCalls += 1;
      return new Promise<void>((resolve) => {
        resumeHolder.resolve = () => {
          fakeCtx.state = 'running';
          resolve();
        };
      });
    };

    let visibility: DocumentVisibilityState = 'visible';
    const visHolder: { cb: (() => void) | null } = { cb: null };

    const engine = new AudioEngine({
      createAudioContext: () => fakeCtx,
      setInterval: timers.setInterval,
      clearInterval: timers.clearInterval,
      setTimeout: timers.setTimeout,
      clearTimeout: timers.clearTimeout,
      requestAnimationFrame: timers.requestAnimationFrame,
      cancelAnimationFrame: timers.cancelAnimationFrame,
      getVisibilityState: () => visibility,
      addVisibilityListener: (cb) => {
        visHolder.cb = cb;
        return () => {
          visHolder.cb = null;
        };
      },
      hasWakeLockSupport: () => false,
    });

    // User taps play; resume() is still pending.
    const startPromise = engine.start({
      tracks: { kick: 'X...|X...|X...|X...' },
      bpm: 120,
      loop: true,
    });

    // Page hides and returns visible BEFORE resume() resolves!
    visibility = 'hidden';
    visHolder.cb?.();
    visibility = 'visible';
    visHolder.cb?.();

    resumeHolder.resolve?.();
    const started = await startPromise;
    assert.equal(started, false, 'pending start must abort after visibility hide even if page returned visible');
    assert.equal(engine.getDiagnostics().isPlaying, false);

    // One-shot audition uses a managed gain node that disconnects immediately on visibility hide.
    fakeCtx.resume = async () => {
      fakeCtx.state = 'running';
    };
    const auditionOk = await engine.triggerOneShotVoice('open_hat', 'X');
    assert.equal(auditionOk, true);
    const gainsBeforeHide = fakeCtx.gains.length;
    assert.ok(gainsBeforeHide > 0);
    visibility = 'hidden';
    visHolder.cb?.();
    assert.equal(engine.getVoiceBank().getActiveOpenHat(), null);
    assert.ok(
      fakeCtx.gains.some((g) => g.disconnected),
      'one-shot audition gain disconnects immediately on visibility hide',
    );
    assert.equal(fakeCtx.suspendCalls, 1);

    // Loop runGain disconnects synchronously on visibility_hidden without waiting for background setTimeout.
    visibility = 'visible';
    const gainsBeforeLoop = fakeCtx.gains.length;
    await engine.start({
      tracks: { kick: 'X...|X...|X...|X...' },
      bpm: 120,
      loop: true,
    });
    const runGain = fakeCtx.gains[gainsBeforeLoop];
    visibility = 'hidden';
    visHolder.cb?.();
    assert.equal(runGain?.disconnected, true, 'loop runGain disconnects immediately on visibility_hidden');

    // Explicit phraseBars: 1 ignores bar2Tracks for one-shot step count and resolveDownbeat.
    visibility = 'visible';
    const oneBarEvents: ScheduledStepEvent[] = [];
    await engine.start({
      tracks: { kick: 'X...|....|X...|....' },
      bar2Tracks: { tom: '....|....|....|..xX' },
      phraseBars: 1,
      bpm: 120,
      loop: false,
      bars: 1,
      onStepScheduled: (ev) => oneBarEvents.push(ev),
    });
    for (let ms = 25; ms <= 2500; ms += 25) {
      fakeCtx.currentTime = ms / 1000;
      timers.runIntervals();
    }
    assert.equal(oneBarEvents.length, 16);
    assert.equal(oneBarEvents.every((e) => e.barIndex === 0 && !e.isResolveDownbeat), true);
    engine.dispose();
  });

  it('handles AudioContext constructor errors safely without throwing', async () => {
    const engine = new AudioEngine({
      createAudioContext: () => {
        throw new Error('blocked');
      },
      hasWakeLockSupport: () => false,
    });
    const ok = await engine.start({
      tracks: { kick: 'X...|....|X...|....' },
      bpm: 100,
    });
    assert.equal(ok, false);
    assert.equal(engine.getDiagnostics().audioState, 'uninitialized');
    engine.dispose();
  });
});

describe('7-voice contract schema updates', () => {
  it('accepts all 7 approved voices up to 4 active tracks and rejects >4 tracks or unknown voices', () => {
    assert.equal(
      DrumPatternSchema.safeParse({
        kick: 'X...|....|X...|....',
        snare: '....|X...|....|X...',
        open_hat: '....|....|....|..x.',
        tom: '....|....|....|...X',
      }).success,
      true,
    );

    // 5 active tracks rejected.
    assert.equal(
      DrumPatternSchema.safeParse({
        kick: 'X...|....|X...|....',
        snare: '....|X...|....|X...',
        hat: 'x.x.|x.x.|x.x.|x.x.',
        rim: '....|..x.|....|..x.',
        tom: '....|....|....|..xX',
      }).success,
      false,
    );

    // Unknown voice key rejected.
    assert.equal(
      DrumPatternSchema.safeParse({
        cowbell: 'X...|X...|X...|X...',
      }).success,
      false,
    );

    // 2-bar PatternAudioSpec defaults resolveDownbeat to true.
    const parsed = PatternAudioSpecSchema.parse({
      tracks: { kick: 'X...|....|X...|....' },
      bar2Tracks: { tom: '....|....|....|..xX' },
    });
    assert.equal(parsed.resolveDownbeat, true);
    assert.equal(parsed.bpm, 100);
  });

  it('rejects 2-bar PatternAudioSpec whose bar1 + bar2 track union exceeds 4 tracks in compile-curriculum', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'learn-hub-audio-curr-'));
    try {
      writeFileSync(
        path.join(dir, 'ids.ledger.json'),
        JSON.stringify({
          concepts: ['c-audio'],
          lessons: ['l-audio'],
          renamed: { concepts: {}, lessons: {} },
          retired: { concepts: [], lessons: [] },
        }),
      );
      const courseDir = path.join(dir, 'audio-test');
      mkdirSync(path.join(courseDir, 'lessons'), { recursive: true });
      mkdirSync(path.join(courseDir, 'pools'), { recursive: true });
      writeFileSync(
        path.join(courseDir, 'course.yaml'),
        stringifyYaml({
          id: 'audio-test',
          title: 'audio test',
          summary: 'fixture',
          concepts: [{ id: 'c-audio', title: 'audio', summary: 'audio' }],
          units: [{ id: 'u-audio', title: 'unit', summary: 'unit', lessonIds: ['l-audio'] }],
        }),
      );
      writeFileSync(
        path.join(courseDir, 'pools', 'c-audio.yaml'),
        stringifyYaml({
          conceptId: 'c-audio',
          items: [
            {
              id: 'p-audio-1',
              blockType: 'multiple_choice',
              props: {
                prompt: 'pick a',
                options: [
                  { id: 'opt-a', label: 'a' },
                  { id: 'opt-b', label: 'b' },
                ],
                correctOptionId: 'opt-a',
                explanation: 'a.',
              },
            },
          ],
        }),
      );
      writeFileSync(
        path.join(courseDir, 'lessons', 'l-audio.yaml'),
        stringifyYaml({
          id: 'l-audio',
          title: 'too many tracks',
          summary: 's',
          estimatedMinutes: 3,
          teaches: ['c-audio'],
          uses: [],
          steps: [
            {
              id: 'step-union-overflow',
              blockType: 'markdown_callout',
              props: {
                body: 'five voices across two bars',
                audioPreview: {
                  tracks: {
                    kick: 'X...|....|X...|....',
                    snare: '....|X...|....|X...',
                    hat: 'x.x.|x.x.|x.x.|x.x.',
                  },
                  bar2Tracks: {
                    open_hat: '....|....|....|..x.',
                    tom: '....|....|....|...X',
                  },
                },
              },
            },
          ],
        }),
      );

      const res = compileCurriculum({ curriculaDir: dir });
      assert.equal(res.ok, false);
      if (!res.ok) {
        assert.ok(res.errors.some((e) => e.includes('exceeds 4 active tracks')));
      }

      // 2-bar audio_ab_compare with focusTag: velocity differing only in bar2Tracks must pass.
      writeFileSync(
        path.join(courseDir, 'lessons', 'l-audio.yaml'),
        stringifyYaml({
          id: 'l-audio',
          title: 'bar2 velocity compare',
          summary: 's',
          estimatedMinutes: 3,
          teaches: ['c-audio'],
          uses: [],
          steps: [
            {
              id: 'step-bar2-vel',
              blockType: 'audio_ab_compare',
              props: {
                prompt: 'which bar 2 fill accents the snare?',
                focusTag: 'velocity',
                clipA: {
                  label: 'clip a',
                  audio: {
                    bars: 2,
                    tracks: { kick: 'X...|....|X...|....' },
                    bar2Tracks: { snare: '....|x...|....|x...' },
                  },
                },
                clipB: {
                  label: 'clip b',
                  audio: {
                    bars: 2,
                    tracks: { kick: 'X...|....|X...|....' },
                    bar2Tracks: { snare: '....|X...|....|X...' },
                  },
                },
                correctChoice: 'B',
                explanation: 'clip b accents bar 2 snare.',
              },
            },
          ],
        }),
      );
      const bar2VelRes = compileCurriculum({ curriculaDir: dir });
      assert.equal(
        bar2VelRes.ok,
        true,
        bar2VelRes.ok ? undefined : bar2VelRes.errors.join('; '),
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
