import type { DrumTrackName, DrumVelocityChar, PitchedEvent } from '../contract/index.ts';
import { PitchedVoiceBank } from './pitchedVoices.ts';
import type {
  ScheduledPitchedVoiceHandle,
  TriggerPitchedEventOptions,
  TriggerPitchedVoiceOptions,
} from './pitchedVoices.ts';
import { VELOCITY_PARAMS, createTanhCurve } from './timing.ts';
import type {
  ActiveVelocityChar,
  AudioBufferLike,
  AudioBufferSourceNodeLike,
  AudioContextLike,
  AudioNodeLike,
  GainNodeLike,
  OscillatorNodeLike,
  VelocityParams,
} from './types.ts';

const OPEN_HAT_RATIOS = [2.0, 3.0, 4.16, 5.43, 6.79, 8.21] as const;
const OPEN_HAT_BASE_HZ = 260;

export const NOISE_DURATION_SEC = 2.0;
export const CLAP_BURST_OFFSETS = [0, 0.01, 0.021, 0.033] as const;

// Non-overlapping start offsets within the shared noise buffer so simultaneous voices never phase-lock.
export const NOISE_BUFFER_OFFSETS = {
  snare: 0.0,
  hat: 0.26,
  open_hat: 0.42,
  clapBursts: [0.9, 0.98, 1.06, 1.14] as const,
  rimStick: 1.46,
  tomAttack: 1.54,
} as const;

const CLAP_SLAP_DECAY_SEC = 0.024;
const CLAP_TAIL_DECAY_SEC = 0.21;
const CLAP_SLAP_GAIN = 0.3;
const CLAP_TAIL_GAIN = 0.42;
const CLAP_SHEEN_BASE_HZ = 4400;
const CLAP_SHEEN_Q = 2.0;
const CLAP_SHEEN_MIX = 0.35;

export const HAT_HIGHPASS_HZ = 5800;
export const OPEN_HAT_HIGHPASS_HZ = 6000;

export interface KickVelocityProfile {
  lowpassHz: number;
  lowpassQ: number;
  decaySec: number;
  gain: number;
  pitchStartHz: number;
  pitchEndHz: number;
  pitchDropSec: number;
  shaperDrive: number;
  clickGain: number;
  clickStartHz: number;
  clickEndHz: number;
  clickDecaySec: number;
}

// Velocity-scaled saturation, pitch-drop intensity, and short beater transient keep X vs x distinct above phone-speaker bass rolloff.
export const KICK_VELOCITY_PROFILES: Record<ActiveVelocityChar, KickVelocityProfile> = {
  X: {
    lowpassHz: 920,
    lowpassQ: 0.6,
    decaySec: 0.29,
    gain: 0.9,
    pitchStartHz: 188,
    pitchEndHz: 44,
    pitchDropSec: 0.095,
    shaperDrive: 2.4,
    clickGain: 0.36,
    clickStartHz: 860,
    clickEndHz: 210,
    clickDecaySec: 0.018,
  },
  x: {
    lowpassHz: 390,
    lowpassQ: 0,
    decaySec: 0.2,
    gain: 0.5,
    pitchStartHz: 142,
    pitchEndHz: 42,
    pitchDropSec: 0.105,
    shaperDrive: 1.15,
    clickGain: 0.06,
    clickStartHz: 480,
    clickEndHz: 170,
    clickDecaySec: 0.012,
  },
  g: {
    lowpassHz: 180,
    lowpassQ: 0,
    decaySec: 0.12,
    gain: 0.22,
    pitchStartHz: 112,
    pitchEndHz: 40,
    pitchDropSec: 0.095,
    shaperDrive: 0.8,
    clickGain: 0,
    clickStartHz: 0,
    clickEndHz: 0,
    clickDecaySec: 0,
  },
};

export interface RimVelocityProfile {
  shellFilterHz: number;
  shellFilterQ: number;
  decaySec: number;
  gain: number;
  bodyHz: number;
  bodyGain: number;
  overtoneHz: number;
  overtoneGain: number;
  shaperDrive: number;
  stickFilterHz: number;
  stickFilterQ: number;
  stickDecaySec: number;
  stickGain: number;
}

