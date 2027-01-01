import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BlockResultSchema, StepSchema } from '../../src/contract/index.ts';
import {
  MAX_ATTEMPTS,
  attemptsRemaining,
  computeAbDiagnosticTag,
  createGradeState,
  selectOption,
  shuffleOptionsList,
  submitChoice,
  toBlockResult,
} from '../../src/blocks/grading.ts';
import {
  parseInlineMarkdown,
  parseMarkdownBlocks,
} from '../../src/blocks/markdown_callout/markdown.ts';
import {
  getVelocityVisualMeta,
  parsePatternTracks,
} from '../../src/blocks/patternModel.ts';
import { PLAYGROUND_FIXTURES } from '../../src/blocks/playground/fixtures.ts';

describe('grading state machine', () => {
  it('passes on first attempt with no diagnostic tag', () => {
    let state = createGradeState<string>();
    state = selectOption(state, 'correct');
    state = submitChoice(state, 'correct', 'ignored_tag');

    assert.equal(state.phase, 'passed');
    assert.equal(state.attempts, 1);
    const result = toBlockResult(state);
    assert.deepEqual(result, { passed: true, attempts: 1 });
    assert.equal(BlockResultSchema.safeParse(result).success, true);
  });

  it('tracks retries, clears selection on wrong try, and passes on second try', () => {
    let state = createGradeState<string>();
    state = selectOption(state, 'wrong-a');
    state = submitChoice(state, 'correct', 'picked_wrong_a');

    assert.equal(state.phase, 'retry');
    assert.equal(state.attempts, 1);
    assert.equal(state.selectedId, null);
    assert.deepEqual(state.wrongIds, ['wrong-a']);
    assert.equal(attemptsRemaining(state), MAX_ATTEMPTS - 1);

    state = selectOption(state, 'correct');
    state = submitChoice(state, 'correct');

    assert.equal(state.phase, 'passed');
    assert.equal(state.attempts, 2);
    assert.deepEqual(toBlockResult(state), { passed: true, attempts: 2 });
  });

  it('reveals the answer after 3 failed attempts and emits diagnosticTag', () => {
    let state = createGradeState<string>();
    state = submitChoice(selectOption(state, 'w1'), 'right', 'tag_1');
    state = submitChoice(selectOption(state, 'w2'), 'right', 'tag_2');
    state = submitChoice(selectOption(state, 'w3'), 'right', 'tag_3');

    assert.equal(state.phase, 'revealed');
    assert.equal(state.attempts, 3);
    assert.equal(attemptsRemaining(state), 0);
    assert.deepEqual(state.wrongIds, ['w1', 'w2', 'w3']);
    const result = toBlockResult(state);
    assert.deepEqual(result, { passed: false, attempts: 3, diagnosticTag: 'tag_3' });
    assert.equal(BlockResultSchema.safeParse(result).success, true);

    // Terminal state ignores subsequent selections and submissions.
    const unchanged = submitChoice(selectOption(state, 'right'), 'right');
    assert.deepEqual(unchanged, state);
  });

  it('ignores submit when no option is selected', () => {
    const state = createGradeState<string>();
    assert.deepEqual(submitChoice(state, 'right'), state);
  });

  it('computes audio A/B diagnostic tags cleanly', () => {
    assert.equal(computeAbDiagnosticTag('ghost_note'), 'missed_ghost_note');
    assert.equal(computeAbDiagnosticTag('swing'), 'missed_swing');
    assert.equal(computeAbDiagnosticTag(undefined), 'ab_mismatch');
  });
});

describe('shuffleOptionsList', () => {
  it('returns a permutation without mutating the source array', () => {
    const original = ['a', 'b', 'c', 'd'];
    const seq = [0.1, 0.7, 0.3];
    let idx = 0;
    const shuffled = shuffleOptionsList(original, () => seq[idx++ % seq.length] ?? 0);

    assert.deepEqual(original, ['a', 'b', 'c', 'd']);
    assert.deepEqual([...shuffled].sort(), [...original].sort());
    assert.notEqual(shuffled, original);
  });

  it('is deterministic for a fixed rng sequence', () => {
    const items = [1, 2, 3, 4, 5];
    const makeRng = () => {
      let seed = 42;
      return () => {
        seed = (seed * 1664525 + 1013904223) % 4294967296;
        return seed / 4294967296;
      };
    };

    const first = shuffleOptionsList(items, makeRng());
    const second = shuffleOptionsList(items, makeRng());
    assert.deepEqual(first, second);
  });
});

