import type React from 'react';
import { BlockRenderer } from '../blocks/index.ts';
import type { BlockResult, PatternAudioSpec, ProgressState } from '../contract/index.ts';
import { MAX_HEARTS } from '../engine/index.ts';
import type { ReviewSession } from '../engine/index.ts';
import { FeedbackFlagButton } from '../feedback/index.ts';

export interface ReviewScreenProps {
  session: ReviewSession;
  progress: ProgressState;
  pendingFeedbackCount: number;
  onStepComplete: (result: BlockResult) => void;
  onStepPassed?: () => void;
  onExit: () => void;
  onOpenFeedback: () => void;
  playAudio?: (spec: PatternAudioSpec) => void | Promise<void>;
  stopAudio?: () => void;
}

function formatOutcomeBadge(passed: boolean, skipped: boolean): {
  glyph: string;
  className: string;
} {
  if (skipped) {
    return { glyph: '○', className: 'badge' };
  }
  if (passed) {
    return { glyph: '▲', className: 'badge badge-good' };
  }
  return { glyph: '×', className: 'badge badge-bad' };
}

export function ReviewScreen({
  session,
  progress,
  pendingFeedbackCount,
  onStepComplete,
  onStepPassed,
  onExit,
  onOpenFeedback,
  playAudio,
  stopAudio,
}: ReviewScreenProps): React.JSX.Element {
  const preventContextMenu = (event: React.MouseEvent<HTMLElement>) => {
    event.preventDefault();
  };

  if (session.completed) {
    const visibleOutcomes = session.outcomes.slice(0, 6);
    const hiddenOutcomeCount = Math.max(0, session.outcomes.length - visibleOutcomes.length);

    return (
      <main className="screen" data-testid="review-screen">
        <section
          className="screen"
          style={{ padding: 0, gap: '12px' }}
          data-testid="review-complete-screen"
        >
          <header className="lesson-topbar">
            <span className="badge badge-good">✓ done</span>
            <FeedbackFlagButton onOpen={onOpenFeedback} pendingCount={pendingFeedbackCount} />
          </header>

          <div className="card card-highlight">
            <h1 className="card-title">review complete</h1>
            <p className="card-subtitle">
              {session.skippedCount > 0
                ? `${session.passedCount} passed · ${session.failedCount} failed · ${session.skippedCount} skipped`
                : `${session.passedCount} passed · ${session.failedCount} failed`}
            </p>
          </div>

          <div className="stats-row">
            <div className="stat-card">
              <span className="stat-value stat-value-good">{`+${session.xpEarned}`}</span>
              <span className="stat-label">xp earned</span>
            </div>
            <div className="stat-card">
              <span
                className={`stat-value ${session.heartsEarned > 0 ? 'stat-value-good' : ''}`}
              >
                {`+${session.heartsEarned}`}
              </span>
              <span className="stat-label">♥ earned</span>
            </div>
            <div className="stat-card">
              <span
                className={`stat-value ${progress.hearts > 0 ? 'stat-value-good' : 'stat-value-bad'}`}
              >
                {`♥ ${progress.hearts}`}
              </span>
              <span className="stat-label">{`hearts / ${MAX_HEARTS}`}</span>
            </div>
          </div>

          {visibleOutcomes.length > 0 && (
            <section className="card" aria-label="leitner schedule updates">
              <h2 className="card-title">leitner boxes</h2>
              <ul
                style={{
                  listStyle: 'none',
                  margin: 0,
                  padding: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                }}
              >
                {visibleOutcomes.map((outcome, idx) => {
                  const badge = formatOutcomeBadge(outcome.passed, outcome.skipped);
                  return (
                    <li
                      key={`${outcome.conceptId}-${outcome.itemId}-${idx}`}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                        fontSize: '0.85rem',
                        minWidth: 0,
                      }}
                    >
                      <span
                        style={{
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          minWidth: 0,
                        }}
                      >
                        {outcome.conceptId}
                      </span>
                      <span className={badge.className}>
                        {outcome.skipped
                          ? `${badge.glyph} skipped`
                          : `${badge.glyph} box ${outcome.fromBox} → ${outcome.toBox}`}
                      </span>
                    </li>
                  );
                })}
              </ul>
              {hiddenOutcomeCount > 0 && (
                <p className="card-subtitle">{`+ ${hiddenOutcomeCount} more updated`}</p>
              )}
            </section>
          )}

          {session.failedCount > 0 && (
            <p className="status-message status-message-warn">
              ! missed items dropped a box — re-locked lessons reopen after passing review
            </p>
          )}

          <div className="bottom-cta-wrap">
            <button
              type="button"
              className="btn btn-primary btn-block"
              data-testid="review-complete-home-cta"
              onContextMenu={preventContextMenu}
              onClick={onExit}
            >
              back to home
            </button>
          </div>
        </section>
      </main>
    );
  }

  const currentItem = session.items[session.index];
  const progressPercent = Math.round(
    ((session.index + 1) / Math.max(1, session.items.length)) * 100,
  );

  return (
    <main className="screen" data-testid="review-screen">
      <header className="lesson-topbar">
        <button
          type="button"
          className="btn btn-ghost"
          data-testid="review-exit-button"
          aria-label="exit review"
          onContextMenu={preventContextMenu}
          onClick={onExit}
        >
          × exit
        </button>
        <div className="lesson-progress-meta">
          <span className="lesson-step-label">
            {`review ${session.index + 1} of ${session.items.length}`}
          </span>
          <span className="lesson-hearts-label">
            {`♥ ${progress.hearts}/${MAX_HEARTS}`}
          </span>
        </div>
        <FeedbackFlagButton onOpen={onOpenFeedback} pendingCount={pendingFeedbackCount} />
      </header>

      <div className="lesson-progress-bar" aria-hidden="true">
        <div
          className="lesson-progress-fill"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <div className="lesson-body">
        {currentItem && (
          <BlockRenderer
            key={`${currentItem.conceptId}-${currentItem.originalItemId}-${session.index}`}
            step={currentItem.item}
            onComplete={onStepComplete}
            onStepPassed={onStepPassed}
            playAudio={playAudio}
            stopAudio={stopAudio}
          />
        )}
      </div>
    </main>
  );
}
