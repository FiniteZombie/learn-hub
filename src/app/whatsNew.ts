import type { CompiledWhatsNewEntry } from '../contract/index.ts';

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function formatWhatsNewTimestamp(
  entry: Pick<CompiledWhatsNewEntry, 'date' | 'timestamp'>,
): string {
  if (!entry.timestamp) {
    return entry.date;
  }
  const parsed = new Date(entry.timestamp);
  if (Number.isNaN(parsed.getTime())) {
    return entry.date;
  }
  const year = parsed.getFullYear();
  const month = pad2(parsed.getMonth() + 1);
  const day = pad2(parsed.getDate());
  const hours = pad2(parsed.getHours());
  const minutes = pad2(parsed.getMinutes());
  return `${year}-${month}-${day} · ${hours}:${minutes}`;
}
