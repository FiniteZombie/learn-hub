import type { ReactElement } from 'react';
import type { CityThemeId } from '../contract/index.ts';
import type {
  MapArrivalPlatform,
  MapEdge,
  MapSectorHeader,
  MapSubBlock,
  MapTowerNode,
  MapTowerState,
  MapUpcomingSector,
} from '../engine/index.ts';

function truncateText(text: string, maxChars: number): string {
  const lower = text.toLowerCase();
  if (lower.length <= maxChars) {
    return lower;
  }
  return `${lower.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
}

function formatSectorCode(num: number): string {
  return String(num).padStart(2, '0');
}

function roofPoints(l: number, t: number, w: number, h: number, c: number): string {
  return [
    `${l + c},${t}`,
    `${l + w - c},${t}`,
    `${l + w},${t + c}`,
    `${l + w},${t + h - c}`,
    `${l + w - c},${t + h}`,
    `${l + c},${t + h}`,
    `${l},${t + h - c}`,
    `${l},${t + c}`,
  ].join(' ');
}

function octPath(l: number, t: number, w: number, h: number, c: number): string {
  return `M ${l + c} ${t} L ${l + w - c} ${t} L ${l + w} ${t + c} L ${l + w} ${t + h - c} L ${l + w - c} ${t + h} L ${l + c} ${t + h} L ${l} ${t + h - c} L ${l} ${t + c} Z`;
}

function pillPath(l: number, t: number, w: number, h: number, r: number): string {
  const rad = Math.min(r, h * 0.48, w * 0.36);
  return `M ${l + rad} ${t} L ${l + w - rad} ${t} A ${rad} ${rad} 0 0 1 ${l + w} ${t + rad} L ${l + w} ${t + h - rad} A ${rad} ${rad} 0 0 1 ${l + w - rad} ${t + h} L ${l + rad} ${t + h} A ${rad} ${rad} 0 0 1 ${l} ${t + h - rad} L ${l} ${t + rad} A ${rad} ${rad} 0 0 1 ${l + rad} ${t} Z`;
}

function canopyDeckPath(l: number, t: number, w: number, h: number, c: number): string {
  const cut = Math.min(c, h * 0.36);
  return `M ${l + cut} ${t} L ${l + w - cut} ${t} Q ${l + w} ${t} ${l + w} ${t + cut} L ${l + w} ${t + h - cut} Q ${l + w} ${t + h} ${l + w - cut} ${t + h} L ${l + cut} ${t + h} Q ${l} ${t + h} ${l} ${t + h - cut} L ${l} ${t + cut} Q ${l} ${t} ${l + cut} ${t} Z`;
}

function pagodaRoofPath(l: number, t: number, w: number, h: number, flare: number): string {
  const cx = l + w / 2;
  const f = flare;
  return [
    `M ${l - f} ${t + f * 0.45}`,
    `Q ${cx} ${t - f * 0.55} ${l + w + f} ${t + f * 0.45}`,
    `Q ${l + w - f * 0.15} ${t + h * 0.5} ${l + w + f} ${t + h - f * 0.35}`,
    `Q ${cx} ${t + h + f * 0.45} ${l - f} ${t + h - f * 0.35}`,
    `Q ${l + f * 0.15} ${t + h * 0.5} ${l - f} ${t + f * 0.45} Z`,
  ].join(' ');
}

function vinylDeckPath(l: number, t: number, w: number, h: number, r: number): string {
  const rad = Math.min(r, h * 0.42);
  const bulge = Math.min(6, w * 0.045);
  const midY = t + h / 2;
  return `M ${l + rad} ${t} L ${l + w - rad} ${t} Q ${l + w + bulge} ${midY} ${l + w - rad} ${t + h} L ${l + rad} ${t + h} Q ${l - bulge} ${midY} ${l + rad} ${t} Z`;
}

export function getCityRoofShapePath(
  themeId: CityThemeId,
  l: number,
  t: number,
  w: number,
  h: number,
  pad = 0,
): string {
  const L = l - pad;
  const T = t - pad;
  const W = w + pad * 2;
  const H = h + pad * 2;
  switch (themeId) {
    case 'circuitry':
      return octPath(L, T, W, H, Math.min(9 + pad * 0.4, H * 0.35));
    case 'jungle-canopy':
      return canopyDeckPath(L, T, W, H, Math.min(13 + pad * 0.5, H * 0.38));
    case 'neon-zen-creek':
      return pagodaRoofPath(L, T, W, H, Math.min(6.5, H * 0.18));
    case 'eurorack':
      return pillPath(L, T, W, H, 2);
    case 'vinyl-metro':
      return vinylDeckPath(L, T, W, H, Math.min(12, H * 0.32));
  }
}

export function getStateAccent(state: MapTowerState): string {
  switch (state) {
    case 'mastered':
    case 'solid':
    case 'due':
    case 'ready':
      return 'var(--good)';
    case 'consolidating':
    case 'relocked':
      return 'var(--warn)';
    case 'zeroHearts':
      return 'var(--bad)';
    case 'locked':
      return 'var(--border)';
  }
}

function getStateBorderStyle(state: MapTowerState): { width: number; dash?: string } {
  switch (state) {
    case 'mastered':
    case 'due':
    case 'ready':
      return { width: 2.2 };
    case 'solid':
      return { width: 1.5 };
    case 'consolidating':
    case 'relocked':
    case 'zeroHearts':
      return { width: 1.5, dash: '6 3' };
    case 'locked':
      return { width: 1.5, dash: '3 3' };
  }
}

function getTowerBadge(node: MapTowerNode, compact: boolean): string {
  switch (node.state) {
    case 'mastered':
      return '◆ 5/5';
    case 'solid':
      return `✓ ${node.box}/5`;
    case 'due':
      return '● due';
    case 'consolidating':
      return compact ? '◷ 4am' : '◷ box 1/5';
    case 'ready':
      return '▶ run';
    case 'zeroHearts':
      return '× 0♥';
    case 'locked':
      return '! locked';
    case 'relocked':
      return compact ? `! ${node.box}/5` : `! box ${node.box}/5`;
  }
}

function getTowerSubLabel(node: MapTowerNode): string {
  switch (node.state) {
    case 'mastered':
    case 'solid':
      return node.dueLabel ? `◷ ${node.dueLabel}` : `box ${node.box}/5`;
    case 'due':
      return '● due now';
    case 'consolidating':
      return node.dueLabel ? `◷ ${node.dueLabel}` : '◷ tomorrow 4:00 am';
    case 'ready':
      return `${node.estimatedMinutes} min`;
    case 'zeroHearts':
      return '0 hearts';
    case 'locked':
      return node.crossCoursePrereqs.some((p) => !p.met) ? 'line gate < box 2' : 'prereq needed';
    case 'relocked':
      return 'prereq < box 2';
  }
}

function edgeColor(status: MapEdge['status']): string {
  if (status === 'energized') return 'var(--good)';
  if (status === 'blocking') return 'var(--warn)';
  return 'var(--border)';
}

interface Pt {
  x: number;
  y: number;
}

function sampleCubic(
  p0: Pt,
  p1: Pt,
  p2: Pt,
  p3: Pt,
  t: number,
): { x: number; y: number; nx: number; ny: number } {
  const mt = 1 - t;
  const x = mt * mt * mt * p0.x + 3 * mt * mt * t * p1.x + 3 * mt * t * t * p2.x + t * t * t * p3.x;
  const y = mt * mt * mt * p0.y + 3 * mt * mt * t * p1.y + 3 * mt * t * t * p2.y + t * t * t * p3.y;
  const dx =
    3 * mt * mt * (p1.x - p0.x) + 6 * mt * t * (p2.x - p1.x) + 3 * t * t * (p3.x - p2.x);
  const dy =
    3 * mt * mt * (p1.y - p0.y) + 6 * mt * t * (p2.y - p1.y) + 3 * t * t * (p3.y - p2.y);
  const len = Math.hypot(dx, dy) || 1;
  return { x, y, nx: -dy / len, ny: dx / len };
}

function renderNeonRosette(
  x: number,
  y: number,
  angleDeg: number,
  len: number,
  fill: string,
  rimStroke: string,
): ReactElement {
  const w = len * 0.44;
  const petal = (rot: number, s: number, key: string) => {
    const L = len * s;
    const W = w * s;
    return (
      <g key={key} transform={`rotate(${rot})`}>
        <path
          d={`M 0 0 C ${(L * 0.34).toFixed(1)} ${(-W * 0.92).toFixed(1)} ${(L * 0.78).toFixed(1)} ${(-W * 0.62).toFixed(1)} ${L.toFixed(1)} ${(-W * 0.12).toFixed(1)} C ${(L * 0.72).toFixed(1)} ${(W * 0.48).toFixed(1)} ${(L * 0.3).toFixed(1)} ${(W * 0.56).toFixed(1)} 0 0 Z`}
          fill={fill}
          stroke={rimStroke}
          strokeWidth="1.35"
          strokeLinejoin="round"
        />
        <path
          d={`M 2 0 Q ${(L * 0.48).toFixed(1)} ${(-W * 0.16).toFixed(1)} ${(L * 0.8).toFixed(1)} ${(-W * 0.08).toFixed(1)}`}
          fill="none"
          stroke={rimStroke}
          strokeWidth="0.75"
          opacity="0.55"
          strokeLinecap="round"
        />
      </g>
    );
  };
  return (
    <g transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${angleDeg})`}>
      {petal(-28, 0.84, 'l')}
      {petal(26, 0.82, 'r')}
      {petal(0, 1.0, 'c')}
    </g>
  );
}

