import { useEffect, useRef, useState } from 'react';
import type React from 'react';
import {
  getSharedAudioEngine,
  startLoopAudio,
  stopPatternAudio,
  triggerVoiceAudition,
} from '../../audio/index.ts';
import { parseStepPattern } from '../../contract/index.ts';
import type {
  BlockResult,
  DrumPattern,
  DrumTrackName,
  DrumVelocityChar,
  StepSequencer16Step,
} from '../../contract/index.ts';
import {
  EMPTY_STEP_PATTERN,
  TRACK_SHORT_LABELS,
  formatSwingChip,
} from '../patternModel.ts';
import {
  BEAT_SUBDIVISION_LABELS,
  LONG_PRESS_DELAY_MS,
  LONG_PRESS_MOVE_LIMIT_PX,
  VELOCITY_PICKER_OPTIONS,
  clearSequencerAll,
  clearSequencerTrack,
  computePopoverPosition,
  createSequencerState,
  editSequencerCell,
  getActiveTracksInFocusOrder,
  getActiveTracksInOverviewOrder,
  isVelocityJudged,
  resolveInitialFocusTrack,
  sequencerToBlockResult,
  submitSequencerAttempt,
  tapCellToken,
} from './model.ts';
import type { CellDiffState, PopoverRect } from './model.ts';
import './sequencer.css';

export interface StepSequencer16BlockProps {
  step: StepSequencer16Step;
  onComplete: (result: BlockResult) => void;
  onStepPassed?: () => void;
}

type TransportMode = 'stopped' | 'target' | 'mine';

interface PopoverState {
  stepIndex: number;
  rect: PopoverRect;
}

function renderVelocityToken(token: DrumVelocityChar): React.JSX.Element {
  switch (token) {
    case 'X':
      return (
        <span className="seq-token-wrap" aria-hidden="true">
          <span className="seq-token-X">▲</span>
        </span>
      );
    case 'x':
      return (
        <span className="seq-token-wrap" aria-hidden="true">
          <span className="seq-token-x" />
        </span>
      );
    case 'g':
      return (
        <span className="seq-token-wrap" aria-hidden="true">
          <span className="seq-token-g" />
          <span className="seq-token-g-label">g</span>
        </span>
      );
    case '.':
      return (
        <span className="seq-token-wrap" aria-hidden="true">
          <span className="seq-token-rest" />
        </span>
      );
  }
}

function overviewDotClass(token: DrumVelocityChar): string {
  return token === '.' ? 'seq-ov-dot seq-ov-dot-rest' : `seq-ov-dot seq-ov-dot-${token}`;
}

