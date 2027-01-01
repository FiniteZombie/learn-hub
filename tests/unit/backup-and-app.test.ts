import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseHashRoute, routeToHash } from '../../src/app/router.ts';
import type { IdsLedger, Settings } from '../../src/contract/index.ts';
import { SettingsSchema } from '../../src/contract/index.ts';
import {
  buildProgressBackupFilename,
  createProgressBackupEnvelope,
  exportBackupPayloadWithShareOrDownload,
  parseProgressBackupJson,
  serializeProgressBackup,
  shareOrDownloadProgressBackup,
} from '../../src/db/index.ts';
import { createDefaultSettings, createInitialProgress } from '../../src/engine/runner.ts';

const HASH_OLD = 'a'.repeat(64);
const HASH_NEW = 'b'.repeat(64);

const testLedger: IdsLedger = {
  concepts: ['new-concept'],
  lessons: ['new-lesson'],
  renamed: {
    concepts: { 'old-concept': 'new-concept' },
    lessons: { 'old-lesson': 'new-lesson' },
  },
  retired: { concepts: [], lessons: [] },
};

describe('progress backup envelope serialization & parsing', () => {
  it('wraps progress in a versioned learn-hub envelope with pretty JSON', () => {
    const progress = createInitialProgress('2026-12-28');
    progress.xp = 40;
    const exportedAt = '2026-12-28T15:30:00.000Z';

    const envelope = createProgressBackupEnvelope(progress, exportedAt);
    assert.equal(envelope.app, 'learn-hub');
    assert.equal(envelope.formatVersion, 1);
    assert.equal(envelope.exportedAt, exportedAt);
    assert.equal(envelope.progress.xp, 40);

    const serialized = serializeProgressBackup(progress, exportedAt);
    assert.equal(serialized.includes('\n  "app": "learn-hub"'), true);
    assert.deepEqual(JSON.parse(serialized), envelope);
    assert.equal(buildProgressBackupFilename(exportedAt), 'learn-hub-progress-2026-12-28.json');
  });

  it('imports both wrapped backup envelopes and legacy raw ProgressState with ledger migration', () => {
    const progress = createInitialProgress('2026-12-26');
    progress.hearts = 1;
    progress.concepts['old-concept'] = {
      box: 2,
      dueAt: '2026-12-29T00:00:00.000Z',
      passCount: 2,
      failCount: 0,
    };
    progress.lessons['old-lesson'] = {
      completedAt: '2026-12-26T10:00:00.000Z',
      completions: 1,
      hadFailures: false,
    };
    progress.items['step-1'] = {
      attempts: 2,
      passes: 0,
      fails: 1,
      skippedContentHash: HASH_OLD,
    };

    const envelopeJson = serializeProgressBackup(progress, '2026-12-28T12:00:00.000Z');
    const rawJson = JSON.stringify(progress);

    for (const json of [envelopeJson, rawJson]) {
      const migrated = parseProgressBackupJson(
        json,
        testLedger,
        { 'step-1': HASH_NEW },
        '2026-12-28',
      );
      assert.equal(migrated.concepts['old-concept'], undefined);
      assert.equal(migrated.concepts['new-concept']?.box, 2);
      assert.equal(migrated.lessons['old-lesson'], undefined);
      assert.equal(migrated.lessons['new-lesson']?.completions, 1);
      assert.equal(migrated.hearts, 5);
      assert.equal(migrated.heartsRefilledDate, '2026-12-28');
      assert.equal(migrated.items['step-1']?.skippedContentHash, undefined);
    }
  });

  it('rejects malformed or incompatible backup payloads', () => {
    assert.throws(() => parseProgressBackupJson('{not json', testLedger));
    assert.throws(() =>
      parseProgressBackupJson(
        JSON.stringify({ app: 'other-app', formatVersion: 1, exportedAt: '2026-12-28T00:00:00.000Z', progress: createInitialProgress('2026-12-28') }),
        testLedger,
      ),
    );
  });
});

