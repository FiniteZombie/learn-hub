import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { stringify as stringifyYaml } from 'yaml';
import { compileCurriculum } from '../../scripts/compile-curriculum.ts';

interface FixtureOptions {
  ledger?: unknown;
  course?: unknown;
  lessons?: Record<string, unknown>;
  pools?: Record<string, unknown>;
}

function withTempCurricula(fixture: FixtureOptions, fn: (dir: string) => void): void {
  const dir = mkdtempSync(path.join(tmpdir(), 'learn-hub-curr-'));
  try {
    const ledger = fixture.ledger ?? {
      concepts: ['c-one'],
      lessons: ['l-one'],
      renamed: { concepts: {}, lessons: {} },
      retired: { concepts: [], lessons: [] },
    };
    writeFileSync(path.join(dir, 'ids.ledger.json'), JSON.stringify(ledger, null, 2));

    const course = fixture.course ?? {
      id: 'test-course',
      title: 'test course',
      summary: 'fixture',
      concepts: [{ id: 'c-one', title: 'concept one', summary: 'first concept' }],
      units: [{ id: 'u-one', title: 'unit one', summary: 'first unit', lessonIds: ['l-one'] }],
    };
    const courseDir = path.join(dir, 'test-course');
    mkdirSync(path.join(courseDir, 'lessons'), { recursive: true });
    mkdirSync(path.join(courseDir, 'pools'), { recursive: true });
    writeFileSync(path.join(courseDir, 'course.yaml'), stringifyYaml(course));

    const lessons = fixture.lessons ?? {
      'l-one': {
        id: 'l-one',
        title: 'lesson one',
        summary: 'intro',
        estimatedMinutes: 3,
        teaches: ['c-one'],
        uses: [],
        steps: [
          {
            id: 'step-1',
            blockType: 'multiple_choice',
            props: {
              prompt: 'pick four',
              options: [
                { id: 'opt-a', label: '2' },
                { id: 'opt-b', label: '4' },
              ],
              correctOptionId: 'opt-b',
              explanation: 'four 16th steps per beat.',
            },
          },
        ],
      },
    };
    for (const [name, data] of Object.entries(lessons)) {
      writeFileSync(path.join(courseDir, 'lessons', `${name}.yaml`), stringifyYaml(data));
    }

    const pools = fixture.pools ?? {
      'c-one': {
        conceptId: 'c-one',
        items: [
          {
            id: 'pool-1',
            blockType: 'multiple_choice',
            props: {
              prompt: 'pick four',
              options: [
                { id: 'opt-a', label: '2' },
                { id: 'opt-b', label: '4' },
              ],
              correctOptionId: 'opt-b',
              explanation: 'four steps.',
            },
          },
        ],
      },
    };
    for (const [name, data] of Object.entries(pools)) {
      writeFileSync(path.join(courseDir, 'pools', `${name}.yaml`), stringifyYaml(data));
    }

    fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe('compile-curriculum', () => {
  it('compiles the real curricula/ directory cleanly and deterministically', () => {
    const curriculaDir = path.join(process.cwd(), 'curricula');
    const first = compileCurriculum({ curriculaDir });
    const second = compileCurriculum({ curriculaDir });

    assert.equal(first.ok, true);
    assert.equal(second.ok, true);
    if (!first.ok || !second.ok) return;

    assert.deepEqual(first.bundle, second.bundle);
    assert.equal(first.bundle.courses[0]?.id, 'drum-sequencing');
    const lesson = first.bundle.courses[0]?.lessons['placeholder-loop'];
    assert.ok(lesson);
    for (const step of lesson.steps) {
      assert.match(step.contentHash, /^[a-f0-9]{64}$/);
    }
  });

  it('rejects non-16-step patterns and invalid schema', () => {
    withTempCurricula(
      {
        lessons: {
          'l-one': {
            id: 'l-one',
            title: 'bad pattern',
            summary: 'bad',
            estimatedMinutes: 3,
            teaches: ['c-one'],
            uses: [],
            steps: [
              {
                id: 'step-1',
                blockType: 'markdown_callout',
                props: {
                  body: 'listen',
                  audioPreview: { tracks: { kick: 'X...|X...|X...' } },
                },
              },
            ],
          },
        },
      },
      (dir) => {
        const result = compileCurriculum({ curriculaDir: dir });
        assert.equal(result.ok, false);
        if (result.ok) return;
        assert.ok(result.errors.some((e) => e.includes('16 steps')));
      },
    );
  });

  it('rejects duplicate item IDs across lessons and pools', () => {
    withTempCurricula(
      {
        pools: {
          'c-one': {
            conceptId: 'c-one',
            items: [
              {
                id: 'step-1',
                blockType: 'multiple_choice',
                props: {
                  prompt: 'dup',
                  options: [
                    { id: 'opt-a', label: 'one' },
                    { id: 'opt-b', label: 'two' },
                  ],
                  correctOptionId: 'opt-a',
                  explanation: 'dup id',
                },
              },
            ],
          },
        },
      },
      (dir) => {
        const result = compileCurriculum({ curriculaDir: dir });
        assert.equal(result.ok, false);
        if (result.ok) return;
        assert.ok(result.errors.some((e) => e.includes('duplicate item id "step-1"')));
      },
    );
  });

  it('rejects undeclared uses concepts and cyclic uses/teaches graphs', () => {
    withTempCurricula(
      {
        ledger: {
          concepts: ['c-one', 'c-two'],
          lessons: ['l-one', 'l-two'],
          renamed: { concepts: {}, lessons: {} },
          retired: { concepts: [], lessons: [] },
        },
        course: {
          id: 'test-course',
          title: 'test course',
          summary: 'cycle fixture',
          concepts: [
            { id: 'c-one', title: 'one', summary: 'one' },
            { id: 'c-two', title: 'two', summary: 'two' },
          ],
          units: [
            { id: 'u-one', title: 'unit', summary: 'unit', lessonIds: ['l-one', 'l-two'] },
          ],
        },
        lessons: {
          'l-one': {
            id: 'l-one',
            title: 'lesson one',
            summary: 'one',
            estimatedMinutes: 3,
            teaches: ['c-one'],
            uses: ['c-two'],
            steps: [{ id: 's-1', blockType: 'markdown_callout', props: { body: 'hi' } }],
          },
          'l-two': {
            id: 'l-two',
            title: 'lesson two',
            summary: 'two',
            estimatedMinutes: 3,
            teaches: ['c-two'],
            uses: ['c-one'],
            steps: [{ id: 's-2', blockType: 'markdown_callout', props: { body: 'hi' } }],
          },
        },
        pools: {
          'c-one': {
            conceptId: 'c-one',
            items: [
              {
                id: 'p-1',
                blockType: 'multiple_choice',
                props: {
                  prompt: 'p',
                  options: [
                    { id: 'opt-a', label: 'a' },
                    { id: 'opt-b', label: 'b' },
                  ],
                  correctOptionId: 'opt-a',
                  explanation: 'e',
                },
              },
            ],
          },
          'c-two': {
            conceptId: 'c-two',
            items: [
              {
                id: 'p-2',
                blockType: 'multiple_choice',
                props: {
                  prompt: 'p',
                  options: [
                    { id: 'opt-a', label: 'a' },
                    { id: 'opt-b', label: 'b' },
                  ],
                  correctOptionId: 'opt-a',
                  explanation: 'e',
                },
              },
            ],
          },
        },
      },
      (dir) => {
        const result = compileCurriculum({ curriculaDir: dir });
        assert.equal(result.ok, false);
        if (result.ok) return;
        assert.ok(result.errors.some((e) => e.includes('cycle detected')));
      },
    );

    withTempCurricula(
      {
        lessons: {
          'l-one': {
            id: 'l-one',
            title: 'lesson one',
            summary: 'self cycle',
            estimatedMinutes: 3,
            teaches: ['c-one'],
            uses: ['c-one'],
            steps: [{ id: 's-1', blockType: 'markdown_callout', props: { body: 'hi' } }],
          },
        },
      },
      (dir) => {
        const result = compileCurriculum({ curriculaDir: dir });
        assert.equal(result.ok, false);
        if (result.ok) return;
        assert.ok(result.errors.some((e) => e.includes('both use and teach')));
      },
    );
  });

  it('rejects missing review pools', () => {
    withTempCurricula({ pools: {} }, (dir) => {
      const result = compileCurriculum({ curriculaDir: dir });
      assert.equal(result.ok, false);
      if (result.ok) return;
      assert.ok(result.errors.some((e) => e.includes('missing review pool')));
    });
  });

  it('enforces ids.ledger.json for removed, retired, renamed, and cyclic renames', () => {
    // Missing shipped concept without retired/renamed entry fails.
    withTempCurricula(
      {
        ledger: {
          concepts: ['c-one', 'c-removed'],
          lessons: ['l-one'],
          renamed: { concepts: {}, lessons: {} },
          retired: { concepts: [], lessons: [] },
        },
      },
      (dir) => {
        const result = compileCurriculum({ curriculaDir: dir });
        assert.equal(result.ok, false);
        if (result.ok) return;
        assert.ok(result.errors.some((e) => e.includes('c-removed')));
      },
    );

    // Valid retired + renamed entries pass.
    withTempCurricula(
      {
        ledger: {
          concepts: ['c-one'],
          lessons: ['l-one'],
          renamed: { concepts: { 'c-old': 'c-one' }, lessons: {} },
          retired: { concepts: [], lessons: ['l-old'] },
        },
      },
      (dir) => {
        assert.equal(compileCurriculum({ curriculaDir: dir }).ok, true);
      },
    );

    // Reusing a retired concept ID fails.
    withTempCurricula(
      {
        ledger: {
          concepts: ['c-one'],
          lessons: ['l-one'],
          renamed: { concepts: {}, lessons: {} },
          retired: { concepts: ['c-one'], lessons: [] },
        },
      },
      (dir) => {
        const result = compileCurriculum({ curriculaDir: dir });
        assert.equal(result.ok, false);
        if (result.ok) return;
        assert.ok(result.errors.some((e) => e.includes('retired')));
      },
    );

    // Cyclic renamed map fails.
    withTempCurricula(
      {
        ledger: {
          concepts: ['c-one'],
          lessons: ['l-one'],
          renamed: { concepts: { 'c-a': 'c-b', 'c-b': 'c-a' }, lessons: {} },
          retired: { concepts: [], lessons: [] },
        },
      },
      (dir) => {
        const result = compileCurriculum({ curriculaDir: dir });
        assert.equal(result.ok, false);
        if (result.ok) return;
        assert.ok(result.errors.some((e) => e.includes('renamed.concepts')));
      },
    );
  });

  it('enforces per-block sanity checks and updates contentHash on edits', () => {
    // Invalid correctOptionId.
    withTempCurricula(
      {
        lessons: {
          'l-one': {
            id: 'l-one',
            title: 'bad mc',
            summary: 'bad',
            estimatedMinutes: 3,
            teaches: ['c-one'],
            uses: [],
            steps: [
              {
                id: 'step-1',
                blockType: 'multiple_choice',
                props: {
                  prompt: 'pick',
                  options: [
                    { id: 'opt-a', label: 'one' },
                    { id: 'opt-b', label: 'two' },
                  ],
                  correctOptionId: 'missing',
                  explanation: 'e',
                },
              },
            ],
          },
        },
      },
      (dir) => {
        const result = compileCurriculum({ curriculaDir: dir });
        assert.equal(result.ok, false);
        if (result.ok) return;
        assert.ok(result.errors.some((e) => e.includes('correctOptionId')));
      },
    );

    // Identical A/B clips ignoring | formatting.
    withTempCurricula(
      {
        lessons: {
          'l-one': {
            id: 'l-one',
            title: 'identical ab',
            summary: 'bad',
            estimatedMinutes: 3,
            teaches: ['c-one'],
            uses: [],
            steps: [
              {
                id: 'step-1',
                blockType: 'audio_ab_compare',
                props: {
                  prompt: 'same',
                  clipA: { label: 'a', audio: { tracks: { kick: 'X...|X...|X...|X...' } } },
                  clipB: { label: 'b', audio: { tracks: { kick: 'X...X...X...X...' } } },
                  correctChoice: 'A',
                  explanation: 'e',
                },
              },
            ],
          },
        },
      },
      (dir) => {
        const result = compileCurriculum({ curriculaDir: dir });
        assert.equal(result.ok, false);
        if (result.ok) return;
        assert.ok(result.errors.some((e) => e.includes('identical')));
      },
    );

    // Ghost note focus without a g step in the correct clip.
    withTempCurricula(
      {
        lessons: {
          'l-one': {
            id: 'l-one',
            title: 'missing ghost',
            summary: 'bad',
            estimatedMinutes: 3,
            teaches: ['c-one'],
            uses: [],
            steps: [
              {
                id: 'step-1',
                blockType: 'audio_ab_compare',
                props: {
                  prompt: 'which has a ghost note?',
                  clipA: { label: 'a', audio: { tracks: { snare: '....|X...|..g.|X...' } } },
                  clipB: { label: 'b', audio: { tracks: { snare: '....|X...|..x.|X...' } } },
                  correctChoice: 'B',
                  focusTag: 'ghost_note',
                  explanation: 'e',
                },
              },
            ],
          },
        },
      },
      (dir) => {
        const result = compileCurriculum({ curriculaDir: dir });
        assert.equal(result.ok, false);
        if (result.ok) return;
        assert.ok(result.errors.some((e) => e.includes('ghost ("g")')));
      },
    );

    // Content hash changes when an item changes.
    let hashA = '';
    let hashB = '';
    withTempCurricula({}, (dir) => {
      const res = compileCurriculum({ curriculaDir: dir });
      assert.equal(res.ok, true);
      if (res.ok) {
        hashA = res.bundle.courses[0]?.lessons['l-one']?.steps[0]?.contentHash ?? '';
      }
    });
    withTempCurricula(
      {
        lessons: {
          'l-one': {
            id: 'l-one',
            title: 'lesson one',
            summary: 'intro',
            estimatedMinutes: 3,
            teaches: ['c-one'],
            uses: [],
            steps: [
              {
                id: 'step-1',
                blockType: 'multiple_choice',
                props: {
                  prompt: 'pick four (edited)',
                  options: [
                    { id: 'opt-a', label: '2' },
                    { id: 'opt-b', label: '4' },
                  ],
                  correctOptionId: 'opt-b',
                  explanation: 'four 16th steps per beat.',
                },
              },
            ],
          },
        },
      },
      (dir) => {
        const res = compileCurriculum({ curriculaDir: dir });
        assert.equal(res.ok, true);
        if (res.ok) {
          hashB = res.bundle.courses[0]?.lessons['l-one']?.steps[0]?.contentHash ?? '';
        }
      },
    );
    assert.ok(hashA.length === 64 && hashB.length === 64);
    assert.notEqual(hashA, hashB);
  });
});
