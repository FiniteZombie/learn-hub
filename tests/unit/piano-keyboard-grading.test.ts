import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { stringify as stringifyYaml } from 'yaml';
import { checkCurriculumFile } from '../../scripts/compile-curriculum.ts';
import { AudioEngine } from '../../src/audio/index.ts';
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
import {
  clearKeyboardSelection,
  classifyKeyboardFailure,
  createKeyboardState,
  getActiveMidi,
  keyboardToBlockResult,
  matchesKeyboardTarget,
  parseMidiList,
  submitKeyboardAttempt,
  toggleKeyboardKey,
} from '../../src/blocks/piano_keyboard/model.ts';
import { PianoKeyboardPropsSchema } from '../../src/contract/index.ts';
import type { CompiledReviewPoolItem, PianoKeyboardProps } from '../../src/contract/index.ts';
import { applyReviewVariation } from '../../src/engine/index.ts';

function withTempYaml(
  dirPrefix: string,
  fileName: string,
  data: unknown,
  fn: (filePath: string) => void,
): void {
  const dir = mkdtempSync(path.join(tmpdir(), dirPrefix));
  try {
    const filePath = path.join(dir, fileName);
    writeFileSync(filePath, stringifyYaml(data), 'utf8');
    fn(filePath);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function makeProps(overrides: Partial<PianoKeyboardProps>): PianoKeyboardProps {
  return PianoKeyboardPropsSchema.parse({
    prompt: 'test keyboard prompt.',
    keyContext: { tonic: 'C', mode: 'major' },
    selectionMode: 'pitch_set',
    matchMode: 'exact_midi',
    targetNotes: ['C4', 'E4', 'G4'],
    explanation: 'test explanation.',
    ...overrides,
  });
}

class FakeAudioParam implements AudioParamLike {
  value = 0;
  readonly calls: Array<{ op: string; value?: number; time: number; tc?: number }> = [];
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
  disconnected = false;
  connect(_dest: AudioNodeLike): void {}
  disconnect(): void {
    this.disconnected = true;
  }
}

class FakeFilterNode implements BiquadFilterNodeLike {
  type: BiquadFilterType = 'lowpass';
  readonly frequency = new FakeAudioParam();
  readonly Q = new FakeAudioParam();
  readonly gain = new FakeAudioParam();
  connect(_dest: AudioNodeLike): void {}
}

class FakeOscNode implements OscillatorNodeLike {
  type: OscillatorType = 'sine';
  readonly frequency = new FakeAudioParam();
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

class FakeBufNode implements AudioBufferSourceNodeLike {
  buffer: AudioBufferLike | null = null;
  connect(_dest: AudioNodeLike): void {}
  start(): void {}
  stop(): void {}
}

class FakeShaperNode implements WaveShaperNodeLike {
  curve: Float32Array<ArrayBuffer> | null = null;
  connect(_dest: AudioNodeLike): void {}
}

class FakeAudioContext implements AudioContextLike {
  state = 'suspended';
  currentTime = 1.0;
  readonly sampleRate = 48000;
  readonly destination: AudioNodeLike = { connect: () => {} };
  readonly oscs: FakeOscNode[] = [];
  readonly gains: FakeGainNode[] = [];
  async resume(): Promise<void> {
    this.state = 'running';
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
    return new FakeBufNode();
  }
  createOscillator(): OscillatorNodeLike {
    const node = new FakeOscNode();
    this.oscs.push(node);
    return node;
  }
  createBiquadFilter(): BiquadFilterNodeLike {
    return new FakeFilterNode();
  }
  createGain(): GainNodeLike {
    const node = new FakeGainNode();
    this.gains.push(node);
    return node;
  }
  createWaveShaper(): WaveShaperNodeLike {
    return new FakeShaperNode();
  }
}

function createAudioHarness() {
  const ctx = new FakeAudioContext();
  let visibility: DocumentVisibilityState = 'visible';
  const listeners = new Set<() => void>();
  const timeouts: Array<{ id: number; fn: () => void; cleared: boolean }> = [];
  let nextId = 1;
  const engine = new AudioEngine({
    createAudioContext: () => ctx,
    getVisibilityState: () => visibility,
    addVisibilityListener: (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    setInterval: () => 999,
    clearInterval: () => {},
    setTimeout: (fn) => {
      const id = nextId++;
      timeouts.push({ id, fn, cleared: false });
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
    setVisibility(next: DocumentVisibilityState) {
      visibility = next;
      for (const cb of listeners) cb();
    },
  };
}

describe('piano_keyboard matchModes', () => {
  it('grades exact_midi, pitch_class (with doubled-octave guard), and pitch_class_with_bass', () => {
    // exact_midi matches enharmonic MIDI equality only.
    assert.equal(
      matchesKeyboardTarget(parseMidiList(['Db4']), parseMidiList(['C#4']), 'exact_midi', 'single_note'),
      true,
    );
    assert.equal(
      matchesKeyboardTarget(parseMidiList(['C3']), parseMidiList(['C4']), 'exact_midi', 'single_note'),
      false,
    );

    // pitch_class is octave-invariant for single_note and rejects doubled-octave bloat in pitch_set.
    assert.equal(
      matchesKeyboardTarget(parseMidiList(['E3']), parseMidiList(['E4']), 'pitch_class', 'single_note'),
      true,
    );
    assert.equal(
      matchesKeyboardTarget(
        parseMidiList(['C3', 'E3', 'G3']),
        parseMidiList(['C4', 'E4', 'G4']),
        'pitch_class',
        'pitch_set',
      ),
      true,
    );
    assert.equal(
      matchesKeyboardTarget(
        parseMidiList(['C3', 'C4', 'E4', 'G4']),
        parseMidiList(['C4', 'E4', 'G4']),
        'pitch_class',
        'pitch_set',
      ),
      false,
    );

    // pitch_class_with_bass requires matching lowest bass pitch class.
    assert.equal(
      matchesKeyboardTarget(
        parseMidiList(['E3', 'G3', 'C4']),
        parseMidiList(['E4', 'G4', 'C5']),
        'pitch_class_with_bass',
        'pitch_set',
      ),
      true,
    );
    assert.equal(
      matchesKeyboardTarget(
        parseMidiList(['C3', 'E3', 'G3']),
        parseMidiList(['E3', 'G3', 'C4']),
        'pitch_class_with_bass',
        'pitch_set',
      ),
      false,
    );
  });
});

describe('piano_keyboard diagnosticTag priority classifier', () => {
  it('classifies all single_note diagnostic branches in priority order', () => {
    const cMaj = (target: string, mode: PianoKeyboardProps['keyContext']['mode'] = 'major') =>
      makeProps({
        selectionMode: 'single_note',
        matchMode: 'exact_midi',
        keyContext: { tonic: 'C', mode },
        targetNotes: [target],
        backingContext: { type: 'drone', tonicNote: 'C3', includeFifth: false, durationSec: 1.2 },
      });

    assert.equal(classifyKeyboardFailure([], parseMidiList(['C4']), cMaj('C4')), 'keyboard_no_selection');
    assert.equal(
      classifyKeyboardFailure(parseMidiList(['C3']), parseMidiList(['C4']), cMaj('C4')),
      'keyboard_octave_mismatch',
    );
    assert.equal(
      classifyKeyboardFailure(parseMidiList(['G4']), parseMidiList(['C4']), cMaj('C4')),
      'mistakes_fifth_for_tonic',
    );
    assert.equal(
      classifyKeyboardFailure(parseMidiList(['F4']), parseMidiList(['G4']), cMaj('G4')),
      'mistakes_fourth_for_fifth',
    );
    assert.equal(
      classifyKeyboardFailure(parseMidiList(['Eb4']), parseMidiList(['E4']), cMaj('E4')),
      'confuses_major_and_minor_third',
    );
    assert.equal(
      classifyKeyboardFailure(parseMidiList(['Bb4']), parseMidiList(['B4']), cMaj('B4')),
      'confuses_leading_tone_and_flat_seventh',
    );
    assert.equal(
      classifyKeyboardFailure(parseMidiList(['Ab4']), parseMidiList(['A4']), cMaj('A4', 'dorian')),
      'confuses_dorian_with_natural_minor',
    );
    assert.equal(
      classifyKeyboardFailure(parseMidiList(['B4']), parseMidiList(['Bb4']), cMaj('Bb4', 'mixolydian')),
      'confuses_mixolydian_with_major',
    );
    assert.equal(
      classifyKeyboardFailure(parseMidiList(['C#4']), parseMidiList(['C4']), cMaj('C4')),
      'keyboard_off_by_one_semitone',
    );
    assert.equal(
      classifyKeyboardFailure(parseMidiList(['A4']), parseMidiList(['C4']), cMaj('C4')),
      'confuses_pitch_height_with_degree',
    );
  });

  it('classifies all pitch_set diagnostic branches in priority order', () => {
    // 0. Empty selection.
    assert.equal(
      classifyKeyboardFailure([], parseMidiList(['C4', 'E4', 'G4']), makeProps({})),
      'keyboard_no_selection',
    );

    // 1. Bass mud / LIL violation.
    assert.equal(
      classifyKeyboardFailure(
        parseMidiList(['C3', 'D3', 'E3']),
        parseMidiList(['C4', 'D4', 'E4']),
        makeProps({ targetNotes: ['C4', 'D4', 'E4'] }),
      ),
      'stacks_chord_in_bass_mud',
    );

    // 2. Jumps to root position vs previousVoicing.
    assert.equal(
      classifyKeyboardFailure(
        parseMidiList(['F3', 'A3', 'C4']),
        parseMidiList(['C4', 'F4', 'A4']),
        makeProps({
          targetNotes: ['C4', 'F4', 'A4'],
          previousVoicing: ['C4', 'E4', 'G4'],
        }),
      ),
      'jumps_to_root_position',
    );

    // 3. Wrong lowest bass note.
    assert.equal(
      classifyKeyboardFailure(
        parseMidiList(['C3', 'E3', 'G3']),
        parseMidiList(['E3', 'G3', 'C4']),
        makeProps({ matchMode: 'pitch_class_with_bass', targetNotes: ['E3', 'G3', 'C4'] }),
      ),
      'mistakes_bass_note_for_chord_root',
    );

    // 4. Exact-midi octave mismatch (no mud, no previousVoicing jump).
    assert.equal(
      classifyKeyboardFailure(
        parseMidiList(['C3', 'E3', 'G3']),
        parseMidiList(['C4', 'E4', 'G4']),
        makeProps({ targetNotes: ['C4', 'E4', 'G4'] }),
      ),
      'keyboard_octave_mismatch',
    );

    // 5. Overcrowded extension / doubled octave bloat.
    assert.equal(
      classifyKeyboardFailure(
        parseMidiList(['C3', 'C4', 'E4', 'G4']),
        parseMidiList(['C4', 'E4', 'G4']),
        makeProps({ targetNotes: ['C4', 'E4', 'G4'] }),
      ),
      'overcrowds_extension_voicing',
    );

    // 6. add9 vs sus2.
    assert.equal(
      classifyKeyboardFailure(
        parseMidiList(['C4', 'D4', 'G4']),
        parseMidiList(['C4', 'D4', 'E4', 'G4']),
        makeProps({ targetNotes: ['C4', 'D4', 'E4', 'G4'] }),
      ),
      'confuses_add9_with_sus2',
    );

    // 7. sus2 vs sus4.
    assert.equal(
      classifyKeyboardFailure(
        parseMidiList(['C4', 'F4', 'G4']),
        parseMidiList(['C4', 'D4', 'G4']),
        makeProps({ targetNotes: ['C4', 'D4', 'G4'] }),
      ),
      'confuses_sus2_and_sus4',
    );

    // 8. sus vs major/minor.
    assert.equal(
      classifyKeyboardFailure(
        parseMidiList(['C4', 'E4', 'G4']),
        parseMidiList(['C4', 'F4', 'G4']),
        makeProps({ targetNotes: ['C4', 'F4', 'G4'] }),
      ),
      'confuses_sus_with_minor_or_major',
    );

    // 9. major vs minor triad.
    assert.equal(
      classifyKeyboardFailure(
        parseMidiList(['C4', 'Eb4', 'G4']),
        parseMidiList(['C4', 'E4', 'G4']),
        makeProps({ targetNotes: ['C4', 'E4', 'G4'] }),
      ),
      'confuses_major_and_minor_triad',
    );

    // 10. maj7 vs dom7.
    assert.equal(
      classifyKeyboardFailure(
        parseMidiList(['C4', 'E4', 'G4', 'Bb4']),
        parseMidiList(['C4', 'E4', 'G4', 'B4']),
        makeProps({ targetNotes: ['C4', 'E4', 'G4', 'B4'] }),
      ),
      'confuses_maj7_with_dom7',
    );

    // 11. White-key shape bias (chord) vs treats_white_keys_as_only_key (arpeggio/scale).
    assert.equal(
      classifyKeyboardFailure(
        parseMidiList(['D4', 'F4', 'A4']),
        parseMidiList(['D4', 'F#4', 'A4']),
        makeProps({
          keyContext: { tonic: 'D', mode: 'major' },
          targetNotes: ['D4', 'F#4', 'A4'],
          playbackStyle: 'arpeggio_then_block',
        }),
      ),
      'confuses_major_and_minor_triad',
    );
    assert.equal(
      classifyKeyboardFailure(
        parseMidiList(['C4', 'D4', 'E4']),
        parseMidiList(['Eb3', 'Ab3', 'Bb3']),
        makeProps({
          keyContext: { tonic: 'Eb', mode: 'major' },
          targetNotes: ['Eb3', 'Ab3', 'Bb3'],
          playbackStyle: 'block',
        }),
      ),
      'white_key_shape_bias',
    );
    assert.equal(
      classifyKeyboardFailure(
        parseMidiList(['C4', 'D4', 'E4']),
        parseMidiList(['Eb3', 'Ab3', 'Bb3']),
        makeProps({
          keyContext: { tonic: 'Eb', mode: 'major' },
          targetNotes: ['Eb3', 'Ab3', 'Bb3'],
          playbackStyle: 'arpeggio',
        }),
      ),
      'treats_white_keys_as_only_key',
    );

    // 12. Dorian & Mixolydian scale swaps.
    assert.equal(
      classifyKeyboardFailure(
        parseMidiList(['D3', 'E3', 'F3', 'G3', 'A3', 'Bb3', 'C4']),
        parseMidiList(['D3', 'E3', 'F3', 'G3', 'A3', 'B3', 'C4']),
        makeProps({
          keyContext: { tonic: 'D', mode: 'dorian' },
          targetNotes: ['D3', 'E3', 'F3', 'G3', 'A3', 'B3', 'C4'],
          playbackStyle: 'arpeggio',
        }),
      ),
      'confuses_dorian_with_natural_minor',
    );
    assert.equal(
      classifyKeyboardFailure(
        parseMidiList(['C3', 'D3', 'E3', 'F3', 'G3', 'A3', 'B3']),
        parseMidiList(['C3', 'D3', 'E3', 'F3', 'G3', 'A3', 'Bb3']),
        makeProps({
          keyContext: { tonic: 'C', mode: 'mixolydian' },
          targetNotes: ['C3', 'D3', 'E3', 'F3', 'G3', 'A3', 'Bb3'],
          playbackStyle: 'arpeggio',
        }),
      ),
      'confuses_mixolydian_with_major',
    );

    // 13. Catch-all mismatch.
    assert.equal(
      classifyKeyboardFailure(
        parseMidiList(['C#4', 'F#4']),
        parseMidiList(['D4', 'G4', 'B4']),
        makeProps({ targetNotes: ['D4', 'G4', 'B4'], playbackStyle: 'arpeggio' }),
      ),
      'keyboard_pitch_set_mismatch',
    );
  });
});

describe('piano_keyboard state machine, lockedNotes, clear, maxSelected, and 3-try reveal', () => {
  it('enforces lockedNotes immutability, clear preservation, maxSelected cap warning, and 3-try reveal', () => {
    const props = makeProps({
      lockedNotes: ['C4', 'G4'],
      targetNotes: ['C4', 'E4', 'G4'],
      maxSelected: 3,
    });
    let state = createKeyboardState(props);
    assert.deepEqual(getActiveMidi(state, props), parseMidiList(['C4', 'G4']));

    // Locked key cannot be toggled off.
    const lockedRes = toggleKeyboardKey(state, parseMidiList(['C4'])[0]!, props);
    assert.equal(lockedRes.action, 'locked');

    // Add wrong note F4 -> reaches maxSelected (3).
    state = toggleKeyboardKey(state, parseMidiList(['F4'])[0]!, props).nextState;
    assert.deepEqual(getActiveMidi(state, props), parseMidiList(['C4', 'F4', 'G4']));

    // Adding a 4th note triggers amber cap warning without mutating selection.
    const capRes = toggleKeyboardKey(state, parseMidiList(['E4'])[0]!, props);
    assert.equal(capRes.action, 'cap_hit');
    assert.equal(capRes.nextState.capWarning, true);
    assert.deepEqual(getActiveMidi(capRes.nextState, props), parseMidiList(['C4', 'F4', 'G4']));

    // Clear preserves lockedNotes.
    state = clearKeyboardSelection(capRes.nextState);
    assert.deepEqual(getActiveMidi(state, props), parseMidiList(['C4', 'G4']));

    // Try 1: wrong sus4 -> no missingMidi spoiler yet.
    state = toggleKeyboardKey(state, parseMidiList(['F4'])[0]!, props).nextState;
    state = submitKeyboardAttempt(state, props);
    assert.equal(state.phase, 'retry');
    assert.equal(state.attempts, 1);
    assert.equal(state.lastDiagnosticTag, 'confuses_sus_with_minor_or_major');
    assert.deepEqual(state.missingMidi, []);

    // Try 2: reveals dashed missingMidi outline for E4.
    state = submitKeyboardAttempt(state, props);
    assert.equal(state.phase, 'retry');
    assert.equal(state.attempts, 2);
    assert.deepEqual(state.missingMidi, parseMidiList(['E4']));

    // Try 3: reveals canonical answer and emits failed BlockResult.
    state = submitKeyboardAttempt(state, props);
    assert.equal(state.phase, 'revealed');
    assert.equal(state.attempts, 3);
    assert.deepEqual(state.matchedMidi, parseMidiList(['C4', 'G4']));
    assert.deepEqual(state.missingMidi, parseMidiList(['E4']));
    assert.deepEqual(keyboardToBlockResult(state), {
      passed: false,
      attempts: 3,
      diagnosticTag: 'confuses_sus_with_minor_or_major',
    });
  });
});

describe('piano_keyboard compiler sanity checks', () => {
  it('accepts valid voice-leading and single-note drone steps with zero warnings', () => {
    const lesson = {
      id: 'kb-valid',
      title: 'valid kb',
      summary: 'valid kb.',
      estimatedMinutes: 4,
      teaches: ['test-concept'],
      uses: [],
      steps: [
        {
          id: 'kb-v1',
          blockType: 'piano_keyboard',
          judge: ['pitch'],
          props: {
            prompt: 'hear the major third over c.',
            keyContext: { tonic: 'C', mode: 'major' },
            range: '1oct',
            baseOctave: 4,
            selectionMode: 'single_note',
            matchMode: 'pitch_class',
            targetNotes: ['E4'],
            backingContext: { type: 'drone', tonicNote: 'C3', includeFifth: false, durationSec: 1.2 },
            explanation: 'e is the major third above c.',
          },
        },
        {
          id: 'kb-v2',
          blockType: 'piano_keyboard',
          judge: ['pitch'],
          props: {
            prompt: 'move to f major smoothly.',
            keyContext: { tonic: 'C', mode: 'major' },
            range: '2oct_stacked',
            baseOctave: 3,
            selectionMode: 'pitch_set',
            matchMode: 'exact_midi',
            previousVoicing: ['C4', 'E4', 'G4'],
            playPreviousThenMine: true,
            lockedBassNote: 'F2',
            targetNotes: ['C4', 'F4', 'A4'],
            explanation: 'keep c4 glued and step e4 to f4 and g4 to a4.',
          },
        },
      ],
    };

    withTempYaml('lh-kb-valid-', 'kb-valid.yaml', lesson, (filePath) => {
      const result = checkCurriculumFile(filePath);
      assert.equal(result.ok, true, result.ok ? '' : result.errors.join('\n'));
      assert.equal(result.warnings.length, 0);
    });
  });

  it('rejects out-of-window notes, duplicate MIDI, cold single_note, pre-solved starters, ambiguous previousVoicing, and transposed visual landmarks', () => {
    const badLesson = {
      id: 'kb-bad',
      title: 'bad kb',
      summary: 'bad kb.',
      estimatedMinutes: 4,
      teaches: ['test-concept'],
      uses: [],
      steps: [
        {
          id: 'kb-b1',
          blockType: 'piano_keyboard',
          judge: ['pitch'],
          props: {
            prompt: 'cold single note.',
            keyContext: { tonic: 'C', mode: 'major' },
            range: '1oct',
            baseOctave: 4,
            selectionMode: 'single_note',
            matchMode: 'pitch_class',
            targetNotes: ['G3'], // outside C4..B4
            backingContext: { type: 'none' }, // cold ear probe
            explanation: 'bad.',
          },
        },
        {
          id: 'kb-b2',
          blockType: 'piano_keyboard',
          judge: ['pitch'],
          props: {
            prompt: 'pre-solved and non-minimal.',
            keyContext: { tonic: 'C', mode: 'major' },
            range: '2oct_stacked',
            baseOctave: 3,
            selectionMode: 'pitch_set',
            matchMode: 'exact_midi',
            previousVoicing: ['C4', 'E4', 'G4'],
            starterNotes: ['F3', 'A3', 'C4'], // already satisfies targetNotes!
            targetNotes: ['F3', 'A3', 'C4'], // NOT minimal vs C4-F4-A4 (3 st)!
            explanation: 'bad.',
          },
        },
      ],
    };

    withTempYaml('lh-kb-bad-', 'kb-bad.yaml', badLesson, (filePath) => {
      const result = checkCurriculumFile(filePath);
      assert.equal(result.ok, false);
      const joined = result.errors.join('\n');
      assert.ok(joined.includes('outside visible keyboard window'));
      assert.ok(joined.includes('requires backingContext.type !== "none"'));
      assert.ok(joined.includes('already satisfies targetNotes'));
      assert.ok(joined.includes('not uniquely minimal'));
    });

    const badPool = {
      conceptId: 'kb-bad-pool',
      items: [
        {
          id: 'kb-bp1',
          blockType: 'piano_keyboard',
          judge: ['pitch'],
          variation: {
            keys: ['D', 'E'],
          },
          props: {
            prompt: 'tap eb tentpoles.',
            keyContext: { tonic: 'Eb', mode: 'major' },
            range: '2oct_stacked',
            baseOctave: 3,
            selectionMode: 'pitch_set',
            matchMode: 'pitch_class',
            playbackStyle: 'arpeggio',
            targetNotes: ['Eb3', 'Ab3', 'Bb3'],
            allowPlayTarget: false,
            visualLandmarkDrill: true,
            explanation: 'visual tentpoles.',
          },
        },
      ],
    };

    withTempYaml('lh-kb-pool-', 'kb-bad-pool.yaml', badPool, (filePath) => {
      const result = checkCurriculumFile(filePath);
      assert.equal(result.ok, false);
      assert.ok(
        result.errors.some((e) => e.includes('visualLandmarkDrill')),
        result.errors.join('\n'),
      );
    });
  });
});

describe('applyReviewVariation for piano_keyboard', () => {
  it('transposes functional items, rotates timbre, and blocks transposition on visualLandmarkDrill', () => {
    const transposable: CompiledReviewPoolItem = {
      id: 'kb-var-1',
      blockType: 'piano_keyboard',
      judge: ['pitch'],
      contentHash: 'a'.repeat(64),
      variation: {
        keys: ['D'],
        keysVoices: ['pluck'],
        bpm: [96, 96],
        swing: [0.25, 0.25],
      },
      props: makeProps({
        keyContext: { tonic: 'C', mode: 'major' },
        selectionMode: 'single_note',
        matchMode: 'pitch_class',
        targetNotes: ['E4'],
        keysVoice: 'epiano',
        backingContext: {
          type: 'groove',
          bpm: 100,
          swing: 0,
          bars: 1,
          kit: '808',
          events: [{ voice: 'bass', step: 0, notes: ['C3'], durationSteps: 4, velocity: 'x', strumMs: 0 }],
        },
      }),
    };

    const varied = applyReviewVariation(transposable, () => 0.1);
    assert.equal(varied.blockType, 'piano_keyboard');
    if (varied.blockType === 'piano_keyboard') {
      assert.equal(varied.props.keyContext.tonic, 'D');
      assert.deepEqual(varied.props.targetNotes, ['F#4']);
      assert.equal(varied.props.keysVoice, 'pluck');
      assert.equal(varied.props.backingContext.type, 'groove');
      if (varied.props.backingContext.type === 'groove') {
        assert.equal(varied.props.backingContext.bpm, 96);
        assert.equal(varied.props.backingContext.swing, 0.25);
        assert.deepEqual(varied.props.backingContext.events[0]?.notes, ['D3']);
      }
    }

    const landmark: CompiledReviewPoolItem = {
      id: 'kb-var-landmark',
      blockType: 'piano_keyboard',
      judge: ['pitch'],
      contentHash: 'b'.repeat(64),
      variation: {
        keys: ['G'],
        keysVoices: ['organ'],
      },
      props: makeProps({
        keyContext: { tonic: 'Eb', mode: 'major' },
        targetNotes: ['Eb3', 'Ab3', 'Bb3'],
        allowPlayTarget: false,
        visualLandmarkDrill: true,
      }),
    };
    const landmarkOut = applyReviewVariation(landmark, () => 0.2);
    assert.equal(landmarkOut.blockType, 'piano_keyboard');
    if (landmarkOut.blockType === 'piano_keyboard') {
      assert.equal(landmarkOut.props.keyContext.tonic, 'Eb');
      assert.deepEqual(landmarkOut.props.targetNotes, ['Eb3', 'Ab3', 'Bb3']);
      assert.equal(landmarkOut.props.keysVoice, 'organ');
    }
  });
});

describe('AudioEngine keyboard choreography', () => {
  it('supports one-shot key taps, persistent drone preservation on matching drone, stop on cadence, and visibility hidden silence', async () => {
    const h = createAudioHarness();

    const tapWin = await h.engine.triggerPitchedNote({ midi: 60, keysVoice: 'epiano' });
    assert.ok(tapWin);
    assert.equal(tapWin.midi, 60);
    assert.ok(h.engine.getCurrentTime() !== null);

    assert.equal(await h.engine.startPersistentDrone({ tonicMidi: 48, includeFifth: true }), true);
    assert.equal(h.engine.getDiagnostics().isPlaying, true);
    const droneOscsBefore = h.ctx.oscs.length;

    // Matching drone backing keeps persistent drone running (no duplicate pad triggered).
    const windows: Array<{ midi: number; startTime: number; endTime: number }> = [];
    const okSeq = await h.engine.playKeyboardSequence({
      notes: [64],
      selectionMode: 'single_note',
      playbackStyle: 'arpeggio',
      keysVoice: 'epiano',
      backingContext: { type: 'drone', tonicNote: 'C3', includeFifth: true, durationSec: 1.2 },
      onNoteWindowsScheduled: (w) => windows.push(...w),
    });
    assert.equal(okSeq, true);
    assert.equal(windows.length, 1);
    assert.equal(windows[0]?.midi, 64);
    assert.equal(h.ctx.oscs.length - droneOscsBefore, 3); // only 1 keys voice (3 oscs), no extra pad

    // Cadence backing stops the persistent drone.
    let droneStopped = false;
    assert.equal(
      await h.engine.startPersistentDrone({
        tonicMidi: 48,
        onStop: () => {
          droneStopped = true;
        },
      }),
      true,
    );
    await h.engine.playKeyboardSequence({
      notes: [60, 64, 67],
      selectionMode: 'pitch_set',
      playbackStyle: 'arpeggio_then_block',
      keysVoice: 'epiano',
      backingContext: { type: 'cadence', chords: [['C4', 'E4', 'G4'], ['G3', 'B3', 'D4']], introSec: 1.6 },
    });
    assert.equal(droneStopped, true);

    // visibilitychange hidden silences everything immediately.
    h.setVisibility('hidden');
    assert.equal(h.engine.getDiagnostics().isPlaying, false);
    assert.equal(h.engine.getVoiceBank().getPitchedVoiceBank().getActiveVoiceCount(), 0);
  });
});