// Directional shell lowpass + velocity-scaled saturation keeps the 1120 Hz rim overtone aligned on X instead of sliding off it.
export const RIM_VELOCITY_PROFILES: Record<ActiveVelocityChar, RimVelocityProfile> = {
  X: {
    shellFilterHz: 1760,
    shellFilterQ: 1.5,
    decaySec: 0.038,
    gain: 0.36,
    bodyHz: 480,
    bodyGain: 0.3,
    overtoneHz: 1120,
    overtoneGain: 0.9,
    shaperDrive: 2.0,
    stickFilterHz: 4400,
    stickFilterQ: 2.2,
    stickDecaySec: 0.02,
    stickGain: 0.24,
  },
  x: {
    shellFilterHz: 1200,
    shellFilterQ: 0.5,
    decaySec: 0.026,
    gain: 0.23,
    bodyHz: 480,
    bodyGain: 0.22,
    overtoneHz: 1120,
    overtoneGain: 0.64,
    shaperDrive: 1.15,
    stickFilterHz: 3800,
    stickFilterQ: 2.6,
    stickDecaySec: 0.014,
    stickGain: 0.12,
  },
  g: {
    shellFilterHz: 900,
    shellFilterQ: 0,
    decaySec: 0.018,
    gain: 0.14,
    bodyHz: 480,
    bodyGain: 0.18,
    overtoneHz: 1120,
    overtoneGain: 0.45,
    shaperDrive: 0.85,
    stickFilterHz: 2600,
    stickFilterQ: 2.4,
    stickDecaySec: 0.009,
    stickGain: 0.05,
  },
};

export interface TomVelocityProfile {
  lowpassHz: number;
  lowpassQ: number;
  decaySec: number;
  gain: number;
  pitchStartHz: number;
  pitchEndHz: number;
  pitchDropSec: number;
  harmonicGain: number;
  shaperDrive: number;
  attackGain: number;
  attackHz: number;
  attackQ: number;
  attackDecaySec: number;
}

// Per-velocity saturation, pitch-drop intensity, 2nd harmonic mix, and post-shaper stick attack give tom clear X/x bite on phone speakers.
export const TOM_VELOCITY_PROFILES: Record<ActiveVelocityChar, TomVelocityProfile> = {
  X: {
    lowpassHz: 1480,
    lowpassQ: 1.2,
    decaySec: 0.34,
    gain: 0.76,
    pitchStartHz: 285,
    pitchEndHz: 136,
    pitchDropSec: 0.06,
    harmonicGain: 0.48,
    shaperDrive: 2.6,
    attackGain: 0.34,
    attackHz: 1380,
    attackQ: 1.4,
    attackDecaySec: 0.018,
  },
  x: {
    lowpassHz: 780,
    lowpassQ: 0,
    decaySec: 0.22,
    gain: 0.42,
    pitchStartHz: 235,
    pitchEndHz: 132,
    pitchDropSec: 0.055,
    harmonicGain: 0.24,
    shaperDrive: 1.25,
    attackGain: 0.12,
    attackHz: 1020,
    attackQ: 1.5,
    attackDecaySec: 0.012,
  },
  g: {
    lowpassHz: 420,
    lowpassQ: 0,
    decaySec: 0.13,
    gain: 0.19,
    pitchStartHz: 205,
    pitchEndHz: 130,
    pitchDropSec: 0.048,
    harmonicGain: 0.12,
    shaperDrive: 0.85,
    attackGain: 0.04,
    attackHz: 720,
    attackQ: 1.5,
    attackDecaySec: 0.008,
  },
};

interface HatVelocityProfile {
  lowpassHz: number;
  highpassQ: number;
  decaySec: number;
  gain: number;
}

// Fixed highpass floors prevent accents from stripping 6-8.5 kHz phone-speaker treble; velocity opens a lowpass instead.
const HAT_VELOCITY_PROFILES: Record<ActiveVelocityChar, HatVelocityProfile> = {
  X: { lowpassHz: 15500, highpassQ: 2.5, decaySec: 0.098, gain: 0.4 },
  x: { lowpassHz: 9200, highpassQ: 0.5, decaySec: 0.054, gain: 0.22 },
  g: { lowpassHz: 6600, highpassQ: 0.0, decaySec: 0.03, gain: 0.11 },
};

