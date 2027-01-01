import { useRef, useState } from 'react';
import type { AudioSpec, BlockResult, MultipleChoiceStep } from '../../contract/index.ts';
import { HintsPanel } from '../HintsPanel.tsx';
import { KeyboardPreview } from '../KeyboardPreview.tsx';
import { PatternPreview } from '../PatternPreview.tsx';
import {
  attemptsRemaining,
  createGradeState,
  isTerminalPhase,
  selectOption,
  shuffleOptionsList,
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

export interface MultipleChoiceBlockProps {
  step: MultipleChoiceStep;
  onComplete: (result: BlockResult) => void;
  onStepPassed?: () => void;
  playAudio?: (spec: AudioSpec) => void | Promise<void>;
  stopAudio?: () => void;
}

export function MultipleChoiceBlock({
  step,
  onComplete,
  onStepPassed,
  playAudio,
  stopAudio,
}: MultipleChoiceBlockProps) {
  const {
    prompt,
    audio,
    patternPreview,
    keyboardPreview,
    options,
    correctOptionId,
    explanation,
    shuffleOptions = true,
  } = step.props;

  // Shuffle once on mount so button positions stay fixed across retries and re-renders.
  const [orderedOptions] = useState(() =>
    shuffleOptions ? shuffleOptionsList(options) : [...options],
  );
  const [grade, setGrade] = useState(() => createGradeState<string>());
  const passedNotifiedRef = useRef(false);

  const terminal = isTerminalPhase(grade.phase);

  const handlePlayAudio = () => {
    if (!audio || !playAudio) return;
    void playAudio(audio);
  };

  const handlePrimaryAction = () => {
    if (terminal) {
      stopAudio?.();
      onComplete(toBlockResult(grade));
      return;
    }
    if (grade.selectedId === null) return;
    const chosenOption = options.find((opt) => opt.id === grade.selectedId);
    const next = submitChoice(grade, correctOptionId, chosenOption?.diagnosticTag);
    setGrade(next);
    if (!passedNotifiedRef.current && next.phase === 'passed') {
      passedNotifiedRef.current = true;
      onStepPassed?.();
    }
  };

  return (
    <section
      data-block-type="multiple_choice"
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

        {audio ? (
          <button
            type="button"
            data-testid="play-question-audio"
            onClick={handlePlayAudio}
            style={{
              ...secondaryButtonStyle(false),
              alignSelf: 'flex-start',
              borderColor: COLORS.good,
              color: COLORS.good,
            }}
          >
            <span aria-hidden="true">▶</span>
            <span>play clip</span>
          </button>
        ) : null}

        {patternPreview ? <PatternPreview pattern={patternPreview} /> : null}

        {keyboardPreview ? <KeyboardPreview preview={keyboardPreview} /> : null}

        <HintsPanel hints={step.hints} />

        <div
          role="radiogroup"
          aria-label="answer options"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
            width: '100%',
            paddingTop: '4px',
          }}
        >
          {orderedOptions.map((opt) => {
            const isSelected = grade.selectedId === opt.id;
            const isWrong = grade.wrongIds.includes(opt.id);
            const isCorrectReveal = terminal && opt.id === correctOptionId;

            let backgroundColor: string = COLORS.surface;
            let border = `1px solid ${COLORS.border}`;
            let indicator = '○';
            let indicatorColor: string = COLORS.textDim;
            let statusLabel: string | null = null;

            if (isCorrectReveal) {
              backgroundColor = COLORS.goodBg;
              border = `2px solid ${COLORS.good}`;
              indicator = '✓';
              indicatorColor = COLORS.good;
              statusLabel = grade.phase === 'revealed' ? 'answer' : 'correct';
            } else if (isWrong && (terminal || !isSelected)) {
              backgroundColor = COLORS.badBg;
              border = `2px dashed ${COLORS.bad}`;
              indicator = '×';
              indicatorColor = COLORS.bad;
            } else if (isSelected) {
              backgroundColor = COLORS.goodBg;
              border = `2px solid ${COLORS.good}`;
              indicator = '●';
              indicatorColor = COLORS.good;
            }

            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                disabled={terminal}
                data-option-id={opt.id}
                data-testid={`mc-option-${opt.id}`}
                onClick={() => setGrade((prev) => selectOption(prev, opt.id))}
                style={{
                  ...TOUCH_BASE_STYLE,
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  padding: '12px 14px',
                  borderRadius: '12px',
                  border,
                  backgroundColor,
                  color: COLORS.text,
                  fontSize: '0.9375rem',
                  fontWeight: 600,
                  textAlign: 'left',
                  cursor: terminal ? 'default' : 'pointer',
                  wordBreak: 'break-word',
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                  <span
                    aria-hidden="true"
                    style={{
                      color: indicatorColor,
                      fontWeight: 700,
                      fontSize: '1.05rem',
                      lineHeight: 1,
                      width: '18px',
                      textAlign: 'center',
                      flexShrink: 0,
                    }}
                  >
                    {indicator}
                  </span>
                  <span>{opt.label}</span>
                </span>
                {statusLabel ? (
                  <span
                    style={{
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      color: COLORS.good,
                      textTransform: 'lowercase',
                      flexShrink: 0,
                    }}
                  >
                    {statusLabel}
                  </span>
                ) : null}
              </button>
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
