import type React from 'react';
import { BlockRenderer } from '../blocks/index.ts';
import type {
  BlockResult,
  CompiledCourse,
  PatternAudioSpec,
  ProgressState,
} from '../contract/index.ts';
import { MAX_HEARTS, formatReviewDueLabel } from '../engine/index.ts';
import type { ReviewSession } from '../engine/index.ts';
import { FeedbackFlagButton } from '../feedback/index.ts';

export interface ReviewScreenProps {
  session: ReviewSession;
  progress: ProgressState;
  course?: CompiledCourse;
  courses?: readonly CompiledCourse[];
  now?: Date;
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
  course,
  courses,
  now,
  pendingFeedbackCount,
  onStepComplete,
  onStepPassed,
  onExit,
  onOpenFeedback,
  playAudio,
  stopAudio,
}: ReviewScreenProps): React.JSX.Element {
  const isPractice = session.mode === 'practice';
  const conceptTitles = new Map<string, string>();
  const scopeCourses = courses && courses.length > 0 ? courses : course ? [course] : [];
  for (const c of scopeCourses) {
    for (const def of c.concepts) {
      if (!conceptTitles.has(def.id)) {
        conceptTitles.set(def.id, def.title.toLowerCase());
      }
    }
  }
  const resolveTitle = (conceptId: string): string => conceptTitles.get(conceptId) ?? conceptId;
  const referenceNow = now ?? new Date();

  const preventContextMenu = (event: React.MouseEvent<HTMLElement>) => {
    event.preventDefault();
  };

  if (session.completed) {
    if (isPractice) {
      const practicedIds = Array.from(
        new Set([
          ...session.outcomes.map((o) => o.conceptId),
          ...(session.targetConceptIds ?? []),
        ]),
      ).slice(0, 6);

      return (
        <main className="screen" data-testid="review-screen">
          <section
            className="screen"
            style={{ padding: 0, gap: '12px' }}
            data-testid="review-complete-screen"
          >
            <header className="lesson-topbar">
              <span className="badge badge-good">◇ practice</span>
              <FeedbackFlagButton onOpen={onOpenFeedback} pendingCount={pendingFeedbackCount} />
            </header>

            <div className="card card-highlight">
              <h1 className="card-title">practice complete</h1>
              <p className="card-subtitle">
                {session.skippedCount > 0
                  ? `${session.passedCount} passed · ${session.failedCount} missed · ${session.skippedCount} skipped`
                  : `${session.passedCount} passed · ${session.failedCount} missed`}
              </p>
            </div>

            <div className="stats-row">
              <div className="stat-card">
                <span className="stat-value stat-value-good">{`+${session.xpEarned}`}</span>
                <span className="stat-label">xp earned</span>
              </div>
              <div className="stat-card">
                <span className="stat-value" style={{ fontSize: '0.92rem' }}>unchanged</span>
                <span className="stat-label">leitner boxes</span>
              </div>
              {session.heartsEarned > 0 ? (
                <div className="stat-card">
                  <span className="stat-value stat-value-good">{`+${session.heartsEarned}`}</span>
                  <span className="stat-label">♥ earned</span>
                </div>
              ) : (
                <div className="stat-card">
                  <span
                    className={`stat-value ${progress.hearts > 0 ? 'stat-value-good' : 'stat-value-bad'}`}
                  >
                    {`♥ ${progress.hearts}`}
                  </span>
                  <span className="stat-label">{`hearts / ${MAX_HEARTS}`}</span>
                </div>
              )}
            </div>

            <section
              className="card"
              data-testid="practice-schedule-note"
              aria-label="spaced review schedule"
            >
              <h2 className="card-title">spaced review schedule</h2>
              {practicedIds.length > 0 && (
                <ul className="prereq-list">
                  {practicedIds.map((conceptId) => {
                    const entry = progress.concepts[conceptId];
                    const dueLabel = entry
                      ? formatReviewDueLabel(entry.dueAt, referenceNow)
                      : 'unscheduled';
                    const isDue = dueLabel === 'due now';
                    return (
                      <li className="prereq-row" key={conceptId}>
                        <div className="prereq-row-top">
                          <span className="prereq-name">{resolveTitle(conceptId)}</span>
                          <span className={`badge ${isDue ? 'badge-good' : 'badge-warn'}`}>
                            {entry ? `box ${entry.box}` : 'unscheduled'}
                          </span>
                        </div>
                        <div className="prereq-row-bottom">
                          <span
                            className={`prereq-meta ${isDue ? 'prereq-meta-good' : 'prereq-meta-warn'}`}
                          >
                            {isDue ? '● due now' : `◷ review ${dueLabel}`}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
              <p className="card-subtitle">
                extra drills sharpen your ear now — spaced reviews after sleep advance your box.
              </p>
            </section>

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
              <ul className="prereq-list">
                {visibleOutcomes.map((outcome, idx) => {
                  const badge = formatOutcomeBadge(outcome.passed, outcome.skipped);
                  const nextLabel =
                    !outcome.skipped && outcome.nextDueAt
                      ? `◷ next ${formatReviewDueLabel(outcome.nextDueAt, referenceNow)}`
                      : '';
                  return (
                    <li
                      key={`${outcome.conceptId}-${outcome.itemId}-${idx}`}
                      className="prereq-row"
                    >
                      <div className="prereq-row-top">
                        <span className="prereq-name">{resolveTitle(outcome.conceptId)}</span>
                        <span className={badge.className}>
                          {outcome.skipped
                            ? `${badge.glyph} skipped`
                            : `${badge.glyph} box ${outcome.fromBox} → ${outcome.toBox}`}
                        </span>
                      </div>
                      {nextLabel && (
                        <div className="prereq-row-bottom">
                          <span className="prereq-meta">{nextLabel}</span>
                        </div>
                      )}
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
          aria-label={isPractice ? 'exit practice' : 'exit review'}
          onContextMenu={preventContextMenu}
          onClick={onExit}
        >
          × exit
        </button>
        <div className="lesson-progress-meta">
          <span className="lesson-step-label">
            {isPractice
              ? `◇ practice ${session.index + 1} of ${session.items.length}`
              : `review ${session.index + 1} of ${session.items.length}`}
          </span>
          <span className="lesson-hearts-label">
            {isPractice
              ? 'unscheduled · boxes unchanged'
              : `♥ ${progress.hearts}/${MAX_HEARTS}`}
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
