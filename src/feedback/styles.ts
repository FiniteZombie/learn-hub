import type React from 'react';

export const COLORS = {
  bg: 'var(--bg)',
  surface: 'var(--surface)',
  surfaceAlt: 'var(--surface-alt)',
  border: 'var(--border)',
  borderStrong: 'var(--border-strong)',
  text: 'var(--text)',
  textMuted: 'var(--text-muted)',
  textSubtle: 'var(--muted)',
  good: 'var(--good)',
  goodBg: 'var(--good-bg-solid)',
  goodStrongBg: 'var(--good-strong)',
  goodInk: 'var(--good-ink)',
  warn: 'var(--warn)',
  warnBg: 'var(--warn-bg-solid)',
  warnInk: 'var(--warn-ink)',
  bad: 'var(--bad)',
  badBg: 'var(--bad-bg-solid)',
  badInk: 'var(--bad-ink)',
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
