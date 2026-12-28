import type { FeedbackOutboxEntry } from '../contract/index.ts';
import { buildFeedbackFolder, notifyOutboxUpdated, utf8ToBase64 } from './helpers.ts';
import type { FeedbackStoreAdapter } from './types.ts';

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
