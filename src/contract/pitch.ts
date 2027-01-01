import { z } from 'zod';
import { DrumKitSchema, DrumPatternSchema, PatternAudioSpecSchema } from './pattern.ts';
import type { PatternAudioSpec, PatternAudioSpecInput } from './pattern.ts';

export const MIN_MIDI = 36; // C2 — hard phone-speaker floor (bass only)
export const MAX_MIDI = 84; // C6 — hard phone-speaker treble ceiling

export const NOTE_NAME_REGEX = /^[A-G][#b]?[2-6]$/;
const NOTE_NAME_PARTS_REGEX = /^([A-G])([#b]?)([2-6])$/;

export const PITCH_CLASS_NAMES = [
  'C',
  'C#',
  'Db',
  'D',
  'D#',
  'Eb',
  'E',
  'F',
  'F#',
  'Gb',
  'G',
  'G#',
  'Ab',
  'A',
  'A#',
  'Bb',
  'B',
] as const;

export const SCALE_MODES = [
  'major',
  'minor',
  'dorian',
  'mixolydian',
  'pentatonic_major',
  'pentatonic_minor',
] as const;

export const SCALE_DEGREES = [
  '1',
  'b2',
  '2',
  'b3',
  '3',
  '4',
  '#4',
  'b5',
  '5',
  'b6',
  '6',
  'b7',
  '7',
  "1'",
  "2'",
  "3'",
  "4'",
  "5'",
] as const;

export const DRONE_TONIC_MIDI_RANGE = { min: 48, max: 59 } as const; // C3..B3
export const BASS_CHORD_MIN_SEMITONES = 7; // >= P5 clearance
export const TRANSPOSE_MIN_SEMITONES = -4;
export const TRANSPOSE_MAX_SEMITONES = 5;

export interface VoiceRegisterBounds {
  min: number;
  max: number;
  warnBelow?: number;
  warnAbove?: number;
}

export const VOICE_REGISTER_BOUNDS: Readonly<Record<PitchedVoiceFamily, VoiceRegisterBounds>> = {
  bass: { min: 36, max: 55, warnBelow: 40 },
  keys: { min: 48, max: 79 },
  pad: { min: 48, max: 79, warnAbove: 76 },
  lead: { min: 60, max: 84, warnAbove: 81 },
};

const LETTER_SEMITONES: Readonly<Record<string, number>> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

const PITCH_CLASS_SEMITONES: Readonly<Record<PitchClassName, number>> = {
  C: 0,
  'C#': 1,
  Db: 1,
  D: 2,
  'D#': 3,
  Eb: 3,
  E: 4,
  F: 5,
  'F#': 6,
  Gb: 6,
  G: 7,
  'G#': 8,
  Ab: 8,
  A: 9,
  'A#': 10,
  Bb: 10,
  B: 11,
};

const SHARP_PITCH_CLASSES: readonly PitchClassName[] = [
  'C',
  'C#',
  'D',
  'D#',
  'E',
  'F',
  'F#',
  'G',
  'G#',
  'A',
  'A#',
  'B',
];

const FLAT_PITCH_CLASSES: readonly PitchClassName[] = [
  'C',
  'Db',
  'D',
  'Eb',
  'E',
  'F',
  'Gb',
  'G',
  'Ab',
  'A',
  'Bb',
  'B',
];

const SHARP_PARENT_MAJOR_PCS = new Set<number>([7, 2, 9, 4, 11, 6]); // G, D, A, E, B, F#
const FLAT_PARENT_MAJOR_PCS = new Set<number>([5, 10, 3, 8, 1]); // F, Bb, Eb, Ab, Db

const BASE_DEGREE_TOKENS = [
  '1',
  'b2',
  '2',
  'b3',
  '3',
  '4',
  'b5',
  '5',
  'b6',
  '6',
  'b7',
  '7',
] as const;

const UPPER_OCTAVE_DEGREE_BASES = new Set<string>(['1', '2', '3', '4', '5']);

export function pitchClassToSemitone(pc: PitchClassName): number {
  return PITCH_CLASS_SEMITONES[pc];
}

export function noteNameToMidi(note: string): number {
  const match = NOTE_NAME_PARTS_REGEX.exec(note);
  if (!match) {
    return Number.NaN;
  }
  const letter = match[1]!;
  const accidental = match[2] ?? '';
  const octave = Number(match[3]);
  const base = LETTER_SEMITONES[letter];
  if (base === undefined || !Number.isInteger(octave)) {
    return Number.NaN;
  }
  const offset = accidental === '#' ? 1 : accidental === 'b' ? -1 : 0;
  return (octave + 1) * 12 + base + offset;
}

export function midiToFreqHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function midiToPitchClass(midi: number): number {
  return ((midi % 12) + 12) % 12;
}

export function midiToOctave(midi: number): number {
  return Math.floor(midi / 12) - 1;
}

export function pitchClassNameForKey(pc: number, keyContext?: KeyContext): PitchClassName {
  const normPc = midiToPitchClass(pc);
  if (!keyContext) {
    return SHARP_PITCH_CLASSES[normPc]!;
  }
  if (keyContext.tonic.includes('b')) {
    return FLAT_PITCH_CLASSES[normPc]!;
  }
  if (keyContext.tonic.includes('#')) {
    return SHARP_PITCH_CLASSES[normPc]!;
  }
  const tonicPc = pitchClassToSemitone(keyContext.tonic);
  const delta =
    keyContext.mode === 'minor' || keyContext.mode === 'pentatonic_minor'
      ? 3
      : keyContext.mode === 'dorian'
        ? 10
        : keyContext.mode === 'mixolydian'
          ? 5
          : 0;
  const parentPc = midiToPitchClass(tonicPc + delta);
  if (SHARP_PARENT_MAJOR_PCS.has(parentPc)) {
    return SHARP_PITCH_CLASSES[normPc]!;
  }
  if (FLAT_PARENT_MAJOR_PCS.has(parentPc)) {
    return FLAT_PITCH_CLASSES[normPc]!;
  }
  // C major parent: keep raised leading tone G# in A minor; spell borrowed tones with flats.
  if (
    tonicPc === 9 &&
    (keyContext.mode === 'minor' || keyContext.mode === 'pentatonic_minor') &&
    normPc === 8
  ) {
    return 'G#';
  }
  return FLAT_PITCH_CLASSES[normPc]!;
}

export function midiToNoteName(midi: number, keyContext?: KeyContext): NoteName {
  return `${pitchClassNameForKey(midiToPitchClass(midi), keyContext)}${midiToOctave(midi)}`;
}

export function midiToScaleDegree(
  midi: number,
  keyContext: KeyContext,
  options?: { referenceMidi?: number },
): ScaleDegree {
  const offset = midiToPitchClass(midi - pitchClassToSemitone(keyContext.tonic));
  const base = BASE_DEGREE_TOKENS[offset]!;
  if (
    options?.referenceMidi !== undefined &&
    midi >= options.referenceMidi + 12 &&
    UPPER_OCTAVE_DEGREE_BASES.has(base)
  ) {
    return `${base}'` as ScaleDegree;
  }
  return base;
}

export function transposeNoteName(
  note: NoteName,
  semitones: number,
  keyContext?: KeyContext,
): NoteName | null {
  const midi = noteNameToMidi(note);
  if (!Number.isFinite(midi)) {
    return null;
  }
  const shifted = midi + semitones;
  if (shifted < MIN_MIDI || shifted > MAX_MIDI) {
    return null;
  }
  return midiToNoteName(shifted, keyContext);
}

export function checkPlompLeveltLils(
  midiNotes: readonly number[],
): { errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const uniqueSorted = [...new Set(midiNotes)].sort((a, b) => a - b);

  for (let i = 0; i < uniqueSorted.length; i += 1) {
    const low = uniqueSorted[i]!;
    for (let j = i + 1; j < uniqueSorted.length; j += 1) {
      const high = uniqueSorted[j]!;
      const interval = high - low;
      const pairLabel = `${midiToNoteName(low)}-${midiToNoteName(high)}`;
      if (interval === 1 && low < 64) {
        errors.push(`m2 interval ${pairLabel} lies below E4 (MIDI 64) lower interval limit.`);
      } else if (interval === 2 && low < 60) {
        errors.push(`M2 interval ${pairLabel} lies below C4 (MIDI 60) lower interval limit.`);
      } else if (interval === 3) {
        if (low < 50) {
          errors.push(`m3 interval ${pairLabel} lies below D3 (MIDI 50) hard lower interval limit.`);
        } else if (low < 52) {
          warnings.push(`m3 interval ${pairLabel} lies below E3 (MIDI 52) preferred lower interval limit.`);
        }
      } else if (interval === 4) {
        if (low < 48) {
          errors.push(`M3 interval ${pairLabel} lies below C3 (MIDI 48) hard lower interval limit.`);
        } else if (low < 50) {
          warnings.push(`M3 interval ${pairLabel} lies below D3 (MIDI 50) preferred lower interval limit.`);
        }
      } else if ((interval === 5 || interval === 6) && low < 48) {
        errors.push(
          `${interval === 5 ? 'P4' : 'tritone'} interval ${pairLabel} lies below C3 (MIDI 48) lower interval limit.`,
        );
      }
    }
  }

  return { errors, warnings };
}

export function checkBassChordClearance(
  bassMidi: number,
  chordMidi: readonly number[],
): string | null {
  if (chordMidi.length === 0) {
    return null;
  }
  const lowestChord = Math.min(...chordMidi);
  const gap = lowestChord - bassMidi;
  if (gap < BASS_CHORD_MIN_SEMITONES) {
    return `bass ${midiToNoteName(bassMidi)} is only ${gap} semitone(s) below lowest chord tone ${midiToNoteName(lowestChord)} (requires >= ${BASS_CHORD_MIN_SEMITONES} / P5).`;
  }
  return null;
}

export const NoteNameSchema = z
  .string()
  .regex(NOTE_NAME_REGEX, 'Use SPN note names in C2..C6 (e.g. "C4", "Eb3", "F#4").')
  .refine((s) => {
    const midi = noteNameToMidi(s);
    return midi >= MIN_MIDI && midi <= MAX_MIDI;
  }, 'Pitch must fall within MIDI 36..84 (C2..C6).')
  .describe('Canonical SPN pitch string normalized to integer MIDI 36..84 for enharmonic-safe grading.');

export const PitchClassNameSchema = z
  .enum(PITCH_CLASS_NAMES)
  .describe('Named pitch class (0..11) with explicit sharp/flat spelling.');

export const ScaleModeSchema = z
  .enum(SCALE_MODES)
  .describe('Core practical scale or mode governing enharmonic spelling and degree labels.');

export const KeyContextSchema = z
  .strictObject({
    tonic: PitchClassNameSchema.describe('Tonal center pitch class (e.g. "D", "Eb", "F#").'),
    mode: ScaleModeSchema.describe('Active scale or mode relative to tonic.'),
  })
  .describe('Explicit key/mode envelope used for deterministic enharmonic spelling, degree badges, and drones.');

export const ScaleDegreeSchema = z
  .enum(SCALE_DEGREES)
  .describe('Canonical 12-token relative-to-major scale degree vocabulary plus upper-octave badges.');

export const PitchedVoiceFamilySchema = z
  .enum(['bass', 'keys', 'pad', 'lead'])
  .describe('Shared 4-family pure Web Audio synth voices routed through pitchedBus.');

export const KeysTimbrePresetSchema = z
  .enum(['epiano', 'pluck', 'organ'])
  .describe('Pure-synth keys timbre preset (default epiano; rotated in Unit 2+ review pools).');

export const BackingKeysVoiceSchema = z
  .enum(['epiano', 'pluck', 'organ', 'pad'])
  .describe('Static chord-backing synth voice for RFC-004 chord_loop_builder and RFC-005 melodic_sequencer (adds pad alongside keys presets).');

export const LeadTimbrePresetSchema = z
  .enum(['square_lead', 'warm_saw'])
  .describe('Pure-synth lead timbre preset (default square_lead; rotated in Unit 2+ review pools).');

export const PitchedEventSchema = z
  .strictObject({
    voice: PitchedVoiceFamilySchema,
    step: z.number().int().min(0).max(63).describe('0-based 16th-note onset step within the clip.'),
    notes: z.array(NoteNameSchema).min(1).max(6).describe('1 note for mono bass/lead; 1-6 notes for poly keys/pad.'),
    durationSteps: z.number().int().min(1).max(32).default(4).describe('Gate duration in 16th-note steps.'),
    velocity: z.enum(['X', 'x', 'g']).default('x').describe('Dynamic tier reusing drum X/x/g vocabulary.'),
    strumMs: z.number().min(0).max(120).default(0).describe('Optional upward roll stagger in ms for chord unmasking.'),
  })
  .describe('Single pitched note or chord event inside a PitchedAudioSpec.');

export const TonalContextIntroSchema = z
  .discriminatedUnion('type', [
    z.strictObject({
      type: z.literal('drone'),
      tonicNote: NoteNameSchema.describe('Low tonic pad note (C3..B3) anchoring pitch height.'),
      includeFifth: z.boolean().default(false).describe('Layer soft P5 above tonicNote at -9 dB.'),
      durationSec: z.number().min(1.0).max(2.2).default(1.4).describe('Lead-in duration before probe enters.'),
    }),
    z.strictObject({
      type: z.literal('cadence'),
      chords: z.array(z.array(NoteNameSchema).min(2).max(5)).min(2).max(4).describe('Compact 1-5-1 or I-IV-V-I chords.'),
      introSec: z.number().min(1.4).max(2.2).default(1.8).describe('Total cadence lead-in duration plus 0.35 s breath.'),
    }),
  ])
  .describe('Compact 1.2-2.2 s tonal-center lead-in so scale degrees and intervals are never tested cold.');

export const PitchedAudioSpecSchema = z
  .strictObject({
    kind: z.literal('pitched'),
    keyContext: KeyContextSchema.optional(),
    bpm: z.number().min(40).max(220).default(100),
    swing: z.number().min(0).max(1).default(0),
    bars: z.union([z.literal(1), z.literal(2), z.literal(4)]).default(1),
    resolveDownbeat: z.boolean().default(false).describe('Play final tonic downbeat resolution when true.'),
    contextIntro: TonalContextIntroSchema.optional(),
    kit: DrumKitSchema.default('808'),
    drums: DrumPatternSchema.optional().describe('Optional locked Bar 1 drum groove.'),
    bar2Drums: DrumPatternSchema.optional().describe('Optional Bar 2 drum groove for 2-bar contrasts.'),
    keysVoice: KeysTimbrePresetSchema.default('epiano'),
    leadVoice: LeadTimbrePresetSchema.default('square_lead'),
    events: z.array(PitchedEventSchema).min(1).describe('Bar 1 (or multi-bar) pitched synth events.'),
    bar2Events: z.array(PitchedEventSchema).optional().describe('Optional Bar 2 contrast events for 2-bar A->B multiple_choice clips.'),
  })
  .describe('Self-contained pure-synth pitched + optional drum clip for callouts, multiple_choice, and audio_ab_compare.');

export const AudioSpecSchema = z
  .union([PatternAudioSpecSchema, PitchedAudioSpecSchema])
  .describe('Either a drum-only PatternAudioSpec or a pitched PitchedAudioSpec discriminated by kind: "pitched".');

export function isPitchedAudioSpec(spec: AudioSpec): spec is PitchedAudioSpec;
export function isPitchedAudioSpec(spec: AudioSpecInput): spec is PitchedAudioSpecInput;
export function isPitchedAudioSpec(
  spec: AudioSpec | AudioSpecInput,
): spec is PitchedAudioSpec | PitchedAudioSpecInput {
  return 'kind' in spec && spec.kind === 'pitched';
}

export const KeyboardPreviewSchema = z
  .strictObject({
    range: z.enum(['1oct', '2oct_stacked']).default('1oct'),
    baseOctave: z.union([z.literal(3), z.literal(4)]).default(4),
    keyContext: KeyContextSchema.optional(),
    highlightedNotes: z.array(NoteNameSchema).min(1).max(12),
    bassNote: NoteNameSchema.optional(),
    tonicHighlight: z.enum(['full', 'dot', 'none']).default('full'),
    labelMode: z.enum(['degrees', 'note_names', 'tonic_only', 'none']).default('note_names'),
  })
  .describe('Read-only compact keyboard visual strip for multiple_choice and markdown_callout (pitched twin of patternPreview).');

const NumberRangeSchema = z
  .tuple([z.number(), z.number()])
  .refine(([min, max]) => min <= max, 'Range minimum must be <= maximum.');

const IntRangeSchema = z
  .tuple([z.number().int(), z.number().int()])
  .refine(([min, max]) => min <= max, 'Range minimum must be <= maximum.');

export const VariationRangeSchema = z
  .object({
    bpm: NumberRangeSchema.refine(
      ([min, max]) => min >= 40 && max <= 220,
      'BPM variation range must stay within 40-220.',
    )
      .optional()
      .describe('Randomized tempo range [min, max] BPM used during spaced-repetition reviews.'),
    swing: NumberRangeSchema.refine(
      ([min, max]) => min >= 0 && max <= 1,
      'Swing variation range must stay within 0-1.',
    )
      .optional()
      .describe('Randomized swing range [min, max] (0 = straight, 1 = full triplet shuffle).'),
    kits: z
      .array(DrumKitSchema)
      .min(1)
      .optional()
      .describe('Allowed drum kit presets to pick from during reviews.'),
    transposeSemitones: IntRangeSchema.refine(
      ([min, max]) => min >= TRANSPOSE_MIN_SEMITONES && max <= TRANSPOSE_MAX_SEMITONES,
      `Transposition range must stay within [${TRANSPOSE_MIN_SEMITONES}, +${TRANSPOSE_MAX_SEMITONES}] semitones.`,
    )
      .optional()
      .describe('Allowed integer semitone transposition bounds [-4, +5] for functional pitched reviews.'),
    keys: z
      .array(PitchClassNameSchema)
      .min(1)
      .optional()
      .describe('Allowed target tonic pitch classes for pitched review transposition (never on visual landmark drills).'),
    keysVoices: z
      .array(KeysTimbrePresetSchema)
      .min(1)
      .optional()
      .describe('Allowed keys timbre presets (epiano, pluck, organ — never pad) rotated in Unit 2+ reviews.'),
    leadVoices: z
      .array(LeadTimbrePresetSchema)
      .min(1)
      .optional()
      .describe('Allowed lead timbre presets rotated in Unit 2+ reviews.'),
    octaveShift: z
      .array(z.union([z.literal(0), z.literal(1)]))
      .min(1)
      .optional()
      .describe('Optional octave shift options (0 or +1) for pitch-class or chord-quality reviews.'),
  })
  .describe('Variation bounds applied by the review engine so items are not memorized by shape, key, timbre, or tempo.');

export type NoteName = z.infer<typeof NoteNameSchema>;
export type PitchClassName = z.infer<typeof PitchClassNameSchema>;
export type ScaleMode = z.infer<typeof ScaleModeSchema>;
export type KeyContext = z.infer<typeof KeyContextSchema>;
export type ScaleDegree = z.infer<typeof ScaleDegreeSchema>;
export type PitchedVoiceFamily = z.infer<typeof PitchedVoiceFamilySchema>;
export type KeysTimbrePreset = z.infer<typeof KeysTimbrePresetSchema>;
export type BackingKeysVoice = z.infer<typeof BackingKeysVoiceSchema>;
export type LeadTimbrePreset = z.infer<typeof LeadTimbrePresetSchema>;
export type PitchedEvent = z.infer<typeof PitchedEventSchema>;
export type PitchedEventInput = z.input<typeof PitchedEventSchema>;
export type TonalContextIntro = z.infer<typeof TonalContextIntroSchema>;
export type PitchedAudioSpec = z.infer<typeof PitchedAudioSpecSchema>;
export type PitchedAudioSpecInput = z.input<typeof PitchedAudioSpecSchema>;
export type AudioSpec = PatternAudioSpec | PitchedAudioSpec;
export type AudioSpecInput = PatternAudioSpecInput | PitchedAudioSpecInput;
export type KeyboardPreview = z.infer<typeof KeyboardPreviewSchema>;
export type VariationRange = z.infer<typeof VariationRangeSchema>;