const OPEN_HAT_VELOCITY_PROFILES: Record<
  ActiveVelocityChar,
  { lowpassHz: number; highpassQ: number }
> = {
  X: { lowpassHz: 15500, highpassQ: 1.5 },
  x: { lowpassHz: 9800, highpassQ: 0.5 },
  g: { lowpassHz: 7000, highpassQ: 0.0 },
};

export interface VoiceTimbreProfile {
  filterHz: number;
  decaySec: number;
  gain: number;
}

export function computeVoiceTimbre(
  track: DrumTrackName,
  token: ActiveVelocityChar,
): VoiceTimbreProfile {
  const vel = VELOCITY_PARAMS[token];
  switch (track) {
    case 'kick': {
      const profile = KICK_VELOCITY_PROFILES[token];
      return {
        filterHz: profile.lowpassHz,
        decaySec: profile.decaySec,
        gain: profile.gain,
      };
    }
    case 'snare':
      return {
        filterHz: Math.max(850, 1600 * vel.filterScale),
        decaySec: 0.16 * vel.decayScale,
        gain: 0.38 * vel.gain,
      };
    case 'hat': {
      const profile = HAT_VELOCITY_PROFILES[token];
      return {
        filterHz: profile.lowpassHz,
        decaySec: profile.decaySec,
        gain: profile.gain,
      };
    }
    case 'open_hat': {
      const profile = OPEN_HAT_VELOCITY_PROFILES[token];
      return {
        filterHz: profile.lowpassHz,
        decaySec: 0.32 * vel.decayScale,
        gain: 0.36 * vel.gain,
      };
    }
    case 'clap':
      return {
        filterHz: Math.max(800, 2600 * vel.filterScale),
        decaySec: CLAP_TAIL_DECAY_SEC * vel.decayScale,
        gain: CLAP_TAIL_GAIN * vel.gain,
      };
    case 'rim': {
      const profile = RIM_VELOCITY_PROFILES[token];
      return {
        filterHz: profile.shellFilterHz,
        decaySec: profile.decaySec,
        gain: profile.gain,
      };
    }
    case 'tom': {
      const profile = TOM_VELOCITY_PROFILES[token];
      return {
        filterHz: profile.lowpassHz,
        decaySec: profile.decaySec,
        gain: profile.gain,
      };
    }
  }
}

const KICK_SHAPER_CURVES: Record<ActiveVelocityChar, Float32Array<ArrayBuffer>> = {
  X: createTanhCurve(KICK_VELOCITY_PROFILES.X.shaperDrive),
  x: createTanhCurve(KICK_VELOCITY_PROFILES.x.shaperDrive),
  g: createTanhCurve(KICK_VELOCITY_PROFILES.g.shaperDrive),
};
const RIM_SHAPER_CURVES: Record<ActiveVelocityChar, Float32Array<ArrayBuffer>> = {
  X: createTanhCurve(RIM_VELOCITY_PROFILES.X.shaperDrive),
  x: createTanhCurve(RIM_VELOCITY_PROFILES.x.shaperDrive),
  g: createTanhCurve(RIM_VELOCITY_PROFILES.g.shaperDrive),
};
const TOM_SHAPER_CURVES: Record<ActiveVelocityChar, Float32Array<ArrayBuffer>> = {
  X: createTanhCurve(TOM_VELOCITY_PROFILES.X.shaperDrive),
  x: createTanhCurve(TOM_VELOCITY_PROFILES.x.shaperDrive),
  g: createTanhCurve(TOM_VELOCITY_PROFILES.g.shaperDrive),
};

interface ActiveOpenHat {
  vca: GainNodeLike;
  startTime: number;
  endTime: number;
  oscs: OscillatorNodeLike[];
  noise: AudioBufferSourceNodeLike;
}

