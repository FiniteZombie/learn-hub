import { useCallback, useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import {
  CALIBRATION_CLICK_BPM,
  MAX_AUDIO_LATENCY_MS,
  MIN_AUDIO_LATENCY_MS,
  TAP_CALIBRATION_MAX_SAMPLES,
  TAP_CALIBRATION_MIN_TAPS,
  clampAudioLatencyMs,
  computeCalibrationBlinkSnapshot,
  computeTapCalibration,
  getAudioCurrentTime,
  getAudioLatencyStatus,
  getCalibrationClickSchedule,
  getVisualAudioCurrentTime,
  isCalibrationClickActive,
  refreshAudioLatencyEstimate,
  startCalibrationClick,
  stopCalibrationClick,
  subscribeAudioLatencyStatus,
} from '../audio/index.ts';
import type {
  AudioLatencyMode,
  AudioLatencyStatus,
  CalibrationBlinkSnapshot,
  TapCalibrationResult,
} from '../audio/index.ts';

export interface AudioLatencyCalibratorProps {
  mode: AudioLatencyMode;
  manualLatencyMs: number;
  onChangeConfig: (next: {
    audioLatencyMode: AudioLatencyMode;
    manualAudioLatencyMs: number;
  }) => void | Promise<void>;
  statusMessage?: string;
  errorMessage?: string;
}

const NUDGE_STEPS = [
  { delta: -10, label: '« -10', ariaLabel: 'decrease latency by 10 ms', testId: 'audio-latency-nudge-minus-10' },
  { delta: -5, label: '‹ -5', ariaLabel: 'decrease latency by 5 ms', testId: 'audio-latency-nudge-minus-5' },
  { delta: 5, label: '+5 ›', ariaLabel: 'increase latency by 5 ms', testId: 'audio-latency-nudge-plus-5' },
  { delta: 10, label: '+10 »', ariaLabel: 'increase latency by 10 ms', testId: 'audio-latency-nudge-plus-10' },
] as const;

const TAP_HISTORY_BUFFER_LIMIT = TAP_CALIBRATION_MAX_SAMPLES * 2;
const TAP_RIPPLE_MS = 140;

export function AudioLatencyCalibrator({
  mode,
  manualLatencyMs,
  onChangeConfig,
  statusMessage = '',
  errorMessage = '',
}: AudioLatencyCalibratorProps) {
  const [status, setStatus] = useState<AudioLatencyStatus>(() => getAudioLatencyStatus());
  const [clickActive, setClickActive] = useState<boolean>(() => isCalibrationClickActive());
  const [tapResult, setTapResult] = useState<TapCalibrationResult | null>(null);
  const [tapNotice, setTapNotice] = useState<string>('');
  const [clickError, setClickError] = useState<string>('');

  const mountedRef = useRef<boolean>(true);
  const startSeqRef = useRef<number>(0);
  const rafIdRef = useRef<number | null>(null);
  const tapTimesRef = useRef<number[]>([]);
  const tapRippleTimerRef = useRef<number | null>(null);
  const beaconRef = useRef<HTMLDivElement | null>(null);
  const beatLabelRef = useRef<HTMLSpanElement | null>(null);
  const tapPadRef = useRef<HTMLButtonElement | null>(null);

  // Track latest config synchronously so rapid arrow nudges never drop increments before re-render.
  const latestConfigRef = useRef<{ mode: AudioLatencyMode; manualLatencyMs: number }>({
    mode,
    manualLatencyMs,
  });
  latestConfigRef.current = { mode, manualLatencyMs };

  const statusRef = useRef<AudioLatencyStatus>(status);
  statusRef.current = status;

  const applyIdleBeacon = useCallback(() => {
    const beacon = beaconRef.current;
    if (beacon) {
      beacon.dataset.active = 'false';
      beacon.dataset.lit = 'false';
      beacon.dataset.accent = 'false';
      beacon.dataset.beatIndex = '';
      beacon.style.setProperty('--blink-intensity', '0');
      beacon.classList.remove('is-running', 'is-lit', 'is-accent');
    }
    const label = beatLabelRef.current;
    if (label) {
      label.textContent = `${CALIBRATION_CLICK_BPM} bpm`;
    }
  }, []);

  const applyBeaconSnapshot = useCallback((snapshot: CalibrationBlinkSnapshot) => {
    const beacon = beaconRef.current;
    if (beacon) {
      beacon.dataset.active = 'true';
      beacon.dataset.lit = snapshot.isLit ? 'true' : 'false';
      beacon.dataset.accent = snapshot.isAccent ? 'true' : 'false';
      beacon.dataset.beatIndex = snapshot.beatIndex !== null ? String(snapshot.beatIndex) : '';
      beacon.style.setProperty('--blink-intensity', String(snapshot.intensity));
      beacon.classList.add('is-running');
      beacon.classList.toggle('is-lit', snapshot.isLit);
      beacon.classList.toggle('is-accent', snapshot.isLit && snapshot.isAccent);
    }
    const label = beatLabelRef.current;
    if (label) {
      if (snapshot.beatIndex !== null) {
        const beatInBar = (snapshot.beatIndex % 4) + 1;
        label.textContent = `beat ${beatInBar} / 4`;
      } else {
        label.textContent = 'listening...';
      }
    }
  }, []);

  const cancelBlinkLoop = useCallback(() => {
    if (rafIdRef.current !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
  }, []);

  const startBlinkLoop = useCallback(() => {
    if (typeof window === 'undefined') {
      return;
    }
    cancelBlinkLoop();
    const tick = () => {
      if (!mountedRef.current || !isCalibrationClickActive()) {
        applyIdleBeacon();
        rafIdRef.current = null;
        if (mountedRef.current) {
          setClickActive(false);
        }
        return;
      }
      const snapshot = computeCalibrationBlinkSnapshot(
        getCalibrationClickSchedule(),
        getVisualAudioCurrentTime(),
      );
      applyBeaconSnapshot(snapshot);
      rafIdRef.current = window.requestAnimationFrame(tick);
    };
    rafIdRef.current = window.requestAnimationFrame(tick);
  }, [applyBeaconSnapshot, applyIdleBeacon, cancelBlinkLoop]);

  const stopClickAndLoop = useCallback(() => {
    startSeqRef.current += 1;
    cancelBlinkLoop();
    stopCalibrationClick();
    applyIdleBeacon();
    if (mountedRef.current) {
      setClickActive(false);
    }
  }, [applyIdleBeacon, cancelBlinkLoop]);

  useEffect(() => {
    mountedRef.current = true;
    const unsubscribe = subscribeAudioLatencyStatus((nextStatus) => {
      if (mountedRef.current) {
        setStatus(nextStatus);
      }
    });
    refreshAudioLatencyEstimate();

    if (isCalibrationClickActive()) {
      setClickActive(true);
      startBlinkLoop();
    } else {
      applyIdleBeacon();
    }

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        stopClickAndLoop();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      mountedRef.current = false;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      unsubscribe();
      if (tapRippleTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(tapRippleTimerRef.current);
        tapRippleTimerRef.current = null;
      }
      cancelBlinkLoop();
      stopCalibrationClick();
    };
  }, [applyIdleBeacon, cancelBlinkLoop, startBlinkLoop, stopClickAndLoop]);

  const applyConfig = useCallback(
    (nextMode: AudioLatencyMode, nextManualMs: number) => {
      const clampedMs = clampAudioLatencyMs(nextManualMs);
      latestConfigRef.current = { mode: nextMode, manualLatencyMs: clampedMs };
      void onChangeConfig({
        audioLatencyMode: nextMode,
        manualAudioLatencyMs: clampedMs,
      });
    },
    [onChangeConfig],
  );

  const handleSelectMode = useCallback(
    (nextMode: AudioLatencyMode) => {
      setTapNotice('');
      if (nextMode === 'auto') {
        refreshAudioLatencyEstimate();
      }
      applyConfig(nextMode, latestConfigRef.current.manualLatencyMs);
    },
    [applyConfig],
  );

  const handleStartClick = useCallback(
    async (startedFromTapPad = false) => {
      setClickError('');
      const seq = (startSeqRef.current += 1);
      tapTimesRef.current = [];
      setTapResult(null);

      const started = await startCalibrationClick({
        onStop: () => {
          cancelBlinkLoop();
          applyIdleBeacon();
          if (mountedRef.current) {
            setClickActive(false);
          }
        },
      });

      if (!mountedRef.current || seq !== startSeqRef.current) {
        if (started) {
          stopCalibrationClick();
        }
        return false;
      }

      if (!started) {
        applyIdleBeacon();
        setClickActive(false);
        setClickError('audio unavailable right now');
        return false;
      }

      setClickActive(true);
      if (startedFromTapPad) {
        setTapNotice('click started — tap on each click');
      } else {
        setTapNotice('');
      }
      startBlinkLoop();
      return true;
    },
    [applyIdleBeacon, cancelBlinkLoop, startBlinkLoop],
  );

  const handleToggleClick = useCallback(async () => {
    if (clickActive || isCalibrationClickActive()) {
      stopClickAndLoop();
      return;
    }
    await handleStartClick(false);
  }, [clickActive, handleStartClick, stopClickAndLoop]);

  const flashTapRipple = useCallback(() => {
    const pad = tapPadRef.current;
    if (!pad || typeof window === 'undefined') {
      return;
    }
    pad.classList.add('is-tapped');
    if (tapRippleTimerRef.current !== null) {
      window.clearTimeout(tapRippleTimerRef.current);
    }
    tapRippleTimerRef.current = window.setTimeout(() => {
      tapRippleTimerRef.current = null;
      tapPadRef.current?.classList.remove('is-tapped');
    }, TAP_RIPPLE_MS);
  }, []);

  const recordTapSample = useCallback(() => {
    flashTapRipple();
    if (!isCalibrationClickActive()) {
      void handleStartClick(true);
      return;
    }
    const rawTapTime = getAudioCurrentTime();
    const schedule = getCalibrationClickSchedule();
    if (rawTapTime === null || schedule.beats.length === 0) {
      return;
    }

    tapTimesRef.current.push(rawTapTime);
    if (tapTimesRef.current.length > TAP_HISTORY_BUFFER_LIMIT) {
      tapTimesRef.current = tapTimesRef.current.slice(-TAP_HISTORY_BUFFER_LIMIT);
    }

    const beatTimes = schedule.beats.map((beat) => beat.time);
    const result = computeTapCalibration(tapTimesRef.current, beatTimes, {
      intervalSec: schedule.intervalSec,
    });
    setTapResult(result);
    setClickError('');

    if (result.ready && result.estimatedLatencyMs !== null) {
      setTapNotice(`calibrated ${result.estimatedLatencyMs} ms from ${result.usedSampleCount} taps`);
      applyConfig('manual', result.estimatedLatencyMs);
    } else {
      setTapNotice('');
    }
  }, [applyConfig, flashTapRipple, handleStartClick]);

  const handleTapPointerDown = useCallback(
    (event: PointerEvent<HTMLButtonElement>) => {
      if (event.pointerType === 'mouse' && event.button !== 0) {
        return;
      }
      recordTapSample();
    },
    [recordTapSample],
  );

  const handleTapKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>) => {
      if (event.repeat) {
        return;
      }
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        recordTapSample();
      }
    },
    [recordTapSample],
  );

  const handleNudge = useCallback(
    (deltaMs: number) => {
      const current = latestConfigRef.current;
      const baseMs =
        current.mode === 'manual' ? current.manualLatencyMs : statusRef.current.effectiveLatencyMs;
      const nextMs = clampAudioLatencyMs(baseMs + deltaMs);
      setTapNotice('');
      setClickError('');
      applyConfig('manual', nextMs);
    },
    [applyConfig],
  );

  const handleReset = useCallback(() => {
    tapTimesRef.current = [];
    setTapResult(null);
    setClickError('');
    setTapNotice('taps & manual offset reset to 0 ms');
    applyConfig(latestConfigRef.current.mode, 0);
  }, [applyConfig]);

  const showAutoWarning =
    mode === 'auto' &&
    (!status.outputLatencySupported || !status.autoLatencySupported || status.autoLatencyMs === 0);

  const badgeClass =
    mode === 'manual' ? 'badge badge-good' : showAutoWarning ? 'badge badge-warn' : 'badge badge-good';
  const badgePrefix = mode === 'manual' ? '●' : showAutoWarning ? '!' : '✓';

  const usedTaps = tapResult?.usedSampleCount ?? 0;
  const minTaps = tapResult?.minTapsRequired ?? TAP_CALIBRATION_MIN_TAPS;
  const outliers = tapResult?.discardedOutlierCount ?? 0;
  const filledPips = Math.min(minTaps, usedTaps);

  const displayedStatus = tapNotice || statusMessage;
  const displayedError = clickError || errorMessage;

  return (
    <section className="card latency-card" aria-label="audio sync" data-testid="audio-sync-card">
      <div className="latency-card-header">
        <h2 className="card-title">audio sync</h2>
        <span className={badgeClass} data-testid="audio-latency-badge">
          {`${badgePrefix} ${status.effectiveLatencyMs} ms`}
        </span>
      </div>
      <p className="card-subtitle">
        align visual playheads with bluetooth or speaker audio.
      </p>

      <div className="latency-mode-row" role="group" aria-label="audio sync mode">
        {(['auto', 'manual'] as const).map((option) => {
          const active = mode === option;
          const idleGlyph = option === 'auto' ? '○' : '◇';
          return (
            <button
              key={option}
              type="button"
              aria-pressed={active}
              data-testid={`audio-latency-mode-${option}`}
              className={`latency-mode-pill ${active ? 'latency-mode-pill-active' : ''}`}
              onClick={() => handleSelectMode(option)}
            >
              <span aria-hidden="true">{active ? '✓' : idleGlyph}</span>
              <span>{option}</span>
            </button>
          );
        })}
      </div>

      <div className="latency-readout" data-testid="audio-latency-readout">
        <div className="latency-readout-main">
          <span className="latency-readout-value" data-testid="audio-latency-value">
            {`${status.effectiveLatencyMs} ms`}
          </span>
          <span className="latency-readout-mode">
            {mode === 'auto' ? 'auto estimate' : 'manual offset'}
          </span>
        </div>
        <p className="latency-readout-detail" data-testid="audio-latency-detail">
          {mode === 'auto'
            ? status.baseLatencyMs > 0 || status.outputLatencyMs > 0
              ? `app ${status.baseLatencyMs} ms + output ${status.outputLatencyMs} ms`
              : 'browser reported 0 ms output latency'
            : `active now · auto estimate ${status.autoLatencyMs} ms`}
        </p>
      </div>

      {showAutoWarning && (
        <div className="latency-warn-box" role="note" data-testid="audio-latency-auto-warning">
          <span className="latency-warn-icon" aria-hidden="true">
            ▲
          </span>
          <p className="latency-warn-text">
            {status.baseLatencyMs > 0 && !status.outputLatencySupported
              ? `bluetooth output latency isn't reported here (only ${status.baseLatencyMs} ms app buffer detected). use tap or arrows below to calibrate manually.`
              : `bluetooth output latency isn't reported by this browser (0 ms). use tap or arrows below to calibrate manually.`}
          </p>
        </div>
      )}

      <div className="latency-calibrator">
        <div className="latency-beacon-row">
          <div className="latency-beacon-group">
            <div
              ref={beaconRef}
              className="latency-beacon"
              data-testid="audio-latency-blink-indicator"
              data-active="false"
              data-lit="false"
              data-accent="false"
              data-beat-index=""
              aria-hidden="true"
            >
              <span className="latency-beacon-halo" />
              <span className="latency-beacon-ring" />
              <span className="latency-beacon-core" />
            </div>
            <div className="latency-beacon-meta">
              <span className="latency-beacon-title">sync light</span>
              <span
                ref={beatLabelRef}
                className="latency-beacon-sub"
                data-testid="audio-latency-beat-label"
              >
                {`${CALIBRATION_CLICK_BPM} bpm`}
              </span>
            </div>
          </div>

          <button
            type="button"
            className={`btn latency-click-btn ${clickActive ? 'btn-primary' : 'btn-secondary'}`}
            data-testid="audio-latency-click-toggle"
            aria-pressed={clickActive}
            onClick={() => void handleToggleClick()}
          >
            {clickActive ? '■ stop click' : '▶ start click'}
          </button>
        </div>

        <button
          ref={tapPadRef}
          type="button"
          className={`latency-tap-pad${clickActive ? ' is-armed' : ''}${tapResult?.ready ? ' is-calibrated' : ''}`}
          data-testid="audio-latency-tap-pad"
          onPointerDown={handleTapPointerDown}
          onKeyDown={handleTapKeyDown}
          onContextMenu={(event) => event.preventDefault()}
        >
          <span className="latency-tap-title">
            {!clickActive
              ? 'tap in time with clicks'
              : tapResult?.ready && tapResult.estimatedLatencyMs !== null
                ? `tap to refine (${tapResult.estimatedLatencyMs} ms)`
                : 'tap on each click'}
          </span>
          <span className="latency-tap-sub" data-testid="audio-latency-tap-progress">
            {!clickActive
              ? `starts click automatically · tap ${minTaps}+ beats`
              : !tapResult || tapResult.sampleCount === 0
                ? `0/${minTaps} taps · listen and tap on each beat`
                : !tapResult.ready
                  ? `${usedTaps}/${minTaps} taps${outliers > 0 ? ` · ${outliers} outlier ignored` : ''}`
                  : `✓ ${usedTaps} taps locked${outliers > 0 ? ` · ${outliers} outlier${outliers === 1 ? '' : 's'} ignored` : ''}`}
          </span>
          <span className="latency-tap-pips" aria-hidden="true">
            {Array.from({ length: minTaps }, (_, index) => {
              const filled = index < filledPips;
              return (
                <span
                  key={index}
                  className={`latency-tap-pip${filled ? ' is-filled' : ''}`}
                />
              );
            })}
          </span>
        </button>

        <div className="latency-nudge-section">
          <div className="latency-nudge-header">
            <span className="latency-section-label">nudge visual sync</span>
            <span className="latency-range-hint">
              {`${MIN_AUDIO_LATENCY_MS}–${MAX_AUDIO_LATENCY_MS} ms`}
            </span>
          </div>
          <div className="latency-nudge-row" role="group" aria-label="nudge visual sync offset">
            {NUDGE_STEPS.map((step) => (
              <button
                key={step.delta}
                type="button"
                className="latency-nudge-btn"
                data-testid={step.testId}
                aria-label={step.ariaLabel}
                onClick={() => handleNudge(step.delta)}
              >
                {step.label}
              </button>
            ))}
          </div>
        </div>

        <div className="latency-calibrator-footer">
          <span className="latency-nudge-tip">match the light flash to the click you hear</span>
          <button
            type="button"
            className="btn btn-ghost latency-reset-btn"
            data-testid="audio-latency-reset"
            onClick={handleReset}
          >
            ↺ reset
          </button>
        </div>
      </div>

      {displayedStatus && (
        <p className="status-message" data-testid="audio-latency-status">
          {`✓ ${displayedStatus}`}
        </p>
      )}
      {displayedError && (
        <p className="status-message status-message-bad" data-testid="audio-latency-error">
          {`× ${displayedError}`}
        </p>
      )}
    </section>
  );
}
