import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { stringify as stringifyYaml } from 'yaml';
import { checkCurriculumFile } from '../../scripts/compile-curriculum.ts';
import type { CompiledReviewPoolItem } from '../../src/contract/index.ts';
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

describe('pitched curriculum compiler sanity checks', () => {
  it('accepts valid pitched callout, multiple_choice with keyboardPreview, and audio_ab_compare', () => {
    const lesson = {
      id: 'valid-pitched-lesson',
      title: 'valid pitched',
      summary: 'checks valid pitched steps.',
      estimatedMinutes: 4,
      teaches: ['test-concept'],
      uses: [],
      steps: [
        {
          id: 'vp-callout',
          blockType: 'markdown_callout',
          props: {
            title: 'triad',
            body: 'hear a triad.',
            keyboardPreview: {
              range: '1oct',
              baseOctave: 4,
              keyContext: { tonic: 'C', mode: 'major' },
              highlightedNotes: ['C4', 'E4', 'G4'],
            },
            audioPreview: {
              kind: 'pitched',
              keyContext: { tonic: 'C', mode: 'major' },
              contextIntro: { type: 'drone', tonicNote: 'C3', durationSec: 1.2 },
              events: [{ voice: 'keys', step: 0, notes: ['C4', 'E4', 'G4'], durationSteps: 8 }],
            },
          },
        },
        {
          id: 'vp-mc',
          blockType: 'multiple_choice',
          props: {
            prompt: 'compared to bar 1, how does bar 2 shift?',
            audio: {
              kind: 'pitched',
              bars: 2,
              keyContext: { tonic: 'D', mode: 'minor' },
              events: [{ voice: 'keys', step: 0, notes: ['D4', 'F4', 'A4'], durationSteps: 8 }],
              bar2Events: [{ voice: 'keys', step: 0, notes: ['D4', 'F4', 'Bb4'], durationSteps: 8 }],
            },
            options: [
              { id: 'opt-a', label: 'raises top note' },
              { id: 'opt-b', label: 'lowers top note', diagnosticTag: 'wrong_dir' },
            ],
            correctOptionId: 'opt-a',
            explanation: 'bar 2 moves a4 to bb4.',
          },
        },
        {
          id: 'vp-ab',
          blockType: 'audio_ab_compare',
          props: {
            prompt: 'which clip plays minor?',
            focusTag: 'chord_quality',
            clipA: {
              label: 'clip a',
              audio: {
                kind: 'pitched',
                events: [{ voice: 'keys', step: 0, notes: ['C4', 'E4', 'G4'], durationSteps: 8 }],
              },
            },
            clipB: {
              label: 'clip b',
              audio: {
                kind: 'pitched',
                events: [{ voice: 'keys', step: 0, notes: ['C4', 'Eb4', 'G4'], durationSteps: 8 }],
              },
            },
            correctChoice: 'B',
            explanation: 'clip b uses eb4.',
          },
        },
      ],
    };

    withTempYaml('lh-valid-pitched-', 'valid-pitched-lesson.yaml', lesson, (filePath) => {
      const result = checkCurriculumFile(filePath);
      assert.equal(result.ok, true, result.ok ? '' : result.errors.join('\n'));
      assert.equal(result.warnings.length, 0);
    });
  });

  it('rejects out-of-register voices, mono chords, step overflow, drone bounds, and bad keyboardPreview window', () => {
    const lesson = {
      id: 'bad-bounds',
      title: 'bad bounds',
      summary: 'bad bounds.',
      estimatedMinutes: 4,
      teaches: ['test-concept'],
      uses: [],
      steps: [
        {
          id: 'bb-1',
          blockType: 'markdown_callout',
          props: {
            body: 'bad pitched.',
            keyboardPreview: {
              range: '1oct',
              baseOctave: 4,
              highlightedNotes: ['G3'], // outside C4..B4
            },
            audioPreview: {
              kind: 'pitched',
              bars: 1,
              contextIntro: { type: 'drone', tonicNote: 'C2', durationSec: 1.2 }, // outside C3..B3
              events: [
                { voice: 'bass', step: 0, notes: ['E2', 'G2'] }, // mono voice with 2 notes
                { voice: 'lead', step: 20, notes: ['C3'] }, // step >= 16 and out of lead register
                { voice: 'keys', step: 0, notes: ['C2'] }, // out of keys register
              ],
            },
          },
        },
      ],
    };

    withTempYaml('lh-bad-bounds-', 'bad-bounds.yaml', lesson, (filePath) => {
      const result = checkCurriculumFile(filePath);
      assert.equal(result.ok, false);
      const joined = result.errors.join('\n');
      assert.ok(joined.includes('outside visible keyboard window'));
      assert.ok(joined.includes('drone tonicNote'));
      assert.ok(joined.includes('mono voice "bass"'));
      assert.ok(joined.includes('step 20 is out of bounds'));
      assert.ok(joined.includes('outside "lead" register bounds'));
      assert.ok(joined.includes('outside "keys" register bounds'));
    });
  });

  it('enforces Plomp-Levelt LILs and bass-chord clearance, allowing register_mud demos', () => {
    const badLil = {
      id: 'bad-lil',
      title: 'bad lil',
      summary: 'bad lil.',
      estimatedMinutes: 4,
      teaches: ['test-concept'],
      uses: [],
      steps: [
        {
          id: 'bl-1',
          blockType: 'markdown_callout',
          props: {
            body: 'muddy.',
            audioPreview: {
              kind: 'pitched',
              events: [
                { voice: 'bass', step: 0, notes: ['G3'], durationSteps: 4 },
                { voice: 'keys', step: 0, notes: ['C3', 'E3', 'G3'], durationSteps: 4 }, // bass > chord (< 7 st)
              ],
            },
          },
        },
      ],
    };

    withTempYaml('lh-bad-lil-', 'bad-lil.yaml', badLil, (filePath) => {
      const result = checkCurriculumFile(filePath);
      assert.equal(result.ok, false);
      assert.ok(result.errors.some((e) => e.includes('below lowest chord tone')));
    });

    const mudCompare = {
      id: 'mud-compare',
      title: 'mud compare',
      summary: 'mud compare.',
      estimatedMinutes: 4,
      teaches: ['test-concept'],
      uses: [],
      steps: [
        {
          id: 'mc-mud',
          blockType: 'audio_ab_compare',
          props: {
            prompt: 'which clip sounds clearer?',
            focusTag: 'register_mud',
            clipA: {
              label: 'clip a',
              audio: {
                kind: 'pitched',
                events: [{ voice: 'keys', step: 0, notes: ['C3', 'C#3', 'E3'], durationSteps: 8 }],
              },
            },
            clipB: {
              label: 'clip b',
              audio: {
                kind: 'pitched',
                events: [{ voice: 'keys', step: 0, notes: ['C4', 'E4', 'G4'], durationSteps: 8 }],
              },
            },
            correctChoice: 'B',
            explanation: 'clip b avoids low close clusters.',
          },
        },
      ],
    };

    withTempYaml('lh-mud-ok-', 'mud-compare.yaml', mudCompare, (filePath) => {
      const result = checkCurriculumFile(filePath);
      assert.equal(result.ok, true, result.ok ? '' : result.errors.join('\n'));
    });
  });

  it('rejects verbal key-coordinate MC options while allowing musical labels', () => {
    const lesson = {
      id: 'verbal-key',
      title: 'verbal key',
      summary: 'verbal key.',
      estimatedMinutes: 4,
      teaches: ['test-concept'],
      uses: [],
      steps: [
        {
          id: 'vk-1',
          blockType: 'multiple_choice',
          props: {
            prompt: 'which key is the tonic?',
            options: [
              { id: 'opt-a', label: '3rd black key' },
              { id: 'opt-b', label: 'key 6', diagnosticTag: 'wrong' },
              { id: 'opt-c', label: 'major 3rd', diagnosticTag: 'wrong_2' },
            ],
            correctOptionId: 'opt-a',
            explanation: 'avoid verbal coordinates.',
          },
        },
      ],
    };

    withTempYaml('lh-verbal-key-', 'verbal-key.yaml', lesson, (filePath) => {
      const result = checkCurriculumFile(filePath);
      assert.equal(result.ok, false);
      assert.equal(
        result.errors.filter((e) => e.includes('verbal key coordinates')).length,
        2,
      );
    });
  });

  it('checks pitched A/B contrast, comparative MC warning, and pool transposition bounds', () => {
    const badAb = {
      id: 'bad-ab',
      title: 'bad ab',
      summary: 'bad ab.',
      estimatedMinutes: 4,
      teaches: ['test-concept'],
      uses: [],
      steps: [
        {
          id: 'ab-same-bass',
          blockType: 'audio_ab_compare',
          props: {
            prompt: 'which uses an inversion?',
            focusTag: 'inversion',
            clipA: {
              label: 'clip a',
              audio: {
                kind: 'pitched',
                events: [{ voice: 'keys', step: 0, notes: ['C4', 'E4', 'G4'] }],
              },
            },
            clipB: {
              label: 'clip b',
              audio: {
                kind: 'pitched',
                events: [{ voice: 'keys', step: 0, notes: ['C4', 'E4', 'A4'] }],
              },
            },
            correctChoice: 'B',
            explanation: 'same bass note c4.',
          },
        },
        {
          id: 'mc-comp-1bar',
          blockType: 'multiple_choice',
          props: {
            prompt: 'is this brighter than the tonic?',
            audio: {
              kind: 'pitched',
              bars: 1,
              events: [{ voice: 'keys', step: 0, notes: ['E4'] }],
            },
            options: [
              { id: 'opt-a', label: 'major third' },
              { id: 'opt-b', label: 'fifth', diagnosticTag: 'wrong' },
            ],
            correctOptionId: 'opt-a',
            explanation: 'test.',
          },
        },
      ],
    };

    withTempYaml('lh-bad-ab-', 'bad-ab.yaml', badAb, (filePath) => {
      const result = checkCurriculumFile(filePath);
      assert.equal(result.ok, false);
      assert.ok(result.errors.some((e) => e.includes('lowest sounding MIDI pitch')));
      assert.ok(result.warnings.some((w) => w.includes('single-bar pitched clip')));
    });

    const badPool = {
      conceptId: 'test-c',
      items: [
        {
          id: 'tp-1',
          blockType: 'multiple_choice',
          variation: {
            transposeSemitones: [-4, 2],
          },
          props: {
            prompt: 'name this triad.',
            keyboardPreview: {
              range: '1oct',
              baseOctave: 4,
              highlightedNotes: ['C4', 'E4', 'G4'],
            },
            audio: {
              kind: 'pitched',
              events: [{ voice: 'keys', step: 0, notes: ['C4', 'E4', 'G4'] }],
            },
            options: [
              { id: 'opt-a', label: 'major' },
              { id: 'opt-b', label: 'minor', diagnosticTag: 'wrong' },
            ],
            correctOptionId: 'opt-a',
            explanation: 'test.',
          },
        },
      ],
    };

    withTempYaml('lh-bad-pool-', 'test-c.yaml', badPool, (filePath) => {
      const result = checkCurriculumFile(filePath);
      assert.equal(result.ok, false);
      assert.ok(result.errors.some((e) => e.includes('keyboardPreview note')));
    });
  });
});

