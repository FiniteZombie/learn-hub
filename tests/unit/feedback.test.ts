import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CompiledWhatsNewSchema,
  FeedbackIdSchema,
  FeedbackKindSchema,
  FeedbackOutboxEntrySchema,
  FeedbackPayloadSchema,
  FeedbackSourceSchema,
  FeedbackTagSchema,
  FeedbackTriageStatusSchema,
  SettingsSchema,
  type FeedbackOutboxEntry,
  type Settings,
} from '../../src/contract/index.ts';
import {
  ANTIGRAVITY_JOB_MODES,
  ANTIGRAVITY_JOB_MODE_META,
  buildAntigravityDeepLink,
  buildAntigravityJobPrompt,
} from '../../src/feedback/antigravityJob.ts';
import {
  BUG_FEEDBACK_TAG_ORDER,
  FEATURE_FEEDBACK_TAG_ORDER,
  FEEDBACK_TAG_LABELS,
  FEEDBACK_TAG_ORDER,
  buildFeedbackFolder,
  computeStatusBarCropHeight,
  generateFeedbackId,
  parseFeedbackBranchTriageMap,
  resolveDisplayFeedbackStatus,
  sanitizeAttachmentFilename,
  utf8ToBase64,
} from '../../src/feedback/helpers.ts';
import { processImageFile } from '../../src/feedback/diagnostics.ts';
import { consumeSharedImages } from '../../src/feedback/shareTarget.ts';
import {
  flushFeedbackOutbox,
  syncFeedbackTriageStatus,
} from '../../src/feedback/upload.ts';
import type { FeedbackStoreAdapter } from '../../src/feedback/types.ts';

function decodeBase64Utf8(base64: string): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function createMemoryStore(
  initialSettings: Partial<Settings>,
  initialOutbox: FeedbackOutboxEntry[],
): { store: FeedbackStoreAdapter; getOutbox: () => FeedbackOutboxEntry[] } {
  const settings = SettingsSchema.parse({ version: 1, ...initialSettings });
  const outbox = new Map<string, FeedbackOutboxEntry>(
    initialOutbox.map((entry) => [entry.id, entry]),
  );

  return {
    store: {
      getSettings: async () => settings,
      listOutbox: async () => Array.from(outbox.values()),
      putOutbox: async (entry) => {
        outbox.set(entry.id, entry);
      },
    },
    getOutbox: () => Array.from(outbox.values()),
  };
}

function makeSampleEntry(overrides?: {
  id?: string;
  note?: string;
  status?: FeedbackOutboxEntry['status'];
  attachments?: FeedbackOutboxEntry['attachments'];
}): FeedbackOutboxEntry {
  const id = overrides?.id ?? 'fb-test-001';
  const attachments = overrides?.attachments ?? [
    {
      filename: '01-screen.png',
      mimeType: 'image/png',
      croppedStatusBar: true,
      base64Data: utf8ToBase64('fake-png-bytes'),
    },
  ];
  const payload = FeedbackPayloadSchema.parse({
    id,
    createdAt: '2026-12-28T03:20:00.000Z',
    source: 'share_target',
    tags: ['confusing', 'sounds_bad'],
    note: overrides?.note ?? 'hi-hat felt harsh — naïve test 🥁',
    attachments: attachments.map((att) => ({
      filename: att.filename,
      mimeType: att.mimeType,
      croppedStatusBar: att.croppedStatusBar,
    })),
    diagnostics: {
      appVersion: '0.1.0',
      route: '#/lesson/placeholder-loop',
      lessonId: 'placeholder-loop',
      stepId: 'step-01',
      itemAttempts: { 'step-01': 2 },
      viewport: { width: 410, height: 914 },
      dpr: 3.125,
      safeAreaInsets: { top: 44, right: 0, bottom: 24, left: 0 },
      standalone: true,
    },
  });

  return FeedbackOutboxEntrySchema.parse({
    id,
    payload,
    attachments,
    status: overrides?.status ?? 'queued',
    queuedAt: '2026-12-28T03:20:00.000Z',
    retryCount: 0,
  });
}

