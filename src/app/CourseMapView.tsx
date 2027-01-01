import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { CityThemeId } from '../contract/index.ts';
import type {
  CourseMapModel,
  MapArrivalGate,
  MapEdge,
  MapTowerNode,
} from '../engine/index.ts';
import {
  renderArrivalPlatform,
  renderCityBackdropProps,
  renderCityFloorDefs,
  renderCityRoad,
  renderCitySectorHeader,
  renderCityTower,
  renderCityUpcomingSector,
} from './cityThemes.tsx';
import type { ResolvedTheme } from './theme.ts';

export interface CourseMapScrollRequest {
  lessonId: string;
  courseId?: string;
  seq: number;
}

export interface SectorJumpRequest {
  unitId: string;
  y: number;
  courseId?: string;
  seq: number;
}

export interface SectorRailItem {
  unitId: string;
  sectorNumber: number;
  label: string;
  shortTitle: string;
  title: string;
  y: number;
  upcoming: boolean;
  completedCount: number;
  totalCount: number;
  dueCount: number;
}

function formatSectorCode(num: number): string {
  return String(num).padStart(2, '0');
}

function shortSectorTitle(title: string): string {
  const firstWord = title
    .toLowerCase()
    .split(/[&,\s/]+/)
    .find((part) => part.length >= 2);
  if (!firstWord) return title.toLowerCase().slice(0, 8);
  return firstWord.length > 10 ? firstWord.slice(0, 9) : firstWord;
}