function renderDroopingPalmFan(
  x: number,
  y: number,
  dirX: number,
  len: number,
  fill: string,
  rimStroke: string,
): ReactElement {
  const frond = (dx: number, dy: number, droop: number, width: number, key: string) => {
    const ex = dx * dirX;
    const ey = dy;
    const cx1 = ex * 0.48;
    const cy1 = ey - droop;
    const cx2 = ex * 0.56;
    const cy2 = ey - droop + width;
    return (
      <g key={key}>
        <path
          d={`M 0 0 Q ${cx1.toFixed(1)} ${cy1.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)} Q ${cx2.toFixed(1)} ${cy2.toFixed(1)} 0 2.5 Z`}
          fill={fill}
          stroke={rimStroke}
          strokeWidth="0.95"
          strokeLinejoin="round"
        />
        <path
          d={`M 0 0 Q ${cx1.toFixed(1)} ${cy1.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`}
          fill="none"
          stroke={rimStroke}
          strokeWidth="1.2"
          strokeLinecap="round"
          opacity="0.85"
        />
      </g>
    );
  };
  return (
    <g transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`}>
      {frond(len * 0.92, -len * 0.44, len * 0.28, len * 0.22, 'a')}
      {frond(len * 1.04, -len * 0.08, len * 0.24, len * 0.24, 'b')}
      {frond(len * 0.88, len * 0.3, len * 0.18, len * 0.2, 'c')}
    </g>
  );
}

export function renderCityFloorDefs(
  themeId: CityThemeId,
  uid: string,
  isDark: boolean,
): ReactElement {
  const patA = `${uid}-pat-a`;
  const patB = `${uid}-pat-b`;
  const mistId = `${uid}-mist`;
  const softGlowId = `${uid}-soft-glow`;
  const neonBloomId = `${uid}-neon-bloom`;
  const beamReadyId = `${uid}-beam-ready`;
  const beamDueId = `${uid}-beam-due`;

  return (
    <defs>
      {themeId === 'circuitry' && (
        <>
          <pattern id={patA} width="64" height="32" patternUnits="userSpaceOnUse">
            <path d="M 0 16 L 32 0 L 64 16 L 32 32 Z" fill="none" stroke="var(--skin-line-a)" strokeWidth="1" />
          </pattern>
          <pattern id={patB} width="128" height="64" patternUnits="userSpaceOnUse">
            <path d="M 0 32 L 64 0 L 128 32 L 64 64 Z" fill="none" stroke="var(--skin-line-b)" strokeWidth="1.2" />
            <circle cx="64" cy="0" r="1.8" fill="var(--skin-line-b)" />
            <circle cx="0" cy="32" r="1.8" fill="var(--skin-line-b)" />
          </pattern>
        </>
      )}

      {themeId === 'jungle-canopy' && (
        <>
          <pattern id={patA} width="90" height="72" patternUnits="userSpaceOnUse">
            <line x1="0" y1="36" x2="90" y2="36" stroke="var(--skin-line-a)" strokeWidth="1" />
            <line x1="0" y1="72" x2="90" y2="0" stroke="var(--skin-line-b)" strokeWidth="0.95" />
          </pattern>
          <pattern id={patB} width="180" height="144" patternUnits="userSpaceOnUse">
            <line x1="90" y1="0" x2="90" y2="144" stroke="var(--skin-line-a)" strokeWidth="1.1" />
            <line x1="0" y1="0" x2="180" y2="144" stroke="var(--skin-line-b)" strokeWidth="0.9" opacity="0.82" />
            <circle cx="90" cy="72" r="1.4" fill="var(--skin-line-a)" />
          </pattern>
          <radialGradient id={mistId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--skin-accent)" stopOpacity={isDark ? '0.16' : '0.1'} />
            <stop offset="55%" stopColor="var(--skin-accent-2)" stopOpacity={isDark ? '0.09' : '0.05'} />
            <stop offset="100%" stopColor="var(--skin-floor-bg)" stopOpacity="0" />
          </radialGradient>
        </>
      )}

      {themeId === 'neon-zen-creek' && (
        <>
          <pattern id={patA} width="72" height="24" patternUnits="userSpaceOnUse">
            <path d="M 0 6 Q 18 0 36 6 T 72 6" fill="none" stroke="var(--skin-line-a)" strokeWidth="1" />
            <path d="M 0 18 Q 18 12 36 18 T 72 18" fill="none" stroke="var(--skin-line-b)" strokeWidth="1" />
          </pattern>
          <pattern id={patB} width="144" height="96" patternUnits="userSpaceOnUse">
            <circle cx="72" cy="48" r="20" fill="none" stroke="var(--skin-line-b)" strokeWidth="0.95" />
            <circle cx="72" cy="48" r="32" fill="none" stroke="var(--skin-line-a)" strokeWidth="0.85" strokeDasharray="8 6" />
          </pattern>
        </>
      )}

      {themeId === 'eurorack' && (
        <>
          <pattern id={patA} width="36" height="36" patternUnits="userSpaceOnUse">
            <path d="M 36 0 L 0 0 0 36" fill="none" stroke="var(--skin-line-a)" strokeWidth="0.9" />
            <line x1="18" y1="15" x2="18" y2="21" stroke="var(--skin-line-b)" strokeWidth="0.9" />
            <line x1="15" y1="18" x2="21" y2="18" stroke="var(--skin-line-b)" strokeWidth="0.9" />
          </pattern>
          <pattern id={patB} width="144" height="72" patternUnits="userSpaceOnUse">
            <path d="M 0 36 Q 18 18 36 36 T 72 36 T 108 36 T 144 36" fill="none" stroke="var(--skin-line-a)" strokeWidth="1.15" />
            <line x1="0" y1="71" x2="144" y2="71" stroke="var(--skin-line-b)" strokeWidth="1" strokeDasharray="3 9" />
          </pattern>
        </>
      )}

      {themeId === 'vinyl-metro' && (
        <>
          <pattern id={patA} width="120" height="120" patternUnits="userSpaceOnUse">
            <circle cx="60" cy="60" r="14" fill="none" stroke="var(--skin-line-a)" strokeWidth="0.9" />
            <circle cx="60" cy="60" r="26" fill="none" stroke="var(--skin-line-b)" strokeWidth="1" />
            <circle cx="60" cy="60" r="38" fill="none" stroke="var(--skin-line-a)" strokeWidth="0.9" />
            <circle cx="60" cy="60" r="50" fill="none" stroke="var(--skin-line-b)" strokeWidth="1" />
            <circle cx="60" cy="60" r="58" fill="none" stroke="var(--skin-line-a)" strokeWidth="0.9" strokeDasharray="3 5" />
          </pattern>
          <pattern id={patB} width="120" height="120" patternUnits="userSpaceOnUse">
            <line x1="0" y1="60" x2="120" y2="60" stroke="var(--skin-line-a)" strokeWidth="0.7" strokeDasharray="4 8" />
          </pattern>
        </>
      )}

      {isDark && (
        <>
          <filter id={softGlowId} x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id={neonBloomId} x="-35%" y="-35%" width="170%" height="170%">
            <feGaussianBlur stdDeviation="2.4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <linearGradient id={beamReadyId} x1="0" y1="1" x2="0" y2="0">
            <stop
              offset="0%"
              stopColor={themeId === 'jungle-canopy' ? 'var(--skin-accent)' : 'var(--neon-magenta)'}
              stopOpacity="0.34"
            />
            <stop offset="45%" stopColor="var(--good)" stopOpacity="0.16" />
            <stop offset="100%" stopColor="var(--good)" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={beamDueId} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="var(--good)" stopOpacity="0.3" />
            <stop offset="100%" stopColor="var(--good)" stopOpacity="0" />
          </linearGradient>
        </>
      )}
    </defs>
  );
}

export function renderCityBackdropProps(
  themeId: CityThemeId,
  uid: string,
  subBlocks: readonly MapSubBlock[],
  isDark: boolean,
): ReactElement {
  return (
    <g opacity={themeId === 'circuitry' ? 0.56 : isDark ? 0.7 : 0.56}>
      {subBlocks.map((b, idx) => {
        const { cx, cy, rx, ry, h } = b;
        if (themeId === 'jungle-canopy') {
          const rimCol = idx % 2 === 0 ? 'var(--skin-accent)' : 'var(--skin-accent-3)';
          return (
            <g key={`prop-${idx}`}>
              <ellipse cx={cx} cy={cy} rx="78" ry="38" fill={`url(#${uid}-mist)`} />
              <g transform={`translate(${cx}, ${cy})`} opacity={isDark ? 0.76 : 0.48}>
                <path d="M 0 14 Q -1 4 0 -5" fill="none" stroke="var(--skin-leaf-violet)" strokeWidth="3.2" strokeLinecap="round" />
                <path d="M 0.9 13 Q 0 4 0.9 -4" fill="none" stroke={rimCol} strokeWidth="1.05" strokeLinecap="round" opacity="0.72" />
                <path d="M 0 -5 Q -10 -12 -18 -5 Q -9 -6 0 -4 Z" fill="var(--skin-leaf-violet)" stroke={rimCol} strokeWidth="0.8" />
                <path d="M 0 -5 Q -12 -4 -17 4 Q -8 -1 0 -3 Z" fill="var(--skin-leaf-violet)" stroke={rimCol} strokeWidth="0.7" />
                <path d="M 0 -5 Q 10 -12 18 -5 Q 9 -6 0 -4 Z" fill="var(--skin-leaf-violet)" stroke={rimCol} strokeWidth="0.8" />
                <path d="M 0 -5 Q 12 -4 17 4 Q 8 -1 0 -3 Z" fill="var(--skin-leaf-violet)" stroke={rimCol} strokeWidth="0.7" />
                <path d="M 0 -5 Q -4 -15 3 -16 Q 1 -10 0 -5 Z" fill="var(--skin-leaf-violet)" stroke={rimCol} strokeWidth="0.7" />
              </g>
            </g>
          );
        }
        if (themeId === 'neon-zen-creek') {
          return idx % 2 === 0 ? (
            <g key={`prop-${idx}`} transform={`translate(${cx}, ${cy})`}>
              <ellipse cx="0" cy="2" rx="16" ry="8" fill="none" stroke="var(--skin-accent)" strokeWidth="0.95" strokeDasharray="6 4" />
              <ellipse cx="-3" cy="2" rx="7.5" ry="4.6" fill="var(--skin-wall-front)" stroke="var(--skin-accent)" strokeWidth="1.1" />
              <ellipse cx="6" cy="-1" rx="4.6" ry="3.2" fill="var(--skin-wall-front)" stroke="var(--skin-accent-2)" strokeWidth="1.1" />
            </g>
          ) : (
            <g key={`prop-${idx}`} transform={`translate(${cx}, ${cy})`}>
              <path d="M -14 -8 Q 0 -11 14 -8" fill="none" stroke="var(--skin-accent-2)" strokeWidth="2" strokeLinecap="round" />
              <line x1="-10" y1="-3" x2="10" y2="-3" stroke="var(--skin-accent)" strokeWidth="1.3" />
              <line x1="-7" y1="-8" x2="-7" y2="10" stroke="var(--skin-accent)" strokeWidth="1.6" />
              <line x1="7" y1="-8" x2="7" y2="10" stroke="var(--skin-accent)" strokeWidth="1.6" />
            </g>
          );
        }
        if (themeId === 'eurorack') {
          return idx % 2 === 0 ? (
            <g key={`prop-${idx}`} transform={`translate(${cx}, ${cy})`}>
              <rect x="-16" y="-10" width="32" height="20" rx="2" fill="var(--skin-subblock)" stroke="var(--skin-accent)" strokeWidth="1.2" />
              <path d="M -12 0 Q -8 -6 -4 0 T 4 0 T 12 0" fill="none" stroke="var(--skin-accent-2)" strokeWidth="1.5" />
            </g>
          ) : (
            <g key={`prop-${idx}`} transform={`translate(${cx}, ${cy})`}>
              <polygon points="-6,-10 6,-10 12,0 6,10 -6,10 -12,0" fill="var(--skin-subblock)" stroke="var(--skin-accent-3)" strokeWidth="1.2" />
              <circle cx="0" cy="0" r="4.5" fill="none" stroke="var(--skin-accent-2)" strokeWidth="1.5" />
            </g>
          );
        }
        if (themeId === 'vinyl-metro') {
          return idx % 2 === 0 ? (
            <g key={`prop-${idx}`} transform={`translate(${cx}, ${cy})`}>
              <circle cx="0" cy="0" r="13" fill="var(--skin-subblock)" stroke="var(--skin-accent)" strokeWidth="1.4" />
              <circle cx="0" cy="0" r="3.5" fill="none" stroke="var(--skin-accent-2)" strokeWidth="1.4" />
              <line x1="0" y1="-3.5" x2="0" y2="-10" stroke="var(--skin-accent)" strokeWidth="1.5" />
              <line x1="3" y1="2" x2="8.5" y2="5.5" stroke="var(--skin-accent)" strokeWidth="1.5" />
              <line x1="-3" y1="2" x2="-8.5" y2="5.5" stroke="var(--skin-accent)" strokeWidth="1.5" />
            </g>
          ) : (
            <g key={`prop-${idx}`} transform={`translate(${cx}, ${cy})`}>
              <rect x="-14" y="-9" width="28" height="18" rx="3" fill="var(--skin-subblock)" stroke="var(--skin-accent)" strokeWidth="1.1" />
              <rect x="-10" y="2" width="3.5" height="4.5" fill="var(--skin-accent)" />
              <rect x="-4.5" y="-2" width="3.5" height="8.5" fill="var(--skin-accent)" />
              <rect x="1" y="-5" width="3.5" height="11.5" fill="var(--skin-accent-2)" />
              <rect x="6.5" y="-1" width="3.5" height="7.5" fill="var(--skin-accent)" />
            </g>
          );
        }
        return (
          <g key={`prop-${idx}`}>
            <polygon
              points={`${cx - rx},${cy} ${cx},${cy + ry} ${cx},${cy + ry + h} ${cx - rx},${cy + h}`}
              fill="var(--skin-wall-side-dim)"
            />
            <polygon
              points={`${cx},${cy + ry} ${cx + rx},${cy} ${cx + rx},${cy + h} ${cx},${cy + ry + h}`}
              fill="var(--skin-wall-front-dim)"
            />
            <polygon
              points={`${cx},${cy - ry} ${cx + rx},${cy} ${cx},${cy + ry} ${cx - rx},${cy}`}
              fill="var(--skin-subblock)"
              stroke="var(--skin-subblock-edge)"
              strokeWidth="1"
            />
          </g>
        );
      })}
    </g>
  );
}

