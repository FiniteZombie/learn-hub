import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  AudioEngine,
  MASTER_HEADROOM_GAIN,
  MAX_ACTIVE_PITCHED_OSCILLATORS,
  MIN_PITCHED_ATTACK_SEC,
  PITCHED_BUS_GAIN,
  PITCHED_BUS_HPF_HZ,
  PITCHED_BUS_HPF_Q,
  PITCHED_VELOCITY_GAINS,
  PitchedVoiceBank,
  VOICE_STEAL_TAU_SEC,
  VoiceBank,
  computePolyphonyScale,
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
  WaveShaperNodeLike,
} from '../../src/audio/index.ts';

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
  readonly gain = new FakeAudioParam();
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
  stoppedAt: number[] = [];
  connect(_dest: AudioNodeLike): void {}
  start(when = 0): void {
    this.startedAt = when;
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
  currentTime = 1.0;
  readonly sampleRate = 48000;
  readonly destination: AudioNodeLike = { connect: () => {} };
  readonly gains: FakeGainNode[] = [];
  readonly oscs: FakeOscillatorNode[] = [];
  readonly filters: FakeBiquadFilterNode[] = [];
  readonly shapers: FakeWaveShaperNode[] = [];
  private readonly listeners = new Map<string, Set<() => void>>();
  resumeBehavior: () => Promise<void> = async () => {
    this.state = 'running';
  };

  async resume(): Promise<void> {
    await this.resumeBehavior();
  }
  async suspend(): Promise<void> {
    this.state = 'suspended';
  }
  createBuffer(channels: number, length: number, sampleRate: number): AudioBufferLike {
    const data = new Float32Array(length);
    return {
      sampleRate,
      length,
      getChannelData: (ch) => {
        assert.ok(ch >= 0 && ch < channels);
        return data;
      },
    };
  }
  createBufferSource(): AudioBufferSourceNodeLike {
    return new FakeBufferSourceNode();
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
    const set = this.listeners.get(type) ?? new Set();
    set.add(listener);
    this.listeners.set(type, set);
  }
  removeEventListener(type: string, listener: () => void): void {
    this.listeners.get(type)?.delete(listener);
  }
}

function createHarness() {
  const ctx = new FakeAudioContext();
  let visibility: DocumentVisibilityState = 'visible';
  const visListeners = new Set<() => void>();
  let nextId = 1;
  const intervals = new Map<number, () => void>();
  const timeouts: Array<{ id: number; fn: () => void; ms: number; cleared: boolean }> = [];

  const engine = new AudioEngine({
    createAudioContext: () => ctx,
    getVisibilityState: () => visibility,
    addVisibilityListener: (cb) => {
      visListeners.add(cb);
      return () => visListeners.delete(cb);
    },
    setInterval: (fn) => {
      const id = nextId++;
      intervals.set(id, fn);
      return id;
    },
    clearInterval: (id) => {
      intervals.delete(id);
    },
    setTimeout: (fn, ms) => {
      const id = nextId++;
      timeouts.push({ id, fn, ms, cleared: false });
      return id;
    },
    clearTimeout: (id) => {
      const found = timeouts.find((t) => t.id === id);
      if (found) found.cleared = true;
    },
    hasWakeLockSupport: () => false,
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
  });

  return {
    ctx,
    engine,
    intervals,
    timeouts,
    setVisibility(next: DocumentVisibilityState) {
      visibility = next;
      for (const cb of visListeners) cb();
    },
    tickSchedulers() {
      for (const fn of [...intervals.values()]) fn();
    },
  };
}