describe('feedback helpers and validation', () => {
  it('generates lowercase IDs matching FeedbackIdSchema', () => {
    const id = generateFeedbackId(1798428000000, () => 0.42);
    assert.equal(FeedbackIdSchema.safeParse(id).success, true);
    assert.equal(id, id.toLowerCase());
  });

  it('encodes UTF-8 strings (accents, em dash, emoji) losslessly to base64', () => {
    const sample = 'snare velocity: café — 16th note 🥁';
    const encoded = utf8ToBase64(sample);
    assert.equal(decodeBase64Utf8(encoded), sample);
  });

  it('computes safe status-bar crop heights for real phones and tiny test images', () => {
    assert.equal(computeStatusBarCropHeight(2856, 3.125), 129);
    assert.equal(computeStatusBarCropHeight(1000, 3), 72);
    assert.equal(computeStatusBarCropHeight(10, 3.125), 1);
    assert.equal(computeStatusBarCropHeight(1, 3.125), 0);
  });

  it('sanitizes attachment filenames and matches the output mime extension', () => {
    assert.equal(
      sanitizeAttachmentFilename('My Screenshot!.HEIC', 0, 'image/png'),
      '01-my-screenshot.png',
    );
    assert.equal(
      sanitizeAttachmentFilename('', 2, 'image/jpeg'),
      '03-image-3.jpg',
    );
  });

  it('builds inbox folder path using UTC date prefix and feedback ID', () => {
    const entry = makeSampleEntry({ id: 'fb-abc-123' });
    assert.equal(buildFeedbackFolder(entry), 'inbox/2026-12-28-fb-abc-123');
  });

  it('validates feedback kind, source, feature tags, and legacy kind default', () => {
    assert.equal(FeedbackKindSchema.parse('bug'), 'bug');
    assert.equal(FeedbackKindSchema.parse('feature'), 'feature');
    assert.equal(FeedbackKindSchema.safeParse('question').success, false);

    assert.equal(FeedbackSourceSchema.parse('flag_button'), 'flag_button');
    assert.equal(FeedbackSourceSchema.parse('share_target'), 'share_target');
    assert.equal(FeedbackSourceSchema.parse('settings'), 'settings');
    assert.equal(FeedbackSourceSchema.safeParse('unknown').success, false);

    const base = {
      id: 'fb-split-001',
      createdAt: '2026-12-28T12:00:00.000Z',
      source: 'settings' as const,
      note: 'add a metronome count-in',
      diagnostics: {
        appVersion: '0.1.0',
        route: '#/settings',
        itemAttempts: {},
        viewport: { width: 360, height: 800 },
        dpr: 2.625,
        safeAreaInsets: { top: 0, right: 0, bottom: 0, left: 0 },
      },
    };

    const legacyParsed = FeedbackPayloadSchema.parse({
      ...base,
      source: 'flag_button',
      tags: ['confusing'],
    });
    assert.equal(legacyParsed.kind, 'bug');

    const explicitBug = FeedbackPayloadSchema.parse({
      ...base,
      kind: 'bug',
      tags: ['sounds_bad'],
    });
    assert.equal(explicitBug.kind, 'bug');
    assert.equal(explicitBug.source, 'settings');

    const featureParsed = FeedbackPayloadSchema.parse({
      ...base,
      kind: 'feature',
      tags: ['new_feature', 'ux_improvement', 'course_idea', 'sandbox_tool'],
    });
    assert.equal(featureParsed.kind, 'feature');
    assert.equal(featureParsed.source, 'settings');
    assert.deepEqual(featureParsed.tags, [
      'new_feature',
      'ux_improvement',
      'course_idea',
      'sandbox_tool',
    ]);

    assert.equal(FeedbackTagSchema.safeParse('invalid_tag').success, false);
  });

  it('exports disjoint bug/feature tag orders covering all schema tags with lowercase labels', () => {
    assert.deepEqual(FEEDBACK_TAG_ORDER, BUG_FEEDBACK_TAG_ORDER);
    assert.deepEqual(BUG_FEEDBACK_TAG_ORDER, [
      'confusing',
      'boring',
      'too_easy',
      'too_hard',
      'answer_seems_wrong',
      'sounds_bad',
    ]);
    assert.deepEqual(FEATURE_FEEDBACK_TAG_ORDER, [
      'new_feature',
      'ux_improvement',
      'course_idea',
      'sandbox_tool',
    ]);

    const bugSet = new Set(BUG_FEEDBACK_TAG_ORDER);
    const featureSet = new Set(FEATURE_FEEDBACK_TAG_ORDER);
    for (const tag of featureSet) {
      assert.equal(bugSet.has(tag), false);
    }

    const combined = [...BUG_FEEDBACK_TAG_ORDER, ...FEATURE_FEEDBACK_TAG_ORDER].sort();
    assert.deepEqual(combined, [...FeedbackTagSchema.options].sort());

    for (const tag of FeedbackTagSchema.options) {
      const label = FEEDBACK_TAG_LABELS[tag];
      assert.ok(label.length > 0);
      assert.equal(label, label.toLowerCase());
    }
  });
});

