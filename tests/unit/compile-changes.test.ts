import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { compileChanges } from '../../scripts/compile-changes.ts';

function withTempChanges(files: Record<string, string>, fn: (dir: string) => void): void {
  const dir = mkdtempSync(path.join(tmpdir(), 'learn-hub-chg-'));
  try {
    for (const [name, content] of Object.entries(files)) {
      writeFileSync(path.join(dir, name), content);
    }
    fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe('compile-changes', () => {
  it('compiles the real changes/ directory cleanly', () => {
    const result = compileChanges({
      changesDir: path.join(process.cwd(), 'changes'),
      appVersion: '0.1.0',
    });

    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.ok(result.whatsNew.entries.some((e) => e.slug === 'initial-loop'));
  });

  it('sorts entries newest date first then slug ascending and preserves feedbackIds', () => {
    withTempChanges(
      {
        'older.yaml': 'date: "2026-12-20"\nsummary: older item\nfeedbackIds: []\n',
        'zeta.yaml': 'date: "2026-12-27"\nsummary: zeta item\nfeedbackIds: [fb-2]\n',
        'alpha.yaml': 'date: "2026-12-27"\nsummary: alpha item\nfeedbackIds: [fb-1]\n',
      },
      (dir) => {
        const result = compileChanges({ changesDir: dir, appVersion: '0.2.0' });
        assert.equal(result.ok, true);
        if (!result.ok) return;
        assert.deepEqual(
          result.whatsNew.entries.map((e) => e.slug),
          ['alpha', 'zeta', 'older'],
        );
        assert.deepEqual(result.whatsNew.entries[0]?.feedbackIds, ['fb-1']);
      },
    );
  });

  it('fails on empty directory, invalid slug, bad date, or missing summary', () => {
    withTempChanges({}, (dir) => {
      assert.equal(compileChanges({ changesDir: dir, appVersion: '0.1.0' }).ok, false);
    });

    withTempChanges(
      { 'Bad Slug.yaml': 'date: "2026-12-27"\nsummary: bad slug\n' },
      (dir) => {
        assert.equal(compileChanges({ changesDir: dir, appVersion: '0.1.0' }).ok, false);
      },
    );

    withTempChanges(
      { 'bad-date.yaml': 'date: "12/27/2026"\nsummary: bad date\n' },
      (dir) => {
        assert.equal(compileChanges({ changesDir: dir, appVersion: '0.1.0' }).ok, false);
      },
    );

    withTempChanges(
      { 'no-summary.yaml': 'date: "2026-12-27"\n' },
      (dir) => {
        assert.equal(compileChanges({ changesDir: dir, appVersion: '0.1.0' }).ok, false);
      },
    );
  });
});
