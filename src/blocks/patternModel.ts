import { parseStepPattern } from '../contract/index.ts';
import type { DrumPattern, DrumTrackName, DrumVelocityChar } from '../contract/index.ts';

export const TRACK_DISPLAY_ORDER: readonly DrumTrackName[] = [
  'open_hat',
  'hat',
  'rim',
  'clap',
  'snare',
  'tom',
  'kick',
];

export const TRACK_FOCUS_ORDER: readonly DrumTrackName[] = [
  'kick',
  'snare',
  'tom',
  'clap',
  'rim',
  'hat',
  'open_hat',
];

export const EMPTY_STEP_PATTERN = '....|....|....|....';

export function formatStepPattern(steps: readonly DrumVelocityChar[]): string {
  return [
    steps.slice(0, 4).join(''),
    steps.slice(4, 8).join(''),
    steps.slice(8, 12).join(''),
    steps.slice(12, 16).join(''),
  ].join('|');
}

export function formatSwingChip(swing: number): string {
  if (swing <= 0) {
    return 'straight';
  }
  const pct = Math.round(50 + swing * (50 / 3));
  return `swing ${pct}%`;
}

export const TRACK_SHORT_LABELS: Record<DrumTrackName, string> = {
  kick: 'kick',
  snare: 'snare',
  tom: 'tom',
  clap: 'clap',
  rim: 'rim',
  hat: 'hat',
  open_hat: 'o-hat',
};

export interface ParsedTrackRow {
  track: DrumTrackName;
  steps: DrumVelocityChar[];
}

export function parsePatternTracks(pattern: DrumPattern): ParsedTrackRow[] {
  const rows: ParsedTrackRow[] = [];
  for (const track of TRACK_DISPLAY_ORDER) {
    const raw = pattern[track];
    if (raw !== undefined) {
      rows.push({
        track,
        steps: parseStepPattern(raw),
      });
    }
  }
  return rows;
}

export interface VelocityVisualMeta {
  label: string;
  sizePx: number;
  borderRadius: string;
  backgroundColor: string;
  border: string;
}

export function getVelocityVisualMeta(token: DrumVelocityChar): VelocityVisualMeta {
  switch (token) {
    case 'X':
      return {
        label: 'accent',
        sizePx: 11,
        borderRadius: '2px',
        backgroundColor: 'var(--accent-fill)',
        border: '1.5px solid var(--accent-border)',
      };
    case 'x':
      return {
        label: 'hit',
        sizePx: 8,
        borderRadius: '9999px',
        backgroundColor: 'var(--hit-fill)',
        border: '1px solid var(--hit-border)',
      };
    case 'g':
      return {
        label: 'ghost',
        sizePx: 6,
        borderRadius: '9999px',
        backgroundColor: 'transparent',
        border: '1.5px solid var(--ghost-border)',
      };
    case '.':
      return {
        label: 'rest',
        sizePx: 3,
        borderRadius: '9999px',
        backgroundColor: 'var(--rest-dot)',
        border: 'none',
      };
  }
}
