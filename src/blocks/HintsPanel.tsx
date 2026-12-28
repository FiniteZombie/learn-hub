import { useState } from 'react';
import { COLORS, secondaryButtonStyle } from './theme.ts';

export interface HintsPanelProps {
  hints?: readonly string[];
}

export function HintsPanel({ hints }: HintsPanelProps) {
  const [revealedCount, setRevealedCount] = useState(0);

  if (!hints || hints.length === 0) {
    return null;
  }

  const remaining = hints.length - revealedCount;
  const visibleHints = hints.slice(0, revealedCount);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', width: '100%' }}>
      {remaining > 0 ? (
        <button
          type="button"
          data-testid="show-hint-button"
          onClick={() => setRevealedCount((count) => Math.min(hints.length, count + 1))}
          style={{
            ...secondaryButtonStyle(false),
            alignSelf: 'flex-start',
            borderColor: COLORS.warn,
            color: COLORS.warn,
          }}
        >
          <span aria-hidden="true">!</span>
          <span>{revealedCount === 0 ? 'show hint' : `show hint (${remaining} left)`}</span>
        </button>
      ) : null}

      {visibleHints.length > 0 ? (
        <div
          data-testid="hints-list"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
            padding: '10px 12px',
            borderRadius: '10px',
            backgroundColor: COLORS.warnBg,
            border: `1px solid ${COLORS.warn}`,
            color: COLORS.text,
            fontSize: '0.875rem',
            lineHeight: 1.45,
          }}
        >
          {visibleHints.map((hint, idx) => (
            <div key={`${idx}-${hint}`} style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
              <span
                aria-hidden="true"
                style={{ color: COLORS.warn, fontWeight: 700, flexShrink: 0 }}
              >
                !
              </span>
              <span>
                <strong style={{ color: COLORS.warn, fontWeight: 700 }}>
                  hint {idx + 1}:{' '}
                </strong>
                {hint}
              </span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
