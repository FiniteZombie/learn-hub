import type React from 'react';
import type { BlockResult, CompiledStep, PatternAudioSpec, Step } from '../contract/index.ts';
import { playPatternFallback, stopPatternFallback } from './audioFallback.ts';
import { AudioAbCompareBlock } from './audio_ab_compare/AudioAbCompareBlock.tsx';
import { MarkdownCalloutBlock } from './markdown_callout/MarkdownCalloutBlock.tsx';
import { MultipleChoiceBlock } from './multiple_choice/MultipleChoiceBlock.tsx';

export interface BlockRendererProps {
  step: Step | CompiledStep;
  onComplete: (result: BlockResult) => void;
  playAudio?: (spec: PatternAudioSpec) => void | Promise<void>;
  stopAudio?: () => void;
}

export function BlockRenderer({
  step,
  onComplete,
  playAudio,
  stopAudio,
}: BlockRendererProps): React.JSX.Element {
  const effectivePlay = playAudio ?? playPatternFallback;
  const effectiveStop = stopAudio ?? stopPatternFallback;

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
          playAudio={effectivePlay}
          stopAudio={effectiveStop}
        />
      );
  }
}