describe('shareOrDownloadProgressBackup', () => {
  it('uses Web Share API when supported and persists lastExportedAt while clearing backupNudgeDismissedAt', async () => {
    const progress = createInitialProgress('2026-12-28');
    let savedSettings: Settings | undefined;
    let sharedTitle: string | undefined;
    let sharedFilename: string | undefined;

    const initialSettings: Settings = {
      ...createDefaultSettings(),
      backupNudgeDismissedAt: '2026-12-20T00:00:00.000Z',
    };

    const now = new Date('2026-12-28T18:45:00.000Z');
    const result = await shareOrDownloadProgressBackup({
      ledger: testLedger,
      now,
      loadProgressFn: async () => progress,
      loadSettingsFn: async () => initialSettings,
      saveSettingsFn: async (next) => {
        savedSettings = next;
      },
      navigatorLike: {
        canShare: (data) => Boolean(data.files?.length),
        share: async (data) => {
          sharedTitle = data.title;
          sharedFilename = data.files?.[0]?.name;
        },
      },
    });

    assert.equal(result.status, 'shared');
    assert.equal(sharedTitle, 'learn-hub progress');
    assert.equal(sharedFilename, 'learn-hub-progress-2026-12-28.json');
    assert.equal(savedSettings?.lastExportedAt, '2026-12-28T18:45:00.000Z');
    assert.equal(savedSettings?.backupNudgeDismissedAt, undefined);
  });

  it('returns cancelled without updating lastExportedAt when Web Share rejects with AbortError', async () => {
    const progress = createInitialProgress('2026-12-28');
    let saveCalled = false;

    const abortError = new Error('Share canceled');
    abortError.name = 'AbortError';

    const result = await shareOrDownloadProgressBackup({
      ledger: testLedger,
      now: new Date('2026-12-28T18:45:00.000Z'),
      loadProgressFn: async () => progress,
      loadSettingsFn: async () => createDefaultSettings(),
      saveSettingsFn: async () => {
        saveCalled = true;
      },
      navigatorLike: {
        canShare: () => true,
        share: async () => {
          throw abortError;
        },
      },
    });

    assert.deepEqual(result, { status: 'cancelled' });
    assert.equal(saveCalled, false);
  });

  it('falls back to download handler when Web Share with files is unsupported', async () => {
    const progress = createInitialProgress('2026-12-28');
    let downloadedFilename = '';
    let downloadedJson = '';
    let savedSettings: Settings | undefined;

    const result = await shareOrDownloadProgressBackup({
      ledger: testLedger,
      now: new Date('2026-12-28T09:00:00.000Z'),
      loadProgressFn: async () => progress,
      loadSettingsFn: async () => createDefaultSettings(),
      saveSettingsFn: async (next) => {
        savedSettings = next;
      },
      navigatorLike: {
        canShare: () => false,
      },
      downloadFallback: (json, filename) => {
        downloadedJson = json;
        downloadedFilename = filename;
      },
    });

    assert.equal(result.status, 'downloaded');
    assert.equal(downloadedFilename, 'learn-hub-progress-2026-12-28.json');
    assert.equal(JSON.parse(downloadedJson).app, 'learn-hub');
    assert.equal(savedSettings?.lastExportedAt, '2026-12-28T09:00:00.000Z');
  });

  it('rethrows non-AbortError failures from navigator.share', async () => {
    let caught: unknown;
    try {
      await exportBackupPayloadWithShareOrDownload('{}', 'test.json', {
        navigatorLike: {
          canShare: () => true,
          share: async () => {
            throw new Error('boom');
          },
        },
      });
    } catch (err) {
      caught = err;
    }
    assert.ok(caught instanceof Error);
    assert.match(caught.message, /boom/);
  });
});

