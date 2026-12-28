import { useEffect, useRef, useState } from 'react';
import type React from 'react';
import {
  attachPlayhead,
  getAudioDiagnostics,
  startLoopAudio,
  stopPatternAudio,
  subscribeAudioDiagnostics,
  triggerVoiceAudition,
  updateLiveFeel,
  updateLivePatterns,
} from '../audio/index.ts';
import type { AudioDiagnostics } from '../audio/index.ts';
import { parseStepPattern } from '../contract/index.ts';
import type { DrumTrackName, DrumVelocityChar } from '../contract/index.ts';
import {
  EMPTY_STEP_PATTERN,
  TRACK_SHORT_LABELS,
  formatStepPattern,
} from '../blocks/patternModel.ts';
import {
  BEAT_SUBDIVISION_LABELS,
  LONG_PRESS_DELAY_MS,
  LONG_PRESS_MOVE_LIMIT_PX,
  VELOCITY_PICKER_OPTIONS,
  computePopoverPosition,
} from '../blocks/step_sequencer_16/model.ts';
import type { PopoverRect } from '../blocks/step_sequencer_16/model.ts';
import {
  SANDBOX_MAX_BPM,
  SANDBOX_MIN_BPM,
  SANDBOX_PRESETS,
  SANDBOX_SWING_PRESETS,
  SANDBOX_VOICES,
  buildPlayablePattern,
  clampSandboxBpm,
  clearAllInBar,
  clearTrackInBar,
  computeTapTempoBpm,
  copyBar1ToBar2,
  createStateFromPreset,
  hasTrackHits,
  loadSandboxState,
  saveSandboxState,
} from './presets.ts';
import type { SandboxBrushVelocity, SandboxState } from './presets.ts';
import './sandbox.css';

export interface SandboxViewProps {
  onBack?: () => void;
}

interface PopoverState {
  stepIndex: number;
  rect: PopoverRect;
}

const BRUSH_OPTIONS: ReadonlyArray<{ token: SandboxBrushVelocity; label: string }> = [
  { token: 'X', label: 'X' },
  { token: 'x', label: 'x' },
  { token: 'g', label: 'g' },
];

function renderVelocityToken(token: DrumVelocityChar): React.JSX.Element {
  switch (token) {
    case 'X':
      return (
        <span className="sb-token-wrap" aria-hidden="true">
          <span className="sb-token-X">▲</span>
        </span>
      );
    case 'x':
      return (
        <span className="sb-token-wrap" aria-hidden="true">
          <span className="sb-token-x" />
        </span>
      );
    case 'g':
      return (
        <span className="sb-token-wrap" aria-hidden="true">
          <span className="sb-token-g" />
          <span className="sb-token-g-label">g</span>
        </span>
      );
    case '.':
      return (
        <span className="sb-token-wrap" aria-hidden="true">
          <span className="sb-token-rest" />
        </span>
      );
  }
}

