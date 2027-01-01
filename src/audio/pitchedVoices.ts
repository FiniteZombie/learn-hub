import { midiToFreqHz, noteNameToMidi } from '../contract/index.ts';
import type {
  KeysTimbrePreset,
  LeadTimbrePreset,
  PitchedEvent,
  PitchedVoiceFamily,
} from '../contract/index.ts';
import { createTanhCurve } from './timing.ts';
import {
  MAX_ACTIVE_PITCHED_OSCILLATORS,
  MIN_PITCHED_ATTACK_SEC,
  VOICE_STEAL_TAU_SEC,
} from './types.ts';
import type {
  ActiveVelocityChar,
  AudioContextLike,
  AudioNodeLike,
  GainNodeLike,
  OscillatorNodeLike,
} from './types.ts';

export const PITCHED_VELOCITY_GAINS: Readonly<Record<ActiveVelocityChar, number>> = {
  X: 1.0,
  x: 0.8,
  g: 0.45,
};

export const PITCHED_FAMILY_CAPS: Readonly<Record<PitchedVoiceFamily, number>> = {
  bass: 1,
  keys: 8,
  pad: 6,
  lead: 1,
};

const BASS_SHAPER_CURVE = createTanhCurve(1.4);
const CENT_RATIO = (cents: number): number => Math.pow(2, cents / 1200);
const KICK_DUCK_FACTOR = Math.pow(10, -3 / 20); // -3 dB

export function computePolyphonyScale(noteCount: number): number {
  return 1 / Math.pow(Math.max(1, noteCount), 0.55);
}

export interface TriggerPitchedVoiceOptions {
  family: PitchedVoiceFamily;
  midi: number;
  startTime: number;
  durationSec: number;
  velocity?: ActiveVelocityChar;
  polyphonyCount?: number;
  keysVoice?: KeysTimbrePreset;
  leadVoice?: LeadTimbrePreset;
  gainScale?: number;
  isTonicBass?: boolean;
  duckForKick?: boolean;
}

export interface TriggerPitchedEventOptions {
  startTime: number;
  durationSec: number;
  keysVoice?: KeysTimbrePreset;
  leadVoice?: LeadTimbrePreset;
  duckForKick?: boolean;
  isTonicBass?: boolean;
}

export interface ScheduledPitchedVoiceHandle {
  readonly id: number;
  readonly family: PitchedVoiceFamily;
  readonly midi: number;
  readonly oscCount: number;
  readonly startTime: number;
  readonly endTime: number;
}

interface ActivePitchedVoice {
  id: number;
  family: PitchedVoiceFamily;
  midi: number;
  oscCount: number;
  oscs: OscillatorNodeLike[];
  vca: GainNodeLike;
  startTime: number;
  releaseTime: number;
  releaseTau: number;
  endTime: number;
  isTonicBass: boolean;
}

function getOscCountForOptions(
  family: PitchedVoiceFamily,
  leadVoice: LeadTimbrePreset,
): number {
  switch (family) {
    case 'bass':
      return 2;
    case 'keys':
      return 3;
    case 'pad':
      return 2;
    case 'lead':
      return leadVoice === 'warm_saw' ? 1 : 2;
  }
}

function stopOscillators(oscs: readonly OscillatorNodeLike[], stopAt: number): void {
  for (const osc of oscs) {
    try {
      osc.stop(stopAt);
    } catch {
      // Ignore already-stopped oscillator nodes.
    }
  }
}

export class PitchedVoiceBank {
  private nextVoiceId = 1;
  private activeVoices: ActivePitchedVoice[] = [];
  private fadingVoices: ActivePitchedVoice[] = [];
  private stealCount = 0;

  getStealCount(): number {
    return this.stealCount;
  }

  getActiveVoiceCount(family?: PitchedVoiceFamily, atTime?: number): number {
    const list =
      atTime === undefined
        ? this.activeVoices
        : this.activeVoices.filter((voice) => voice.endTime > atTime);
    if (!family) {
      return list.length;
    }
    return list.filter((voice) => voice.family === family).length;
  }

  getActiveOscillatorCount(atTime?: number): number {
    const list =
      atTime === undefined
        ? this.activeVoices
        : this.activeVoices.filter((voice) => voice.endTime > atTime);
    return list.reduce((sum, voice) => sum + voice.oscCount, 0);
  }