function renderBlockingGate(themeId: CityThemeId, mx: number, my: number): ReactElement {
  const bw = 29;
  const bh = 11;
  const label = (
    <text
      x="0"
      y="4"
      textAnchor="middle"
      fill="var(--warn)"
      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
      fontSize="12"
      fontWeight="700"
    >
      ! box 2
    </text>
  );

  if (themeId === 'jungle-canopy') {
    return (
      <g transform={`translate(${mx.toFixed(1)}, ${my.toFixed(1)})`}>
        <rect x={-bw - 10} y="-4" width={(bw + 10) * 2} height="8" rx="2" fill="var(--bg)" stroke="var(--warn)" strokeWidth="1.5" />
        <line x1={-bw - 8} y1="0" x2={bw + 8} y2="0" stroke="var(--warn)" strokeWidth="4" strokeDasharray="5 5" className="barrier-flow" />
        <rect x={-bw - 11} y="-9" width="5.5" height="18" rx="1.5" fill="var(--skin-wall-front)" stroke="var(--warn)" strokeWidth="1.4" />
        <rect x={-bw} y={-bh} width={bw * 2} height={bh * 2} rx="3" fill="var(--bg)" stroke="var(--warn)" strokeWidth="1.6" />
        {label}
      </g>
    );
  }
  if (themeId === 'neon-zen-creek') {
    return (
      <g transform={`translate(${mx.toFixed(1)}, ${my.toFixed(1)})`}>
        <line x1={-bw} y1="-11" x2={bw} y2="-11" stroke="var(--warn)" strokeWidth="3" strokeLinecap="round" />
        <line x1={-bw + 4} y1="-11" x2={-bw + 4} y2="11" stroke="var(--warn)" strokeWidth="2.2" />
        <line x1={bw - 4} y1="-11" x2={bw - 4} y2="11" stroke="var(--warn)" strokeWidth="2.2" />
        <rect x={-bw - 2} y="-8" width={(bw + 2) * 2} height="18" rx="4" fill="var(--bg)" stroke="var(--warn)" strokeWidth="1.5" />
        <text x="0" y="5" textAnchor="middle" fill="var(--warn)" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="12" fontWeight="700">
          ! box 2
        </text>
      </g>
    );
  }
  if (themeId === 'eurorack') {
    return (
      <g transform={`translate(${mx.toFixed(1)}, ${my.toFixed(1)})`}>
        <rect x={-bw - 3} y={-bh} width={(bw + 3) * 2} height={bh * 2} rx="2" fill="var(--bg)" stroke="var(--warn)" strokeWidth="1.6" />
        <circle cx={-bw} cy={-bh + 3} r="1.1" fill="var(--chrome)" />
        <circle cx={bw} cy={-bh + 3} r="1.1" fill="var(--chrome)" />
        {label}
      </g>
    );
  }
  if (themeId === 'vinyl-metro') {
    return (
      <g transform={`translate(${mx.toFixed(1)}, ${my.toFixed(1)})`}>
        <circle cx={-bw - 5} cy="0" r="5" fill="var(--skin-road-deck)" stroke="var(--warn)" strokeWidth="1.5" />
        <circle cx={bw + 5} cy="0" r="5" fill="var(--skin-road-deck)" stroke="var(--warn)" strokeWidth="1.5" />
        <rect x={-bw} y={-bh} width={bw * 2} height={bh * 2} rx="7" fill="var(--bg)" stroke="var(--warn)" strokeWidth="1.6" />
        {label}
      </g>
    );
  }
  return (
    <g transform={`translate(${mx.toFixed(1)}, ${my.toFixed(1)})`}>
      <polygon
        points="-26,-11 26,-11 31,-6 31,6 26,11 -26,11 -31,6 -31,-6"
        fill="var(--bg)"
        stroke="var(--warn)"
        strokeWidth="1.6"
      />
      {label}
    </g>
  );
}