export class VoiceBank {
  private noiseCtx: AudioContextLike | null = null;
  private noiseBuffer: AudioBufferLike | null = null;
  private noiseSampleRate = 0;
  private activeOpenHat: ActiveOpenHat | null = null;
  private ringingOpenHats: ActiveOpenHat[] = [];
  private readonly pitched = new PitchedVoiceBank();

  getPitchedVoiceBank(): PitchedVoiceBank {
    return this.pitched;
  }

  triggerPitchedVoice(
    ctx: AudioContextLike,
    destination: AudioNodeLike,
    options: TriggerPitchedVoiceOptions,
  ): ScheduledPitchedVoiceHandle {
    return this.pitched.triggerVoice(ctx, destination, options);
  }

  triggerPitchedEvent(
    ctx: AudioContextLike,
    destination: AudioNodeLike,
    event: PitchedEvent,
    options: TriggerPitchedEventOptions,
  ): ScheduledPitchedVoiceHandle[] {
    return this.pitched.triggerEvent(ctx, destination, event, options);
  }

  releasePitchedVoice(voiceId: number, time: number): boolean {
    return this.pitched.releaseVoice(voiceId, time);
  }

  getNoiseBuffer(ctx: AudioContextLike): AudioBufferLike {
    if (
      this.noiseBuffer &&
      this.noiseCtx === ctx &&
      this.noiseSampleRate === ctx.sampleRate
    ) {
      return this.noiseBuffer;
    }
    const length = Math.max(1, Math.floor(ctx.sampleRate * NOISE_DURATION_SEC));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      channel[i] = Math.random() * 2 - 1;
    }
    this.noiseCtx = ctx;
    this.noiseBuffer = buffer;
    this.noiseSampleRate = ctx.sampleRate;
    return buffer;
  }

  getActiveOpenHat(): Readonly<{ startTime: number; endTime: number }> | null {
    if (!this.activeOpenHat) {
      return null;
    }
    return {
      startTime: this.activeOpenHat.startTime,
      endTime: this.activeOpenHat.endTime,
    };
  }

  chokeOpenHat(time: number): boolean {
    const active = this.activeOpenHat;
    if (!active || time < active.startTime || time >= active.endTime) {
      return false;
    }
    this.activeOpenHat = null;

    if (time <= active.startTime) {
      // Simultaneous open_hat + hat on the same step: cancel attack and mute completely.
      active.vca.gain.cancelScheduledValues(active.startTime);
      active.vca.gain.setValueAtTime(0.0001, active.startTime);
      this.stopOpenHatSources(active, active.startTime);
      active.endTime = active.startTime;
      this.pruneRingingOpenHats(time);
      return true;
    }

    // Use cancelScheduledValues + setTargetAtTime (never reading .gain.value 100ms early).
    // Open-hat decay uses setTargetAtTime at startTime + 0.002 so prior decay survives cancelScheduledValues(time).
    active.vca.gain.cancelScheduledValues(time);
    if (time <= active.startTime + 0.002) {
      active.vca.gain.setValueAtTime(0.0001, time);
    } else {
      active.vca.gain.setTargetAtTime(0.0001, time, 0.003);
    }
    const stopAt = time + 0.025;
    this.stopOpenHatSources(active, stopAt);
    active.endTime = stopAt;
    this.pruneRingingOpenHats(time);
    return true;
  }

  silenceActiveVoices(now: number): void {
    const toSilence = this.ringingOpenHats;
    this.ringingOpenHats = [];
    this.activeOpenHat = null;

    for (const active of toSilence) {
      if (now >= active.endTime) {
        continue;
      }
      active.vca.gain.cancelScheduledValues(now);
      if (now <= active.startTime + 0.002) {
        active.vca.gain.setValueAtTime(0.0001, Math.min(now, active.startTime));
        this.stopOpenHatSources(active, active.startTime);
      } else {
        active.vca.gain.setTargetAtTime(0.0001, now, 0.003);
        this.stopOpenHatSources(active, now + 0.02);
      }
    }
    this.pitched.silenceAll(now);
  }

  resetContextCache(): void {
    this.noiseCtx = null;
    this.noiseBuffer = null;
    this.noiseSampleRate = 0;
    this.activeOpenHat = null;
    this.ringingOpenHats = [];
    this.pitched.reset();
  }

  private pruneRingingOpenHats(now: number): void {
    if (this.ringingOpenHats.length === 0) {
      return;
    }
    this.ringingOpenHats = this.ringingOpenHats.filter((entry) => entry.endTime > now);
  }

  private stopOpenHatSources(active: ActiveOpenHat, stopAt: number): void {
    for (const osc of active.oscs) {
      try {
        osc.stop(stopAt);
      } catch {
        // Ignore already-stopped oscillator nodes.
      }
    }
    try {
      active.noise.stop(stopAt);
    } catch {
      // Ignore already-stopped noise source.
    }
  }

  triggerVoice(
    ctx: AudioContextLike,
    destination: AudioNodeLike,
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
        this.triggerKick(ctx, destination, time, token);
        break;
      case 'snare':
        this.triggerSnare(ctx, destination, time, vel);
        break;
      case 'hat':
        this.chokeOpenHat(time);
        this.triggerHat(ctx, destination, time, token);
        break;
      case 'clap':
        this.triggerClap(ctx, destination, time, vel);
        break;
      case 'open_hat':
        this.chokeOpenHat(time);
        this.triggerOpenHat(ctx, destination, time, token, vel);
        break;
      case 'rim':
        this.triggerRim(ctx, destination, time, token);
        break;
      case 'tom':
        this.triggerTom(ctx, destination, time, token);
        break;
    }
  }

  private triggerKick(
    ctx: AudioContextLike,
    destination: AudioNodeLike,
    time: number,
    token: ActiveVelocityChar,
  ): void {
    const profile = KICK_VELOCITY_PROFILES[token];
    const osc = ctx.createOscillator();
    const shaper = ctx.createWaveShaper();
    const filter = ctx.createBiquadFilter();
    const vca = ctx.createGain();
    const decay = profile.decaySec;

    osc.type = 'sine';
    osc.frequency.setValueAtTime(profile.pitchStartHz, time);
    osc.frequency.exponentialRampToValueAtTime(profile.pitchEndHz, time + profile.pitchDropSec);

    shaper.curve = KICK_SHAPER_CURVES[token];

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(profile.lowpassHz, time);
    filter.Q.setValueAtTime(profile.lowpassQ, time);

    vca.gain.setValueAtTime(0.0001, time);
    vca.gain.linearRampToValueAtTime(profile.gain, time + 0.004);
    vca.gain.exponentialRampToValueAtTime(0.0001, time + decay);

    osc.connect(shaper);
    shaper.connect(filter);

    if (profile.clickGain > 0 && profile.clickDecaySec > 0) {
      const clickOsc = ctx.createOscillator();
      const clickVca = ctx.createGain();
      clickOsc.type = 'triangle';
      clickOsc.frequency.setValueAtTime(profile.clickStartHz, time);
      clickOsc.frequency.exponentialRampToValueAtTime(
        profile.clickEndHz,
        time + profile.clickDecaySec,
      );

      clickVca.gain.setValueAtTime(0.0001, time);
      clickVca.gain.linearRampToValueAtTime(profile.clickGain, time + 0.002);
      clickVca.gain.exponentialRampToValueAtTime(0.0001, time + profile.clickDecaySec);

      clickOsc.connect(clickVca);
      clickVca.connect(filter);

      clickOsc.start(time);
      clickOsc.stop(time + profile.clickDecaySec + 0.01);
    }

    filter.connect(vca);
    vca.connect(destination);

    osc.start(time);
    osc.stop(time + decay + 0.02);
  }

  private triggerSnare(
    ctx: AudioContextLike,
    destination: AudioNodeLike,
    time: number,
    vel: VelocityParams,
  ): void {
    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(Math.max(850, 1600 * vel.filterScale), time);
    filter.Q.setValueAtTime(1.1, time);

    const noiseGain = ctx.createGain();
    const noiseDecay = 0.16 * vel.decayScale;
    noiseGain.gain.setValueAtTime(0.0001, time);
    noiseGain.gain.linearRampToValueAtTime(0.38 * vel.gain, time + 0.002);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, time + noiseDecay);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(destination);
    noise.start(time, NOISE_BUFFER_OFFSETS.snare);
    noise.stop(time + noiseDecay + 0.02);

    const body = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    const bodyDecay = 0.09 * vel.decayScale;
    body.type = 'triangle';
    body.frequency.setValueAtTime(195, time);
    body.frequency.exponentialRampToValueAtTime(118, time + bodyDecay);

    bodyGain.gain.setValueAtTime(0.0001, time);
    bodyGain.gain.linearRampToValueAtTime(0.22 * vel.gain, time + 0.002);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, time + bodyDecay);

    body.connect(bodyGain);
    bodyGain.connect(destination);
    body.start(time);
    body.stop(time + bodyDecay + 0.02);
  }

  private triggerHat(
    ctx: AudioContextLike,
    destination: AudioNodeLike,
    time: number,
    token: ActiveVelocityChar,
  ): void {
    const profile = HAT_VELOCITY_PROFILES[token];
    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);

    const highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.setValueAtTime(HAT_HIGHPASS_HZ, time);
    highpass.Q.setValueAtTime(profile.highpassQ, time);

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(profile.lowpassHz, time);
    lowpass.Q.setValueAtTime(0, time);

    const gain = ctx.createGain();
    const decay = profile.decaySec;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(profile.gain, time + 0.001);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + decay);

    noise.connect(highpass);
    highpass.connect(lowpass);
    lowpass.connect(gain);
    gain.connect(destination);
    noise.start(time, NOISE_BUFFER_OFFSETS.hat);
    noise.stop(time + decay + 0.015);
  }

  private triggerClap(
    ctx: AudioContextLike,
    destination: AudioNodeLike,
    time: number,
    vel: VelocityParams,
  ): void {
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(Math.max(800, 2600 * vel.filterScale), time);
    filter.Q.setValueAtTime(2.0, time);
    filter.connect(destination);

    // Parallel upper-sheen bandpass adds hand-clap crispness above snare without invading hat high end.
    const sheenFilter = ctx.createBiquadFilter();
    sheenFilter.type = 'bandpass';
    sheenFilter.frequency.setValueAtTime(Math.max(1800, CLAP_SHEEN_BASE_HZ * vel.filterScale), time);
    sheenFilter.Q.setValueAtTime(CLAP_SHEEN_Q, time);
    const sheenGain = ctx.createGain();
    sheenGain.gain.setValueAtTime(CLAP_SHEEN_MIX, time);
    sheenFilter.connect(sheenGain);
    sheenGain.connect(destination);

    for (let i = 0; i < CLAP_BURST_OFFSETS.length; i += 1) {
      const offset = CLAP_BURST_OFFSETS[i] ?? 0;
      const bufOffset = NOISE_BUFFER_OFFSETS.clapBursts[i] ?? NOISE_BUFFER_OFFSETS.clapBursts[0];
      const isTail = i === CLAP_BURST_OFFSETS.length - 1;
      const decay = (isTail ? CLAP_TAIL_DECAY_SEC : CLAP_SLAP_DECAY_SEC) * vel.decayScale;
      const peakGain = (isTail ? CLAP_TAIL_GAIN : CLAP_SLAP_GAIN) * vel.gain;
      const start = time + offset;
      const noise = ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer(ctx);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(peakGain, start + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + decay);

      noise.connect(gain);
      gain.connect(filter);
      gain.connect(sheenFilter);
      noise.start(start, bufOffset);
      noise.stop(start + decay + 0.02);
    }
  }

  private triggerOpenHat(
    ctx: AudioContextLike,
    destination: AudioNodeLike,
    time: number,
    token: ActiveVelocityChar,
    vel: VelocityParams,
  ): void {
    const profile = OPEN_HAT_VELOCITY_PROFILES[token];
    const decay = 0.32 * vel.decayScale;
    const stopAt = time + decay + 0.03;

    const oscBus = ctx.createGain();
    oscBus.gain.setValueAtTime(1 / OPEN_HAT_RATIOS.length, time);

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(8500, time);
    bandpass.Q.setValueAtTime(1.1, time);

    const highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.setValueAtTime(OPEN_HAT_HIGHPASS_HZ, time);
    highpass.Q.setValueAtTime(profile.highpassQ, time);

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(profile.lowpassHz, time);
    lowpass.Q.setValueAtTime(0, time);

    const vca = ctx.createGain();
    // Initialize intrinsic gain near zero so cancelling automation at startTime never reverts to 1.0.
    vca.gain.value = 0.0001;
    vca.gain.setValueAtTime(0.0001, time);
    vca.gain.linearRampToValueAtTime(0.36 * vel.gain, time + 0.002);
    // Use setTargetAtTime for decay so lookahead cancelScheduledValues(chokeTime) preserves prior decay.
    vca.gain.setTargetAtTime(0.0001, time + 0.002, decay / 6);

    const oscs: OscillatorNodeLike[] = [];
    for (const ratio of OPEN_HAT_RATIOS) {
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(OPEN_HAT_BASE_HZ * ratio, time);
      osc.connect(oscBus);
      osc.start(time);
      osc.stop(stopAt);
      oscs.push(osc);
    }

    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);
    const noiseMix = ctx.createGain();
    noiseMix.gain.setValueAtTime(0.2, time);
    noise.connect(noiseMix);
    noiseMix.connect(bandpass);
    noise.start(time, NOISE_BUFFER_OFFSETS.open_hat);
    noise.stop(stopAt);

    oscBus.connect(bandpass);
    bandpass.connect(highpass);
    highpass.connect(lowpass);
    lowpass.connect(vca);
    vca.connect(destination);

    const entry: ActiveOpenHat = {
      vca,
      startTime: time,
      endTime: stopAt,
      oscs,
      noise,
    };
    this.pruneRingingOpenHats(time);
    this.activeOpenHat = entry;
    this.ringingOpenHats.push(entry);
  }

  private triggerRim(
    ctx: AudioContextLike,
    destination: AudioNodeLike,
    time: number,
    token: ActiveVelocityChar,
  ): void {
    const profile = RIM_VELOCITY_PROFILES[token];
    const shellDecay = profile.decaySec;

    const shellMix = ctx.createGain();
    shellMix.gain.setValueAtTime(1, time);

    const shellShaper = ctx.createWaveShaper();
    shellShaper.curve = RIM_SHAPER_CURVES[token];

    const shellFilter = ctx.createBiquadFilter();
    shellFilter.type = 'lowpass';
    shellFilter.frequency.setValueAtTime(profile.shellFilterHz, time);
    shellFilter.Q.setValueAtTime(profile.shellFilterQ, time);

    const shellVca = ctx.createGain();
    shellVca.gain.setValueAtTime(0.0001, time);
    shellVca.gain.linearRampToValueAtTime(profile.gain, time + 0.0015);
    shellVca.gain.exponentialRampToValueAtTime(0.0001, time + shellDecay);

    const bodyOsc = ctx.createOscillator();
    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(profile.bodyHz, time);
    const bodyGain = ctx.createGain();
    bodyGain.gain.setValueAtTime(profile.bodyGain, time);
    bodyOsc.connect(bodyGain);
    bodyGain.connect(shellMix);
    bodyOsc.start(time);
    bodyOsc.stop(time + shellDecay + 0.015);

    const overtoneOsc = ctx.createOscillator();
    overtoneOsc.type = 'sine';
    overtoneOsc.frequency.setValueAtTime(profile.overtoneHz, time);
    const overtoneGain = ctx.createGain();
    overtoneGain.gain.setValueAtTime(profile.overtoneGain, time);
    overtoneOsc.connect(overtoneGain);
    overtoneGain.connect(shellMix);
    overtoneOsc.start(time);
    overtoneOsc.stop(time + shellDecay + 0.015);

    shellMix.connect(shellShaper);
    shellShaper.connect(shellFilter);
    shellFilter.connect(shellVca);
    shellVca.connect(destination);

    const stickDecay = profile.stickDecaySec;
    const stickNoise = ctx.createBufferSource();
    stickNoise.buffer = this.getNoiseBuffer(ctx);
    const stickFilter = ctx.createBiquadFilter();
    stickFilter.type = 'bandpass';
    stickFilter.frequency.setValueAtTime(profile.stickFilterHz, time);
    stickFilter.Q.setValueAtTime(profile.stickFilterQ, time);

    const stickVca = ctx.createGain();
    stickVca.gain.setValueAtTime(0.0001, time);
    stickVca.gain.linearRampToValueAtTime(profile.stickGain, time + 0.001);
    stickVca.gain.exponentialRampToValueAtTime(0.0001, time + stickDecay);

    stickNoise.connect(stickFilter);
    stickFilter.connect(stickVca);
    stickVca.connect(destination);
    stickNoise.start(time, NOISE_BUFFER_OFFSETS.rimStick);
    stickNoise.stop(time + stickDecay + 0.015);
  }

  private triggerTom(
    ctx: AudioContextLike,
    destination: AudioNodeLike,
    time: number,
    token: ActiveVelocityChar,
  ): void {
    const profile = TOM_VELOCITY_PROFILES[token];
    const decay = profile.decaySec;
    const mix = ctx.createGain();
    mix.gain.setValueAtTime(1, time);

    const primary = ctx.createOscillator();
    primary.type = 'sine';
    primary.frequency.setValueAtTime(profile.pitchStartHz, time);
    primary.frequency.exponentialRampToValueAtTime(profile.pitchEndHz, time + profile.pitchDropSec);
    primary.connect(mix);
    primary.start(time);
    primary.stop(time + decay + 0.02);

    const harmonic = ctx.createOscillator();
    harmonic.type = 'triangle';
    harmonic.frequency.setValueAtTime(profile.pitchStartHz * 2, time);
    harmonic.frequency.exponentialRampToValueAtTime(
      profile.pitchEndHz * 2,
      time + profile.pitchDropSec,
    );
    const harmonicGain = ctx.createGain();
    // Velocity-scaled 2nd harmonic keeps tom pitch legible on small phone speakers and adds bite on accents.
    harmonicGain.gain.setValueAtTime(profile.harmonicGain, time);
    harmonic.connect(harmonicGain);
    harmonicGain.connect(mix);
    harmonic.start(time);
    harmonic.stop(time + decay + 0.02);

    const shaper = ctx.createWaveShaper();
    shaper.curve = TOM_SHAPER_CURVES[token];

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(profile.lowpassHz, time);
    filter.Q.setValueAtTime(profile.lowpassQ, time);

    const attackNoise = ctx.createBufferSource();
    attackNoise.buffer = this.getNoiseBuffer(ctx);
    const attackFilter = ctx.createBiquadFilter();
    attackFilter.type = 'bandpass';
    attackFilter.frequency.setValueAtTime(profile.attackHz, time);
    attackFilter.Q.setValueAtTime(profile.attackQ, time);
    const attackGain = ctx.createGain();
    attackGain.gain.setValueAtTime(0.0001, time);
    attackGain.gain.linearRampToValueAtTime(profile.attackGain, time + 0.001);
    attackGain.gain.exponentialRampToValueAtTime(0.0001, time + profile.attackDecaySec);
    attackNoise.connect(attackFilter);
    attackFilter.connect(attackGain);
    // Sum stick attack after body saturation so accented transient punch stays crisp above phone bass rolloff.
    attackGain.connect(filter);
    attackNoise.start(time, NOISE_BUFFER_OFFSETS.tomAttack);
    attackNoise.stop(time + profile.attackDecaySec + 0.015);

    const vca = ctx.createGain();
    vca.gain.setValueAtTime(0.0001, time);
    vca.gain.linearRampToValueAtTime(profile.gain, time + 0.003);
    vca.gain.exponentialRampToValueAtTime(0.0001, time + decay);

    mix.connect(shaper);
    shaper.connect(filter);
    filter.connect(vca);
    vca.connect(destination);
  }
}
