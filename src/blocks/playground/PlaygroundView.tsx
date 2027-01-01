import { useEffect, useState } from 'react';
import { playPatternAudio, stopPatternAudio } from '../../audio/index.ts';
import type { AudioSpec, BlockResult } from '../../contract/index.ts';
import { BlockRenderer } from '../BlockRenderer.tsx';
import { COLORS, secondaryButtonStyle } from '../theme.ts';
import { AudioEngineFixture } from './AudioEngineFixture.tsx';
import { PLAYGROUND_FIXTURES } from './fixtures.ts';

export interface PlaygroundViewProps {
  playAudio?: (spec: AudioSpec) => void | Promise<void>;
  stopAudio?: () => void;
}

function parsePlaygroundHash(): { fixtureId: string | null; chromeLesson: boolean } {
  if (typeof window === 'undefined') {
    return { fixtureId: null, chromeLesson: false };
  }
  const hash = window.location.hash;
  const queryIndex = hash.indexOf('?');
  if (queryIndex === -1) {
    return { fixtureId: null, chromeLesson: false };
  }
  const params = new URLSearchParams(hash.slice(queryIndex + 1));
  const rawFixture = params.get('fixture');
  const validFixture =
    rawFixture === 'audio-engine' ||
    PLAYGROUND_FIXTURES.some((fixture) => fixture.id === rawFixture)
      ? rawFixture
      : null;
  return {
    fixtureId: validFixture,
    chromeLesson: params.get('chrome') === 'lesson',
  };
}

