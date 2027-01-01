import { useEffect, useRef, useState } from 'react';
import {
  getAudioCurrentTime,
  getVisualAudioCurrentTime,
  playKeyboardSequence,
  startKeyboardDrone,
  stopKeyboardDrone,
  stopPatternAudio,
  triggerKeyboardNote,
} from '../../audio/index.ts';
import type { ScheduledNoteWindow } from '../../audio/index.ts';
import {
  midiToNoteName,
  midiToPitchClass,
  noteNameToMidi,
  pitchClassToSemitone,
} from '../../contract/index.ts';
import type { BlockResult, PianoKeyboardStep } from '../../contract/index.ts';
import {
  AMBER_WARN_DIAGNOSTIC_TAGS,
  BLACK_KEY_SPECS,
  WHITE_SEMITONES,
  clearKeyboardSelection,
  createKeyboardState,
  evaluateSoundingNoteWindows,
  formatKeyboardKeyLabel,
  getActiveMidi,
  isBlackMidi,
  keyboardToBlockResult,
  parseMidiList,
  submitKeyboardAttempt,
  toggleKeyboardKey,
} from './model.ts';
import type { TrackedNoteWindow } from './model.ts';
import './pianoKeyboard.css';

export interface PianoKeyboardBlockProps {
  step: PianoKeyboardStep;
  onComplete: (result: BlockResult) => void;
  onStepPassed?: () => void;
}

type TransportMode = 'stopped' | 'target' | 'mine';

const DRIFT_GUARD_PX = 12;

