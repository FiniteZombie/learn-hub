import { useEffect, useRef } from 'react';
import type { MetroDagBlocker, MetroDagModel } from '../engine/index.ts';

export interface MetroDagDrawerProps {
  model: MetroDagModel;
  activeCourseId: string;
  onSelectStation: (courseId: string) => void;
  onSelectBlocker: (blocker: MetroDagBlocker) => void;
  onClose: () => void;
}

function octPoints(x: number, y: number, w: number, h: number, c: number): string {
  return [
    `${x + c},${y}`,
    `${x + w - c},${y}`,
    `${x + w},${y + c}`,
    `${x + w},${y + h - c}`,
    `${x + w - c},${y + h}`,
    `${x + c},${y + h}`,
    `${x},${y + h - c}`,
    `${x},${y + c}`,
  ].join(' ');
}

export function MetroDagDrawer({
  model,
  activeCourseId,
  onSelectStation,
  onSelectBlocker,
  onClose,
}: MetroDagDrawerProps) {
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const W = model.viewBoxWidth;
  const H = model.viewBoxHeight;
  const barrierEdges = model.edges.filter(
    (edge) => edge.status === 'blocking' && edge.blocker && edge.gx !== undefined && edge.gy !== undefined,
  );

  return (
    <section
      className="minimap-drawer map-glass-strong"
      data-testid="metro-dag-drawer"
      role="dialog"
      aria-modal="false"
      aria-labelledby="metro-dag-title"
    >
      <div className="minimap-head">
        <div className="minimap-title-wrap">
          <h2 id="metro-dag-title" className="minimap-title">
            metro dag // 5-city transit
          </h2>
          <p className="minimap-sub">tap any station to switch · tap ! b2 gate to jump</p>
        </div>
        <button
          ref={closeRef}
          type="button"
          className="icon-close-btn"
          data-testid="metro-dag-close"
          aria-label="close transit mini-map"
          onClick={onClose}
        >
          ×
        </button>
      </div>

      <div className="minimap-svg-stage">
        <svg className="minimap-svg" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
          {model.edges.map((edge) => {
            const isMet = edge.status === 'energized';
            const isBlk = edge.status === 'blocking';
            const col = isMet ? 'var(--good)' : isBlk ? 'var(--warn)' : 'var(--border)';
            return (
              <g key={edge.id}>
                <path
                  d={edge.path}
                  fill="none"
                  stroke="var(--map-road-deck)"
                  strokeWidth="7"
                  strokeLinejoin="miter"
                />
                <path
                  d={edge.path}
                  fill="none"
                  stroke={col}
                  strokeWidth={edge.status === 'unstarted' ? '1.8' : '2.4'}
                  strokeDasharray={isMet ? undefined : isBlk ? '6 4' : '3 5'}
                  strokeLinejoin="miter"
                  opacity={edge.status === 'unstarted' ? '0.62' : '0.94'}
                />
                {isMet && (
                  <path
                    d={edge.path}
                    className="traffic-a"
                    fill="none"
                    stroke="var(--text)"
                    strokeWidth="2"
                    strokeDasharray="10 130"
                    strokeLinecap="round"
                  />
                )}
              </g>
            );
          })}

          {model.stations.map((station) => {
            const isAct = station.courseId === activeCourseId;
            const isBlk = station.crossBlockedCount > 0;
            const isUpcoming = !station.isLive;
            const stroke = isAct
              ? 'var(--good)'
              : isBlk
                ? 'var(--warn)'
                : isUpcoming
                  ? 'var(--border)'
                  : 'var(--good)';
            const fill = isAct
              ? 'var(--good-bg-solid)'
              : isUpcoming
                ? 'var(--surface)'
                : 'var(--surface-elevated)';
            const pct =
              station.totalCount > 0
                ? Math.max(0.08, station.completedCount / station.totalCount)
                : 0;
            const rightTxt = !station.isLive
              ? 'soon'
              : station.dueCount > 0
                ? `●${station.dueCount}`
                : isBlk
                  ? '!b2'
                  : `${station.completedCount}/${station.totalCount}`;
            const rightCol = !station.isLive
              ? 'var(--muted)'
              : station.dueCount > 0
                ? 'var(--good)'
                : isBlk
                  ? 'var(--warn)'
                  : 'var(--muted)';

            return (
              <g key={station.courseId} opacity={isUpcoming && !isAct ? 0.8 : 1}>
                <polygon
                  points={octPoints(station.x, station.y, station.w, station.h, 7)}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={isAct ? 2.4 : 1.5}
                  strokeDasharray={
                    (isBlk || isUpcoming) && !isAct ? '5 3' : undefined
                  }
                />
                <text
                  x={station.x + 10}
                  y={station.y + 22}
                  fill="var(--text)"
                  fontSize="12.5"
                  fontWeight="800"
                >
                  {`${station.motif} ${station.shortTitle}`}
                </text>
                <text
                  x={station.x + station.w - 10}
                  y={station.y + 22}
                  textAnchor="end"
                  fill={rightCol}
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  fontSize="12"
                  fontWeight="800"
                >
                  {rightTxt}
                </text>
                <rect
                  x={station.x + 10}
                  y={station.y + 33}
                  width={station.w - 20}
                  height="5"
                  rx="2.5"
                  fill="var(--border-subtle)"
                />
                {pct > 0 && (
                  <rect
                    x={station.x + 10}
                    y={station.y + 33}
                    width={Math.round((station.w - 20) * pct)}
                    height="5"
                    rx="2.5"
                    fill={isBlk ? 'var(--warn)' : 'var(--good)'}
                  />
                )}
              </g>
            );
          })}

          {barrierEdges.map((edge) => (
            <g key={`gate-${edge.id}`} transform={`translate(${edge.gx}, ${edge.gy})`}>
              <polygon
                points="-24,-10 24,-10 28,-6 28,6 24,10 -24,10 -28,6 -28,-6"
                fill="var(--warn-bg-solid)"
                stroke="var(--warn)"
                strokeWidth="1.6"
              />
              <text
                x="0"
                y="4"
                textAnchor="middle"
                fill="var(--warn)"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                fontSize="12"
                fontWeight="800"
              >
                ! b2
              </text>
            </g>
          ))}
        </svg>

        <div className="minimap-hit-layer">
          {model.stations.map((station) => (
            <button
              key={station.courseId}
              type="button"
              className="minimap-hit-btn"
              data-testid={`metro-dag-station-${station.courseId}`}
              aria-label={`switch to ${station.title}${!station.isLive ? ', upcoming' : ''}`}
              aria-current={station.courseId === activeCourseId ? 'true' : undefined}
              style={{
                left: `${(station.x / W) * 100}%`,
                top: `${(station.y / H) * 100}%`,
                width: `${(station.w / W) * 100}%`,
                height: `${(station.h / H) * 100}%`,
              }}
              onClick={() => onSelectStation(station.courseId)}
            >
              <span className="sr-only">{station.shortTitle}</span>
            </button>
          ))}

          {barrierEdges.map((edge) => {
            const bw = 56;
            const bh = 48;
            const bx = Math.max(0, Math.min(W - bw, (edge.gx ?? 0) - bw / 2));
            const by = Math.max(0, Math.min(H - bh, (edge.gy ?? 0) - bh / 2));
            const blocker = edge.blocker!;
            return (
              <button
                key={`gate-hit-${edge.id}`}
                type="button"
                className="minimap-hit-btn"
                data-testid={`metro-dag-gate-${edge.id}`}
                aria-label={`jump to blocking prerequisite ${blocker.conceptTitle} in ${blocker.targetCourseId}`}
                style={{
                  left: `${(bx / W) * 100}%`,
                  top: `${(by / H) * 100}%`,
                  width: `${(bw / W) * 100}%`,
                  height: `${(bh / H) * 100}%`,
                }}
                onClick={() => onSelectBlocker(blocker)}
              >
                <span className="sr-only">{`unblock ${blocker.conceptTitle}`}</span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
