// Long-run progression maths.
//
// Rule (Frandsen et al., BJSM 2025): a single run more than 10% longer than the
// longest run of the previous 30 days raised overuse injury rates. So each new
// long run is capped at +10%, rounded down to 0.1 km so the cap is never exceeded.

export const SPIKE_CAP = 0.1;
export const START_KM = 6.0;
export const TARGET_KM = 10.0;
// Sunday 29 November 2026, the day of the latest 6 km run. Months are 0-based.
export const START_DATE = new Date(2026, 10, 29);

export interface RampStep {
  index: number;
  date: Date;
  km: number;
  /** Fractional increase over the previous step, or null for the starting point. */
  increase: number | null;
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** Longest the next run can be without passing the spike cap. */
export function nextCeiling(longestKm: number, cap = SPIKE_CAP): number {
  // The epsilon absorbs float noise such as 6.6 * 1.1 = 7.260000000000001.
  return Math.floor(longestKm * (1 + cap) * 10 + 1e-9) / 10;
}

/** One long run a week, each capped at +10%, until the target is reached. */
export function buildRamp(
  startKm = START_KM,
  targetKm = TARGET_KM,
  startDate = START_DATE,
  cap = SPIKE_CAP,
): RampStep[] {
  const steps: RampStep[] = [{ index: 0, date: startDate, km: startKm, increase: null }];
  let km = startKm;
  while (km < targetKm && steps.length < 60) {
    const next = Math.min(targetKm, nextCeiling(km, cap));
    if (next <= km) break; // tiny distances can't grow in 0.1 km steps
    steps.push({ index: steps.length, date: addDays(startDate, 7 * steps.length), km: next, increase: next / km - 1 });
    km = next;
  }
  return steps;
}

/** The planned long run for a given date, if that date is on the ramp. */
export function stepForDate(date: Date, ramp: RampStep[] = buildRamp()): RampStep | 'after' | 'before' {
  const match = ramp.find((step) => isSameDay(step.date, date));
  if (match) return match;
  return date > ramp[ramp.length - 1].date ? 'after' : 'before';
}

export type SpikeBand = 'none' | 'small' | 'moderate' | 'large';

export interface SpikeResult {
  increase: number;
  band: SpikeBand;
  summary: string;
}

// Hazard rate ratios for single-session spikes, from the same study.
const BANDS: { band: SpikeBand; upTo: number; summary: string }[] = [
  { band: 'none', upTo: 0.1, summary: 'Within 10%, the safe side of the line.' },
  { band: 'small', upTo: 0.3, summary: 'Small spike. Injury rates were about 64% higher.' },
  { band: 'moderate', upTo: 1, summary: 'Moderate spike. Injury rates were about 52% higher.' },
  { band: 'large', upTo: Infinity, summary: 'Large spike. Injury rates were about 128% higher.' },
];

export function classifySpike(longestKm: number, plannedKm: number): SpikeResult | null {
  if (!(longestKm > 0) || !(plannedKm > 0)) return null;
  const increase = plannedKm / longestKm - 1;
  const match = BANDS.find((b) => increase <= b.upTo + 1e-9) ?? BANDS[BANDS.length - 1];
  return { increase, band: match.band, summary: match.summary };
}

export const formatKm = (km: number) => km.toFixed(1);
export const formatPercent = (fraction: number) => `${Math.round(fraction * 100)}%`;
export const formatShortDate = (date: Date) =>
  date.toLocaleDateString('en-AU', { day: 'numeric', month: 'short' });
