import { STEP_COUNT, parseStepPattern } from '../contract/index.ts';
import type { DrumTrackName, DrumVelocityChar, PatternAudioSpec } from '../contract/index.ts';

interface VelocityParams {
  gain: number;
  decayScale: number;
  filterScale: number;
}

const VELOCITY_PARAMS: Record<Exclude<DrumVelocityChar, '.'>, VelocityParams> = {
  X: { gain: 1.0, decayScale: 1.15, filterScale: 1.25 },
  x: { gain: 0.72, decayScale: 1.0, filterScale: 1.0 },
  g: { gain: 0.28, decayScale: 0.58, filterScale: 0.42 },
};

const LOOKAHEAD_INTERVAL_MS = 25;
const SCHEDULE_AHEAD_SEC = 0.1;
const START_EPSILON_SEC = 0.03;
const TRACK_ORDER: readonly DrumTrackName[] = ['kick', 'snare', 'hat', 'clap'];

interface AudioWindow extends Window {
  webkitAudioContext?: typeof AudioContext;
}

interface WakeLockSentinelLike {
  release: () => Promise<void>;
}

interface NavigatorWithWakeLock extends Navigator {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>;
  };
}

let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;
let noiseSampleRate = 0;
let schedulerTimer: number | null = null;
let stopTimer: number | null = null;
let visibilityBound = false;
let wakeLock: WakeLockSentinelLike | null = null;
let activeRunId = 0;

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const win = window as AudioWindow;
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

function ensureVisibilityListener(): void {
  if (visibilityBound || typeof document === 'undefined') {
    return;
  }
  visibilityBound = true;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      stopPatternAudio();
      if (audioCtx && audioCtx.state === 'running') {
        void audioCtx.suspend().catch(() => {
          // Ignore suspend failures during background transitions.
        });
      }
    }
  });
}

function getOrCreateContext(): AudioContext | null {
  const Ctor = getAudioContextConstructor();
  if (!Ctor) {
    return null;
  }
  ensureVisibilityListener();
  if (!audioCtx || audioCtx.state === 'closed') {
    audioCtx = new Ctor();
    noiseBuffer = null;
    noiseSampleRate = 0;
  }
  return audioCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseSampleRate === ctx.sampleRate) {
    return noiseBuffer;
  }
  const length = Math.max(1, Math.floor(ctx.sampleRate * 0.5));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const channel = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    channel[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buffer;
  noiseSampleRate = ctx.sampleRate;
  return buffer;
}

function releaseWakeLock(): void {
  const current = wakeLock;
  wakeLock = null;
  if (current) {
    void current.release().catch(() => {
      // Wake Lock release can throw if already released by the OS.
    });
  }
}

async function acquireWakeLock(): Promise<void> {
  if (typeof navigator === 'undefined') {
    return;
  }
  const nav = navigator as NavigatorWithWakeLock;
  if (!nav.wakeLock || wakeLock) {
    return;
  }
  try {
    wakeLock = await nav.wakeLock.request('screen');
  } catch {
    // Non-critical: playback works without Wake Lock in headless or battery-saver modes.
  }
}

function triggerKick(ctx: AudioContext, time: number, vel: VelocityParams): void {
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  const decay = 0.24 * vel.decayScale;

  osc.type = 'sine';
  osc.frequency.setValueAtTime(148, time);
  osc.frequency.exponentialRampToValueAtTime(42, time + 0.11);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(Math.max(120, 420 * vel.filterScale), time);

  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.linearRampToValueAtTime(0.9 * vel.gain, time + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + decay);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  osc.start(time);
  osc.stop(time + decay + 0.02);
}

function triggerSnare(ctx: AudioContext, time: number, vel: VelocityParams): void {
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1850 * vel.filterScale, time);
  filter.Q.setValueAtTime(0.9, time);

  const noiseGain = ctx.createGain();
  const noiseDecay = 0.16 * vel.decayScale;
  noiseGain.gain.setValueAtTime(0.0001, time);
  noiseGain.gain.linearRampToValueAtTime(0.55 * vel.gain, time + 0.002);
  noiseGain.gain.exponentialRampToValueAtTime(0.0001, time + noiseDecay);

  noise.connect(filter);
  filter.connect(noiseGain);
  noiseGain.connect(ctx.destination);
  noise.start(time);
  noise.stop(time + noiseDecay + 0.02);

  const body = ctx.createOscillator();
  const bodyGain = ctx.createGain();
  const bodyDecay = 0.09 * vel.decayScale;
  body.type = 'triangle';
  body.frequency.setValueAtTime(195, time);
  body.frequency.exponentialRampToValueAtTime(118, time + bodyDecay);

  bodyGain.gain.setValueAtTime(0.0001, time);
  bodyGain.gain.linearRampToValueAtTime(0.32 * vel.gain, time + 0.002);
  bodyGain.gain.exponentialRampToValueAtTime(0.0001, time + bodyDecay);

  body.connect(bodyGain);
  bodyGain.connect(ctx.destination);
  body.start(time);
  body.stop(time + bodyDecay + 0.02);
}

