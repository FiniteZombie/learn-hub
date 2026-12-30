import { MIN_SPACED_CONSOLIDATION_HOURS, STUDY_DAY_ROLLOVER_HOUR } from './config.ts';

export interface ScheduleStudyDayOptions {
  rolloverHour?: number;
  minConsolidationHours?: number;
}

export function toLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function toStudyDateString(
  date: Date = new Date(),
  rolloverHour: number = STUDY_DAY_ROLLOVER_HOUR,
): string {
  const shiftedDay = date.getHours() < rolloverHour ? date.getDate() - 1 : date.getDate();
  const studyDate = new Date(date.getFullYear(), date.getMonth(), shiftedDay);
  return toLocalDateString(studyDate);
}

export function scheduleStudyDayDueAt(
  now: Date,
  intervalDays: number,
  options: ScheduleStudyDayOptions = {},
): string {
  const rolloverHour = options.rolloverHour ?? STUDY_DAY_ROLLOVER_HOUR;
  const minConsolidationHours =
    options.minConsolidationHours ?? MIN_SPACED_CONSOLIDATION_HOURS;
  const safeNow = Number.isFinite(now.getTime()) ? now : new Date();
  const dayOffset = (safeNow.getHours() < rolloverHour ? -1 : 0) + intervalDays;
  const rolloverTarget = new Date(
    safeNow.getFullYear(),
    safeNow.getMonth(),
    safeNow.getDate() + dayOffset,
    rolloverHour,
    0,
    0,
    0,
  );
  const minFloorMs = safeNow.getTime() + minConsolidationHours * 3_600_000;
  return new Date(Math.max(rolloverTarget.getTime(), minFloorMs)).toISOString();
}

function formatLocalClock(date: Date): string {
  const hours24 = date.getHours();
  const period = hours24 >= 12 ? 'pm' : 'am';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours12}:${minutes} ${period}`;
}

function localCalendarDayDiff(target: Date, base: Date): number {
  const targetUtc = Date.UTC(target.getFullYear(), target.getMonth(), target.getDate());
  const baseUtc = Date.UTC(base.getFullYear(), base.getMonth(), base.getDate());
  return Math.round((targetUtc - baseUtc) / 86_400_000);
}

export function formatReviewDueLabel(dueAtIso: string, now: Date = new Date()): string {
  const dueMs = Date.parse(dueAtIso);
  if (!Number.isFinite(dueMs)) {
    return 'scheduled';
  }
  const safeNow = Number.isFinite(now.getTime()) ? now : new Date();
  const nowMs = safeNow.getTime();
  if (dueMs <= nowMs) {
    return 'due now';
  }
  const dueDate = new Date(dueMs);
  const dayDiff = localCalendarDayDiff(dueDate, safeNow);
  if (dayDiff <= 0) {
    const diffMs = dueMs - nowMs;
    if (diffMs < 60 * 60_000) {
      return `in ${Math.max(1, Math.ceil(diffMs / 60_000))}m`;
    }
    return `today ${formatLocalClock(dueDate)}`;
  }
  if (dayDiff === 1) {
    return `tomorrow ${formatLocalClock(dueDate)}`;
  }
  return `in ${dayDiff} days`;
}
