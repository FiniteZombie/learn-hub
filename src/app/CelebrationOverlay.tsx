import type React from 'react';
import type { FanfareKind } from '../audio/index.ts';

export const CELEBRATION_DURATION_MS: Readonly<Record<FanfareKind, number>> = {
  step: 650,
  lesson: 1800,
};

type NeonVar =
  | 'var(--neon-cyan)'
  | 'var(--neon-blue)'
  | 'var(--neon-magenta)'
  | 'var(--neon-amber)'
  | 'var(--neon-violet)';

type ConfettiShape = 'rect' | 'diamond' | 'bar' | 'dot';

interface ConfettiPiece {
  id: number;
  leftPct: number;
  topPct: number;
  driftX: number;
  travelY: number;
  rotateDeg: number;
  delayMs: number;
  durationMs: number;
  color: NeonVar;
  shape: ConfettiShape;
}

const NEON_COLORS: readonly NeonVar[] = [
  'var(--neon-cyan)',
  'var(--neon-blue)',
  'var(--neon-magenta)',
  'var(--neon-amber)',
  'var(--neon-violet)',
];

const SHAPES: readonly ConfettiShape[] = ['rect', 'diamond', 'bar', 'dot'];

function buildConfettiPieces(kind: FanfareKind): ConfettiPiece[] {
  const count = kind === 'step' ? 14 : 34;
  const pieces: ConfettiPiece[] = [];
  for (let i = 0; i < count; i += 1) {
    const color = NEON_COLORS[i % NEON_COLORS.length] ?? 'var(--neon-cyan)';
    const shape = SHAPES[i % SHAPES.length] ?? 'rect';
    if (kind === 'step') {
      const spread = (i - (count - 1) / 2) / Math.max(1, count - 1);
      pieces.push({
        id: i,
        leftPct: 50 + spread * 42,
        topPct: 68 - (i % 3) * 4,
        driftX: Math.round(spread * 180 + ((i * 29) % 32) - 16),
        travelY: -(120 + ((i * 47) % 130)),
        rotateDeg: (i % 2 === 0 ? 1 : -1) * (180 + ((i * 53) % 200)),
        delayMs: (i % 4) * 28,
        durationMs: 490 + ((i * 31) % 110),
        color,
        shape,
      });
    } else {
      const leftPct = 4 + ((i * 37) % 92);
      pieces.push({
        id: i,
        leftPct,
        topPct: -6 - (i % 5) * 4,
        driftX: (((i * 23) % 96) - 48) * (i % 2 === 0 ? 1 : -1),
        travelY: 620 + ((i * 71) % 260),
        rotateDeg: (i % 2 === 0 ? 1 : -1) * (240 + ((i * 61) % 320)),
        delayMs: (i % 9) * 70,
        durationMs: 1120 + ((i * 43) % 420),
        color,
        shape,
      });
    }
  }
  return pieces;
}

const STEP_PIECES = buildConfettiPieces('step');
const LESSON_PIECES = buildConfettiPieces('lesson');

export interface CelebrationOverlayProps {
  kind: FanfareKind;
}

export function CelebrationOverlay({ kind }: CelebrationOverlayProps): React.JSX.Element {
  const pieces = kind === 'step' ? STEP_PIECES : LESSON_PIECES;

  return (
    <div
      className={`celebration-overlay celebration-overlay-${kind}`}
      data-testid="celebration-overlay"
      data-celebration-kind={kind}
      aria-hidden="true"
    >
      <div className="celebration-glow" />

      {kind === 'step' ? (
        <div className="celebration-pulse" />
      ) : (
        <div className="celebration-beams">
          <div className="celebration-beam celebration-beam-1" />
          <div className="celebration-beam celebration-beam-2" />
          <div className="celebration-beam celebration-beam-3" />
          <div className="celebration-beam celebration-beam-4" />
        </div>
      )}

      <div className="celebration-confetti">
        {pieces.map((piece) => {
          const style = {
            left: `${piece.leftPct}%`,
            top: `${piece.topPct}%`,
            '--piece-color': piece.color,
            '--piece-dx': `${piece.driftX}px`,
            '--piece-dy': `${piece.travelY}px`,
            '--piece-rot': `${piece.rotateDeg}deg`,
            '--piece-delay': `${piece.delayMs}ms`,
            '--piece-dur': `${piece.durationMs}ms`,
          } as React.CSSProperties;
          return (
            <span
              key={piece.id}
              className={`celebration-piece celebration-piece-${piece.shape}`}
              style={style}
            />
          );
        })}
      </div>
    </div>
  );
}
