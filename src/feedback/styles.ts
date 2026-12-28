import type React from 'react';

export const COLORS = {
  bg: '#0f172a',
  surface: '#1e293b',
  surfaceAlt: '#0b1220',
  border: '#334155',
  borderStrong: '#475569',
  text: '#f8fafc',
  textMuted: '#cbd5e1',
  textSubtle: '#94a3b8',
  good: '#38bdf8',
  goodBg: '#0c4a6e',
  goodStrongBg: '#0284c7',
  warn: '#fbbf24',
  warnBg: '#451a03',
  bad: '#f87171',
  badBg: '#450a0a',
} as const;

export const touchButtonBase: React.CSSProperties = {
  minHeight: '48px',
  minWidth: '48px',
  boxSizing: 'border-box',
  touchAction: 'manipulation',
  userSelect: 'none',
  WebkitTouchCallout: 'none',
  fontFamily: 'inherit',
  cursor: 'pointer',
};

export function preventContextMenu(event: React.MouseEvent | React.TouchEvent): void {
  event.preventDefault();
}
