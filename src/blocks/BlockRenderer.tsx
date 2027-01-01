import type React from 'react';
import { playPatternAudio, stopPatternAudio } from '../audio/index.ts';
import type { AudioSpec, BlockResult, CompiledStep, Step } from '../contract/index.ts';
import { AudioAbCompareBlock } from './audio_ab_compare/AudioAbCompareBlock.tsx';
import { FeelMatcherBlock } from './feel_matcher/FeelMatcherBlock.tsx';
import { MarkdownCalloutBlock } from './markdown_callout/MarkdownCalloutBlock.tsx';
import { MultipleChoiceBlock } from './multiple_choice/MultipleChoiceBlock.tsx';
import { PianoKeyboardBlock } from './piano_keyboard/PianoKeyboardBlock.tsx';
import { StepSequencer16Block } from './step_sequencer_16/StepSequencer16Block.tsx';

export interface BlockRendererProps {
  step: Step | CompiledStep;
  onComplete: (result: BlockResult) => void;
  onStepPassed?: () => void;
  playAudio?: (spec: AudioSpec) => void | Promise<void>;
  stopAudio?: () => void;
}

export function BlockRenderer({
  step,
  onComplete,
  onStepPassed,
  playAudio,
  stopAudio,
}: BlockRendererProps): React.JSX.Element {
  const effectivePlay = playAudio ?? playPatternAudio;
  const effectiveStop = stopAudio ?? stopPatternAudio;

  // Key by step.id so internal selection/attempt state resets cleanly between steps.
  switch (step.blockType) {
    case 'markdown_callout':
      return (
        <MarkdownCalloutBlock
          key={step.id}
          step={step}
          onComplete={onComplete}
          playAudio={effectivePlay}
          stopAudio={effectiveStop}
        />
      );
    case 'multiple_choice':
      return (
        <MultipleChoiceBlock
          key={step.id}
          step={step}
          onComplete={onComplete}
          onStepPassed={onStepPassed}
          playAudio={effectivePlay}
          stopAudio={effectiveStop}
        />
      );
    case 'audio_ab_compare':
      return (
        <AudioAbCompareBlock
          key={step.id}
          step={step}
          onComplete={onComplete}
          onStepPassed={onStepPassed}
          playAudio={effectivePlay}
          stopAudio={effectiveStop}
        />
      );
    case 'step_sequencer_16':
      return (
        <StepSequencer16Block
          key={step.id}
          step={step}
          onComplete={onComplete}
          onStepPassed={onStepPassed}
        />
      );
    case 'feel_matcher':
      return (
        <FeelMatcherBlock
          key={step.id}
          step={step}
          onComplete={onComplete}
          onStepPassed={onStepPassed}
        />
      );
    case 'piano_keyboard':
      return (
        <PianoKeyboardBlock
          key={step.id}
          step={step}
          onComplete={onComplete}
          onStepPassed={onStepPassed}
        />
      );
  }
}
