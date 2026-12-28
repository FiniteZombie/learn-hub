import { openDB } from 'idb';
import type { DBSchema, IDBPDatabase } from 'idb';
import {
  FeedbackOutboxEntrySchema,
  ProgressStateSchema,
  SettingsSchema,
} from '../contract/index.ts';
import type {
  FeedbackOutboxEntry,
  IdsLedger,
  ProgressState,
  Settings,
} from '../contract/index.ts';
import {
  clearStaleSkippedHashes,
  createDefaultSettings,
  createInitialProgress,
  migrateProgressWithLedger,
  refillDailyHearts,
  refundWrongAnswerHeart,
  toLocalDateString,
} from '../engine/runner.ts';
import {
  buildProgressBackupFilename,
  createProgressBackupEnvelope,
  exportBackupPayloadWithShareOrDownload,
  parseProgressBackupJson,
  serializeProgressBackup,
} from './backup.ts';
import type { ShareNavigatorLike } from './backup.ts';

export {
  buildProgressBackupFilename,
  createProgressBackupEnvelope,
  exportBackupPayloadWithShareOrDownload,
  parseProgressBackupJson,
  serializeProgressBackup,
};
export type { ShareNavigatorLike };

const DB_NAME = 'learn-hub-db';
const DB_VERSION = 1;
const PROGRESS_KEY = 'current';
const SETTINGS_KEY = 'current';

interface ProgressRecord {
  id: string;
  data: ProgressState;
}

interface SettingsRecord {
  id: string;
  data: Settings;
}

interface LearnHubDbSchema extends DBSchema {
  progress: {
    key: string;
    value: ProgressRecord;
  };
  settings: {
    key: string;
    value: SettingsRecord;
  };
  outbox: {
    key: string;
    value: FeedbackOutboxEntry;
  };
}

export interface StoragePersistResult {
  supported: boolean;
  persisted: boolean;
}

export interface AppFeedbackStoreAdapter {
  getSettings: () => Promise<Settings>;
  listOutbox: () => Promise<FeedbackOutboxEntry[]>;
  putOutbox: (entry: FeedbackOutboxEntry) => Promise<void>;
  onAnswerSeemsWrong?: (context: {
    lessonId?: string;
    stepId?: string;
    itemContentHash?: string;
  }) => void | Promise<void>;
}

let dbPromise: Promise<IDBPDatabase<LearnHubDbSchema>> | null = null;

