import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import type { FeedbackOutboxEntry } from '../contract/index.ts';
import { AntigravityJobSheet } from './AntigravityJobSheet.tsx';
import {
  FEEDBACK_TAG_LABELS,
  OUTBOX_UPDATED_EVENT,
  resolveDisplayFeedbackStatus,
} from './helpers.ts';
import { COLORS, preventContextMenu, touchButtonBase } from './styles.ts';
import type { DisplayFeedbackStatus, FeedbackOutboxPanelProps } from './types.ts';
import { flushFeedbackOutbox, syncFeedbackTriageStatus } from './upload.ts';

function statusBadgeVisual(status: DisplayFeedbackStatus): {
  icon: string;
  label: string;
  color: string;
  background: string;
  border: string;
  borderStyle: 'solid' | 'dashed';
} {
  if (status.state === 'shipped') {
    return {
      icon: '✓',
      label: status.shippedInVersion
        ? `shipped in v${status.shippedInVersion}`
        : 'shipped',
      color: COLORS.goodInk,
      background: COLORS.goodStrongBg,
      border: COLORS.good,
      borderStyle: 'solid',
    };
  }
  if (status.state === 'triaged') {
    return {
      icon: '◆',
      label: 'triaged',
      color: COLORS.good,
      background: COLORS.goodBg,
      border: COLORS.good,
      borderStyle: 'solid',
    };
  }
  if (status.state === 'awaiting_triage') {
    return {
      icon: '○',
      label: 'sent · awaiting triage',
      color: COLORS.warn,
      background: COLORS.warnBg,
      border: COLORS.warn,
      borderStyle: 'dashed',
    };
  }
  if (status.state === 'sent') {
    return {
      icon: '✓',
      label: 'sent',
      color: COLORS.good,
      background: COLORS.goodBg,
      border: COLORS.good,
      borderStyle: 'solid',
    };
  }
  if (status.state === 'failed') {
    return {
      icon: '×',
      label: 'failed',
      color: COLORS.bad,
      background: COLORS.badBg,
      border: COLORS.bad,
      borderStyle: 'solid',
    };
  }
  if (status.state === 'uploading') {
    return {
      icon: '…',
      label: 'uploading',
      color: COLORS.good,
      background: COLORS.surface,
      border: COLORS.good,
      borderStyle: 'dashed',
    };
  }
  return {
    icon: '!',
    label: 'queued offline',
    color: COLORS.warn,
    background: COLORS.warnBg,
    border: COLORS.warn,
    borderStyle: 'dashed',
  };
}

function sortNewestFirst(entries: FeedbackOutboxEntry[]): FeedbackOutboxEntry[] {
  return [...entries].sort((a, b) => b.queuedAt.localeCompare(a.queuedAt));
}

