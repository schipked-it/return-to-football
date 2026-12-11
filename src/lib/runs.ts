// Small helpers for the run log: times, pace, weekly totals and the long-run plan.

import { week } from '../data/program';
import { addDaysIso, isoDate, parseIso, type LogDoc, type RunKind, type RunLog } from './log';
import { buildRamp, isSameDay, nextCeiling } from './runRamp';

/** "24:30" or "1:02:30" style, from whole seconds. */
export function formatTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.round(seconds % 60);
  const mm = h > 0 ? String(m).padStart(2, '0') : String(m);
  return `${h > 0 ? `${h}:` : ''}${mm}:${String(s).padStart(2, '0')}`;
}

/** Minutes and seconds per km, like "6:07 /km". */
export function formatPace(seconds: number, km: number): string {
  const perKm = seconds / km;
  const m = Math.floor(perKm / 60);
  const s = Math.round(perKm % 60);
  return s === 60 ? `${m + 1}:00 /km` : `${m}:${String(s).padStart(2, '0')} /km`;
}

/** The type of run the plan has for a date: Tuesday easy, Saturday short, Sunday long. */
export function plannedKind(date: Date): RunKind {
  const kind = week[(date.getDay() + 6) % 7].kind;
  if (kind === 'easy' || kind === 'long' || kind === 'short') return kind;
  return 'other';
}

export const RUN_KIND_NAMES: Record<RunKind, string> = { easy: 'Easy', long: 'Long', short: 'Short', other: 'Other' };

export interface WeekSummary {
  totalKm: number;
  count: number;
  /** This week's planned Sunday long run, if it's on the build-up. */
  plannedLongKm: number | null;
  /** Longest logged run in the 30 days before today, and the +10% ceiling it sets. */
  longest30: { km: number; ceiling: number } | null;
  /** True once the log covers a full 30 days, so the ceiling can be trusted. */
  fullMonth: boolean;
}

export function weekSummary(doc: LogDoc, today: Date): WeekSummary {
  const todayIso = isoDate(today);
  const monday = addDaysIso(todayIso, -((today.getDay() + 6) % 7));
  const sunday = addDaysIso(monday, 6);
  const runs = doc.runs ?? [];
  const thisWeek = runs.filter((r) => r.date >= monday && r.date <= sunday);
  const recent = runs.filter((r) => r.date >= addDaysIso(todayIso, -30) && r.date <= todayIso);
  const longest = recent.reduce((max, r) => Math.max(max, r.km), 0);
  const step = buildRamp().find((s) => isSameDay(s.date, parseIso(sunday)));
  return {
    totalKm: thisWeek.reduce((sum, r) => sum + r.km, 0),
    count: thisWeek.length,
    plannedLongKm: step ? step.km : null,
    longest30: longest > 0 ? { km: longest, ceiling: nextCeiling(longest) } : null,
    fullMonth: runs.length > 0 && runs.some((r) => r.date <= addDaysIso(todayIso, -30)),
  };
}

export function sortRuns(runs: RunLog[]): RunLog[] {
  return [...runs].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}