export function renderCityRoad(
  edge: MapEdge,
  edgeIndex: number,
  themeId: CityThemeId,
  dimmed: boolean,
): ReactElement | null {
  const { startX: x1, startY: y1, endX: x2, endY: y2 } = edge;
  const stroke = edgeColor(edge.status);
  const isEnergized = edge.status === 'energized';
  const isBlocking = edge.status === 'blocking';
  const unstarted = edge.status === 'unstarted';
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const op = dimmed ? 0.24 : 1;

  if (themeId === 'jungle-canopy') {
    const sway = Math.abs(dx) < 3 ? (edgeIndex % 2 === 0 ? 13 : -13) : 0;
    const p0: Pt = { x: x1, y: y1 };
    const p1: Pt = { x: x1 + sway, y: y1 + dy * 0.35 };
    const p2: Pt = { x: x2 - sway, y: y1 + dy * 0.65 };
    const p3: Pt = { x: x2, y: y2 };
    const gauge = 7.5;
    const steps = 16;
    let trackL = '';
    let trackR = '';
    let centerP = '';
    const cleats: ReactElement[] = [];
    for (let i = 0; i <= steps; i += 1) {
      const pt = sampleCubic(p0, p1, p2, p3, i / steps);
      const cmd = i === 0 ? 'M ' : 'L ';
      centerP += `${cmd}${pt.x.toFixed(1)} ${pt.y.toFixed(1)} `;
      const lx = pt.x + pt.nx * gauge;
      const ly = pt.y + pt.ny * gauge;
      const rx = pt.x - pt.nx * gauge;
      const ry = pt.y - pt.ny * gauge;
      trackL += `${cmd}${lx.toFixed(1)} ${ly.toFixed(1)} `;
      trackR += `${cmd}${rx.toFixed(1)} ${ry.toFixed(1)} `;
      if (i >= 1 && i <= steps - 1) {
        const lug = 2.6;
        cleats.push(
          <line
            key={`cl-${i}`}
            x1={(lx + pt.nx * lug).toFixed(1)}
            y1={(ly + pt.ny * lug).toFixed(1)}
            x2={(lx - pt.nx * lug).toFixed(1)}
            y2={(ly - pt.ny * lug).toFixed(1)}
            stroke={stroke}
            strokeWidth="2.1"
            opacity={unstarted ? 0.42 : 0.94}
          />,
          <line
            key={`cr-${i}`}
            x1={(rx + pt.nx * lug).toFixed(1)}
            y1={(ry + pt.ny * lug).toFixed(1)}
            x2={(rx - pt.nx * lug).toFixed(1)}
            y2={(ry - pt.ny * lug).toFixed(1)}
            stroke={stroke}
            strokeWidth="2.1"
            opacity={unstarted ? 0.42 : 0.94}
          />,
        );
      }
    }
    return (
      <g
        key={edge.id}
        data-testid={`map-road-${edge.id}`}
        data-road-status={edge.status}
        data-dimmed={dimmed ? 'true' : 'false'}
        opacity={op}
        style={{ transition: 'opacity 180ms ease' }}
      >
        <path d={centerP} fill="none" stroke="var(--skin-road-deck)" strokeWidth={gauge * 2 + 8} strokeLinecap="round" opacity="0.65" />
        <path d={trackL} fill="none" stroke={stroke} strokeWidth="1.35" strokeDasharray={isBlocking ? '5 4' : '4 3'} opacity={unstarted ? 0.42 : 0.84} />
        <path d={trackR} fill="none" stroke={stroke} strokeWidth="1.35" strokeDasharray={isBlocking ? '5 4' : '4 3'} opacity={unstarted ? 0.42 : 0.84} />
        {cleats}
        {isEnergized && (
          <>
            <path d={trackL} className="traffic-a" fill="none" stroke="var(--text)" strokeWidth="2.2" strokeLinecap="round" strokeDasharray="14 126" opacity="0.95" />
            <path d={trackR} className="traffic-a" fill="none" stroke="var(--text)" strokeWidth="2.2" strokeLinecap="round" strokeDasharray="14 126" opacity="0.95" />
          </>
        )}
        {isBlocking && (
          <>
            <path d={trackL} className="barrier-flow" fill="none" stroke="var(--warn)" strokeWidth="2.2" strokeDasharray="6 6" />
            <path d={trackR} className="barrier-flow" fill="none" stroke="var(--warn)" strokeWidth="2.2" strokeDasharray="6 6" />
            {renderBlockingGate('jungle-canopy', mx, my)}
          </>
        )}
      </g>
    );
  }

  if (themeId === 'neon-zen-creek') {
    const sway = Math.abs(dx) < 3 ? (edgeIndex % 2 === 0 ? 14 : -14) : 0;
    const p0: Pt = { x: x1, y: y1 };
    const p1: Pt = { x: x1 + sway, y: y1 + dy * 0.36 };
    const p2: Pt = { x: x2 - sway * 0.9, y: y1 + dy * 0.66 };
    const p3: Pt = { x: x2, y: y2 };
    const d = `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} C ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}, ${p3.x.toFixed(1)} ${p3.y.toFixed(1)}`;
    const cMid = sampleCubic(p0, p1, p2, p3, 0.5);
    const stones = [0.24, 0.54, 0.78].map((t, i) => {
      if (isBlocking && i === 1) return null;
      const pt = sampleCubic(p0, p1, p2, p3, t);
      const side = i % 2 === 0 ? 1 : -1;
      const dist = side * (i === 1 ? 3 : 10.5);
      const sx = pt.x + pt.nx * dist;
      const sy = pt.y + pt.ny * dist;
      return (
        <ellipse
          key={`stone-${i}`}
          cx={sx.toFixed(1)}
          cy={sy.toFixed(1)}
          rx={i === 1 ? 5.2 : 6.2}
          ry={i === 1 ? 3.8 : 4.4}
          fill="var(--skin-wall-front)"
          stroke={stroke}
          strokeWidth="1.1"
          opacity="0.92"
        />
      );
    });
    return (
      <g
        key={edge.id}
        data-testid={`map-road-${edge.id}`}
        data-road-status={edge.status}
        data-dimmed={dimmed ? 'true' : 'false'}
        opacity={op}
        style={{ transition: 'opacity 180ms ease' }}
      >
        <path d={d} fill="none" stroke="var(--skin-line-a)" strokeWidth="22" strokeLinecap="round" />
        <path d={d} fill="none" stroke="var(--skin-road-deck)" strokeWidth="14" strokeLinecap="round" />
        <path d={d} fill="none" stroke={stroke} strokeWidth="11" strokeLinecap="round" opacity={isEnergized ? 0.28 : isBlocking ? 0.22 : 0.14} />
        <path d={d} fill="none" stroke={stroke} strokeWidth="2.2" strokeDasharray={isBlocking ? '6 4' : undefined} strokeLinecap="round" opacity={unstarted ? 0.5 : 0.92} />
        {isEnergized && <path d={d} className="traffic-a" fill="none" stroke="var(--text)" strokeWidth="1.8" strokeLinecap="round" strokeDasharray="10 56" opacity="0.9" />}
        {stones}
        {isBlocking && (
          <>
            <path d={d} className="barrier-flow" fill="none" stroke="var(--warn)" strokeWidth="2.2" strokeDasharray="6 6" />
            {renderBlockingGate('neon-zen-creek', cMid.x, cMid.y)}
          </>
        )}
      </g>
    );
  }

  if (themeId === 'eurorack') {
    const sag = edgeIndex % 2 === 0 ? 16 : -16;
    const p0: Pt = { x: x1, y: y1 };
    const p3: Pt = { x: x2, y: y2 };
    const p1: Pt = { x: x1 + sag, y: y1 + dy * 0.52 };
    const p2: Pt = { x: x2 + sag, y: y1 + dy * 0.72 };
    const cord1 = `M ${p0.x} ${p0.y} C ${p1.x} ${p1.y} ${p2.x} ${p2.y} ${p3.x} ${p3.y}`;
    const cord2 = `M ${p0.x} ${p0.y} C ${x1 - sag * 0.7} ${y1 + dy * 0.44} ${x2 - sag * 0.7} ${y1 + dy * 0.68} ${p3.x} ${p3.y}`;
    const midPt = sampleCubic(p0, p1, p2, p3, 0.5);
    const hexJack = (jx: number, jy: number, key: string) => (
      <g key={key} transform={`translate(${jx}, ${jy})`}>
        <polygon points="-5,-3 0,-6 5,-3 5,3 0,6 -5,3" fill="var(--skin-road-deck)" stroke="var(--chrome)" strokeWidth="1.4" />
        <circle cx="0" cy="0" r="2.2" fill={stroke} />
      </g>
    );
    return (
      <g
        key={edge.id}
        data-testid={`map-road-${edge.id}`}
        data-road-status={edge.status}
        data-dimmed={dimmed ? 'true' : 'false'}
        opacity={op}
        style={{ transition: 'opacity 180ms ease' }}
      >
        <path d={cord1} transform="translate(0, 4)" fill="none" stroke="var(--map-road-shadow)" strokeWidth="7" strokeLinecap="round" />
        <path d={cord2} fill="none" stroke="var(--skin-accent)" strokeWidth="2.2" strokeLinecap="round" strokeDasharray={isBlocking ? '5 4' : unstarted ? '4 5' : undefined} opacity={unstarted ? 0.45 : 0.78} />
        <path d={cord1} fill="none" stroke={stroke} strokeWidth={isEnergized ? 3.4 : 2.6} strokeLinecap="round" strokeDasharray={isBlocking ? '6 4' : unstarted ? '4 6' : undefined} />
        {hexJack(x1, y1, 's')}
        {hexJack(x2, y2, 'e')}
        {isEnergized && (
          <>
            <path d={cord1} className="traffic-a" fill="none" stroke="var(--text)" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="10 130" opacity="0.96" />
            <path d={cord2} className="traffic-b" fill="none" stroke="var(--text)" strokeWidth="1.8" strokeLinecap="round" strokeDasharray="8 160" opacity="0.88" />
          </>
        )}
        {isBlocking && (
          <>
            <path d={cord1} className="barrier-flow" fill="none" stroke="var(--warn)" strokeWidth="2.6" strokeDasharray="6 6" />
            {renderBlockingGate('eurorack', midPt.x, midPt.y)}
          </>
        )}
      </g>
    );
  }

  if (themeId === 'vinyl-metro') {
    const capOffset = edgeIndex % 2 === 0 ? 12 : -12;
    const c1: Pt = { x: x1 - capOffset, y: y1 + dy * 0.32 };
    const c2: Pt = { x: x2 + capOffset, y: y1 + dy * 0.68 };
    const tapeD = `M ${x1} ${y1} L ${c1.x.toFixed(1)} ${c1.y.toFixed(1)} L ${c2.x.toFixed(1)} ${c2.y.toFixed(1)} L ${x2} ${y2}`;
    const capstan = (cx: number, cy: number, r: number, key: string) => (
      <g key={key} transform={`translate(${cx.toFixed(1)}, ${cy.toFixed(1)})`}>
        <circle cx="0" cy="0" r={r} fill="var(--skin-road-deck)" stroke="var(--chrome-hi)" strokeWidth="1.6" />
        <circle cx="0" cy="0" r={(r * 0.45).toFixed(1)} fill="var(--skin-accent-2)" />
      </g>
    );
    return (
      <g
        key={edge.id}
        data-testid={`map-road-${edge.id}`}
        data-road-status={edge.status}
        data-dimmed={dimmed ? 'true' : 'false'}
        opacity={op}
        style={{ transition: 'opacity 180ms ease' }}
      >
        <path d={tapeD} transform="translate(0, 3)" fill="none" stroke="var(--map-road-shadow)" strokeWidth="14" strokeLinejoin="round" />
        <path d={tapeD} fill="none" stroke="var(--skin-road-deck)" strokeWidth="11" strokeLinejoin="round" />
        <path d={tapeD} fill="none" stroke={stroke} strokeWidth={isEnergized ? 2.6 : 2.1} strokeLinejoin="round" strokeDasharray={isBlocking ? '6 4' : unstarted ? '4 6' : undefined} />
        <path d={tapeD} fill="none" stroke="var(--skin-accent-2)" strokeWidth="1" strokeDasharray="2 6" opacity="0.65" />
        {capstan(x1, y1, 4, 'r0')}
        {capstan(c1.x, c1.y, 5.5, 'r1')}
        {capstan(c2.x, c2.y, 5.5, 'r2')}
        {capstan(x2, y2, 4, 'r3')}
        {isEnergized && <path d={tapeD} className="traffic-a" fill="none" stroke="var(--text)" strokeWidth="2" strokeLinecap="round" strokeDasharray="14 126" opacity="0.94" />}
        {isBlocking && (
          <>
            <path d={tapeD} className="barrier-flow" fill="none" stroke="var(--warn)" strokeWidth="2.4" strokeDasharray="6 6" />
            {renderBlockingGate('vinyl-metro', mx, my)}
          </>
        )}
      </g>
    );
  }

  // Circuitry baseline: 26 px 45-degree mitered PCB circuit-bus expressway
  if (
    !edge.centerPath ||
    !edge.curbLeftPath ||
    !edge.curbRightPath ||
    !edge.laneLeftPath ||
    !edge.laneRightPath
  ) {
    return null;
  }

  return (
    <g
      key={edge.id}
      data-testid={`map-road-${edge.id}`}
      data-road-status={edge.status}
      data-dimmed={dimmed ? 'true' : 'false'}
      opacity={op}
      style={{ transition: 'opacity 180ms ease' }}
    >
      <path d={edge.centerPath} transform="translate(0, 4)" fill="none" stroke="var(--map-road-shadow)" strokeWidth="30" strokeLinecap="butt" strokeLinejoin="miter" />
      <path d={edge.centerPath} fill="none" stroke="var(--skin-road-deck)" strokeWidth="26" strokeLinecap="butt" strokeLinejoin="miter" />
      <path d={edge.curbLeftPath} fill="none" stroke={stroke} strokeWidth={isEnergized ? 1.4 : 1.2} strokeDasharray={isBlocking ? '6 4' : undefined} opacity={unstarted ? 0.6 : 0.9} />
      <path d={edge.curbRightPath} fill="none" stroke={stroke} strokeWidth={isEnergized ? 1.4 : 1.2} strokeDasharray={isBlocking ? '6 4' : undefined} opacity={unstarted ? 0.6 : 0.9} />
      <path d={edge.laneLeftPath} fill="none" stroke={stroke} strokeWidth={isEnergized ? 2.2 : 1.8} strokeDasharray={isEnergized ? undefined : isBlocking ? '6 4' : '4 6'} opacity={unstarted ? 0.45 : 0.92} />
      <path d={edge.laneRightPath} fill="none" stroke={stroke} strokeWidth={isEnergized ? 2.2 : 1.8} strokeDasharray={isEnergized ? undefined : isBlocking ? '6 4' : '4 6'} opacity={unstarted ? 0.45 : 0.92} />
      <path d={edge.centerPath} fill="none" stroke={unstarted ? 'var(--border)' : stroke} strokeWidth="1.15" strokeDasharray="4 6" opacity={unstarted ? 0.4 : 0.65} />

      {[-6, 0, 6].map((off) => {
        const padW = off === 0 ? 3 : 4;
        return (
          <g key={`pad-${off}`} fill={stroke} opacity={unstarted ? 0.5 : 0.95}>
            <rect x={edge.startX + off - padW / 2} y={edge.startY - 0.5} width={padW} height={5} rx="1" />
            <rect x={edge.endX + off - padW / 2} y={edge.endY - 4.5} width={padW} height={5} rx="1" />
          </g>
        );
      })}

      {isEnergized && (
        <>
          <path d={edge.laneLeftPath} className="traffic-a" fill="none" stroke="var(--text)" strokeWidth="2.1" strokeLinecap="round" strokeDasharray="16 124" opacity="0.92" />
          <path d={edge.laneRightPath} className="traffic-b" fill="none" stroke="var(--text)" strokeWidth="2.1" strokeLinecap="round" strokeDasharray="16 152" style={{ animationDelay: '-0.7s' }} opacity="0.86" />
        </>
      )}

      {isBlocking && (
        <>
          <path d={edge.laneLeftPath} className="barrier-flow" fill="none" stroke="var(--warn)" strokeWidth="2.4" strokeDasharray="6 6" />
          <path d={edge.laneRightPath} className="barrier-flow" fill="none" stroke="var(--warn)" strokeWidth="2.4" strokeDasharray="6 6" />
          {renderBlockingGate('circuitry', mx, my)}
        </>
      )}
    </g>
  );
}

