// The training log: types, week numbering, and the client for /api/log.

export type EntryStatus = 'done' | 'cut' | 'skipped';

export interface LoggedSet {
  reps: number;
  /** Per dumbbell for "kg each" lifts, added weight for pull-ups and dips. */
  kg: number;
}

export interface LogEntry {
  exerciseId: string;
  status: EntryStatus;
  sets: LoggedSet[];
  /** Something hurt during this exercise. Next time backs off a jump. */
  pain?: boolean;
  note?: string;
  /** Ladder step done (1–4) for exercises with a progression ladder. */
  step?: number;
}

export interface LoggedSession {
  id: string;
  /** Local date, YYYY-MM-DD. */
  date: string;
  sessionId: 'A' | 'B';
  entries: LogEntry[];
  note?: string;
}

/** Body areas rated in a soreness check-in. The API keeps its own copy of these ids. */
export const SORE_AREAS = [
  { id: 'quads', name: 'Quads' },
  { id: 'glutes', name: 'Glutes' },
  { id: 'hamstrings', name: 'Hamstrings' },
  { id: 'groin-left', name: 'Groin, left' },
  { id: 'groin-right', name: 'Groin, right' },
  { id: 'calves', name: 'Calves' },
  { id: 'back', name: 'Lower back' },
  { id: 'upper', name: 'Upper body' },
] as const;

export type SoreArea = (typeof SORE_AREAS)[number]['id'];

/** 0 none, 1 mild (notice it on stairs), 2 sore (hurts to sit or stand), 3 very (changes how you walk). */
export type SoreLevel = 0 | 1 | 2 | 3;

export const SORE_LEVELS: { level: SoreLevel; name: string; hint: string }[] = [
  { level: 0, name: 'None', hint: 'Nothing' },
  { level: 1, name: 'Mild', hint: 'You notice it on stairs' },
  { level: 2, name: 'Sore', hint: 'It hurts to sit down or stand up' },
  { level: 3, name: 'Very', hint: 'It changes how you walk' },
];

export const areaName = (id: SoreArea) => SORE_AREAS.find((a) => a.id === id)?.name ?? id;

/** One soreness check-in per day. Unrated areas are left out. */
export interface CheckIn {
  date: string;
  soreness: Partial<Record<SoreArea, SoreLevel>>;
  note?: string;
}

/** What the AI coach wants next time for one exercise. Empty fields mean "no change". */
export interface CoachTarget {
  exerciseId: string;
  kg?: number;
  reps?: number;
  sets?: number;
  /** Ladder step, 1–4. */
  step?: number;
  /** Sit this exercise out next time. */
  skip?: boolean;
  why: string;
}

export interface CoachPlan {
  createdAt: string;
  model: string;
  summary: string;
  /** Things to raise with a physio or doctor, or to stop for. */
  flags: string[];
  targets: CoachTarget[];
  /** The sessions it had seen. A lift logged in a newer session falls back to the rules. */
  sessionIds: string[];
}

export type RunKind = 'easy' | 'long' | 'short' | 'other';
export type RunEffort = 'easy' | 'steady' | 'hard';

/** One run. Time is optional; pace is worked out from it. */
export interface RunLog {
  id: string;
  date: string;
  km: number;
  seconds?: number;
  kind: RunKind;
  effort?: RunEffort;
  pain?: boolean;
  note?: string;
}

export interface LogDoc {
  version: 1;
  sessions: LoggedSession[];
  checkins?: CheckIn[];
  runs?: RunLog[];
  coach?: CoachPlan | null;
}

// Week 1 of tracking started Monday 7 December 2026. Months are 0-based.
export const TRACKING_START = new Date(2026, 11, 7);

export const isoDate = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export function parseIso(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDaysIso(iso: string, days: number): string {
  const date = parseIso(iso);
  date.setDate(date.getDate() + days);
  return isoDate(date);
}

const DAY_MS = 86_400_000;

/** Days since tracking started, rounded to whole local days (DST-proof). */
export const dayNumber = (date: Date) => Math.round((date.getTime() - TRACKING_START.getTime()) / DAY_MS);

/** Week 1 is the week of 7 December 2026. */
export const weekNumber = (date: Date) => Math.floor(dayNumber(date) / 7) + 1;

export const shortDate = (date: Date) =>
  date.toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' });

export const newId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export function sortSessions(sessions: LoggedSession[]): LoggedSession[] {
  return [...sessions].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}

// ---------- API ----------

export interface RemoteState {
  doc: LogDoc | null;
  etag: string | null;
  claimed: boolean;
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function parse<T>(response: Response): Promise<T> {
  const body = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new ApiError(response.status, body.error ?? `Request failed (${response.status}).`);
  return body;
}

export async function fetchLog(): Promise<RemoteState> {
  const response = await fetch('/api/log', { cache: 'no-store' });
  const type = response.headers.get('content-type') ?? '';
  // The Vite dev server has no API and answers with index.html.
  if (!type.includes('application/json')) throw new ApiError(0, 'No log API here.');
  return parse<RemoteState>(response);
}

export async function saveLog(
  doc: LogDoc,
  passcode: string,
  etag: string | null,
): Promise<{ etag: string; doc: LogDoc }> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${passcode}`,
  };
  if (etag) headers['If-Match'] = etag;
  const response = await fetch('/api/log', { method: 'PUT', headers, body: JSON.stringify(doc) });
  return parse<{ etag: string; doc: LogDoc }>(response);
}

/** Ask the AI coach to review the saved log. The server saves its plan into the log and returns both. */
export async function requestCoach(context: unknown, passcode: string): Promise<{ etag: string; doc: LogDoc }> {
  const response = await fetch('/api/log', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${passcode}` },
    body: JSON.stringify({ action: 'coach', context }),
  });
  return parse<{ etag: string; doc: LogDoc }>(response);
}

// ---------- This device ----------

const CACHE_KEY = 'rtf-log-cache';
const PASSCODE_KEY = 'rtf-log-passcode';

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Private mode: nothing is remembered on this device.
  }
}

export function readCache(): RemoteState | null {
  const raw = safeGet(CACHE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as RemoteState;
  } catch {
    return null;
  }
}

export const writeCache = (state: RemoteState) => safeSet(CACHE_KEY, JSON.stringify(state));
export const readPasscode = () => safeGet(PASSCODE_KEY);
export const writePasscode = (passcode: string | null) => safeSet(PASSCODE_KEY, passcode);