describe('PitchedVoiceBank synthesis recipes and anti-click envelopes', () => {
  it('scales polyphony gain by N^-0.55', () => {
    assert.ok(Math.abs(computePolyphonyScale(1) - 1.0) < 1e-6);
    assert.ok(Math.abs(computePolyphonyScale(3) - Math.pow(3, -0.55)) < 1e-6);
    assert.ok(Math.abs(computePolyphonyScale(4) - Math.pow(4, -0.55)) < 1e-6);
    assert.ok(Math.abs(computePolyphonyScale(5) - Math.pow(5, -0.55)) < 1e-6);
  });

  it('builds all 4 voice families with >= 5 ms attacks, proper filters, and initialized vca gain', () => {
    // 1. bass (mono, saw+tri, shaper, LP, kick ducking)
    const bassCtx = new FakeAudioContext();
    const bank = new PitchedVoiceBank();
    const dest = new FakeGainNode();
    bank.triggerVoice(bassCtx, dest, {
      family: 'bass',
      midi: 40,
      startTime: 1.0,
      durationSec: 0.4,
      velocity: 'X',
      duckForKick: true,
    });
    assert.equal(bassCtx.oscs.length, 2);
    assert.equal(bassCtx.oscs[0]!.type, 'sawtooth');
    assert.equal(bassCtx.oscs[1]!.type, 'triangle');
    assert.equal(bassCtx.shapers.length, 1);
    const bassVca = bassCtx.gains.find((g) => g.connectedTo.includes(dest))!;
    const duckedPeak = bassVca.gain.calls.find((c) => c.op === 'linear')!;
    const unduckedPeak = bassVca.gain.calls.filter((c) => c.op === 'linear')[1]!;
    assert.ok(duckedPeak.time - 1.0 >= MIN_PITCHED_ATTACK_SEC - 1e-9);
    assert.ok(duckedPeak.value! < unduckedPeak.value!);
    assert.ok(Math.abs(unduckedPeak.value! - 0.36 * PITCHED_VELOCITY_GAINS.X) < 1e-4);

    // 2. keys presets: epiano, pluck, organ
    for (const preset of ['epiano', 'pluck', 'organ'] as const) {
      const kCtx = new FakeAudioContext();
      const kDest = new FakeGainNode();
      bank.reset();
      bank.triggerVoice(kCtx, kDest, {
        family: 'keys',
        midi: 60,
        startTime: 2.0,
        durationSec: 0.5,
        keysVoice: preset,
        polyphonyCount: 3,
      });
      assert.equal(kCtx.oscs.length, 3);
      assert.ok(kCtx.filters.some((f) => f.type === 'highpass' && f.frequency.value === 140));
      assert.ok(kCtx.filters.some((f) => f.type === 'lowpass'));
      const kVca = kCtx.gains.find((g) => g.connectedTo.includes(kDest))!;
      assert.equal(kVca.gain.calls[0]!.op, 'set');
      assert.equal(kVca.gain.calls[0]!.value, 0.0001);
      const attack = kVca.gain.calls.find((c) => c.op === 'linear')!;
      assert.ok(attack.time - 2.0 >= MIN_PITCHED_ATTACK_SEC - 1e-9);
    }

    // 3. pad (±5 cents detune, HP 180, LP 1200)
    const padCtx = new FakeAudioContext();
    const padDest = new FakeGainNode();
    bank.reset();
    bank.triggerVoice(padCtx, padDest, {
      family: 'pad',
      midi: 60,
      startTime: 1.0,
      durationSec: 1.0,
    });
    assert.equal(padCtx.oscs.length, 2);
    assert.ok(padCtx.oscs[0]!.frequency.value < 261.63);
    assert.ok(padCtx.oscs[1]!.frequency.value > 261.63);
    assert.ok(padCtx.filters.some((f) => f.type === 'highpass' && f.frequency.value === 180));
    assert.ok(padCtx.filters.some((f) => f.type === 'lowpass' && f.frequency.value === 1200));

    // 4. lead presets (square_lead + warm_saw with +2.5 dB peaking @ 2100 Hz)
    for (const preset of ['square_lead', 'warm_saw'] as const) {
      const lCtx = new FakeAudioContext();
      const lDest = new FakeGainNode();
      bank.reset();
      bank.triggerVoice(lCtx, lDest, {
        family: 'lead',
        midi: 69,
        startTime: 1.0,
        durationSec: 0.3,
        leadVoice: preset,
      });
      assert.equal(lCtx.oscs.length, preset === 'warm_saw' ? 1 : 2);
      assert.ok(lCtx.filters.some((f) => f.type === 'highpass' && f.frequency.value === 220));
      const peakFilter = lCtx.filters.find((f) => f.type === 'peaking')!;
      assert.ok(peakFilter);
      assert.equal(peakFilter.frequency.value, 2100);
      assert.equal(peakFilter.gain.value, 2.5);
    }
  });

  it('enforces mono stealing, family caps, global <= 24 osc cap, and tonic-bass protection', () => {
    const ctx = new FakeAudioContext();
    const dest = new FakeGainNode();
    const bank = new PitchedVoiceBank();

    // Mono bass steals prior bass note via VOICE_STEAL_TAU_SEC
    bank.triggerVoice(ctx, dest, { family: 'bass', midi: 40, startTime: 1.0, durationSec: 2.0 });
    bank.triggerVoice(ctx, dest, { family: 'bass', midi: 43, startTime: 1.2, durationSec: 2.0 });
    assert.equal(bank.getActiveVoiceCount('bass'), 1);
    assert.equal(bank.getStealCount(), 1);
    assert.ok(
      ctx.gains.some((g) => g.gain.calls.some((c) => c.op === 'target' && c.tc === VOICE_STEAL_TAU_SEC)),
    );

    // Dense burst: tonic drone pad + 10 keys notes must keep active oscillators <= 24
    bank.reset();
    const burstCtx = new FakeAudioContext();
    const tonic = bank.triggerVoice(burstCtx, dest, {
      family: 'pad',
      midi: 48,
      startTime: 1.0,
      durationSec: 10.0,
      isTonicBass: true,
    });
    for (let i = 0; i < 10; i += 1) {
      bank.triggerVoice(burstCtx, dest, {
        family: 'keys',
        midi: 60 + i,
        startTime: 1.1 + i * 0.05,
        durationSec: 5.0,
        keysVoice: 'epiano',
      });
      assert.ok(bank.getActiveOscillatorCount() <= MAX_ACTIVE_PITCHED_OSCILLATORS);
    }
    assert.ok(bank.getActiveVoiceCount('keys') <= 7);
    assert.ok(bank.getStealCount() > 0);
    // Tonic bass survived stealing priority
    assert.equal(bank.getActiveVoiceCount('pad'), 1);
    assert.ok(tonic.id > 0);
  });

  it('silences all ringing pitched voices and fading stolen voices via VoiceBank.silenceActiveVoices', () => {
    const ctx = new FakeAudioContext();
    const dest = new FakeGainNode();
    const voices = new VoiceBank();

    voices.triggerPitchedVoice(ctx, dest, {
      family: 'pad',
      midi: 48,
      startTime: 1.0,
      durationSec: Number.POSITIVE_INFINITY,
      isTonicBass: true,
    });
    voices.triggerPitchedVoice(ctx, dest, {
      family: 'keys',
      midi: 60,
      startTime: 1.1,
      durationSec: 2.0,
    });
    assert.equal(voices.getPitchedVoiceBank().getActiveOscillatorCount(), 5);

    voices.silenceActiveVoices(1.5);
    assert.equal(voices.getPitchedVoiceBank().getActiveOscillatorCount(), 0);
    for (const osc of ctx.oscs) {
      assert.ok(osc.stoppedAt.some((t) => Math.abs(t - (1.5 + 5 * VOICE_STEAL_TAU_SEC + 0.01)) < 1e-4));
    }
  });
});

