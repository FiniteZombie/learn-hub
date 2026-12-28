import {
  ProgressBackupEnvelopeSchema,
  ProgressBackupInputSchema,
  ProgressStateSchema,
} from '../contract/index.ts';
import type {
  IdsLedger,
  ProgressBackupEnvelope,
  ProgressState,
} from '../contract/index.ts';
import {
  clearStaleSkippedHashes,
  migrateProgressWithLedger,
  refillDailyHearts,
  toLocalDateString,
} from '../engine/runner.ts';

export interface ShareNavigatorLike {
  canShare?: (data: { files?: File[] }) => boolean;
  share?: (data: { title?: string; files?: File[] }) => Promise<void>;
}

export function buildProgressBackupFilename(exportedAtIso: string): string {
  const datePart = /^\d{4}-\d{2}-\d{2}/.exec(exportedAtIso)?.[0] ?? exportedAtIso.slice(0, 10);
  const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(datePart) ? datePart : toLocalDateString();
  return `learn-hub-progress-${safeDate}.json`;
}

export function createProgressBackupEnvelope(
  progress: ProgressState,
  exportedAt: string = new Date().toISOString(),
): ProgressBackupEnvelope {
  const validatedProgress = ProgressStateSchema.parse(progress);
  return ProgressBackupEnvelopeSchema.parse({
    app: 'learn-hub',
    formatVersion: 1,
    exportedAt,
    progress: validatedProgress,
  });
}

export function serializeProgressBackup(
  progress: ProgressState,
  exportedAt: string = new Date().toISOString(),
): string {
  return JSON.stringify(createProgressBackupEnvelope(progress, exportedAt), null, 2);
}

export function parseProgressBackupJson(
  json: string,
  ledger: IdsLedger,
  itemHashes: Record<string, string> = {},
  today: string = toLocalDateString(),
): ProgressState {
  const raw: unknown = JSON.parse(json);
  const parsed = ProgressBackupInputSchema.parse(raw);
  const progress = 'progress' in parsed ? parsed.progress : parsed;
  const migrated = migrateProgressWithLedger(progress, ledger).progress;
  const refilled = refillDailyHearts(migrated, today).progress;
  return clearStaleSkippedHashes(refilled, itemHashes).progress;
}

function defaultDownloadJson(json: string, filename: string): void {
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export async function exportBackupPayloadWithShareOrDownload(
  json: string,
  filename: string,
  options: {
    navigatorLike?: ShareNavigatorLike;
    downloadFallback?: (json: string, filename: string) => void;
  } = {},
): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const nav =
    options.navigatorLike ?? (typeof navigator !== 'undefined' ? navigator : undefined);

  if (nav && typeof nav.canShare === 'function' && typeof nav.share === 'function') {
    const file = new File([json], filename, { type: 'application/json' });
    if (nav.canShare({ files: [file] })) {
      try {
        await nav.share({ title: 'learn-hub progress', files: [file] });
        return 'shared';
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return 'cancelled';
        }
        throw err;
      }
    }
  }

  const download = options.downloadFallback ?? defaultDownloadJson;
  download(json, filename);
  return 'downloaded';
}
