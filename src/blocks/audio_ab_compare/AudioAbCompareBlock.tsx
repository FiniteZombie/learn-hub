import { useRef, useState } from 'react';
import type { AudioAbCompareStep, BlockResult, PatternAudioSpec } from '../../contract/index.ts';
import { HintsPanel } from '../HintsPanel.tsx';
import {
  attemptsRemaining,
  computeAbDiagnosticTag,
  createGradeState,
  isTerminalPhase,
  selectOption,
  submitChoice,
  toBlockResult,
} from '../grading.ts';
import {
  BLOCK_FOOTER_STYLE,
  BLOCK_SHELL_STYLE,
  BLOCK_TOP_AREA_STYLE,
  COLORS,
  TOUCH_BASE_STYLE,
  primaryButtonStyle,
  secondaryButtonStyle,
} from '../theme.ts';

export interface AudioAbCompareBlockProps {
  step: AudioAbCompareStep;
  onComplete: (result: BlockResult) => void;
  onStepPassed?: () => void;
  playAudio?: (spec: PatternAudioSpec) => void | Promise<void>;
  stopAudio?: () => void;
}

type ClipChoice = 'A' | 'B';

export function AudioAbCompareBlock({
  step,
  onComplete,
  onStepPassed,
  playAudio,
  stopAudio,
}: AudioAbCompareBlockProps) {
  const { prompt, clipA, clipB, correctChoice, explanation, focusTag } = step.props;
  const [grade, setGrade] = useState(() => createGradeState<ClipChoice>());
  const passedNotifiedRef = useRef(false);
  const terminal = isTerminalPhase(grade.phase);

  const clips: ReadonlyArray<{ choice: ClipChoice; clip: typeof clipA; testSuffix: 'a' | 'b' }> = [
    { choice: 'A', clip: clipA, testSuffix: 'a' },
    { choice: 'B', clip: clipB, testSuffix: 'b' },
  ];

  const handlePlay = (audio: PatternAudioSpec) => {
    if (!playAudio) return;
    void playAudio(audio);
  };

  const handlePrimaryAction = () => {
    if (terminal) {
      stopAudio?.();
      onComplete(toBlockResult(grade));
      return;
    }
    if (grade.selectedId === null) return;
    const diagnosticTag = computeAbDiagnosticTag(focusTag);
    const next = submitChoice(grade, correctChoice, diagnosticTag);
    setGrade(next);
    if (!passedNotifiedRef.current && next.phase === 'passed') {
      passedNotifiedRef.current = true;
      onStepPassed?.();
    }
  };

  return (
    <section
      data-block-type="audio_ab_compare"
      onContextMenu={(e) => e.preventDefault()}
      style={BLOCK_SHELL_STYLE}
    >
      <div style={BLOCK_TOP_AREA_STYLE}>
        <h2
          style={{
            margin: 0,
            fontSize: '1.125rem',
            fontWeight: 700,
            color: COLORS.text,
            lineHeight: 1.35,
            wordBreak: 'break-word',
          }}
        >
          {prompt}
        </h2>

        <HintsPanel hints={step.hints} />

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: '10px',
            width: '100%',
            paddingTop: '4px',
          }}
        >
          {clips.map(({ choice, clip, testSuffix }) => {
            const labelLower = clip.label.toLowerCase();
            const isSelected = grade.selectedId === choice;
            const isWrong = grade.wrongIds.includes(choice);
            const isCorrectReveal = terminal && choice === correctChoice;

            let cardBg: string = COLORS.surface;
            let cardBorder = `1px solid ${COLORS.border}`;
            let indicator = '○';
            let indicatorColor: string = COLORS.textDim;
            let badgeText: string | null = null;

            if (isCorrectReveal) {
              cardBg = COLORS.goodBg;
              cardBorder = `2px solid ${COLORS.good}`;
              indicator = '✓';
              indicatorColor = COLORS.good;
              badgeText = grade.phase === 'revealed' ? '✓ answer' : '✓ correct';
            } else if (isWrong && (terminal || !isSelected)) {
              cardBg = COLORS.badBg;
              cardBorder = `2px dashed ${COLORS.bad}`;
              indicator = '×';
              indicatorColor = COLORS.bad;
            } else if (isSelected) {
              cardBg = COLORS.goodBg;
              cardBorder = `2px solid ${COLORS.good}`;
              indicator = '●';
              indicatorColor = COLORS.good;
            }

            return (
              <div
                key={choice}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                  padding: '12px',
                  borderRadius: '14px',
                  backgroundColor: cardBg,
                  border: cardBorder,
                  minWidth: 0,
                  boxSizing: 'border-box',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '6px',
                  }}
                >
                  <span
                    style={{
                      fontSize: '0.875rem',
                      fontWeight: 700,
                      color: COLORS.text,
                      textTransform: 'lowercase',
                    }}
                  >
                    {labelLower}
                  </span>
                  {badgeText ? (
                    <span
                      style={{
                        fontSize: '0.6875rem',
                        fontWeight: 700,
                        color: COLORS.good,
                        textTransform: 'lowercase',
                      }}
                    >
                      {badgeText}
                    </span>
                  ) : null}
                </div>

                <button
                  type="button"
                  data-testid={`play-clip-${testSuffix}`}
                  onClick={() => handlePlay(clip.audio)}
                  style={{
                    ...secondaryButtonStyle(false),
                    width: '100%',
                    borderColor: COLORS.good,
                    color: COLORS.good,
                    fontSize: '0.875rem',
                    padding: '10px 8px',
                  }}
                >
                  <span aria-hidden="true">▶</span>
                  <span>{`play ${labelLower}`}</span>
                </button>

                <button
                  type="button"
                  data-testid={`choose-clip-${testSuffix}`}
                  data-choice={choice}
                  aria-pressed={isSelected}
                  disabled={terminal}
                  onClick={() => setGrade((prev) => selectOption(prev, choice))}
                  style={{
                    ...TOUCH_BASE_STYLE,
                    width: '100%',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    padding: '10px 8px',
                    borderRadius: '10px',
                    border: cardBorder,
                    backgroundColor: isSelected || isCorrectReveal ? COLORS.goodStrong : COLORS.surfaceElevated,
                    color: isSelected || isCorrectReveal ? COLORS.goodInk : COLORS.text,
                    fontSize: '0.875rem',
                    fontWeight: 700,
                    cursor: terminal ? 'default' : 'pointer',
                    textTransform: 'lowercase',
                  }}
                >
                  <span aria-hidden="true" style={{ color: isSelected || isCorrectReveal ? COLORS.goodInk : indicatorColor }}>
                    {indicator}
                  </span>
                  <span>{`choose ${labelLower}`}</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div style={BLOCK_FOOTER_STYLE}>
        {grade.phase === 'retry' ? (
          <div
            role="status"
            data-testid="feedback-banner"
            style={{
              padding: '10px 12px',
              borderRadius: '10px',
              backgroundColor: COLORS.badBg,
              border: `1.5px dashed ${COLORS.bad}`,
              color: COLORS.bad,
              fontSize: '0.9375rem',
              fontWeight: 700,
              textTransform: 'lowercase',
            }}
          >
            × try again ({attemptsRemaining(grade)} left)
          </div>
        ) : null}

        {grade.phase === 'passed' ? (
          <div
            role="status"
            data-testid="feedback-banner"
            style={{
              padding: '12px',
              borderRadius: '10px',
              backgroundColor: COLORS.goodBg,
              border: `1.5px solid ${COLORS.good}`,
              color: COLORS.text,
              display: 'flex',
              flexDirection: 'column',
              gap: '4px',
            }}
          >
            <strong style={{ color: COLORS.good, fontSize: '0.9375rem', textTransform: 'lowercase' }}>
              ✓ correct
            </strong>
            <span style={{ fontSize: '0.875rem', color: COLORS.textMuted, lineHeight: 1.45 }}>
              {explanation}
            </span>
          </div>
        ) : null}

        {grade.phase === 'revealed' ? (
          <div
            role="status"
            data-testid="feedback-banner"
            style={{
              padding: '12px',
              borderRadius: '10px',
              backgroundColor: COLORS.warnBg,
              border: `1.5px solid ${COLORS.warn}`,
              color: COLORS.text,
              display: 'flex',
              flexDirection: 'column',
              gap: '4px',
            }}
          >
            <strong style={{ color: COLORS.warn, fontSize: '0.9375rem', textTransform: 'lowercase' }}>
              ! answer revealed
            </strong>
            <span style={{ fontSize: '0.875rem', color: COLORS.textMuted, lineHeight: 1.45 }}>
              {explanation}
            </span>
          </div>
        ) : null}

        <button
          type="button"
          data-testid="block-primary-cta"
          disabled={!terminal && grade.selectedId === null}
          onClick={handlePrimaryAction}
          style={primaryButtonStyle(
            grade.phase === 'revealed' ? 'warn' : 'good',
            !terminal && grade.selectedId === null,
          )}
        >
          {terminal ? 'continue' : 'check'}
        </button>
      </div>
    </section>
  );
}
