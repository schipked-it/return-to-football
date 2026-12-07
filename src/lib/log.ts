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
}

export interface LoggedSession {
  id: string;
  /** Local date, YYYY-MM-DD. */
  date: string;
  sessionId: 'A' | 'B';
  entries: LogEntry[];
  note?: string;
}

export interface LogDoc {
  version: 1;
  sessions: LoggedSession[];
}

// Week 1 of tracking started Monday 7 December 2026. Months are 0-based.
export const TRACKING_START = new Date(2026, 11, 7);

export const isoDate = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export function parseIso(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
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