export function PlaygroundView({ playAudio, stopAudio }: PlaygroundViewProps) {
  const [hashConfig, setHashConfig] = useState(() => parsePlaygroundHash());
  const [activeId, setActiveId] = useState<string>(
    () => hashConfig.fixtureId ?? PLAYGROUND_FIXTURES[0]?.id ?? 'callout-neutral',
  );
  const [resetCount, setResetCount] = useState(0);
  const [lastResult, setLastResult] = useState<BlockResult | null>(null);

  const effectivePlay = playAudio ?? playPatternAudio;
  const effectiveStop = stopAudio ?? stopPatternAudio;

  useEffect(() => {
    const syncFromHash = (): void => {
      const next = parsePlaygroundHash();
      setHashConfig(next);
      if (next.fixtureId) {
        effectiveStop();
        setActiveId(next.fixtureId);
        setResetCount((count) => count + 1);
      }
    };
    window.addEventListener('hashchange', syncFromHash);
    return () => {
      window.removeEventListener('hashchange', syncFromHash);
    };
  }, [effectiveStop]);

  const isAudioFixture = activeId === 'audio-engine';
  const activeFixture = isAudioFixture
    ? null
    : (PLAYGROUND_FIXTURES.find((fixture) => fixture.id === activeId) ?? PLAYGROUND_FIXTURES[0]);

  const handleSelectFixture = (id: string) => {
    effectiveStop();
    setActiveId(id);
    setResetCount((count) => count + 1);
  };

  const handleReset = () => {
    effectiveStop();
    setResetCount((count) => count + 1);
    setLastResult(null);
  };

  if (hashConfig.chromeLesson) {
    return (
      <>
        <div className="lesson-progress-bar" aria-hidden="true">
          <div className="lesson-progress-fill" style={{ width: '50%' }} />
        </div>
        <div className="lesson-body" style={{ marginTop: '4px' }}>
          {isAudioFixture ? (
            <AudioEngineFixture key={`audio-engine-${resetCount}`} />
          ) : activeFixture ? (
            <BlockRenderer
              key={`${activeFixture.id}-${resetCount}`}
              step={activeFixture.step}
              onComplete={(result) => setLastResult(result)}
              playAudio={effectivePlay}
              stopAudio={effectiveStop}
            />
          ) : null}
        </div>
        <pre data-testid="playground-last-result" hidden>
          {lastResult ? JSON.stringify(lastResult, null, 2) : 'none yet'}
        </pre>
      </>
    );
  }

  return (
    <div
      data-testid="playground-view"
      onContextMenu={(e) => e.preventDefault()}
      style={{
        display: 'flex',
        flexDirection: 'column',
        flex: 1,
        minHeight: '100%',
        width: '100%',
        maxWidth: '100%',
        gap: '14px',
        boxSizing: 'border-box',
        overflowX: 'visible',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          flexWrap: 'wrap',
        }}
      >
        <h1
          style={{
            margin: 0,
            fontSize: '1.125rem',
            fontWeight: 700,
            color: COLORS.text,
            textTransform: 'lowercase',
          }}
        >
          block playground
        </h1>
        <button
          type="button"
          data-testid="playground-reset"
          onClick={handleReset}
          style={{
            ...secondaryButtonStyle(false),
            fontSize: '0.875rem',
            padding: '8px 12px',
          }}
        >
          reset
        </button>
      </div>

      <div
        role="tablist"
        aria-label="playground fixtures"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '8px',
          width: '100%',
        }}
      >
        {PLAYGROUND_FIXTURES.map((fixture) => {
          const isActive = !isAudioFixture && fixture.id === activeFixture?.id;
          return (
            <button
              key={fixture.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              data-testid={`playground-tab-${fixture.id}`}
              onClick={() => handleSelectFixture(fixture.id)}
              style={{
                ...secondaryButtonStyle(isActive),
                fontSize: '0.8125rem',
                padding: '8px 10px',
              }}
            >
              {fixture.label}
            </button>
          );
        })}
        <button
          type="button"
          role="tab"
          aria-selected={isAudioFixture}
          data-testid="playground-tab-audio-engine"
          onClick={() => handleSelectFixture('audio-engine')}
          style={{
            ...secondaryButtonStyle(isAudioFixture),
            fontSize: '0.8125rem',
            padding: '8px 10px',
          }}
        >
          audio engine
        </button>
      </div>

      <div
        style={{
          padding: '10px 12px',
          borderRadius: '10px',
          backgroundColor: COLORS.surface,
          border: `1px solid ${COLORS.border}`,
          display: 'flex',
          flexDirection: 'column',
          gap: '4px',
        }}
      >
        <span
          style={{
            fontSize: '0.75rem',
            color: COLORS.textDim,
            fontWeight: 600,
            textTransform: 'lowercase',
          }}
        >
          last result
        </span>
        <pre
          data-testid="playground-last-result"
          style={{
            margin: 0,
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            fontSize: '0.75rem',
            color: lastResult ? (lastResult.passed ? COLORS.good : COLORS.warn) : COLORS.textMuted,
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
          }}
        >
          {lastResult ? JSON.stringify(lastResult, null, 2) : 'none yet'}
        </pre>
      </div>

      {isAudioFixture ? (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            flex: 1,
            padding: '12px',
            borderRadius: '14px',
            backgroundColor: COLORS.bg,
            border: `1px solid ${COLORS.borderSubtle}`,
            boxSizing: 'border-box',
          }}
        >
          <AudioEngineFixture key={`audio-engine-${resetCount}`} />
        </div>
      ) : activeFixture ? (
        <div
          style={
            activeFixture.step.blockType === 'piano_keyboard'
              ? {
                  display: 'flex',
                  flexDirection: 'column',
                  flex: 1,
                  minHeight: '360px',
                  minWidth: 0,
                  marginInline: '-8px',
                  width: 'calc(100% + 16px)',
                  maxWidth: 'none',
                  padding: '12px 8px',
                  borderRadius: '0',
                  backgroundColor: COLORS.bg,
                  borderTop: `1px solid ${COLORS.borderSubtle}`,
                  borderBottom: `1px solid ${COLORS.borderSubtle}`,
                  borderInline: 0,
                  boxSizing: 'border-box',
                  overflowX: 'visible',
                }
              : {
                  display: 'flex',
                  flexDirection: 'column',
                  flex: 1,
                  minHeight: '360px',
                  minWidth: 0,
                  maxWidth: '100%',
                  padding: '12px',
                  borderRadius: '14px',
                  backgroundColor: COLORS.bg,
                  border: `1px solid ${COLORS.borderSubtle}`,
                  boxSizing: 'border-box',
                  overflowX: 'hidden',
                }
          }
        >
          <BlockRenderer
            key={`${activeFixture.id}-${resetCount}`}
            step={activeFixture.step}
            onComplete={(result) => setLastResult(result)}
            playAudio={effectivePlay}
            stopAudio={effectiveStop}
          />
        </div>
      ) : null}
    </div>
  );
}