  triggerVoice(
    ctx: AudioContextLike,
    destination: AudioNodeLike,
    options: TriggerPitchedVoiceOptions,
  ): ScheduledPitchedVoiceHandle {
    const {
      family,
      midi,
      startTime,
      durationSec,
      velocity = 'x',
      polyphonyCount = 1,
      keysVoice = 'epiano',
      leadVoice = 'square_lead',
      gainScale = 1,
      isTonicBass = false,
      duckForKick = false,
    } = options;

    this.pruneFinished(startTime);

    const oscCount = getOscCountForOptions(family, leadVoice);
    this.enforceFamilyCap(family, startTime);
    this.enforceGlobalOscCap(oscCount, startTime);

    const f0 = midiToFreqHz(midi);
    const velGain = PITCHED_VELOCITY_GAINS[velocity];
    const id = this.nextVoiceId++;

    let oscs: OscillatorNodeLike[] = [];
    let vca: GainNodeLike;
    let attackSec = MIN_PITCHED_ATTACK_SEC;
    let decaySec = 0.12;
    let sustainRatio = 0.68;
    let releaseTau = 0.015;
    let peakGain = 0.25;
    let applyDuck = false;

    if (family === 'bass') {
      attackSec = 0.005;
      decaySec = 0.12;
      sustainRatio = 0.68;
      releaseTau = 0.015;
      peakGain = 0.36 * velGain * gainScale;
      applyDuck = duckForKick;

      const mix = ctx.createGain();
      mix.gain.setValueAtTime(1, startTime);

      const saw = ctx.createOscillator();
      saw.type = 'sawtooth';
      saw.frequency.setValueAtTime(f0, startTime);
      const sawGain = ctx.createGain();
      sawGain.gain.setValueAtTime(0.55, startTime);
      saw.connect(sawGain);
      sawGain.connect(mix);

      const tri = ctx.createOscillator();
      tri.type = 'triangle';
      tri.frequency.setValueAtTime(f0, startTime);
      const triGain = ctx.createGain();
      triGain.gain.setValueAtTime(0.45, startTime);
      tri.connect(triGain);
      triGain.connect(mix);

      const shaper = ctx.createWaveShaper();
      shaper.curve = BASS_SHAPER_CURVE;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.setValueAtTime(1.6, startTime);
      const lpStart = Math.min(1600, Math.max(650, 7 * f0));
      const lpSettle = Math.min(750, Math.max(360, 3.5 * f0));
      lp.frequency.setValueAtTime(lpStart, startTime);
      lp.frequency.exponentialRampToValueAtTime(lpSettle, startTime + 0.09);

      vca = ctx.createGain();
      mix.connect(shaper);
      shaper.connect(lp);
      lp.connect(vca);
      vca.connect(destination);
      oscs = [saw, tri];
    } else if (family === 'keys') {
      const scale = computePolyphonyScale(polyphonyCount);
      peakGain = 0.34 * velGain * scale * gainScale;

      const mix = ctx.createGain();
      mix.gain.setValueAtTime(1, startTime);

      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(140, startTime);
      hp.Q.setValueAtTime(0.7, startTime);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';

      if (keysVoice === 'organ') {
        attackSec = 0.006;
        decaySec = 0.08;
        sustainRatio = 0.85;
        releaseTau = 0.023;

        const osc1 = ctx.createOscillator();
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(f0, startTime);
        const g1 = ctx.createGain();
        g1.gain.setValueAtTime(0.6, startTime);
        osc1.connect(g1);
        g1.connect(mix);

        const osc2 = ctx.createOscillator();
        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(f0 * 2, startTime);
        const g2 = ctx.createGain();
        g2.gain.setValueAtTime(0.25, startTime);
        osc2.connect(g2);
        g2.connect(mix);

        const osc3 = ctx.createOscillator();
        osc3.type = 'sine';
        osc3.frequency.setValueAtTime(f0 * 3, startTime);
        const g3 = ctx.createGain();
        g3.gain.setValueAtTime(0.12, startTime);
        osc3.connect(g3);
        g3.connect(mix);

        lp.Q.setValueAtTime(0.7, startTime);
        lp.frequency.setValueAtTime(2000, startTime);
        oscs = [osc1, osc2, osc3];
      } else {
        const isPluck = keysVoice === 'pluck';
        attackSec = 0.006;
        decaySec = isPluck ? 0.16 : 0.28;
        sustainRatio = isPluck ? 0.1 : 0.45;
        releaseTau = 0.03;

        const tri = ctx.createOscillator();
        tri.type = 'triangle';
        tri.frequency.setValueAtTime(f0, startTime);
        const triGain = ctx.createGain();
        triGain.gain.setValueAtTime(0.7, startTime);
        tri.connect(triGain);
        triGain.connect(mix);

        const saw = ctx.createOscillator();
        saw.type = 'sawtooth';
        saw.frequency.setValueAtTime(f0, startTime);
        const sawGain = ctx.createGain();
        sawGain.gain.setValueAtTime(0.22, startTime);
        saw.connect(sawGain);
        sawGain.connect(mix);

        const tine = ctx.createOscillator();
        tine.type = 'sine';
        tine.frequency.setValueAtTime(f0 * 2, startTime);
        const tineGain = ctx.createGain();
        const tinePeak = isPluck ? 0.26 : 0.18;
        tineGain.gain.value = 0.0001;
        tineGain.gain.setValueAtTime(tinePeak, startTime);
        tineGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.055);
        tine.connect(tineGain);
        tineGain.connect(mix);

        lp.Q.setValueAtTime(0.8, startTime);
        const lpStart = Math.min(3400, 6 * f0);
        const lpSettle = Math.min(1800, 3.2 * f0);
        lp.frequency.setValueAtTime(lpStart, startTime);
        lp.frequency.exponentialRampToValueAtTime(
          Math.max(200, lpSettle),
          startTime + (isPluck ? 0.14 : 0.18),
        );
        oscs = [tri, saw, tine];
      }

      vca = ctx.createGain();
      mix.connect(hp);
      hp.connect(lp);
      lp.connect(vca);
      vca.connect(destination);
    } else if (family === 'pad') {
      attackSec = 0.08;
      decaySec = 0.15;
      sustainRatio = 0.85;
      releaseTau = 0.07;
      peakGain = 0.18 * velGain * computePolyphonyScale(polyphonyCount) * gainScale;

      const mix = ctx.createGain();
      mix.gain.setValueAtTime(1, startTime);

      const saw = ctx.createOscillator();
      saw.type = 'sawtooth';
      saw.frequency.setValueAtTime(f0 * CENT_RATIO(-5), startTime);
      const sawGain = ctx.createGain();
      sawGain.gain.setValueAtTime(0.5, startTime);
      saw.connect(sawGain);
      sawGain.connect(mix);

      const tri = ctx.createOscillator();
      tri.type = 'triangle';
      tri.frequency.setValueAtTime(f0 * CENT_RATIO(5), startTime);
      const triGain = ctx.createGain();
      triGain.gain.setValueAtTime(0.5, startTime);
      tri.connect(triGain);
      triGain.connect(mix);

      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(180, startTime);
      hp.Q.setValueAtTime(0.7, startTime);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1200, startTime);
      lp.Q.setValueAtTime(0.6, startTime);

