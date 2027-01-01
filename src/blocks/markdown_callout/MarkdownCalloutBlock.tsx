import type { AudioSpec, BlockResult, MarkdownCalloutStep } from '../../contract/index.ts';
import { KeyboardPreview } from '../KeyboardPreview.tsx';
import {
  BLOCK_FOOTER_STYLE,
  BLOCK_SHELL_STYLE,
  BLOCK_TOP_AREA_STYLE,
  COLORS,
  primaryButtonStyle,
  secondaryButtonStyle,
} from '../theme.ts';
import { parseMarkdownBlocks } from './markdown.ts';
import type { MarkdownInlineNode } from './markdown.ts';

export interface MarkdownCalloutBlockProps {
  step: MarkdownCalloutStep;
  onComplete: (result: BlockResult) => void;
  playAudio?: (spec: AudioSpec) => void | Promise<void>;
  stopAudio?: () => void;
}

function renderInline(nodes: MarkdownInlineNode[]) {
  return nodes.map((node, index) => {
    switch (node.type) {
      case 'bold':
        return (
          <strong key={index} style={{ fontWeight: 700, color: COLORS.text }}>
            {node.value}
          </strong>
        );
      case 'italic':
        return (
          <em key={index} style={{ fontStyle: 'italic', color: COLORS.text }}>
            {node.value}
          </em>
        );
      case 'code':
        return (
          <code
            key={index}
            style={{
              padding: '1px 5px',
              borderRadius: '4px',
              backgroundColor: COLORS.bg,
              border: `1px solid ${COLORS.border}`,
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              fontSize: '0.875em',
              color: COLORS.good,
            }}
          >
            {node.value}
          </code>
        );
      case 'text':
        return <span key={index}>{node.value}</span>;
    }
  });
}

export function MarkdownCalloutBlock({
  step,
  onComplete,
  playAudio,
  stopAudio,
}: MarkdownCalloutBlockProps) {
  const {
    title,
    body,
    emphasis = 'neutral',
    audioPreview,
    keyboardPreview,
    ctaLabel = 'continue',
  } = step.props;
  const blocks = parseMarkdownBlocks(body);

  const cardStyle =
    emphasis === 'tip'
      ? {
          backgroundColor: COLORS.goodBg,
          borderColor: COLORS.good,
          badgeText: 'i tip',
          badgeColor: COLORS.good,
          badgeBorder: COLORS.good,
        }
      : emphasis === 'warning'
        ? {
            backgroundColor: COLORS.warnBg,
            borderColor: COLORS.warn,
            badgeText: '! warning',
            badgeColor: COLORS.warn,
            badgeBorder: COLORS.warn,
          }
        : {
            backgroundColor: COLORS.surface,
            borderColor: COLORS.border,
            badgeText: null,
            badgeColor: COLORS.textDim,
            badgeBorder: COLORS.border,
          };

  const handlePlayPreview = () => {
    if (!audioPreview || !playAudio) return;
    void playAudio(audioPreview);
  };

  const handleContinue = () => {
    stopAudio?.();
    onComplete({ passed: true, attempts: 0 });
  };

  return (
    <section
      data-block-type="markdown_callout"
      onContextMenu={(e) => e.preventDefault()}
      style={BLOCK_SHELL_STYLE}
    >
      <div style={BLOCK_TOP_AREA_STYLE}>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
            padding: '16px',
            borderRadius: '14px',
            backgroundColor: cardStyle.backgroundColor,
            border: `2px solid ${cardStyle.borderColor}`,
            borderLeftWidth: emphasis === 'neutral' ? '2px' : '6px',
            boxSizing: 'border-box',
          }}
        >
          {cardStyle.badgeText ? (
            <span
              data-testid={`callout-badge-${emphasis}`}
              style={{
                alignSelf: 'flex-start',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '3px 8px',
                borderRadius: '9999px',
                border: `1px solid ${cardStyle.badgeBorder}`,
                color: cardStyle.badgeColor,
                fontSize: '0.75rem',
                fontWeight: 700,
                textTransform: 'lowercase',
              }}
            >
              {cardStyle.badgeText}
            </span>
          ) : null}

          {title ? (
            <h2
              style={{
                margin: 0,
                fontSize: '1.25rem',
                fontWeight: 700,
                color: COLORS.text,
                textTransform: 'lowercase',
                lineHeight: 1.25,
              }}
            >
              {title.toLowerCase()}
            </h2>
          ) : null}

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
              color: COLORS.textMuted,
              fontSize: '1rem',
              lineHeight: 1.55,
              wordBreak: 'break-word',
            }}
          >
            {blocks.map((block, index) => {
              if (block.type === 'list') {
                return (
                  <ul
                    key={index}
                    style={{
                      margin: 0,
                      paddingLeft: '20px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px',
                    }}
                  >
                    {block.items.map((item, itemIdx) => (
                      <li key={itemIdx}>{renderInline(item)}</li>
                    ))}
                  </ul>
                );
              }
              return (
                <p key={index} style={{ margin: 0 }}>
                  {renderInline(block.children)}
                </p>
              );
            })}
          </div>
        </div>

        {keyboardPreview ? <KeyboardPreview preview={keyboardPreview} /> : null}

        {audioPreview ? (
          <button
            type="button"
            data-testid="play-audio-preview"
            onClick={handlePlayPreview}
            style={{
              ...secondaryButtonStyle(false),
              alignSelf: 'flex-start',
              borderColor: COLORS.good,
              color: COLORS.good,
            }}
          >
            <span aria-hidden="true">▶</span>
            <span>play preview</span>
          </button>
        ) : null}
      </div>

      <div style={BLOCK_FOOTER_STYLE}>
        <button
          type="button"
          data-testid="block-primary-cta"
          onClick={handleContinue}
          style={primaryButtonStyle(emphasis === 'warning' ? 'warn' : 'good', false)}
        >
          {ctaLabel.toLowerCase()}
        </button>
      </div>
    </section>
  );
}
