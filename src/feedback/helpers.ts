import type {
  CompiledWhatsNew,
  FeedbackOutboxEntry,
  FeedbackTag,
  FeedbackTriageStatus,
} from '../contract/index.ts';
import type { DisplayFeedbackStatus } from './types.ts';

export const SHARE_TARGET_CACHE_NAME = 'learn-hub-share-target-v1';
export const SHARE_TARGET_META_PATH = '/__learn_hub_share__/meta.json';
export const OUTBOX_UPDATED_EVENT = 'learn-hub:outbox-updated';

export function notifyOutboxUpdated(): void {
  if (
    typeof window !== 'undefined' &&
    typeof window.dispatchEvent === 'function' &&
    typeof CustomEvent === 'function'
  ) {
    window.dispatchEvent(new CustomEvent(OUTBOX_UPDATED_EVENT));
  }
}

export const BUG_FEEDBACK_TAG_ORDER: readonly FeedbackTag[] = [
  'confusing',
  'boring',
  'too_easy',
  'too_hard',
  'answer_seems_wrong',
  'sounds_bad',
];

export const FEATURE_FEEDBACK_TAG_ORDER: readonly FeedbackTag[] = [
  'new_feature',
  'ux_improvement',
  'course_idea',
  'sandbox_tool',
];

export const FEEDBACK_TAG_ORDER: readonly FeedbackTag[] = BUG_FEEDBACK_TAG_ORDER;

export const FEEDBACK_TAG_LABELS: Record<FeedbackTag, string> = {
  confusing: 'confusing',
  boring: 'boring',
  too_easy: 'too easy',
  too_hard: 'too hard',
  answer_seems_wrong: 'answer seems wrong',
  sounds_bad: 'sounds bad',
  new_feature: 'new feature',
  ux_improvement: 'ux improvement',
  course_idea: 'course idea',
  sandbox_tool: 'sandbox tool',
};

export function generateFeedbackId(
  nowMs: number = Date.now(),
  random: () => number = Math.random,
): string {
  const timePart = Math.max(0, Math.floor(nowMs)).toString(36);
  const randPart = Math.floor(random() * 36 ** 6)
    .toString(36)
    .padStart(6, '0');
  return `fb-${timePart}-${randPart}`.slice(0, 64);
}

export function bytesToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export function utf8ToBase64(text: string): string {
  const encoded = new TextEncoder().encode(text);
  return bytesToBase64(encoded);
}

export function computeStatusBarCropHeight(height: number, dpr: number): number {
  if (!Number.isFinite(height) || height <= 1) return 0;
  const flooredHeight = Math.floor(height);
  const maxCrop = Math.floor(flooredHeight * 0.25);
  if (maxCrop <= 0) return 0;
  const safeDpr = Number.isFinite(dpr) && dpr > 0 ? dpr : 1;
  // Tiny test images skip the DPR pixel floor so most of the image stays intact.
  const desired =
    flooredHeight < 200
      ? Math.max(1, Math.round(flooredHeight * 0.045))
      : Math.max(Math.round(24 * safeDpr), Math.round(flooredHeight * 0.045));
  return Math.min(maxCrop, desired);
}

function extensionForMimeType(mimeType: string): string {
  const normalized = mimeType.toLowerCase();
  if (normalized === 'image/jpeg' || normalized === 'image/jpg') return 'jpg';
  if (normalized === 'image/webp') return 'webp';
  if (normalized === 'image/gif') return 'gif';
  return 'png';
}

export function sanitizeAttachmentFilename(
  rawName: string,
  index: number,
  mimeType: string,
): string {
  const ext = extensionForMimeType(mimeType);
  const trimmed = rawName.trim().toLowerCase();
  const base = trimmed.replace(/\.[^.]+$/, '').replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
  const safeBase = base.length > 0 ? base.slice(0, 40) : `image-${index + 1}`;
  return `${String(index + 1).padStart(2, '0')}-${safeBase}.${ext}`;
}

export function buildFeedbackFolder(
  entry: Pick<FeedbackOutboxEntry, 'id' | 'payload'>,
): string {
  const datePart = entry.payload.createdAt.slice(0, 10);
  return `inbox/${datePart}-${entry.id}`;
}

const FEEDBACK_FOLDER_DATE_RE = /^\d{4}-\d{2}-\d{2}-(.+)$/;

export function parseFeedbackBranchTriageMap(
  treePaths: readonly string[],
): Map<string, FeedbackTriageStatus> {
  const result = new Map<string, FeedbackTriageStatus>();

  for (const rawPath of treePaths) {
    const slashIndex = rawPath.indexOf('/');
    if (slashIndex <= 0) continue;
    const prefix = rawPath.slice(0, slashIndex);
    if (prefix !== 'inbox' && prefix !== 'processed') continue;

    const remainder = rawPath.slice(slashIndex + 1);
    const nextSlash = remainder.indexOf('/');
    const folder = nextSlash === -1 ? remainder : remainder.slice(0, nextSlash);
    if (folder.length === 0) continue;

    const status: FeedbackTriageStatus =
      prefix === 'processed' ? 'triaged' : 'awaiting_triage';
    const keys = [folder];
    const match = FEEDBACK_FOLDER_DATE_RE.exec(folder);
    if (match?.[1]) {
      keys.push(match[1]);
    }

    for (const key of keys) {
      // processed/ always takes precedence over inbox/ if an item exists in both.
      if (result.get(key) === 'triaged') continue;
      result.set(key, status);
    }
  }

  return result;
}

export function resolveDisplayFeedbackStatus(
  entry: FeedbackOutboxEntry,
  whatsNew: CompiledWhatsNew,
): DisplayFeedbackStatus {
  const matched = whatsNew.entries.find((item) => item.feedbackIds.includes(entry.id));
  if (matched) {
    return {
      state: 'shipped',
      shippedInVersion: matched.version ?? whatsNew.appVersion,
    };
  }
  if (entry.status === 'sent' && entry.triageStatus) {
    return { state: entry.triageStatus };
  }
  return { state: entry.status };
}