export function renderCitySectorHeader(
  sector: MapSectorHeader,
  themeId: CityThemeId,
  motif: string,
  dimmed: boolean,
): ReactElement {
  const l = 24;
  const w = 312;
  const h = sector.h;
  const ext = sector.ext;
  const c = 8;
  const t = sector.y;
  const frontBaseY = t + h + ext;
  const ratio = sector.totalCount > 0 ? Math.min(1, sector.completedCount / sector.totalCount) : 0;
  const progressW = Math.max(ratio > 0 ? 10 : 0, Math.round(288 * ratio));
  const labelText =
    themeId === 'circuitry'
      ? `sector ${formatSectorCode(sector.sectorNumber)} // ${sector.title}`
      : `${motif} sec ${formatSectorCode(sector.sectorNumber)} // ${sector.title}`;
  const hdrPath = getCityRoofShapePath(themeId, l, t, w, h, 0);

  return (
    <g
      key={sector.unitId}
      opacity={dimmed ? 0.52 : 1}
      style={{ transition: 'opacity 180ms ease' }}
    >
      {themeId === 'jungle-canopy' && (
        <>
          {renderDroopingPalmFan(l + 8, t + 12, -1, 16, 'var(--skin-leaf-violet)', 'var(--skin-accent)')}
          {renderDroopingPalmFan(l + w - 8, t + 12, 1, 16, 'var(--skin-leaf-violet)', 'var(--skin-accent-3)')}
        </>
      )}
      {themeId === 'circuitry' ? (
        <>
          <polygon points={`${l},${t + h - c} ${l + c},${t + h} ${l + c},${frontBaseY} ${l},${frontBaseY - c}`} fill="var(--skin-wall-side)" />
          <polygon points={`${l + w - c},${t + h} ${l + w},${t + h - c} ${l + w},${frontBaseY - c} ${l + w - c},${frontBaseY}`} fill="var(--skin-wall-side)" />
          <polygon points={`${l + c},${t + h} ${l + w - c},${t + h} ${l + w - c},${frontBaseY} ${l + c},${frontBaseY}`} fill="var(--skin-wall-front)" />
        </>
      ) : (
        <rect x={l + 8} y={t + h - 2} width={w - 16} height={ext + 2} rx="3" fill="var(--skin-wall-front)" stroke="var(--skin-wall-side)" strokeWidth="1" />
      )}
      <path d={hdrPath} fill="var(--skin-roof-hi)" stroke={themeId === 'circuitry' ? 'var(--good)' : 'var(--skin-accent)'} strokeWidth="1.5" />
      <text x={l + 12} y={t + 21} fill="var(--text)" fontSize="12" fontWeight="700">
        {truncateText(labelText, 35)}
      </text>
      <text
        x={l + w - 12}
        y={t + 21}
        textAnchor="end"
        fill="var(--good)"
        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
        fontSize="12"
        fontWeight="700"
      >
        {`${sector.completedCount}/${sector.totalCount}`}
      </text>
      <rect x={l + 12} y={t + 30} width={288} height={5.5} rx="2.75" fill="var(--border-subtle)" />
      {progressW > 0 && (
        <rect
          x={l + 12}
          y={t + 30}
          width={progressW}
          height={5.5}
          rx="2.75"
          fill={themeId === 'circuitry' ? 'var(--good)' : 'var(--skin-accent)'}
        />
      )}
    </g>
  );
}