describe('lightweight markdown parser', () => {
  it('parses inline bold, italic, and code spans without mutating plain text', () => {
    const nodes = parseInlineMarkdown('keep **kick** *steady* on `beat 1`.');
    assert.deepEqual(nodes, [
      { type: 'text', value: 'keep ' },
      { type: 'bold', value: 'kick' },
      { type: 'text', value: ' ' },
      { type: 'italic', value: 'steady' },
      { type: 'text', value: ' on ' },
      { type: 'code', value: 'beat 1' },
      { type: 'text', value: '.' },
    ]);
  });

  it('parses paragraphs and bullet lists', () => {
    const blocks = parseMarkdownBlocks(
      'first line\nsecond line\n\n- item **one**\n- item `two`\n\nclosing note',
    );
    assert.equal(blocks.length, 3);
    assert.equal(blocks[0]?.type, 'paragraph');
    assert.equal(blocks[1]?.type, 'list');
    if (blocks[1]?.type === 'list') {
      assert.equal(blocks[1].items.length, 2);
      assert.deepEqual(blocks[1].items[0], [
        { type: 'text', value: 'item ' },
        { type: 'bold', value: 'one' },
      ]);
    }
    assert.equal(blocks[2]?.type, 'paragraph');
  });
});

describe('pattern strip model', () => {
  it('orders tracks hat/clap/snare/kick and parses 16 steps without separators', () => {
    const rows = parsePatternTracks({
      kick: 'X...|....|X...|....',
      snare: '....|X...|..g.|X...',
      hat: 'x.x.|x.x.|x.x.|x.x.',
    });

    assert.deepEqual(
      rows.map((r) => r.track),
      ['hat', 'snare', 'kick'],
    );
    for (const row of rows) {
      assert.equal(row.steps.length, 16);
    }
    assert.equal(rows[1]?.steps[10], 'g');
  });

  it('assigns distinct visual size and shape across velocity tokens', () => {
    const accent = getVelocityVisualMeta('X');
    const hit = getVelocityVisualMeta('x');
    const ghost = getVelocityVisualMeta('g');
    const rest = getVelocityVisualMeta('.');

    assert.ok(accent.sizePx > hit.sizePx);
    assert.ok(hit.sizePx > ghost.sizePx);
    assert.ok(ghost.sizePx > rest.sizePx);
    assert.notEqual(accent.borderRadius, hit.borderRadius);
    assert.equal(ghost.backgroundColor, 'transparent');
  });
});

describe('playground fixtures', () => {
  it('every playground fixture validates against StepSchema', () => {
    assert.ok(PLAYGROUND_FIXTURES.length >= 5);
    const seenTypes = new Set<string>();
    for (const fixture of PLAYGROUND_FIXTURES) {
      const parsed = StepSchema.safeParse(fixture.step);
      assert.equal(parsed.success, true, `Fixture ${fixture.id} failed StepSchema validation`);
      seenTypes.add(fixture.step.blockType);
    }
    assert.ok(seenTypes.has('markdown_callout'));
    assert.ok(seenTypes.has('multiple_choice'));
    assert.ok(seenTypes.has('audio_ab_compare'));
    assert.ok(seenTypes.has('piano_keyboard'));
    const ids = new Set(PLAYGROUND_FIXTURES.map((f) => f.id));
    for (const kbId of [
      'kb-ear-degree-1oct',
      'kb-scale-dorian-2oct',
      'kb-voice-leading-2oct',
      'kb-tentpole-visual',
    ]) {
      assert.ok(ids.has(kbId), `Missing playground fixture ${kbId}`);
    }
  });
});
