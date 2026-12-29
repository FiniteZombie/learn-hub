import { useEffect, useRef, useState } from 'react';
import {
  getSharedAudioEngine,
  startLoopAudio,
  stopPatternAudio,
} from '../../audio/index.ts';
import { SWING_PRESET_LABELS, SWING_PRESET_VALUES } from '../../contract/index.ts';
import type {
  BlockResult,
  FeelMatcherStep,
  SwingPresetId,
} from '../../contract/index.ts';
import {
  applyBpmDelta,
  applyOctaveFlip,
  createFeelState,
  feelToBlockResult,
  submitFeelAttempt,
} from './model.ts';
import './feelMatcher.css';

export interface FeelMatcherBlockProps {
  step: FeelMatcherStep;
  onComplete: (result: BlockResult) => void;
  onStepPassed?: () => void;
}

type TransportMode = 'stopped' | 'target' | 'mine';

const BPM_DELTAS = [-10, -5, 5, 10] as const;

export function FeelMatcherBlock({ step, onComplete, onStepPassed }: FeelMatcherBlockProps) {
  const { props, judge, hints } = step;
  const judgeBpm = judge.includes('bpm');
  const judgeSwing = judge.includes('swing');
  const hasHints = Boolean(hints && hints.length > 0);
  const swingPresets = props.swingPresets ?? ['straight', 'pocket', 'shuffle'];

  const [state, setState] = useState(() => createFeelState(props));
  const [transportMode, setTransportMode] = useState<TransportMode>('stopped');
  const [hintOpen, setHintOpen] = useState(false);
  const [revealedHints, setRevealedHints] = useState(1);

  const transportModeRef = useRef<TransportMode>('stopped');
  transportModeRef.current = transportMode;
  const transportReqRef = useRef(0);
  const passedNotifiedRef = useRef(false);

  const terminal = state.phase === 'passed' || state.phase === 'revealed';

  useEffect(() => {
    return () => {
      transportReqRef.current += 1;
      stopPatternAudio();
    };
  }, []);

  const handleToggleTransport = async (mode: 'target' | 'mine'): Promise<void> => {
    const reqId = (transportReqRef.current += 1);
    if (transportModeRef.current === mode) {
      stopPatternAudio();
      setTransportMode('stopped');
      return;
    }

    stopPatternAudio();
    setTransportMode(mode);

    const targetSwing = SWING_PRESET_VALUES[props.targetSwingPreset];
    const mineSwing = SWING_PRESET_VALUES[state.swingPreset];

    const started = await startLoopAudio({
      tracks: props.tracks,
      ...(props.bar2Tracks ? { bar2Tracks: props.bar2Tracks, phraseBars: 2 as const } : {}),
      bpm: mode === 'target' ? props.targetBpm : state.bpm,
      swing: mode === 'target' ? targetSwing : mineSwing,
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

  const updateBpm = (nextBpm: number): void => {
    if (terminal || !judgeBpm) return;
    setState((prev) => ({
      ...prev,
      bpm: nextBpm,
      bpmFailed: false,
    }));
    if (transportModeRef.current === 'mine') {
      getSharedAudioEngine().updateFeel({ bpm: nextBpm });
    }
  };

  const updateSwing = (preset: SwingPresetId): void => {
    if (terminal || !judgeSwing) return;
    setState((prev) => ({
      ...prev,
      swingPreset: preset,
      swingFailed: false,
    }));
    if (transportModeRef.current === 'mine') {
      getSharedAudioEngine().updateFeel({ swing: SWING_PRESET_VALUES[preset] });
    }
  };

  const handlePrimaryCta = (): void => {
    if (terminal) {
      transportReqRef.current += 1;
      stopPatternAudio();
      setTransportMode('stopped');
      onComplete(feelToBlockResult(state));
      return;
    }

    const next = submitFeelAttempt(state, props, judge);
    if (next.phase === 'revealed' && transportModeRef.current === 'mine') {
      getSharedAudioEngine().updateFeel({
        bpm: props.targetBpm,
        swing: SWING_PRESET_VALUES[props.targetSwingPreset],
      });
    }
    setState(next);
    if (!passedNotifiedRef.current && next.phase === 'passed') {
      passedNotifiedRef.current = true;
      onStepPassed?.();
    }
  };

  const bpmReadoutClass = [
    'feel-bpm-readout',
    state.phase === 'passed' && judgeBpm ? 'is-good' : '',
    state.phase === 'retry' && state.bpmFailed ? 'is-bad' : '',
    state.phase === 'revealed' && judgeBpm ? 'is-revealed' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const bpmGlyph =
    state.phase === 'passed' && judgeBpm
      ? '✓'
      : state.phase === 'retry' && state.bpmFailed
        ? '×'
        : state.phase === 'revealed' && judgeBpm
          ? '!'
          : null;

  const bpmRowCols = props.allowOctaveFlip
    ? 'minmax(56px, 64px) minmax(0, 1fr) minmax(56px, 64px)'
    : '1fr';

  const swingGridCols =
    swingPresets.length <= 3
      ? `repeat(${swingPresets.length}, minmax(0, 1fr))`
      : 'repeat(2, minmax(0, 1fr))';

  const transportGridCols = hasHints
    ? 'minmax(0, 1fr) minmax(0, 1fr) minmax(48px, auto)'
    : 'minmax(0, 1fr) minmax(0, 1fr)';

  return (
    <section
      className="feel-shell"
      data-block-type="feel_matcher"
      onContextMenu={(e) => e.preventDefault()}
    >
      <h2 className="feel-prompt">{props.prompt}</h2>

      <div className="feel-section">
        <span className="feel-section-label">tempo (bpm)</span>
        {judgeBpm ? (
          <>
            <div className="feel-bpm-row" style={{ gridTemplateColumns: bpmRowCols }}>
              {props.allowOctaveFlip ? (
                <button
                  type="button"
                  data-testid="feel-bpm-half"
                  className="feel-ctrl-btn"
                  disabled={terminal}
                  onClick={() => updateBpm(applyOctaveFlip(state.bpm, 'half'))}
                >
                  ÷2
                </button>
              ) : null}
              <div data-testid="feel-bpm-readout" className={bpmReadoutClass}>
                {bpmGlyph ? <span aria-hidden="true">{bpmGlyph}</span> : null}
                <span>{`${state.bpm} bpm`}</span>
              </div>
              {props.allowOctaveFlip ? (
                <button
                  type="button"
                  data-testid="feel-bpm-double"
                  className="feel-ctrl-btn"
                  disabled={terminal}
                  onClick={() => updateBpm(applyOctaveFlip(state.bpm, 'double'))}
                >
                  ×2
                </button>
              ) : null}
            </div>

            <div className="feel-stepper-row">
              {BPM_DELTAS.map((delta) => {
                const testSuffix = delta < 0 ? `minus-${Math.abs(delta)}` : `plus-${delta}`;
                return (
                  <button
                    key={delta}
                    type="button"
                    data-testid={`feel-bpm-${testSuffix}`}
                    className="feel-ctrl-btn"
                    disabled={terminal}
                    onClick={() => updateBpm(applyBpmDelta(state.bpm, delta))}
                  >
                    {delta > 0 ? `+${delta}` : String(delta)}
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <div data-testid="feel-bpm-readout" className="feel-locked-chip">
            <span aria-hidden="true">🔒</span>
            <span>{`${props.targetBpm} bpm · locked`}</span>
          </div>
        )}
      </div>

      <div className="feel-section">
        <span className="feel-section-label">16th swing feel</span>
        {judgeSwing ? (
          <div
            role="radiogroup"
            aria-label="swing presets"
            className="feel-swing-grid"
            style={{ gridTemplateColumns: swingGridCols }}
          >
            {swingPresets.map((preset) => {
              const isSelected = state.swingPreset === preset;
              const isBad = state.phase === 'retry' && isSelected && state.swingFailed;
              const isRevealed = state.phase === 'revealed' && isSelected;
              const cls = [
                'feel-swing-btn',
                isRevealed ? 'is-revealed' : isBad ? 'is-bad' : isSelected ? 'is-selected' : '',
              ]
                .filter(Boolean)
                .join(' ');
              const glyph = isRevealed
                ? '!'
                : isBad
                  ? '×'
                  : state.phase === 'passed' && isSelected
                    ? '✓'
                    : isSelected
                      ? '●'
                      : '○';

              return (
                <button
                  key={preset}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  data-testid={`feel-swing-${preset}`}
                  className={cls}
                  disabled={terminal}
                  onClick={() => updateSwing(preset)}
                >
                  <span aria-hidden="true">{glyph}</span>
                  <span>{SWING_PRESET_LABELS[preset]}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="feel-locked-chip">
            <span aria-hidden="true">🔒</span>
            <span>{`${SWING_PRESET_LABELS[props.targetSwingPreset]} · locked`}</span>
          </div>
        )}
      </div>

      <div className="feel-bottom-stack">
        <div className="feel-transport-row" style={{ gridTemplateColumns: transportGridCols }}>
          <button
            type="button"
            data-testid="feel-play-target"
            className={`feel-transport-btn${transportMode === 'target' ? ' is-active' : ''}`}
            onClick={() => void handleToggleTransport('target')}
          >
            {transportMode === 'target' ? '■ stop target' : '▶ play target'}
          </button>
          <button
            type="button"
            data-testid="feel-play-mine"
            className={`feel-transport-btn${transportMode === 'mine' ? ' is-active' : ''}`}
            onClick={() => void handleToggleTransport('mine')}
          >
            {transportMode === 'mine' ? '■ stop mine' : '▶ play mine'}
          </button>
          {hasHints ? (
            <button
              type="button"
              data-testid="feel-hint-btn"
              className="feel-transport-btn feel-hint-btn"
              onClick={() => setHintOpen((open) => !open)}
            >
              ! hint
            </button>
          ) : null}
        </div>

        <div className="feel-status-slot">
          {state.phase === 'idle' ? (
            <p className="feel-status-idle">
              compare play target and play mine until the groove locks
            </p>
          ) : null}

          {state.phase === 'retry' ? (
            <div role="status" data-testid="feedback-banner" className="feel-feedback feel-feedback-retry">
              {state.feedbackText}
            </div>
          ) : null}

          {state.phase === 'passed' ? (
            <div role="status" data-testid="feedback-banner" className="feel-feedback feel-feedback-passed">
              <span className="feel-feedback-title">✓ match</span>
              <span>{state.feedbackText}</span>
            </div>
          ) : null}

          {state.phase === 'revealed' ? (
            <div
              role="status"
              data-testid="feedback-banner"
              className="feel-feedback feel-feedback-revealed"
            >
              <span className="feel-feedback-title">! answer revealed</span>
              <span>{state.feedbackText}</span>
            </div>
          ) : null}
        </div>

        <button
          type="button"
          data-testid="block-primary-cta"
          className={`feel-primary-cta${state.phase === 'revealed' ? ' is-warn' : ''}`}
          onClick={handlePrimaryCta}
        >
          {terminal ? 'continue' : 'check'}
        </button>
      </div>

      {hintOpen && hints && hints.length > 0 ? (
        <div
          role="dialog"
          aria-label="hints"
          data-testid="feel-hint-overlay"
          className="feel-hint-overlay"
        >
          <div className="feel-hint-overlay-head">
            <span className="feel-hint-overlay-title">{`hints (${Math.min(revealedHints, hints.length)}/${hints.length})`}</span>
            <div className="feel-hint-actions">
              {revealedHints < hints.length ? (
                <button
                  type="button"
                  data-testid="feel-hint-more"
                  className="feel-hint-more-btn"
                  onClick={() => setRevealedHints((count) => Math.min(hints.length, count + 1))}
                >
                  next hint
                </button>
              ) : null}
              <button
                type="button"
                data-testid="feel-hint-close"
                className="feel-hint-close-btn"
                onClick={() => setHintOpen(false)}
              >
                close
              </button>
            </div>
          </div>
          <div className="feel-hint-list">
            {hints.slice(0, revealedHints).map((hint, idx) => (
              <div key={`${idx}-${hint}`} className="feel-hint-item">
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
