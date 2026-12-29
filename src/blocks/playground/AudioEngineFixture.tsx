import { useEffect, useRef, useState } from 'react';
import {
  attachPlayhead,
  getAudioDiagnostics,
  playCelebrationFanfare,
  resetAudioDiagnostics,
  startLoopAudio,
  stopCelebrationFanfare,
  stopPatternAudio,
  subscribeAudioDiagnostics,
  triggerVoiceAudition,
  updateLiveFeel,
  updateLivePatterns,
} from '../../audio/index.ts';
import type { AudioDiagnostics, ScheduledStepEvent } from '../../audio/index.ts';
import { parseStepPattern } from '../../contract/index.ts';
import type { DrumPattern, DrumTrackName, DrumVelocityChar } from '../../contract/index.ts';
import { TRACK_SHORT_LABELS, getVelocityVisualMeta } from '../patternModel.ts';
import { COLORS, TOUCH_BASE_STYLE, primaryButtonStyle, secondaryButtonStyle } from '../theme.ts';

const BAR1_BASE_PATTERN: DrumPattern = {
  kick: 'X...|....|X...|....',
  snare: '....|X..g|....|X...',
  hat: 'x.x.|x.x.|x.x.|x.x.',
  tom: '....|....|....|....',
};

const INITIAL_BAR2_FILL: DrumPattern = {
  kick: 'X...|....|X...|....',
  snare: '....|X..g|....|Xx..',
  hat: 'x.x.|x.x.|x.x.|....',
  tom: '....|....|....|..xX',
};

const EDITABLE_TRACKS: readonly DrumTrackName[] = ['kick', 'snare', 'hat', 'tom'];
const ALL_SEVEN_VOICES: readonly DrumTrackName[] = [
  'kick',
  'snare',
  'hat',
  'clap',
  'open_hat',
  'rim',
  'tom',
];

const SWING_OPTIONS: ReadonlyArray<{ id: string; label: string; value: number }> = [
  { id: 'straight', label: 'straight 0%', value: 0 },
  { id: 'pocket', label: 'pocket 50%', value: 0.5 },
  { id: 'shuffle', label: 'shuffle 95%', value: 0.95 },
];

const VELOCITY_CYCLE: readonly DrumVelocityChar[] = ['.', 'x', 'X', 'g'];

function formatPatternWithBars(steps: readonly DrumVelocityChar[]): string {
  return [
    steps.slice(0, 4).join(''),
    steps.slice(4, 8).join(''),
    steps.slice(8, 12).join(''),
    steps.slice(12, 16).join(''),
  ].join('|');
}

function nextVelocityToken(current: DrumVelocityChar): DrumVelocityChar {
  const idx = VELOCITY_CYCLE.indexOf(current);
  return VELOCITY_CYCLE[(idx + 1) % VELOCITY_CYCLE.length] ?? 'x';
}