export function PianoKeyboardBlock({
  step,
  onComplete,
  onStepPassed,
}: PianoKeyboardBlockProps) {
  const { props, hints } = step;
  const hasHints = Boolean(hints && hints.length > 0);
  const terminalPhase = (phase: string) => phase === 'passed' || phase === 'revealed';

  const [state, setState] = useState(() => createKeyboardState(props));
  const [transportMode, setTransportMode] = useState<TransportMode>('stopped');
  const [droneOn, setDroneOn] = useState(false);
  const [hintOpen, setHintOpen] = useState(false);
  const [revealedHints, setRevealedHints] = useState(1);

  const keyRefs = useRef(new Map<number, HTMLButtonElement>());
  const pointerDownRef = useRef(new Map<number, { x: number; y: number }>());
  const windowsRef = useRef<TrackedNoteWindow[]>([]);
  const rafRef = useRef<number | null>(null);
  const transportModeRef = useRef<TransportMode>('stopped');
  transportModeRef.current = transportMode;
  const droneOnRef = useRef(false);
  droneOnRef.current = droneOn;
  const transportReqRef = useRef(0);
  const passedNotifiedRef = useRef(false);

  const isTerminal = terminalPhase(state.phase);
  const lockedMidi = parseMidiList(props.lockedNotes);
  const lockedSet = new Set(lockedMidi);
  const prevMidi = parseMidiList(props.previousVoicing);
  const prevSet = new Set(prevMidi);
  const targetMidi = parseMidiList(props.targetNotes);
  const activeMidi = getActiveMidi(state, props);
  const activeSet = new Set(activeMidi);
  const wrongSet = new Set(state.wrongMidi);
  const warnSet = new Set(state.warnMidi);
  const missingSet = new Set(state.missingMidi);
  const matchedSet = new Set(state.matchedMidi);
  const tonicPc = pitchClassToSemitone(props.keyContext.tonic);
  const referenceMidi = (props.baseOctave + 1) * 12 + tonicPc;
  const lowestActiveMidi = props.highlightBassKey && activeMidi.length > 0 ? activeMidi[0]! : null;
  const lockedBassMidi = props.lockedBassNote ? noteNameToMidi(props.lockedBassNote) : undefined;

  const isScaleSequence =
    props.selectionMode === 'pitch_set' &&
    props.playbackStyle === 'arpeggio' &&
    targetMidi.length > 4;

  const clearSoundingClasses = (): void => {
    for (const el of keyRefs.current.values()) {
      el.classList.remove('kb-key-sounding');
    }
  };

  const stopPlayheadLoop = (): void => {
    if (rafRef.current !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    clearSoundingClasses();
  };

  const startPlayheadLoop = (): void => {
    if (typeof window === 'undefined' || rafRef.current !== null) return;
    const tick = (): void => {
      const rawNow = getAudioCurrentTime();
      const visualNow = getVisualAudioCurrentTime();
      const windows = windowsRef.current;
      if ((rawNow === null && visualNow === null) || windows.length === 0) {
        clearSoundingClasses();
        rafRef.current = null;
        return;
      }

      const { soundingMidi, hasRemaining } = evaluateSoundingNoteWindows(
        windows,
        rawNow,
        visualNow,
      );

      for (const [midi, el] of keyRefs.current.entries()) {
        if (soundingMidi.has(midi)) {
          el.classList.add('kb-key-sounding');
        } else {
          el.classList.remove('kb-key-sounding');
        }
      }

      if (hasRemaining) {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        windowsRef.current = [];
        clearSoundingClasses();
        rafRef.current = null;
      }
    };
    rafRef.current = window.requestAnimationFrame(tick);
  };

  const addOneShotWindow = (w: ScheduledNoteWindow): void => {
    windowsRef.current = [
      ...windowsRef.current.filter((x) => x.clock === 'visual' || x.endTime > w.startTime - 0.1),
      { ...w, clock: 'raw' },
    ];
    startPlayheadLoop();
  };

  useEffect(() => {
    return () => {
      transportReqRef.current += 1;
      stopPlayheadLoop();
      stopKeyboardDrone();
      stopPatternAudio();
    };
  }, []);

  const handleToggleDrone = async (): Promise<void> => {
    if (droneOnRef.current) {
      stopKeyboardDrone();
      setDroneOn(false);
      return;
    }
    const droneTonicMidi =
      props.backingContext.type === 'drone'
        ? noteNameToMidi(props.backingContext.tonicNote)
        : 48 + tonicPc;
    const includeFifth =
      props.backingContext.type === 'drone' ? props.backingContext.includeFifth : false;
    setDroneOn(true);
    const started = await startKeyboardDrone({
      tonicMidi: droneTonicMidi,
      includeFifth,
      onStop: (reason) => {
        if (reason !== 'replaced') {
          setDroneOn(false);
        }
      },
    });
    if (!started) {
      setDroneOn(false);
    }
  };

  const handlePlaySequence = async (mode: 'target' | 'mine'): Promise<void> => {
    const reqId = (transportReqRef.current += 1);
    if (transportModeRef.current === mode) {
      stopPlayheadLoop();
      windowsRef.current = [];
      stopPatternAudio();
      setTransportMode('stopped');
      setDroneOn(false);
      return;
    }

    const notesToPlay = mode === 'target' ? targetMidi : activeMidi;
    const preserveDrone =
      droneOnRef.current &&
      (props.backingContext.type === 'none' || props.backingContext.type === 'drone');

    stopPlayheadLoop();
    windowsRef.current = [];
    setTransportMode(mode);
    if (!preserveDrone && droneOnRef.current) {
      setDroneOn(false);
    }

    const started = await playKeyboardSequence({
      notes: notesToPlay,
      previousVoicing: prevMidi.length > 0 ? prevMidi : undefined,
      playPreviousThenMine: props.playPreviousThenMine,
      lockedBassMidi: Number.isFinite(lockedBassMidi) ? lockedBassMidi : undefined,
      selectionMode: props.selectionMode,
      playbackStyle: props.playbackStyle,
      keysVoice: props.keysVoice,
      backingContext: props.backingContext,
      isScale: isScaleSequence,
      onNoteWindowsScheduled: (scheduled) => {
        if (transportReqRef.current !== reqId) return;
        windowsRef.current = scheduled.map((w) => ({ ...w, clock: 'visual' }));
        startPlayheadLoop();
      },
      onStop: (reason) => {
        if (reason !== 'replaced' && transportReqRef.current === reqId) {
          stopPlayheadLoop();
          windowsRef.current = [];
          setTransportMode('stopped');
          if (!preserveDrone && reason !== 'ended') {
            setDroneOn(false);
          }
        }
      },
    });

    if (!started && transportReqRef.current === reqId) {
      stopPlayheadLoop();
      setTransportMode('stopped');
    }
  };

  const handleKeyCommit = (midi: number): void => {
    const { nextState, action } = toggleKeyboardKey(state, midi, props);
    if (nextState !== state) {
      setState(nextState);
    }

    if (action === 'cap_hit') {
      return;
    }

    const isTapOff = action === 'deselected';
    void triggerKeyboardNote({
      midi,
      family: 'keys',
      keysVoice: props.keysVoice,
      durationSec: isTapOff ? 0.025 : 0.22,
      velocity: isTapOff ? 'g' : 'x',
    }).then((win) => {
      if (win && !isTapOff) {
        addOneShotWindow(win);
      }
    });
  };

  const handleClear = (): void => {
    setState((prev) => clearKeyboardSelection(prev));
  };

  const handlePrimaryCta = (): void => {
    if (isTerminal) {
      transportReqRef.current += 1;
      stopPlayheadLoop();
      stopKeyboardDrone();
      stopPatternAudio();
      setTransportMode('stopped');
      setDroneOn(false);
      onComplete(keyboardToBlockResult(state));
      return;
    }

    const next = submitKeyboardAttempt(state, props);
    setState(next);

    if (next.phase === 'passed' && !passedNotifiedRef.current) {
      passedNotifiedRef.current = true;
      onStepPassed?.();
      return;
    }

    if (next.phase === 'revealed' && props.allowPlayTarget) {
      const reqId = (transportReqRef.current += 1);
      setTransportMode('target');
      void playKeyboardSequence({
        notes: targetMidi,
        previousVoicing: prevMidi.length > 0 ? prevMidi : undefined,
        playPreviousThenMine: props.playPreviousThenMine,
        lockedBassMidi: Number.isFinite(lockedBassMidi) ? lockedBassMidi : undefined,
        selectionMode: props.selectionMode,
        playbackStyle: props.playbackStyle,
        keysVoice: props.keysVoice,
        backingContext: props.backingContext,
        isScale: isScaleSequence,
        onNoteWindowsScheduled: (scheduled) => {
          if (transportReqRef.current !== reqId) return;
          windowsRef.current = scheduled.map((w) => ({ ...w, clock: 'visual' }));
          startPlayheadLoop();
        },
        onStop: (reason) => {
          if (reason !== 'replaced' && transportReqRef.current === reqId) {
            stopPlayheadLoop();
            windowsRef.current = [];
            setTransportMode('stopped');
          }
        },
      });
    }
  };

  const keyBadgeText = props.showKeyBadge
    ? `${props.keyContext.tonic.toLowerCase()} ${props.keyContext.mode.replaceAll('_', ' ')}`
    : null;

  const showInlineClear = props.selectionMode === 'pitch_set' && props.allowDroneToggle;
  const showTransportClear = props.selectionMode === 'pitch_set' && !props.allowDroneToggle;

  const selectedNames = activeMidi
    .map((m) => midiToNoteName(m, props.keyContext).toLowerCase())
    .join(' ');
  const counterText =
    props.selectionMode === 'pitch_set'
      ? props.maxSelected !== undefined
        ? `${activeMidi.length} / ${props.maxSelected} notes`
        : `${activeMidi.length} notes`
      : null;

  const octaves =
    props.range === '2oct_stacked'
      ? [props.baseOctave + 1, props.baseOctave]
      : [props.baseOctave];

  const renderKeyStateClasses = (midi: number): string => {
    const isTonic = props.tonicHighlight !== 'none' && midiToPitchClass(midi) === tonicPc;
    const isSelected = activeSet.has(midi);
    const isGhost = prevSet.has(midi);
    const isLocked = lockedSet.has(midi);
    const isWrong = wrongSet.has(midi);
    const isWarn = warnSet.has(midi);
    const isMissing = missingSet.has(midi);
    const isMatched = matchedSet.has(midi);

    return [
      isTonic ? 'is-tonic' : '',
      isGhost ? 'is-ghost' : '',
      isLocked ? 'is-locked' : '',
      isMatched
        ? 'is-matched'
        : isMissing
          ? state.phase === 'revealed'
            ? 'is-missing-reveal'
            : 'is-missing'
          : isWrong
            ? 'is-wrong'
            : isWarn
              ? 'is-warn'
              : isSelected
                ? 'is-selected'
                : '',
    ]
      .filter(Boolean)
      .join(' ');
  };

  const renderKeyGlyphs = (midi: number) => {
    const isTonic = midiToPitchClass(midi) === tonicPc;
    const isSelected = activeSet.has(midi);
    const isGhost = prevSet.has(midi);
    const isLocked = lockedSet.has(midi);
    const isWrong = wrongSet.has(midi);
    const isWarn = warnSet.has(midi);
    const isMissing = missingSet.has(midi);
    const isMatched = matchedSet.has(midi);
    const isBass = lowestActiveMidi !== null && midi === lowestActiveMidi;

    return (
      <span className="kb-key-glyphs" aria-hidden="true">
        {isBass ? <span>▼</span> : null}
        {isMatched ? (
          <span>✓</span>
        ) : isMissing ? (
          <span>◌</span>
        ) : isWrong ? (
          <span className="kb-key-glyph-bad">×</span>
        ) : isWarn ? (
          <span className="kb-key-glyph-warn">!</span>
        ) : isLocked ? (
          <span>🔒</span>
        ) : isGhost && !isSelected ? (
          <span>○</span>
        ) : isTonic && props.tonicHighlight === 'full' ? (
          <span className={isSelected ? undefined : 'kb-key-glyph-warn'}>◆</span>
        ) : isTonic && props.tonicHighlight === 'dot' && !isSelected ? (
          <span>•</span>
        ) : isSelected ? (
          <span>●</span>
        ) : null}
      </span>
    );
  };

  const renderKeyButton = (midi: number, isBlack: boolean, leftStyle?: string, showOctave?: boolean) => {
    const noteName = midiToNoteName(midi, props.keyContext);
    const isTonic = midiToPitchClass(midi) === tonicPc;
    const isSelected = activeSet.has(midi);
    const isGhost = prevSet.has(midi);
    const isLocked = lockedSet.has(midi);
    const showRevealedLabel = state.phase === 'revealed' && (matchedSet.has(midi) || missingSet.has(midi));
    const label = formatKeyboardKeyLabel(midi, props, {
      isTonic,
      showRevealedLabel,
      referenceMidi,
    });
    const stateClasses = renderKeyStateClasses(midi);

    const bindHandlers = {
      onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
        pointerDownRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      },
      onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
        const start = pointerDownRef.current.get(e.pointerId);
        pointerDownRef.current.delete(e.pointerId);
        if (!start) return;
        const dist = Math.hypot(e.clientX - start.x, e.clientY - start.y);
        if (dist <= DRIFT_GUARD_PX) {
          handleKeyCommit(midi);
        }
      },
      onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => {
        pointerDownRef.current.delete(e.pointerId);
      },
      onClick: (e: React.MouseEvent<HTMLButtonElement>) => {
        // Keyboard Enter/Space sends detail === 0; pointer taps already committed on pointerup.
        if (e.detail === 0) {
          handleKeyCommit(midi);
        }
      },
      onContextMenu: (e: React.MouseEvent<HTMLButtonElement>) => {
        e.preventDefault();
      },
    };

    const innerContent = (
      <>
        {renderKeyGlyphs(midi)}
        {label ? <span className="kb-key-label">{label.toLowerCase()}</span> : null}
        {showOctave && !isBlack ? (
          <span className="kb-key-octave" aria-hidden="true">
            {`c${Math.floor(midi / 12) - 1}`}
          </span>
        ) : null}
      </>
    );

    const commonAttrs = {
      type: 'button' as const,
      'data-testid': `kb-key-${midi}`,
      'data-note': noteName.toLowerCase(),
      'data-key-color': isBlack ? 'black' : 'white',
      'data-selected': isSelected ? 'true' : 'false',
      'data-ghost': isGhost ? 'true' : 'false',
      'data-ghost-pinned': isGhost && isSelected ? 'true' : 'false',
      'data-locked': isLocked ? 'true' : 'false',
      'aria-pressed': isSelected,
      'aria-label': `${noteName.toLowerCase()}${isLocked ? ' locked' : ''}${isSelected ? ' selected' : ''}`,
      ref: (el: HTMLButtonElement | null) => {
        if (el) {
          keyRefs.current.set(midi, el);
        } else {
          keyRefs.current.delete(midi);
        }
      },
      ...bindHandlers,
    };

    if (isBlack) {
      return (
        <button
          key={midi}
          {...commonAttrs}
          className={`kb-black-btn ${stateClasses}`}
          style={{ left: leftStyle }}
        >
          <span className="kb-key-cap" aria-hidden="true">
            {innerContent}
          </span>
        </button>
      );
    }

    return (
      <button key={midi} {...commonAttrs} className={`kb-white-btn ${stateClasses}`}>
        {innerContent}
      </button>
    );
  };

  const renderMinimap = () => {
    const baseMidi = (props.baseOctave + 1) * 12;
    const whiteCells: Array<{ midi: number; isSeam: boolean }> = [];
    const blackTicks: Array<{ midi: number; leftPct: number; widthPct: number }> = [];

    for (let octOffset = 0; octOffset < 2; octOffset += 1) {
      const octBase = baseMidi + octOffset * 12;
      for (let wi = 0; wi < WHITE_SEMITONES.length; wi += 1) {
        whiteCells.push({
          midi: octBase + WHITE_SEMITONES[wi]!,
          isSeam: octOffset === 0 && wi === 6,
        });
      }
      for (const spec of BLACK_KEY_SPECS) {
        const whitePos = octOffset * 7 + spec.centerFrac;
        const widthPct = (0.66 / 14) * 100;
        blackTicks.push({
          midi: octBase + spec.semitone,
          leftPct: (whitePos / 14) * 100 - widthPct / 2,
          widthPct,
        });
      }
    }

    const cellClass = (midi: number, baseClass: string): string => {
      const isTonic = props.tonicHighlight !== 'none' && midiToPitchClass(midi) === tonicPc;
      return [
        baseClass,
        activeSet.has(midi) ? 'is-selected' : '',
        matchedSet.has(midi) ? 'is-matched' : '',
        missingSet.has(midi) ? 'is-missing' : '',
        wrongSet.has(midi) || warnSet.has(midi) ? 'is-wrong' : '',
        lockedSet.has(midi) ? 'is-locked' : '',
        prevSet.has(midi) ? 'is-ghost' : '',
        isTonic ? 'is-tonic' : '',
      ]
        .filter(Boolean)
        .join(' ');
    };

    return (
      <div className="kb-minimap" data-testid="kb-minimap" aria-hidden="true">
        <div className="kb-minimap-whites">
          {whiteCells.map(({ midi, isSeam }) => (
            <div
              key={midi}
              className={`${cellClass(midi, 'kb-minimap-white')}${isSeam ? ' is-seam' : ''}`}
            />
          ))}
        </div>
        {blackTicks.map(({ midi, leftPct, widthPct }) => (
          <div
            key={midi}
            className={cellClass(midi, 'kb-minimap-black')}
            style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
          />
        ))}
      </div>
    );
  };

  const retryIsWarn =
    state.phase === 'retry' &&
    state.lastDiagnosticTag !== undefined &&
    AMBER_WARN_DIAGNOSTIC_TAGS.has(state.lastDiagnosticTag);

  return (
    <section
      className="kb-shell"
      data-block-type="piano_keyboard"
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="kb-header-row">
        <h2 className="kb-prompt">{props.prompt}</h2>
        {keyBadgeText || props.lockedBassNote ? (
          <div className="kb-context-badges">
            {keyBadgeText ? <span className="kb-badge">{keyBadgeText}</span> : null}
            {props.backingContext.type !== 'none' ? (
              <span className="kb-badge">{props.backingContext.type}</span>
            ) : null}
            {props.lockedBassNote ? (
              <span className="kb-badge">{`bass: ${props.lockedBassNote.toLowerCase()}`}</span>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="kb-manual-rail">
        {props.range === '2oct_stacked' ? renderMinimap() : null}

        <div className="kb-manuals">
          {octaves.map((octave) => {
            const octaveBaseMidi = (octave + 1) * 12;
            const showOctaveTag = props.range === '2oct_stacked';
            return (
              <div
                key={octave}
                className={`kb-tier${props.range === '1oct' ? ' is-1oct' : ''}`}
                data-testid={`kb-tier-${octave}`}
              >
                {WHITE_SEMITONES.map((semi) =>
                  renderKeyButton(octaveBaseMidi + semi, false, undefined, showOctaveTag && semi === 0),
                )}
                {BLACK_KEY_SPECS.map(({ semitone, centerFrac }) => {
                  const leftExpr = `calc(${(centerFrac / 7) * 100}% - 24px)`;
                  return renderKeyButton(octaveBaseMidi + semitone, true, leftExpr);
                })}
              </div>
            );
          })}
        </div>
      </div>

      <div className={`kb-readout-row${showInlineClear ? ' has-clear' : ''}`}>
        <div className="kb-readout-pill" data-testid="kb-readout">
          <span className="kb-readout-notes">
            {selectedNames || 'tap keys to audition'}
          </span>
          {counterText ? (
            <span
              data-testid="kb-note-counter"
              className={`kb-readout-counter${state.capWarning ? ' is-cap' : ''}`}
            >
              {state.capWarning ? `${counterText} max` : counterText}
            </span>
          ) : null}
        </div>
        {showInlineClear ? (
          <button
            type="button"
            data-testid="kb-clear-btn"
            className="kb-clear-inline-btn"
            disabled={isTerminal}
            onClick={handleClear}
          >
            ↺ clear
          </button>
        ) : null}
      </div>

      <div className="kb-bottom-stack">
        <div className="kb-transport-row">
          {props.allowPlayTarget ? (
            <button
              type="button"
              data-testid="kb-play-target"
              className={`kb-transport-btn${transportMode === 'target' ? ' is-active' : ''}`}
              onClick={() => void handlePlaySequence('target')}
            >
              {transportMode === 'target' ? '■ stop' : '▶ target'}
            </button>
          ) : null}
          <button
            type="button"
            data-testid="kb-play-mine"
            className={`kb-transport-btn${transportMode === 'mine' ? ' is-active' : ''}`}
            onClick={() => void handlePlaySequence('mine')}
          >
            {transportMode === 'mine' ? '■ stop' : '▶ mine'}
          </button>
          {props.allowDroneToggle ? (
            <button
              type="button"
              data-testid="kb-drone-btn"
              aria-pressed={droneOn}
              className={`kb-transport-btn is-compact${droneOn ? ' is-drone-on' : ''}`}
              onClick={() => void handleToggleDrone()}
            >
              ◉ drone
            </button>
          ) : showTransportClear ? (
            <button
              type="button"
              data-testid="kb-clear-btn"
              className="kb-transport-btn is-compact"
              disabled={isTerminal}
              onClick={handleClear}
            >
              ↺ clear
            </button>
          ) : null}
          {hasHints ? (
            <button
              type="button"
              data-testid="kb-hint-btn"
              className="kb-transport-btn is-compact kb-hint-btn"
              onClick={() => setHintOpen((open) => !open)}
            >
              ! hint
            </button>
          ) : null}
        </div>

        <div className="kb-status-slot">
          {state.phase === 'idle' ? (
            <p className="kb-status-idle">
              {props.selectionMode === 'single_note'
                ? props.allowPlayTarget
                  ? 'compare your key against play target, then tap check'
                  : 'tap the matching key, then tap check'
                : props.allowPlayTarget
                  ? 'toggle keys to build the notes, then tap check'
                  : 'select the landmark keys, then tap check'}
            </p>
          ) : null}

          {state.phase === 'retry' ? (
            <div
              role="status"
              data-testid="feedback-banner"
              className={`kb-feedback kb-feedback-retry${retryIsWarn ? ' is-warn' : ''}`}
            >
              {state.feedbackText}
            </div>
          ) : null}

          {state.phase === 'passed' ? (
            <div
              role="status"
              data-testid="feedback-banner"
              className="kb-feedback kb-feedback-passed"
            >
              <span className="kb-feedback-title">✓ match</span>
              <span>{state.feedbackText}</span>
            </div>
          ) : null}

          {state.phase === 'revealed' ? (
            <div
              role="status"
              data-testid="feedback-banner"
              className="kb-feedback kb-feedback-revealed"
            >
              <span className="kb-feedback-title">! answer revealed</span>
              <span>{state.feedbackText}</span>
            </div>
          ) : null}
        </div>

        <button
          type="button"
          data-testid="block-primary-cta"
          className={`kb-primary-cta${state.phase === 'revealed' ? ' is-warn' : ''}`}
          onClick={handlePrimaryCta}
        >
          {isTerminal ? 'continue' : 'check'}
        </button>
      </div>

      {hintOpen && hints && hints.length > 0 ? (
        <div
          role="dialog"
          aria-label="hints"
          data-testid="kb-hint-overlay"
          className="kb-hint-overlay"
        >
          <div className="kb-hint-overlay-head">
            <span className="kb-hint-overlay-title">{`hints (${Math.min(revealedHints, hints.length)}/${hints.length})`}</span>
            <div className="kb-hint-actions">
              {revealedHints < hints.length ? (
                <button
                  type="button"
                  data-testid="kb-hint-more"
                  className="kb-hint-more-btn"
                  onClick={() => setRevealedHints((count) => Math.min(hints.length, count + 1))}
                >
                  next hint
                </button>
              ) : null}
              <button
                type="button"
                data-testid="kb-hint-close"
                className="kb-hint-close-btn"
                onClick={() => setHintOpen(false)}
              >
                close
              </button>
            </div>
          </div>
          <div className="kb-hint-list">
            {hints.slice(0, revealedHints).map((hint, idx) => (
              <div key={`${idx}-${hint}`} className="kb-hint-item">
                <span aria-hidden="true">!</span>
                <span>{hint}</span>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}

// Re-export helper to satisfy strict linting/tree-shaking usage checks if needed by tests.
export { isBlackMidi };
