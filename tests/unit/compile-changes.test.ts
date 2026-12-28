import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { compileChanges, deriveAppVersion } from '../../scripts/compile-changes.ts';
import { formatWhatsNewTimestamp } from '../../src/app/whatsNew.ts';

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
  it('compiles the real changes/ directory in newest-first chronological order', () => {
    const result = compileChanges({
      changesDir: path.join(process.cwd(), 'changes'),
      appVersion: '0.1.0',
    });

    assert.equal(result.ok, true);
    if (!result.ok) return;
    const entries = result.whatsNew.entries;
    assert.ok(entries.some((e) => e.slug === 'initial-loop'));
    assert.ok(entries.some((e) => e.slug === 'whats-new-timestamps-sorting'));
    assert.ok(entries.every((e) => e.timestamp !== undefined));

    for (let i = 1; i < entries.length; i += 1) {
      const prev = entries[i - 1]!;
      const curr = entries[i]!;
      assert.ok(
        Date.parse(prev.timestamp!) >= Date.parse(curr.timestamp!),
        `Expected ${prev.slug} (${prev.timestamp}) to be >= ${curr.slug} (${curr.timestamp})`,
      );
    }

    const prePhase1Idx = entries.findIndex((e) => e.slug === 'pre-phase1-ci-hardening');
    const homeHeaderIdx = entries.findIndex((e) => e.slug === 'home-header-ready-to-drum');
    assert.ok(prePhase1Idx >= 0 && homeHeaderIdx > prePhase1Idx);
    assert.equal(entries[homeHeaderIdx]?.date, '2026-12-27');
  });

  it('sorts entries newest-first by epoch ms across mixed timezone offsets and same-day timestamps', () => {
    withTempChanges(
      {
        'older.yaml':
          'date: "2026-12-20"\ntimestamp: "2026-12-20T23:59:59Z"\nsummary: older item\nfeedbackIds: []\n',
        'plus-offset-earlier.yaml':
          'date: "2026-12-28"\ntimestamp: "2026-12-28T09:00:00+02:00"\nsummary: 07:00 utc\nfeedbackIds: []\n',
        'utc-middle.yaml':
          'date: "2026-12-28"\ntimestamp: "2026-12-28T08:00:00Z"\nsummary: 08:00 utc\nfeedbackIds: []\n',
        'minus-offset-latest.yaml':
          'date: "2026-12-28"\ntimestamp: "2026-12-28T00:30:00-08:00"\nsummary: 08:30 utc\nfeedbackIds: [fb-1]\n',
        'no-timestamp-same-day.yaml':
          'date: "2026-12-28"\nsummary: falls back to midnight utc\nfeedbackIds: []\n',
      },
      (dir) => {
        const result = compileChanges({ changesDir: dir, appVersion: '0.2.0' });
        assert.equal(result.ok, true);
        if (!result.ok) return;
        assert.deepEqual(
          result.whatsNew.entries.map((e) => e.slug),
          [
            'minus-offset-latest',
            'utc-middle',
            'plus-offset-earlier',
            'no-timestamp-same-day',
            'older',
          ],
        );
        assert.deepEqual(result.whatsNew.entries[0]?.feedbackIds, ['fb-1']);
      },
    );
  });

  it('uses deterministic date and slug tie-breakers when timestamps are equal or omitted', () => {
    withTempChanges(
      {
        'older.yaml': 'date: "2026-12-20"\nsummary: older item\nfeedbackIds: []\n',
        'zeta.yaml': 'date: "2026-12-27"\nsummary: zeta item\nfeedbackIds: [fb-2]\n',
        'alpha.yaml': 'date: "2026-12-27"\nsummary: alpha item\nfeedbackIds: [fb-1]\n',
        'ts-b.yaml':
          'date: "2026-12-27"\ntimestamp: "2026-12-27T12:00:00Z"\nsummary: ts b\nfeedbackIds: []\n',
        'ts-a.yaml':
          'date: "2026-12-27"\ntimestamp: "2026-12-27T12:00:00+00:00"\nsummary: ts a\nfeedbackIds: []\n',
        'ts-date-tie.yaml':
          'date: "2026-12-28"\ntimestamp: "2026-12-27T12:00:00Z"\nsummary: newer date field\nfeedbackIds: []\n',
      },
      (dir) => {
        const result = compileChanges({ changesDir: dir, appVersion: '0.2.0' });
        assert.equal(result.ok, true);
        if (!result.ok) return;
        assert.deepEqual(
          result.whatsNew.entries.map((e) => e.slug),
          ['ts-date-tie', 'ts-a', 'ts-b', 'alpha', 'zeta', 'older'],
        );
        assert.deepEqual(result.whatsNew.entries[3]?.feedbackIds, ['fb-1']);
      },
    );
  });

  it('accepts optional timestamp formats with explicit timezone and rejects invalid ones', () => {
    withTempChanges(
      {
        'minutes-only.yaml':
          'date: "2026-12-28"\ntimestamp: "2026-12-28T09:15Z"\nsummary: minutes only\n',
        'millis.yaml':
          'date: "2026-12-28"\ntimestamp: "2026-12-28T09:15:30.123+05:30"\nsummary: millis\n',
      },
      (dir) => {
        assert.equal(compileChanges({ changesDir: dir, appVersion: '0.1.0' }).ok, true);
      },
    );

    const invalidTimestamps = [
      '2026-12-28T09:15:30',
      '2026-12-28 09:15:30Z',
      '2026-13-01T09:15:30Z',
      '2026-12-28T25:00:00Z',
      'not-a-timestamp',
    ];
    for (const badTs of invalidTimestamps) {
      withTempChanges(
        {
          'bad-ts.yaml': `date: "2026-12-28"\ntimestamp: "${badTs}"\nsummary: bad ts\n`,
        },
        (dir) => {
          assert.equal(
            compileChanges({ changesDir: dir, appVersion: '0.1.0' }).ok,
            false,
            `Expected timestamp "${badTs}" to fail validation`,
          );
        },
      );
    }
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

describe('formatWhatsNewTimestamp', () => {
  it('falls back to entry.date when timestamp is absent or unparseable', () => {
    assert.equal(formatWhatsNewTimestamp({ date: '2026-12-27' }), '2026-12-27');
    assert.equal(
      formatWhatsNewTimestamp({ date: '2026-12-27', timestamp: 'invalid' }),
      '2026-12-27',
    );
  });

  it('formats timestamps as local 24-hour YYYY-MM-DD · HH:MM matching local date', () => {
    const pad2 = (n: number): string => String(n).padStart(2, '0');
    const expectedLocal = (iso: string): string => {
      const d = new Date(iso);
      return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} · ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
    };

    const utcIso = '2026-12-28T06:20:12Z';
    const offsetIso = '2026-12-27T22:20:12-08:00';
    const paddedIso = '2026-01-05T03:04:00Z';

    assert.equal(
      formatWhatsNewTimestamp({ date: '2026-12-27', timestamp: utcIso }),
      expectedLocal(utcIso),
    );
    assert.equal(
      formatWhatsNewTimestamp({ date: '2026-12-27', timestamp: offsetIso }),
      formatWhatsNewTimestamp({ date: '2026-12-27', timestamp: utcIso }),
    );
    assert.match(
      formatWhatsNewTimestamp({ date: '2026-01-05', timestamp: paddedIso }),
      /^\d{4}-\d{2}-\d{2} · \d{2}:\d{2}$/,
    );
    assert.equal(
      formatWhatsNewTimestamp({ date: '2026-01-05', timestamp: paddedIso }),
      expectedLocal(paddedIso),
    );
  });
});
