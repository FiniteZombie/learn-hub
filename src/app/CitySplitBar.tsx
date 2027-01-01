import type { CityThemeId } from '../contract/index.ts';

export interface CitySplitLaneSummary {
  courseId: string;
  shortTitle: string;
  title: string;
  motif: string;
  cityTheme: CityThemeId;
  completedCount: number;
  totalCount: number;
  dueCount: number;
  crossBlockedCount: number;
  isUpcoming: boolean;
}

export interface CitySplitBarProps {
  lanes: readonly CitySplitLaneSummary[];
  activeCourseId: string;
  metroDagOpen: boolean;
  isResting: boolean;
  onSelectLane: (courseId: string) => void;
  onToggleMetroDag: () => void;
}

export function CitySplitBar({
  lanes,
  activeCourseId,
  metroDagOpen,
  isResting,
  onSelectLane,
  onToggleMetroDag,
}: CitySplitBarProps) {
  return (
    <div
      className={`ide-city-bar${isResting ? ' is-resting' : ''}`}
      data-testid="city-split-bar"
      role="tablist"
      aria-label="city lanes split bar"
    >
      {lanes.map((lane) => {
        const isAct = lane.courseId === activeCourseId;
        const isBlk = lane.crossBlockedCount > 0;
        const fillPct =
          lane.totalCount > 0
            ? Math.max(isAct ? 14 : 8, Math.round((lane.completedCount / lane.totalCount) * 100))
            : 0;
        const barColor = isBlk
          ? 'var(--warn)'
          : lane.isUpcoming
            ? 'var(--border-strong)'
            : 'var(--skin-accent)';

        if (isAct) {
          return (
            <button
              key={lane.courseId}
              type="button"
              className="ide-city-seg is-active"
              data-testid={`city-split-seg-${lane.courseId}`}
              data-city-theme={lane.cityTheme}
              role="tab"
              aria-selected="true"
              aria-expanded={metroDagOpen}
              aria-label={`${lane.shortTitle} active city, tap to toggle metro dag mini-map`}
              onClick={onToggleMetroDag}
            >
              <span className="city-seg-visual">
                <span className="ide-seg-left">
                  <span className="ide-seg-motif" aria-hidden="true">
                    {lane.motif}
                  </span>
                  <span className="ide-seg-name">{lane.shortTitle}</span>
                </span>
                <span className="ide-seg-right">
                  {lane.dueCount > 0 ? (
                    <span className="ide-pip-good">{`●${lane.dueCount}`}</span>
                  ) : isBlk ? (
                    <span className="ide-pip-warn">!</span>
                  ) : null}
                  <span aria-hidden="true">{metroDagOpen ? '▾' : '▴'}</span>
                </span>
                <span className="ide-seg-prog-track" aria-hidden="true">
                  {fillPct > 0 && (
                    <span
                      className="ide-seg-prog-fill"
                      style={{ width: `${fillPct}%`, background: barColor }}
                    />
                  )}
                </span>
              </span>
            </button>
          );
        }

        return (
          <button
            key={lane.courseId}
            type="button"
            className={`ide-city-seg${isBlk ? ' is-blocked' : ''}${lane.isUpcoming ? ' is-upcoming' : ''}`}
            data-testid={`city-split-seg-${lane.courseId}`}
            data-city-theme={lane.cityTheme}
            role="tab"
            aria-selected="false"
            aria-label={`switch to ${lane.title}${lane.isUpcoming ? ', upcoming' : ''}`}
            onClick={() => onSelectLane(lane.courseId)}
          >
            <span className="city-seg-visual">
              <span className="ide-seg-compact-row">
                <span className="ide-seg-motif" aria-hidden="true">
                  {lane.motif}
                </span>
                {lane.dueCount > 0 ? (
                  <span className="ide-pip-good" aria-hidden="true">
                    ●
                  </span>
                ) : isBlk ? (
                  <span className="ide-pip-warn" aria-hidden="true">
                    !
                  </span>
                ) : null}
              </span>
              <span className="ide-seg-prog-track" aria-hidden="true">
                {fillPct > 0 && (
                  <span
                    className="ide-seg-prog-fill"
                    style={{ width: `${fillPct}%`, background: barColor }}
                  />
                )}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

export interface ReturnTicketPillProps {
  fromCourseShort: string;
  fromLessonTitle: string;
  isReady?: boolean;
  onReturn: () => void;
  onDismiss: () => void;
}

export function ReturnTicketPill({
  fromCourseShort,
  fromLessonTitle,
  isReady = false,
  onReturn,
  onDismiss,
}: ReturnTicketPillProps) {
  return (
    <div className="return-ticket-row" data-testid="cross-course-return-pill">
      <button
        type="button"
        className={`return-ticket-btn${isReady ? ' ready-return' : ''}`}
        data-testid="cross-course-return-go"
        onClick={onReturn}
      >
        <span className="return-ticket-text">{`↩ return to ${fromCourseShort}: ${fromLessonTitle}`}</span>
        <span>{isReady ? '✓ ready' : 'back'}</span>
      </button>
      <button
        type="button"
        className="return-ticket-dismiss"
        data-testid="cross-course-return-close"
        aria-label="dismiss return ticket"
        onClick={onDismiss}
      >
        ×
      </button>
    </div>
  );
}
