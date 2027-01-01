import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  AudioEngine,
  FANFARE_DURATION_SEC,
  LESSON_FANFARE_DRUMS,
  LESSON_FANFARE_NOTES,
  STEP_FANFARE_DRUMS,
  STEP_FANFARE_NOTES,
  VoiceBank,
  playCelebrationFanfare,
  scheduleFanfare,
  stopCelebrationFanfare,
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
  connectedTo: AudioNodeLike[] = [];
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
  readonly buffers: FakeBufferSourceNode[] = [];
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
    const node = new FakeBufferSourceNode();
    this.buffers.push(node);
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
    return new FakeWaveShaperNode();
  }
  addEventListener(type: string, listener: () => void): void {
    const set = this.listeners.get(type) ?? new Set();
    set.add(listener);
    this.listeners.set(type, set);
  }
  removeEventListener(type: string, listener: () => void): void {
    this.listeners.get(type)?.delete(listener);
  }
  emit(type: string): void {
    for (const cb of this.listeners.get(type) ?? []) {
      cb();
    }
  }
}

interface FakeTimer {
  id: number;
  fn: () => void;
  ms: number;
  cleared: boolean;
}

function createEngineHarness() {
  const ctx = new FakeAudioContext();
  let visibility: DocumentVisibilityState = 'visible';
  const visListeners = new Set<() => void>();
  let nextTimerId = 1;
  const timeouts: FakeTimer[] = [];

  const engine = new AudioEngine({
    createAudioContext: () => ctx,
    getVisibilityState: () => visibility,
    addVisibilityListener: (cb) => {
      visListeners.add(cb);
      return () => visListeners.delete(cb);
    },
    setInterval: () => 999,
    clearInterval: () => {},
    setTimeout: (fn, ms) => {
      const id = nextTimerId++;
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
    timeouts,
    setVisibility(next: DocumentVisibilityState) {
      visibility = next;
      for (const cb of visListeners) cb();
    },
    flushTimeouts() {
      const pending = timeouts.filter((t) => !t.cleared);
      for (const t of pending) {
        t.cleared = true;
        t.fn();
      }
    },
  };
}

describe('fanfare scheduler', () => {
  it('schedules step fanfare drums and rising 3-note synth chime through lowpass filter', () => {
    const ctx = new FakeAudioContext();
    const voices = new VoiceBank();
    const dest = new FakeGainNode();

    const handle = scheduleFanfare(ctx, dest, voices, 'step', 2.0);
    assert.equal(handle.kind, 'step');
    assert.equal(handle.durationSec, FANFARE_DURATION_SEC.step);
    assert.equal(handle.summary.drumHits.length, STEP_FANFARE_DRUMS.length);
    assert.equal(handle.summary.notes.length, STEP_FANFARE_NOTES.length);

    const drumTracks = new Set(handle.summary.drumHits.map((h) => h.track));
    assert.ok(drumTracks.has('kick'));
    assert.ok(drumTracks.has('hat'));
    assert.ok(drumTracks.has('rim'));
    assert.ok(drumTracks.has('clap'));

    const squareNotes = handle.summary.notes.filter((n) => n.wave === 'square');
    assert.equal(squareNotes.length, 3);
    assert.ok(squareNotes[0]!.freqHz < squareNotes[1]!.freqHz);
    assert.ok(squareNotes[1]!.freqHz < squareNotes[2]!.freqHz);
    assert.ok(ctx.filters.some((f) => f.type === 'lowpass' && f.connectedTo.includes(dest)));
    assert.ok(ctx.oscs.length >= STEP_FANFARE_NOTES.length);
  });

  it('schedules lesson fanfare with all 7 drum voices, open_hat choke, and resolution chord', () => {
    const ctx = new FakeAudioContext();
    const voices = new VoiceBank();
    const dest = new FakeGainNode();

    const handle = scheduleFanfare(ctx, dest, voices, 'lesson', 0.5);
    assert.equal(handle.kind, 'lesson');
    assert.equal(handle.durationSec, FANFARE_DURATION_SEC.lesson);
    assert.equal(handle.summary.drumHits.length, LESSON_FANFARE_DRUMS.length);
    assert.equal(handle.summary.notes.length, LESSON_FANFARE_NOTES.length);

    const drumTracks = new Set(handle.summary.drumHits.map((h) => h.track));
    for (const track of ['kick', 'snare', 'clap', 'hat', 'open_hat', 'tom', 'rim'] as const) {
      assert.ok(drumTracks.has(track), `missing drum track ${track} in lesson fanfare`);
    }

    // Both open_hat hits are choked by a later hat hit (so active open_hat is cleared at the end).
    assert.equal(voices.getActiveOpenHat(), null);
    assert.ok(ctx.oscs.length > LESSON_FANFARE_NOTES.length);

    // Stopping mid-fanfare cancels envelope gains and stops future/active oscillators.
    handle.stop(0.75, false);
    const stoppedMoreThanOnce = ctx.oscs.filter((o) => o.stoppedAt.length >= 2);
    assert.ok(stoppedMoreThanOnce.length > 0);
    // Repeated stop is a safe no-op.
    handle.stop(0.8, true);
  });
});

describe('AudioEngine fanfare integration', () => {
  it('routes fanfare through dedicated fanfareGain into master bus and releases timer cleanly', async () => {
    const harness = createEngineHarness();
    const ok = await harness.engine.playFanfare('step');
    assert.equal(ok, true);
    assert.equal(harness.ctx.state, 'running');

    // gains[0] = masterGain, gains[1] = fanfareGain
    const masterGain = harness.ctx.gains[0];
    const fanfareGain = harness.ctx.gains[1];
    assert.ok(masterGain && fanfareGain);
    assert.ok(fanfareGain.connectedTo.includes(masterGain));
    assert.equal(fanfareGain.disconnected, false);
    assert.ok(harness.timeouts.some((t) => !t.cleared && t.ms >= 600));

    harness.flushTimeouts();
    assert.ok(fanfareGain.gain.calls.some((c) => c.op === 'cancel'));
    harness.flushTimeouts();
    assert.equal(fanfareGain.disconnected, true);
  });

  it('stops fanfare immediately on stopFanfare, engine.stop, and visibilitychange hidden', async () => {
    const harness = createEngineHarness();
    assert.equal(await harness.engine.playFanfare('lesson'), true);
    const fanfareGain = harness.ctx.gains[1]!;

    harness.engine.stopFanfare();
    assert.ok(fanfareGain.gain.calls.some((c) => c.op === 'cancel'));
    assert.ok(harness.ctx.oscs.some((o) => o.stoppedAt.length >= 2));

    // Trigger again and verify visibilitychange: hidden cancels with immediate mute.
    const gainCountBefore = harness.ctx.gains.length;
    assert.equal(await harness.engine.playFanfare('lesson'), true);
    const secondFanfareGain = harness.ctx.gains[gainCountBefore]!;
    harness.setVisibility('hidden');
    assert.equal(secondFanfareGain.disconnected, true);
    assert.equal(secondFanfareGain.gain.value, 0.0001);
  });

  it('enforces visibility hidden and non-running context guards', async () => {
    const harness = createEngineHarness();
    harness.setVisibility('hidden');
    assert.equal(await harness.engine.playFanfare('step'), false);
    assert.equal(harness.ctx.oscs.length, 0);

    harness.setVisibility('visible');
    harness.ctx.resumeBehavior = async () => {
      harness.ctx.state = 'interrupted';
    };
    assert.equal(await harness.engine.playFanfare('lesson'), false);
    assert.equal(harness.ctx.oscs.length, 0);
  });

  it('preserves active and in-flight lesson fanfare across stopTransport calls', async () => {
    const harness = createEngineHarness();
    let resolveResume!: () => void;
    harness.ctx.resumeBehavior = () =>
      new Promise<void>((resolve) => {
        resolveResume = () => {
          harness.ctx.state = 'running';
          resolve();
        };
      });

    const pending = harness.engine.playFanfare('lesson');
    // Simulates block unmount cleanup calling stopPatternAudio() right after final-step completion.
    harness.engine.stopTransport();
    resolveResume();
    assert.equal(await pending, true);

    const fanfareGain = harness.ctx.gains[1]!;
    assert.equal(fanfareGain.disconnected, false);

    // Subsequent unmount stopTransport must not silence ringing lesson fanfare either.
    harness.engine.stopTransport();
    assert.equal(fanfareGain.disconnected, false);
    assert.equal(fanfareGain.gain.value, 1);

    // Full stop() DOES silence and disconnect fanfare.
    harness.engine.stop();
    assert.ok(fanfareGain.gain.calls.some((c) => c.op === 'cancel'));
  });

  it('stops active fanfare when starting a transport loop so beats never clash', async () => {
    const harness = createEngineHarness();
    assert.equal(await harness.engine.playFanfare('lesson'), true);
    const fanfareGain = harness.ctx.gains[1]!;

    const started = await harness.engine.start({
      tracks: { kick: 'X...|X...|X...|X...' },
      bpm: 120,
      loop: true,
    });
    assert.equal(started, true);
    assert.ok(fanfareGain.gain.calls.some((c) => c.op === 'cancel'));
    harness.engine.stop();
  });

  it('never throws when AudioContext is unavailable', async () => {
    assert.equal(await playCelebrationFanfare('step'), false);
    assert.equal(await playCelebrationFanfare('lesson'), false);
    stopCelebrationFanfare();
  });
});

describe('CelebrationOverlay invariants', () => {
  it('uses neon CSS variables, pointer-events: none, aria-hidden, and reduced-motion fallback without hardcoded colors', () => {
    const overlaySrc = readFileSync(
      path.resolve(process.cwd(), 'src', 'app', 'CelebrationOverlay.tsx'),
      'utf8',
    );
    const stylesSrc = readFileSync(
      path.resolve(process.cwd(), 'src', 'app', 'styles.css'),
      'utf8',
    );
    const celebrationCss = stylesSrc.slice(stylesSrc.indexOf('.celebration-overlay {'));

    assert.ok(overlaySrc.includes('data-testid="celebration-overlay"'));
    assert.ok(overlaySrc.includes('data-celebration-kind={kind}'));
    assert.ok(overlaySrc.includes('aria-hidden="true"'));
    assert.ok(overlaySrc.includes('var(--neon-cyan)'));
    assert.ok(overlaySrc.includes('var(--neon-blue)'));
    assert.ok(overlaySrc.includes('var(--neon-magenta)'));
    assert.ok(overlaySrc.includes('var(--neon-amber)'));
    assert.ok(overlaySrc.includes('var(--neon-violet)'));
    assert.equal(/#[0-9a-fA-F]{3,8}|rgba?\(/.test(overlaySrc), false);

    assert.ok(celebrationCss.includes('position: fixed;'));
    assert.ok(celebrationCss.includes('pointer-events: none;'));
    assert.ok(celebrationCss.includes('overflow: hidden;'));
    assert.ok(celebrationCss.includes('@media (prefers-reduced-motion: reduce)'));
    assert.equal(/#[0-9a-fA-F]{3,8}|rgba?\(/.test(celebrationCss), false);
  });

  it('keeps onStepPassed wired exclusively to graded blocks and never markdown_callout', () => {
    const rendererSrc = readFileSync(
      path.resolve(process.cwd(), 'src', 'blocks', 'BlockRenderer.tsx'),
      'utf8',
    );
    const calloutCase = rendererSrc.slice(
      rendererSrc.indexOf("case 'markdown_callout':"),
      rendererSrc.indexOf("case 'multiple_choice':"),
    );
    assert.equal(calloutCase.includes('onStepPassed'), false);
    for (const block of [
      'multiple_choice',
      'audio_ab_compare',
      'step_sequencer_16',
      'feel_matcher',
      'piano_keyboard',
    ]) {
      const start = rendererSrc.indexOf(`case '${block}':`);
      const next = rendererSrc.indexOf("case '", start + 1);
      const slice = rendererSrc.slice(start, next === -1 ? rendererSrc.length : next);
      assert.ok(slice.includes('onStepPassed={onStepPassed}'), `${block} missing onStepPassed`);
    }
  });

  it('uses token-only colors in pianoKeyboard.css', () => {
    const kbCss = readFileSync(
      path.resolve(process.cwd(), 'src', 'blocks', 'piano_keyboard', 'pianoKeyboard.css'),
      'utf8',
    );
    assert.equal(/#[0-9a-fA-F]{3,8}|rgba?\(/.test(kbCss), false);
  });
});