export function FeedbackOutboxPanel({
  store,
  whatsNew,
}: FeedbackOutboxPanelProps): React.JSX.Element {
  const [entries, setEntries] = useState<FeedbackOutboxEntry[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [jobSheetOpen, setJobSheetOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const loadEntries = (checkTriage: boolean): void => {
      void store
        .listOutbox()
        .then((loaded) => {
          if (cancelled) return;
          setEntries(sortNewestFirst(loaded));
          if (checkTriage) {
            void syncFeedbackTriageStatus(store)
              .then((result) => {
                if (!cancelled && result.checked) {
                  setEntries(sortNewestFirst(result.entries));
                }
              })
              .catch(() => {
                // Keep local outbox view intact when offline or rate-limited.
              });
          }
        })
        .catch(() => {
          if (!cancelled) {
            setEntries([]);
          }
        });
    };

    const handleUpdated = (): void => {
      loadEntries(false);
    };

    loadEntries(true);
    if (typeof window !== 'undefined') {
      window.addEventListener(OUTBOX_UPDATED_EVENT, handleUpdated);
    }
    return () => {
      cancelled = true;
      if (typeof window !== 'undefined') {
        window.removeEventListener(OUTBOX_UPDATED_EVENT, handleUpdated);
      }
    };
  }, [store]);

  const triageSummary = useMemo(() => {
    if (entries.length === 0) return null;
    let awaitingCount = 0;
    let triagedCount = 0;
    let shippedCount = 0;
    let queuedCount = 0;
    let uncheckedSentCount = 0;

    for (const entry of entries) {
      const display = resolveDisplayFeedbackStatus(entry, whatsNew);
      if (display.state === 'awaiting_triage') {
        awaitingCount += 1;
      } else if (display.state === 'triaged') {
        triagedCount += 1;
      } else if (display.state === 'shipped') {
        shippedCount += 1;
      } else if (display.state === 'queued' || display.state === 'failed') {
        queuedCount += 1;
      } else if (display.state === 'sent') {
        uncheckedSentCount += 1;
      }
    }

    const parts: string[] = [];
    if (awaitingCount > 0) parts.push(`${awaitingCount} awaiting triage`);
    if (triagedCount > 0) parts.push(`${triagedCount} triaged`);
    if (queuedCount > 0) parts.push(`${queuedCount} queued offline`);

    if (parts.length > 0) {
      const hasPending = awaitingCount > 0 || queuedCount > 0;
      return {
        text: parts.join(' · '),
        icon: hasPending ? (awaitingCount > 0 ? '○' : '!') : '◆',
        tone: hasPending ? 'warn' : 'good',
      } as const;
    }

    if (uncheckedSentCount === 0 && shippedCount > 0) {
      return {
        text: 'all sent items triaged',
        icon: '✓',
        tone: 'good',
      } as const;
    }

    return {
      text: `${uncheckedSentCount} sent · sync to check triage`,
      icon: '✓',
      tone: 'neutral',
    } as const;
  }, [entries, whatsNew]);

  const handleSync = async (): Promise<void> => {
    if (syncing) return;
    setSyncing(true);
    try {
      const flushed = await flushFeedbackOutbox(store);
      setEntries(sortNewestFirst(flushed));
      const triageResult = await syncFeedbackTriageStatus(store);
      if (triageResult.checked) {
        setEntries(sortNewestFirst(triageResult.entries));
      }
    } finally {
      setSyncing(false);
    }
  };

  return (
    <section
      data-testid="feedback-outbox-panel"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        width: '100%',
        maxWidth: '100%',
        boxSizing: 'border-box',
        overflowX: 'hidden',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          flexWrap: 'wrap',
        }}
      >
        <h3
          style={{
            margin: 0,
            fontSize: '16px',
            fontWeight: 700,
            color: COLORS.text,
            textTransform: 'lowercase',
          }}
        >
          feedback outbox ({entries.length})
        </h3>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            flexWrap: 'wrap',
          }}
        >
          <button
            type="button"
            data-testid="feedback-sync-button"
            disabled={syncing}
            onClick={() => void handleSync()}
            onContextMenu={preventContextMenu}
            style={{
              ...touchButtonBase,
              padding: '0 14px',
              borderRadius: '10px',
              border: `1.5px solid ${COLORS.good}`,
              background: COLORS.goodBg,
              color: COLORS.text,
              fontSize: '14px',
              fontWeight: 600,
              textTransform: 'lowercase',
              opacity: syncing ? 0.75 : 1,
            }}
          >
            {syncing ? 'syncing…' : 'sync feedback'}
          </button>
          <button
            type="button"
            data-testid="feedback-run-job-button"
            onClick={() => setJobSheetOpen(true)}
            onContextMenu={preventContextMenu}
            style={{
              ...touchButtonBase,
              padding: '0 14px',
              borderRadius: '10px',
              border: `2px solid ${COLORS.good}`,
              background: COLORS.goodStrongBg,
              color: COLORS.goodInk,
              fontSize: '14px',
              fontWeight: 700,
              textTransform: 'lowercase',
            }}
          >
            run antigravity job
          </button>
        </div>
      </div>

      {triageSummary ? (
        <div
          data-testid="feedback-triage-summary"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '8px 12px',
            borderRadius: '10px',
            border:
              triageSummary.tone === 'warn'
                ? `1.5px dashed ${COLORS.warn}`
                : triageSummary.tone === 'good'
                  ? `1.5px solid ${COLORS.good}`
                  : `1px solid ${COLORS.border}`,
            background:
              triageSummary.tone === 'warn'
                ? COLORS.warnBg
                : triageSummary.tone === 'good'
                  ? COLORS.goodBg
                  : COLORS.surface,
            color:
              triageSummary.tone === 'warn'
                ? COLORS.warn
                : triageSummary.tone === 'good'
                  ? COLORS.good
                  : COLORS.textMuted,
            fontSize: '13px',
            fontWeight: 600,
            textTransform: 'lowercase',
            wordBreak: 'break-word',
          }}
        >
          <span aria-hidden="true">{triageSummary.icon}</span>
          <span>{triageSummary.text}</span>
        </div>
      ) : null}

      {entries.length === 0 ? (
        <p
          style={{
            margin: 0,
            padding: '12px',
            borderRadius: '10px',
            border: `1px dashed ${COLORS.borderStrong}`,
            color: COLORS.textSubtle,
            fontSize: '14px',
            textTransform: 'lowercase',
          }}
        >
          no feedback queued or sent yet.
        </p>
      ) : (
        <ul
          style={{
            listStyle: 'none',
            margin: 0,
            padding: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          {entries.map((entry) => {
            const displayStatus = resolveDisplayFeedbackStatus(entry, whatsNew);
            const badge = statusBadgeVisual(displayStatus);
            const tagSummary = entry.payload.tags
              .map((tag) => FEEDBACK_TAG_LABELS[tag])
              .join(', ');
            const noteText = entry.payload.note.trim();

            return (
              <li
                key={entry.id}
                data-testid={`feedback-outbox-item-${entry.id}`}
                style={{
                  padding: '12px',
                  borderRadius: '10px',
                  border: `1px solid ${COLORS.border}`,
                  background: COLORS.surface,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                  minWidth: 0,
                  wordBreak: 'break-word',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    flexWrap: 'wrap',
                  }}
                >
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '4px 10px',
                      borderRadius: '999px',
                      border: `1.5px ${badge.borderStyle} ${badge.border}`,
                      background: badge.background,
                      color: badge.color,
                      fontSize: '12px',
                      fontWeight: 700,
                      textTransform: 'lowercase',
                    }}
                  >
                    <span aria-hidden="true">{badge.icon}</span>
                    {' '}
                    <span>{badge.label}</span>
                  </span>
                  {' '}
                  <span
                    style={{
                      fontSize: '11px',
                      color: COLORS.textSubtle,
                    }}
                  >
                    {entry.queuedAt.slice(0, 10)}
                  </span>
                </div>
                {' '}
                {tagSummary.length > 0 ? (
                  <div
                    style={{
                      fontSize: '13px',
                      fontWeight: 600,
                      color: COLORS.text,
                      textTransform: 'lowercase',
                    }}
                  >
                    {tagSummary}
                  </div>
                ) : null}
                {' '}
                {noteText.length > 0 ? (
                  <div
                    style={{
                      fontSize: '13px',
                      color: COLORS.textMuted,
                    }}
                  >
                    {noteText}
                  </div>
                ) : null}
                {' '}
                {entry.attachments.length > 0 ? (
                  <div
                    style={{
                      fontSize: '12px',
                      color: COLORS.textSubtle,
                      textTransform: 'lowercase',
                    }}
                  >
                    {entry.attachments.length}{' '}
                    {entry.attachments.length === 1 ? 'screenshot' : 'screenshots'}
                  </div>
                ) : null}
                {' '}
                {displayStatus.state === 'failed' && entry.lastError ? (
                  <div
                    style={{
                      fontSize: '12px',
                      color: COLORS.bad,
                      textTransform: 'lowercase',
                    }}
                  >
                    {entry.lastError}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      <AntigravityJobSheet
        open={jobSheetOpen}
        onClose={() => setJobSheetOpen(false)}
        entries={entries}
        whatsNew={whatsNew}
        store={store}
        onOutboxSynced={(updated) => setEntries(sortNewestFirst(updated))}
      />
    </section>
  );
}