describe('AudioEngine pitchedBus and PitchedAudioSpec playback', () => {
  it('routes pitchedBus through HPF 45Hz Q=0.7 -> Gain(0.85) -> masterGain(0.62) -> WaveShaper', () => {
    const harness = createHarness();
    const busInput = harness.engine.getOrCreatePitchedBus(harness.ctx);
    const hpf = harness.ctx.filters.find((f) => f === busInput)!;
    assert.equal(hpf.type, 'highpass');
    assert.equal(hpf.frequency.value, PITCHED_BUS_HPF_HZ);
    assert.equal(hpf.Q.value, PITCHED_BUS_HPF_Q);

    const busGain = harness.ctx.gains.find((g) => hpf.connectedTo.includes(g))!;
    assert.equal(busGain.gain.value, PITCHED_BUS_GAIN);

    const masterGain = harness.ctx.gains.find((g) => busGain.connectedTo.includes(g))!;
    assert.equal(masterGain.gain.value, MASTER_HEADROOM_GAIN);
    assert.ok(harness.ctx.shapers.some((s) => masterGain.connectedTo.includes(s)));
  });

  it('plays PitchedAudioSpec with drone intro, 2-bar bar2Events, strumMs, and stops cleanly on visibility hidden', async () => {
    const harness = createHarness();
    const started = await harness.engine.playAudio({
      kind: 'pitched',
      keyContext: { tonic: 'C', mode: 'major' },
      bpm: 120,
      swing: 0,
      bars: 2,
      resolveDownbeat: true,
      kit: '808',
      keysVoice: 'epiano',
      leadVoice: 'square_lead',
      contextIntro: {
        type: 'drone',
        tonicNote: 'C3',
        includeFifth: true,
        durationSec: 1.0,
      },
      drums: {
        kick: 'X...|....|X...|....',
      },
      events: [
        {
          voice: 'keys',
          step: 0,
          notes: ['C4', 'E4', 'G4'],
          durationSteps: 4,
          velocity: 'x',
          strumMs: 60,
        },
      ],
      bar2Events: [
        {
          voice: 'lead',
          step: 0,
          notes: ['G4'],
          durationSteps: 4,
          velocity: 'X',
          strumMs: 0,
        },
      ],
    });
    assert.equal(started, true);
    // Drone scheduled immediately (2 pad voices × 2 oscs = 4 oscs)
    assert.equal(harness.engine.getVoiceBank().getPitchedVoiceBank().getActiveVoiceCount('pad'), 2);

    // Advance clock into bar 1 so strummed chord fires
    harness.ctx.currentTime = 2.02;
    harness.tickSchedulers();
    assert.ok(harness.ctx.oscs.length >= 4 + 9); // 2 drone pads + 3 strummed keys

    // Visibility hidden immediately silences all ringing voices
    harness.setVisibility('hidden');
    assert.equal(harness.engine.getVoiceBank().getPitchedVoiceBank().getActiveOscillatorCount(), 0);
  });

  it('plays cadence contextIntro before body events', async () => {
    const harness = createHarness();
    const started = await harness.engine.playAudio({
      kind: 'pitched',
      bpm: 100,
      bars: 1,
      contextIntro: {
        type: 'cadence',
        chords: [
          ['C4', 'E4', 'G4'],
          ['G3', 'B3', 'D4'],
          ['C4', 'E4', 'G4'],
        ],
        introSec: 1.8,
      },
      events: [{ voice: 'keys', step: 0, notes: ['E4'], durationSteps: 4 }],
    });
    assert.equal(started, true);
    // 3 chords × 3 notes × 3 oscs (epiano) = 27 scheduled (oldest stolen to <= 24 active oscs)
    assert.ok(harness.engine.getVoiceBank().getPitchedVoiceBank().getActiveOscillatorCount() <= MAX_ACTIVE_PITCHED_OSCILLATORS);
    assert.ok(harness.ctx.oscs.length > 0);
    harness.engine.stop();
    assert.equal(harness.engine.getVoiceBank().getPitchedVoiceBank().getActiveOscillatorCount(), 0);
  });
});