export function AudioEngineFixture() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [phraseBars, setPhraseBars] = useState<1 | 2>(2);
  const [bpm, setBpm] = useState(104);
  const [swing, setSwing] = useState(0);
  const [focusTrack, setFocusTrack] = useState<DrumTrackName>('tom');
  const [auditionVel, setAuditionVel] = useState<Exclude<DrumVelocityChar, '.'>>('x');
  const [bar2Pattern, setBar2Pattern] = useState<DrumPattern>(INITIAL_BAR2_FILL);

  const bar2Ref = useRef<DrumPattern>(bar2Pattern);
  bar2Ref.current = bar2Pattern;

  const renderCountRef = useRef(0);
  renderCountRef.current += 1;

  // Imperative DOM refs updated by PlayheadTracker and diagnostics subscriber outside React.
  const phraseRootRef = useRef<HTMLDivElement | null>(null);
  const bar1PillRef = useRef<HTMLDivElement | null>(null);
  const bar2PillRef = useRef<HTMLDivElement | null>(null);
  const stripCellRefs = useRef<Array<HTMLDivElement | null>>([]);
  const gridCellRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const diagStateRef = useRef<HTMLSpanElement | null>(null);
  const diagWakeRef = useRef<HTMLSpanElement | null>(null);
  const diagStepsRef = useRef<HTMLSpanElement | null>(null);
  const diagJitterRef = useRef<HTMLSpanElement | null>(null);
  const diagVisStopsRef = useRef<HTMLSpanElement | null>(null);
  const diagCatchUpRef = useRef<HTMLSpanElement | null>(null);
  const diagActiveBarRef = useRef<HTMLSpanElement | null>(null);
  const diagPlayingRef = useRef<boolean>(false);

  useEffect(() => {
    const applyDiagToDom = (diag: AudioDiagnostics): void => {
      if (diagStateRef.current) {
        diagStateRef.current.textContent = diag.audioState;
      }
      if (diagWakeRef.current) {
        diagWakeRef.current.textContent = diag.wakeLockStatus;
      }
      if (diagStepsRef.current) {
        diagStepsRef.current.textContent = String(diag.scheduledSteps);
      }
      if (diagJitterRef.current) {
        diagJitterRef.current.textContent = `${diag.maxJitterMs.toFixed(1)} ms`;
      }
      if (diagVisStopsRef.current) {
        diagVisStopsRef.current.textContent = String(diag.visibilityStops);
      }
      if (diagCatchUpRef.current) {
        diagCatchUpRef.current.textContent = String(diag.catchUpBurstsPrevented);
      }
      // Only trigger a React state transition when playing flips from true -> false (e.g. visibility hide).
      if (diagPlayingRef.current !== diag.isPlaying) {
        diagPlayingRef.current = diag.isPlaying;
        setIsPlaying(diag.isPlaying);
      }
    };

    const unsubscribeDiag = subscribeAudioDiagnostics(applyDiagToDom);
    applyDiagToDom(getAudioDiagnostics());

    return () => {
      unsubscribeDiag();
      stopPatternAudio();
      stopCelebrationFanfare();
    };
  }, []);

  useEffect(() => {
    const detachPlayhead = attachPlayhead({
      rootElement: () => phraseRootRef.current,
      bar1Element: () => bar1PillRef.current,
      bar2Element: () => bar2PillRef.current,
      getStepElements: (stepInBar) => [
        stripCellRefs.current[stepInBar],
        gridCellRefs.current[stepInBar],
      ],
      onStepChange: (event: ScheduledStepEvent | null) => {
        if (diagActiveBarRef.current) {
          diagActiveBarRef.current.textContent = event
            ? `bar ${event.barIndex + 1} · step ${event.stepInBar + 1}`
            : 'stopped';
        }
      },
    });
    return () => {
      detachPlayhead();
    };
  }, []);

  const handleTogglePlay = async () => {
    if (isPlaying) {
      stopPatternAudio();
      return;
    }
    await startLoopAudio({
      tracks: BAR1_BASE_PATTERN,
      ...(phraseBars === 2 ? { bar2Tracks: bar2Ref.current } : {}),
      phraseBars,
      getPattern: (barIndex) => (barIndex === 1 && phraseBars === 2 ? bar2Ref.current : BAR1_BASE_PATTERN),
      bpm,
      swing,
      loop: true,
    });
  };

  const handleModeChange = (nextBars: 1 | 2) => {
    stopPatternAudio();
    setPhraseBars(nextBars);
  };

  const handleBpmDelta = (delta: number) => {
    setBpm((prev) => {
      const next = Math.max(40, Math.min(220, prev + delta));
      updateLiveFeel({ bpm: next });
      return next;
    });
  };

  const handleSwingChange = (nextSwing: number) => {
    setSwing(nextSwing);
    updateLiveFeel({ swing: nextSwing });
  };

  const handleCycleStep = (stepIndex: number) => {
    const currentRaw = bar2Ref.current[focusTrack] ?? '....|....|....|....';
    const steps = parseStepPattern(currentRaw);
    const currentToken = steps[stepIndex] ?? '.';
    steps[stepIndex] = nextVelocityToken(currentToken);
    const nextPattern: DrumPattern = {
      ...bar2Ref.current,
      [focusTrack]: formatPatternWithBars(steps),
    };
    bar2Ref.current = nextPattern;
    setBar2Pattern(nextPattern);
    updateLivePatterns({ bar2Tracks: nextPattern });
  };

  const focusedSteps = parseStepPattern(
    (phraseBars === 2 ? bar2Pattern[focusTrack] : BAR1_BASE_PATTERN[focusTrack]) ??
      '....|....|....|....',
  );

  return (
    <div
      ref={phraseRootRef}
      className="audio-phrase-root"
      data-testid="audio-engine-fixture"
      onContextMenu={(e) => e.preventDefault()}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        width: '100%',
        maxWidth: '100%',
        boxSizing: 'border-box',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        WebkitTouchCallout: 'none',
        touchAction: 'manipulation',
      }}
    >
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: '6px',
        }}
      >
        <button
          type="button"
          data-testid="audio-fixture-play"
          onClick={() => void handleTogglePlay()}
          style={{
            ...primaryButtonStyle(isPlaying ? 'warn' : 'good', false),
            fontSize: '0.875rem',
            padding: '10px 8px',
          }}
        >
          {isPlaying ? '■ stop loop' : '▶ play loop'}
        </button>
        <button
          type="button"
          data-testid="audio-fixture-reset-counters"
          onClick={() => resetAudioDiagnostics()}
          style={{
            ...secondaryButtonStyle(false),
            fontSize: '0.8125rem',
            padding: '10px 8px',
          }}
        >
          reset stats
        </button>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: '6px',
        }}
      >
        <button
          type="button"
          data-testid="audio-fixture-mode-1bar"
          aria-pressed={phraseBars === 1}
          onClick={() => handleModeChange(1)}
          style={{
            ...secondaryButtonStyle(phraseBars === 1),
            fontSize: '0.8125rem',
            padding: '8px 6px',
          }}
        >
          1-bar loop
        </button>
        <button
          type="button"
          data-testid="audio-fixture-mode-2bar"
          aria-pressed={phraseBars === 2}
          onClick={() => handleModeChange(2)}
          style={{
            ...secondaryButtonStyle(phraseBars === 2),
            fontSize: '0.8125rem',
            padding: '8px 6px',
          }}
        >
          2-bar phrase
        </button>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: '6px',
          padding: '8px',
          borderRadius: '10px',
          backgroundColor: COLORS.surface,
          border: `1px solid ${COLORS.border}`,
          fontSize: '0.75rem',
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        }}
      >
        <div>
          <span style={{ color: COLORS.textDim }}>state: </span>
          <span ref={diagStateRef} data-testid="audio-diag-audio-state" style={{ color: COLORS.good }}>
            uninitialized
          </span>
        </div>
        <div>
          <span style={{ color: COLORS.textDim }}>wake: </span>
          <span ref={diagWakeRef} data-testid="audio-diag-wake-lock" style={{ color: COLORS.text }}>
            unsupported
          </span>
        </div>
        <div>
          <span style={{ color: COLORS.textDim }}>steps: </span>
          <span ref={diagStepsRef} data-testid="audio-diag-scheduled-steps" style={{ color: COLORS.good }}>
            0
          </span>
        </div>
        <div>
          <span style={{ color: COLORS.textDim }}>jitter: </span>
          <span ref={diagJitterRef} data-testid="audio-diag-max-jitter" style={{ color: COLORS.warn }}>
            0.0 ms
          </span>
        </div>
        <div>
          <span style={{ color: COLORS.textDim }}>vis stop: </span>
          <span ref={diagVisStopsRef} data-testid="audio-diag-visibility-stops" style={{ color: COLORS.text }}>
            0
          </span>
        </div>
        <div>
          <span style={{ color: COLORS.textDim }}>bursts: </span>
          <span ref={diagCatchUpRef} data-testid="audio-diag-catchup-prevented" style={{ color: COLORS.text }}>
            0
          </span>
        </div>
        <div>
          <span style={{ color: COLORS.textDim }}>phase: </span>
          <span ref={diagActiveBarRef} data-testid="audio-diag-active-bar" style={{ color: COLORS.text }}>
            stopped
          </span>
        </div>
        <div>
          <span style={{ color: COLORS.textDim }}>renders: </span>
          <span data-testid="audio-diag-react-renders" style={{ color: COLORS.textMuted }}>
            {renderCountRef.current}
          </span>
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: phraseBars === 2 ? 'repeat(2, minmax(0, 1fr))' : '1fr',
          gap: '6px',
        }}
      >
        <div
          ref={bar1PillRef}
          className="audio-bar1-pill"
          data-testid="audio-bar1-pill"
          style={{
            padding: '6px 8px',
            borderRadius: '8px',
            border: `1px solid ${COLORS.border}`,
            backgroundColor: COLORS.surface,
            fontSize: '0.75rem',
            fontWeight: 700,
            color: COLORS.textMuted,
            textAlign: 'center',
            textTransform: 'lowercase',
          }}
        >
          bar 1 · base (locked)
        </div>
        {phraseBars === 2 ? (
          <div
            ref={bar2PillRef}
            className="audio-bar2-pill"
            data-testid="audio-bar2-pill"
            style={{
              padding: '6px 8px',
              borderRadius: '8px',
              border: `1px solid ${COLORS.border}`,
              backgroundColor: COLORS.surface,
              fontSize: '0.75rem',
              fontWeight: 700,
              color: COLORS.textMuted,
              textAlign: 'center',
              textTransform: 'lowercase',
            }}
          >
            bar 2 · editable fill
          </div>
        ) : null}
      </div>

      <div
        data-testid="audio-playhead-strip"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(16, minmax(0, 1fr))',
          gap: '3px',
          width: '100%',
        }}
      >
        {Array.from({ length: 16 }, (_, idx) => (
          <div
            key={idx}
            ref={(el) => {
              stripCellRefs.current[idx] = el;
            }}
            className="audio-step-indicator"
            data-testid={`audio-strip-step-${idx}`}
            style={{
              height: '12px',
              borderRadius: '3px',
              backgroundColor: idx % 4 === 0 ? COLORS.surfaceElevated : COLORS.surface,
              border: `1px solid ${COLORS.border}`,
              boxSizing: 'border-box',
            }}
          />
        ))}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '0.8125rem',
            color: COLORS.textMuted,
            textTransform: 'lowercase',
          }}
        >
          <span>live tempo & swing</span>
          <strong data-testid="audio-fixture-bpm" style={{ color: COLORS.good }}>
            {`${bpm} bpm · swing ${Math.round(swing * 100)}%`}
          </strong>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            gap: '6px',
          }}
        >
          {([-10, -5, 5, 10] as const).map((delta) => (
            <button
              key={delta}
              type="button"
              data-testid={`audio-fixture-bpm-${delta > 0 ? `plus-${delta}` : `minus-${Math.abs(delta)}`}`}
              onClick={() => handleBpmDelta(delta)}
              style={{
                ...secondaryButtonStyle(false),
                fontSize: '0.8125rem',
                padding: '8px 4px',
              }}
            >
              {delta > 0 ? `+${delta}` : String(delta)}
            </button>
          ))}
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            gap: '6px',
          }}
        >
          {SWING_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              data-testid={`audio-fixture-swing-${opt.id}`}
              aria-pressed={swing === opt.value}
              onClick={() => handleSwingChange(opt.value)}
              style={{
                ...secondaryButtonStyle(swing === opt.value),
                fontSize: '0.75rem',
                padding: '8px 4px',
                whiteSpace: 'nowrap',
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <span style={{ fontSize: '0.75rem', color: COLORS.textDim }}>
          bar 2 live edit track (tap cell cycles . / x / X / g)
        </span>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            gap: '6px',
          }}
        >
          {EDITABLE_TRACKS.map((track) => (
            <button
              key={track}
              type="button"
              data-testid={`audio-fixture-track-${track}`}
              aria-pressed={focusTrack === track}
              onClick={() => {
                setFocusTrack(track);
                void triggerVoiceAudition(track, auditionVel);
              }}
              style={{
                ...secondaryButtonStyle(focusTrack === track),
                fontSize: '0.8125rem',
                padding: '8px 4px',
              }}
            >
              {TRACK_SHORT_LABELS[track]}
            </button>
          ))}
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            gap: '6px',
          }}
        >
          {focusedSteps.map((token, idx) => {
            const visual = getVelocityVisualMeta(token);
            return (
              <button
                key={idx}
                ref={(el) => {
                  gridCellRefs.current[idx] = el;
                }}
                type="button"
                className="audio-grid-cell"
                data-testid={`audio-fixture-cell-${idx}`}
                disabled={phraseBars === 1}
                onClick={() => handleCycleStep(idx)}
                style={{
                  ...TOUCH_BASE_STYLE,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '2px',
                  height: '48px',
                  padding: '4px',
                  borderRadius: '8px',
                  border: `1.5px solid ${token === '.' ? COLORS.border : COLORS.good}`,
                  backgroundColor: token === '.' ? COLORS.surface : COLORS.goodBg,
                  color: COLORS.text,
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  cursor: phraseBars === 1 ? 'default' : 'pointer',
                  opacity: phraseBars === 1 ? 0.65 : 1,
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    display: 'inline-block',
                    width: `${visual.sizePx}px`,
                    height: `${visual.sizePx}px`,
                    borderRadius: visual.borderRadius,
                    backgroundColor: visual.backgroundColor,
                    border: visual.border,
                    boxSizing: 'border-box',
                  }}
                />
                <span style={{ fontSize: '0.6875rem', color: COLORS.textMuted }}>
                  {token === '.' ? String(idx + 1) : token}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <span style={{ fontSize: '0.75rem', color: COLORS.textDim }}>
          7-voice pure-synth audition (tap vel to compare X / x / g timbre)
        </span>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            gap: '6px',
          }}
        >
          {ALL_SEVEN_VOICES.map((voice) => (
            <button
              key={voice}
              type="button"
              data-testid={`audio-voice-${voice}`}
              onClick={() => void triggerVoiceAudition(voice, auditionVel)}
              style={{
                ...secondaryButtonStyle(false),
                fontSize: '0.75rem',
                padding: '8px 4px',
                whiteSpace: 'nowrap',
              }}
            >
              {TRACK_SHORT_LABELS[voice]}
            </button>
          ))}
          <button
            type="button"
            data-testid="audio-voice-velocity-toggle"
            onClick={() =>
              setAuditionVel((prev) => (prev === 'X' ? 'x' : prev === 'x' ? 'g' : 'X'))
            }
            style={{
              ...secondaryButtonStyle(true),
              fontSize: '0.75rem',
              padding: '8px 4px',
              whiteSpace: 'nowrap',
              textTransform: 'none',
            }}
          >
            {`vel: ${auditionVel}`}
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <span style={{ fontSize: '0.75rem', color: COLORS.textDim }}>
          celebration fanfare preview (drum synth + retro chime)
        </span>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: '6px',
          }}
        >
          <button
            type="button"
            data-testid="audio-fixture-fanfare-step"
            onClick={() => void playCelebrationFanfare('step')}
            style={{
              ...secondaryButtonStyle(false),
              fontSize: '0.8125rem',
              padding: '8px 6px',
              borderColor: 'var(--neon-cyan)',
            }}
          >
            step fanfare
          </button>
          <button
            type="button"
            data-testid="audio-fixture-fanfare-lesson"
            onClick={() => void playCelebrationFanfare('lesson')}
            style={{
              ...secondaryButtonStyle(false),
              fontSize: '0.8125rem',
              padding: '8px 6px',
              borderColor: 'var(--neon-magenta)',
            }}
          >
            lesson fanfare
          </button>
        </div>
      </div>
    </div>
  );
}
