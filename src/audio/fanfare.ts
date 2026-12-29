import type { DrumTrackName } from '../contract/index.ts';
import type {
  ActiveVelocityChar,
  AudioContextLike,
  AudioNodeLike,
  GainNodeLike,
  OscillatorNodeLike,
} from './types.ts';
import type { VoiceBank } from './voices.ts';

export type FanfareKind = 'step' | 'lesson';

export interface FanfareDrumHit {
  offsetSec: number;
  track: DrumTrackName;
  token: ActiveVelocityChar;
}

export interface FanfareNote {
  offsetSec: number;
  durationSec: number;
  freqHz: number;
  wave: 'square' | 'triangle';
  gain: number;
}

export interface FanfareEventSummary {
  drumHits: Array<{ track: DrumTrackName; token: ActiveVelocityChar; time: number }>;
  notes: Array<{ freqHz: number; time: number; durationSec: number; wave: OscillatorType }>;
  durationSec: number;
}

export interface FanfareHandle {
  readonly kind: FanfareKind;
  readonly durationSec: number;
  readonly summary: FanfareEventSummary;
  stop(now: number, immediate?: boolean): void;
}

export const FANFARE_DURATION_SEC: Readonly<Record<FanfareKind, number>> = {
  step: 0.56,
  lesson: 1.56,
};

// Placeholder timings/pitches: original upbeat arcade triad + rave drum pickup (zero copyrighted motifs).
export const STEP_FANFARE_DRUMS: readonly FanfareDrumHit[] = [
  { offsetSec: 0.0, track: 'kick', token: 'X' },
  { offsetSec: 0.0, track: 'rim', token: 'x' },
  { offsetSec: 0.0, track: 'hat', token: 'x' },
  { offsetSec: 0.12, track: 'hat', token: 'g' },
  { offsetSec: 0.24, track: 'kick', token: 'x' },
  { offsetSec: 0.24, track: 'clap', token: 'X' },
  { offsetSec: 0.24, track: 'hat', token: 'x' },
];

export const STEP_FANFARE_NOTES: readonly FanfareNote[] = [
  // Rising F5 -> A5 -> C6 arcade victory chime with soft triangle octave warmth.
  { offsetSec: 0.0, durationSec: 0.12, freqHz: 698.46, wave: 'square', gain: 0.08 },
  { offsetSec: 0.0, durationSec: 0.13, freqHz: 349.23, wave: 'triangle', gain: 0.1 },
  { offsetSec: 0.12, durationSec: 0.12, freqHz: 880.0, wave: 'square', gain: 0.085 },
  { offsetSec: 0.12, durationSec: 0.13, freqHz: 440.0, wave: 'triangle', gain: 0.1 },
  { offsetSec: 0.24, durationSec: 0.31, freqHz: 1046.5, wave: 'square', gain: 0.095 },
  { offsetSec: 0.24, durationSec: 0.32, freqHz: 523.25, wave: 'triangle', gain: 0.12 },
];

// 1-bar mini rave break (~176 BPM 16th steps = 0.085s) using all 7 pure-synth drum voices with open_hat chokes.
export const LESSON_FANFARE_DRUMS: readonly FanfareDrumHit[] = [
  { offsetSec: 0.0, track: 'kick', token: 'X' },
  { offsetSec: 0.0, track: 'hat', token: 'x' },
  { offsetSec: 0.0, track: 'rim', token: 'x' },
  { offsetSec: 0.17, track: 'snare', token: 'x' },
  { offsetSec: 0.17, track: 'open_hat', token: 'x' },
  { offsetSec: 0.255, track: 'hat', token: 'g' },
  { offsetSec: 0.34, track: 'kick', token: 'X' },
  { offsetSec: 0.34, track: 'clap', token: 'x' },
  { offsetSec: 0.34, track: 'hat', token: 'x' },
  { offsetSec: 0.425, track: 'rim', token: 'x' },
  { offsetSec: 0.425, track: 'hat', token: 'g' },
  { offsetSec: 0.51, track: 'tom', token: 'x' },
  { offsetSec: 0.51, track: 'snare', token: 'g' },
  { offsetSec: 0.595, track: 'tom', token: 'X' },
  { offsetSec: 0.595, track: 'hat', token: 'x' },
  { offsetSec: 0.68, track: 'kick', token: 'X' },
  { offsetSec: 0.68, track: 'clap', token: 'x' },
  { offsetSec: 0.68, track: 'open_hat', token: 'x' },
  { offsetSec: 0.765, track: 'snare', token: 'x' },
  { offsetSec: 0.85, track: 'hat', token: 'X' },
  { offsetSec: 0.85, track: 'rim', token: 'X' },
  { offsetSec: 0.935, track: 'snare', token: 'X' },
  { offsetSec: 0.935, track: 'tom', token: 'x' },
  { offsetSec: 1.02, track: 'kick', token: 'X' },
  { offsetSec: 1.02, track: 'clap', token: 'X' },
  { offsetSec: 1.02, track: 'hat', token: 'X' },
];

