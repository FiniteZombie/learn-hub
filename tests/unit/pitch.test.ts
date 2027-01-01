import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  AudioAbFocusTagSchema,
  AudioSpecSchema,
  BackingKeysVoiceSchema,
  KeyboardPreviewSchema,
  KeysTimbrePresetSchema,
  LeadTimbrePresetSchema,
  MAX_MIDI,
  MIN_MIDI,
  NoteNameSchema,
  PitchedAudioSpecSchema,
  VariationRangeSchema,
  checkBassChordClearance,
  checkPlompLeveltLils,
  isPitchedAudioSpec,
  midiToFreqHz,
  midiToNoteName,
  midiToOctave,
  midiToPitchClass,
  midiToScaleDegree,
  noteNameToMidi,
  pitchClassNameForKey,
  transposeNoteName,
} from '../../src/contract/index.ts';

describe('12-TET pitch helpers and enharmonic spelling', () => {
  it('maps SPN notes to MIDI 36..84 and equal-temperament Hz accurately', () => {
    assert.equal(MIN_MIDI, 36);
    assert.equal(MAX_MIDI, 84);
    assert.equal(noteNameToMidi('C2'), 36);
    assert.equal(noteNameToMidi('E2'), 40);
    assert.equal(noteNameToMidi('C3'), 48);
    assert.equal(noteNameToMidi('C4'), 60);
    assert.equal(noteNameToMidi('A4'), 69);
    assert.equal(noteNameToMidi('C6'), 84);
    assert.equal(noteNameToMidi('C#4'), noteNameToMidi('Db4'));
    assert.equal(noteNameToMidi('F#3'), noteNameToMidi('Gb3'));
    assert.ok(Math.abs(midiToFreqHz(69) - 440) < 1e-6);
    assert.ok(Math.abs(midiToFreqHz(60) - 261.6256) < 0.01);
    assert.equal(midiToPitchClass(60), 0);
    assert.equal(midiToPitchClass(69), 9);
    assert.equal(midiToOctave(60), 4);
    assert.equal(midiToOctave(36), 2);
    assert.equal(midiToOctave(84), 6);
    assert.equal(Number.isNaN(noteNameToMidi('H4')), true);
  });

  it('rejects out-of-range SPN notes in NoteNameSchema', () => {
    assert.equal(NoteNameSchema.safeParse('C2').success, true);
    assert.equal(NoteNameSchema.safeParse('Eb3').success, true);
    assert.equal(NoteNameSchema.safeParse('F#4').success, true);
    assert.equal(NoteNameSchema.safeParse('C6').success, true);
    assert.equal(NoteNameSchema.safeParse('Cb2').success, false); // MIDI 35
    assert.equal(NoteNameSchema.safeParse('C#6').success, false); // MIDI 85
    assert.equal(NoteNameSchema.safeParse('B1').success, false);
    assert.equal(NoteNameSchema.safeParse('D6').success, false);
    assert.equal(NoteNameSchema.safeParse('C').success, false);
    assert.equal(NoteNameSchema.safeParse('C##4').success, false);
  });

  it('spells pitch classes deterministically by key and modal parent signature', () => {
    // Sharp major keys
    assert.equal(pitchClassNameForKey(6, { tonic: 'G', mode: 'major' }), 'F#');
    assert.equal(pitchClassNameForKey(1, { tonic: 'D', mode: 'major' }), 'C#');
    assert.equal(pitchClassNameForKey(8, { tonic: 'A', mode: 'major' }), 'G#');
    assert.equal(pitchClassNameForKey(3, { tonic: 'E', mode: 'major' }), 'D#');

    // Flat major keys
    assert.equal(pitchClassNameForKey(10, { tonic: 'F', mode: 'major' }), 'Bb');
    assert.equal(pitchClassNameForKey(3, { tonic: 'Bb', mode: 'major' }), 'Eb');
    assert.equal(pitchClassNameForKey(8, { tonic: 'Eb', mode: 'major' }), 'Ab');

    // Modal parent keys
    assert.equal(pitchClassNameForKey(3, { tonic: 'C', mode: 'minor' }), 'Eb');
    assert.equal(pitchClassNameForKey(8, { tonic: 'C', mode: 'minor' }), 'Ab');
    assert.equal(pitchClassNameForKey(10, { tonic: 'D', mode: 'dorian' }), 'Bb');
    assert.equal(pitchClassNameForKey(10, { tonic: 'G', mode: 'mixolydian' }), 'Bb');
    assert.equal(pitchClassNameForKey(6, { tonic: 'A', mode: 'dorian' }), 'F#');

    // A minor raised leading tone
    assert.equal(pitchClassNameForKey(8, { tonic: 'A', mode: 'minor' }), 'G#');
    assert.equal(midiToNoteName(63, { tonic: 'C', mode: 'minor' }), 'Eb4');
    assert.equal(midiToNoteName(66, { tonic: 'G', mode: 'major' }), 'F#4');

    // Zero double sharps or double flats across all keys/pcs
    for (const tonic of ['C', 'G', 'D', 'A', 'E', 'F', 'Bb', 'Eb', 'Ab', 'Db', 'F#'] as const) {
      for (let pc = 0; pc < 12; pc += 1) {
        const spelled = pitchClassNameForKey(pc, { tonic, mode: 'major' });
        assert.equal(spelled.includes('##') || spelled.includes('bb'), false);
      }
    }
  });

  it('computes relative-to-major scale degrees with upper-octave primes', () => {
    const cMaj = { tonic: 'C', mode: 'major' } as const;
    assert.equal(midiToScaleDegree(60, cMaj, { referenceMidi: 60 }), '1');
    assert.equal(midiToScaleDegree(63, cMaj, { referenceMidi: 60 }), 'b3');
    assert.equal(midiToScaleDegree(64, cMaj, { referenceMidi: 60 }), '3');
    assert.equal(midiToScaleDegree(67, cMaj, { referenceMidi: 60 }), '5');
    assert.equal(midiToScaleDegree(70, cMaj, { referenceMidi: 60 }), 'b7');
    assert.equal(midiToScaleDegree(71, cMaj, { referenceMidi: 60 }), '7');
    assert.equal(midiToScaleDegree(72, cMaj, { referenceMidi: 60 }), "1'");
    assert.equal(midiToScaleDegree(74, cMaj, { referenceMidi: 60 }), "2'");
    assert.equal(midiToScaleDegree(79, cMaj, { referenceMidi: 60 }), "5'");
    // Above 5' wraps to base token
    assert.equal(midiToScaleDegree(81, cMaj, { referenceMidi: 60 }), '6');
  });

  it('transposes safely inside MIDI 36..84 and returns null when out of bounds', () => {
    assert.equal(transposeNoteName('C4', 2, { tonic: 'D', mode: 'major' }), 'D4');
    assert.equal(transposeNoteName('C2', -1), null);
    assert.equal(transposeNoteName('C6', 1), null);
  });
});

