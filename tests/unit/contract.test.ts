import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  BLOCK_CATALOG,
  BlockResultSchema,
  ChangeEntryYamlSchema,
  FeedbackPayloadSchema,
  ProgressStateSchema,
  SettingsSchema,
  StepPatternSchema,
  normalizeStepPattern,
  patternHasGhost,
  patternHasHit,
  patternsEqual,
} from '../../src/contract/index.ts';

describe('StepPatternSchema and helpers', () => {
  it('accepts valid 16-step patterns with and without beat separators', () => {
    assert.equal(StepPatternSchema.safeParse('X.x.|x.x.|X.x.|x.x.').success, true);
    assert.equal(StepPatternSchema.safeParse('X.x.x.x.X.x.x.x.').success, true);
    assert.equal(StepPatternSchema.safeParse('....|X...|..g.|X...').success, true);
    assert.equal(normalizeStepPattern('X...|X...|X...|X...'), 'X...X...X...X...');
    assert.equal(patternsEqual('X...|X...|X...|X...', 'X...X...X...X...'), true);
    assert.equal(patternHasGhost('....|X...|..g.|X...'), true);
    assert.equal(patternHasGhost('....|X...|..x.|X...'), false);
    assert.equal(patternHasHit('....|....|....|....'), false);
    assert.equal(patternHasHit('....|....|..g.|....'), true);
  });

  it('rejects patterns with fewer or more than 16 steps or invalid characters', () => {
    assert.equal(StepPatternSchema.safeParse('X...|X...|X...|X..').success, false);
    assert.equal(StepPatternSchema.safeParse('X...|X...|X...|X....').success, false);
    assert.equal(StepPatternSchema.safeParse('X...|o...|X...|X...').success, false);
    assert.equal(StepPatternSchema.safeParse('').success, false);
  });
});

describe('BlockResultSchema and catalog', () => {
  it('validates uniform block result payload', () => {
    assert.equal(
      BlockResultSchema.safeParse({ passed: true, attempts: 1 }).success,
      true,
    );
    assert.equal(
      BlockResultSchema.safeParse({
        passed: false,
        attempts: 3,
        diagnosticTag: 'missed_ghost_note',
      }).success,
      true,
    );
    assert.equal(
      BlockResultSchema.safeParse({ passed: true, attempts: -1 }).success,
      false,
    );
  });

  it('includes plain-English .describe() notes on all registered blocks', () => {
    for (const [blockType, meta] of Object.entries(BLOCK_CATALOG)) {
      assert.ok(meta.description.length > 20, `Missing description for ${blockType}`);
    }
  });
});

describe('storage, feedback, and changes schemas', () => {
  it('validates progress and settings defaults', () => {
    const progress = ProgressStateSchema.parse({ version: 1 });
    assert.equal(progress.hearts, 5);
    assert.equal(progress.xp, 0);

    const settings = SettingsSchema.parse({ version: 1 });
    assert.equal(settings.cropStatusBarDefault, true);
    assert.equal(settings.githubRepo, 'learn-hub');
  });

  it('requires feedback to include at least one tag, note, or attachment', () => {
    const base = {
      id: 'fb-001',
      createdAt: '2026-12-27T19:00:00Z',
      source: 'flag_button' as const,
      diagnostics: {
        appVersion: '0.1.0',
        route: '#/lesson/placeholder-loop',
        itemAttempts: {},
        viewport: { width: 410, height: 914 },
        dpr: 3.125,
        safeAreaInsets: { top: 44, right: 0, bottom: 24, left: 0 },
      },
    };

    assert.equal(FeedbackPayloadSchema.safeParse({ ...base, tags: [], note: '   ' }).success, false);
    assert.equal(
      FeedbackPayloadSchema.safeParse({ ...base, tags: ['confusing'], note: '' }).success,
      true,
    );
  });

  it('validates change entry dates and defaults', () => {
    const parsed = ChangeEntryYamlSchema.parse({
      date: '2026-12-27',
      summary: 'initial setup',
    });
    assert.deepEqual(parsed.feedbackIds, []);
    assert.deepEqual(parsed.placeholders, []);
    assert.equal(
      ChangeEntryYamlSchema.safeParse({ date: '27-12-2026', summary: 'bad date' }).success,
      false,
    );
  });
});
