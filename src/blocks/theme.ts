import type React from 'react';

export const COLORS = {
  bg: 'var(--bg)',
  surface: 'var(--surface)',
  surfaceElevated: 'var(--surface-elevated)',
  border: 'var(--border)',
  borderSubtle: 'var(--border-subtle)',
  text: 'var(--text)',
  textMuted: 'var(--text-muted)',
  textDim: 'var(--muted)',
  // Colorblind-safe semantic palette: blue/cyan = good, red = bad, amber = warning.
  good: 'var(--good)',
  goodStrong: 'var(--good-strong)',
  goodBg: 'var(--good-bg-solid)',
  goodInk: 'var(--good-ink)',
  bad: 'var(--bad)',
  badStrong: 'var(--bad-strong)',
  badBg: 'var(--bad-bg-solid)',
  badInk: 'var(--bad-ink)',
  warn: 'var(--warn)',
  warnStrong: 'var(--warn-strong)',
  warnBg: 'var(--warn-bg-solid)',
  warnInk: 'var(--warn-ink)',
  kbWhiteCap: 'var(--kb-white-cap)',
  kbWhiteInk: 'var(--kb-white-ink)',
  kbBlackCap: 'var(--kb-black-cap)',
  kbBlackInk: 'var(--kb-black-ink)',
  disabledBg: 'var(--disabled-bg)',
  disabledBorder: 'var(--disabled-border)',
} as const;

export const TOUCH_BASE_STYLE: React.CSSProperties = {
  minHeight: '48px',
  minWidth: '48px',
  touchAction: 'manipulation',
  userSelect: 'none',
  WebkitUserSelect: 'none',
  WebkitTouchCallout: 'none',
  boxSizing: 'border-box',
  fontFamily: 'inherit',
};

export const BLOCK_SHELL_STYLE: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  flex: 1,
  minHeight: '100%',
  width: '100%',
  maxWidth: '100%',
  boxSizing: 'border-box',
  gap: '16px',
  overflowX: 'hidden',
  WebkitTouchCallout: 'none',
  userSelect: 'none',
  WebkitUserSelect: 'none',
};

export const BLOCK_TOP_AREA_STYLE: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '12px',
  width: '100%',
  minWidth: 0,
};

export const BLOCK_FOOTER_STYLE: React.CSSProperties = {
  marginTop: 'auto',
  paddingTop: '12px',
  paddingBottom: '4px',
  display: 'flex',
  flexDirection: 'column',
  gap: '10px',
  width: '100%',
};

export function primaryButtonStyle(
  tone: 'neutral' | 'good' | 'warn',
  disabled: boolean,
): React.CSSProperties {
  const bg = disabled
    ? COLORS.disabledBg
    : tone === 'warn'
      ? COLORS.warnStrong
      : COLORS.goodStrong;
  const border = disabled
    ? COLORS.disabledBorder
    : tone === 'warn'
      ? COLORS.warn
      : COLORS.good;
  const color = disabled
    ? COLORS.textDim
    : tone === 'warn'
      ? COLORS.warnInk
      : COLORS.goodInk;

  return {
    ...TOUCH_BASE_STYLE,
    width: '100%',
    padding: '12px 16px',
    borderRadius: '12px',
    border: `2px solid ${border}`,
    backgroundColor: bg,
    color,
    fontSize: '1rem',
    fontWeight: 700,
    letterSpacing: '0.01em',
    cursor: disabled ? 'not-allowed' : 'pointer',
    textTransform: 'lowercase',
  };
}

export function secondaryButtonStyle(active = false): React.CSSProperties {
  return {
    ...TOUCH_BASE_STYLE,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    padding: '10px 14px',
    borderRadius: '10px',
    border: active ? `2px solid ${COLORS.good}` : `1px solid ${COLORS.border}`,
    backgroundColor: active ? COLORS.goodBg : COLORS.surfaceElevated,
    color: COLORS.text,
    fontSize: '0.9375rem',
    fontWeight: 600,
    cursor: 'pointer',
    textTransform: 'lowercase',
  };
}