export function SandboxView({ onBack }: SandboxViewProps) {
  const [state, setState] = useState<SandboxState>(() => loadSandboxState());
  const [isPlaying, setIsPlaying] = useState(false);
  const [popover, setPopover] = useState<PopoverState | null>(null);

  const stateRef = useRef<SandboxState>(state);
  stateRef.current = state;

  const isPlayingRef = useRef(false);
  const tapTimesRef = useRef<number[]>([]);
  const transportReqRef = useRef(0);

  const rootRef = useRef<HTMLElement | null>(null);
  const bar1PillRef = useRef<HTMLButtonElement | null>(null);
  const bar2PillRef = useRef<HTMLButtonElement | null>(null);
  const cellRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const longPressTimerRef = useRef<number | null>(null);
  const pointerStartRef = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  const longPressTriggeredRef = useRef(false);
  const suppressNextClickRef = useRef(false);

  const clearLongPressTimer = (): void => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pointerStartRef.current = null;
  };

  useEffect(() => {
    saveSandboxState(state);
  }, [state]);

  useEffect(() => {
    const syncDiagnostics = (diag: AudioDiagnostics): void => {
      if (isPlayingRef.current !== diag.isPlaying) {
        isPlayingRef.current = diag.isPlaying;
        setIsPlaying(diag.isPlaying);
      }
    };
    const unsubscribe = subscribeAudioDiagnostics(syncDiagnostics);
    syncDiagnostics(getAudioDiagnostics());

    const detachPlayhead = attachPlayhead({
      rootElement: () => rootRef.current,
      bar1Element: () => bar1PillRef.current,
      bar2Element: () => bar2PillRef.current,
      getStepElements: (stepInBar, barIndex) => {
        const current = stateRef.current;
        if (current.bars === 2 && barIndex !== current.activeBar) {
          return [];
        }
        return [cellRefs.current[stepInBar]];
      },
    });

    return () => {
      transportReqRef.current += 1;
      clearLongPressTimer();
      detachPlayhead();
      unsubscribe();
      stopPatternAudio();
    };
  }, []);

  useEffect(() => {
    if (!popover) return;
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        suppressNextClickRef.current = false;
        setPopover(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [popover]);

  const pushLivePatterns = (next: SandboxState): void => {
    if (!isPlayingRef.current) {
      return;
    }
    const bar1Playable = buildPlayablePattern(next.bar1, next.mutedTracks);
    if (next.bars === 2) {
      updateLivePatterns({
        tracks: bar1Playable,
        bar2Tracks: buildPlayablePattern(next.bar2, next.mutedTracks),
      });
    } else {
      updateLivePatterns({ tracks: bar1Playable });
    }
  };

  const startTransport = async (targetState: SandboxState): Promise<void> => {
    const reqId = (transportReqRef.current += 1);
    const bar1Playable = buildPlayablePattern(targetState.bar1, targetState.mutedTracks);
    const bar2Playable = buildPlayablePattern(targetState.bar2, targetState.mutedTracks);
    const started = await startLoopAudio({
      tracks: bar1Playable,
      ...(targetState.bars === 2 ? { bar2Tracks: bar2Playable, phraseBars: 2 as const } : { phraseBars: 1 as const }),
      getPattern: (barIndex) => {
        const latest = stateRef.current;
        return barIndex === 1 && latest.bars === 2
          ? buildPlayablePattern(latest.bar2, latest.mutedTracks)
          : buildPlayablePattern(latest.bar1, latest.mutedTracks);
      },
      bpm: targetState.bpm,
      swing: targetState.swing,
      kit: '808',
      loop: true,
      onStop: (reason) => {
        if (reason !== 'replaced' && transportReqRef.current === reqId) {
          isPlayingRef.current = false;
          setIsPlaying(false);
        }
      },
    });
    if (started && transportReqRef.current === reqId) {
      isPlayingRef.current = true;
      setIsPlaying(true);
    } else if (!started && transportReqRef.current === reqId) {
      isPlayingRef.current = false;
      setIsPlaying(false);
    }
  };

  const handleTogglePlay = async (): Promise<void> => {
    setPopover(null);
    if (isPlayingRef.current) {
      transportReqRef.current += 1;
      stopPatternAudio();
      isPlayingRef.current = false;
      setIsPlaying(false);
      return;
    }
    await startTransport(stateRef.current);
  };

  const applyStateUpdate = (
    updater: (prev: SandboxState) => SandboxState,
    restartIfBarsChanged = false,
  ): void => {
    const prev = stateRef.current;
    const next = updater(prev);
    stateRef.current = next;
    setState(next);
    if (restartIfBarsChanged && prev.bars !== next.bars && isPlayingRef.current) {
      void startTransport(next);
    } else {
      pushLivePatterns(next);
    }
    if (prev.bpm !== next.bpm || prev.swing !== next.swing) {
      updateLiveFeel({ bpm: next.bpm, swing: next.swing });
    }
  };

  const handlePresetChange = (presetId: string): void => {
    setPopover(null);
    const next = createStateFromPreset(presetId);
    stateRef.current = next;
    setState(next);
    if (isPlayingRef.current) {
      void startTransport(next);
    } else {
      updateLiveFeel({ bpm: next.bpm, swing: next.swing });
    }
  };

  const handleToggleBars = (): void => {
    setPopover(null);
    applyStateUpdate((prev) => {
      const nextBars: 1 | 2 = prev.bars === 1 ? 2 : 1;
      return {
        ...prev,
        bars: nextBars,
        activeBar: nextBars === 1 ? 0 : prev.activeBar,
      };
    }, true);
  };

  const handleCopyBar1 = (): void => {
    setPopover(null);
    applyStateUpdate((prev) => copyBar1ToBar2(prev));
  };

  const handleToggleMute = (track: DrumTrackName): void => {
    applyStateUpdate((prev) => ({
      ...prev,
      mutedTracks: {
        ...prev.mutedTracks,
        [track]: !prev.mutedTracks[track],
      },
    }));
  };

  const handleSetCell = (stepIndex: number, token: DrumVelocityChar): void => {
    const targetTrack = stateRef.current.focusedTrack;
    applyStateUpdate((prev) => {
      const barKey = prev.bars === 2 && prev.activeBar === 1 ? 'bar2' : 'bar1';
      const steps = parseStepPattern(prev[barKey][prev.focusedTrack] ?? EMPTY_STEP_PATTERN);
      steps[stepIndex] = token;
      return {
        ...prev,
        [barKey]: {
          ...prev[barKey],
          [prev.focusedTrack]: formatStepPattern(steps),
        },
      };
    });

    if (!isPlayingRef.current && token !== '.') {
      void triggerVoiceAudition(targetTrack, token);
    }
  };

  const handleCellTap = (stepIndex: number): void => {
    const current = stateRef.current;
    const barKey = current.bars === 2 && current.activeBar === 1 ? 'bar2' : 'bar1';
    const steps = parseStepPattern(current[barKey][current.focusedTrack] ?? EMPTY_STEP_PATTERN);
    const existing = steps[stepIndex] ?? '.';
    const nextToken: DrumVelocityChar = existing === '.' ? current.brush : '.';
    handleSetCell(stepIndex, nextToken);
  };

  const openVelocityPopover = (stepIndex: number, el: HTMLButtonElement | null): void => {
    if (!el) return;
    const box = el.getBoundingClientRect();
    const rowIndex = Math.floor(stepIndex / 4);
    const rect = computePopoverPosition(box, window.innerWidth, rowIndex);
    setPopover({ stepIndex, rect });
  };

  const handleCellPointerDown = (
    stepIndex: number,
    event: React.PointerEvent<HTMLButtonElement>,
  ): void => {
    suppressNextClickRef.current = false;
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

  const handleBpmChange = (nextBpm: number): void => {
    const clamped = clampSandboxBpm(nextBpm);
    applyStateUpdate((prev) => ({ ...prev, bpm: clamped }));
  };

  const handleTapTempo = (): void => {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const nextTaps = [...tapTimesRef.current.slice(-7), now];
    tapTimesRef.current = nextTaps;
    const computed = computeTapTempoBpm(nextTaps);
    if (computed !== null) {
      handleBpmChange(computed);
    }
  };

  const handleSwingChange = (swing: number): void => {
    applyStateUpdate((prev) => ({ ...prev, swing }));
  };

  const currentBarKey = state.bars === 2 && state.activeBar === 1 ? 'bar2' : 'bar1';
  const currentBarPatterns = state[currentBarKey];
  const focusedSteps = parseStepPattern(currentBarPatterns[state.focusedTrack] ?? EMPTY_STEP_PATTERN);
  const isFocusedMuted = Boolean(state.mutedTracks[state.focusedTrack]);
  const popoverCurrentToken: DrumVelocityChar | null = popover
    ? (focusedSteps[popover.stepIndex] ?? '.')
    : null;

  return (
    <section
      ref={rootRef}
      className="sb-shell"
      data-testid="sandbox-view"
      onContextMenu={(e) => e.preventDefault()}
    >
      <header className="sb-header">
        {onBack ? (
          <button
            type="button"
            className="sb-back-btn"
            data-testid="sandbox-back-btn"
            onClick={() => {
              stopPatternAudio();
              onBack();
            }}
          >
            × back
          </button>
        ) : null}
        <h2 className="sb-title">drum practice sandbox</h2>
      </header>

      <div className="sb-top-controls">
        <select
          aria-label="starter groove preset"
          data-testid="sandbox-preset-select"
          className="sb-preset-select"
          value={state.presetId}
          onChange={(e) => handlePresetChange(e.target.value)}
        >
          {SANDBOX_PRESETS.map((preset) => (
            <option key={preset.id} value={preset.id}>
              {preset.label}
            </option>
          ))}
        </select>

        <button
          type="button"
          data-testid="sandbox-bars-toggle"
          className={`sb-btn${state.bars === 2 ? ' is-active' : ''}`}
          aria-pressed={state.bars === 2}
          onClick={handleToggleBars}
        >
          {state.bars === 2 ? '2 bars' : '1 bar'}
        </button>
      </div>

      {state.bars === 2 ? (
        <div className="sb-bars-row">
          <button
            ref={bar1PillRef}
            type="button"
            data-testid="sandbox-bar-1"
            className={`sb-btn sb-bar-pill${state.activeBar === 0 ? ' is-active' : ''}`}
            aria-pressed={state.activeBar === 0}
            onClick={() => setState((prev) => ({ ...prev, activeBar: 0 }))}
          >
            bar 1
          </button>
          <button
            ref={bar2PillRef}
            type="button"
            data-testid="sandbox-bar-2"
            className={`sb-btn sb-bar-pill${state.activeBar === 1 ? ' is-active' : ''}`}
            aria-pressed={state.activeBar === 1}
            onClick={() => setState((prev) => ({ ...prev, activeBar: 1 }))}
          >
            bar 2
          </button>
          <button
            type="button"
            data-testid="sandbox-copy-bar1"
            className="sb-btn sb-btn-warn"
            onClick={handleCopyBar1}
          >
            copy 1→2
          </button>
        </div>
      ) : null}

      <div className="sb-tracks-grid" role="group" aria-label="drum tracks">
        {SANDBOX_VOICES.map((voice) => {
          const active = state.focusedTrack === voice;
          const muted = Boolean(state.mutedTracks[voice]);
          const hasHits = hasTrackHits(currentBarPatterns[voice]);
          return (
            <button
              key={voice}
              type="button"
              data-testid={`sandbox-track-${voice}`}
              aria-pressed={active}
              className={`sb-track-chip${active ? ' is-active' : ''}${muted ? ' is-muted' : ''}`}
              onClick={() => {
                setPopover(null);
                setState((prev) => ({ ...prev, focusedTrack: voice }));
                void triggerVoiceAudition(voice, state.brush);
              }}
              onContextMenu={(e) => e.preventDefault()}
            >
              <span>{TRACK_SHORT_LABELS[voice]}</span>
              {muted ? (
                <span className="sb-track-muted-mark" aria-label="muted">
                  ×
                </span>
              ) : hasHits ? (
                <span className="sb-track-dot" aria-label="has hits">
                  ●
                </span>
              ) : null}
            </button>
          );
        })}

        <button
          type="button"
          data-testid="sandbox-mute-toggle"
          aria-pressed={isFocusedMuted}
          className={`sb-btn sb-mute-chip${isFocusedMuted ? ' is-muted' : ''}`}
          onClick={() => handleToggleMute(state.focusedTrack)}
        >
          {isFocusedMuted ? '× unmute' : 'mute'}
        </button>
      </div>

      <div className="sb-toolbar-row">
        {BRUSH_OPTIONS.map((opt) => (
          <button
            key={opt.token}
            type="button"
            data-testid={`sandbox-brush-${opt.token}`}
            aria-label={`brush ${opt.token === 'X' ? 'accent' : opt.token === 'x' ? 'hit' : 'ghost'}`}
            aria-pressed={state.brush === opt.token}
            className={`sb-brush-btn${state.brush === opt.token ? ' is-active' : ''}`}
            onClick={() => setState((prev) => ({ ...prev, brush: opt.token }))}
          >
            {renderVelocityToken(opt.token)}
            <span>{opt.label}</span>
          </button>
        ))}
        <button
          type="button"
          data-testid="sandbox-clear-track"
          aria-label="clear track"
          className="sb-btn sb-btn-danger"
          onClick={() => applyStateUpdate((prev) => clearTrackInBar(prev, prev.focusedTrack, prev.activeBar))}
        >
          × trk
        </button>
        <button
          type="button"
          data-testid="sandbox-clear-all"
          aria-label="clear all"
          className="sb-btn sb-btn-danger"
          onClick={() => applyStateUpdate((prev) => clearAllInBar(prev, prev.activeBar))}
        >
          × all
        </button>
      </div>

      <div className="sb-grid-wrap" onContextMenu={(e) => e.preventDefault()}>
        <div className="sb-col-headers" aria-hidden="true">
          {BEAT_SUBDIVISION_LABELS.map((label) => (
            <span key={label} className="sb-col-header">
              {label}
            </span>
          ))}
        </div>

        <div
          className="sb-grid"
          role="group"
          aria-label={`${TRACK_SHORT_LABELS[state.focusedTrack]} bar ${state.activeBar + 1} steps`}
        >
          {[0, 1, 2, 3].map((beat) => (
            <div key={beat} className="sb-beat-row">
              {[0, 1, 2, 3].map((sub) => {
                const stepIdx = beat * 4 + sub;
                const token = focusedSteps[stepIdx] ?? '.';
                const isDownbeat = sub === 0;
                const cellLabel = `${TRACK_SHORT_LABELS[state.focusedTrack]} beat ${beat + 1} ${BEAT_SUBDIVISION_LABELS[sub]} ${token === '.' ? 'rest' : token}`;

                return (
                  <button
                    key={stepIdx}
                    ref={(el) => {
                      cellRefs.current[stepIdx] = el;
                    }}
                    type="button"
                    data-testid={`sandbox-cell-${stepIdx}`}
                    data-step={stepIdx}
                    data-velocity={token}
                    aria-label={cellLabel}
                    className={`sb-cell${isDownbeat ? ' is-downbeat' : ''}`}
                    onContextMenu={(e) => e.preventDefault()}
                    onPointerDown={(e) => handleCellPointerDown(stepIdx, e)}
                    onPointerMove={handleCellPointerMove}
                    onPointerUp={handleCellPointerUp}
                    onPointerCancel={clearLongPressTimer}
                    onClick={() => handleCellClick(stepIdx)}
                  >
                    {isDownbeat ? <span className="sb-beat-badge">{beat + 1}</span> : null}
                    {renderVelocityToken(token)}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        <p className="sb-hint-line">
          {`editing ${TRACK_SHORT_LABELS[state.focusedTrack]}${state.bars === 2 ? ` · bar ${state.activeBar + 1}` : ''} · hold cell for X / x / g`}
        </p>
      </div>

      <div className="sb-feel-card">
        <div className="sb-bpm-row">
          <button
            type="button"
            data-testid="sandbox-bpm-minus"
            className="sb-btn"
            onClick={() => handleBpmChange(state.bpm - 5)}
          >
            -5
          </button>
          <div className="sb-bpm-readout">
            <span data-testid="sandbox-bpm-value" className="sb-bpm-value">
              {`${state.bpm} bpm`}
            </span>
          </div>
          <button
            type="button"
            data-testid="sandbox-bpm-plus"
            className="sb-btn"
            onClick={() => handleBpmChange(state.bpm + 5)}
          >
            +5
          </button>
          <button
            type="button"
            data-testid="sandbox-tap-tempo"
            className="sb-btn sb-btn-warn"
            onClick={handleTapTempo}
          >
            tap
          </button>
        </div>

        <input
          type="range"
          aria-label="tempo bpm"
          data-testid="sandbox-bpm-slider"
          className="sb-bpm-slider"
          min={SANDBOX_MIN_BPM}
          max={SANDBOX_MAX_BPM}
          step={1}
          value={state.bpm}
          onChange={(e) => handleBpmChange(Number(e.target.value))}
        />

        <div className="sb-swing-row" role="group" aria-label="swing presets">
          {SANDBOX_SWING_PRESETS.map((opt) => (
            <button
              key={opt.pct}
              type="button"
              data-testid={`sandbox-swing-${opt.pct}`}
              aria-pressed={Math.abs(state.swing - opt.value) < 0.01}
              className={`sb-swing-btn${Math.abs(state.swing - opt.value) < 0.01 ? ' is-active' : ''}`}
              onClick={() => handleSwingChange(opt.value)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="sb-play-wrap">
        <button
          type="button"
          data-testid="sandbox-play-toggle"
          className={`sb-play-btn${isPlaying ? ' is-playing' : ''}`}
          onClick={() => void handleTogglePlay()}
        >
          {isPlaying ? '■ stop' : '▶ play'}
        </button>
      </div>

      {popover ? (
        <>
          <div
            className="sb-popover-backdrop"
            aria-hidden="true"
            onPointerDown={() => {
              suppressNextClickRef.current = false;
              setPopover(null);
            }}
          />
          <div
            role="menu"
            aria-label="step velocity"
            data-testid="sandbox-velocity-popover"
            className="sb-velocity-popover"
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
                data-testid={`sandbox-vel-${opt.token}`}
                className={`sb-vel-btn${popoverCurrentToken === opt.token ? ' is-selected' : ''}`}
                onClick={() => {
                  handleSetCell(popover.stepIndex, opt.token);
                  suppressNextClickRef.current = false;
                  setPopover(null);
                }}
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