describe('flushFeedbackOutbox', () => {
  it('uploads attachments then feedback.json to the feedback branch with exact headers', async () => {
    const entry = makeSampleEntry({ id: 'fb-upload-01' });
    const { store, getOutbox } = createMemoryStore(
      { githubPat: 'ghp_test_token', githubOwner: 'FiniteZombie', githubRepo: 'learn-hub' },
      [entry],
    );

    const calls: Array<{ url: string; init: RequestInit }> = [];
    const fakeFetch: typeof fetch = async (input, init) => {
      calls.push({ url: String(input), init: init ?? {} });
      return new Response(JSON.stringify({ content: { path: 'ok' } }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    const result = await flushFeedbackOutbox(store, fakeFetch);
    assert.equal(calls.length, 2);

    const [attCall, jsonCall] = calls;
    assert.ok(attCall && jsonCall);
    assert.equal(
      attCall.url,
      'https://api.github.com/repos/FiniteZombie/learn-hub/contents/inbox/2026-12-28-fb-upload-01/01-screen.png',
    );
    assert.equal(
      jsonCall.url,
      'https://api.github.com/repos/FiniteZombie/learn-hub/contents/inbox/2026-12-28-fb-upload-01/feedback.json',
    );

    for (const call of calls) {
      assert.equal(call.init.method, 'PUT');
      const headers = call.init.headers as Record<string, string>;
      assert.equal(headers.Authorization, 'Bearer ghp_test_token');
      assert.equal(headers.Accept, 'application/vnd.github+json');
      assert.equal(headers['Content-Type'], 'application/json');
    }

    const attBody = JSON.parse(String(attCall.init.body)) as {
      branch: string;
      content: string;
      message: string;
    };
    assert.equal(attBody.branch, 'feedback');
    assert.equal(decodeBase64Utf8(attBody.content), 'fake-png-bytes');
    assert.match(attBody.message, /fb-upload-01/);

    const jsonBody = JSON.parse(String(jsonCall.init.body)) as {
      branch: string;
      content: string;
      message: string;
    };
    assert.equal(jsonBody.branch, 'feedback');
    const decodedPayload = JSON.parse(decodeBase64Utf8(jsonBody.content)) as unknown;
    const parsedPayload = FeedbackPayloadSchema.parse(decodedPayload);
    assert.equal(parsedPayload.id, 'fb-upload-01');
    assert.equal(parsedPayload.note, entry.payload.note);
    assert.equal(parsedPayload.attachments[0]?.croppedStatusBar, true);

    const saved = getOutbox()[0];
    assert.ok(saved);
    assert.equal(saved.status, 'sent');
    assert.ok(saved.sentAt);
    assert.equal(saved.lastError, undefined);
    assert.equal(result[0]?.status, 'sent');
  });

  it('leaves queued items untouched when githubPat is missing', async () => {
    const entry = makeSampleEntry({ id: 'fb-no-pat' });
    const { store, getOutbox } = createMemoryStore({ githubPat: undefined }, [entry]);

    let fetchCalls = 0;
    const fakeFetch: typeof fetch = async () => {
      fetchCalls += 1;
      return new Response('{}', { status: 200 });
    };

    const result = await flushFeedbackOutbox(store, fakeFetch);
    assert.equal(fetchCalls, 0);
    assert.equal(result[0]?.status, 'queued');
    assert.equal(getOutbox()[0]?.status, 'queued');
  });

  it('leaves queued items untouched when navigator.onLine is false', async () => {
    const entry = makeSampleEntry({ id: 'fb-offline' });
    const { store } = createMemoryStore({ githubPat: 'ghp_test_token' }, [entry]);

    const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    Object.defineProperty(globalThis, 'navigator', {
      value: { onLine: false },
      configurable: true,
    });

    try {
      let fetchCalls = 0;
      const fakeFetch: typeof fetch = async () => {
        fetchCalls += 1;
        return new Response('{}', { status: 200 });
      };

      const result = await flushFeedbackOutbox(store, fakeFetch);
      assert.equal(fetchCalls, 0);
      assert.equal(result[0]?.status, 'queued');
    } finally {
      if (originalNavigator) {
        Object.defineProperty(globalThis, 'navigator', originalNavigator);
      } else {
        delete (globalThis as { navigator?: Navigator }).navigator;
      }
    }
  });

  it('marks entry failed and increments retryCount on non-2xx API response', async () => {
    const entry = makeSampleEntry({ id: 'fb-fail-01', attachments: [] });
    const { store, getOutbox } = createMemoryStore({ githubPat: 'ghp_bad' }, [entry]);

    const fakeFetch: typeof fetch = async () =>
      new Response('Bad credentials', { status: 401 });

    await flushFeedbackOutbox(store, fakeFetch);
    const saved = getOutbox()[0];
    assert.ok(saved);
    assert.equal(saved.status, 'failed');
    assert.equal(saved.retryCount, 1);
    assert.match(saved.lastError ?? '', /401/);
  });

  it('retries failed entries and clears lastError on success', async () => {
    const failed = FeedbackOutboxEntrySchema.parse({
      ...makeSampleEntry({ id: 'fb-retry-01', attachments: [] }),
      status: 'failed',
      retryCount: 1,
      lastError: 'github api 500',
    });
    const sentAlready = makeSampleEntry({
      id: 'fb-already-sent',
      status: 'sent',
      attachments: [],
    });

    const { store, getOutbox } = createMemoryStore({ githubPat: 'ghp_ok' }, [
      failed,
      sentAlready,
    ]);

    const calledUrls: string[] = [];
    const fakeFetch: typeof fetch = async (input) => {
      calledUrls.push(String(input));
      return new Response('{}', { status: 201 });
    };

    await flushFeedbackOutbox(store, fakeFetch);
    assert.equal(calledUrls.length, 1);
    assert.match(calledUrls[0] ?? '', /fb-retry-01\/feedback\.json$/);

    const updated = getOutbox().find((item) => item.id === 'fb-retry-01');
    assert.ok(updated);
    assert.equal(updated.status, 'sent');
    assert.equal(updated.lastError, undefined);
  });
});

describe('resolveDisplayFeedbackStatus', () => {
  it('returns shipped with matched entry version or fallback appVersion', () => {
    const whatsNew = CompiledWhatsNewSchema.parse({
      schemaVersion: 1,
      appVersion: '0.3.0',
      entries: [
        {
          slug: 'bigger-cells',
          date: '2026-12-28',
          summary: 'bigger sequencer cells',
          feedbackIds: ['fb-shipped-v'],
          placeholders: [],
          version: '0.2.5',
        },
        {
          slug: 'fallback-ver',
          date: '2026-12-28',
          summary: 'tighter copy',
          feedbackIds: ['fb-shipped-app'],
          placeholders: [],
        },
      ],
    });

    const shippedWithVersion = resolveDisplayFeedbackStatus(
      makeSampleEntry({ id: 'fb-shipped-v', status: 'sent', attachments: [] }),
      whatsNew,
    );
    assert.deepEqual(shippedWithVersion, {
      state: 'shipped',
      shippedInVersion: '0.2.5',
    });

    const shippedFallback = resolveDisplayFeedbackStatus(
      makeSampleEntry({ id: 'fb-shipped-app', status: 'sent', attachments: [] }),
      whatsNew,
    );
    assert.deepEqual(shippedFallback, {
      state: 'shipped',
      shippedInVersion: '0.3.0',
    });

    const stillQueued = resolveDisplayFeedbackStatus(
      makeSampleEntry({ id: 'fb-not-yet', status: 'queued', attachments: [] }),
      whatsNew,
    );
    assert.deepEqual(stillQueued, { state: 'queued' });
  });

  it('enforces precedence: shipped > triaged > awaiting_triage > sent > queued/failed', () => {
    const whatsNew = CompiledWhatsNewSchema.parse({
      schemaVersion: 1,
      appVersion: '0.4.0',
      entries: [
        {
          slug: 'shipped-fix',
          date: '2026-12-28',
          summary: 'fixed timing',
          feedbackIds: ['fb-all'],
          placeholders: [],
          version: '0.4.0',
        },
      ],
    });

    const shippedOverridesTriaged = FeedbackOutboxEntrySchema.parse({
      ...makeSampleEntry({ id: 'fb-all', status: 'sent', attachments: [] }),
      triageStatus: 'triaged',
      triageCheckedAt: '2026-12-28T10:00:00.000Z',
    });
    assert.deepEqual(resolveDisplayFeedbackStatus(shippedOverridesTriaged, whatsNew), {
      state: 'shipped',
      shippedInVersion: '0.4.0',
    });

    const triaged = FeedbackOutboxEntrySchema.parse({
      ...makeSampleEntry({ id: 'fb-triaged', status: 'sent', attachments: [] }),
      triageStatus: 'triaged',
    });
    assert.deepEqual(resolveDisplayFeedbackStatus(triaged, whatsNew), {
      state: 'triaged',
    });

    const awaiting = FeedbackOutboxEntrySchema.parse({
      ...makeSampleEntry({ id: 'fb-awaiting', status: 'sent', attachments: [] }),
      triageStatus: 'awaiting_triage',
    });
    assert.deepEqual(resolveDisplayFeedbackStatus(awaiting, whatsNew), {
      state: 'awaiting_triage',
    });

    const sentOnly = makeSampleEntry({ id: 'fb-sent', status: 'sent', attachments: [] });
    assert.deepEqual(resolveDisplayFeedbackStatus(sentOnly, whatsNew), {
      state: 'sent',
    });

    const queuedWithStaleTriage = FeedbackOutboxEntrySchema.parse({
      ...makeSampleEntry({ id: 'fb-queued', status: 'queued', attachments: [] }),
      triageStatus: 'awaiting_triage',
    });
    assert.deepEqual(resolveDisplayFeedbackStatus(queuedWithStaleTriage, whatsNew), {
      state: 'queued',
    });

    const failedWithStaleTriage = FeedbackOutboxEntrySchema.parse({
      ...makeSampleEntry({ id: 'fb-failed', status: 'failed', attachments: [] }),
      triageStatus: 'triaged',
    });
    assert.deepEqual(resolveDisplayFeedbackStatus(failedWithStaleTriage, whatsNew), {
      state: 'failed',
    });
  });
});

describe('FeedbackOutboxEntrySchema triage fields', () => {
  it('supports optional triageStatus and triageCheckedAt while staying backwards compatible', () => {
    assert.equal(FeedbackTriageStatusSchema.parse('awaiting_triage'), 'awaiting_triage');
    assert.equal(FeedbackTriageStatusSchema.parse('triaged'), 'triaged');
    assert.equal(FeedbackTriageStatusSchema.safeParse('shipped').success, false);

    const legacy = makeSampleEntry({ id: 'fb-legacy', status: 'sent', attachments: [] });
    assert.equal(legacy.triageStatus, undefined);
    assert.equal(legacy.triageCheckedAt, undefined);

    const withTriage = FeedbackOutboxEntrySchema.parse({
      ...legacy,
      triageStatus: 'triaged',
      triageCheckedAt: '2026-12-28T12:34:56.000Z',
    });
    assert.equal(withTriage.triageStatus, 'triaged');
    assert.equal(withTriage.triageCheckedAt, '2026-12-28T12:34:56.000Z');
  });
});

describe('parseFeedbackBranchTriageMap', () => {
  it('maps inbox/ to awaiting_triage and processed/ to triaged with processed winning', () => {
    const map = parseFeedbackBranchTriageMap([
      'README.md',
      'inbox/',
      'inbox/2026-12-28-fb-inbox-01/feedback.json',
      'inbox/2026-12-28-fb-inbox-01/attachments/01-screen.png',
      'inbox/2026-12-28-fb-both-01/feedback.json',
      'processed/2026-12-28-fb-both-01/feedback.json',
      'processed/2026-12-28-fb-done-01/01-shot.png',
      'inbox/2026-12-28-fb-both-01/late-duplicate.png',
      'processed/fb-nodate/feedback.json',
      'other/2026-12-28-fb-ignore/feedback.json',
    ]);

    assert.equal(map.get('fb-inbox-01'), 'awaiting_triage');
    assert.equal(map.get('2026-12-28-fb-inbox-01'), 'awaiting_triage');
    assert.equal(map.get('fb-both-01'), 'triaged');
    assert.equal(map.get('2026-12-28-fb-both-01'), 'triaged');
    assert.equal(map.get('fb-done-01'), 'triaged');
    assert.equal(map.get('2026-12-28-fb-done-01'), 'triaged');
    assert.equal(map.get('fb-nodate'), 'triaged');
    assert.equal(map.get('fb-ignore'), undefined);
  });
});

describe('syncFeedbackTriageStatus', () => {
  it('updates sent entries from the feedback branch recursive git tree', async () => {
    const inboxEntry = makeSampleEntry({
      id: 'fb-in-01',
      status: 'sent',
      attachments: [],
    });
    const processedEntry = makeSampleEntry({
      id: 'fb-done-01',
      status: 'sent',
      attachments: [],
    });
    const unmatchedSent = FeedbackOutboxEntrySchema.parse({
      ...makeSampleEntry({ id: 'fb-missing', status: 'sent', attachments: [] }),
      triageStatus: 'awaiting_triage',
    });
    const queuedEntry = makeSampleEntry({
      id: 'fb-queued-01',
      status: 'queued',
      attachments: [],
    });

    const { store, getOutbox } = createMemoryStore(
      { githubPat: 'ghp_tree_ok', githubOwner: 'FiniteZombie', githubRepo: 'learn-hub' },
      [inboxEntry, processedEntry, unmatchedSent, queuedEntry],
    );

    const calls: Array<{ url: string; init: RequestInit }> = [];
    const fakeFetch: typeof fetch = async (input, init) => {
      calls.push({ url: String(input), init: init ?? {} });
      return new Response(
        JSON.stringify({
          tree: [
            { path: 'inbox/2026-12-28-fb-in-01/feedback.json' },
            { path: 'processed/2026-12-28-fb-done-01/feedback.json' },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    };

    const result = await syncFeedbackTriageStatus(store, fakeFetch);
    assert.equal(result.checked, true);
    assert.equal(result.error, undefined);
    assert.equal(calls.length, 1);
    assert.equal(
      calls[0]?.url,
      'https://api.github.com/repos/FiniteZombie/learn-hub/git/trees/feedback?recursive=1',
    );
    assert.equal(calls[0]?.init.method, 'GET');
    assert.equal(calls[0]?.init.cache, 'no-store');
    const headers = calls[0]?.init.headers as Record<string, string>;
    assert.equal(headers.Authorization, 'Bearer ghp_tree_ok');
    assert.equal(headers.Accept, 'application/vnd.github+json');

    const byId = new Map(getOutbox().map((item) => [item.id, item]));
    assert.equal(byId.get('fb-in-01')?.triageStatus, 'awaiting_triage');
    assert.ok(byId.get('fb-in-01')?.triageCheckedAt);
    assert.equal(byId.get('fb-done-01')?.triageStatus, 'triaged');
    assert.ok(byId.get('fb-done-01')?.triageCheckedAt);
    assert.equal(byId.get('fb-missing')?.triageStatus, 'awaiting_triage');
    assert.equal(byId.get('fb-queued-01')?.triageStatus, undefined);
  });

  it('preserves existing triageStatus on 401/500 responses and network errors', async () => {
    const entry = FeedbackOutboxEntrySchema.parse({
      ...makeSampleEntry({ id: 'fb-keep', status: 'sent', attachments: [] }),
      triageStatus: 'awaiting_triage',
      triageCheckedAt: '2026-12-28T05:00:00.000Z',
    });

    for (const status of [401, 500]) {
      const { store, getOutbox } = createMemoryStore({ githubPat: 'ghp_test' }, [entry]);
      const result = await syncFeedbackTriageStatus(
        store,
        async () => new Response('error', { status }),
      );
      assert.equal(result.checked, false);
      assert.match(result.error ?? '', new RegExp(String(status)));
      assert.equal(getOutbox()[0]?.triageStatus, 'awaiting_triage');
      assert.equal(getOutbox()[0]?.triageCheckedAt, '2026-12-28T05:00:00.000Z');
    }

    const { store, getOutbox } = createMemoryStore({ githubPat: 'ghp_test' }, [entry]);
    const result = await syncFeedbackTriageStatus(store, async () => {
      throw new Error('network down');
    });
    assert.equal(result.checked, false);
    assert.match(result.error ?? '', /network down/);
    assert.equal(getOutbox()[0]?.triageStatus, 'awaiting_triage');
  });

  it('skips network calls when offline, PAT is missing, or no sent entries exist', async () => {
    const sent = makeSampleEntry({ id: 'fb-sent-skip', status: 'sent', attachments: [] });
    const queued = makeSampleEntry({ id: 'fb-q-skip', status: 'queued', attachments: [] });

    let fetchCalls = 0;
    const countingFetch: typeof fetch = async () => {
      fetchCalls += 1;
      return new Response('{}', { status: 200 });
    };

    const noPat = createMemoryStore({ githubPat: undefined }, [sent]);
    const noPatResult = await syncFeedbackTriageStatus(noPat.store, countingFetch);
    assert.equal(noPatResult.checked, false);
    assert.equal(fetchCalls, 0);

    const noSent = createMemoryStore({ githubPat: 'ghp_ok' }, [queued]);
    const noSentResult = await syncFeedbackTriageStatus(noSent.store, countingFetch);
    assert.equal(noSentResult.checked, false);
    assert.equal(fetchCalls, 0);

    const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    Object.defineProperty(globalThis, 'navigator', {
      value: { onLine: false },
      configurable: true,
    });
    try {
      const offline = createMemoryStore({ githubPat: 'ghp_ok' }, [sent]);
      const offlineResult = await syncFeedbackTriageStatus(offline.store, countingFetch);
      assert.equal(offlineResult.checked, false);
      assert.equal(fetchCalls, 0);
    } finally {
      if (originalNavigator) {
        Object.defineProperty(globalThis, 'navigator', originalNavigator);
      } else {
        delete (globalThis as { navigator?: Navigator }).navigator;
      }
    }
  });
});

describe('antigravityJob prompt and deep link builders', () => {
  it('exports lowercase mode metadata for both, triage, and dev', () => {
    assert.deepEqual(ANTIGRAVITY_JOB_MODES, ['both', 'triage', 'dev']);
    for (const mode of ANTIGRAVITY_JOB_MODES) {
      const meta = ANTIGRAVITY_JOB_MODE_META[mode];
      assert.equal(meta.label, meta.label.toLowerCase());
      assert.equal(meta.shortDesc, meta.shortDesc.toLowerCase());
      assert.equal(meta.recommendedSetup, meta.recommendedSetup.toLowerCase());
    }
    assert.equal(ANTIGRAVITY_JOB_MODE_META.both.recommendedSetup, 'gemini neon (high) · /swarm');
    assert.equal(ANTIGRAVITY_JOB_MODE_META.dev.recommendedSetup, 'gemini neon (high) · /swarm');
    assert.equal(
      ANTIGRAVITY_JOB_MODE_META.triage.recommendedSetup,
      'orchestrator (neon + helium) · single session',
    );
  });

  it('builds triage, dev, and both prompts with expected instructions and awaiting ids', () => {
    const triage = buildAntigravityJobPrompt('triage', {
      awaitingTriageIds: ['fb-1', 'fb-2'],
    });
    assert.equal(triage.startsWith('/swarm '), false);
    assert.match(triage, /\.agents\/skills\/feedback-triage\/SKILL\.md/);
    assert.equal(triage.includes('roadmap/plan.yaml'), false);
    assert.match(triage, /origin\/feedback/);
    assert.match(triage, /backlog/);
    assert.match(triage, /processed\//);
    assert.match(triage, /do not write app code/i);
    assert.match(triage, /fb-1, fb-2/);

    const dev = buildAntigravityJobPrompt('dev', { owner: 'alice', repo: 'beats' });
    assert.equal(dev.startsWith('/swarm '), true);
    assert.match(dev, /alice\/beats/);
    assert.match(dev, /needs-you/);
    assert.match(dev, /blocked/);
    assert.match(dev, /backlog/);
    assert.match(dev, /kaizen/);
    assert.equal(dev.includes('plan-update'), false);
    assert.match(dev, /changes\/<slug>\.yaml/);
    assert.match(dev, /gh pr merge --auto --squash --delete-branch/);

    const both = buildAntigravityJobPrompt('both', { awaitingTriageIds: ['fb-9'] });
    assert.equal(both.startsWith('/swarm '), true);
    assert.match(both, /\.agents\/skills\/feedback-triage\/SKILL\.md/);
    assert.match(both, /processed\//);
    assert.match(both, /FiniteZombie\/learn-hub/);
    assert.match(both, /backlog/);
    assert.match(both, /kaizen/);
    assert.equal(both.includes('roadmap/plan.yaml'), false);
    assert.match(both, /@verifier/);
    assert.match(both, /fb-9/);
  });

  it('round-trips deep link prompt encoding via decodeURIComponent', () => {
    const prompt = buildAntigravityJobPrompt('both', {
      awaitingTriageIds: ['fb-abc-123'],
    });
    const url = buildAntigravityDeepLink(prompt);
    assert.equal(url.startsWith('antigravity://open?prompt='), true);
    const encoded = url.slice('antigravity://open?prompt='.length);
    assert.equal(decodeURIComponent(encoded), prompt);
  });
});

describe('consumeSharedImages and processImageFile', () => {
  it('reconstructs shared files from Cache API and deletes them after reading', async () => {
    const store = new Map<string, Response>();
    const fakeCache = {
      match: async (key: string) => store.get(key),
      delete: async (key: string) => store.delete(key),
    };
    const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
    Object.defineProperty(globalThis, 'window', {
      value: {
        caches: {
          open: async (name: string) => {
            assert.equal(name, 'learn-hub-share-target-v1');
            return fakeCache;
          },
        },
      },
      configurable: true,
    });

    try {
      store.set(
        '/__learn_hub_share__/meta.json',
        new Response(
          JSON.stringify({
            files: [
              {
                key: '/__learn_hub_share__/img-0',
                name: 'shot.png',
                type: 'image/png',
              },
            ],
          }),
          { headers: { 'Content-Type': 'application/json' } },
        ),
      );
      store.set(
        '/__learn_hub_share__/img-0',
        new Response('png-payload', { headers: { 'Content-Type': 'image/png' } }),
      );

      const files = await consumeSharedImages();
      assert.equal(files.length, 1);
      assert.equal(files[0]?.name, 'shot.png');
      assert.equal(files[0]?.type, 'image/png');
      assert.equal(await files[0]?.text(), 'png-payload');
      assert.equal(store.size, 0);
      assert.deepEqual(await consumeSharedImages(), []);
    } finally {
      if (originalWindow) {
        Object.defineProperty(globalThis, 'window', originalWindow);
      } else {
        delete (globalThis as { window?: Window }).window;
      }
    }
  });

  it('keeps full bytes with croppedStatusBar=false when cropping is disabled', async () => {
    const file = new File(['raw-image-bytes'], 'My Shot.png', { type: 'image/png' });
    const processed = await processImageFile(file, 0, false);
    assert.equal(processed.filename, '01-my-shot.png');
    assert.equal(processed.mimeType, 'image/png');
    assert.equal(processed.croppedStatusBar, false);
    assert.equal(decodeBase64Utf8(processed.base64Data), 'raw-image-bytes');
  });
});