export function buildSectorRailItems(model: CourseMapModel): SectorRailItem[] {
  return [
    ...model.sectors.map((sector) => ({
      unitId: sector.unitId,
      sectorNumber: sector.sectorNumber,
      label: formatSectorCode(sector.sectorNumber),
      shortTitle: shortSectorTitle(sector.title),
      title: sector.title,
      y: sector.y,
      upcoming: false,
      completedCount: sector.completedCount,
      totalCount: sector.totalCount,
      dueCount: sector.dueCount,
    })),
    ...model.upcomingSectors.map((sector) => ({
      unitId: sector.unitId,
      sectorNumber: sector.sectorNumber,
      label: formatSectorCode(sector.sectorNumber),
      shortTitle: shortSectorTitle(sector.title),
      title: `${sector.title} (upcoming)`,
      y: sector.y,
      upcoming: true,
      completedCount: 0,
      totalCount: sector.lessonCount,
      dueCount: 0,
    })),
  ];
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
  if (node.crossCoursePrereqs.some((p) => !p.met)) {
    parts.push('cross-course gate');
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

export interface SectorVerticalRailProps {
  items: readonly SectorRailItem[];
  activeSectorId: string;
  hidden?: boolean;
  onJumpSector: (item: SectorRailItem) => void;
}

export function SectorVerticalRail({
  items,
  activeSectorId,
  hidden = false,
  onJumpSector,
}: SectorVerticalRailProps) {
  if (items.length === 0 || hidden) {
    return null;
  }
  const effectiveActiveId =
    items.some((item) => item.unitId === activeSectorId) ? activeSectorId : items[0]!.unitId;

  return (
    <nav
      className="sector-rail-v"
      data-testid="sector-vertical-rail"
      aria-label="vertical sector jump rail"
    >
      {items.map((sec) => {
        const isAct = sec.unitId === effectiveActiveId;
        const fillPct =
          sec.totalCount > 0 ? Math.round((sec.completedCount / sec.totalCount) * 100) : 0;
        const label = isAct ? `sec ${sec.label} · ${sec.shortTitle}` : sec.label;
        return (
          <button
            key={sec.unitId}
            type="button"
            className={`sector-rail-btn${isAct ? ' is-active' : ''}${sec.upcoming ? ' is-upcoming' : ''}`}
            data-testid={`map-sector-jump-${sec.unitId}`}
            aria-current={isAct ? 'true' : undefined}
            aria-label={`jump to sector ${sec.label}: ${sec.title}${sec.dueCount > 0 ? `, ${sec.dueCount} due` : ''}`}
            onClick={() => onJumpSector(sec)}
          >
            <span className="sector-rail-pill">
              {!sec.upcoming && isAct && (
                <span className="sector-rail-prog-track" aria-hidden="true">
                  <span
                    className="sector-rail-prog-fill"
                    style={{ height: `${Math.max(12, fillPct)}%` }}
                  />
                </span>
              )}
              <span className="sector-rail-text">{label}</span>
              {sec.dueCount > 0 && <span className="sector-rail-due" aria-hidden="true" />}
            </span>
          </button>
        );
      })}
    </nav>
  );
}

export interface CourseMapLaneProps {
  model: CourseMapModel;
  cityTheme?: CityThemeId;
  motif?: string;
  resolvedTheme: ResolvedTheme;
  isActive: boolean;
  inspectedLessonId: string | null;
  hydrated: boolean;
  hasTopOverlay: boolean;
  topInsetSvg?: number;
  bottomInsetSvg?: number;
  scrollRequest?: CourseMapScrollRequest | null;
  sectorJumpRequest?: SectorJumpRequest | null;
  onSelectTower: (lessonId: string) => void;
  onSelectPortalGate?: (gate: MapArrivalGate, targetLessonId: string) => void;
  onDismissInspect?: () => void;
  onMapBackgroundTap?: () => void;
  onScrollStateChange?: (courseId: string, activeSectorId: string, showRecenter: boolean) => void;
}

export function CourseMapLane({
  model,
  cityTheme,
  motif = '◈',
  resolvedTheme,
  isActive,
  inspectedLessonId,
  hydrated,
  hasTopOverlay,
  topInsetSvg,
  bottomInsetSvg,
  scrollRequest,
  sectorJumpRequest,
  onSelectTower,
  onSelectPortalGate,
  onDismissInspect,
  onMapBackgroundTap,
  onScrollStateChange,
}: CourseMapLaneProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const lastFocusedIdRef = useRef<string | null>(null);
  const lastInspectedIdRef = useRef<string | null>(null);
  const lastScrollSeqRef = useRef<number>(-1);
  const lastSectorSeqRef = useRef<number>(-1);
  const lastReportedRef = useRef<{ sec: string; rec: boolean }>({ sec: '', rec: false });

  const effectiveTheme = cityTheme ?? model.cityTheme ?? 'circuitry';
  const effectiveTopInset = topInsetSvg ?? (hasTopOverlay ? 68 : 12);
  const effectiveBottomInset = bottomInsetSvg ?? 168;
  const totalViewBoxHeight = model.viewBoxHeight + effectiveTopInset + effectiveBottomInset;
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const isDark = resolvedTheme === 'dark';

  const nodeById = useMemo(
    () => new Map(model.nodes.map((node) => [node.lessonId, node])),
    [model.nodes],
  );

  const focusNode = useMemo(
    () => (model.focusLessonId ? nodeById.get(model.focusLessonId) : undefined) ?? model.nodes[0],
    [model.focusLessonId, model.nodes, nodeById],
  );

  const sectorItems = useMemo(() => buildSectorRailItems(model), [model]);

  const { connectedNodeIds, connectedLocalEdgeIds, activeSideRailEdges } = useMemo(() => {
    if (!inspectedLessonId || !nodeById.has(inspectedLessonId)) {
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
  }, [inspectedLessonId, model.edges, nodeById]);

  const updateScrollIndicators = useCallback(() => {
    const el = viewportRef.current;
    if (!el || el.clientWidth === 0 || el.clientHeight === 0) {
      return;
    }
    const scale = el.clientWidth / model.viewBoxWidth;
    let activeSec = sectorItems[0]?.unitId ?? '';
    if (sectorItems.length > 0) {
      const probeSvgY = (el.scrollTop + el.clientHeight * 0.36) / scale - effectiveTopInset;
      for (const sec of sectorItems) {
        if (sec.y <= probeSvgY) {
          activeSec = sec.unitId;
        }
      }
    }

    let wantRecenter = false;
    if (focusNode) {
      const nodeTop = (focusNode.t + effectiveTopInset) * scale;
      const nodeBottom = (focusNode.t + focusNode.h + focusNode.ext + effectiveTopInset) * scale;
      const viewTop = el.scrollTop + (hasTopOverlay ? 56 : 8);
      const viewBottom = el.scrollTop + el.clientHeight - 130;
      const visiblePx = Math.min(nodeBottom, viewBottom) - Math.max(nodeTop, viewTop);
      wantRecenter = visiblePx < Math.min(28, (nodeBottom - nodeTop) * 0.5);
    }

    if (
      lastReportedRef.current.sec !== activeSec ||
      lastReportedRef.current.rec !== wantRecenter
    ) {
      lastReportedRef.current = { sec: activeSec, rec: wantRecenter };
      onScrollStateChange?.(model.courseId, activeSec, wantRecenter);
    }
  }, [
    effectiveTopInset,
    focusNode,
    hasTopOverlay,
    model.courseId,
    model.viewBoxWidth,
    onScrollStateChange,
    sectorItems,
  ]);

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

  useEffect(() => {
    if (!inspectedLessonId || !nodeById.has(inspectedLessonId)) {
      lastInspectedIdRef.current = null;
      return;
    }
    if (inspectedLessonId === lastInspectedIdRef.current) return;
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
    if (scrollRequest.courseId && scrollRequest.courseId !== model.courseId) return;
    const target = nodeById.get(scrollRequest.lessonId);
    if (!target) return;
    lastScrollSeqRef.current = scrollRequest.seq;
    scrollNodeToFraction(target, inspectedLessonId ? 0.35 : 0.42, 'smooth');
  }, [inspectedLessonId, model.courseId, nodeById, scrollNodeToFraction, scrollRequest]);

  useEffect(() => {
    if (!sectorJumpRequest || sectorJumpRequest.seq === lastSectorSeqRef.current) return;
    if (sectorJumpRequest.courseId && sectorJumpRequest.courseId !== model.courseId) return;
    lastSectorSeqRef.current = sectorJumpRequest.seq;
    scrollSectorToTop(sectorJumpRequest.y, 'smooth');
  }, [model.courseId, scrollSectorToTop, sectorJumpRequest]);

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

  const inspectedInThisLane = Boolean(inspectedLessonId && nodeById.has(inspectedLessonId));
  const neonBloomId = `${uid}-neon-bloom`;

  return (
    <div
      ref={viewportRef}
      className="course-map-viewport city-lane"
      data-testid={isActive ? 'course-map-viewport' : `course-map-viewport-${model.courseId}`}
      data-course-id={model.courseId}
      data-city-theme={effectiveTheme}
      data-active-lane={isActive ? 'true' : 'false'}
      onContextMenu={(event) => event.preventDefault()}
    >
      <div
        className="course-map-canvas"
        style={{ aspectRatio: `${model.viewBoxWidth} / ${totalViewBoxHeight}` }}
        onClick={() => {
          onMapBackgroundTap?.();
          if (inspectedInThisLane) {
            onDismissInspect?.();
          }
        }}
      >
        <svg
          aria-hidden="true"
          className="course-map-svg"
          viewBox={`0 ${-effectiveTopInset} ${model.viewBoxWidth} ${totalViewBoxHeight}`}
          preserveAspectRatio="xMidYMin meet"
          data-city-theme={effectiveTheme}
          data-active-lane={isActive ? 'true' : 'false'}
          data-bloom-enabled={isDark ? 'true' : 'false'}
        >
          {renderCityFloorDefs(effectiveTheme, uid, isDark)}

          {/* 1. Background floor & dual pattern layers */}
          <rect
            y={-effectiveTopInset}
            width={model.viewBoxWidth}
            height={totalViewBoxHeight}
            fill="var(--skin-floor-bg)"
          />
          <rect
            y={-effectiveTopInset}
            width={model.viewBoxWidth}
            height={totalViewBoxHeight}
            fill={`url(#${uid}-pat-a)`}
          />
          <rect
            y={-effectiveTopInset}
            width={model.viewBoxWidth}
            height={totalViewBoxHeight}
            fill={`url(#${uid}-pat-b)`}
          />

          {/* 2. Theme-specific plaza backdrop props */}
          {renderCityBackdropProps(effectiveTheme, uid, model.subBlocks, isDark)}

          {/* 3. Outer perimeter side-rail guide tracks */}
          {model.nodes.length > 0 && (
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
          )}

          {/* 4. Arrival Platform outgoing connectors + local roads */}
          <g>
            {model.arrivalPlatforms.map((platform, idx) =>
              renderCityRoad(platform.connectorEdge, idx, effectiveTheme, false),
            )}
            {localEdges.map((edge, idx) =>
              renderCityRoad(
                edge,
                idx + 1,
                effectiveTheme,
                connectedLocalEdgeIds !== null && !connectedLocalEdgeIds.has(edge.id),
              ),
            )}
          </g>

          {/* 5. Ignited violet perimeter side-rail beams */}
          {activeSideRailEdges.length > 0 && (
            <g>
              {activeSideRailEdges.map((edge) => {
                if (!edge.centerPath) return null;
                return (
                  <g key={`rail-${edge.id}`} data-testid={`map-siderail-active-${edge.id}`}>
                    <path
                      d={edge.centerPath}
                      fill="none"
                      stroke="var(--skin-road-deck)"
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

          {/* 6. Sector headers & upcoming horizon blocks */}
          <g>
            {model.sectors.map((sector) =>
              renderCitySectorHeader(sector, effectiveTheme, motif, inspectedInThisLane),
            )}

            {model.upcomingDividerY !== undefined && (
              <g opacity={inspectedInThisLane ? 0.4 : 1}>
                <line
                  x1="24"
                  y1={model.upcomingDividerY}
                  x2="336"
                  y2={model.upcomingDividerY}
                  stroke="var(--border)"
                  strokeWidth="1.2"
                  strokeDasharray="6 4"
                />
                <rect
                  x="108"
                  y={model.upcomingDividerY - 10}
                  width="144"
                  height="20"
                  rx="4"
                  fill="var(--skin-floor-bg)"
                />
                <text
                  x="180"
                  y={model.upcomingDividerY + 4}
                  textAnchor="middle"
                  fill="var(--muted)"
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  fontSize="12"
                  fontWeight="600"
                >
                  {model.isUpcomingCourse ? 'upcoming city' : 'upcoming districts'}
                </text>
              </g>
            )}

            {model.upcomingSectors.map((sector) =>
              renderCityUpcomingSector(sector, effectiveTheme, inspectedInThisLane),
            )}
          </g>

          {/* 7. Cross-course Subway Arrival Platforms */}
          {model.arrivalPlatforms.map((platform) =>
            renderArrivalPlatform(platform, uid, isDark),
          )}

          {/* 8. Theme-specific lesson towers */}
          <g>
            {model.nodes.map((node) =>
              renderCityTower(
                node,
                effectiveTheme,
                uid,
                isDark,
                connectedNodeIds !== null && !connectedNodeIds.has(node.lessonId),
                inspectedLessonId === node.lessonId,
              ),
            )}
          </g>
        </svg>

        {/* Accessible hit-target overlay synchronized with SVG viewBox */}
        <div className="course-map-hit-layer">
          {model.arrivalPlatforms.flatMap((platform) =>
            platform.gates.map((gate) => (
              <button
                key={`portal-${platform.targetLessonId}-${gate.conceptId}`}
                type="button"
                className="map-node-hit map-portal-hit"
                data-testid={`map-portal-${gate.sourceCourseId}-${gate.sourceLessonId}`}
                aria-label={`jump to ${gate.sourceCourseShort}: ${gate.sourceLessonTitle}, box ${gate.box} of ${gate.requiredBox}`}
                style={{
                  left: `${(gate.x / model.viewBoxWidth) * 100}%`,
                  top: `${((gate.y + effectiveTopInset) / totalViewBoxHeight) * 100}%`,
                  width: `${(gate.w / model.viewBoxWidth) * 100}%`,
                  height: `${(gate.h / totalViewBoxHeight) * 100}%`,
                }}
                onClick={(event) => {
                  event.stopPropagation();
                  onMapBackgroundTap?.();
                  if (onSelectPortalGate) {
                    onSelectPortalGate(gate, platform.targetLessonId);
                  } else {
                    onSelectTower(platform.targetLessonId);
                  }
                }}
              >
                <span className="sr-only">{`transfer to ${gate.sourceCourseShort}`}</span>
              </button>
            )),
          )}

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
  );
}

export interface CourseMapViewProps {
  model: CourseMapModel;
  cityTheme?: CityThemeId;
  motif?: string;
  resolvedTheme: ResolvedTheme;
  inspectedLessonId: string | null;
  hydrated: boolean;
  onSelectTower: (lessonId: string) => void;
  onSelectPortalGate?: (gate: MapArrivalGate, targetLessonId: string) => void;
  onDismissInspect?: () => void;
  onMapBackgroundTap?: () => void;
  topOverlay?: ReactNode;
  bottomOverlay?: ReactNode;
  topInsetSvg?: number;
  bottomInsetSvg?: number;
  scrollRequest?: CourseMapScrollRequest | null;
}

export function CourseMapView({
  model,
  cityTheme,
  motif,
  resolvedTheme,
  inspectedLessonId,
  hydrated,
  onSelectTower,
  onSelectPortalGate,
  onDismissInspect,
  onMapBackgroundTap,
  topOverlay,
  bottomOverlay,
  topInsetSvg,
  bottomInsetSvg,
  scrollRequest,
}: CourseMapViewProps) {
  const sectorItems = useMemo(() => buildSectorRailItems(model), [model]);
  const [activeSectorId, setActiveSectorId] = useState<string>(
    () => sectorItems[0]?.unitId ?? '',
  );
  const [showRecenter, setShowRecenter] = useState(false);
  const [localScrollRequest, setLocalScrollRequest] = useState<CourseMapScrollRequest | null>(null);
  const [sectorJumpRequest, setSectorJumpRequest] = useState<SectorJumpRequest | null>(null);
  const seqRef = useRef(1000);

  const handleScrollStateChange = useCallback(
    (_courseId: string, secId: string, wantRecenter: boolean) => {
      setActiveSectorId((prev) => (prev === secId ? prev : secId));
      setShowRecenter((prev) => (prev === wantRecenter ? prev : wantRecenter));
    },
    [],
  );

  const combinedScrollRequest =
    localScrollRequest && (!scrollRequest || localScrollRequest.seq > scrollRequest.seq)
      ? localScrollRequest
      : scrollRequest;

  return (
    <div className="course-map-stage">
      <CourseMapLane
        model={model}
        cityTheme={cityTheme}
        motif={motif}
        resolvedTheme={resolvedTheme}
        isActive
        inspectedLessonId={inspectedLessonId}
        hydrated={hydrated}
        hasTopOverlay={Boolean(topOverlay)}
        topInsetSvg={topInsetSvg}
        bottomInsetSvg={bottomInsetSvg}
        scrollRequest={combinedScrollRequest}
        sectorJumpRequest={sectorJumpRequest}
        onSelectTower={onSelectTower}
        onSelectPortalGate={onSelectPortalGate}
        onDismissInspect={onDismissInspect}
        onMapBackgroundTap={onMapBackgroundTap}
        onScrollStateChange={handleScrollStateChange}
      />

      {topOverlay && <div className="map-edge-vignette-top" aria-hidden="true" />}
      <div className="map-edge-vignette-bottom" aria-hidden="true" />
      {topOverlay}

      <SectorVerticalRail
        items={sectorItems}
        activeSectorId={activeSectorId}
        hidden={Boolean(inspectedLessonId)}
        onJumpSector={(sec) => {
          seqRef.current += 1;
          setActiveSectorId(sec.unitId);
          setSectorJumpRequest({ unitId: sec.unitId, y: sec.y, seq: seqRef.current });
        }}
      />

      <div className="map-thumb-dock">
        {!inspectedLessonId && showRecenter && model.focusLessonId && (
          <div className="floating-util-row">
            <button
              type="button"
              className="map-recenter-btn map-glass-strong"
              data-testid="map-recenter-btn"
              onClick={() => {
                seqRef.current += 1;
                setLocalScrollRequest({ lessonId: model.focusLessonId, seq: seqRef.current });
              }}
            >
              ◎ active
            </button>
          </div>
        )}
        {bottomOverlay}
      </div>
    </div>
  );
}
