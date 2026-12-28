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
        backgroundColor: '#38bdf8',
        border: '1.5px solid #e0f2fe',
      };
    case 'x':
      return {
        label: 'hit',
        sizePx: 8,
        borderRadius: '9999px',
        backgroundColor: '#0ea5e9',
        border: '1px solid #7dd3fc',
      };
    case 'g':
      return {
        label: 'ghost',
        sizePx: 6,
        borderRadius: '9999px',
        backgroundColor: 'transparent',
        border: '1.5px solid #94a3b8',
      };
    case '.':
      return {
        label: 'rest',
        sizePx: 3,
        borderRadius: '9999px',
        backgroundColor: '#475569',
        border: 'none',
      };
  }
}