export function renderCityUpcomingSector(
  sector: MapUpcomingSector,
  themeId: CityThemeId,
  dimmed: boolean,
): ReactElement {
  const l = 24;
  const w = 312;
  const h = sector.h;
  const ext = sector.ext;
  const c = 8;
  const t = sector.y;
  const frontBaseY = t + h + ext;
  const roofPath = getCityRoofShapePath(themeId, l, t, w, h, 0);

  return (
    <g
      key={sector.unitId}
      data-testid={`map-upcoming-${sector.unitId}`}
      opacity={dimmed ? 0.32 : 1}
    >
      {themeId === 'circuitry' ? (
        <>
          <polygon points={`${l},${t + h - c} ${l + c},${t + h} ${l + c},${frontBaseY} ${l},${frontBaseY - c}`} fill="var(--skin-wall-side-dim)" />
          <polygon points={`${l + w - c},${t + h} ${l + w},${t + h - c} ${l + w},${frontBaseY - c} ${l + w - c},${frontBaseY}`} fill="var(--skin-wall-side-dim)" />
          <polygon points={`${l + c},${t + h} ${l + w - c},${t + h} ${l + w - c},${frontBaseY} ${l + c},${frontBaseY}`} fill="var(--skin-wall-front-dim)" />
        </>
      ) : (
        <rect x={l + 8} y={t + h - 2} width={w - 16} height={ext + 2} rx="3" fill="var(--skin-wall-front-dim)" />
      )}
      <path d={roofPath} fill="var(--skin-roof-dim)" stroke="var(--border)" strokeWidth="1.3" strokeDasharray="5 4" />
      <text x={l + 14} y={t + 20} fill="var(--muted)" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="12" fontWeight="600">
        {`sector ${formatSectorCode(sector.sectorNumber)} // upcoming`}
      </text>
      <text x={l + w - 14} y={t + 20} textAnchor="end" fill="var(--muted)" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="12" fontWeight="600">
        {`${sector.lessonCount} lessons`}
      </text>
      <text x={l + 14} y={t + 40} fill="var(--text-muted)" fontSize="13.5" fontWeight="700">
        {truncateText(sector.title, 33)}
      </text>
      <text x={l + 14} y={t + 58} fill="var(--muted)" fontSize="12">
        {truncateText(sector.summary, 39)}
      </text>
    </g>
  );
}

export function renderArrivalPlatform(
  platform: MapArrivalPlatform,
  uid: string,
  isDark: boolean,
): ReactElement {
  const { l, t, w, h, ext, allMet, isMulti, gates } = platform;
  const c = 10;
  const fb = t + h + ext;
  const accent = allMet ? 'var(--good)' : 'var(--warn)';
  const dash = allMet ? undefined : '6 3';

  return (
    <g key={`plat-${platform.targetLessonId}`} data-testid={`map-arrival-platform-${platform.targetLessonId}`}>
      {gates.map((g) => {
        const gx = g.x + g.w / 2;
        const gStroke = g.met ? 'var(--good)' : 'var(--warn)';
        return (
          <g key={`in-${g.conceptId}`}>
            <line x1={gx - 5} y1={t - 20} x2={gx - 5} y2={t + 2} stroke={gStroke} strokeWidth="2" strokeDasharray={g.met ? undefined : '4 3'} opacity="0.9" />
            <line x1={gx + 5} y1={t - 20} x2={gx + 5} y2={t + 2} stroke={gStroke} strokeWidth="2" strokeDasharray={g.met ? undefined : '4 3'} opacity="0.9" />
            <polygon points={`${gx - 4},${t - 6} ${gx + 4},${t - 6} ${gx},${t + 1}`} fill={gStroke} />
          </g>
        );
      })}
      <polygon points={`${l},${t + h - c} ${l + c},${t + h} ${l + c},${fb} ${l},${fb - c}`} fill="var(--skin-wall-side)" />
      <polygon points={`${l + w - c},${t + h} ${l + w},${t + h - c} ${l + w},${fb - c} ${l + w - c},${fb}`} fill="var(--skin-wall-side)" />
      <polygon points={`${l + c},${t + h} ${l + w - c},${t + h} ${l + w - c},${fb} ${l + c},${fb}`} fill="var(--skin-wall-front)" />
      <line
        x1={l + c + 8}
        y1={fb - 5}
        x2={l + w - c - 8}
        y2={fb - 5}
        stroke={accent}
        strokeWidth="2.5"
        className={allMet ? undefined : 'barrier-flow'}
        strokeDasharray={allMet ? undefined : '8 6'}
      />
      <polygon
        points={roofPoints(l, t, w, h, c)}
        fill="var(--skin-roof-hi)"
        stroke={accent}
        strokeWidth="2"
        strokeDasharray={dash}
        filter={isDark ? `url(#${uid}-neon-bloom)` : undefined}
      />

      {!isMulti && gates[0] ? (
        (() => {
          const g = gates[0];
          const gStroke = g.met ? 'var(--good)' : 'var(--warn)';
          const statusTxt = g.met ? `✓ box ${g.box}/5` : `! box ${g.box}/${g.requiredBox}`;
          return (
            <>
              <text x={l + 14} y={t + 22} fill={accent} fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="12" fontWeight="700">
                {`arrival // line ${g.sourceLineNum} transfer`}
              </text>
              <text x={l + w - 14} y={t + 22} textAnchor="end" fill={gStroke} fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="12" fontWeight="700">
                {statusTxt}
              </text>
              <text x={l + 14} y={t + 46} fill="var(--text)" fontSize="13.5" fontWeight="800">
                {truncateText(`${g.sourceCourseMotif} ${g.sourceCourseShort}: ${g.sourceLessonTitle}`, 28)}
              </text>
              <text x={l + w - 14} y={t + 46} textAnchor="end" fill={gStroke} fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="12" fontWeight="700">
                go ↗
              </text>
              <text x={l + 14} y={t + 64} fill="var(--muted)" fontSize="12">
                {g.met ? 'transfer energized · tap to visit' : 'tap for 1-tap express transfer'}
              </text>
            </>
          );
        })()
      ) : (
        <>
          <text x={l + 12} y={t + 21} fill={accent} fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="12" fontWeight="700">
            {allMet
              ? `arrival // ${gates.length} lines energized ✓`
              : 'arrival // cross-line gate (! box 2)'}
          </text>
          {gates.map((g) => {
            const gStroke = g.met ? 'var(--good)' : 'var(--warn)';
            const gBg = g.met ? 'var(--good-bg)' : 'var(--warn-bg)';
            const boxTxt = g.met ? `✓ b${g.box}` : `! b${g.box}/${g.requiredBox}`;
            return (
              <g key={`gate-${g.conceptId}`}>
                <rect
                  x={g.x}
                  y={g.y}
                  width={g.w}
                  height={g.h}
                  rx="7"
                  fill={gBg}
                  stroke={gStroke}
                  strokeWidth="1.4"
                  strokeDasharray={g.met ? undefined : '5 3'}
                />
                <text x={g.x + 7} y={g.y + 18} fill="var(--text)" fontSize="12" fontWeight="800">
                  {truncateText(`${g.sourceCourseMotif} ${g.sourceCourseShort}`, 10)}
                </text>
                <text x={g.x + 7} y={g.y + 36} fill="var(--text-muted)" fontSize="12">
                  {truncateText(g.sourceLessonTitle, 11)}
                </text>
                <text x={g.x + 7} y={g.y + 54} fill={gStroke} fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="12" fontWeight="700">
                  {`${boxTxt} ↗`}
                </text>
              </g>
            );
          })}
        </>
      )}
    </g>
  );
}

