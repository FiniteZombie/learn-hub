import type { DrumPattern } from '../contract/index.ts';
import { TRACK_SHORT_LABELS, getVelocityVisualMeta, parsePatternTracks } from './patternModel.ts';
import { COLORS } from './theme.ts';

export interface PatternPreviewProps {
  pattern: DrumPattern;
}

const BEAT_INDICES = [0, 1, 2, 3] as const;
const SUB_INDICES = [0, 1, 2, 3] as const;

export function PatternPreview({ pattern }: PatternPreviewProps) {
  const rows = parsePatternTracks(pattern);

  return (
    <div
      data-testid="pattern-preview"
      role="img"
      aria-label="read-only 16-step drum pattern"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        padding: '12px',
        borderRadius: '12px',
        backgroundColor: COLORS.surface,
        border: `1px solid ${COLORS.border}`,
        width: '100%',
        maxWidth: '100%',
        boxSizing: 'border-box',
        overflowX: 'hidden',
      }}
    >
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '42px minmax(0, 1fr)',
          gap: '6px',
          alignItems: 'center',
        }}
      >
        <span style={{ fontSize: '0.6875rem', color: COLORS.textDim, textTransform: 'lowercase' }}>
          beat
        </span>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            gap: '4px',
          }}
        >
          {BEAT_INDICES.map((beat) => (
            <span
              key={beat}
              style={{
                fontSize: '0.6875rem',
                fontWeight: 700,
                color: COLORS.textDim,
                textAlign: 'left',
                paddingLeft: '2px',
              }}
            >
              {beat + 1}
            </span>
          ))}
        </div>
      </div>

      {rows.map((row) => (
        <div
          key={row.track}
          style={{
            display: 'grid',
            gridTemplateColumns: '42px minmax(0, 1fr)',
            gap: '6px',
            alignItems: 'center',
            minWidth: 0,
          }}
        >
          <span
            style={{
              fontSize: '0.75rem',
              fontWeight: 600,
              color: COLORS.textMuted,
              textTransform: 'lowercase',
              whiteSpace: 'nowrap',
            }}
          >
            {TRACK_SHORT_LABELS[row.track]}
          </span>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
              gap: '4px',
              minWidth: 0,
            }}
          >
            {BEAT_INDICES.map((beat) => (
              <div
                key={beat}
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                  alignItems: 'center',
                  justifyItems: 'center',
                  height: '22px',
                  borderRadius: '4px',
                  backgroundColor: beat % 2 === 0 ? 'rgba(15, 23, 42, 0.7)' : 'rgba(15, 23, 42, 0.4)',
                  border: `1px solid ${COLORS.borderSubtle}`,
                  minWidth: 0,
                }}
              >
                {SUB_INDICES.map((sub) => {
                  const stepIdx = beat * 4 + sub;
                  const token = row.steps[stepIdx] ?? '.';
                  const visual = getVelocityVisualMeta(token);
                  return (
                    <span
                      key={sub}
                      title={`${row.track} step ${stepIdx + 1}: ${visual.label}`}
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
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      ))}

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '10px',
          paddingTop: '4px',
          borderTop: `1px solid ${COLORS.borderSubtle}`,
          fontSize: '0.6875rem',
          color: COLORS.textDim,
          textTransform: 'lowercase',
        }}
      >
        <LegendItem token="X" text="accent" />
        <LegendItem token="x" text="hit" />
        <LegendItem token="g" text="ghost" />
        <LegendItem token="." text="rest" />
      </div>
    </div>
  );
}

function LegendItem({ token, text }: { token: 'X' | 'x' | 'g' | '.'; text: string }) {
  const visual = getVelocityVisualMeta(token);
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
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
      <span>{text}</span>
    </span>
  );
}