export function StepSequencer16Block({
  step,
  onComplete,
  onStepPassed,
}: StepSequencer16BlockProps) {
  const { props, judge, hints } = step;
  const hasTwoBars = props.bar1Context !== undefined;
  const velocityEnabled = isVelocityJudged(judge);
  const allowPlayTarget = props.allowPlayTarget !== false;
  const lockedSet = new Set<DrumTrackName>(props.lockedTracks ?? []);
  const focusTracks = getActiveTracksInFocusOrder(props.targetTracks);
  const overviewTracks = getActiveTracksInOverviewOrder(props.targetTracks);

  const [state, setState] = useState(() => createSequencerState(props));
  const [focusedTrack, setFocusedTrack] = useState<DrumTrackName>(() =>
    resolveInitialFocusTrack(props),
  );
  const [transportMode, setTransportMode] = useState<TransportMode>('stopped');
  const [popover, setPopover] = useState<PopoverState | null>(null);
  const [actionsMenuOpen, setActionsMenuOpen] = useState(false);
  const [hintOpen, setHintOpen] = useState(false);
  const [revealedHints, setRevealedHints] = useState(1);

  const liveTracksRef = useRef<DrumPattern>(state.userTracks);
  liveTracksRef.current = state.userTracks;
  const passedNotifiedRef = useRef(false);

  const shellRef = useRef<HTMLElement | null>(null);
  const bar1PhaseRef = useRef<HTMLDivElement | null>(null);
  const bar2PhaseRef = useRef<HTMLDivElement | null>(null);
  const gridCellRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const ovBar1Refs = useRef<Map<string, HTMLSpanElement>>(new Map());
  const ovBar2Refs = useRef<Map<string, HTMLSpanElement>>(new Map());

  const transportModeRef = useRef<TransportMode>('stopped');
  transportModeRef.current = transportMode;
  const transportReqRef = useRef(0);

  const longPressTimerRef = useRef<number | null>(null);
  const pointerStartRef = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  const longPressTriggeredRef = useRef(false);
  const suppressNextClickRef = useRef(false);

  const dismissPopover = (): void => {
    suppressNextClickRef.current = false;
    setPopover(null);
  };

  const dismissActionsMenu = (): void => {
    setActionsMenuOpen(false);
  };

  const terminal = state.phase === 'passed' || state.phase === 'revealed';
  const isFocusedLocked = lockedSet.has(focusedTrack);
  const allTracksLocked = focusTracks.every((track) => lockedSet.has(track));

  const clearLongPressTimer = (): void => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pointerStartRef.current = null;
  };

  useEffect(() => {
    const engine = getSharedAudioEngine();
    const detach = engine.attachPlayhead({
      rootElement: () => shellRef.current,
      bar1Element: () => bar1PhaseRef.current,
      bar2Element: () => bar2PhaseRef.current,
      getStepElements: (stepInBar, barIndex) => {
        const els: Array<HTMLElement | null> = [];
        for (const track of overviewTracks) {
          if (hasTwoBars && barIndex === 0) {
            els.push(ovBar1Refs.current.get(`${track}:${stepInBar}`) ?? null);
          } else {
            els.push(ovBar2Refs.current.get(`${track}:${stepInBar}`) ?? null);
          }
        }
        if (!hasTwoBars || barIndex === 1) {
          els.push(gridCellRefs.current[stepInBar] ?? null);
        }
        return els;
      },
    });
    return () => {
      transportReqRef.current += 1;
      clearLongPressTimer();
      detach();
      stopPatternAudio();
    };
  }, [hasTwoBars, overviewTracks.join(',')]);

  useEffect(() => {
    if (!popover && !actionsMenuOpen) return;
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        dismissPopover();
        dismissActionsMenu();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [popover, actionsMenuOpen]);

  const handleToggleTransport = async (mode: 'target' | 'mine'): Promise<void> => {
    const reqId = (transportReqRef.current += 1);
    if (transportModeRef.current === mode) {
      stopPatternAudio();
      setTransportMode('stopped');
      return;
    }

    stopPatternAudio();
    setTransportMode(mode);

    const started = await startLoopAudio({
      tracks: props.bar1Context ?? (mode === 'target' ? props.targetTracks : liveTracksRef.current),
      ...(hasTwoBars
        ? {
            bar2Tracks: mode === 'target' ? props.targetTracks : liveTracksRef.current,
            phraseBars: 2 as const,
          }
        : { phraseBars: 1 as const }),
      getPattern: (barIndex) => {
        if (hasTwoBars && barIndex === 0 && props.bar1Context) {
          return props.bar1Context;
        }
        return mode === 'target' ? props.targetTracks : liveTracksRef.current;
      },
      bpm: props.bpm,
      swing: props.swing,
      kit: props.kit,
      loop: true,
      onStop: (reason) => {
        if (reason !== 'replaced' && transportReqRef.current === reqId) {
          setTransportMode('stopped');
        }
      },
    });

    if (!started && transportReqRef.current === reqId) {
      setTransportMode('stopped');
    }
  };

  const applyCellEdit = (stepIndex: number, nextToken: DrumVelocityChar): void => {
    if (terminal || isFocusedLocked) return;

    setState((prev) => {
      const next = editSequencerCell(prev, focusedTrack, stepIndex, nextToken);
      liveTracksRef.current = next.userTracks;
      if (transportModeRef.current === 'mine') {
        getSharedAudioEngine().updatePatterns(
          hasTwoBars ? { bar2Tracks: next.userTracks } : { tracks: next.userTracks },
        );
      }
      return next;
    });

    if (transportModeRef.current === 'stopped' && nextToken !== '.') {
      void getSharedAudioEngine().triggerOneShotVoice(focusedTrack, nextToken);
    }
  };

  const handleCellTap = (stepIndex: number): void => {
    if (terminal || isFocusedLocked) return;
    const steps = parseStepPattern(liveTracksRef.current[focusedTrack] ?? EMPTY_STEP_PATTERN);
    const current = steps[stepIndex] ?? '.';
    applyCellEdit(stepIndex, tapCellToken(current));
  };

  const openVelocityPopover = (stepIndex: number, el: HTMLButtonElement | null): void => {
    if (!el) return;
    dismissActionsMenu();
    const box = el.getBoundingClientRect();
    const rowIndex = Math.floor(stepIndex / 4);
    const rect = computePopoverPosition(box, window.innerWidth, rowIndex);
    setPopover({ stepIndex, rect });
  };

  const handleClearTrack = (): void => {
    dismissActionsMenu();
    if (terminal || isFocusedLocked) return;
    setState((prev) => {
      const next = clearSequencerTrack(prev, focusedTrack, props.lockedTracks);
      liveTracksRef.current = next.userTracks;
      if (transportModeRef.current === 'mine') {
        getSharedAudioEngine().updatePatterns(
          hasTwoBars ? { bar2Tracks: next.userTracks } : { tracks: next.userTracks },
        );
      }
      return next;
    });
  };

  const handleClearAll = (): void => {
    dismissActionsMenu();
    if (terminal || allTracksLocked) return;
    setState((prev) => {
      const next = clearSequencerAll(prev, props.lockedTracks);
      liveTracksRef.current = next.userTracks;
      if (transportModeRef.current === 'mine') {
        getSharedAudioEngine().updatePatterns(
          hasTwoBars ? { bar2Tracks: next.userTracks } : { tracks: next.userTracks },
        );
      }
      return next;
    });
  };

  const handleCellPointerDown = (
    stepIndex: number,
    event: React.PointerEvent<HTMLButtonElement>,
  ): void => {
    suppressNextClickRef.current = false;
    if (terminal || isFocusedLocked || !velocityEnabled) return;
    clearLongPressTimer();
    longPressTriggeredRef.current = false;
    pointerStartRef.current = {
      x: event.clientX,
      y: event.clientY,
      pointerId: event.pointerId,
    };
    const targetEl = event.currentTarget;

    longPressTimerRef.current = window.setTimeout(() => {
      longPressTimerRef.current = null;
      pointerStartRef.current = null;
      longPressTriggeredRef.current = true;
      suppressNextClickRef.current = true;
      navigator.vibrate?.(20);
      openVelocityPopover(stepIndex, targetEl);
    }, LONG_PRESS_DELAY_MS);
  };

  const handleCellPointerMove = (event: React.PointerEvent<HTMLButtonElement>): void => {
    const start = pointerStartRef.current;
    if (!start || start.pointerId !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.hypot(dx, dy) > LONG_PRESS_MOVE_LIMIT_PX) {
      clearLongPressTimer();
    }
  };

  const handleCellPointerUp = (event: React.PointerEvent<HTMLButtonElement>): void => {
    clearLongPressTimer();
    // Prevent releasing the finger after a long-press from toggling the cell or closing the popover.
    if (longPressTriggeredRef.current) {
      longPressTriggeredRef.current = false;
      event.preventDefault();
    }
  };

  const handleCellClick = (stepIndex: number): void => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    handleCellTap(stepIndex);
  };

  const handleVelocityPick = (token: DrumVelocityChar): void => {
    if (!popover) return;
    applyCellEdit(popover.stepIndex, token);
    dismissPopover();
  };

  const handlePrimaryCta = (): void => {
    dismissPopover();
    dismissActionsMenu();
    if (terminal) {
      transportReqRef.current += 1;
      stopPatternAudio();
      setTransportMode('stopped');
      onComplete(sequencerToBlockResult(state));
      return;
    }

    const next = submitSequencerAttempt(state, props, judge, focusedTrack);
    liveTracksRef.current = next.userTracks;
    if (next.phase === 'revealed' && transportModeRef.current === 'mine') {
      transportReqRef.current += 1;
      stopPatternAudio();
      setTransportMode('stopped');
    }
    setState(next);
    if (!passedNotifiedRef.current && next.phase === 'passed') {
      passedNotifiedRef.current = true;
      onStepPassed?.();
    }
  };

  const focusedSteps = parseStepPattern(state.userTracks[focusedTrack] ?? EMPTY_STEP_PATTERN);
  const focusedDiffs = state.diffsByTrack[focusedTrack];
  const hasHints = Boolean(hints && hints.length > 0);
  const popoverCurrentToken: DrumVelocityChar | null = popover
    ? (focusedSteps[popover.stepIndex] ?? '.')
    : null;

  const transportGridCols = allowPlayTarget
    ? hasHints
      ? 'minmax(0, 1fr) minmax(0, 1fr) minmax(48px, auto)'
      : 'minmax(0, 1fr) minmax(0, 1fr)'
    : hasHints
      ? 'minmax(0, 1fr) minmax(48px, auto)'
      : 'minmax(0, 1fr)';

  const swingLabel = formatSwingChip(props.swing);

  return (
    <section
      ref={shellRef}
      className="seq-shell"
      data-block-type="step_sequencer_16"
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="seq-top">
        <div className="seq-top-main">
          <h2 className="seq-prompt">{props.prompt}</h2>
          <div className="seq-chips">
            <span className="seq-chip">{`${props.bpm} bpm · ${swingLabel}`}</span>
            {velocityEnabled ? (
              <span className="seq-chip seq-chip-accent">hold cell: X / x / g</span>
            ) : (
              <span className="seq-chip">hits only</span>
            )}
          </div>
        </div>
        <div className="seq-actions-wrap">
          <button
            type="button"
            data-testid="seq-actions-btn"
            aria-label="pattern actions"
            aria-haspopup="menu"
            aria-expanded={actionsMenuOpen}
            disabled={terminal}
            className={`seq-actions-btn${actionsMenuOpen ? ' is-open' : ''}`}
            onClick={() => {
              if (terminal) return;
              dismissPopover();
              setHintOpen(false);
              setActionsMenuOpen((open) => !open);
            }}
            onContextMenu={(e) => e.preventDefault()}
          >
            <span aria-hidden="true">⚙</span>
          </button>
          {actionsMenuOpen && !terminal ? (
            <>
              <div
                className="seq-popover-backdrop"
                aria-hidden="true"
                onPointerDown={dismissActionsMenu}
              />
              <div
                role="menu"
                aria-label="pattern actions"
                data-testid="seq-actions-menu"
                className="seq-actions-menu"
                onContextMenu={(e) => e.preventDefault()}
              >
                <button
                  type="button"
                  role="menuitem"
                  data-testid="seq-clear-track"
                  disabled={terminal || isFocusedLocked}
                  className="seq-action-item seq-action-track"
                  onClick={handleClearTrack}
                  onContextMenu={(e) => e.preventDefault()}
                >
                  {`× clear ${TRACK_SHORT_LABELS[focusedTrack]}`}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  data-testid="seq-clear-all"
                  disabled={terminal || allTracksLocked}
                  className="seq-action-item seq-action-all"
                  onClick={handleClearAll}
                  onContextMenu={(e) => e.preventDefault()}
                >
                  × clear all
                </button>
              </div>
            </>
          ) : null}
        </div>
      </div>

      <div className="seq-overview" aria-label="pattern overview">
        {hasTwoBars ? (
          <div className="seq-phase-strip">
            <div ref={bar1PhaseRef} className="seq-phase-pill seq-phase-bar1">
              bar 1 · base (locked)
            </div>
            <div ref={bar2PhaseRef} className="seq-phase-pill seq-phase-bar2">
              {`bar 2 · ${props.bar2Label}`}
            </div>
          </div>
        ) : null}

        {overviewTracks.map((track) => {
          const bar2Steps = parseStepPattern(state.userTracks[track] ?? EMPTY_STEP_PATTERN);
          const bar1Steps = hasTwoBars
            ? parseStepPattern(props.bar1Context?.[track] ?? EMPTY_STEP_PATTERN)
            : null;
          return (
            <div key={track} className="seq-overview-lane">
              <span
                className={`seq-overview-label${track === focusedTrack ? ' is-focused' : ''}`}
              >
                {TRACK_SHORT_LABELS[track]}
              </span>
              <div className="seq-overview-beats">
                {[0, 1, 2, 3].map((beat) => (
                  <div key={beat} className="seq-overview-beat">
                    {[0, 1, 2, 3].map((sub) => {
                      const stepIdx = beat * 4 + sub;
                      const b2Token = bar2Steps[stepIdx] ?? '.';
                      const b1Token = bar1Steps?.[stepIdx] ?? '.';
                      return (
                        <span key={stepIdx} className="seq-overview-step-wrap">
                          {hasTwoBars ? (
                            <span
                              ref={(el) => {
                                const key = `${track}:${stepIdx}`;
                                if (el) ovBar1Refs.current.set(key, el);
                                else ovBar1Refs.current.delete(key);
                              }}
                              className="seq-overview-step seq-ov-bar1"
                            >
                              <span className={overviewDotClass(b1Token)} />
                            </span>
                          ) : null}
                          <span
                            ref={(el) => {
                              const key = `${track}:${stepIdx}`;
                              if (el) ovBar2Refs.current.set(key, el);
                              else ovBar2Refs.current.delete(key);
                            }}
                            className={`seq-overview-step${hasTwoBars ? ' seq-ov-bar2' : ''}`}
                          >
                            <span className={overviewDotClass(b2Token)} />
                          </span>
                        </span>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <div
        role="tablist"
        aria-label="track focus"
        className="seq-track-tabs"
        style={{ gridTemplateColumns: `repeat(${focusTracks.length}, minmax(0, 1fr))` }}
      >
        {focusTracks.map((track) => {
          const isActive = track === focusedTrack;
          const isLocked = lockedSet.has(track);
          const badge = !isActive ? (state.trackBadges[track] ?? null) : null;

          return (
            <button
              key={track}
              type="button"
              role="tab"
              aria-selected={isActive}
              data-testid={`seq-track-tab-${track}`}
              className={`seq-track-tab${isActive ? ' is-active' : ''}${isLocked ? ' is-locked' : ''}`}
              onClick={() => {
                dismissPopover();
                dismissActionsMenu();
                setFocusedTrack(track);
                void triggerVoiceAudition(track, 'x');
              }}
              onContextMenu={(e) => e.preventDefault()}
            >
              <span>{TRACK_SHORT_LABELS[track]}</span>
              {isLocked ? (
                <span className="seq-tab-lock" aria-label="locked">
                  🔒
                </span>
              ) : null}
              {badge ? (
                <span
                  className={`seq-tab-badge ${badge === '×' ? 'seq-tab-badge-hit' : 'seq-tab-badge-vel'}`}
                  aria-label={badge === '×' ? 'hit mismatch' : 'velocity mismatch'}
                >
                  {badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="seq-grid-wrap" onContextMenu={(e) => e.preventDefault()}>
        <div className="seq-col-headers" aria-hidden="true">
          {BEAT_SUBDIVISION_LABELS.map((label) => (
            <span key={label} className="seq-col-header">
              {label}
            </span>
          ))}
        </div>

        <div className="seq-grid" role="group" aria-label={`${TRACK_SHORT_LABELS[focusedTrack]} 16 steps`}>
          {[0, 1, 2, 3].map((beat) => (
            <div key={beat} className="seq-beat-row">
              {[0, 1, 2, 3].map((sub) => {
                const stepIdx = beat * 4 + sub;
                const token = focusedSteps[stepIdx] ?? '.';
                const diff: CellDiffState =
                  state.phase === 'idle' ? null : (focusedDiffs?.[stepIdx] ?? null);
                const isDownbeat = sub === 0;
                const cellLabel = `${TRACK_SHORT_LABELS[focusedTrack]} beat ${beat + 1} ${BEAT_SUBDIVISION_LABELS[sub]} ${token === '.' ? 'rest' : token}`;

                return (
                  <button
                    key={stepIdx}
                    ref={(el) => {
                      gridCellRefs.current[stepIdx] = el;
                    }}
                    type="button"
                    data-testid={`seq-cell-${stepIdx}`}
                    data-step={stepIdx}
                    data-velocity={token}
                    data-diff={diff ?? 'none'}
                    aria-label={cellLabel}
                    aria-disabled={isFocusedLocked || terminal}
                    className={`seq-cell${isDownbeat ? ' is-downbeat' : ''}${isFocusedLocked ? ' is-locked' : ''}`}
                    onContextMenu={(e) => e.preventDefault()}
                    onPointerDown={(e) => handleCellPointerDown(stepIdx, e)}
                    onPointerMove={handleCellPointerMove}
                    onPointerUp={handleCellPointerUp}
                    onPointerCancel={clearLongPressTimer}
                    onClick={() => handleCellClick(stepIdx)}
                  >
                    {isDownbeat ? <span className="seq-beat-badge">{beat + 1}</span> : null}
                    {diff === 'match' ? (
                      <span className="seq-diff-badge seq-diff-badge-match" aria-hidden="true">
                        ✓
                      </span>
                    ) : null}
                    {diff === 'extra' ? (
                      <span className="seq-diff-badge seq-diff-badge-extra" aria-hidden="true">
                        ×
                      </span>
                    ) : null}
                    {diff === 'wrong_velocity' ? (
                      <span className="seq-diff-badge seq-diff-badge-vel" aria-hidden="true">
                        !
                      </span>
                    ) : null}
                    {diff === 'missing' && token === '.' ? (
                      <span className="seq-missing-glyph" aria-hidden="true">
                        ◌
                      </span>
                    ) : (
                      renderVelocityToken(token)
                    )}
                    {diff === 'missing' && token !== '.' ? (
                      <span className="seq-diff-badge seq-diff-badge-missing" aria-hidden="true">
                        ◌
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="seq-bottom-stack">
        <div className="seq-transport-row" style={{ gridTemplateColumns: transportGridCols }}>
          {allowPlayTarget ? (
            <button
              type="button"
              data-testid="seq-play-target"
              className={`seq-transport-btn${transportMode === 'target' ? ' is-active' : ''}`}
              onClick={() => void handleToggleTransport('target')}
            >
              {transportMode === 'target' ? '■ stop target' : '▶ play target'}
            </button>
          ) : null}
          <button
            type="button"
            data-testid="seq-play-mine"
            className={`seq-transport-btn${transportMode === 'mine' ? ' is-active' : ''}`}
            onClick={() => void handleToggleTransport('mine')}
          >
            {transportMode === 'mine' ? '■ stop mine' : '▶ play mine'}
          </button>
          {hasHints ? (
            <button
              type="button"
              data-testid="seq-hint-btn"
              className="seq-transport-btn seq-hint-btn"
              onClick={() => {
                dismissPopover();
                dismissActionsMenu();
                setHintOpen((open) => !open);
              }}
            >
              ! hint
            </button>
          ) : null}
        </div>

        <div className="seq-status-slot">
          {state.phase === 'idle' ? (
            <p className="seq-status-idle">
              {hasTwoBars ? (
                <>
                  <span className="seq-status-bar1">listening: bar 1 base</span>
                  <span className="seq-status-default">
                    {isFocusedLocked
                      ? `read-only track · ${TRACK_SHORT_LABELS[focusedTrack]}`
                      : `editing bar 2 · ${TRACK_SHORT_LABELS[focusedTrack]}`}
                  </span>
                </>
              ) : isFocusedLocked ? (
                `read-only track · ${TRACK_SHORT_LABELS[focusedTrack]}`
              ) : velocityEnabled ? (
                `tap to toggle · hold for X / x / g on ${TRACK_SHORT_LABELS[focusedTrack]}`
              ) : (
                `tap cells to toggle hits on ${TRACK_SHORT_LABELS[focusedTrack]}`
              )}
            </p>
          ) : null}

          {state.phase === 'retry' ? (
            <div role="status" data-testid="feedback-banner" className="seq-feedback seq-feedback-retry">
              {state.feedbackText}
            </div>
          ) : null}

          {state.phase === 'passed' ? (
            <div role="status" data-testid="feedback-banner" className="seq-feedback seq-feedback-passed">
              <span className="seq-feedback-title">✓ match</span>
              <span>{state.feedbackText}</span>
            </div>
          ) : null}

          {state.phase === 'revealed' ? (
            <div
              role="status"
              data-testid="feedback-banner"
              className="seq-feedback seq-feedback-revealed"
            >
              <span className="seq-feedback-title">! answer revealed</span>
              <span>{state.feedbackText}</span>
            </div>
          ) : null}
        </div>

        <button
          type="button"
          data-testid="block-primary-cta"
          className={`seq-primary-cta${state.phase === 'revealed' ? ' is-warn' : ''}`}
          onClick={handlePrimaryCta}
        >
          {terminal ? 'continue' : 'check'}
        </button>
      </div>

      {hintOpen && hints && hints.length > 0 ? (
        <div
          role="dialog"
          aria-label="hints"
          data-testid="seq-hint-overlay"
          className="seq-hint-overlay"
        >
          <div className="seq-hint-overlay-head">
            <span className="seq-hint-overlay-title">{`hints (${Math.min(revealedHints, hints.length)}/${hints.length})`}</span>
            <div className="seq-hint-actions">
              {revealedHints < hints.length ? (
                <button
                  type="button"
                  data-testid="seq-hint-more"
                  className="seq-hint-more-btn"
                  onClick={() => setRevealedHints((count) => Math.min(hints.length, count + 1))}
                >
                  next hint
                </button>
              ) : null}
              <button
                type="button"
                data-testid="seq-hint-close"
                className="seq-hint-close-btn"
                onClick={() => setHintOpen(false)}
              >
                close
              </button>
            </div>
          </div>
          <div className="seq-hint-list">
            {hints.slice(0, revealedHints).map((hint, idx) => (
              <div key={`${idx}-${hint}`} className="seq-hint-item">
                <span aria-hidden="true">!</span>
                <span>{hint}</span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {popover ? (
        <>
          <div
            className="seq-popover-backdrop"
            aria-hidden="true"
            onPointerDown={dismissPopover}
          />
          <div
            role="menu"
            aria-label="step velocity"
            data-testid="seq-velocity-popover"
            className="seq-velocity-popover"
            style={{
              left: `${popover.rect.left}px`,
              top: `${popover.rect.top}px`,
              width: `${popover.rect.width}px`,
            }}
            onContextMenu={(e) => e.preventDefault()}
          >
            {VELOCITY_PICKER_OPTIONS.map((opt) => (
              <button
                key={opt.token}
                type="button"
                role="menuitem"
                data-testid={`seq-vel-${opt.token}`}
                className={`seq-vel-btn${popoverCurrentToken === opt.token ? ' is-selected' : ''}`}
                onClick={() => handleVelocityPick(opt.token)}
                onContextMenu={(e) => e.preventDefault()}
              >
                {renderVelocityToken(opt.token)}
                <span>{opt.label}</span>
              </button>
            ))}
          </div>
        </>
      ) : null}
    </section>
  );
}