describe('Plomp-Levelt LILs and bass-chord clearance', () => {
  it('flags hard LIL errors, warns in soft 3rd bands, and passes clean voicings', () => {
    // Clean C3-G3? No, C3-E3 warns on M3 below D3.
    const warnM3 = checkPlompLeveltLils([48, 52, 55]);
    assert.equal(warnM3.errors.length, 0);
    assert.ok(warnM3.warnings.some((w) => w.includes('M3')));

    // Clean m3 warning band D3-F3
    const warnm3 = checkPlompLeveltLils([50, 53, 57]);
    assert.equal(warnm3.errors.length, 0);
    assert.ok(warnm3.warnings.some((w) => w.includes('m3')));

    // Clean E3-G3-B3
    const clean = checkPlompLeveltLils([52, 55, 59]);
    assert.equal(clean.errors.length, 0);
    assert.equal(clean.warnings.length, 0);

    // Hard errors
    assert.ok(checkPlompLeveltLils([63, 64]).errors.some((e) => e.includes('m2')));
    assert.ok(checkPlompLeveltLils([59, 61]).errors.some((e) => e.includes('M2')));
    assert.ok(checkPlompLeveltLils([49, 52]).errors.some((e) => e.includes('m3')));
    assert.ok(checkPlompLeveltLils([47, 51]).errors.some((e) => e.includes('M3')));
    assert.ok(checkPlompLeveltLils([47, 52]).errors.some((e) => e.includes('P4')));
    assert.ok(checkPlompLeveltLils([47, 53]).errors.some((e) => e.includes('tritone')));
  });

  it('enforces >= P5 (7 semitone) separation between bass and lowest chord tone', () => {
    assert.equal(checkBassChordClearance(40, [48, 52, 55]), null); // E2 to C3 = 8 st
    assert.equal(checkBassChordClearance(48, [55, 59, 62]), null); // C3 to G3 = 7 st
    assert.ok(checkBassChordClearance(48, [54, 58, 61]) !== null); // 6 st
  });
});