describe('pitched review-pool variation', () => {
  it('transposes pitched multiple_choice with keyboardPreview and rotates keysVoices/leadVoices', () => {
    const item: CompiledReviewPoolItem = {
      id: 'mc-p-1',
      blockType: 'multiple_choice',
      contentHash: '0'.repeat(64),
      variation: {
        transposeSemitones: [0, 3],
        keysVoices: ['epiano', 'organ'],
        leadVoices: ['square_lead', 'warm_saw'],
      },
      props: {
        prompt: 'name the triad.',
        audio: {
          kind: 'pitched',
          keyContext: { tonic: 'C', mode: 'major' },
          bpm: 100,
          swing: 0,
          bars: 1,
          resolveDownbeat: false,
          kit: '808',
          keysVoice: 'epiano',
          leadVoice: 'square_lead',
          contextIntro: { type: 'drone', tonicNote: 'C3', includeFifth: false, durationSec: 1.2 },
          events: [
            { voice: 'keys', step: 0, notes: ['C4', 'E4', 'G4'], durationSteps: 8, velocity: 'x', strumMs: 0 },
            { voice: 'lead', step: 8, notes: ['G4'], durationSteps: 4, velocity: 'x', strumMs: 0 },
          ],
        },
        keyboardPreview: {
          range: '1oct',
          baseOctave: 4,
          keyContext: { tonic: 'C', mode: 'major' },
          highlightedNotes: ['C4', 'E4', 'G4'],
          tonicHighlight: 'full',
          labelMode: 'note_names',
        },
        options: [
          { id: 'maj', label: 'major' },
          { id: 'min', label: 'minor', diagnosticTag: 'wrong' },
        ],
        correctOptionId: 'maj',
        explanation: 'major triad.',
        shuffleOptions: true,
      },
    };

    const varied = applyReviewVariation(item, () => 0.99);
    assert.equal(varied.blockType, 'multiple_choice');
    const audio = varied.props.audio;
    assert.ok(audio && 'kind' in audio && audio.kind === 'pitched');
    assert.equal(audio.keysVoice, 'organ');
    assert.equal(audio.leadVoice, 'warm_saw');
    // +3 semitones: C4 -> Eb4 or D#4, C3 -> Eb3 or D#3
    assert.equal(audio.contextIntro?.type, 'drone');
    if (audio.contextIntro?.type === 'drone') {
      assert.equal(audio.contextIntro.tonicNote, 'D#3');
    }
    assert.deepEqual(varied.props.keyboardPreview?.highlightedNotes, ['D#4', 'G4', 'A#4']);
  });

  it('transposes both pitched audio_ab_compare clips identically and skips LIL-violating offsets', () => {
    const item: CompiledReviewPoolItem = {
      id: 'ab-p-1',
      blockType: 'audio_ab_compare',
      contentHash: '0'.repeat(64),
      variation: {
        transposeSemitones: [-2, 2],
        keysVoices: ['pluck'],
      },
      props: {
        prompt: 'which plays minor?',
        focusTag: 'chord_quality',
        clipA: {
          label: 'clip a',
          audio: {
            kind: 'pitched',
            keyContext: { tonic: 'C', mode: 'major' },
            bpm: 100,
            swing: 0,
            bars: 1,
            resolveDownbeat: false,
            kit: '808',
            keysVoice: 'epiano',
            leadVoice: 'square_lead',
            events: [
              // D3-F3-A3 sits right at m3/M3 boundary: -2 st puts C3-Eb3 (MIDI 48-51, hard LIL fail!)
              { voice: 'keys', step: 0, notes: ['D3', 'F3', 'A3'], durationSteps: 8, velocity: 'x', strumMs: 0 },
            ],
          },
        },
        clipB: {
          label: 'clip b',
          audio: {
            kind: 'pitched',
            keyContext: { tonic: 'C', mode: 'major' },
            bpm: 100,
            swing: 0,
            bars: 1,
            resolveDownbeat: false,
            kit: '808',
            keysVoice: 'epiano',
            leadVoice: 'square_lead',
            events: [
              { voice: 'keys', step: 0, notes: ['D3', 'F#3', 'A3'], durationSteps: 8, velocity: 'x', strumMs: 0 },
            ],
          },
        },
        correctChoice: 'A',
        explanation: 'clip a is minor.',
      },
    };

    // rng=0 picks first valid candidate (cannot be -2 because D3-2 = C3 -> C3-Eb3 fails m3 LIL < 50!)
    const varied = applyReviewVariation(item, () => 0);
    assert.equal(varied.blockType, 'audio_ab_compare');
    const a = varied.props.clipA.audio;
    const b = varied.props.clipB.audio;
    assert.ok('kind' in a && a.kind === 'pitched' && 'kind' in b && b.kind === 'pitched');
    assert.equal(a.keysVoice, 'pluck');
    assert.equal(b.keysVoice, 'pluck');
    // Offset 0 is lowest valid candidate (D3 stays D3; -2 and -1 both drop below D3)
    assert.deepEqual(a.events[0]!.notes, ['D3', 'F3', 'A3']);
    assert.deepEqual(b.events[0]!.notes, ['D3', 'F#3', 'A3']);
  });
});