describe('router #/review, #/practice, and #/dev/map support', () => {
  it('parses and formats #/review, #/practice, and #/dev/map routes cleanly', () => {
    assert.deepEqual(parseHashRoute('#/review'), { name: 'review' });
    assert.deepEqual(parseHashRoute('#/review?source=home'), { name: 'review' });
    assert.deepEqual(
      parseHashRoute('#/review?concepts=quarter-note-pulse,backbeat-gravity,quarter-note-pulse'),
      { name: 'review', conceptIds: ['quarter-note-pulse', 'backbeat-gravity'] },
    );
    assert.deepEqual(
      parseHashRoute('#/review?concepts=BAD!,quarter-note-pulse,../evil'),
      { name: 'review', conceptIds: ['quarter-note-pulse'] },
    );
    assert.deepEqual(parseHashRoute('#/review?concepts=BAD!'), { name: 'review' });
    assert.equal(routeToHash({ name: 'review' }), '#/review');
    assert.equal(
      routeToHash({ name: 'review', conceptIds: ['quarter-note-pulse', 'backbeat-gravity'] }),
      '#/review?concepts=quarter-note-pulse,backbeat-gravity',
    );
    assert.deepEqual(parseHashRoute('#/practice'), { name: 'practice' });
    assert.deepEqual(
      parseHashRoute('#/practice?concepts=quarter-note-pulse,backbeat-gravity'),
      { name: 'practice', conceptIds: ['quarter-note-pulse', 'backbeat-gravity'] },
    );
    assert.deepEqual(
      parseHashRoute('#/practice?concepts=BAD!,quarter-note-pulse,../evil'),
      { name: 'practice', conceptIds: ['quarter-note-pulse'] },
    );
    assert.deepEqual(parseHashRoute('#/practice?concepts=BAD!'), { name: 'practice' });
    assert.equal(routeToHash({ name: 'practice' }), '#/practice');
    assert.equal(
      routeToHash({ name: 'practice', conceptIds: ['quarter-note-pulse', 'backbeat-gravity'] }),
      '#/practice?concepts=quarter-note-pulse,backbeat-gravity',
    );
    assert.deepEqual(parseHashRoute('#/dev/map'), { name: 'dev-map' });
    assert.equal(routeToHash({ name: 'dev-map' }), '#/dev/map');
    assert.deepEqual(parseHashRoute('#/settings'), { name: 'settings' });
    assert.deepEqual(parseHashRoute('#/settings/feedback'), { name: 'settings-feedback' });
    assert.equal(routeToHash({ name: 'settings-feedback' }), '#/settings/feedback');
    assert.deepEqual(parseHashRoute('#/'), { name: 'home' });
    assert.deepEqual(parseHashRoute('#/review?course=drum-sequencing'), {
      name: 'review',
      courseId: 'drum-sequencing',
    });
    assert.deepEqual(
      parseHashRoute('#/review?course=drum-sequencing&concepts=quarter-note-pulse'),
      {
        name: 'review',
        courseId: 'drum-sequencing',
        conceptIds: ['quarter-note-pulse'],
      },
    );
    assert.equal(
      routeToHash({ name: 'review', courseId: 'drum-sequencing' }),
      '#/review?course=drum-sequencing',
    );
    assert.equal(
      routeToHash({
        name: 'practice',
        courseId: 'drum-sequencing',
        conceptIds: ['quarter-note-pulse'],
      }),
      '#/practice?course=drum-sequencing&concepts=quarter-note-pulse',
    );
  });

  it('migrates legacy settings without activeCourseId or reviewScope', () => {
    const parsed = SettingsSchema.parse({
      version: 1,
      githubOwner: 'FiniteZombie',
      githubRepo: 'learn-hub',
      dailyGoalXp: 30,
      cropStatusBarDefault: false,
    });
    assert.equal(parsed.activeCourseId, 'drum-sequencing');
    assert.equal(parsed.reviewScope, 'all');
  });
});