// Original rising RPG-inspired G major arpeggio resolving into a bright major chord on the 1.02s downbeat.
export const LESSON_FANFARE_NOTES: readonly FanfareNote[] = [
  { offsetSec: 0.0, durationSec: 0.12, freqHz: 392.0, wave: 'square', gain: 0.075 },
  { offsetSec: 0.085, durationSec: 0.12, freqHz: 493.88, wave: 'square', gain: 0.075 },
  { offsetSec: 0.17, durationSec: 0.12, freqHz: 587.33, wave: 'square', gain: 0.08 },
  { offsetSec: 0.255, durationSec: 0.12, freqHz: 659.25, wave: 'square', gain: 0.08 },
  { offsetSec: 0.34, durationSec: 0.15, freqHz: 783.99, wave: 'square', gain: 0.085 },
  { offsetSec: 0.34, durationSec: 0.15, freqHz: 392.0, wave: 'triangle', gain: 0.09 },
  { offsetSec: 0.51, durationSec: 0.12, freqHz: 523.25, wave: 'square', gain: 0.075 },
  { offsetSec: 0.595, durationSec: 0.12, freqHz: 659.25, wave: 'square', gain: 0.08 },
  { offsetSec: 0.68, durationSec: 0.14, freqHz: 880.0, wave: 'square', gain: 0.085 },
  { offsetSec: 0.765, durationSec: 0.11, freqHz: 587.33, wave: 'triangle', gain: 0.095 },
  { offsetSec: 0.85, durationSec: 0.11, freqHz: 739.99, wave: 'square', gain: 0.085 },
  { offsetSec: 0.935, durationSec: 0.09, freqHz: 880.0, wave: 'square', gain: 0.09 },
  // Resolution G major chord (G4 + B4 + D5 + G5 + B5).
  { offsetSec: 1.02, durationSec: 0.52, freqHz: 392.0, wave: 'triangle', gain: 0.09 },
  { offsetSec: 1.02, durationSec: 0.52, freqHz: 493.88, wave: 'triangle', gain: 0.075 },
  { offsetSec: 1.02, durationSec: 0.52, freqHz: 587.33, wave: 'square', gain: 0.055 },
  { offsetSec: 1.02, durationSec: 0.52, freqHz: 783.99, wave: 'square', gain: 0.06 },
  { offsetSec: 1.02, durationSec: 0.5, freqHz: 987.77, wave: 'triangle', gain: 0.06 },
];

interface ScheduledSynthNote {
  osc: OscillatorNodeLike;
  vca: GainNodeLike;
  startTime: number;
  endTime: number;
}

export function scheduleFanfare(
  ctx: AudioContextLike,
  destination: AudioNodeLike,
  voices: VoiceBank,
  kind: FanfareKind,
  startTime: number,
): FanfareHandle {
  const drums = kind === 'step' ? STEP_FANFARE_DRUMS : LESSON_FANFARE_DRUMS;
  const notes = kind === 'step' ? STEP_FANFARE_NOTES : LESSON_FANFARE_NOTES;
  const durationSec = FANFARE_DURATION_SEC[kind];

  const synthFilter = ctx.createBiquadFilter();
  synthFilter.type = 'lowpass';
  synthFilter.frequency.setValueAtTime(kind === 'step' ? 3200 : 3400, startTime);
  synthFilter.Q.setValueAtTime(0.7, startTime);
  synthFilter.connect(destination);

  const drumHits: FanfareEventSummary['drumHits'] = [];
  for (const hit of drums) {
    const time = startTime + hit.offsetSec;
    voices.triggerVoice(ctx, destination, hit.track, hit.token, time);
    drumHits.push({ track: hit.track, token: hit.token, time });
  }

  const activeNotes: ScheduledSynthNote[] = [];
  const noteSummaries: FanfareEventSummary['notes'] = [];
  for (const note of notes) {
    const noteStart = startTime + note.offsetSec;
    const noteEnd = noteStart + note.durationSec;
    const stopAt = noteEnd + 0.02;

    const osc = ctx.createOscillator();
    osc.type = note.wave;
    osc.frequency.setValueAtTime(note.freqHz, noteStart);

    const vca = ctx.createGain();
    vca.gain.value = 0.0001;
    vca.gain.setValueAtTime(0.0001, noteStart);
    vca.gain.linearRampToValueAtTime(note.gain, noteStart + 0.006);
    vca.gain.exponentialRampToValueAtTime(0.0001, noteEnd);

    osc.connect(vca);
    vca.connect(synthFilter);
    osc.start(noteStart);
    osc.stop(stopAt);

    activeNotes.push({ osc, vca, startTime: noteStart, endTime: stopAt });
    noteSummaries.push({
      freqHz: note.freqHz,
      time: noteStart,
      durationSec: note.durationSec,
      wave: note.wave,
    });
  }

  let stopped = false;

  return {
    kind,
    durationSec,
    summary: { drumHits, notes: noteSummaries, durationSec },
    stop(now: number, immediate = false): void {
      if (stopped) {
        return;
      }
      stopped = true;
      for (const entry of activeNotes) {
        if (now >= entry.endTime) {
          continue;
        }
        entry.vca.gain.cancelScheduledValues(now);
        const stopAt = now <= entry.startTime ? entry.startTime : immediate ? now : now + 0.02;
        if (immediate || now <= entry.startTime + 0.002) {
          entry.vca.gain.setValueAtTime(0.0001, Math.min(now, entry.startTime));
        } else {
          entry.vca.gain.setTargetAtTime(0.0001, now, 0.003);
        }
        try {
          entry.osc.stop(stopAt);
        } catch {
          // Ignore already-stopped or unstarted oscillator nodes.
        }
      }
    },
  };
}
