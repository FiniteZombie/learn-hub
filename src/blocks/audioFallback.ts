import { STEP_COUNT, parseStepPattern } from '../contract/index.ts';
import type { DrumTrackName, DrumVelocityChar, PatternAudioSpec } from '../contract/index.ts';

let sharedContext: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;
let activeTimer: number | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedContext || sharedContext.state === 'closed') {
    sharedContext = new Ctor();
    noiseBuffer = null;
  }
  return sharedContext;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
    return noiseBuffer;
  }
  const length = Math.max(1, Math.floor(ctx.sampleRate * 0.25));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const channel = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    channel[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buffer;
  return buffer;
}

function velocityGain(token: DrumVelocityChar): number {
  if (token === 'X') return 0.9;
  if (token === 'x') return 0.58;
  if (token === 'g') return 0.2;
  return 0;
}

function triggerVoice(
  ctx: AudioContext,
  track: DrumTrackName,
  token: DrumVelocityChar,
  time: number,
): void {
  const gainValue = velocityGain(token);
  if (gainValue <= 0) return;

  const isGhost = token === 'g';

  if (track === 'kick') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + (isGhost ? 0.08 : 0.14));
    gain.gain.setValueAtTime(gainValue, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + (isGhost ? 0.11 : 0.22));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(time);
    osc.stop(time + 0.24);
    return;
  }

  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  if (track === 'hat') {
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(isGhost ? 5200 : 7500, time);
    gain.gain.setValueAtTime(gainValue * 0.45, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + (isGhost ? 0.035 : 0.065));
  } else if (track === 'clap') {
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(isGhost ? 1000 : 1400, time);
    filter.Q.setValueAtTime(1.5, time);
    gain.gain.setValueAtTime(gainValue * 0.65, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + (isGhost ? 0.07 : 0.13));
  } else {
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(isGhost ? 900 : 1800, time);
    filter.Q.setValueAtTime(0.9, time);
    gain.gain.setValueAtTime(gainValue * 0.65, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + (isGhost ? 0.065 : 0.14));
  }

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(time);
  src.stop(time + 0.2);
}

export function stopPatternFallback(): void {
  if (activeTimer !== null) {
    window.clearTimeout(activeTimer);
    activeTimer = null;
  }
}

export async function playPatternFallback(spec: PatternAudioSpec): Promise<void> {
  stopPatternFallback();
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state !== 'running') {
    try {
      await ctx.resume();
    } catch {
      return;
    }
  }
  if (ctx.state !== 'running') return;

  const bpm = spec.bpm ?? 100;
  const swing = spec.swing ?? 0;
  const bars = spec.bars ?? 1;
  const stepDuration = 60 / bpm / 4;
  const totalSteps = STEP_COUNT * bars;
  const startTime = ctx.currentTime + 0.04;

  const parsedTracks: Array<{ track: DrumTrackName; steps: DrumVelocityChar[] }> = [];
  for (const track of ['kick', 'snare', 'hat', 'clap'] as const) {
    const raw = spec.tracks[track];
    if (raw !== undefined) {
      parsedTracks.push({ track, steps: parseStepPattern(raw) });
    }
  }

  for (let i = 0; i < totalSteps; i += 1) {
    const stepIndex = i % STEP_COUNT;
    // Swing delays odd 16th notes toward a triplet feel.
    const swingOffset = stepIndex % 2 === 1 ? stepDuration * (swing * 0.66) : 0;
    const when = startTime + i * stepDuration + swingOffset;
    for (const row of parsedTracks) {
      const token = row.steps[stepIndex];
      if (token && token !== '.') {
        triggerVoice(ctx, row.track, token, when);
      }
    }
  }

  const totalMs = Math.ceil((totalSteps * stepDuration + 0.3) * 1000);
  activeTimer = window.setTimeout(() => {
    activeTimer = null;
  }, totalMs);
}
