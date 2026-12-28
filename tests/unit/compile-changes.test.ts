import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { compileChanges, deriveAppVersion } from '../../scripts/compile-changes.ts';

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

  it('derives advancing appVersion from base major.minor and compiled entry count', () => {
    assert.equal(deriveAppVersion('0.1.0', 1), '0.1.1');
    assert.equal(deriveAppVersion('0.1.0', 4), '0.1.4');
    assert.equal(deriveAppVersion('1.2.9-beta.1', 3), '1.2.3');
    assert.throws(() => deriveAppVersion('invalid', 1));
    assert.throws(() => deriveAppVersion('0.1.0', -1));
    assert.throws(() => deriveAppVersion('0.1.0', 1.5));

    withTempChanges(
      { 'first.yaml': 'date: "2026-12-27"\nsummary: first change\nfeedbackIds: []\n' },
      (dir) => {
        const firstPass = compileChanges({ changesDir: dir, appVersion: '0.1.0' });
        assert.equal(firstPass.ok, true);
        if (!firstPass.ok) return;
        const v1 = deriveAppVersion('0.1.0', firstPass.whatsNew.entries.length);
        const compiled1 = compileChanges({ changesDir: dir, appVersion: v1 });
        assert.equal(compiled1.ok, true);
        if (!compiled1.ok) return;
        assert.equal(compiled1.whatsNew.appVersion, '0.1.1');

        writeFileSync(
          path.join(dir, 'second.yaml'),
          'date: "2026-12-27"\nsummary: second change\nfeedbackIds: []\n',
        );
        const secondPass = compileChanges({ changesDir: dir, appVersion: '0.1.0' });
        assert.equal(secondPass.ok, true);
        if (!secondPass.ok) return;
        const v2 = deriveAppVersion('0.1.0', secondPass.whatsNew.entries.length);
        const compiled2 = compileChanges({ changesDir: dir, appVersion: v2 });
        assert.equal(compiled2.ok, true);
        if (!compiled2.ok) return;
        assert.equal(compiled2.whatsNew.appVersion, '0.1.2');
      },
    );
  });
});
