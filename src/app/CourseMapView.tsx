import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { CourseMapModel, MapEdge, MapTowerNode, MapTowerState } from '../engine/index.ts';
import type { ResolvedTheme } from './theme.ts';

export interface CourseMapScrollRequest {
  lessonId: string;
  seq: number;
}

export interface CourseMapViewProps {
  model: CourseMapModel;
  resolvedTheme: ResolvedTheme;
  inspectedLessonId: string | null;
  hydrated: boolean;
  onSelectTower: (lessonId: string) => void;
  onDismissInspect?: () => void;
  onMapBackgroundTap?: () => void;
  topOverlay?: ReactNode;
  bottomOverlay?: ReactNode;
  topInsetSvg?: number;
  bottomInsetSvg?: number;
  scrollRequest?: CourseMapScrollRequest | null;
}

function truncateText(text: string, maxChars: number): string {
  const lower = text.toLowerCase();
  if (lower.length <= maxChars) {
    return lower;
  }
  return `${lower.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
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

function getStateAccent(state: MapTowerState): string {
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
      return 'prereq needed';
    case 'relocked':
      return 'prereq < box 2';
  }
}

function getTowerAriaLabel(node: MapTowerNode): string {
  const parts = [node.title, node.state === 'zeroHearts' ? '0 hearts' : node.state];
  if (node.box > 0) {
    parts.push(`box ${node.box} of 5`);
  }
  if (node.isDueNow) {
    parts.push('due now');
  } else if (node.dueLabel && node.completed) {
    parts.push(`next review ${node.dueLabel}`);
  }
  if (node.drilledToday) {
    parts.push('drilled today');
  }
  if (node.hiddenSideRailCount > 0) {
    parts.push(`${node.hiddenSideRailCount} cross-link`);
  }
  return parts.join(', ');
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

function formatSectorCode(num: number): string {
  return String(num).padStart(2, '0');
}

function edgeColor(status: MapEdge['status']): string {
  if (status === 'energized') return 'var(--good)';
  if (status === 'blocking') return 'var(--warn)';
  return 'var(--border)';
}

export function CourseMapView({
  model,
  resolvedTheme,
  inspectedLessonId,
  hydrated,
  onSelectTower,
  onDismissInspect,
  onMapBackgroundTap,
  topOverlay,
  bottomOverlay,
  topInsetSvg,
  bottomInsetSvg,
  scrollRequest,
}: CourseMapViewProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const lastFocusedIdRef = useRef<string | null>(null);
  const lastInspectedIdRef = useRef<string | null>(null);
  const lastScrollSeqRef = useRef<number>(-1);
  const [showRecenter, setShowRecenter] = useState(false);
  const [sectorOpen, setSectorOpen] = useState(false);
  const [activeSectorId, setActiveSectorId] = useState<string>(
    () => model.sectors[0]?.unitId ?? model.upcomingSectors[0]?.unitId ?? '',
  );

  const hasTopOverlay = Boolean(topOverlay);
  const effectiveTopInset = topInsetSvg ?? (hasTopOverlay ? 68 : 12);
  const effectiveBottomInset = bottomInsetSvg ?? 156;
  const totalViewBoxHeight = model.viewBoxHeight + effectiveTopInset + effectiveBottomInset;

  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const isoMinorId = `${uid}-iso-minor`;
  const isoMajorId = `${uid}-iso-major`;
  const softGlowId = `${uid}-soft-glow`;
  const neonBloomId = `${uid}-neon-bloom`;
  const beamReadyId = `${uid}-beam-ready`;
  const beamDueId = `${uid}-beam-due`;
  const isDark = resolvedTheme === 'dark';

  const nodeById = useMemo(
    () => new Map(model.nodes.map((node) => [node.lessonId, node])),
    [model.nodes],
  );

  const focusNode = useMemo(
    () => nodeById.get(model.focusLessonId) ?? model.nodes[0],
    [model.focusLessonId, model.nodes, nodeById],
  );

  const sectorButtons = useMemo(
    () => [
      ...model.sectors.map((sector) => ({
        unitId: sector.unitId,
        sectorNumber: sector.sectorNumber,
        label: formatSectorCode(sector.sectorNumber),
        title: sector.title,
        y: sector.y,
        upcoming: false,
        dueCount: sector.dueCount,
      })),
      ...model.upcomingSectors.map((sector) => ({
        unitId: sector.unitId,
        sectorNumber: sector.sectorNumber,
        label: formatSectorCode(sector.sectorNumber),
        title: `${sector.title} (upcoming)`,
        y: sector.y,
        upcoming: true,
        dueCount: 0,
      })),
    ],
    [model.sectors, model.upcomingSectors],
  );

  const { connectedNodeIds, connectedLocalEdgeIds, activeSideRailEdges } = useMemo(() => {
    if (!inspectedLessonId) {
      return {
        connectedNodeIds: null,
        connectedLocalEdgeIds: null,
        activeSideRailEdges: [] as MapEdge[],
      };
    }
    const nodeIds = new Set<string>([inspectedLessonId]);
    const localIds = new Set<string>();
    const sideRails: MapEdge[] = [];
    for (const edge of model.edges) {
      if (edge.fromLessonId === inspectedLessonId || edge.toLessonId === inspectedLessonId) {
        nodeIds.add(edge.fromLessonId);
        nodeIds.add(edge.toLessonId);
        if (edge.kind === 'local') {
          localIds.add(edge.id);
        } else {
          sideRails.push(edge);
        }
      }
    }
    return {
      connectedNodeIds: nodeIds,
      connectedLocalEdgeIds: localIds,
      activeSideRailEdges: sideRails,
    };
  }, [inspectedLessonId, model.edges]);

  const updateScrollIndicators = useCallback(() => {
    const el = viewportRef.current;
    if (!el || el.clientWidth === 0 || el.clientHeight === 0) {
      setShowRecenter(false);
      return;
    }
    const scale = el.clientWidth / model.viewBoxWidth;
    if (sectorButtons.length > 0) {
      const probeSvgY = (el.scrollTop + el.clientHeight * 0.36) / scale - effectiveTopInset;
      let current = sectorButtons[0]!.unitId;
      for (const sec of sectorButtons) {
        if (sec.y <= probeSvgY) {
          current = sec.unitId;
        }
      }
      setActiveSectorId((prev) => (prev === current ? prev : current));
    }
    if (!focusNode) {
      setShowRecenter(false);
      return;
    }
    const nodeTop = (focusNode.t + effectiveTopInset) * scale;
    const nodeBottom = (focusNode.t + focusNode.h + focusNode.ext + effectiveTopInset) * scale;
    const viewTop = el.scrollTop + (hasTopOverlay ? 56 : 8);
    const viewBottom = el.scrollTop + el.clientHeight - 110;
    const visiblePx = Math.min(nodeBottom, viewBottom) - Math.max(nodeTop, viewTop);
    setShowRecenter(visiblePx < Math.min(28, (nodeBottom - nodeTop) * 0.5));
  }, [effectiveTopInset, focusNode, hasTopOverlay, model.viewBoxWidth, sectorButtons]);

  const scrollNodeToFraction = useCallback(
    (node: MapTowerNode, fraction: number, behavior: ScrollBehavior) => {
      const el = viewportRef.current;
      if (!el || el.clientWidth === 0) return;
      const scale = el.clientWidth / model.viewBoxWidth;
      const midPx = (node.t + (node.h + node.ext) / 2 + effectiveTopInset) * scale;
      const rawTop = midPx - el.clientHeight * fraction;
      const maxTop = Math.max(0, el.scrollHeight - el.clientHeight);
      const clampedTop = Math.max(0, Math.min(maxTop, rawTop));
      const effectiveBehavior: ScrollBehavior = prefersReducedMotion() ? 'auto' : behavior;
      el.scrollTo({ top: clampedTop, behavior: effectiveBehavior });
      if (effectiveBehavior === 'auto') {
        updateScrollIndicators();
      }
    },
    [effectiveTopInset, model.viewBoxWidth, updateScrollIndicators],
  );

  const scrollSectorToTop = useCallback(
    (secY: number, behavior: ScrollBehavior) => {
      const el = viewportRef.current;
      if (!el || el.clientWidth === 0) return;
      const scale = el.clientWidth / model.viewBoxWidth;
      const topClearancePx = hasTopOverlay ? 68 : 12;
      const rawTop = (secY + effectiveTopInset) * scale - topClearancePx;
      const maxTop = Math.max(0, el.scrollHeight - el.clientHeight);
      const clampedTop = Math.max(0, Math.min(maxTop, rawTop));
      const effectiveBehavior: ScrollBehavior = prefersReducedMotion() ? 'auto' : behavior;
      el.scrollTo({ top: clampedTop, behavior: effectiveBehavior });
      if (effectiveBehavior === 'auto') {
        updateScrollIndicators();
      }
    },
    [effectiveTopInset, hasTopOverlay, model.viewBoxWidth, updateScrollIndicators],
  );

  // Auto-center active frontier tower on initial hydrated mount and when focusLessonId changes.
  useEffect(() => {
    if (!hydrated || !focusNode) return;
    if (lastFocusedIdRef.current === focusNode.lessonId) return;
    const frame = window.requestAnimationFrame(() => {
      lastFocusedIdRef.current = focusNode.lessonId;
      scrollNodeToFraction(focusNode, 0.42, 'auto');
      updateScrollIndicators();
    });
    return () => {
      window.cancelAnimationFrame(frame);
    };
  }, [focusNode, hydrated, scrollNodeToFraction, updateScrollIndicators]);

  // Auto-pan inspected tower into the clear upper window above the non-occluding Peek Bar.
  useEffect(() => {
    if (!inspectedLessonId) {
      lastInspectedIdRef.current = null;
      return;
    }
    if (inspectedLessonId === lastInspectedIdRef.current) return;
    setSectorOpen(false);
    const target = nodeById.get(inspectedLessonId);
    if (!target) return;
    const frame = window.requestAnimationFrame(() => {
      lastInspectedIdRef.current = inspectedLessonId;
      scrollNodeToFraction(target, 0.35, 'smooth');
    });
    return () => {
      window.cancelAnimationFrame(frame);
    };
  }, [inspectedLessonId, nodeById, scrollNodeToFraction]);

  useEffect(() => {
    if (!scrollRequest || scrollRequest.seq === lastScrollSeqRef.current) return;
    lastScrollSeqRef.current = scrollRequest.seq;
    const target = nodeById.get(scrollRequest.lessonId);
    if (!target) return;
    scrollNodeToFraction(target, inspectedLessonId ? 0.35 : 0.42, 'smooth');
  }, [inspectedLessonId, nodeById, scrollNodeToFraction, scrollRequest]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onScroll = () => updateScrollIndicators();
    const onResize = () => updateScrollIndicators();
    el.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    updateScrollIndicators();
    return () => {
      el.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
    };
  }, [updateScrollIndicators]);

  useEffect(() => {
    if (!sectorOpen || inspectedLessonId) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setSectorOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [inspectedLessonId, sectorOpen]);

  const liveRailStartY = model.sectors[0]?.y ?? 14;
  const liveRailEndY = useMemo(() => {
    let maxY = liveRailStartY + 80;
    for (const node of model.nodes) {
      maxY = Math.max(maxY, node.t + node.h + node.ext + 14);
    }
    return maxY;
  }, [liveRailStartY, model.nodes]);

  const localEdges = useMemo(
    () => model.edges.filter((edge) => edge.kind === 'local'),
    [model.edges],
  );

  const activeSector =
    sectorButtons.find((sec) => sec.unitId === activeSectorId) ?? sectorButtons[0];

  return (
    <div className="course-map-stage">
      <div
        ref={viewportRef}
        className="course-map-viewport"
        data-testid="course-map-viewport"
        onContextMenu={(event) => event.preventDefault()}
      >
        <div
          className="course-map-canvas"
          style={{ aspectRatio: `${model.viewBoxWidth} / ${totalViewBoxHeight}` }}
          onClick={() => {
            setSectorOpen(false);
            onMapBackgroundTap?.();
            if (inspectedLessonId) {
              onDismissInspect?.();
            }
          }}
        >
          <svg
            aria-hidden="true"
            className="course-map-svg"
            viewBox={`0 ${-effectiveTopInset} ${model.viewBoxWidth} ${totalViewBoxHeight}`}
            preserveAspectRatio="xMidYMin meet"
            data-bloom-enabled={isDark ? 'true' : 'false'}
          >
            <defs>
              <pattern id={isoMinorId} width="64" height="32" patternUnits="userSpaceOnUse">
                <path
                  d="M 0 16 L 32 0 L 64 16 L 32 32 Z"
                  fill="none"
                  stroke="var(--map-iso-line)"
                  strokeWidth="1"
                />
              </pattern>
              <pattern id={isoMajorId} width="128" height="64" patternUnits="userSpaceOnUse">
                <path
                  d="M 0 32 L 64 0 L 128 32 L 64 64 Z"
                  fill="none"
                  stroke="var(--map-iso-major)"
                  strokeWidth="1.2"
                />
              </pattern>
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
                    <stop offset="0%" stopColor="var(--neon-magenta)" stopOpacity="0.34" />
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

            {/* 1. Background 2:1 pixel-isometric diamond street grid */}
            <rect
              y={-effectiveTopInset}
              width={model.viewBoxWidth}
              height={totalViewBoxHeight}
              fill="var(--bg)"
            />
            <rect
              y={-effectiveTopInset}
              width={model.viewBoxWidth}
              height={totalViewBoxHeight}
              fill={`url(#${isoMinorId})`}
            />
            <rect
              y={-effectiveTopInset}
              width={model.viewBoxWidth}
              height={totalViewBoxHeight}
              fill={`url(#${isoMajorId})`}
            />

              {/* 2. Recessed sub-block plinths beneath highway plazas */}
              <g opacity="0.56">
                {model.subBlocks.map((block, idx) => {
                  const { cx, cy, rx, ry, h } = block;
                  return (
                    <g key={`sub-${idx}`}>
                      <polygon
                        points={`${cx - rx},${cy} ${cx},${cy + ry} ${cx},${cy + ry + h} ${cx - rx},${cy + h}`}
                        fill="var(--map-wall-side-dim)"
                      />
                      <polygon
                        points={`${cx},${cy + ry} ${cx + rx},${cy} ${cx + rx},${cy + h} ${cx},${cy + ry + h}`}
                        fill="var(--map-wall-front-dim)"
                      />
                      <polygon
                        points={`${cx},${cy - ry} ${cx + rx},${cy} ${cx},${cy + ry} ${cx - rx},${cy}`}
                        fill="var(--map-subblock)"
                        stroke="var(--map-subblock-edge)"
                        strokeWidth="1"
                      />
                    </g>
                  );
                })}
              </g>

              {/* 3. Outer perimeter side-rail guide tracks */}
              <g>
                <line
                  x1="8"
                  y1={liveRailStartY}
                  x2="8"
                  y2={liveRailEndY}
                  stroke="var(--border-subtle)"
                  strokeWidth="1"
                  strokeDasharray="3 6"
                />
                <line
                  x1="352"
                  y1={liveRailStartY}
                  x2="352"
                  y2={liveRailEndY}
                  stroke="var(--border-subtle)"
                  strokeWidth="1"
                  strokeDasharray="3 6"
                />
              </g>

              {/* 4. Wide 26 px multi-lane 45-degree PCB circuit-bus expressway roads */}
              <g>
                {localEdges.map((edge) => {
                  if (
                    !edge.centerPath ||
                    !edge.curbLeftPath ||
                    !edge.curbRightPath ||
                    !edge.laneLeftPath ||
                    !edge.laneRightPath
                  ) {
                    return null;
                  }
                  const dimmed =
                    connectedLocalEdgeIds !== null && !connectedLocalEdgeIds.has(edge.id);
                  const stroke = edgeColor(edge.status);
                  const midX = (edge.startX + edge.endX) / 2;
                  const midY = (edge.startY + edge.endY) / 2;
                  const isBlocking = edge.status === 'blocking';
                  const isEnergized = edge.status === 'energized';

                  return (
                    <g
                      key={edge.id}
                      data-testid={`map-road-${edge.id}`}
                      data-road-status={edge.status}
                      data-dimmed={dimmed ? 'true' : 'false'}
                      opacity={dimmed ? 0.24 : 1}
                      style={{ transition: 'opacity 180ms ease' }}
                    >
                      <path
                        d={edge.centerPath}
                        transform="translate(0, 4)"
                        fill="none"
                        stroke="var(--map-road-shadow)"
                        strokeWidth="30"
                        strokeLinecap="butt"
                        strokeLinejoin="miter"
                      />
                      <path
                        d={edge.centerPath}
                        fill="none"
                        stroke="var(--map-road-deck)"
                        strokeWidth="26"
                        strokeLinecap="butt"
                        strokeLinejoin="miter"
                      />
                      <path
                        d={edge.curbLeftPath}
                        fill="none"
                        stroke={stroke}
                        strokeWidth={isEnergized ? 1.4 : 1.2}
                        strokeDasharray={isBlocking ? '6 4' : undefined}
                        opacity={edge.status === 'unstarted' ? 0.6 : 0.9}
                      />
                      <path
                        d={edge.curbRightPath}
                        fill="none"
                        stroke={stroke}
                        strokeWidth={isEnergized ? 1.4 : 1.2}
                        strokeDasharray={isBlocking ? '6 4' : undefined}
                        opacity={edge.status === 'unstarted' ? 0.6 : 0.9}
                      />
                      <path
                        d={edge.laneLeftPath}
                        fill="none"
                        stroke={stroke}
                        strokeWidth={isEnergized ? 2.2 : 1.8}
                        strokeDasharray={isEnergized ? undefined : isBlocking ? '6 4' : '4 6'}
                        opacity={edge.status === 'unstarted' ? 0.45 : 0.92}
                      />
                      <path
                        d={edge.laneRightPath}
                        fill="none"
                        stroke={stroke}
                        strokeWidth={isEnergized ? 2.2 : 1.8}
                        strokeDasharray={isEnergized ? undefined : isBlocking ? '6 4' : '4 6'}
                        opacity={edge.status === 'unstarted' ? 0.45 : 0.92}
                      />
                      <path
                        d={edge.centerPath}
                        fill="none"
                        stroke={edge.status === 'unstarted' ? 'var(--border)' : stroke}
                        strokeWidth="1.15"
                        strokeDasharray="4 6"
                        opacity={edge.status === 'unstarted' ? 0.4 : 0.65}
                      />

                      {[-6, 0, 6].map((off) => {
                        const padW = off === 0 ? 3 : 4;
                        return (
                          <g key={`pad-${off}`} fill={stroke} opacity={edge.status === 'unstarted' ? 0.5 : 0.95}>
                            <rect
                              x={edge.startX + off - padW / 2}
                              y={edge.startY - 0.5}
                              width={padW}
                              height={5}
                              rx="1"
                            />
                            <rect
                              x={edge.endX + off - padW / 2}
                              y={edge.endY - 4.5}
                              width={padW}
                              height={5}
                              rx="1"
                            />
                          </g>
                        );
                      })}

                      {isEnergized && (
                        <>
                          <path
                            d={edge.laneLeftPath}
                            className="traffic-a"
                            fill="none"
                            stroke="var(--text)"
                            strokeWidth="2.1"
                            strokeLinecap="round"
                            strokeDasharray="16 124"
                            opacity="0.92"
                          />
                          <path
                            d={edge.laneRightPath}
                            className="traffic-b"
                            fill="none"
                            stroke="var(--text)"
                            strokeWidth="2.1"
                            strokeLinecap="round"
                            strokeDasharray="16 152"
                            style={{ animationDelay: '-0.7s' }}
                            opacity="0.86"
                          />
                        </>
                      )}

                      {isBlocking && (
                        <>
                          <path
                            d={edge.laneLeftPath}
                            className="barrier-flow"
                            fill="none"
                            stroke="var(--warn)"
                            strokeWidth="2.4"
                            strokeDasharray="6 6"
                          />
                          <path
                            d={edge.laneRightPath}
                            className="barrier-flow"
                            fill="none"
                            stroke="var(--warn)"
                            strokeWidth="2.4"
                            strokeDasharray="6 6"
                          />
                          <g transform={`translate(${midX}, ${midY})`}>
                            <polygon
                              points="-26,-11 26,-11 31,-6 31,6 26,11 -26,11 -31,6 -31,-6"
                              fill="var(--bg)"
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
                              fontWeight="700"
                            >
                              ! box 2
                            </text>
                          </g>
                        </>
                      )}
                    </g>
                  );
                })}
              </g>

              {/* 5. Ignited violet perimeter side-rail beams (active on tower inspection) */}
              {activeSideRailEdges.length > 0 && (
                <g>
                  {activeSideRailEdges.map((edge) => {
                    if (!edge.centerPath) return null;
                    return (
                      <g key={`rail-${edge.id}`} data-testid={`map-siderail-active-${edge.id}`}>
                        <path
                          d={edge.centerPath}
                          fill="none"
                          stroke="var(--map-road-deck)"
                          strokeWidth="9"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <path
                          d={edge.centerPath}
                          fill="none"
                          stroke="var(--neon-violet)"
                          strokeWidth="3"
                          strokeDasharray="8 5"
                          strokeLinejoin="round"
                          filter={isDark ? `url(#${neonBloomId})` : undefined}
                        />
                        <path
                          d={edge.centerPath}
                          className="traffic-a"
                          fill="none"
                          stroke="var(--text)"
                          strokeWidth="2"
                          strokeDasharray="16 124"
                          strokeLinecap="round"
                          opacity="0.92"
                        />
                      </g>
                    );
                  })}
                </g>
              )}

              {/* 6. Sector Overpass Headers & Upcoming Horizon District Blocks */}
              <g>
                {model.sectors.map((sector) => {
                  const l = 24;
                  const w = 312;
                  const h = sector.h;
                  const ext = sector.ext;
                  const c = 8;
                  const t = sector.y;
                  const frontBaseY = t + h + ext;
                  const ratio =
                    sector.totalCount > 0 ? Math.min(1, sector.completedCount / sector.totalCount) : 0;
                  const progressW = Math.max(ratio > 0 ? 10 : 0, Math.round(288 * ratio));
                  return (
                    <g
                      key={sector.unitId}
                      opacity={inspectedLessonId ? 0.52 : 1}
                      style={{ transition: 'opacity 180ms ease' }}
                    >
                      <polygon
                        points={`${l},${t + h - c} ${l + c},${t + h} ${l + c},${frontBaseY} ${l},${frontBaseY - c}`}
                        fill="var(--map-wall-side)"
                      />
                      <polygon
                        points={`${l + w - c},${t + h} ${l + w},${t + h - c} ${l + w},${frontBaseY - c} ${l + w - c},${frontBaseY}`}
                        fill="var(--map-wall-side)"
                      />
                      <polygon
                        points={`${l + c},${t + h} ${l + w - c},${t + h} ${l + w - c},${frontBaseY} ${l + c},${frontBaseY}`}
                        fill="var(--map-wall-front)"
                      />
                      <polygon
                        points={roofPoints(l, t, w, h, c)}
                        fill="var(--map-rooftop-hi)"
                        stroke="var(--good)"
                        strokeWidth="1.5"
                      />
                      <text
                        x={l + 12}
                        y={t + 21}
                        fill="var(--text)"
                        fontSize="12"
                        fontWeight="700"
                      >
                        {truncateText(
                          `sector ${formatSectorCode(sector.sectorNumber)} // ${sector.title}`,
                          36,
                        )}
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
                      <rect
                        x={l + 12}
                        y={t + 30}
                        width={288}
                        height={5.5}
                        rx="2.75"
                        fill="var(--border-subtle)"
                      />
                      {progressW > 0 && (
                        <rect
                          x={l + 12}
                          y={t + 30}
                          width={progressW}
                          height={5.5}
                          rx="2.75"
                          fill="var(--good)"
                        />
                      )}
                    </g>
                  );
                })}

                {model.upcomingDividerY !== undefined && (
                  <g opacity={inspectedLessonId ? 0.4 : 1}>
                    <line
                      x1="24"
                      y1={model.upcomingDividerY}
                      x2="336"
                      y2={model.upcomingDividerY}
                      stroke="var(--border)"
                      strokeWidth="1.2"
                      strokeDasharray="6 4"
                    />
                    <rect x="108" y={model.upcomingDividerY - 10} width="144" height="20" rx="4" fill="var(--bg)" />
                    <text
                      x="180"
                      y={model.upcomingDividerY + 4}
                      textAnchor="middle"
                      fill="var(--muted)"
                      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                      fontSize="12"
                      fontWeight="600"
                    >
                      upcoming districts
                    </text>
                  </g>
                )}

                {model.upcomingSectors.map((sector) => {
                  const l = 24;
                  const w = 312;
                  const h = sector.h;
                  const ext = sector.ext;
                  const c = 8;
                  const t = sector.y;
                  const frontBaseY = t + h + ext;
                  return (
                    <g
                      key={sector.unitId}
                      data-testid={`map-upcoming-${sector.unitId}`}
                      opacity={inspectedLessonId ? 0.32 : 1}
                    >
                      <polygon
                        points={`${l},${t + h - c} ${l + c},${t + h} ${l + c},${frontBaseY} ${l},${frontBaseY - c}`}
                        fill="var(--map-wall-side-dim)"
                      />
                      <polygon
                        points={`${l + w - c},${t + h} ${l + w},${t + h - c} ${l + w},${frontBaseY - c} ${l + w - c},${frontBaseY}`}
                        fill="var(--map-wall-side-dim)"
                      />
                      <polygon
                        points={`${l + c},${t + h} ${l + w - c},${t + h} ${l + w - c},${frontBaseY} ${l + c},${frontBaseY}`}
                        fill="var(--map-wall-front-dim)"
                      />
                      <polygon
                        points={roofPoints(l, t, w, h, c)}
                        fill="var(--map-rooftop-dim)"
                        stroke="var(--border)"
                        strokeWidth="1.3"
                        strokeDasharray="5 4"
                      />
                      <text
                        x={l + 14}
                        y={t + 20}
                        fill="var(--muted)"
                        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                        fontSize="12"
                        fontWeight="600"
                      >
                        {`sector ${formatSectorCode(sector.sectorNumber)} // upcoming`}
                      </text>
                      <text
                        x={l + w - 14}
                        y={t + 20}
                        textAnchor="end"
                        fill="var(--muted)"
                        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                        fontSize="12"
                        fontWeight="600"
                      >
                        {`${sector.lessonCount} lessons`}
                      </text>
                      <text
                        x={l + 14}
                        y={t + 40}
                        fill="var(--text-muted)"
                        fontSize="13.5"
                        fontWeight="700"
                      >
                        {truncateText(sector.title, 33)}
                      </text>
                      <text x={l + 14} y={t + 58} fill="var(--muted)" fontSize="12">
                        {truncateText(sector.summary, 39)}
                      </text>
                    </g>
                  );
                })}
              </g>

              {/* 7. Symmetric 3-facet extruded skyscraper towers */}
              <g>
                {model.nodes.map((node) => {
                  const { l, t, w, h, ext, cx } = node;
                  const c = 9;
                  const frontBaseY = t + h + ext;
                  const isDual = node.lane !== 'single';
                  const dimmed = connectedNodeIds !== null && !connectedNodeIds.has(node.lessonId);
                  const inspected = inspectedLessonId === node.lessonId;
                  const accent = getStateAccent(node.state);
                  const border = getStateBorderStyle(node.state);
                  const isDimWall = node.state === 'locked' || node.state === 'zeroHearts';

                  const sideWallFill = isDimWall
                    ? 'var(--map-wall-side-dim)'
                    : 'var(--map-wall-side)';
                  const frontWallFill = isDimWall
                    ? 'var(--map-wall-front-dim)'
                    : 'var(--map-wall-front)';
                  const roofFill = isDimWall
                    ? 'var(--map-rooftop-dim)'
                    : node.state === 'ready' || node.state === 'due' || inspected
                      ? 'var(--map-rooftop-hi)'
                      : 'var(--map-rooftop)';

                  const showWindowRows = node.box >= 1 && node.state !== 'locked' && node.state !== 'zeroHearts';
                  const windowRows = showWindowRows ? Math.min(5, node.box) : 0;
                  const cols = isDual ? 3 : 6;
                  const padX = c + 8;
                  const segGap = 6;
                  const usableW = w - padX * 2;
                  const segW = Math.max(8, (usableW - segGap * (cols - 1)) / cols);
                  const rowPitch = ext / Math.max(1, windowRows + 0.8);
                  const segH = Math.max(2.2, Math.min(3.5, rowPitch * 0.56));
                  const windowFill = node.box >= 2 ? 'var(--good)' : 'var(--warn)';
                  const pulseWindows = node.box >= 2;

                  const pipCount = 5;
                  const pipW = isDual ? 9 : 14;
                  const pipH = isDual ? 5 : 6;
                  const pipGap = isDual ? 3 : 4;
                  const pipStartX = isDual ? l + 12 : l + 14;
                  const pipY = isDual ? t + 41 : t + 37;
                  const pipAccent = node.box >= 2 ? 'var(--good)' : 'var(--warn)';

                  const badgeText = getTowerBadge(node, isDual);
                  const titleText = truncateText(node.title, isDual ? 15 : 26);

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
                        ry={isDark && node.state !== 'locked' ? 14 : 10}
                        className={
                          isDark && (node.state === 'ready' || node.state === 'due')
                            ? 'street-pulse'
                            : undefined
                        }
                        fill={
                          isDark && node.state !== 'locked'
                            ? accent
                            : 'var(--map-road-shadow)'
                        }
                        opacity={isDark && node.state !== 'locked' ? 0.22 : 0.7}
                        filter={isDark && node.state !== 'locked' ? `url(#${softGlowId})` : undefined}
                      />

                      {/* Dark-theme holographic skyline beams for active frontier & due towers */}
                      {isDark && node.state === 'ready' && (
                        <polygon
                          className="beacon-float"
                          points={`${l + c + 6},${t} ${l + w - c - 6},${t} ${l + w - c + 10},${Math.max(0, t - 46)} ${l + c - 10},${Math.max(0, t - 46)}`}
                          fill={`url(#${beamReadyId})`}
                        />
                      )}
                      {isDark && node.state === 'due' && (
                        <polygon
                          className="beacon-float"
                          points={`${l + c + 10},${t} ${l + w - c - 10},${t} ${l + w - c + 6},${Math.max(0, t - 40)} ${l + c - 6},${Math.max(0, t - 40)}`}
                          fill={`url(#${beamDueId})`}
                        />
                      )}

                      {/* Symmetric 3-facet extruded facade */}
                      <polygon
                        points={`${l},${t + h - c} ${l + c},${t + h} ${l + c},${frontBaseY} ${l},${frontBaseY - c}`}
                        fill={sideWallFill}
                      />
                      <polygon
                        points={`${l + w - c},${t + h} ${l + w},${t + h - c} ${l + w},${frontBaseY - c} ${l + w - c},${frontBaseY}`}
                        fill={sideWallFill}
                      />
                      <polygon
                        points={`${l + c},${t + h} ${l + w - c},${t + h} ${l + w - c},${frontBaseY} ${l + c},${frontBaseY}`}
                        fill={frontWallFill}
                      />

                      {/* Facade window tiers */}
                      {windowRows > 0 &&
                        Array.from({ length: windowRows }, (_, f) => {
                          const rowY = frontBaseY - (f + 0.9) * rowPitch;
                          return Array.from({ length: cols }, (__, col) => (
                            <rect
                              key={`w-${f}-${col}`}
                              x={l + padX + col * (segW + segGap)}
                              y={rowY}
                              width={segW}
                              height={segH}
                              rx="0.8"
                              fill={windowFill}
                              className={pulseWindows ? 'floor-pulse' : undefined}
                              style={
                                pulseWindows
                                  ? { animationDelay: `${(f * 130 + col * 80) % 968}ms` }
                                  : undefined
                              }
                              opacity={node.state === 'consolidating' ? 0.85 : 0.92}
                            />
                          ));
                        })}

                      {/* Foundation strips for ready and zeroHearts */}
                      {node.state === 'ready' && (
                        <rect
                          x={l + c + 6}
                          y={frontBaseY - 7}
                          width={w - (c + 6) * 2}
                          height={3.5}
                          rx="1.5"
                          fill="var(--neon-magenta)"
                          className="floor-pulse"
                        />
                      )}
                      {node.state === 'zeroHearts' && (
                        <rect
                          x={l + c + 6}
                          y={frontBaseY - 7}
                          width={w - (c + 6) * 2}
                          height={3.5}
                          rx="1.5"
                          fill="var(--bad)"
                          opacity="0.78"
                        />
                      )}

                      {/* Symmetric glowing corner ribs */}
                      {(node.box >= 1 || node.state === 'ready') && node.state !== 'locked' && (
                        <>
                          <line
                            x1={l + c}
                            y1={t + h}
                            x2={l + c}
                            y2={frontBaseY}
                            stroke={node.state === 'ready' ? 'var(--good)' : accent}
                            strokeWidth="1.8"
                            opacity="0.9"
                          />
                          <line
                            x1={l + w - c}
                            y1={t + h}
                            x2={l + w - c}
                            y2={frontBaseY}
                            stroke={node.state === 'ready' ? 'var(--good)' : accent}
                            strokeWidth="1.8"
                            opacity="0.9"
                          />
                        </>
                      )}

                      {/* Pulsing radar frame on due towers */}
                      {node.state === 'due' && (
                        <g
                          className="due-radar"
                          style={{
                            transformBox: 'fill-box',
                            transformOrigin: 'center',
                          }}
                        >
                          <polygon
                            points={roofPoints(l - 4, t - 4, w + 8, h + 8, c + 2)}
                            fill="none"
                            stroke="var(--good)"
                            strokeWidth="1.6"
                            strokeDasharray="8 4"
                            opacity="0.88"
                          />
                        </g>
                      )}

                      {/* Corner lock-on brackets on ready towers */}
                      {node.state === 'ready' && (
                        <g
                          fill="none"
                          stroke="var(--neon-magenta)"
                          strokeWidth="2.2"
                          strokeLinecap="square"
                        >
                          <path d={`M ${l - 5} ${t + 10} L ${l - 5} ${t - 5} L ${l + 10} ${t - 5}`} />
                          <path
                            d={`M ${l + w - 10} ${t - 5} L ${l + w + 5} ${t - 5} L ${l + w + 5} ${t + 10}`}
                          />
                          <path
                            d={`M ${l - 5} ${t + h - 10} L ${l - 5} ${t + h + 5} L ${l + 10} ${t + h + 5}`}
                          />
                          <path
                            d={`M ${l + w - 10} ${t + h + 5} L ${l + w + 5} ${t + h + 5} L ${l + w + 5} ${t + h - 10}`}
                          />
                        </g>
                      )}

                      {/* Un-skewed horizontal rooftop deck */}
                      <polygon
                        points={roofPoints(l, t, w, h, c)}
                        fill={roofFill}
                        stroke={inspected ? 'var(--neon-cyan)' : accent}
                        strokeWidth={inspected ? Math.max(2.6, border.width) : border.width}
                        strokeDasharray={border.dash}
                        filter={
                          isDark &&
                          (inspected || node.state === 'ready' || node.state === 'due' || node.state === 'mastered')
                            ? `url(#${neonBloomId})`
                            : undefined
                        }
                      />

                      {inspected && (
                        <polygon
                          points={roofPoints(l - 3.5, t - 3.5, w + 7, h + 7, c + 2)}
                          fill="none"
                          stroke="var(--neon-violet)"
                          strokeWidth="1.4"
                          opacity="0.85"
                        />
                      )}

                      {/* Mastered recessed double rim */}
                      {node.state === 'mastered' && (
                        <polygon
                          points={roofPoints(l + 4.5, t + 4.5, w - 9, h - 9, Math.max(4, c - 3))}
                          fill="none"
                          stroke="var(--good)"
                          strokeWidth="1.2"
                          opacity="0.5"
                        />
                      )}

                      {/* Rooftop typography */}
                      {isDual ? (
                        <>
                          <text
                            x={l + 12}
                            y={t + 24}
                            fill={node.state === 'locked' ? 'var(--muted)' : 'var(--text)'}
                            fontSize="13"
                            fontWeight="700"
                          >
                            {titleText}
                          </text>
                          <text
                            x={l + w - 11}
                            y={t + 47}
                            textAnchor="end"
                            fill={node.state === 'locked' ? 'var(--muted)' : accent}
                            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                            fontSize="12"
                            fontWeight="700"
                          >
                            {badgeText}
                          </text>
                        </>
                      ) : (
                        <>
                          <text
                            x={l + 14}
                            y={t + 23}
                            fill={node.state === 'locked' ? 'var(--muted)' : 'var(--text)'}
                            fontSize="13.5"
                            fontWeight="700"
                          >
                            {titleText}
                          </text>
                          <text
                            x={l + w - 14}
                            y={t + 23}
                            textAnchor="end"
                            fill={node.state === 'locked' ? 'var(--muted)' : accent}
                            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                            fontSize="12"
                            fontWeight="700"
                          >
                            {badgeText}
                          </text>
                          <text
                            x={l + w - 14}
                            y={t + 44}
                            textAnchor="end"
                            fill="var(--muted)"
                            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                            fontSize="12"
                          >
                            {getTowerSubLabel(node)}
                          </text>
                        </>
                      )}

                      {/* 5 rooftop Leitner mastery pips */}
                      {Array.from({ length: pipCount }, (_, i) => {
                        const filled = i < node.box;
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

                      {/* Optional floating rooftop chips */}
                      {node.drilledToday && (
                        <g data-testid={`map-drilled-${node.lessonId}`}>
                          <rect
                            x={l + 6}
                            y={t - 13}
                            width={78}
                            height={18}
                            rx="4"
                            fill="var(--bg)"
                            stroke="var(--good)"
                            strokeWidth="1.2"
                          />
                          <text
                            x={l + 45}
                            y={t}
                            textAnchor="middle"
                            fill="var(--good)"
                            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                            fontSize="12"
                            fontWeight="700"
                          >
                            ✓ drilled
                          </text>
                        </g>
                      )}

                      {node.hiddenSideRailCount > 0 && (
                        <g data-testid={`map-uplink-${node.lessonId}`}>
                          <rect
                            x={l + w - 52}
                            y={t - 13}
                            width={48}
                            height={18}
                            rx="4"
                            fill="var(--bg)"
                            stroke="var(--neon-violet)"
                            strokeWidth="1.2"
                          />
                          <text
                            x={l + w - 28}
                            y={t}
                            textAnchor="middle"
                            fill="var(--neon-violet)"
                            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                            fontSize="12"
                            fontWeight="700"
                          >
                            {`+${node.hiddenSideRailCount} ↗`}
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}
              </g>
            </svg>

            {/* Accessible hit-target overlay synchronized with extended SVG viewBox */}
            <div className="course-map-hit-layer">
              {model.nodes.map((node) => {
                const dimmed = connectedNodeIds !== null && !connectedNodeIds.has(node.lessonId);
                const inspected = inspectedLessonId === node.lessonId;
                return (
                  <button
                    key={node.lessonId}
                    type="button"
                    className={`map-node-hit${inspected ? ' map-node-hit-inspected' : ''}`}
                    data-testid={`map-node-${node.lessonId}`}
                    data-tower-state={node.state}
                    data-dimmed={dimmed ? 'true' : 'false'}
                    data-inspected={inspected ? 'true' : 'false'}
                    aria-label={getTowerAriaLabel(node)}
                    aria-pressed={inspected}
                    style={{
                      left: `${(node.l / model.viewBoxWidth) * 100}%`,
                      top: `${((node.t + effectiveTopInset) / totalViewBoxHeight) * 100}%`,
                      width: `${(node.w / model.viewBoxWidth) * 100}%`,
                      height: `${((node.h + node.ext) / totalViewBoxHeight) * 100}%`,
                    }}
                    onClick={(event) => {
                      event.stopPropagation();
                      setSectorOpen(false);
                      onMapBackgroundTap?.();
                      onSelectTower(node.lessonId);
                    }}
                  >
                    <span className="sr-only">{node.title}</span>
                  </button>
                );
              })}
            </div>
        </div>
      </div>

      {topOverlay && <div className="map-edge-vignette-top" aria-hidden="true" />}
      <div className="map-edge-vignette-bottom" aria-hidden="true" />
      {topOverlay}

      <div className="map-thumb-dock">
        {!inspectedLessonId ? (
          <>
            {sectorOpen && (
              <div
                className="map-sector-drawer map-glass-strong"
                data-testid="map-sector-strip"
                role="navigation"
                aria-label="sector jump strip"
                style={{
                  gridTemplateColumns:
                    sectorButtons.length <= 6
                      ? `repeat(${Math.max(1, sectorButtons.length)}, minmax(0, 1fr))`
                      : `repeat(${sectorButtons.length}, minmax(48px, 1fr))`,
                }}
              >
                {sectorButtons.map((sec) => {
                  const isActive = sec.unitId === activeSectorId;
                  return (
                    <button
                      key={sec.unitId}
                      type="button"
                      className={`map-sector-btn${sec.upcoming ? ' map-sector-btn-upcoming' : ''}${isActive ? ' map-sector-btn-active' : ''}`}
                      data-testid={`map-sector-jump-${sec.unitId}`}
                      aria-current={isActive ? 'true' : undefined}
                      aria-label={`jump to sector ${sec.label}: ${sec.title}${sec.dueCount > 0 ? `, ${sec.dueCount} due` : ''}`}
                      onClick={() => {
                        scrollSectorToTop(sec.y, 'smooth');
                        setSectorOpen(false);
                      }}
                    >
                      <span>{sec.label}</span>
                      {sec.dueCount > 0 ? (
                        <span className="map-sector-due-dot" aria-hidden="true">
                          ●
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="map-thumb-controls">
              {activeSector ? (
                <button
                  type="button"
                  className="map-sector-toggle map-glass-strong"
                  data-testid="map-sector-toggle"
                  aria-expanded={sectorOpen}
                  aria-label={`sector selector, current sector ${activeSector.label}: ${activeSector.title}`}
                  onClick={() => {
                    setSectorOpen((open) => {
                      if (!open) {
                        onMapBackgroundTap?.();
                      }
                      return !open;
                    });
                  }}
                >
                  {`sec ${activeSector.label} ${sectorOpen ? '▴' : '▾'}`}
                </button>
              ) : (
                <span />
              )}

              {showRecenter && focusNode && (
                <button
                  type="button"
                  className="map-recenter-btn map-glass-strong"
                  data-testid="map-recenter-btn"
                  onClick={() => scrollNodeToFraction(focusNode, 0.42, 'smooth')}
                >
                  ◎ active
                </button>
              )}
            </div>

            {bottomOverlay}
          </>
        ) : (
          bottomOverlay
        )}
      </div>
    </div>
  );
}
