import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { stringify as stringifyYaml } from 'yaml';
import { checkCurriculumFile, compileCurriculum } from '../../scripts/compile-curriculum.ts';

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

    assert.deepEqual(first.warnings, []);
    assert.deepEqual(second.warnings, []);
    assert.deepEqual(first.bundle, second.bundle);
    const course = first.bundle.courses[0];
    assert.ok(course);
    assert.equal(course.id, 'drum-sequencing');
    const firstLessonId = course.units[0]?.lessonIds[0];
    assert.ok(firstLessonId);
    const lesson = course.lessons[firstLessonId];
    assert.ok(lesson);
    for (const step of lesson.steps) {
      assert.match(step.contentHash, /^[a-f0-9]{64}$/);
    }
  });

  it('compiles u1-hat-subdivisions-s5-mc as a 2-bar 8th-to-16th hat comparison clip', () => {
    const curriculaDir = path.join(process.cwd(), 'curricula');
    const result = compileCurriculum({ curriculaDir });
    assert.equal(result.ok, true);
    if (!result.ok) return;

    const lesson = result.bundle.courses
      .find((c) => c.id === 'drum-sequencing')
      ?.lessons['u1-hat-subdivisions'];
    assert.ok(lesson);

    const step = lesson.steps.find((s) => s.id === 'u1-hat-subdivisions-s5-mc');
    assert.ok(step);
    assert.equal(step.blockType, 'multiple_choice');
    assert.equal(step.hints?.length, 2);
    assert.equal(step.props.correctOptionId, 'sixteenth-hats-double-density');
    assert.equal(step.props.audio?.bpm, 96);
    assert.equal(step.props.audio?.swing, 0);
    assert.equal(step.props.audio?.bars, 2);
    assert.equal(step.props.audio?.kit, '808');
    assert.equal(step.props.audio?.resolveDownbeat, false);
    assert.ok(step.props.audio && !('kind' in step.props.audio));
    assert.deepEqual(step.props.audio.tracks, {
      kick: 'X...|....|X...|....',
      snare: '....|X...|....|X...',
      hat: 'x.x.|x.x.|x.x.|x.x.',
    });
    assert.deepEqual(step.props.audio.bar2Tracks, {
      kick: 'X...|....|X...|....',
      snare: '....|X...|....|X...',
      hat: 'xxxx|xxxx|xxxx|xxxx',
    });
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

  it('skips draft research/blueprint-only course folders while still validating active ones', () => {
    withTempCurricula({}, (dir) => {
      const draftDir = path.join(dir, 'music-theory');
      mkdirSync(path.join(draftDir, 'research'), { recursive: true });
      writeFileSync(path.join(draftDir, 'research', 'notes.md'), '# research\n');
      writeFileSync(path.join(draftDir, 'blueprint.md'), '# blueprint\n');

      const result = compileCurriculum({ curriculaDir: dir });
      assert.equal(result.ok, true);
      if (!result.ok) return;
      assert.deepEqual(
        result.bundle.courses.map((c) => c.id),
        ['test-course'],
      );
    });

    withTempCurricula({}, (dir) => {
      mkdirSync(path.join(dir, 'broken-course', 'lessons'), { recursive: true });
      const result = compileCurriculum({ curriculaDir: dir });
      assert.equal(result.ok, false);
      if (result.ok) return;
      assert.ok(result.errors.some((e) => e.includes('broken-course: missing course.yaml.')));
    });

    withTempCurricula({}, (dir) => {
      mkdirSync(path.join(dir, 'pool-only-course', 'pools'), { recursive: true });
      const result = compileCurriculum({ curriculaDir: dir });
      assert.equal(result.ok, false);
      if (result.ok) return;
      assert.ok(result.errors.some((e) => e.includes('pool-only-course: missing course.yaml.')));
    });

    const onlyDraftDir = mkdtempSync(path.join(tmpdir(), 'learn-hub-draft-only-'));
    try {
      writeFileSync(
        path.join(onlyDraftDir, 'ids.ledger.json'),
        JSON.stringify({
          concepts: [],
          lessons: [],
          renamed: { concepts: {}, lessons: {} },
          retired: { concepts: [], lessons: [] },
        }),
      );
      mkdirSync(path.join(onlyDraftDir, 'music-theory', 'research'), { recursive: true });
      writeFileSync(path.join(onlyDraftDir, 'music-theory', 'blueprint.md'), '# blueprint\n');

      const result = compileCurriculum({ curriculaDir: onlyDraftDir });
      assert.equal(result.ok, false);
    } finally {
      rmSync(onlyDraftDir, { recursive: true, force: true });
    }
  });

  it('validates individual lesson and pool files with checkCurriculumFile and --check-file CLI', () => {
    const scriptPath = path.join(process.cwd(), 'scripts', 'compile-curriculum.ts');
    const lessonsDirReal = path.join(process.cwd(), 'curricula', 'drum-sequencing', 'lessons');
    const poolsDirReal = path.join(process.cwd(), 'curricula', 'drum-sequencing', 'pools');
    const firstLessonFile = readdirSync(lessonsDirReal)
      .filter((name) => name.endsWith('.yaml') || name.endsWith('.yml'))
      .sort()[0];
    const firstPoolFile = readdirSync(poolsDirReal)
      .filter((name) => name.endsWith('.yaml') || name.endsWith('.yml'))
      .sort()[0];
    assert.ok(firstLessonFile, 'expected at least one lesson YAML in curricula/drum-sequencing/lessons');
    assert.ok(firstPoolFile, 'expected at least one pool YAML in curricula/drum-sequencing/pools');

    const realLesson = path.join(lessonsDirReal, firstLessonFile);
    const realPool = path.join(poolsDirReal, firstPoolFile);

    const lessonOk = checkCurriculumFile(realLesson);
    assert.equal(lessonOk.ok, true);
    if (lessonOk.ok) assert.equal(lessonOk.kind, 'lesson');

    const poolOk = checkCurriculumFile(realPool);
    assert.equal(poolOk.ok, true);
    if (poolOk.ok) assert.equal(poolOk.kind, 'pool');

    const cliLesson = spawnSync(process.execPath, [scriptPath, '--check-file', realLesson], {
      encoding: 'utf8',
    });
    assert.equal(cliLesson.status, 0, cliLesson.stderr);

    const cliPool = spawnSync(process.execPath, [scriptPath, `--check-file=${realPool}`], {
      encoding: 'utf8',
    });
    assert.equal(cliPool.status, 0, cliPool.stderr);

    const tempDir = mkdtempSync(path.join(tmpdir(), 'learn-hub-check-file-'));
    try {
      const lessonsDir = path.join(tempDir, 'lessons');
      const poolsDir = path.join(tempDir, 'pools');
      mkdirSync(lessonsDir, { recursive: true });
      mkdirSync(poolsDir, { recursive: true });

      const stemMismatch = path.join(lessonsDir, 'wrong-name.yaml');
      writeFileSync(
        stemMismatch,
        stringifyYaml({
          id: 'actual-id',
          title: 'stem mismatch',
          summary: 's',
          estimatedMinutes: 3,
          teaches: ['c-one'],
          uses: [],
          steps: [{ id: 's-1', blockType: 'markdown_callout', props: { body: 'hi' } }],
        }),
      );
      const mismatchRes = checkCurriculumFile(stemMismatch);
      assert.equal(mismatchRes.ok, false);
      if (!mismatchRes.ok) {
        assert.ok(mismatchRes.errors.some((e) => e.includes('must match filename stem')));
      }

      const badPattern = path.join(lessonsDir, 'bad-pattern.yaml');
      writeFileSync(
        badPattern,
        stringifyYaml({
          id: 'bad-pattern',
          title: 'bad pattern',
          summary: 's',
          estimatedMinutes: 3,
          teaches: ['c-one'],
          uses: [],
          steps: [
            {
              id: 's-1',
              blockType: 'markdown_callout',
              props: { body: 'listen', audioPreview: { tracks: { kick: 'X...|X...' } } },
            },
          ],
        }),
      );
      const badPatternCli = spawnSync(process.execPath, [scriptPath, '--check-file', badPattern], {
        encoding: 'utf8',
      });
      assert.equal(badPatternCli.status, 1);
      assert.match(badPatternCli.stderr, /16 steps/);

      const dupPool = path.join(poolsDir, 'c-one.yaml');
      writeFileSync(
        dupPool,
        stringifyYaml({
          conceptId: 'c-one',
          items: [
            {
              id: 'dup-id',
              blockType: 'multiple_choice',
              props: {
                prompt: 'one',
                options: [
                  { id: 'opt-a', label: 'a' },
                  { id: 'opt-b', label: 'b' },
                ],
                correctOptionId: 'opt-a',
                explanation: 'e',
              },
            },
            {
              id: 'dup-id',
              blockType: 'audio_ab_compare',
              props: {
                prompt: 'two',
                clipA: { label: 'a', audio: { tracks: { snare: '....|X...|..x.|X...' } } },
                clipB: { label: 'b', audio: { tracks: { snare: '....|X...|..x.|X...' } } },
                correctChoice: 'A',
                focusTag: 'ghost_note',
                explanation: 'e',
              },
            },
          ],
        }),
      );
      const dupPoolRes = checkCurriculumFile(dupPool);
      assert.equal(dupPoolRes.ok, false);
      if (!dupPoolRes.ok) {
        assert.ok(dupPoolRes.errors.some((e) => e.includes('duplicate item id "dup-id"')));
        assert.ok(dupPoolRes.errors.some((e) => e.includes('identical')));
        assert.ok(dupPoolRes.errors.some((e) => e.includes('ghost ("g")')));
      }
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('enforces RFC-001 step_sequencer_16 sanity checks', () => {
    // Valid 2-bar step with wrap-around open_hat_choke compiles cleanly.
    withTempCurricula(
      {
        lessons: {
          'l-one': {
            id: 'l-one',
            title: 'valid seq',
            summary: 'ok',
            estimatedMinutes: 4,
            teaches: ['c-one'],
            uses: [],
            steps: [
              {
                id: 'seq-ok',
                blockType: 'step_sequencer_16',
                judge: ['hits', 'velocity'],
                tags: ['open_hat_choke', 'ghost_note'],
                props: {
                  prompt: 'match the turnaround choke.',
                  bpm: 98,
                  swing: 0,
                  bar1Context: {
                    kick: 'X...|....|X...|....',
                    snare: '....|X..g|....|X...',
                    open_hat: '....|....|....|...x',
                    hat: 'x.x.|x.x.|x.x.|x...',
                  },
                  targetTracks: {
                    kick: 'X...|....|X...|....',
                    snare: '....|X..g|....|Xx..',
                    open_hat: '....|....|....|...x',
                    hat: 'x...|x.x.|x.x.|....',
                  },
                  bar2Starter: 'copy_bar1',
                  bar2Label: 'your fill',
                  lockedTracks: ['kick'],
                  initialFocusTrack: 'hat',
                  explanation: 'hat closes the open hat on bar 1 downbeat.',
                },
              },
            ],
          },
        },
      },
      (dir) => {
        const res = compileCurriculum({ curriculaDir: dir });
        assert.equal(res.ok, true, res.ok ? '' : res.errors.join('\n'));
      },
    );

    // Pre-solved, locked conflict, velocity single-tier, extra starter key, missing choke & ghost.
    withTempCurricula(
      {
        lessons: {
          'l-one': {
            id: 'l-one',
            title: 'bad seq',
            summary: 'bad',
            estimatedMinutes: 4,
            teaches: ['c-one'],
            uses: [],
            steps: [
              {
                id: 'seq-bad-1',
                blockType: 'step_sequencer_16',
                judge: ['hits', 'velocity'],
                tags: ['open_hat_choke', 'ghost_note'],
                props: {
                  prompt: 'broken seq.',
                  bpm: 100,
                  swing: 0,
                  targetTracks: {
                    kick: 'x...|....|x...|....',
                    snare: '....|x...|....|x...',
                  },
                  starterTracks: {
                    kick: 'X...|....|X...|....',
                    snare: '....|x...|....|x...',
                    rim: 'x...|....|....|....',
                  },
                  lockedTracks: ['kick'],
                  initialFocusTrack: 'kick',
                  bar2Starter: 'empty_unlocked',
                  explanation: 'nope.',
                },
              },
              {
                id: 'seq-bad-2',
                blockType: 'step_sequencer_16',
                judge: ['hits'],
                props: {
                  prompt: 'pre-solved 2-bar.',
                  bpm: 100,
                  swing: 0,
                  bar1Context: {
                    kick: 'X...|....|X...|....',
                    snare: '....|X...|....|X...',
                  },
                  targetTracks: {
                    kick: 'X...|....|X...|....',
                    snare: '....|X...|....|X...',
                  },
                  bar2Starter: 'custom',
                  explanation: 'nope.',
                },
              },
            ],
          },
        },
      },
      (dir) => {
        const res = compileCurriculum({ curriculaDir: dir });
        assert.equal(res.ok, false);
        if (res.ok) return;
        assert.ok(res.errors.some((e) => e.includes('starterTracks key "rim"')));
        assert.ok(res.errors.some((e) => e.includes('locked track "kick"')));
        assert.ok(res.errors.some((e) => e.includes('initialFocusTrack "kick" cannot be a locked')));
        assert.ok(res.errors.some((e) => e.includes('2 distinct non-rest velocity tokens')));
        assert.ok(res.errors.some((e) => e.includes('open_hat_choke')));
        assert.ok(res.errors.some((e) => e.includes('ghost_note')));
        assert.ok(res.errors.some((e) => e.includes('bar2Starter "custom"')));
        assert.ok(res.errors.some((e) => e.includes('must differ from bar1Context')));
      },
    );
  });

  it('enforces RFC-002 feel_matcher sanity checks and diagnosticTag hygiene', () => {
    // Valid feel_matcher compiles cleanly.
    withTempCurricula(
      {
        lessons: {
          'l-one': {
            id: 'l-one',
            title: 'valid feel',
            summary: 'ok',
            estimatedMinutes: 4,
            teaches: ['c-one'],
            uses: [],
            steps: [
              {
                id: 'feel-ok',
                blockType: 'feel_matcher',
                judge: ['bpm', 'swing'],
                props: {
                  prompt: 'match tempo and swing.',
                  tracks: {
                    kick: 'X...|...x|..x.|....',
                    snare: '....|X..g|....|X..g',
                  },
                  targetBpm: 92,
                  initialBpm: 120,
                  bpmTolerance: 8,
                  allowOctaveFlip: true,
                  targetSwingPreset: 'pocket',
                  initialSwingPreset: 'straight',
                  swingPresets: ['straight', 'pocket', 'shuffle'],
                  explanation: 'pocket groove.',
                },
              },
            ],
          },
        },
      },
      (dir) => {
        const res = compileCurriculum({ curriculaDir: dir });
        assert.equal(res.ok, true, res.ok ? '' : res.errors.join('\n'));
      },
    );

    // Rejects sub-JND tolerance, pre-solved BPM, 8th-only swing, variation on judged pool item, and bad diagnosticTag.
    withTempCurricula(
      {
        lessons: {
          'l-one': {
            id: 'l-one',
            title: 'bad feel',
            summary: 'bad',
            estimatedMinutes: 4,
            teaches: ['c-one'],
            uses: [],
            steps: [
              {
                id: 'feel-bad-bpm',
                blockType: 'feel_matcher',
                judge: ['bpm', 'swing'],
                props: {
                  prompt: 'too tight.',
                  tracks: {
                    kick: 'X...|....|X...|....',
                    hat: 'x.x.|x.x.|x.x.|x.x.',
                  },
                  targetBpm: 120,
                  initialBpm: 122,
                  bpmTolerance: 5,
                  targetSwingPreset: 'pocket',
                  initialSwingPreset: 'pocket',
                  swingPresets: ['straight', 'pocket', 'pocket'],
                  explanation: 'bad.',
                },
              },
              {
                id: 'mc-bad-tag',
                blockType: 'multiple_choice',
                props: {
                  prompt: 'bad tag',
                  options: [
                    { id: 'opt-a', label: 'a', diagnosticTag: 'Bad-Tag!' },
                    { id: 'opt-b', label: 'b' },
                  ],
                  correctOptionId: 'opt-b',
                  explanation: 'e',
                },
              },
            ],
          },
        },
        pools: {
          'c-one': {
            conceptId: 'c-one',
            items: [
              {
                id: 'pool-feel-bad',
                blockType: 'feel_matcher',
                judge: ['bpm', 'swing'],
                variation: {
                  bpm: [80, 120],
                  swing: [0, 0.5],
                },
                props: {
                  prompt: 'pool feel.',
                  tracks: {
                    kick: 'X...|...x|..x.|....',
                    snare: '....|X..g|....|X..g',
                  },
                  targetBpm: 92,
                  initialBpm: 120,
                  targetSwingPreset: 'pocket',
                  initialSwingPreset: 'straight',
                  swingPresets: ['straight', 'pocket', 'shuffle'],
                  explanation: 'pool.',
                },
              },
            ],
          },
        },
      },
      (dir) => {
        const res = compileCurriculum({ curriculaDir: dir });
        assert.equal(res.ok, false);
        if (res.ok) return;
        assert.ok(res.errors.some((e) => e.includes('below beginner JND minimum')));
        assert.ok(res.errors.some((e) => e.includes('starts within')));
        assert.ok(res.errors.some((e) => e.includes('duplicate swingPresets')));
        assert.ok(res.errors.some((e) => e.includes('must differ when swing is judged')));
        assert.ok(res.errors.some((e) => e.includes('odd-step (e or a)')));
        assert.ok(res.errors.some((e) => e.includes('variation.bpm')));
        assert.ok(res.errors.some((e) => e.includes('variation.swing')));
        assert.ok(res.errors.some((e) => e.includes('^[a-z0-9_]+$')));
      },
    );
  });

  it('compiles valid upcomingUnits and rejects duplicates or collisions with live units', () => {
    const real = compileCurriculum({ curriculaDir: path.join(process.cwd(), 'curricula') });
    assert.equal(real.ok, true);
    if (real.ok) {
      const course = real.bundle.courses.find((c) => c.id === 'drum-sequencing');
      assert.ok(course);
      assert.ok(course.units.some((u) => u.id === 'unit-3-phrasing-fills'));
      const liveIds = new Set(course.units.map((u) => u.id));
      const upcomingIds = new Set(course.upcomingUnits.map((u) => u.id));
      assert.equal(upcomingIds.size, course.upcomingUnits.length);
      for (const upcoming of course.upcomingUnits) {
        assert.equal(liveIds.has(upcoming.id), false);
        assert.ok(upcoming.lessonCount >= 1);
      }
      assert.equal(course.units.length + course.upcomingUnits.length, 5);
    }

    withTempCurricula(
      {
        course: {
          id: 'test-course',
          title: 'test course',
          summary: 'valid upcoming fixture',
          concepts: [{ id: 'c-one', title: 'concept one', summary: 'first concept' }],
          units: [{ id: 'u-one', title: 'unit one', summary: 'first unit', lessonIds: ['l-one'] }],
          upcomingUnits: [
            { id: 'u-two', title: 'unit two', summary: 'second unit', lessonCount: 4 },
            { id: 'u-three', title: 'unit three', summary: 'third unit', lessonCount: 3 },
          ],
        },
      },
      (dir) => {
        const res = compileCurriculum({ curriculaDir: dir });
        assert.equal(res.ok, true);
        if (!res.ok) return;
        assert.deepEqual(
          res.bundle.courses[0]?.upcomingUnits.map((u) => ({ id: u.id, lessonCount: u.lessonCount })),
          [
            { id: 'u-two', lessonCount: 4 },
            { id: 'u-three', lessonCount: 3 },
          ],
        );
      },
    );

    withTempCurricula(
      {
        course: {
          id: 'test-course',
          title: 'test course',
          summary: 'upcoming collision fixture',
          concepts: [{ id: 'c-one', title: 'concept one', summary: 'first concept' }],
          units: [{ id: 'u-one', title: 'unit one', summary: 'first unit', lessonIds: ['l-one'] }],
          upcomingUnits: [
            { id: 'u-one', title: 'collides', summary: 'live collision', lessonCount: 3 },
            { id: 'u-two', title: 'dup a', summary: 'first dup', lessonCount: 4 },
            { id: 'u-two', title: 'dup b', summary: 'second dup', lessonCount: 4 },
          ],
        },
      },
      (dir) => {
        const res = compileCurriculum({ curriculaDir: dir });
        assert.equal(res.ok, false);
        if (res.ok) return;
        assert.ok(res.errors.some((e) => e.includes('collides with live unit id')));
        assert.ok(res.errors.some((e) => e.includes('duplicate upcoming unit id "u-two"')));
      },
    );
  });

  it('enforces E1-E4 (verbal grid MC, patternPreview 4x4, diagnosticTag on correct, simultaneous open_hat+hat)', () => {
    withTempCurricula(
      {
        lessons: {
          'l-one': {
            id: 'l-one',
            title: 'mc and audio hard errors',
            summary: 'e1-e4 fixture',
            estimatedMinutes: 4,
            teaches: ['c-one'],
            uses: [],
            steps: [
              {
                id: 'mc-e1-e3',
                blockType: 'multiple_choice',
                props: {
                  prompt: 'where does beat 3 land?',
                  options: [
                    { id: 'opt-a', label: 'row 3, col 1', diagnosticTag: 'wrong_tag' },
                    { id: 'opt-b', label: 'cols 2 & 4', diagnosticTag: 'other_tag' },
                  ],
                  correctOptionId: 'opt-a',
                  explanation: 'e',
                },
              },
              {
                id: 'mc-e2-e4',
                blockType: 'multiple_choice',
                hints: ['check row 2, col 1 on the strip.'],
                props: {
                  prompt: 'inspect this 4x4 pattern',
                  patternPreview: {
                    kick: 'X...|....|X...|....',
                    open_hat: '..x.|....|....|....',
                    hat: '..x.|x.x.|x.x.|x.x.',
                  },
                  options: [
                    { id: 'opt-a', label: 'offbeat lift' },
                    { id: 'opt-b', label: 'downbeat pulse', diagnosticTag: 'backbeat_on_1_and_3' },
                  ],
                  correctOptionId: 'opt-a',
                  explanation: 'the 4×4 strip shows beats.',
                },
              },
              {
                id: 'seq-e4',
                blockType: 'step_sequencer_16',
                judge: ['hits'],
                props: {
                  prompt: 'place the hat pattern.',
                  bpm: 100,
                  swing: 0,
                  bar1Context: {
                    kick: 'X...|....|X...|....',
                    open_hat: '....|....|..x.|....',
                    hat: 'x...|x...|..x.|x...',
                  },
                  targetTracks: {
                    kick: 'X...|....|X...|....',
                    open_hat: 'X...|....|....|....',
                    hat: 'x...|x...|x...|x...',
                  },
                  lockedTracks: ['kick'],
                  explanation: 'choke rule.',
                },
              },
              {
                id: 'feel-e4',
                blockType: 'feel_matcher',
                judge: ['bpm'],
                props: {
                  prompt: 'lock the tempo.',
                  tracks: {
                    kick: 'X...|....|X...|....',
                    open_hat: '....|..x.|....|....',
                    hat: 'x...|..x.|x...|x...',
                  },
                  bar2Tracks: {
                    kick: 'X...|....|X...|....',
                    open_hat: '....|....|....|..x.',
                    hat: 'x...|x...|x...|..x.',
                  },
                  targetBpm: 100,
                  initialBpm: 130,
                  targetSwingPreset: 'straight',
                  initialSwingPreset: 'straight',
                  swingPresets: ['straight', 'pocket'],
                  explanation: 'tempo.',
                },
              },
            ],
          },
        },
      },
      (dir) => {
        const res = compileCurriculum({ curriculaDir: dir });
        assert.equal(res.ok, false);
        if (res.ok) return;
        assert.ok(res.errors.some((e) => e.includes('mc-e1-e3') && e.includes('verbal grid coordinates')));
        assert.ok(res.errors.some((e) => e.includes('mc-e1-e3') && e.includes('must not carry a diagnosticTag')));
        assert.ok(res.errors.some((e) => e.includes('mc-e2-e4') && e.includes('prompt references "4x4"')));
        assert.ok(res.errors.some((e) => e.includes('mc-e2-e4') && e.includes('hints[0] references "4x4"')));
        assert.ok(res.errors.some((e) => e.includes('mc-e2-e4') && e.includes('explanation references "4x4"')));
        assert.ok(
          res.errors.some(
            (e) => e.includes('mc-e2-e4.patternPreview') && e.includes('simultaneous open_hat and hat'),
          ),
        );
        assert.ok(
          res.errors.some(
            (e) => e.includes('seq-e4.targetTracks') && e.includes('simultaneous open_hat and hat'),
          ),
        );
        assert.ok(
          res.errors.some(
            (e) => e.includes('seq-e4.bar1Context') && e.includes('simultaneous open_hat and hat'),
          ),
        );
        assert.ok(
          res.errors.some(
            (e) => e.includes('feel-e4.tracks') && e.includes('simultaneous open_hat and hat'),
          ),
        );
        assert.ok(
          res.errors.some(
            (e) => e.includes('feel-e4.bar2Tracks') && e.includes('simultaneous open_hat and hat'),
          ),
        );
      },
    );
  });

  it('enforces E5 bar2Tracks rules and permits the resolving static-repeat A/B exception', () => {
    const baseTracks = {
      kick: 'X...|...x|..x.|....',
      snare: '....|X..g|.g..|X...',
      hat: 'X.x.|X.xg|X.x.|X.xg',
    };
    const fillTracks = {
      kick: 'X...|...x|..x.|...g',
      snare: '....|X..g|.g..|X...',
      hat: 'X.x.|X.xg|X.x.|X...',
    };

    // Valid: Clip A static repeat (bar2Tracks === tracks, bars: 2, resolveDownbeat: true) paired
    // against Clip B distinct resolving bar2Tracks (resolveDownbeat: true).
    withTempCurricula(
      {
        lessons: {
          'l-one': {
            id: 'l-one',
            title: 'valid resolving repeat',
            summary: 'ok',
            estimatedMinutes: 4,
            teaches: ['c-one'],
            uses: [],
            steps: [
              {
                id: 'ab-resolve-ok',
                blockType: 'audio_ab_compare',
                props: {
                  prompt: 'which clip adds a bar-2 pickup?',
                  focusTag: 'hits',
                  clipA: {
                    label: 'clip a',
                    audio: {
                      bpm: 86,
                      swing: 0.6,
                      bars: 2,
                      resolveDownbeat: true,
                      tracks: baseTracks,
                      bar2Tracks: baseTracks,
                    },
                  },
                  clipB: {
                    label: 'clip b',
                    audio: {
                      bpm: 86,
                      swing: 0.6,
                      bars: 2,
                      resolveDownbeat: true,
                      tracks: baseTracks,
                      bar2Tracks: fillTracks,
                    },
                  },
                  correctChoice: 'B',
                  explanation: 'clip b adds a bar-2 pickup into bar 1.',
                },
              },
            ],
          },
        },
      },
      (dir) => {
        const res = compileCurriculum({ curriculaDir: dir });
        assert.equal(res.ok, true, res.ok ? '' : res.errors.join('\n'));
      },
    );

    // Invalid: bar2Tracks with bars < 2, identical bar2Tracks on MC, and identical bar2Tracks on
    // audio_ab_compare when resolveDownbeat is false.
    withTempCurricula(
      {
        lessons: {
          'l-one': {
            id: 'l-one',
            title: 'invalid bar2',
            summary: 'bad',
            estimatedMinutes: 4,
            teaches: ['c-one'],
            uses: [],
            steps: [
              {
                id: 'mc-same-bar2',
                blockType: 'multiple_choice',
                props: {
                  prompt: 'what changed?',
                  audio: {
                    bpm: 96,
                    swing: 0,
                    bars: 1,
                    resolveDownbeat: false,
                    tracks: baseTracks,
                    bar2Tracks: baseTracks,
                  },
                  options: [
                    { id: 'opt-a', label: 'nothing' },
                    { id: 'opt-b', label: 'hat density', diagnosticTag: 'mistakes_density_for_higher_bpm' },
                  ],
                  correctOptionId: 'opt-a',
                  explanation: 'e',
                },
              },
              {
                id: 'ab-no-resolve-same',
                blockType: 'audio_ab_compare',
                props: {
                  prompt: 'which clip shifts?',
                  focusTag: 'hits',
                  clipA: {
                    label: 'clip a',
                    audio: {
                      bpm: 86,
                      swing: 0.6,
                      bars: 2,
                      resolveDownbeat: false,
                      tracks: baseTracks,
                      bar2Tracks: baseTracks,
                    },
                  },
                  clipB: {
                    label: 'clip b',
                    audio: {
                      bpm: 86,
                      swing: 0.6,
                      bars: 2,
                      resolveDownbeat: false,
                      tracks: baseTracks,
                      bar2Tracks: fillTracks,
                    },
                  },
                  correctChoice: 'B',
                  explanation: 'e',
                },
              },
            ],
          },
        },
      },
      (dir) => {
        const res = compileCurriculum({ curriculaDir: dir });
        assert.equal(res.ok, false);
        if (res.ok) return;
        assert.ok(res.errors.some((e) => e.includes('mc-same-bar2.audio') && e.includes('bars >= 2')));
        assert.ok(res.errors.some((e) => e.includes('mc-same-bar2.audio') && e.includes('bar2Tracks must differ')));
        assert.ok(
          res.errors.some((e) => e.includes('ab-no-resolve-same.clipA') && e.includes('bar2Tracks must differ')),
        );
      },
    );
  });

  it('enforces E6 audio_ab_compare JND/odd-step/variation rules and E7 consecutive callouts', () => {
    // Exact boundary JND passes (10% tempo: 100 vs 110; 0.35 swing: 0.1 vs 0.45 with odd hits).
    withTempCurricula(
      {
        lessons: {
          'l-one': {
            id: 'l-one',
            title: 'boundary jnd ok',
            summary: 'ok',
            estimatedMinutes: 4,
            teaches: ['c-one'],
            uses: [],
            steps: [
              {
                id: 'ab-tempo-exact',
                blockType: 'audio_ab_compare',
                props: {
                  prompt: 'which clip is faster?',
                  focusTag: 'tempo',
                  clipA: { label: 'a', audio: { bpm: 100, swing: 0, tracks: { kick: 'X...|X...|X...|X...' } } },
                  clipB: { label: 'b', audio: { bpm: 110, swing: 0, tracks: { kick: 'X...|X...|X...|X...' } } },
                  correctChoice: 'B',
                  explanation: '10% faster.',
                },
              },
              {
                id: 'ab-swing-exact',
                blockType: 'audio_ab_compare',
                props: {
                  prompt: 'which clip swings harder?',
                  focusTag: 'swing',
                  clipA: {
                    label: 'a',
                    audio: { bpm: 90, swing: 0.1, tracks: { kick: 'X...|...x|..x.|....' } },
                  },
                  clipB: {
                    label: 'b',
                    audio: { bpm: 90, swing: 0.45, tracks: { kick: 'X...|...x|..x.|....' } },
                  },
                  correctChoice: 'B',
                  explanation: '0.35 delta.',
                },
              },
            ],
          },
        },
      },
      (dir) => {
        const res = compileCurriculum({ curriculaDir: dir });
        assert.equal(res.ok, true, res.ok ? '' : res.errors.join('\n'));
      },
    );

    // Failures: <10% tempo, <0.35 swing, swing > 0 clip lacking odd hits, pool variation on tempo/swing AB, and E7 consecutive callouts.
    withTempCurricula(
      {
        lessons: {
          'l-one': {
            id: 'l-one',
            title: 'e6 e7 bad',
            summary: 'bad',
            estimatedMinutes: 4,
            teaches: ['c-one'],
            uses: [],
            steps: [
              {
                id: 'callout-1',
                blockType: 'markdown_callout',
                props: { body: 'first callout.' },
              },
              {
                id: 'callout-2',
                blockType: 'markdown_callout',
                props: { body: 'second callout.' },
              },
              {
                id: 'ab-tempo-bad',
                blockType: 'audio_ab_compare',
                props: {
                  prompt: 'faster?',
                  focusTag: 'tempo',
                  clipA: { label: 'a', audio: { bpm: 100, swing: 0, tracks: { kick: 'X...|X...|X...|X...' } } },
                  clipB: { label: 'b', audio: { bpm: 109, swing: 0, tracks: { kick: 'X...|X...|X...|X...' } } },
                  correctChoice: 'B',
                  explanation: 'too close.',
                },
              },
              {
                id: 'ab-swing-bad',
                blockType: 'audio_ab_compare',
                props: {
                  prompt: 'swung?',
                  focusTag: 'swing',
                  clipA: {
                    label: 'a',
                    audio: { bpm: 90, swing: 0.2, tracks: { kick: 'X...|X...|X...|X...' } },
                  },
                  clipB: {
                    label: 'b',
                    audio: { bpm: 90, swing: 0.5, tracks: { kick: 'X...|...x|..x.|....' } },
                  },
                  correctChoice: 'B',
                  explanation: 'delta 0.30 and clipA has no odd hit.',
                },
              },
            ],
          },
        },
        pools: {
          'c-one': {
            conceptId: 'c-one',
            items: [
              {
                id: 'pool-ab-tempo-var',
                blockType: 'audio_ab_compare',
                variation: { bpm: [90, 120] },
                props: {
                  prompt: 'faster?',
                  focusTag: 'tempo',
                  clipA: { label: 'a', audio: { bpm: 90, swing: 0, tracks: { kick: 'X...|X...|X...|X...' } } },
                  clipB: { label: 'b', audio: { bpm: 110, swing: 0, tracks: { kick: 'X...|X...|X...|X...' } } },
                  correctChoice: 'B',
                  explanation: 'e',
                },
              },
              {
                id: 'pool-ab-swing-var',
                blockType: 'audio_ab_compare',
                variation: { swing: [0, 0.5] },
                props: {
                  prompt: 'swung?',
                  focusTag: 'swing',
                  clipA: { label: 'a', audio: { bpm: 90, swing: 0, tracks: { kick: 'X...|...x|..x.|....' } } },
                  clipB: { label: 'b', audio: { bpm: 90, swing: 0.5, tracks: { kick: 'X...|...x|..x.|....' } } },
                  correctChoice: 'B',
                  explanation: 'e',
                },
              },
            ],
          },
        },
      },
      (dir) => {
        const res = compileCurriculum({ curriculaDir: dir });
        assert.equal(res.ok, false);
        if (res.ok) return;
        assert.ok(res.errors.some((e) => e.includes('consecutive markdown_callout')));
        assert.ok(res.errors.some((e) => e.includes('ab-tempo-bad') && e.includes('below 10%')));
        assert.ok(res.errors.some((e) => e.includes('ab-swing-bad') && e.includes('below 0.35')));
        assert.ok(res.errors.some((e) => e.includes('ab-swing-bad.clipA') && e.includes('odd-step')));
        assert.ok(res.errors.some((e) => e.includes('pool-ab-tempo-var') && e.includes('variation.bpm')));
        assert.ok(res.errors.some((e) => e.includes('pool-ab-swing-var') && e.includes('variation.swing')));
      },
    );
  });

  it('emits non-fatal W1-W4 warnings without failing compilation and prints [warn] in CLI', () => {
    const longPrompt =
      'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen';
    withTempCurricula(
      {
        lessons: {
          'l-one': {
            id: 'l-one',
            title: 'warnings showcase',
            summary: 'warn',
            estimatedMinutes: 5,
            teaches: ['c-one'],
            uses: [],
            steps: [
              {
                id: 'mc-w1-w2-1',
                blockType: 'multiple_choice',
                props: {
                  prompt: 'why is this clip busier than 8th hats vs. straight pulse?',
                  shuffleOptions: false,
                  audio: {
                    bpm: 96,
                    swing: 0,
                    tracks: {
                      kick: 'X...|....|X...|....',
                      rim: 'g...|....|....|....',
                      hat: 'g.x.|x.x.|x.x.|x.x.',
                      snare: '....|X...|....|X...',
                      clap: undefined,
                    },
                  },
                  options: [
                    { id: 'opt-a', label: '16th hats' },
                    { id: 'opt-b', label: 'higher bpm' },
                  ],
                  correctOptionId: 'opt-a',
                  explanation: 'e',
                },
              },
              {
                id: 'mc-run-2',
                blockType: 'multiple_choice',
                props: {
                  prompt: 'pick one',
                  options: [
                    { id: 'opt-a', label: 'a' },
                    { id: 'opt-b', label: 'b', diagnosticTag: 'backbeat_on_1_and_3' },
                  ],
                  correctOptionId: 'opt-a',
                  explanation: 'e',
                },
              },
              {
                id: 'mc-run-3',
                blockType: 'multiple_choice',
                props: {
                  prompt: 'pick two',
                  options: [
                    { id: 'opt-a', label: 'a' },
                    { id: 'opt-b', label: 'b', diagnosticTag: 'backbeat_on_1_and_3' },
                  ],
                  correctOptionId: 'opt-a',
                  explanation: 'e',
                },
              },
              {
                id: 'ab-1',
                blockType: 'audio_ab_compare',
                props: {
                  prompt: 'a or b?',
                  clipA: { label: 'a', audio: { tracks: { snare: '....|X...|....|X...', clap: '....|X...|....|X...' } } },
                  clipB: { label: 'b', audio: { tracks: { snare: '....|X...|....|X...', clap: '....|....|....|X...' } } },
                  correctChoice: 'A',
                  explanation: 'e',
                },
              },
              {
                id: 'ab-2',
                blockType: 'audio_ab_compare',
                props: {
                  prompt: 'a or b?',
                  clipA: { label: 'a', audio: { tracks: { kick: 'X...|X...|X...|X...' } } },
                  clipB: { label: 'b', audio: { tracks: { kick: 'X...|....|X...|....' } } },
                  correctChoice: 'A',
                  explanation: 'e',
                },
              },
              {
                id: 'ab-3',
                blockType: 'audio_ab_compare',
                props: {
                  prompt: 'a or b?',
                  clipA: { label: 'a', audio: { tracks: { kick: 'X...|X...|X...|X...' } } },
                  clipB: { label: 'b', audio: { tracks: { kick: 'X...|....|X...|....' } } },
                  correctChoice: 'A',
                  explanation: 'e',
                },
              },
              {
                id: 'seq-w4',
                blockType: 'step_sequencer_16',
                judge: ['hits'],
                props: {
                  prompt: longPrompt,
                  bpm: 100,
                  swing: 0,
                  targetTracks: {
                    kick: 'X...|....|X...|....',
                  },
                  explanation: 'e',
                },
              },
              {
                id: 'feel-w4',
                blockType: 'feel_matcher',
                judge: ['bpm'],
                props: {
                  prompt: longPrompt,
                  tracks: {
                    kick: 'X...|....|X...|....',
                  },
                  targetBpm: 100,
                  initialBpm: 130,
                  targetSwingPreset: 'straight',
                  initialSwingPreset: 'straight',
                  swingPresets: ['straight', 'pocket'],
                  explanation: 'e',
                },
              },
            ],
          },
        },
      },
      (dir) => {
        const res = compileCurriculum({ curriculaDir: dir });
        assert.equal(res.ok, true, res.ok ? '' : res.errors.join('\n'));
        if (!res.ok) return;
        // W1 comparative single-clip MC
        assert.ok(res.warnings.some((w) => w.includes('mc-w1-w2-1') && w.includes('comparative multiple_choice')));
        // W2 missing diagnosticTag + shuffleOptions: false
        assert.ok(res.warnings.some((w) => w.includes('mc-w1-w2-1') && w.includes('missing a diagnosticTag')));
        assert.ok(res.warnings.some((w) => w.includes('mc-w1-w2-1') && w.includes('shuffleOptions: true')));
        // W3 rim(g) masked by kick(X), while hat(g)+kick(X) and snare(X)+clap(X) do NOT warn
        assert.ok(
          res.warnings.some((w) => w.includes('mc-w1-w2-1.audio') && w.includes('"rim"') && w.includes('kick')),
        );
        assert.ok(!res.warnings.some((w) => w.includes('"hat"')));
        assert.ok(!res.warnings.some((w) => w.includes('ab-1')));
        // W4: 3 consecutive multiple_choice warns, 3 consecutive audio_ab_compare does NOT warn
        assert.ok(res.warnings.some((w) => w.includes('3 consecutive "multiple_choice"')));
        assert.ok(!res.warnings.some((w) => w.includes('consecutive "audio_ab_compare"')));
        // W4: >18 word prompts on sequencer and feel_matcher
        assert.ok(res.warnings.some((w) => w.includes('seq-w4') && w.includes('19 words')));
        assert.ok(res.warnings.some((w) => w.includes('feel-w4') && w.includes('19 words')));
        // W4: 1-item fixture pool warns (<4 items)
        assert.ok(res.warnings.some((w) => w.includes('recommended 4-6 items')));

        // CLI --check-file prints [warn] to stderr while still exiting 0.
        const scriptPath = path.join(process.cwd(), 'scripts', 'compile-curriculum.ts');
        const lessonPath = path.join(dir, 'test-course', 'lessons', 'l-one.yaml');
        const cli = spawnSync(process.execPath, [scriptPath, '--check-file', lessonPath], {
          encoding: 'utf8',
        });
        assert.equal(cli.status, 0, cli.stderr);
        assert.match(cli.stderr, /\[warn\]/);
      },
    );
  });

  it('warns on blind ~2:1 half-time vs standard multiple_choice without odd-step hits or patternPreview', () => {
    const baseOptions = [
      { id: 'half', label: '156 bpm half-time (snare on beat 3)' },
      { id: 'std', label: '78 bpm standard backbeat', diagnosticTag: 'half_time_double_time_confusion' },
    ];
    const evenOnlyTracks = {
      kick: 'X...|....|....|..x.',
      snare: '....|....|X...|....',
      hat: 'x.x.|x.x.|x.x.|x.x.',
    };
    const oddHatTracks = {
      kick: 'X...|....|....|..x.',
      snare: '....|....|X...|....',
      hat: 'x.x.|x.xx|x.x.|xxxx',
    };

    withTempCurricula(
      {
        lessons: {
          'l-one': {
            id: 'l-one',
            title: 'octave ambiguity',
            summary: 'warn',
            estimatedMinutes: 4,
            teaches: ['c-one'],
            uses: [],
            steps: [
              {
                id: 'mc-ambiguous',
                blockType: 'multiple_choice',
                props: {
                  prompt: 'which framing fits this groove?',
                  audio: { bpm: 156, swing: 0, bars: 2, kit: '808', tracks: evenOnlyTracks },
                  options: baseOptions,
                  correctOptionId: 'half',
                  explanation: 'e',
                },
              },
              {
                id: 'mc-odd-bar1',
                blockType: 'multiple_choice',
                props: {
                  prompt: 'which framing fits this groove?',
                  audio: { bpm: 156, swing: 0, bars: 2, kit: '808', tracks: oddHatTracks },
                  options: baseOptions,
                  correctOptionId: 'half',
                  explanation: 'e',
                },
              },
              {
                id: 'mc-odd-bar2',
                blockType: 'multiple_choice',
                props: {
                  prompt: 'which framing fits this groove?',
                  audio: {
                    bpm: 156,
                    swing: 0,
                    bars: 2,
                    kit: '808',
                    tracks: evenOnlyTracks,
                    bar2Tracks: oddHatTracks,
                  },
                  options: baseOptions,
                  correctOptionId: 'half',
                  explanation: 'e',
                },
              },
              {
                id: 'mc-with-preview',
                blockType: 'multiple_choice',
                props: {
                  prompt: 'which framing fits this beat strip?',
                  audio: { bpm: 156, swing: 0, bars: 2, kit: '808', tracks: evenOnlyTracks },
                  patternPreview: evenOnlyTracks,
                  options: baseOptions,
                  correctOptionId: 'half',
                  explanation: 'e',
                },
              },
              {
                id: 'mc-non-octave',
                blockType: 'multiple_choice',
                props: {
                  prompt: 'which framing fits this groove?',
                  audio: { bpm: 156, swing: 0, bars: 2, kit: '808', tracks: evenOnlyTracks },
                  options: [
                    { id: 'half', label: '156 bpm half-time' },
                    { id: 'std', label: '110 bpm standard backbeat', diagnosticTag: 'tempo_too_slow' },
                  ],
                  correctOptionId: 'half',
                  explanation: 'e',
                },
              },
            ],
          },
        },
      },
      (dir) => {
        const res = compileCurriculum({ curriculaDir: dir });
        assert.equal(res.ok, true, res.ok ? '' : res.errors.join('\n'));
        if (!res.ok) return;
        const octaveWarnings = res.warnings.filter((w) => w.includes('octave equivalence'));
        assert.equal(octaveWarnings.length, 1, octaveWarnings.join('\n'));
        assert.ok(octaveWarnings[0]!.includes('mc-ambiguous'));
        assert.ok(octaveWarnings[0]!.includes('156 bpm half-time'));
        assert.ok(octaveWarnings[0]!.includes('78 bpm standard'));
      },
    );
  });

  it('validates cross-course lesson.uses, emits cityTheme metadata, detects cross-course cycles, and rejects cross-course duplicates', () => {
    const makeCourseDir = (
      root: string,
      courseId: string,
      courseYaml: Record<string, unknown>,
      lessons: Record<string, unknown>,
      pools: Record<string, unknown>,
    ) => {
      const cDir = path.join(root, courseId);
      mkdirSync(path.join(cDir, 'lessons'), { recursive: true });
      mkdirSync(path.join(cDir, 'pools'), { recursive: true });
      writeFileSync(path.join(cDir, 'course.yaml'), stringifyYaml(courseYaml));
      for (const [lid, data] of Object.entries(lessons)) {
        writeFileSync(path.join(cDir, 'lessons', `${lid}.yaml`), stringifyYaml(data));
      }
      for (const [cid, data] of Object.entries(pools)) {
        writeFileSync(path.join(cDir, 'pools', `${cid}.yaml`), stringifyYaml(data));
      }
    };

    const mcLesson = (id: string, teaches: string[], uses: string[] = []) => ({
      id,
      title: `lesson ${id}`,
      summary: 'fixture',
      estimatedMinutes: 3,
      teaches,
      uses,
      steps: [
        {
          id: `${id}-s1`,
          blockType: 'multiple_choice',
          props: {
            prompt: 'pick a',
            options: [
              { id: 'opt-a', label: 'alpha' },
              { id: 'opt-b', label: 'beta' },
            ],
            correctOptionId: 'opt-a',
            explanation: 'alpha.',
          },
        },
      ],
    });

    const mcPool = (conceptId: string, itemId: string) => ({
      conceptId,
      items: [
        {
          id: itemId,
          blockType: 'multiple_choice',
          props: {
            prompt: 'pick a',
            options: [
              { id: 'opt-a', label: 'alpha' },
              { id: 'opt-b', label: 'beta' },
            ],
            correctOptionId: 'opt-a',
            explanation: 'alpha.',
          },
        },
      ],
    });

    // 1. Valid cross-course uses edge + default/explicit cityTheme emission.
    const validDir = mkdtempSync(path.join(tmpdir(), 'learn-hub-xcurr-ok-'));
    try {
      writeFileSync(
        path.join(validDir, 'ids.ledger.json'),
        JSON.stringify({
          concepts: ['c-alpha', 'c-beta'],
          lessons: ['l-alpha', 'l-beta'],
          renamed: { concepts: {}, lessons: {} },
          retired: { concepts: [], lessons: [] },
        }),
      );
      makeCourseDir(
        validDir,
        'course-a',
        {
          id: 'course-a',
          title: 'course a',
          summary: 'a',
          concepts: [{ id: 'c-alpha', title: 'alpha', summary: 'a' }],
          units: [{ id: 'u-a', title: 'u a', summary: 'a', lessonIds: ['l-alpha'] }],
        },
        { 'l-alpha': mcLesson('l-alpha', ['c-alpha']) },
        { 'c-alpha': mcPool('c-alpha', 'p-alpha') },
      );
      makeCourseDir(
        validDir,
        'course-b',
        {
          id: 'course-b',
          title: 'course b',
          shortTitle: 'keys',
          cityTheme: 'jungle-canopy',
          wave: 'wave-1',
          summary: 'b',
          concepts: [{ id: 'c-beta', title: 'beta', summary: 'b' }],
          units: [{ id: 'u-b', title: 'u b', summary: 'b', lessonIds: ['l-beta'] }],
        },
        { 'l-beta': mcLesson('l-beta', ['c-beta'], ['c-alpha']) },
        { 'c-beta': mcPool('c-beta', 'p-beta') },
      );

      const res = compileCurriculum({ curriculaDir: validDir });
      assert.equal(res.ok, true, res.ok ? '' : res.errors.join('\n'));
      if (res.ok) {
        assert.equal(res.bundle.courses[0]?.cityTheme, 'circuitry');
        assert.equal(res.bundle.courses[1]?.cityTheme, 'jungle-canopy');
        assert.equal(res.bundle.courses[1]?.shortTitle, 'keys');
        assert.equal(res.bundle.courses[1]?.wave, 'wave-1');
      }
    } finally {
      rmSync(validDir, { recursive: true, force: true });
    }

    // 2. Rejects cross-course cycle (c-alpha -> c-beta -> c-alpha).
    const cycleDir = mkdtempSync(path.join(tmpdir(), 'learn-hub-xcurr-cycle-'));
    try {
      writeFileSync(
        path.join(cycleDir, 'ids.ledger.json'),
        JSON.stringify({
          concepts: ['c-alpha', 'c-beta'],
          lessons: ['l-alpha', 'l-beta'],
          renamed: { concepts: {}, lessons: {} },
          retired: { concepts: [], lessons: [] },
        }),
      );
      makeCourseDir(
        cycleDir,
        'course-a',
        {
          id: 'course-a',
          title: 'course a',
          summary: 'a',
          concepts: [{ id: 'c-alpha', title: 'alpha', summary: 'a' }],
          units: [{ id: 'u-a', title: 'u a', summary: 'a', lessonIds: ['l-alpha'] }],
        },
        { 'l-alpha': mcLesson('l-alpha', ['c-alpha'], ['c-beta']) },
        { 'c-alpha': mcPool('c-alpha', 'p-alpha') },
      );
      makeCourseDir(
        cycleDir,
        'course-b',
        {
          id: 'course-b',
          title: 'course b',
          summary: 'b',
          concepts: [{ id: 'c-beta', title: 'beta', summary: 'b' }],
          units: [{ id: 'u-b', title: 'u b', summary: 'b', lessonIds: ['l-beta'] }],
        },
        { 'l-beta': mcLesson('l-beta', ['c-beta'], ['c-alpha']) },
        { 'c-beta': mcPool('c-beta', 'p-beta') },
      );

      const res = compileCurriculum({ curriculaDir: cycleDir });
      assert.equal(res.ok, false);
      if (!res.ok) {
        assert.ok(res.errors.some((e) => e.includes('global concept graph: cycle detected')));
      }
    } finally {
      rmSync(cycleDir, { recursive: true, force: true });
    }

    // 3. Rejects unknown cross-course uses concept and preserves duplicate-ID checks across courses.
    const dupDir = mkdtempSync(path.join(tmpdir(), 'learn-hub-xcurr-dup-'));
    try {
      writeFileSync(
        path.join(dupDir, 'ids.ledger.json'),
        JSON.stringify({
          concepts: ['c-shared'],
          lessons: ['l-a', 'l-b'],
          renamed: { concepts: {}, lessons: {} },
          retired: { concepts: [], lessons: [] },
        }),
      );
      makeCourseDir(
        dupDir,
        'course-a',
        {
          id: 'course-a',
          title: 'course a',
          summary: 'a',
          concepts: [{ id: 'c-shared', title: 'shared', summary: 'a' }],
          units: [{ id: 'u-shared', title: 'u a', summary: 'a', lessonIds: ['l-a'] }],
          upcomingUnits: [{ id: 'u-other', title: 'upcoming collision', summary: 's', lessonCount: 2 }],
        },
        { 'l-a': mcLesson('l-a', ['c-shared'], ['nonexistent-concept']) },
        { 'c-shared': mcPool('c-shared', 'p-shared') },
      );
      makeCourseDir(
        dupDir,
        'course-b',
        {
          id: 'course-b',
          title: 'course b',
          summary: 'b',
          concepts: [{ id: 'c-shared', title: 'shared', summary: 'b' }],
          units: [{ id: 'u-shared', title: 'u b', summary: 'b', lessonIds: ['l-b'] }],
        },
        { 'l-b': mcLesson('l-b', ['c-shared']) },
        { 'c-shared': mcPool('c-shared', 'p-shared') },
      );

      const res = compileCurriculum({ curriculaDir: dupDir });
      assert.equal(res.ok, false);
      if (!res.ok) {
        assert.ok(res.errors.some((e) => e.includes('duplicate concept id "c-shared"')));
        assert.ok(res.errors.some((e) => e.includes('duplicate unit id "u-shared"')));
        assert.ok(res.errors.some((e) => e.includes('uses undeclared concept "nonexistent-concept"')));
      }
    } finally {
      rmSync(dupDir, { recursive: true, force: true });
    }
  });
});
