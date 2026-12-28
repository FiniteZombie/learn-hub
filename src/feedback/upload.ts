import type { FeedbackOutboxEntry } from '../contract/index.ts';
import {
  buildFeedbackFolder,
  notifyOutboxUpdated,
  parseFeedbackBranchTriageMap,
  utf8ToBase64,
} from './helpers.ts';
import type { FeedbackStoreAdapter, SyncTriageStatusResult } from './types.ts';

async function putGitHubFile(
  fetchImpl: typeof fetch,
  url: string,
  pat: string,
  message: string,
  contentBase64: string,
): Promise<void> {
  const response = await fetchImpl(url, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${pat}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      message,
      content: contentBase64,
      branch: 'feedback',
    }),
  });

  if (!response.ok) {
    const detail = (await response.text().catch(() => '')).trim();
    const suffix = detail.length > 0 ? `: ${detail.slice(0, 200)}` : '';
    throw new Error(`github api ${response.status}${suffix}`);
  }
}

export async function flushFeedbackOutbox(
  store: FeedbackStoreAdapter,
  fetchImpl: typeof fetch = fetch,
): Promise<FeedbackOutboxEntry[]> {
  const settings = await store.getSettings();
  const pat = settings.githubPat?.trim();
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;

  if (!pat || offline) {
    return store.listOutbox();
  }

  const entries = await store.listOutbox();
  const owner = encodeURIComponent(settings.githubOwner);
  const repo = encodeURIComponent(settings.githubRepo);

  for (const entry of entries) {
    if (entry.status !== 'queued' && entry.status !== 'failed') {
      continue;
    }

    const folder = buildFeedbackFolder(entry);
    const baseUrl = `https://api.github.com/repos/${owner}/${repo}/contents/${folder}`;

    try {
      for (const att of entry.attachments) {
        await putGitHubFile(
          fetchImpl,
          `${baseUrl}/${encodeURIComponent(att.filename)}`,
          pat,
          `feedback(${entry.id}): attach ${att.filename}`,
          att.base64Data,
        );
      }

      const payloadJson = JSON.stringify(entry.payload, null, 2);
      await putGitHubFile(
        fetchImpl,
        `${baseUrl}/feedback.json`,
        pat,
        `feedback(${entry.id}): submit feedback.json`,
        utf8ToBase64(payloadJson),
      );

      const sentEntry: FeedbackOutboxEntry = {
        ...entry,
        status: 'sent',
        sentAt: new Date().toISOString(),
      };
      delete sentEntry.lastError;
      await store.putOutbox(sentEntry);
      notifyOutboxUpdated();
    } catch (error) {
      const errorMessage =
        error instanceof Error && error.message.trim().length > 0
          ? error.message.trim()
          : 'upload failed';
      const failedEntry: FeedbackOutboxEntry = {
        ...entry,
        status: 'failed',
        retryCount: entry.retryCount + 1,
        lastError: errorMessage,
      };
      await store.putOutbox(failedEntry);
      notifyOutboxUpdated();
    }
  }

  return store.listOutbox();
}

export async function syncFeedbackTriageStatus(
  store: FeedbackStoreAdapter,
  fetchImpl: typeof fetch = fetch,
): Promise<SyncTriageStatusResult> {
  const settings = await store.getSettings();
  const pat = settings.githubPat?.trim();
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;

  if (!pat || offline) {
    return { entries: await store.listOutbox(), checked: false };
  }

  const entries = await store.listOutbox();
  const sentEntries = entries.filter((entry) => entry.status === 'sent');
  if (sentEntries.length === 0) {
    return { entries, checked: false };
  }

  const owner = encodeURIComponent(settings.githubOwner);
  const repo = encodeURIComponent(settings.githubRepo);
  const url = `https://api.github.com/repos/${owner}/${repo}/git/trees/feedback?recursive=1`;

  let treePaths: string[];
  try {
    const response = await fetchImpl(url, {
      method: 'GET',
      cache: 'no-store',
      headers: {
        Authorization: `Bearer ${pat}`,
        Accept: 'application/vnd.github+json',
      },
    });

    if (!response.ok) {
      const detail = (await response.text().catch(() => '')).trim();
      const suffix = detail.length > 0 ? `: ${detail.slice(0, 200)}` : '';
      return {
        entries,
        checked: false,
        error: `github api ${response.status}${suffix}`,
      };
    }

    const body = (await response.json()) as { tree?: Array<{ path?: unknown }> };
    if (!Array.isArray(body?.tree)) {
      return { entries, checked: false, error: 'invalid git tree response' };
    }
    treePaths = body.tree
      .map((node) => node.path)
      .filter((path): path is string => typeof path === 'string');
  } catch (error) {
    const message =
      error instanceof Error && error.message.trim().length > 0
        ? error.message.trim()
        : 'triage sync failed';
    return { entries, checked: false, error: message };
  }

  const triageMap = parseFeedbackBranchTriageMap(treePaths);
  const checkedAt = new Date().toISOString();
  let changed = false;

  for (const entry of sentEntries) {
    const dateFolder = `${entry.payload.createdAt.slice(0, 10)}-${entry.id}`;
    const nextStatus = triageMap.get(entry.id) ?? triageMap.get(dateFolder);
    if (!nextStatus) continue;

    const updated: FeedbackOutboxEntry = {
      ...entry,
      triageStatus: nextStatus,
      triageCheckedAt: checkedAt,
    };
    await store.putOutbox(updated);
    changed = true;
  }

  if (changed) {
    notifyOutboxUpdated();
  }

  return { entries: await store.listOutbox(), checked: true };
}