function triggerHat(ctx: AudioContext, time: number, vel: VelocityParams): void {
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.setValueAtTime(Math.max(2200, 6200 * vel.filterScale), time);

  const gain = ctx.createGain();
  const decay = 0.065 * vel.decayScale;
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.linearRampToValueAtTime(0.36 * vel.gain, time + 0.001);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + decay);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  noise.start(time);
  noise.stop(time + decay + 0.015);
}

function triggerClap(ctx: AudioContext, time: number, vel: VelocityParams): void {
  const bursts = [0, 0.012, 0.024];
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1450 * vel.filterScale, time);
  filter.Q.setValueAtTime(1.2, time);
  filter.connect(ctx.destination);

  for (let i = 0; i < bursts.length; i++) {
    const offset = bursts[i] ?? 0;
    const isTail = i === bursts.length - 1;
    const decay = (isTail ? 0.14 : 0.025) * vel.decayScale;
    const start = time + offset;
    const noise = ctx.createBufferSource();
    noise.buffer = getNoiseBuffer(ctx);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime((isTail ? 0.48 : 0.34) * vel.gain, start + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + decay);

    noise.connect(gain);
    gain.connect(filter);
    noise.start(start);
    noise.stop(start + decay + 0.02);
  }
}

function triggerVoice(
  ctx: AudioContext,
  track: DrumTrackName,
  token: DrumVelocityChar,
  time: number,
): void {
  if (token === '.') {
    return;
  }
  const vel = VELOCITY_PARAMS[token];
  switch (track) {
    case 'kick':
      triggerKick(ctx, time, vel);
      break;
    case 'snare':
      triggerSnare(ctx, time, vel);
      break;
    case 'hat':
      triggerHat(ctx, time, vel);
      break;
    case 'clap':
      triggerClap(ctx, time, vel);
      break;
  }
}

export function stopPatternAudio(): void {
  activeRunId += 1;
  if (schedulerTimer !== null && typeof window !== 'undefined') {
    window.clearInterval(schedulerTimer);
    schedulerTimer = null;
  }
  if (stopTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(stopTimer);
    stopTimer = null;
  }
  releaseWakeLock();
}

export async function playPatternAudio(spec: PatternAudioSpec): Promise<void> {
  if (typeof window === 'undefined') {
    return;
  }

  stopPatternAudio();
  const runId = activeRunId;
  const ctx = getOrCreateContext();
  if (!ctx) {
    return;
  }

  try {
    // Call resume() in every play handler for Android Chrome autoplay/lifecycle rules.
    await ctx.resume();
  } catch {
    return;
  }

  // Treat any non-running state (including "interrupted") as stopped.
  if (runId !== activeRunId || ctx.state !== 'running') {
    return;
  }

  void acquireWakeLock();

  const parsedTracks: Partial<Record<DrumTrackName, DrumVelocityChar[]>> = {};
  for (const track of TRACK_ORDER) {
    const raw = spec.tracks[track];
    if (raw !== undefined) {
      parsedTracks[track] = parseStepPattern(raw);
    }
  }

  const bars = Math.max(1, Math.min(4, Math.round(spec.bars ?? 1)));
  const totalSteps = STEP_COUNT * bars;
  const bpm = Math.max(40, Math.min(220, spec.bpm ?? 100));
  const swing = Math.max(0, Math.min(1, spec.swing ?? 0));
  const stepSec = 60 / bpm / 4;
  // Swing delays odd 16th steps up to 2/3 of a beat (triplet shuffle).
  const swingOffsetSec = swing * (stepSec / 3);
  const startTime = ctx.currentTime + START_EPSILON_SEC;

  let nextStep = 0;

  const getStepTime = (index: number): number => {
    const base = startTime + index * stepSec;
    return index % 2 === 1 ? base + swingOffsetSec : base;
  };

  const scheduleAhead = (): void => {
    if (runId !== activeRunId || ctx.state !== 'running') {
      stopPatternAudio();
      return;
    }
    const horizon = ctx.currentTime + SCHEDULE_AHEAD_SEC;
    while (nextStep < totalSteps) {
      const scheduledTime = getStepTime(nextStep);
      if (scheduledTime > horizon) {
        break;
      }
      const stepInBar = nextStep % STEP_COUNT;
      for (const track of TRACK_ORDER) {
        const tokens = parsedTracks[track];
        const token = tokens?.[stepInBar];
        if (token && token !== '.') {
          triggerVoice(ctx, track, token, scheduledTime);
        }
      }
      nextStep += 1;
    }
    if (nextStep >= totalSteps && schedulerTimer !== null) {
      window.clearInterval(schedulerTimer);
      schedulerTimer = null;
      const remainingMs = Math.max(
        50,
        (getStepTime(totalSteps - 1) - ctx.currentTime + 0.35) * 1000,
      );
      stopTimer = window.setTimeout(() => {
        if (runId === activeRunId) {
          stopPatternAudio();
        }
      }, remainingMs);
    }
  };

  scheduleAhead();
  if (nextStep < totalSteps) {
    schedulerTimer = window.setInterval(scheduleAhead, LOOKAHEAD_INTERVAL_MS);
  }
}