export function renderCityTower(
  node: MapTowerNode,
  themeId: CityThemeId,
  uid: string,
  isDark: boolean,
  dimmed: boolean,
  inspected: boolean,
): ReactElement {
  const { l, t, w, h, ext, cx, state, box, lane } = node;
  const frontBaseY = t + h + ext;
  const isDual = lane !== 'single';
  const accent = getStateAccent(state);
  const border = getStateBorderStyle(state);
  const isDimWall = state === 'locked' || state === 'zeroHearts';

  const sideFill = isDimWall ? 'var(--skin-wall-side-dim)' : 'var(--skin-wall-side)';
  const frontFill = isDimWall ? 'var(--skin-wall-front-dim)' : 'var(--skin-wall-front)';
  const roofFill = isDimWall
    ? 'var(--skin-roof-dim)'
    : state === 'ready' || state === 'due' || inspected
      ? 'var(--skin-roof-hi)'
      : 'var(--skin-roof)';

  const showWindowRows = box >= 1 && state !== 'locked' && state !== 'zeroHearts';
  const winRows = showWindowRows ? Math.min(5, box) : 0;
  const winFill = box >= 2 && state !== 'relocked' ? 'var(--good)' : 'var(--warn)';
  const pulseWindows = box >= 2;
  const readyColor =
    themeId === 'circuitry'
      ? 'var(--neon-magenta)'
      : themeId === 'jungle-canopy'
        ? 'var(--skin-accent)'
        : 'var(--skin-accent-2)';

  const pipCount = 5;
  const pipW = isDual ? 9 : 14;
  const pipH = isDual ? 5 : 6;
  const pipGap = isDual ? 3 : 4;
  const pipStartX = isDual ? l + 12 : l + 14;
  const pipY = isDual ? t + 41 : t + 37;
  const pipAccent = box >= 2 && state !== 'relocked' ? 'var(--good)' : 'var(--warn)';

  const badgeText = getTowerBadge(node, isDual);
  const titleText = truncateText(node.title, isDual ? 14 : 25);
  const roofPath = getCityRoofShapePath(themeId, l, t, w, h, 0);
  const outerPath = getCityRoofShapePath(themeId, l, t, w, h, 4);
  const innerMasteredPath = getCityRoofShapePath(themeId, l + 4.5, t + 4.5, w - 9, h - 9, 0);
  const neonBloomAttr =
    isDark && (inspected || state === 'ready' || state === 'due' || state === 'mastered')
      ? `url(#${uid}-neon-bloom)`
      : undefined;

  const isLeftDual = isDual && lane === 'left';
  const isRightDual = isDual && lane === 'right';
  const leftPalmLen = isRightDual ? 13 : 21;
  const rightPalmLen = isLeftDual ? 13 : 21;

  return (
    <g
      key={node.lessonId}
      opacity={dimmed ? 0.24 : 1}
      style={{ transition: 'opacity 180ms ease' }}
    >
      {/* Street glow pool */}
      <ellipse
        cx={cx}
        cy={frontBaseY + 4}
        rx={w * 0.52}
        ry={isDark && state !== 'locked' ? 14 : 10}
        className={isDark && (state === 'ready' || state === 'due') ? 'street-pulse' : undefined}
        fill={isDark && state !== 'locked' ? accent : 'var(--map-road-shadow)'}
        opacity={isDark && state !== 'locked' ? 0.22 : 0.7}
        filter={isDark && state !== 'locked' ? `url(#${uid}-soft-glow)` : undefined}
      />

      {/* Jungle canopy upper drooping palm fans and lower bromeliad rosettes */}
      {themeId === 'jungle-canopy' && (
        <g opacity={isDimWall ? 0.48 : 0.96}>
          {renderDroopingPalmFan(l + 8, t + 10, -1, leftPalmLen, 'var(--skin-leaf-violet)', 'var(--skin-accent-2)')}
          {renderDroopingPalmFan(l + w - 8, t + 10, 1, rightPalmLen, 'var(--skin-leaf-violet)', 'var(--skin-accent-3)')}
          {renderNeonRosette(l + 9, frontBaseY - 6, isRightDual ? 132 : 158, leftPalmLen, 'var(--skin-leaf-deep)', 'var(--skin-accent)')}
          {renderNeonRosette(l + w - 9, frontBaseY - 6, isLeftDual ? 48 : 22, rightPalmLen, 'var(--skin-leaf-mid)', 'var(--skin-accent-2)')}
        </g>
      )}

      {/* Dark-theme holographic skyline beams */}
      {isDark && state === 'ready' && (
        <polygon
          className="beacon-float"
          points={`${l + 15},${t} ${l + w - 15},${t} ${l + w - 4},${Math.max(0, t - 44)} ${l + 4},${Math.max(0, t - 44)}`}
          fill={`url(#${uid}-beam-ready)`}
        />
      )}
      {isDark && state === 'due' && (
        <polygon
          className="beacon-float"
          points={`${l + 18},${t} ${l + w - 18},${t} ${l + w - 8},${Math.max(0, t - 38)} ${l + 8},${Math.max(0, t - 38)}`}
          fill={`url(#${uid}-beam-due)`}
        />
      )}

      {/* Theme-specific walls & facade tiers */}
      {themeId === 'circuitry' && (() => {
        const c = 9;
        const cols = isDual ? 3 : 6;
        const padX = c + 8;
        const segGap = 6;
        const segW = Math.max(8, (w - padX * 2 - segGap * (cols - 1)) / cols);
        const rowPitch = ext / Math.max(1, winRows + 0.8);
        const segH = Math.max(2.2, Math.min(3.5, rowPitch * 0.56));
        return (
          <>
            <polygon points={`${l},${t + h - c} ${l + c},${t + h} ${l + c},${frontBaseY} ${l},${frontBaseY - c}`} fill={sideFill} />
            <polygon points={`${l + w - c},${t + h} ${l + w},${t + h - c} ${l + w},${frontBaseY - c} ${l + w - c},${frontBaseY}`} fill={sideFill} />
            <polygon points={`${l + c},${t + h} ${l + w - c},${t + h} ${l + w - c},${frontBaseY} ${l + c},${frontBaseY}`} fill={frontFill} />
            {winRows > 0 &&
              Array.from({ length: winRows }, (_, f) => {
                const rowY = frontBaseY - (f + 0.9) * rowPitch;
                return Array.from({ length: cols }, (__, col) => (
                  <rect
                    key={`w-${f}-${col}`}
                    x={l + padX + col * (segW + segGap)}
                    y={rowY}
                    width={segW}
                    height={segH}
                    rx="0.8"
                    fill={winFill}
                    className={pulseWindows ? 'floor-pulse' : undefined}
                    style={pulseWindows ? { animationDelay: `${(f * 130 + col * 80) % 968}ms` } : undefined}
                    opacity={state === 'consolidating' ? 0.85 : 0.92}
                  />
                ));
              })}
            {(box >= 1 || state === 'ready') && state !== 'locked' && (
              <>
                <line x1={l + c} y1={t + h} x2={l + c} y2={frontBaseY} stroke={state === 'ready' ? 'var(--good)' : accent} strokeWidth="1.8" opacity="0.9" />
                <line x1={l + w - c} y1={t + h} x2={l + w - c} y2={frontBaseY} stroke={state === 'ready' ? 'var(--good)' : accent} strokeWidth="1.8" opacity="0.9" />
              </>
            )}
          </>
        );
      })()}

      {themeId === 'jungle-canopy' && (() => {
        const inset = 7;
        const leftP = l + inset + 3;
        const rightP = l + w - inset - 8;
        const pitch = ext / Math.max(1, winRows + 0.7);
        return (
          <>
            <rect x={l + inset} y={t + h - 2} width={w - inset * 2} height={ext + 2} rx="3" fill={frontFill} stroke={sideFill} strokeWidth="1.2" />
            <rect x={leftP} y={t + h} width="5" height={ext + 2} rx="1.2" fill="var(--skin-leaf-violet)" />
            <line x1={leftP + 0.8} y1={t + h + 1} x2={leftP + 0.8} y2={frontBaseY + 1} stroke="var(--skin-accent)" strokeWidth="1.7" strokeLinecap="round" opacity={isDimWall ? 0.45 : 0.92} />
            <rect x={rightP} y={t + h} width="5" height={ext + 2} rx="1.2" fill="var(--skin-leaf-violet)" />
            <line x1={rightP + 4.2} y1={t + h + 1} x2={rightP + 4.2} y2={frontBaseY + 1} stroke="var(--skin-accent-2)" strokeWidth="1.7" strokeLinecap="round" opacity={isDimWall ? 0.45 : 0.92} />
            {!isDual && (
              <>
                <rect x={cx - 2.2} y={t + h} width="4.4" height={ext + 2} rx="1" fill="var(--skin-leaf-violet)" opacity="0.88" />
                <line x1={cx} y1={t + h + 1} x2={cx} y2={frontBaseY + 1} stroke="var(--skin-accent-3)" strokeWidth="1.2" opacity={isDimWall ? 0.35 : 0.72} />
              </>
            )}
            {winRows > 0 &&
              Array.from({ length: winRows }, (_, f) => {
                const ry = frontBaseY - (f + 0.8) * pitch;
                return (
                  <line
                    key={`sl-${f}`}
                    x1={l + inset + 12}
                    y1={ry.toFixed(1)}
                    x2={l + w - inset - 12}
                    y2={ry.toFixed(1)}
                    stroke={winFill}
                    strokeWidth="2.5"
                    strokeDasharray="12 5"
                    strokeLinecap="round"
                    className={pulseWindows ? 'floor-pulse' : undefined}
                  />
                );
              })}
          </>
        );
      })()}

      {themeId === 'neon-zen-creek' && (() => {
        const inset = 7;
        const padX = inset + 9;
        const sw = w - padX * 2;
        const sh = Math.max(3, ext - 5);
        const sy = t + h + 2.5;
        const vCols = isDual ? 5 : 9;
        return (
          <>
            <ellipse cx={cx} cy={frontBaseY + 1.5} rx={w * 0.52} ry="5.5" fill="var(--skin-subblock)" stroke="var(--skin-accent)" strokeWidth="1" opacity="0.72" />
            <rect x={l + inset} y={t + h - 2} width={w - inset * 2} height={ext + 2} rx="2" fill={frontFill} stroke={sideFill} strokeWidth="1.2" />
            <line x1={l + inset + 2} y1={t + h} x2={l + inset + 2} y2={frontBaseY} stroke="var(--skin-accent-2)" strokeWidth="1.8" opacity="0.78" />
            <line x1={l + w - inset - 2} y1={t + h} x2={l + w - inset - 2} y2={frontBaseY} stroke="var(--skin-accent-2)" strokeWidth="1.8" opacity="0.78" />
            {winRows > 0 && (
              <>
                <rect x={l + padX} y={sy} width={sw} height={sh} rx="1" fill={winFill} opacity="0.34" className={pulseWindows ? 'floor-pulse' : undefined} />
                {Array.from({ length: vCols + 1 }, (_, v) => {
                  const vx = l + padX + (sw * v) / vCols;
                  return <line key={`sv-${v}`} x1={vx.toFixed(1)} y1={sy} x2={vx.toFixed(1)} y2={sy + sh} stroke={winFill} strokeWidth="1.1" opacity="0.9" />;
                })}
                {Array.from({ length: winRows + 1 }, (_, r) => {
                  const hy = sy + (sh * r) / winRows;
                  return <line key={`sh-${r}`} x1={l + padX} y1={hy.toFixed(1)} x2={l + padX + sw} y2={hy.toFixed(1)} stroke={winFill} strokeWidth="1.1" opacity="0.9" />;
                })}
              </>
            )}
          </>
        );
      })()}

      {themeId === 'eurorack' && (() => {
        const padX = 10;
        const usableW = w - padX * 2;
        const pitch = ext / Math.max(1, winRows + 0.7);
        return (
          <>
            <rect x={l} y={t + h} width={w} height={ext} rx="1.5" fill={frontFill} stroke={sideFill} strokeWidth="1.2" />
            <line x1={l} y1={frontBaseY} x2={l + w} y2={frontBaseY} stroke="var(--chrome)" strokeWidth="1.3" opacity="0.55" />
            {winRows > 0 &&
              Array.from({ length: winRows }, (_, f) => {
                const ry = frontBaseY - (f + 0.8) * pitch;
                if (f === winRows - 1) {
                  const q = usableW / 6;
                  return (
                    <path
                      key={`osc-${f}`}
                      d={`M ${l + padX} ${ry.toFixed(1)} Q ${(l + padX + q * 0.5).toFixed(1)} ${(ry - 3).toFixed(1)} ${(l + padX + q).toFixed(1)} ${ry.toFixed(1)} T ${(l + padX + q * 2).toFixed(1)} ${ry.toFixed(1)} T ${(l + padX + q * 3).toFixed(1)} ${ry.toFixed(1)} T ${(l + padX + q * 4).toFixed(1)} ${ry.toFixed(1)} T ${(l + padX + q * 5).toFixed(1)} ${ry.toFixed(1)} T ${(l + padX + q * 6).toFixed(1)} ${ry.toFixed(1)}`}
                      fill="none"
                      stroke={winFill}
                      strokeWidth="1.6"
                    />
                  );
                }
                return (
                  <line
                    key={`bar-${f}`}
                    x1={l + padX}
                    y1={ry.toFixed(1)}
                    x2={l + w - padX}
                    y2={ry.toFixed(1)}
                    stroke={winFill}
                    strokeWidth="2.6"
                    strokeDasharray="6 3"
                    className={pulseWindows ? 'floor-pulse' : undefined}
                  />
                );
              })}
          </>
        );
      })()}

      {themeId === 'vinyl-metro' && (() => {
        const rad = Math.min(12, h * 0.32);
        const padX = 16;
        const usableW = w - padX * 2;
        const pitch = (ext - 4) / Math.max(1, winRows + 0.4);
        return (
          <>
            <path
              d={`M ${l + 2} ${t + h - rad * 0.5} L ${l + rad} ${t + h} L ${l + w - rad} ${t + h} L ${l + w - 2} ${t + h - rad * 0.5} L ${l + w - 3} ${frontBaseY - 3} Q ${cx} ${frontBaseY + 3} ${l + 3} ${frontBaseY - 3} Z`}
              fill={frontFill}
              stroke={sideFill}
              strokeWidth="1.2"
            />
            <line x1={l + rad} y1={t + h + 2.5} x2={l + w - rad} y2={t + h + 2.5} stroke="var(--chrome-hi)" strokeWidth="1.8" strokeDasharray="2.2 4.5" opacity="0.72" />
            {winRows > 0 &&
              Array.from({ length: winRows }, (_, f) => {
                const ry = frontBaseY - 2 - (f + 0.6) * pitch;
                const fillRatio = 0.52 + ((f * 17 + box * 11) % 45) / 100;
                const barW = Math.min(usableW - 6, usableW * fillRatio);
                return (
                  <g key={`vu-${f}`}>
                    <line x1={l + padX} y1={ry.toFixed(1)} x2={(l + padX + barW).toFixed(1)} y2={ry.toFixed(1)} stroke={winFill} strokeWidth="2.5" strokeDasharray="6 2.5" className={pulseWindows ? 'floor-pulse' : undefined} />
                    <rect x={(l + padX + barW + 2.5).toFixed(1)} y={(ry - 1.2).toFixed(1)} width="3.5" height="2.6" fill="var(--skin-accent-2)" />
                  </g>
                );
              })}
          </>
        );
      })()}

      {/* Foundation strips */}
      {state === 'ready' && (
        <rect x={l + 15} y={fbY(frontBaseY)} width={w - 30} height={3.5} rx="1.5" fill={readyColor} className="floor-pulse" />
      )}
      {state === 'zeroHearts' && (
        <rect x={l + 15} y={fbY(frontBaseY)} width={w - 30} height={3.5} rx="1.5" fill="var(--bad)" opacity="0.78" />
      )}

      {/* Pulsing radar frame on due towers */}
      {state === 'due' && (
        <g className="due-radar" style={{ transformBox: 'fill-box', transformOrigin: 'center' }}>
          <path d={outerPath} fill="none" stroke="var(--good)" strokeWidth="1.6" strokeDasharray="8 4" opacity="0.88" />
        </g>
      )}

      {/* Corner lock-on brackets on ready towers */}
      {state === 'ready' && (
        <g fill="none" stroke={readyColor} strokeWidth="2.2" strokeLinecap="square">
          <path d={`M ${l - 5} ${t + 10} L ${l - 5} ${t - 5} L ${l + 10} ${t - 5}`} />
          <path d={`M ${l + w - 10} ${t - 5} L ${l + w + 5} ${t - 5} L ${l + w + 5} ${t + 10}`} />
          <path d={`M ${l - 5} ${t + h - 10} L ${l - 5} ${t + h + 5} L ${l + 10} ${t + h + 5}`} />
          <path d={`M ${l + w - 10} ${t + h + 5} L ${l + w + 5} ${t + h + 5} L ${l + w + 5} ${t + h - 10}`} />
        </g>
      )}

      {/* Horizontal rooftop deck */}
      <path
        d={roofPath}
        fill={roofFill}
        stroke={inspected ? 'var(--neon-cyan)' : accent}
        strokeWidth={inspected ? Math.max(2.6, border.width) : border.width}
        strokeDasharray={border.dash}
        filter={neonBloomAttr}
      />

      {inspected && (
        <path d={outerPath} fill="none" stroke="var(--neon-violet)" strokeWidth="1.4" opacity="0.85" />
      )}

      {state === 'mastered' && (
        <path d={innerMasteredPath} fill="none" stroke="var(--good)" strokeWidth="1.2" opacity="0.5" />
      )}

      {/* Theme rooftop hardware */}
      {themeId === 'jungle-canopy' && (
        <line x1={l + 16} y1={t + 3.5} x2={l + w - 16} y2={t + 3.5} stroke="var(--skin-accent)" strokeWidth="1.3" opacity="0.58" />
      )}
      {themeId === 'neon-zen-creek' && (
        <path d={`M ${l + 10} ${t + 4} Q ${cx} ${t + 1} ${l + w - 10} ${t + 4}`} fill="none" stroke="var(--skin-accent-2)" strokeWidth="1.3" opacity="0.7" />
      )}
      {themeId === 'eurorack' && (
        <>
          <circle cx={l + 6.5} cy={t + 6.5} r="2.1" fill="none" stroke="var(--chrome)" strokeWidth="1.1" />
          <circle cx={l + w - 6.5} cy={t + 6.5} r="2.1" fill="none" stroke="var(--chrome)" strokeWidth="1.1" />
          <circle cx={l + 6.5} cy={t + h - 6.5} r="2.1" fill="none" stroke="var(--chrome)" strokeWidth="1.1" />
          <circle cx={l + w - 6.5} cy={t + h - 6.5} r="2.1" fill="none" stroke="var(--chrome)" strokeWidth="1.1" />
          <circle cx={cx} cy={t + 4.5} r="2.8" fill="var(--skin-road-deck)" stroke="var(--chrome)" strokeWidth="1.2" />
          <circle cx={cx} cy={t + h - 4.5} r="2.8" fill="var(--skin-road-deck)" stroke="var(--chrome)" strokeWidth="1.2" />
        </>
      )}
      {themeId === 'vinyl-metro' && (
        <>
          <path d={`M ${l + 6} ${t + 12} A 18 18 0 0 0 ${l + 6} ${t + h - 12}`} fill="none" stroke="var(--skin-accent)" strokeWidth="1.2" opacity="0.58" />
          <path d={`M ${l + w - 6} ${t + 12} A 18 18 0 0 1 ${l + w - 6} ${t + h - 12}`} fill="none" stroke="var(--skin-accent-2)" strokeWidth="1.2" opacity="0.58" />
        </>
      )}

      {/* Rooftop typography */}
      {isDual ? (
        <>
          <text x={l + 12} y={t + 24} fill={state === 'locked' ? 'var(--muted)' : 'var(--text)'} fontSize="13" fontWeight="700">
            {titleText}
          </text>
          <text x={l + w - 11} y={t + 47} textAnchor="end" fill={state === 'locked' ? 'var(--muted)' : accent} fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="12" fontWeight="700">
            {badgeText}
          </text>
        </>
      ) : (
        <>
          <text x={l + 14} y={t + 23} fill={state === 'locked' ? 'var(--muted)' : 'var(--text)'} fontSize="13.5" fontWeight="700">
            {titleText}
          </text>
          <text x={l + w - 14} y={t + 23} textAnchor="end" fill={state === 'locked' ? 'var(--muted)' : accent} fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="12" fontWeight="700">
            {badgeText}
          </text>
          <text x={l + w - 14} y={t + 44} textAnchor="end" fill="var(--muted)" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="12">
            {getTowerSubLabel(node)}
          </text>
        </>
      )}

      {/* 5 rooftop Leitner pips */}
      {Array.from({ length: pipCount }, (_, i) => {
        const filled = i < box;
        return (
          <rect
            key={`pip-${i}`}
            x={pipStartX + i * (pipW + pipGap)}
            y={pipY}
            width={pipW}
            height={pipH}
            rx="1"
            fill={filled ? pipAccent : 'none'}
            stroke={filled ? pipAccent : 'var(--border-strong)'}
            strokeWidth="1"
          />
        );
      })}

      {/* Floating rooftop chips */}
      {node.drilledToday && (
        <g data-testid={`map-drilled-${node.lessonId}`}>
          <rect x={l + 6} y={t - 13} width={78} height={18} rx="4" fill="var(--bg)" stroke="var(--good)" strokeWidth="1.2" />
          <text x={l + 45} y={t} textAnchor="middle" fill="var(--good)" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="12" fontWeight="700">
            ✓ drilled
          </text>
        </g>
      )}
      {node.hiddenSideRailCount > 0 && (
        <g data-testid={`map-uplink-${node.lessonId}`}>
          <rect x={l + w - 52} y={t - 13} width={48} height={18} rx="4" fill="var(--bg)" stroke="var(--neon-violet)" strokeWidth="1.2" />
          <text x={l + w - 28} y={t} textAnchor="middle" fill="var(--neon-violet)" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="12" fontWeight="700">
            {`+${node.hiddenSideRailCount} ↗`}
          </text>
        </g>
      )}
    </g>
  );
}

function fbY(frontBaseY: number): number {
  return frontBaseY - 7;
}