describe('Wave 1 pitched contract schemas', () => {
  it('parses PitchedAudioSpecSchema and distinguishes it from PatternAudioSpec in AudioSpecSchema', () => {
    const drum = {
      tracks: { kick: 'X...|....|X...|....' },
      bpm: 100,
    };
    const pitched = {
      kind: 'pitched' as const,
      keyContext: { tonic: 'D' as const, mode: 'dorian' as const },
      contextIntro: {
        type: 'drone' as const,
        tonicNote: 'D3',
        includeFifth: true,
        durationSec: 1.4,
      },
      events: [
        { voice: 'keys' as const, step: 0, notes: ['D4', 'F4', 'A4'], durationSteps: 8 },
      ],
    };

    const parsedDrum = AudioSpecSchema.parse(drum);
    const parsedPitched = AudioSpecSchema.parse(pitched);
    assert.equal(isPitchedAudioSpec(parsedDrum), false);
    assert.equal(isPitchedAudioSpec(parsedPitched), true);

    assert.equal(PitchedAudioSpecSchema.safeParse({ ...pitched, events: [] }).success, false);
    assert.equal(PitchedAudioSpecSchema.safeParse({ ...pitched, bars: 3 }).success, false);
  });

  it('validates KeyboardPreviewSchema, timbre enums, and AudioAbFocusTagSchema', () => {
    assert.equal(
      KeyboardPreviewSchema.safeParse({
        range: '2oct_stacked',
        baseOctave: 3,
        keyContext: { tonic: 'C', mode: 'minor' },
        highlightedNotes: ['C4', 'Eb4', 'G4'],
        bassNote: 'C3',
        labelMode: 'degrees',
      }).success,
      true,
    );
    assert.equal(
      KeyboardPreviewSchema.safeParse({
        baseOctave: 2,
        highlightedNotes: ['C4'],
      }).success,
      false,
    );

    assert.deepEqual(KeysTimbrePresetSchema.options, ['epiano', 'pluck', 'organ']);
    assert.deepEqual(BackingKeysVoiceSchema.options, ['epiano', 'pluck', 'organ', 'pad']);
    assert.deepEqual(LeadTimbrePresetSchema.options, ['square_lead', 'warm_saw']);

    for (const tag of [
      'tonic',
      'degree',
      'mode',
      'scale_tentpole',
      'chord_quality',
      'inversion',
      'voice_leading',
      'extension',
      'progression',
      'bass_movement',
      'register_mud',
      'melody_space',
      'chord_tone',
      'spice_note',
      'contour_cadence',
      'register_pocket',
    ]) {
      assert.equal(AudioAbFocusTagSchema.safeParse(tag).success, true);
    }
  });

  it('enforces pitched VariationRangeSchema bounds ([-4, +5], no pad in keysVoices)', () => {
    assert.equal(
      VariationRangeSchema.safeParse({
        transposeSemitones: [-4, 5],
        keys: ['C', 'D', 'Eb', 'F'],
        keysVoices: ['epiano', 'pluck', 'organ'],
        leadVoices: ['square_lead', 'warm_saw'],
        octaveShift: [0, 1],
      }).success,
      true,
    );
    assert.equal(
      VariationRangeSchema.safeParse({ transposeSemitones: [-5, 2] }).success,
      false,
    );
    assert.equal(
      VariationRangeSchema.safeParse({ transposeSemitones: [0, 6] }).success,
      false,
    );
    assert.equal(
      VariationRangeSchema.safeParse({ transposeSemitones: [3, 1] }).success,
      false,
    );
    assert.equal(
      VariationRangeSchema.safeParse({ keysVoices: ['pad'] }).success,
      false,
    );
    assert.equal(
      VariationRangeSchema.safeParse({ octaveShift: [2] }).success,
      false,
    );
  });
});
