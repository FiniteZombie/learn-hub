import type React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FeedbackOutboxEntrySchema,
  FeedbackPayloadSchema,
  type FeedbackKind,
  type FeedbackOutboxEntry,
  type FeedbackTag,
} from '../contract/index.ts';
import { collectFeedbackDiagnostics, processImageFile } from './diagnostics.ts';
import {
  BUG_FEEDBACK_TAG_ORDER,
  FEATURE_FEEDBACK_TAG_ORDER,
  FEEDBACK_TAG_LABELS,
  generateFeedbackId,
  notifyOutboxUpdated,
} from './helpers.ts';
import { COLORS, preventContextMenu, touchButtonBase } from './styles.ts';
import type { FeedbackSheetProps } from './types.ts';
import { flushFeedbackOutbox } from './upload.ts';

interface SelectedFilePreview {
  file: File;
  url: string;
}

export function FeedbackSheet({
  open,
  initialKind = 'bug',
  initialSource = 'flag_button',
  initialFiles,
  onClose,
  diagnosticsContext,
  store,
  onSubmitted,
}: FeedbackSheetProps): React.JSX.Element {
  const [kind, setKind] = useState<FeedbackKind>(initialKind);
  const [tags, setTags] = useState<FeedbackTag[]>([]);
  const [note, setNote] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [cropStatusBar, setCropStatusBar] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const wasOpenRef = useRef(false);
  const cropTouchedRef = useRef(false);

  useEffect(() => {
    const justOpened = open && !wasOpenRef.current;
    wasOpenRef.current = open;
    if (!justOpened) return;

    setKind(initialKind);
    setTags([]);
    setNote('');
    setFiles(initialFiles ? [...initialFiles] : []);
    setCropStatusBar(false);
    setSubmitting(false);
    setError(null);
    cropTouchedRef.current = false;

    let cancelled = false;
    void store
      .getSettings()
      .then((settings) => {
        if (!cancelled && !cropTouchedRef.current) {
          setCropStatusBar(settings.cropStatusBarDefault ?? false);
        }
      })
      .catch(() => {
        // Keep default-off crop preference if settings read fails.
      });

    return () => {
      cancelled = true;
    };
  }, [open, initialKind, initialFiles, store]);

  const previews = useMemo<SelectedFilePreview[]>(() => {
    if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
      return [];
    }
    return files.map((file) => ({
      file,
      url: URL.createObjectURL(file),
    }));
  }, [files]);

  useEffect(() => {
    return () => {
      if (typeof URL === 'undefined' || typeof URL.revokeObjectURL !== 'function') {
        return;
      }
      for (const preview of previews) {
        URL.revokeObjectURL(preview.url);
      }
    };
  }, [previews]);

  if (!open) {
    return <></>;
  }

  const activeTagOrder =
    kind === 'bug' ? BUG_FEEDBACK_TAG_ORDER : FEATURE_FEEDBACK_TAG_ORDER;

  const headerSubtitle =
    initialSource === 'share_target'
      ? 'opened from android share'
      : initialSource === 'settings'
        ? 'general feedback & feature requests'
        : null;

  const notePlaceholder =
    kind === 'bug'
      ? 'what happened or felt off?'
      : 'describe the feature or idea you want...';

  const handleSelectKind = (nextKind: FeedbackKind): void => {
    if (nextKind === kind) return;
    setError(null);
    setKind(nextKind);
    const allowedTags =
      nextKind === 'bug' ? BUG_FEEDBACK_TAG_ORDER : FEATURE_FEEDBACK_TAG_ORDER;
    setTags((prev) => prev.filter((tag) => allowedTags.includes(tag)));
  };

  const toggleTag = (tag: FeedbackTag): void => {
    setError(null);
    setTags((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag],
    );
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>): void => {
    const picked = event.target.files ? Array.from(event.target.files) : [];
    if (picked.length > 0) {
      setError(null);
      setFiles((prev) => [...prev, ...picked]);
    }
    event.target.value = '';
  };

  const removeFileAt = (index: number): void => {
    setFiles((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleToggleCrop = (): void => {
    cropTouchedRef.current = true;
    setCropStatusBar((prev) => !prev);
  };

  const handleSubmit = async (): Promise<void> => {
    if (submitting) return;
    if (tags.length === 0 && note.trim().length === 0 && files.length === 0) {
      setError('add at least one tag, note, or screenshot.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const id = generateFeedbackId();
      const createdAt = new Date().toISOString();
      const diagnostics = collectFeedbackDiagnostics(diagnosticsContext);
      const processedAttachments = await Promise.all(
        files.map((file, index) => processImageFile(file, index, cropStatusBar)),
      );

      const payload = FeedbackPayloadSchema.parse({
        id,
        createdAt,
        kind,
        source: initialSource,
        tags,
        note,
        attachments: processedAttachments.map((att) => ({
          filename: att.filename,
          mimeType: att.mimeType,
          croppedStatusBar: att.croppedStatusBar,
        })),
        diagnostics,
      });

      const entry: FeedbackOutboxEntry = FeedbackOutboxEntrySchema.parse({
        id,
        payload,
        attachments: processedAttachments,
        status: 'queued',
        queuedAt: createdAt,
        retryCount: 0,
      });

      await store.putOutbox(entry);
      notifyOutboxUpdated();

      if (tags.includes('answer_seems_wrong') && store.onAnswerSeemsWrong) {
        await store.onAnswerSeemsWrong({
          lessonId: diagnostics.lessonId,
          stepId: diagnostics.stepId,
          itemContentHash: diagnostics.itemContentHash,
        });
      }

      // Flush asynchronously so offline/network failures never block closing the sheet.
      void flushFeedbackOutbox(store).catch(() => {});

      onSubmitted?.(entry);
      onClose();
    } catch (err) {
      const message =
        err instanceof Error && err.message.trim().length > 0
          ? err.message.toLowerCase()
          : 'could not save feedback.';
      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="send feedback"
      data-testid="feedback-sheet"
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
            send feedback
          </h2>
          {headerSubtitle ? (
            <p
              style={{
                margin: '4px 0 0',
                fontSize: '12px',
                color: initialSource === 'share_target' ? COLORS.good : COLORS.textMuted,
                textTransform: 'lowercase',
              }}
            >
              {headerSubtitle}
            </p>
          ) : null}
        </div>
        <button
          type="button"
          data-testid="feedback-close-button"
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
          close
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
          gap: '16px',
          boxSizing: 'border-box',
        }}
      >
        <div
          role="group"
          aria-label="feedback type"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: '8px',
          }}
        >
          {(
            [
              { value: 'bug', label: 'bug / issue' },
              { value: 'feature', label: 'feature / idea' },
            ] as const
          ).map((option) => {
            const selected = kind === option.value;
            return (
              <button
                key={option.value}
                type="button"
                data-testid={`feedback-kind-${option.value}`}
                aria-pressed={selected}
                onClick={() => handleSelectKind(option.value)}
                onContextMenu={preventContextMenu}
                style={{
                  ...touchButtonBase,
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  padding: '10px 10px',
                  borderRadius: '10px',
                  border: selected
                    ? `2px solid ${COLORS.good}`
                    : `1.5px solid ${COLORS.border}`,
                  background: selected ? COLORS.goodBg : COLORS.surface,
                  color: COLORS.text,
                  fontSize: '14px',
                  fontWeight: selected ? 700 : 500,
                  lineHeight: 1.2,
                  textTransform: 'lowercase',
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
                  {selected ? '✓' : '○'}
                </span>
                <span>{option.label}</span>
              </button>
            );
          })}
        </div>

        <section aria-label="quick tags">
          <div
            style={{
              fontSize: '13px',
              color: COLORS.textMuted,
              marginBottom: '8px',
              textTransform: 'lowercase',
            }}
          >
            quick tags
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: '8px',
            }}
          >
            {activeTagOrder.map((tag) => {
              const selected = tags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  data-testid={`feedback-tag-${tag}`}
                  aria-pressed={selected}
                  onClick={() => toggleTag(tag)}
                  onContextMenu={preventContextMenu}
                  style={{
                    ...touchButtonBase,
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'flex-start',
                    gap: '6px',
                    padding: '10px 12px',
                    borderRadius: '10px',
                    border: selected
                      ? `2px solid ${COLORS.good}`
                      : `1.5px solid ${COLORS.border}`,
                    background: selected ? COLORS.goodBg : COLORS.surface,
                    color: COLORS.text,
                    fontSize: '14px',
                    fontWeight: selected ? 700 : 500,
                    lineHeight: 1.2,
                    textAlign: 'left',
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
                      width: '14px',
                      textAlign: 'center',
                    }}
                  >
                    {selected ? '✓' : '○'}
                  </span>
                  <span>{FEEDBACK_TAG_LABELS[tag]}</span>
                </button>
              );
            })}
          </div>
        </section>

        <section style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <label
            htmlFor="feedback-note-input"
            style={{
              fontSize: '13px',
              color: COLORS.textMuted,
              textTransform: 'lowercase',
            }}
          >
            note
          </label>
          <textarea
            id="feedback-note-input"
            data-testid="feedback-note-input"
            value={note}
            onChange={(event) => {
              setError(null);
              setNote(event.target.value);
            }}
            placeholder={notePlaceholder}
            rows={4}
            style={{
              width: '100%',
              minHeight: '96px',
              boxSizing: 'border-box',
              padding: '12px',
              borderRadius: '10px',
              border: `1.5px solid ${COLORS.borderStrong}`,
              background: COLORS.surfaceAlt,
              color: COLORS.text,
              fontSize: '16px',
              fontFamily: 'inherit',
              lineHeight: 1.4,
              resize: 'vertical',
            }}
          />
        </section>

        <section style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
            }}
          >
            <label
              onContextMenu={preventContextMenu}
              style={{
                ...touchButtonBase,
                position: 'relative',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                padding: '0 14px',
                borderRadius: '10px',
                border: `1.5px dashed ${COLORS.borderStrong}`,
                background: COLORS.surface,
                color: COLORS.text,
                fontSize: '14px',
                fontWeight: 600,
                textTransform: 'lowercase',
              }}
            >
              <span aria-hidden="true">+</span>
              <span>add screenshot</span>
              <input
                type="file"
                accept="image/*"
                multiple
                data-testid="feedback-image-input"
                onChange={handleFileChange}
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  opacity: 0,
                  cursor: 'pointer',
                }}
              />
            </label>

            <button
              type="button"
              role="switch"
              aria-checked={cropStatusBar}
              data-testid="crop-status-bar-toggle"
              onClick={handleToggleCrop}
              onContextMenu={preventContextMenu}
              style={{
                ...touchButtonBase,
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                padding: '10px 14px',
                borderRadius: '10px',
                border: cropStatusBar
                  ? `1.5px solid ${COLORS.good}`
                  : `1.5px solid ${COLORS.warn}`,
                background: cropStatusBar ? COLORS.goodBg : COLORS.warnBg,
                color: COLORS.text,
                fontSize: '14px',
                fontWeight: 600,
                textTransform: 'lowercase',
                textAlign: 'left',
              }}
            >
              <span>crop status bar</span>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '4px 10px',
                  borderRadius: '999px',
                  border: `1.5px solid ${cropStatusBar ? COLORS.good : COLORS.warn}`,
                  background: COLORS.bg,
                  color: cropStatusBar ? COLORS.good : COLORS.warn,
                  fontSize: '12px',
                  fontWeight: 700,
                  flexShrink: 0,
                }}
              >
                <span aria-hidden="true">{cropStatusBar ? '✓' : '!'}</span>
                <span>{cropStatusBar ? 'on' : 'off'}</span>
              </span>
            </button>
          </div>

          {files.length > 0 ? (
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
              {files.map((file, index) => {
                const preview = previews[index];
                return (
                  <li
                    key={`${file.name}-${file.size}-${index}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      padding: '8px',
                      borderRadius: '10px',
                      border: `1px solid ${COLORS.border}`,
                      background: COLORS.surface,
                      minWidth: 0,
                    }}
                  >
                    {preview ? (
                      <img
                        src={preview.url}
                        alt={file.name || `screenshot ${index + 1}`}
                        style={{
                          width: '48px',
                          height: '48px',
                          borderRadius: '6px',
                          objectFit: 'cover',
                          border: `1px solid ${COLORS.borderStrong}`,
                          flexShrink: 0,
                        }}
                      />
                    ) : null}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: '13px',
                          color: COLORS.text,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {file.name || `screenshot ${index + 1}`}
                      </div>
                      <div
                        style={{
                          fontSize: '12px',
                          color: cropStatusBar ? COLORS.good : COLORS.warn,
                          textTransform: 'lowercase',
                          marginTop: '2px',
                        }}
                      >
                        {cropStatusBar
                          ? '✓ top status bar will be cropped'
                          : '! full image will be sent'}
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={`remove ${file.name || `screenshot ${index + 1}`}`}
                      onClick={() => removeFileAt(index)}
                      onContextMenu={preventContextMenu}
                      style={{
                        ...touchButtonBase,
                        padding: '0 10px',
                        borderRadius: '8px',
                        border: `1px solid ${COLORS.bad}`,
                        background: COLORS.badBg,
                        color: COLORS.bad,
                        fontSize: '13px',
                        fontWeight: 700,
                        textTransform: 'lowercase',
                        flexShrink: 0,
                      }}
                    >
                      ×
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </section>

        {error ? (
          <div
            role="alert"
            data-testid="feedback-error"
            style={{
              padding: '10px 12px',
              borderRadius: '10px',
              border: `1.5px solid ${COLORS.bad}`,
              background: COLORS.badBg,
              color: COLORS.text,
              fontSize: '14px',
              textTransform: 'lowercase',
              wordBreak: 'break-word',
            }}
          >
            <span aria-hidden="true" style={{ color: COLORS.bad, fontWeight: 700 }}>
              ×{' '}
            </span>
            {error}
          </div>
        ) : null}

        <p
          style={{
            margin: 0,
            fontSize: '12px',
            lineHeight: 1.4,
            color: COLORS.textSubtle,
            textTransform: 'lowercase',
          }}
        >
          auto-attaches app version, route, step id, attempts, viewport, dpr, and safe-area insets.
        </p>
      </div>

      <footer
        style={{
          flexShrink: 0,
          padding: '12px 16px 16px',
          borderTop: `1px solid ${COLORS.border}`,
          background: COLORS.surfaceAlt,
        }}
      >
        <button
          type="button"
          data-testid="feedback-submit-button"
          disabled={submitting}
          onClick={() => void handleSubmit()}
          onContextMenu={preventContextMenu}
          style={{
            ...touchButtonBase,
            width: '100%',
            minHeight: '52px',
            borderRadius: '12px',
            border: `2px solid ${COLORS.good}`,
            background: submitting ? COLORS.goodBg : COLORS.goodStrongBg,
            color: submitting ? COLORS.good : COLORS.goodInk,
            fontSize: '16px',
            fontWeight: 700,
            textTransform: 'lowercase',
            opacity: submitting ? 0.75 : 1,
          }}
        >
          {submitting ? 'saving…' : 'send feedback'}
        </button>
      </footer>
    </div>
  );
}
