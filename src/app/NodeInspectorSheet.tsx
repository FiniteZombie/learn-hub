import { useEffect, useRef, useState } from 'react';
import type { MapCrossCoursePrereq, MapTowerNode } from '../engine/index.ts';
import type { AppRoute } from './router.ts';

export interface NodeInspectorSheetProps {
  node: MapTowerNode;
  allNodes: readonly MapTowerNode[];
  dueReviewCount: number;
  onClose: () => void;
  onJumpToTower: (lessonId: string) => void;
  onCrossCourseJump?: (prereq: MapCrossCoursePrereq, originLessonId: string) => void;
  onNavigate: (route: AppRoute) => void;
}

function getInspectorStatePill(node: MapTowerNode): { label: string; className: string } {
  switch (node.state) {
    case 'mastered':
      return {
        label: node.dueLabel ? `◆ box ${node.box}/5 · ${node.dueLabel}` : `◆ box ${node.box}/5`,
        className: 'badge badge-good',
      };
    case 'solid':
      return {
        label: node.dueLabel ? `✓ box ${node.box}/5 · ${node.dueLabel}` : `✓ box ${node.box}/5`,
        className: 'badge badge-good',
      };
    case 'due':
      return {
        label: `● due now · box ${node.box}/5`,
        className: 'badge badge-good',
      };
    case 'consolidating':
      return {
        label: node.dueLabel ? `◷ box ${node.box}/5 · ${node.dueLabel}` : `◷ box ${node.box}/5`,
        className: 'badge badge-warn',
      };
    case 'ready':
      return {
        label: `▶ unlocked · ${node.estimatedMinutes} min`,
        className: 'badge badge-good',
      };
    case 'zeroHearts':
      return {
        label: `× 0 hearts · ${node.estimatedMinutes} min`,
        className: 'badge badge-bad',
      };
    case 'locked':
      return {
        label: `! locked · ${node.estimatedMinutes} min`,
        className: 'badge badge-warn',
      };
    case 'relocked':
      return {
        label: `! prereq needed · box ${node.box}/5`,
        className: 'badge badge-warn',
      };
  }
}

function getCompactStateLabel(node: MapTowerNode): { label: string; toneClass: string } {
  switch (node.state) {
    case 'mastered':
      return { label: `◆ ${node.box}/5`, toneClass: 'map-stat-good' };
    case 'solid':
      return { label: `✓ ${node.box}/5`, toneClass: 'map-stat-good' };
    case 'due':
      return { label: '● due', toneClass: 'map-stat-good' };
    case 'consolidating':
      return { label: `◷ box ${node.box}/5`, toneClass: 'map-cta-sub-warn' };
    case 'ready':
      return { label: '▶ unlocked', toneClass: 'map-stat-good' };
    case 'zeroHearts':
      return { label: '× 0♥', toneClass: 'map-stat-bad' };
    case 'locked':
      return { label: '! locked', toneClass: 'map-cta-sub-warn' };
    case 'relocked':
      return { label: '! prereq', toneClass: 'map-cta-sub-warn' };
  }
}

