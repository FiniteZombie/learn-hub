import type React from 'react';

export const COLORS = {
  bg: '#0f172a',
  surface: '#1e293b',
  surfaceElevated: '#273449',
  border: '#475569',
  borderSubtle: '#334155',
  text: '#f8fafc',
  textMuted: '#cbd5e1',
  textDim: '#94a3b8',
  // Colorblind-safe semantic palette: blue/cyan = good, red = bad, amber = warning.
  good: '#38bdf8',
  goodStrong: '#0284c7',
  goodBg: '#082f49',
  bad: '#f87171',
  badStrong: '#dc2626',
  badBg: '#450a0a',
  warn: '#fbbf24',
  warnStrong: '#d97706',
  warnBg: '#451a03',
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
  paddingBottom: 'max(4px, env(safe-area-inset-bottom))',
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
    ? '#334155'
    : tone === 'warn'
      ? COLORS.warnStrong
      : COLORS.goodStrong;
  const border = disabled
    ? '#475569'
    : tone === 'warn'
      ? COLORS.warn
      : COLORS.good;
  const color = disabled ? COLORS.textDim : '#f8fafc';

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
