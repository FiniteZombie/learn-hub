import type React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ANTIGRAVITY_JOB_MODE_META,
  ANTIGRAVITY_JOB_MODES,
  buildAntigravityDeepLink,
  buildAntigravityJobPrompt,
} from './antigravityJob.ts';
import { resolveDisplayFeedbackStatus } from './helpers.ts';
import { COLORS, preventContextMenu, touchButtonBase } from './styles.ts';
import type { AntigravityJobMode, AntigravityJobSheetProps } from './types.ts';
import { flushFeedbackOutbox } from './upload.ts';

const DEFAULT_REPO_OWNER = 'FiniteZombie';
const DEFAULT_REPO_NAME = 'learn-hub';

interface ActionStatus {
  kind: 'good' | 'warn';
  text: string;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand when clipboard permissions are denied in standalone/headless contexts.
    }
  }

  if (typeof document === 'undefined') {
    return false;
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

function openDeepLink(url: string): void {
  if (typeof document === 'undefined') return;
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

export function AntigravityJobSheet({
  open,
  onClose,
  entries,
  whatsNew,
  store,
  onOutboxSynced,
  onLaunchDeepLink,
}: AntigravityJobSheetProps): React.JSX.Element {
  const [mode, setMode] = useState<AntigravityJobMode>('both');
  const [repoTarget, setRepoTarget] = useState<{ owner: string; repo: string }>({
    owner: DEFAULT_REPO_OWNER,
    repo: DEFAULT_REPO_NAME,
  });
  const [customPrompt, setCustomPrompt] = useState<string | null>(null);
  const [actionStatus, setActionStatus] = useState<ActionStatus | null>(null);
  const [launching, setLaunching] = useState(false);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    const justOpened = open && !wasOpenRef.current;
    wasOpenRef.current = open;
    if (!justOpened) return;

    setMode('both');
    setCustomPrompt(null);
    setActionStatus(null);
    setLaunching(false);

    let cancelled = false;
    void store
      .getSettings()
      .then((settings) => {
        if (cancelled) return;
        const owner = settings.githubOwner?.trim() || DEFAULT_REPO_OWNER;
        const repo = settings.githubRepo?.trim() || DEFAULT_REPO_NAME;
        setRepoTarget({ owner, repo });
      })
      .catch(() => {
        if (!cancelled) {
          setRepoTarget({ owner: DEFAULT_REPO_OWNER, repo: DEFAULT_REPO_NAME });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, store]);

  const queueSummary = useMemo(() => {
    const awaitingTriageIds: string[] = [];
    let triagedCount = 0;
    let shippedCount = 0;
    let queuedCount = 0;
    let uncheckedSentCount = 0;

    for (const entry of entries) {
      const status = resolveDisplayFeedbackStatus(entry, whatsNew);
      if (status.state === 'awaiting_triage') {
        awaitingTriageIds.push(entry.id);
      } else if (status.state === 'triaged') {
        triagedCount += 1;
      } else if (status.state === 'shipped') {
        shippedCount += 1;
      } else if (status.state === 'queued' || status.state === 'failed') {
        queuedCount += 1;
      } else if (status.state === 'sent') {
        uncheckedSentCount += 1;
      }
    }

    return {
      awaitingTriageIds,
      triagedCount,
      shippedCount,
      queuedCount,
      uncheckedSentCount,
    };
  }, [entries, whatsNew]);

  const defaultPrompt = useMemo(
    () =>
      buildAntigravityJobPrompt(mode, {
        owner: repoTarget.owner,
        repo: repoTarget.repo,
        awaitingTriageIds: queueSummary.awaitingTriageIds,
      }),
    [mode, repoTarget.owner, repoTarget.repo, queueSummary.awaitingTriageIds],
  );

  const promptText = customPrompt ?? defaultPrompt;
  const deepLinkUrl = useMemo(() => buildAntigravityDeepLink(promptText), [promptText]);

  if (!open) {
    return <></>;
  }

  const activeMeta = ANTIGRAVITY_JOB_MODE_META[mode];
  const isEdited = customPrompt !== null;

  const summaryParts: string[] = [];
  if (queueSummary.awaitingTriageIds.length > 0) {
    summaryParts.push(`${queueSummary.awaitingTriageIds.length} awaiting triage`);
  }
  if (queueSummary.triagedCount > 0) {
    summaryParts.push(`${queueSummary.triagedCount} triaged`);
  }
  if (queueSummary.shippedCount > 0) {
    summaryParts.push(`${queueSummary.shippedCount} shipped`);
  }
  if (queueSummary.uncheckedSentCount > 0) {
    summaryParts.push(`${queueSummary.uncheckedSentCount} sent`);
  }
  if (queueSummary.queuedCount > 0) {
    summaryParts.push(`${queueSummary.queuedCount} queued offline`);
  }
  const summaryText =
    summaryParts.length > 0 ? summaryParts.join(' · ') : 'no local feedback entries';

  const handleSelectMode = (nextMode: AntigravityJobMode): void => {
    setMode(nextMode);
    setCustomPrompt(null);
    setActionStatus(null);
  };

  const handleCopyPrompt = async (): Promise<void> => {
    const copied = await copyTextToClipboard(promptText);
    setActionStatus(
      copied
        ? { kind: 'good', text: '✓ prompt copied' }
        : { kind: 'warn', text: '! could not copy automatically — select text above' },
    );
  };

  const handleOpenInAntigravity = async (): Promise<void> => {
    if (launching) return;
    setLaunching(true);
    setActionStatus(null);

    try {
      const online = typeof navigator === 'undefined' || navigator.onLine !== false;
      if (online && queueSummary.queuedCount > 0) {
        try {
          const updated = await flushFeedbackOutbox(store);
          onOutboxSynced?.(updated);
        } catch {
          // Keep launch non-blocking if background sync fails.
        }
      }

      const copied = await copyTextToClipboard(promptText);
      const url = buildAntigravityDeepLink(promptText);
      if (onLaunchDeepLink) {
        onLaunchDeepLink(url);
      } else {
        openDeepLink(url);
      }

      setActionStatus({
        kind: 'good',
        text: copied
          ? '✓ opening antigravity (prompt also copied)'
          : '✓ opening antigravity',
      });
    } finally {
      setLaunching(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="run antigravity job"
      data-testid="antigravity-job-sheet"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        maxWidth: '100%',
        height: 'var(--app-height, 100dvh)',
        boxSizing: 'border-box',
        overflowX: 'hidden',
        background: COLORS.bg,
        color: COLORS.text,
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        paddingLeft: 'env(safe-area-inset-left, 0px)',
        paddingRight: 'env(safe-area-inset-right, 0px)',
      }}
    >
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          padding: '12px 16px',
          borderBottom: `1px solid ${COLORS.border}`,
          flexShrink: 0,
        }}
      >
        <div style={{ minWidth: 0 }}>
          <h2
            style={{
              margin: 0,
              fontSize: '18px',
              fontWeight: 700,
              lineHeight: 1.2,
              textTransform: 'lowercase',
            }}
          >
            run antigravity job
          </h2>
          <p
            style={{
              margin: '4px 0 0',
              fontSize: '12px',
              color: COLORS.textSubtle,
              textTransform: 'lowercase',
            }}
          >
            {repoTarget.owner}/{repoTarget.repo}
          </p>
        </div>
        <button
          type="button"
          data-testid="job-close-button"
          onClick={onClose}
          onContextMenu={preventContextMenu}
          style={{
            ...touchButtonBase,
            padding: '0 14px',
            borderRadius: '10px',
            border: `1.5px solid ${COLORS.borderStrong}`,
            background: COLORS.surface,
            color: COLORS.text,
            fontSize: '14px',
            fontWeight: 600,
            textTransform: 'lowercase',
            flexShrink: 0,
          }}
        >
          × close
        </button>
      </header>

      <div
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          overflowX: 'hidden',
          padding: '16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
          boxSizing: 'border-box',
        }}
      >
        <section
          data-testid="job-queue-summary"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            padding: '10px 12px',
            borderRadius: '10px',
            border: `1px solid ${COLORS.border}`,
            background: COLORS.surface,
          }}
        >
          <div
            style={{
              fontSize: '13px',
              fontWeight: 600,
              color: COLORS.textMuted,
              textTransform: 'lowercase',
              wordBreak: 'break-word',
            }}
          >
            {summaryText}
          </div>
          {queueSummary.queuedCount > 0 ? (
            <div
              style={{
                padding: '8px 10px',
                borderRadius: '8px',
                border: `1.5px dashed ${COLORS.warn}`,
                background: COLORS.warnBg,
                color: COLORS.warn,
                fontSize: '12px',
                fontWeight: 600,
                textTransform: 'lowercase',
              }}
            >
              ! {queueSummary.queuedCount}{' '}
              {queueSummary.queuedCount === 1 ? 'item' : 'items'} queued offline — will sync
              before opening
            </div>
          ) : null}
        </section>

        <section style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div
            style={{
              fontSize: '13px',
              color: COLORS.textMuted,
              textTransform: 'lowercase',
            }}
          >
            mode
          </div>
          <div
            role="group"
            aria-label="antigravity job mode"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: '6px',
            }}
          >
            {ANTIGRAVITY_JOB_MODES.map((jobMode) => {
              const meta = ANTIGRAVITY_JOB_MODE_META[jobMode];
              const selected = mode === jobMode;
              return (
                <button
                  key={jobMode}
                  type="button"
                  data-testid={`job-mode-${jobMode}`}
                  aria-pressed={selected}
                  onClick={() => handleSelectMode(jobMode)}
                  onContextMenu={preventContextMenu}
                  style={{
                    ...touchButtonBase,
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '4px',
                    padding: '8px 6px',
                    borderRadius: '10px',
                    border: selected
                      ? `2px solid ${COLORS.good}`
                      : `1.5px solid ${COLORS.border}`,
                    background: selected ? COLORS.goodBg : COLORS.surface,
                    color: COLORS.text,
                    fontSize: '12px',
                    fontWeight: selected ? 700 : 500,
                    lineHeight: 1.2,
                    textAlign: 'center',
                    textTransform: 'lowercase',
                    wordBreak: 'break-word',
                  }}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      color: selected ? COLORS.good : COLORS.textSubtle,
                      fontWeight: 700,
                      flexShrink: 0,
                    }}
                  >
                    {selected ? '●' : '○'}
                  </span>
                  <span>{meta.label}</span>
                </button>
              );
            })}
          </div>
          <div
            style={{
              padding: '10px 12px',
              borderRadius: '10px',
              border: `1px solid ${COLORS.border}`,
              background: COLORS.surfaceAlt,
              display: 'flex',
              flexDirection: 'column',
              gap: '4px',
            }}
          >
            <div
              style={{
                fontSize: '13px',
                color: COLORS.text,
                textTransform: 'lowercase',
              }}
            >
              {activeMeta.shortDesc}
            </div>
            <div
              style={{
                fontSize: '12px',
                color: COLORS.textSubtle,
                textTransform: 'lowercase',
              }}
            >
              setup: {activeMeta.recommendedSetup}
            </div>
          </div>
        </section>

        <section
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            flex: 1,
            minHeight: '200px',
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
            <label
              htmlFor="job-prompt-preview-input"
              style={{
                fontSize: '13px',
                color: COLORS.textMuted,
                textTransform: 'lowercase',
              }}
            >
              prompt preview
            </label>
            {isEdited ? (
              <button
                type="button"
                data-testid="job-reset-prompt"
                onClick={() => {
                  setCustomPrompt(null);
                  setActionStatus(null);
                }}
                onContextMenu={preventContextMenu}
                style={{
                  ...touchButtonBase,
                  padding: '0 12px',
                  borderRadius: '10px',
                  border: `1.5px dashed ${COLORS.warn}`,
                  background: COLORS.warnBg,
                  color: COLORS.warn,
                  fontSize: '12px',
                  fontWeight: 700,
                  textTransform: 'lowercase',
                }}
              >
                reset prompt
              </button>
            ) : null}
          </div>
          <textarea
            id="job-prompt-preview-input"
            data-testid="job-prompt-preview"
            aria-label="antigravity job prompt"
            value={promptText}
            onChange={(event) => {
              setCustomPrompt(event.target.value);
              setActionStatus(null);
            }}
            rows={10}
            style={{
              width: '100%',
              flex: 1,
              minHeight: '180px',
              boxSizing: 'border-box',
              padding: '12px',
              borderRadius: '10px',
              border: `1.5px solid ${isEdited ? COLORS.warn : COLORS.borderStrong}`,
              background: COLORS.surfaceAlt,
              color: COLORS.text,
              fontSize: '13px',
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
              lineHeight: 1.45,
              resize: 'vertical',
            }}
          />
        </section>
      </div>

      <footer
        style={{
          flexShrink: 0,
          padding: '12px 16px 16px',
          borderTop: `1px solid ${COLORS.border}`,
          background: COLORS.surfaceAlt,
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
        }}
      >
        {actionStatus ? (
          <div
            role="status"
            data-testid="job-action-status"
            style={{
              padding: '8px 12px',
              borderRadius: '10px',
              border: `1.5px ${actionStatus.kind === 'good' ? 'solid' : 'dashed'} ${
                actionStatus.kind === 'good' ? COLORS.good : COLORS.warn
              }`,
              background: actionStatus.kind === 'good' ? COLORS.goodBg : COLORS.warnBg,
              color: actionStatus.kind === 'good' ? COLORS.good : COLORS.warn,
              fontSize: '13px',
              fontWeight: 600,
              textTransform: 'lowercase',
              wordBreak: 'break-word',
            }}
          >
            {actionStatus.text}
          </div>
        ) : null}

        <div
          style={{
            display: 'flex',
            gap: '8px',
            flexWrap: 'wrap',
          }}
        >
          <button
            type="button"
            data-testid="job-open-antigravity"
            data-deeplink={deepLinkUrl}
            disabled={launching}
            onClick={() => void handleOpenInAntigravity()}
            onContextMenu={preventContextMenu}
            style={{
              ...touchButtonBase,
              flex: '1 1 180px',
              minHeight: '52px',
              padding: '0 14px',
              borderRadius: '12px',
              border: `2px solid ${COLORS.good}`,
              background: launching ? COLORS.goodBg : COLORS.goodStrongBg,
              color: launching ? COLORS.good : COLORS.goodInk,
              fontSize: '15px',
              fontWeight: 700,
              textTransform: 'lowercase',
              opacity: launching ? 0.75 : 1,
            }}
          >
            {launching ? 'opening…' : 'open in antigravity'}
          </button>
          <button
            type="button"
            data-testid="job-copy-prompt"
            onClick={() => void handleCopyPrompt()}
            onContextMenu={preventContextMenu}
            style={{
              ...touchButtonBase,
              flex: '1 1 120px',
              minHeight: '52px',
              padding: '0 14px',
              borderRadius: '12px',
              border: `1.5px solid ${COLORS.borderStrong}`,
              background: COLORS.surface,
              color: COLORS.text,
              fontSize: '14px',
              fontWeight: 600,
              textTransform: 'lowercase',
            }}
          >
            copy prompt
          </button>
        </div>

        <p
          style={{
            margin: 0,
            fontSize: '12px',
            lineHeight: 1.35,
            color: COLORS.textSubtle,
            textTransform: 'lowercase',
          }}
        >
          pre-fills antigravity mobile — confirm project (learn-hub) &amp; model, then tap send.
        </p>
      </footer>
    </div>
  );
}