function getDb(): Promise<IDBPDatabase<LearnHubDbSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<LearnHubDbSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('progress')) {
          db.createObjectStore('progress', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('outbox')) {
          db.createObjectStore('outbox', { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}

export async function requestPersistentStorage(
  storageApi?: { persist?: () => Promise<boolean> },
): Promise<boolean> {
  const api =
    storageApi ??
    (typeof navigator !== 'undefined' ? navigator.storage : undefined);
  if (!api || typeof api.persist !== 'function') {
    return false;
  }
  try {
    return await api.persist();
  } catch {
    return false;
  }
}

export async function loadProgress(
  ledger: IdsLedger,
  itemHashes: Record<string, string> = {},
  today: string = toLocalDateString(),
): Promise<ProgressState> {
  const db = await getDb();
  const record = await db.get('progress', PROGRESS_KEY);

  let state: ProgressState;
  let dirty = false;

  if (record?.data) {
    const parsed = ProgressStateSchema.safeParse(record.data);
    if (parsed.success) {
      state = parsed.data;
    } else {
      state = createInitialProgress(today);
      dirty = true;
    }
  } else {
    state = createInitialProgress(today);
    dirty = true;
  }

  const migrated = migrateProgressWithLedger(state, ledger);
  state = migrated.progress;
  dirty = dirty || migrated.changed;

  const refilled = refillDailyHearts(state, today);
  state = refilled.progress;
  dirty = dirty || refilled.changed;

  const cleared = clearStaleSkippedHashes(state, itemHashes);
  state = cleared.progress;
  dirty = dirty || cleared.changed;

  if (dirty) {
    await db.put('progress', { id: PROGRESS_KEY, data: state });
  }

  return state;
}

export async function saveProgress(progress: ProgressState): Promise<void> {
  const validated = ProgressStateSchema.parse(progress);
  const db = await getDb();
  await db.put('progress', { id: PROGRESS_KEY, data: validated });
}

export async function loadSettings(): Promise<Settings> {
  const db = await getDb();
  const record = await db.get('settings', SETTINGS_KEY);
  if (!record?.data) {
    const defaults = createDefaultSettings();
    await db.put('settings', { id: SETTINGS_KEY, data: defaults });
    return defaults;
  }
  const parsed = SettingsSchema.safeParse(record.data);
  if (!parsed.success) {
    const defaults = createDefaultSettings();
    await db.put('settings', { id: SETTINGS_KEY, data: defaults });
    return defaults;
  }
  return parsed.data;
}

export async function saveSettings(settings: Settings): Promise<void> {
  const validated = SettingsSchema.parse(settings);
  const db = await getDb();
  await db.put('settings', { id: SETTINGS_KEY, data: validated });
}

export async function listOutbox(): Promise<FeedbackOutboxEntry[]> {
  const db = await getDb();
  const raw = await db.getAll('outbox');
  const valid: FeedbackOutboxEntry[] = [];
  for (const item of raw) {
    const parsed = FeedbackOutboxEntrySchema.safeParse(item);
    if (parsed.success) {
      valid.push(parsed.data);
    }
  }
  return valid.sort((a, b) => b.queuedAt.localeCompare(a.queuedAt));
}

export async function putOutbox(entry: FeedbackOutboxEntry): Promise<void> {
  const validated = FeedbackOutboxEntrySchema.parse(entry);
  const db = await getDb();
  await db.put('outbox', validated);
}

export async function deleteOutbox(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('outbox', id);
}

export async function exportProgressJson(
  ledger: IdsLedger,
  itemHashes: Record<string, string> = {},
  exportedAt?: string,
): Promise<string> {
  const progress = await loadProgress(ledger, itemHashes);
  return serializeProgressBackup(progress, exportedAt);
}

export async function importProgressJson(
  json: string,
  ledger: IdsLedger,
  itemHashes: Record<string, string> = {},
  today: string = toLocalDateString(),
): Promise<ProgressState> {
  const cleared = parseProgressBackupJson(json, ledger, itemHashes, today);
  await saveProgress(cleared);
  return cleared;
}

export interface ShareOrDownloadBackupOptions {
  ledger: IdsLedger;
  itemHashes?: Record<string, string>;
  now?: Date;
  navigatorLike?: ShareNavigatorLike;
  downloadFallback?: (json: string, filename: string) => void;
  // Injectable for unit tests without IndexedDB.
  loadProgressFn?: () => Promise<ProgressState>;
  loadSettingsFn?: () => Promise<Settings>;
  saveSettingsFn?: (settings: Settings) => Promise<void>;
}

export type ShareOrDownloadBackupResult =
  | { status: 'cancelled' }
  | { status: 'shared' | 'downloaded'; exportedAt: string; filename: string; settings: Settings };

export async function shareOrDownloadProgressBackup(
  options: ShareOrDownloadBackupOptions,
): Promise<ShareOrDownloadBackupResult> {
  const itemHashes = options.itemHashes ?? {};
  const now = options.now ?? new Date();
  const exportedAt = now.toISOString();
  const filename = buildProgressBackupFilename(exportedAt);
  const progress = options.loadProgressFn
    ? await options.loadProgressFn()
    : await loadProgress(options.ledger, itemHashes, toLocalDateString(now));
  const json = serializeProgressBackup(progress, exportedAt);

  const outcome = await exportBackupPayloadWithShareOrDownload(json, filename, {
    ...(options.navigatorLike ? { navigatorLike: options.navigatorLike } : {}),
    ...(options.downloadFallback ? { downloadFallback: options.downloadFallback } : {}),
  });

  if (outcome === 'cancelled') {
    return { status: 'cancelled' };
  }

  const currentSettings = options.loadSettingsFn
    ? await options.loadSettingsFn()
    : await loadSettings();
  const { backupNudgeDismissedAt: _dismissed, ...restSettings } = currentSettings;
  const updatedSettings: Settings = {
    ...restSettings,
    lastExportedAt: exportedAt,
  };
  if (options.saveSettingsFn) {
    await options.saveSettingsFn(updatedSettings);
  } else {
    await saveSettings(updatedSettings);
  }

  return {
    status: outcome,
    exportedAt,
    filename,
    settings: updatedSettings,
  };
}

export function createFeedbackStoreAdapter(options: {
  ledger: IdsLedger;
  itemHashes?: Record<string, string>;
  onProgressUpdated?: (progress: ProgressState) => void;
}): AppFeedbackStoreAdapter {
  const itemHashes = options.itemHashes ?? {};
  return {
    getSettings: loadSettings,
    listOutbox,
    putOutbox,
    onAnswerSeemsWrong: async (context) => {
      const current = await loadProgress(options.ledger, itemHashes);
      const updated = refundWrongAnswerHeart(
        current,
        context.stepId,
        context.itemContentHash,
      );
      await saveProgress(updated);
      options.onProgressUpdated?.(updated);
    },
  };
}