export function NodeInspectorSheet({
  node,
  allNodes,
  dueReviewCount,
  onClose,
  onJumpToTower,
  onCrossCourseJump,
  onNavigate,
}: NodeInspectorSheetProps) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const lastNodeIdRef = useRef<string>(node.lessonId);
  lastNodeIdRef.current = node.lessonId;

  useEffect(() => {
    setDetailsOpen(false);
  }, [node.lessonId]);

  useEffect(() => {
    closeButtonRef.current?.focus({ preventScroll: true });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  useEffect(() => {
    return () => {
      if (typeof document === 'undefined') return;
      const trigger = document.querySelector<HTMLButtonElement>(
        `button[data-testid="map-node-${lastNodeIdRef.current}"]`,
      );
      trigger?.focus({ preventScroll: true });
    };
  }, []);

  const nodeById = new Map(allNodes.map((candidate) => [candidate.lessonId, candidate]));
  const prereqNodes = node.prereqLessonIds
    .map((id) => nodeById.get(id))
    .filter((candidate): candidate is MapTowerNode => candidate !== undefined);

  const crossPrereqs = node.crossCoursePrereqs ?? [];
  const unmetCrossPrereqs = crossPrereqs.filter((prereq) => !prereq.met);
  const blockerNodes = prereqNodes.filter((prereq) => prereq.box < 2);
  const dueBlockerIds = [
    ...unmetCrossPrereqs.filter((p) => p.isDueNow).map((p) => p.conceptId),
    ...blockerNodes.flatMap((prereq) =>
      prereq.taughtConcepts.filter((c) => c.box < 2 && c.isDueNow).map((c) => c.conceptId),
    ),
  ];
  const waitingBlockerIds = [
    ...unmetCrossPrereqs
      .filter((p) => !p.isDueNow && p.dueAt !== undefined)
      .map((p) => p.conceptId),
    ...blockerNodes.flatMap((prereq) =>
      prereq.taughtConcepts
        .filter((c) => c.box < 2 && !c.isDueNow && c.dueAt !== undefined)
        .map((c) => c.conceptId),
    ),
  ];
  const allBlockerConceptIds = [
    ...unmetCrossPrereqs.map((p) => p.conceptId),
    ...blockerNodes.flatMap((prereq) =>
      prereq.taughtConcepts.filter((c) => c.box < 2).map((c) => c.conceptId),
    ),
  ];

  const dueConceptIds = node.taughtConcepts.filter((c) => c.isDueNow).map((c) => c.conceptId);
  const taughtConceptIds = node.taughtConcepts.map((c) => c.conceptId);

  const pill = getInspectorStatePill(node);
  const compactState = getCompactStateLabel(node);

  let helperNote: string | null = null;
  let helperTone: 'warn' | 'bad' = 'warn';
  let primaryLabel = '';
  let primaryDisabled = false;
  let primaryRoute: AppRoute | null = null;
  let primaryCrossJump: MapCrossCoursePrereq | null = null;
  let secondaryLabel: string | null = null;
  let secondaryRoute: AppRoute | null = null;

  switch (node.state) {
    case 'ready':
      primaryLabel = `▶ start lesson (${node.estimatedMinutes} min)`;
      primaryRoute = { name: 'lesson', lessonId: node.lessonId };
      break;
    case 'zeroHearts':
      helperNote = '× 0 hearts left — clear a review or practice drill to earn ♥ back.';
      helperTone = 'bad';
      if (dueReviewCount > 0) {
        primaryLabel = '● review to earn ♥';
        primaryRoute = { name: 'review' };
      } else {
        primaryLabel = '◇ practice to earn ♥';
        primaryRoute = { name: 'practice' };
      }
      break;
    case 'due':
      primaryLabel = '● review this concept';
      primaryRoute = {
        name: 'review',
        conceptIds: dueConceptIds.length > 0 ? dueConceptIds : taughtConceptIds,
      };
      secondaryLabel = '↺ replay lesson';
      secondaryRoute = { name: 'lesson', lessonId: node.lessonId };
      break;
    case 'consolidating':
      helperNote = "replaying before 4:00 am won't advance box 1 — use practice to stay sharp.";
      primaryLabel = '◇ drill weak spot';
      primaryRoute = { name: 'practice', conceptIds: taughtConceptIds };
      secondaryLabel = '↺ replay lesson';
      secondaryRoute = { name: 'lesson', lessonId: node.lessonId };
      break;
    case 'solid':
    case 'mastered':
      primaryLabel = '◇ extra practice';
      primaryRoute = { name: 'practice', conceptIds: taughtConceptIds };
      secondaryLabel = '↺ replay lesson';
      secondaryRoute = { name: 'lesson', lessonId: node.lessonId };
      break;
    case 'locked':
      if (dueBlockerIds.length > 0) {
        primaryLabel = '● review blocking concept';
        primaryRoute = { name: 'review', conceptIds: dueBlockerIds };
      } else if (waitingBlockerIds.length > 0) {
        primaryLabel = '◇ practice blocking weak spots';
        primaryRoute = { name: 'practice', conceptIds: waitingBlockerIds };
      } else if (unmetCrossPrereqs[0] && onCrossCourseJump) {
        primaryCrossJump = unmetCrossPrereqs[0];
        primaryLabel = `↗ unblock in ${primaryCrossJump.sourceCourseShort}`;
      } else {
        primaryLabel = '! reach box 2 in prerequisites first';
        primaryDisabled = true;
      }
      break;
    case 'relocked':
      helperNote = 'prerequisite dropped below box 2 — review or drill blockers to re-energize.';
      if (dueBlockerIds.length > 0) {
        primaryLabel = '● review blocking concept';
        primaryRoute = { name: 'review', conceptIds: dueBlockerIds };
      } else {
        primaryLabel = '◇ practice blocking weak spots';
        primaryRoute = {
          name: 'practice',
          conceptIds:
            allBlockerConceptIds.length > 0 ? allBlockerConceptIds : waitingBlockerIds,
        };
      }
      secondaryLabel = '↺ replay lesson';
      secondaryRoute = { name: 'lesson', lessonId: node.lessonId };
      break;
  }

  return (
    <section
      className="map-peek-bar map-glass-strong"
      data-testid="map-node-sheet"
      role="dialog"
      aria-modal="false"
      aria-labelledby="map-node-sheet-title"
    >
      <div className="map-peek-head">
        <div className="map-peek-title-wrap">
          <h2 id="map-node-sheet-title" className="map-peek-title">
            {node.title}
          </h2>
          <div className="map-peek-pips-row">
            <span className="mini-pips" aria-hidden="true">
              {Array.from({ length: 5 }, (_, i) => {
                const filled = i < node.box;
                const fillClass = node.box >= 2 ? 'mini-pip-good' : 'mini-pip-warn';
                return (
                  <span key={i} className={`mini-pip${filled ? ` ${fillClass}` : ''}`} />
                );
              })}
            </span>
            <span className={compactState.toneClass}>{compactState.label}</span>
            {node.drilledToday && <span className="map-stat-good">✓ drilled</span>}
          </div>
        </div>
        <div className="map-peek-controls">
          <button
            type="button"
            className="map-peek-btn"
            data-testid="map-peek-details-toggle"
            aria-expanded={detailsOpen}
            onClick={() => setDetailsOpen((open) => !open)}
          >
            {detailsOpen ? 'details ▾' : 'details ▴'}
          </button>
          <button
            ref={closeButtonRef}
            type="button"
            className="map-peek-btn"
            data-testid="map-node-sheet-close"
            aria-label="close inspector"
            onClick={onClose}
          >
            ×
          </button>
        </div>
      </div>

      <button
        type="button"
        className="btn btn-primary btn-block"
        data-testid="map-sheet-primary-cta"
        disabled={primaryDisabled}
        onClick={() => {
          if (primaryDisabled) return;
          if (primaryCrossJump && onCrossCourseJump) {
            onCrossCourseJump(primaryCrossJump, node.lessonId);
            return;
          }
          if (!primaryRoute) return;
          onClose();
          onNavigate(primaryRoute);
        }}
      >
        {primaryLabel}
      </button>

      {detailsOpen && (
        <div className="map-peek-drawer" data-testid="map-peek-details">
          <div className="change-meta">
            <span className={pill.className}>{pill.label}</span>
            {node.drilledToday && <span className="badge badge-good">✓ drilled today</span>}
          </div>

          <p className="map-peek-summary">{node.summary}</p>

          {node.taughtConcepts.length > 1 && (
            <div className="map-peek-section">
              <span className="map-peek-section-label">concepts</span>
              <ul className="prereq-list">
                {node.taughtConcepts.map((concept) => (
                  <li className="prereq-row" key={concept.conceptId}>
                    <div className="prereq-row-top">
                      <span className="prereq-name">{concept.title}</span>
                      <span
                        className={`badge ${
                          concept.isDueNow || concept.box >= 2
                            ? 'badge-good'
                            : concept.box === 1
                              ? 'badge-warn'
                              : ''
                        }`}
                      >
                        {`box ${concept.box}/5`}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {helperNote && (
            <p
              className={`status-message ${helperTone === 'bad' ? 'status-message-bad' : 'status-message-warn'}`}
            >
              {helperNote}
            </p>
          )}

          {(crossPrereqs.length > 0 || prereqNodes.length > 0) && (
            <div className="map-peek-section">
              <span className="map-peek-section-label">prerequisites</span>
              <div className="map-peek-prereqs">
                {crossPrereqs.map((prereq) => (
                  <button
                    key={`cross-${prereq.conceptId}`}
                    type="button"
                    className={`map-prereq-chip${prereq.met ? ' map-prereq-chip-good' : ' map-prereq-chip-warn'}`}
                    data-testid={`map-cross-prereq-jump-${prereq.sourceLessonId}`}
                    onClick={() => {
                      if (onCrossCourseJump) {
                        onCrossCourseJump(prereq, node.lessonId);
                      } else {
                        onJumpToTower(prereq.sourceLessonId);
                      }
                    }}
                  >
                    <span>{`→ ${prereq.sourceCourseShort}: ${prereq.sourceLessonTitle}`}</span>
                    <span className="map-prereq-chip-box">{`box ${prereq.box}/${prereq.requiredBox}`}</span>
                  </button>
                ))}
                {prereqNodes.map((prereq) => {
                  const met = prereq.box >= 2;
                  return (
                    <button
                      key={prereq.lessonId}
                      type="button"
                      className={`map-prereq-chip${met ? ' map-prereq-chip-good' : ' map-prereq-chip-warn'}`}
                      data-testid={`map-prereq-jump-${prereq.lessonId}`}
                      onClick={() => onJumpToTower(prereq.lessonId)}
                    >
                      <span>{`${met ? '✓' : '!'} ${prereq.title}`}</span>
                      <span className="map-prereq-chip-box">{`box ${prereq.box}/2`}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {secondaryLabel && secondaryRoute && (
            <button
              type="button"
              className="btn btn-secondary btn-block"
              data-testid="map-sheet-secondary-cta"
              onClick={() => {
                onClose();
                onNavigate(secondaryRoute);
              }}
            >
              {secondaryLabel}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
