import type React from 'react';
import { COLORS, preventContextMenu, touchButtonBase } from './styles.ts';
import type { FeedbackFlagButtonProps } from './types.ts';

export function FeedbackFlagButton({
  onOpen,
  pendingCount,
}: FeedbackFlagButtonProps): React.JSX.Element {
  const count = pendingCount && pendingCount > 0 ? pendingCount : 0;
  const ariaLabel = count > 0 ? `flag feedback, ${count} queued` : 'flag feedback';

  return (
    <button
      type="button"
      data-testid="feedback-flag-button"
      aria-label={ariaLabel}
      onClick={onOpen}
      onContextMenu={preventContextMenu}
      style={{
        ...touchButtonBase,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '6px',
        padding: '0 12px',
        borderRadius: '10px',
        border: `1.5px solid ${count > 0 ? COLORS.warn : COLORS.borderStrong}`,
        background: count > 0 ? COLORS.warnBg : COLORS.surface,
        color: COLORS.text,
        fontSize: '14px',
        fontWeight: 600,
        lineHeight: 1,
        textTransform: 'lowercase',
        whiteSpace: 'nowrap',
      }}
    >
      <span aria-hidden="true">{count > 0 ? '!' : '⚑'}</span>
      <span>flag</span>
      {count > 0 ? (
        <span
          data-testid="feedback-flag-pending-count"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            minWidth: '20px',
            height: '20px',
            padding: '0 6px',
            borderRadius: '999px',
            border: `1px solid ${COLORS.warn}`,
            background: COLORS.bg,
            color: COLORS.warn,
            fontSize: '12px',
            fontWeight: 700,
          }}
        >
          {count}
        </span>
      ) : null}
    </button>
  );
}