      vca = ctx.createGain();
      mix.connect(hp);
      hp.connect(lp);
      lp.connect(vca);
      vca.connect(destination);
      oscs = [saw, tri];
    } else {
      const isWarmSaw = leadVoice === 'warm_saw';
      attackSec = isWarmSaw ? 0.01 : 0.005;
      decaySec = 0.09;
      sustainRatio = 0.72;
      releaseTau = 0.018;
      peakGain = 0.28 * velGain * gainScale;

      const mix = ctx.createGain();
      mix.gain.setValueAtTime(1, startTime);

      if (isWarmSaw) {
        const saw = ctx.createOscillator();
        saw.type = 'sawtooth';
        saw.frequency.setValueAtTime(f0, startTime);
        const sawGain = ctx.createGain();
        sawGain.gain.setValueAtTime(0.85, startTime);
        saw.connect(sawGain);
        sawGain.connect(mix);
        oscs = [saw];
      } else {
        const sq = ctx.createOscillator();
        sq.type = 'square';
        sq.frequency.setValueAtTime(f0, startTime);
        const sqGain = ctx.createGain();
        sqGain.gain.setValueAtTime(0.5, startTime);
        sq.connect(sqGain);
        sqGain.connect(mix);

        const saw = ctx.createOscillator();
        saw.type = 'sawtooth';
        saw.frequency.setValueAtTime(f0, startTime);
        const sawGain = ctx.createGain();
        sawGain.gain.setValueAtTime(0.35, startTime);
        saw.connect(sawGain);
        sawGain.connect(mix);
        oscs = [sq, saw];
      }

      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(220, startTime);
      hp.Q.setValueAtTime(0.7, startTime);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      if (isWarmSaw) {
        lp.Q.setValueAtTime(1.0, startTime);
        lp.frequency.setValueAtTime(2200, startTime);
      } else {
        lp.Q.setValueAtTime(1.4, startTime);
        const lpStart = Math.min(4200, 6.5 * f0);
        const lpSettle = Math.min(2600, 4.2 * f0);
        lp.frequency.setValueAtTime(lpStart, startTime);
        lp.frequency.exponentialRampToValueAtTime(Math.max(250, lpSettle), startTime + 0.07);
      }

      const peaking = ctx.createBiquadFilter();
      peaking.type = 'peaking';
      peaking.frequency.setValueAtTime(2100, startTime);
      peaking.Q.setValueAtTime(1.2, startTime);
      if (peaking.gain) {
        peaking.gain.setValueAtTime(2.5, startTime);
      }

      vca = ctx.createGain();
      mix.connect(hp);
      hp.connect(lp);
      lp.connect(peaking);
      peaking.connect(vca);
      vca.connect(destination);
    }

    const safeAttack = Math.max(MIN_PITCHED_ATTACK_SEC, attackSec);
    const sustainGain = Math.max(0.0001, peakGain * sustainRatio);
    const safePeak = Math.max(0.0001, peakGain);

    // Initialize intrinsic gain near zero so cancelling schedules never snaps back to 1.0.
    vca.gain.value = 0.0001;
    vca.gain.setValueAtTime(0.0001, startTime);
    if (applyDuck) {
      const duckedPeak = Math.max(0.0001, safePeak * KICK_DUCK_FACTOR);
      vca.gain.linearRampToValueAtTime(duckedPeak, startTime + safeAttack);
      vca.gain.linearRampToValueAtTime(safePeak, startTime + 0.045);
      vca.gain.setTargetAtTime(sustainGain, startTime + 0.045, decaySec / 3);
    } else {
      vca.gain.linearRampToValueAtTime(safePeak, startTime + safeAttack);
      vca.gain.setTargetAtTime(sustainGain, startTime + safeAttack, decaySec / 3);
    }

    const isFiniteDuration = Number.isFinite(durationSec);
    const releaseTime = isFiniteDuration
      ? Math.max(startTime + safeAttack, startTime + Math.max(0, durationSec))
      : Number.POSITIVE_INFINITY;
    const endTime = isFiniteDuration
      ? releaseTime + 5 * releaseTau + 0.01
      : Number.POSITIVE_INFINITY;

    if (isFiniteDuration) {
      vca.gain.setTargetAtTime(0.0001, releaseTime, releaseTau);
    }

    for (const osc of oscs) {
      osc.start(startTime);
      if (isFiniteDuration) {
        osc.stop(endTime);
      }
    }

    const voice: ActivePitchedVoice = {
      id,
      family,
      midi,
      oscCount,
      oscs,
      vca,
      startTime,
      releaseTime,
      releaseTau,
      endTime,
      isTonicBass,
    };
    this.activeVoices.push(voice);

    return {
      id,
      family,
      midi,
      oscCount,
      startTime,
      endTime,
    };
  }

  triggerEvent(
    ctx: AudioContextLike,
    destination: AudioNodeLike,
    event: PitchedEvent,
    options: TriggerPitchedEventOptions,
  ): ScheduledPitchedVoiceHandle[] {
    const isMono = event.voice === 'bass' || event.voice === 'lead';
    const notesToPlay = isMono ? event.notes.slice(0, 1) : event.notes;
    const strumSec = (event.strumMs ?? 0) / 1000;
    const handles: ScheduledPitchedVoiceHandle[] = [];

    for (let i = 0; i < notesToPlay.length; i += 1) {
      const note = notesToPlay[i]!;
      const midi = noteNameToMidi(note);
      if (!Number.isFinite(midi)) {
        continue;
      }
      const noteStart = options.startTime + i * strumSec;
      handles.push(
        this.triggerVoice(ctx, destination, {
          family: event.voice,
          midi,
          startTime: noteStart,
          durationSec: options.durationSec,
          velocity: event.velocity ?? 'x',
          polyphonyCount: notesToPlay.length,
          keysVoice: options.keysVoice,
          leadVoice: options.leadVoice,
          duckForKick: event.voice === 'bass' ? Boolean(options.duckForKick) : false,
          isTonicBass: Boolean(options.isTonicBass),
        }),
      );
    }

    return handles;
  }

  releaseVoice(voiceId: number, time: number): boolean {
    const idx = this.activeVoices.findIndex((voice) => voice.id === voiceId);
    if (idx === -1) {
      return false;
    }
    const voice = this.activeVoices[idx]!;
    if (time >= voice.endTime) {
      this.activeVoices.splice(idx, 1);
      return false;
    }
    this.activeVoices.splice(idx, 1);
    const releaseTime = Math.max(time, voice.startTime + MIN_PITCHED_ATTACK_SEC);
    const stopAt = releaseTime + 5 * voice.releaseTau + 0.01;
    voice.vca.gain.cancelScheduledValues(time);
    if (time <= voice.startTime) {
      voice.vca.gain.setValueAtTime(0.0001, voice.startTime);
      stopOscillators(voice.oscs, voice.startTime);
      voice.releaseTime = voice.startTime;
      voice.endTime = voice.startTime;
    } else {
      voice.vca.gain.setTargetAtTime(0.0001, releaseTime, voice.releaseTau);
      stopOscillators(voice.oscs, stopAt);
      voice.releaseTime = releaseTime;
      voice.endTime = stopAt;
      this.fadingVoices.push(voice);
    }
    return true;
  }

  silenceAll(now: number): void {
    const toSilence = [...this.activeVoices, ...this.fadingVoices];
    this.activeVoices = [];
    this.fadingVoices = [];

    for (const voice of toSilence) {
      if (now >= voice.endTime) {
        continue;
      }
      voice.vca.gain.cancelScheduledValues(now);
      if (now <= voice.startTime + 0.002) {
        voice.vca.gain.setValueAtTime(0.0001, Math.min(now, voice.startTime));
        stopOscillators(voice.oscs, voice.startTime);
      } else {
        voice.vca.gain.setTargetAtTime(0.0001, now, VOICE_STEAL_TAU_SEC);
        stopOscillators(voice.oscs, now + 5 * VOICE_STEAL_TAU_SEC + 0.01);
      }
    }
  }

  reset(): void {
    this.activeVoices = [];
    this.fadingVoices = [];
    this.stealCount = 0;
  }

  private pruneFinished(now: number): void {
    if (this.activeVoices.length > 0) {
      this.activeVoices = this.activeVoices.filter((voice) => voice.endTime > now);
    }
    if (this.fadingVoices.length > 0) {
      this.fadingVoices = this.fadingVoices.filter((voice) => voice.endTime > now);
    }
  }

  private enforceFamilyCap(family: PitchedVoiceFamily, now: number): void {
    const cap = PITCHED_FAMILY_CAPS[family];
    while (this.activeVoices.filter((voice) => voice.family === family).length >= cap) {
      const victim = this.pickStealVictim(now, family);
      if (!victim) {
        break;
      }
      this.stealVoice(victim, now);
    }
  }

  private enforceGlobalOscCap(neededOscs: number, now: number): void {
    while (this.getActiveOscillatorCount() + neededOscs > MAX_ACTIVE_PITCHED_OSCILLATORS) {
      const victim = this.pickStealVictim(now);
      if (!victim) {
        break;
      }
      this.stealVoice(victim, now);
    }
  }

  private pickStealVictim(
    now: number,
    familyFilter?: PitchedVoiceFamily,
  ): ActivePitchedVoice | null {
    const pool = familyFilter
      ? this.activeVoices.filter((voice) => voice.family === familyFilter)
      : this.activeVoices;
    if (pool.length === 0) {
      return null;
    }

    // Priority: (1) oldest releasing voice, (2) oldest non-tonic-bass active, (3) oldest overall.
    const releasing = pool.filter((voice) => now >= voice.releaseTime);
    if (releasing.length > 0) {
      return releasing[0]!;
    }
    const nonTonic = pool.filter((voice) => !voice.isTonicBass);
    if (nonTonic.length > 0) {
      return nonTonic[0]!;
    }
    return pool[0]!;
  }

  private stealVoice(victim: ActivePitchedVoice, now: number): void {
    const idx = this.activeVoices.indexOf(victim);
    if (idx !== -1) {
      this.activeVoices.splice(idx, 1);
    }
    this.stealCount += 1;

    victim.vca.gain.cancelScheduledValues(now);
    if (now <= victim.startTime) {
      victim.vca.gain.setValueAtTime(0.0001, victim.startTime);
      stopOscillators(victim.oscs, victim.startTime);
      victim.releaseTime = victim.startTime;
      victim.endTime = victim.startTime;
      return;
    }
    victim.vca.gain.setTargetAtTime(0.0001, now, VOICE_STEAL_TAU_SEC);
    const stopAt = now + 5 * VOICE_STEAL_TAU_SEC + 0.01;
    stopOscillators(victim.oscs, stopAt);
    victim.releaseTime = now;
    victim.endTime = stopAt;
    this.fadingVoices.push(victim);
  }
}
