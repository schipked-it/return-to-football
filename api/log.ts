// Training log API, backed by one private JSON document in Vercel Blob.
//
//   GET /api/log  -> { doc, etag, claimed }   (anyone can read, like the rest of the site)
//   PUT /api/log  -> { etag }                 (needs the passcode in `Authorization: Bearer …`)
//
// Writes replace the whole document and are guarded by the ETag from the last
// read (`If-Match`), so two devices can't silently overwrite each other.
// The first save picks the passcode; only its scrypt hash is stored. To reset a
// forgotten passcode, delete `<env>/auth.json` from the Blob store in the Vercel
// dashboard and save again.
//
// This file is self-contained on purpose: Vercel compiles functions on their
// own, so it doesn't import from src/.

import { BlobError, BlobPreconditionFailedError, get, put } from '@vercel/blob';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const ENV = process.env.VERCEL_ENV ?? 'development';
const LOG_PATH = `${ENV}/log.json`;
const AUTH_PATH = `${ENV}/auth.json`;
const MAX_BODY_BYTES = 1_000_000;
const MIN_PASSCODE = 6;

// ---------- Storage ----------

export class ConflictError extends Error {}

export interface Store {
  read(path: string): Promise<{ text: string; etag: string } | null>;
  /** createOnly fails if the path exists; ifMatch fails if the path changed. Both throw ConflictError. */
  write(path: string, text: string, opts: { ifMatch?: string; createOnly?: boolean }): Promise<{ etag: string }>;
}

export const blobStore: Store = {
  async read(path) {
    // useCache: false reads from origin, so a save is visible on the very next load.
    const result = await get(path, { access: 'private', useCache: false });
    if (!result || result.statusCode !== 200) return null;
    return { text: await new Response(result.stream).text(), etag: result.blob.etag };
  },
  async write(path, text, { ifMatch, createOnly }) {
    try {
      const blob = await put(path, text, {
        access: 'private',
        contentType: 'application/json',
        addRandomSuffix: false,
        cacheControlMaxAge: 60,
        ...(ifMatch ? { ifMatch } : { allowOverwrite: !createOnly }),
      });
      return { etag: blob.etag };
    } catch (error) {
      if (error instanceof BlobPreconditionFailedError) throw new ConflictError('changed');
      if (createOnly && error instanceof BlobError && (await blobStore.read(path))) throw new ConflictError('exists');
      throw error;
    }
  },
};

// ---------- Validation ----------
// Rebuild the document field by field so nothing unexpected gets stored.

type Status = 'done' | 'cut' | 'skipped';
const STATUSES: Status[] = ['done', 'cut', 'skipped'];
// Keep in step with SORE_AREAS in src/lib/log.ts.
const SORE_AREAS = ['quads', 'glutes', 'hamstrings', 'groin-left', 'groin-right', 'calves', 'back', 'upper'];

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, max: number) => (typeof v === 'string' && v.length <= max ? v : null);
const num = (v: unknown, min: number, max: number) =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : null;

function optionalText(v: unknown, max: number): string | undefined {
  if (v === undefined || v === null || v === '') return undefined;
  const s = str(v, max);
  if (s === null) throw new Error('text too long');
  return s;
}

export function sanitizeDoc(input: unknown) {
  if (!isObj(input) || input.version !== 1 || !Array.isArray(input.sessions)) throw new Error('bad document');
  if (input.sessions.length > 2000) throw new Error('too many sessions');
  const ids = new Set<string>();
  const sessions = input.sessions.map((s) => {
    if (!isObj(s)) throw new Error('bad session');
    const id = str(s.id, 64);
    const date = str(s.date, 10);
    if (!id || ids.has(id)) throw new Error('bad session id');
    ids.add(id);
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('bad date');
    if (s.sessionId !== 'A' && s.sessionId !== 'B') throw new Error('bad session type');
    if (!Array.isArray(s.entries) || s.entries.length > 40) throw new Error('bad entries');
    const entries = s.entries.map((e) => {
      if (!isObj(e)) throw new Error('bad entry');
      const exerciseId = str(e.exerciseId, 64);
      if (!exerciseId) throw new Error('bad exercise');
      if (!STATUSES.includes(e.status as Status)) throw new Error('bad status');
      if (!Array.isArray(e.sets) || e.sets.length > 12) throw new Error('bad sets');
      const sets = e.sets.map((set) => {
        if (!isObj(set)) throw new Error('bad set');
        const reps = num(set.reps, 0, 200);
        const kg = num(set.kg, 0, 1000);
        if (reps === null || kg === null) throw new Error('bad set');
        return { reps: Math.round(reps), kg: Math.round(kg * 100) / 100 };
      });
      return {
        exerciseId,
        status: e.status as Status,
        sets,
        ...(e.pain === true ? { pain: true } : {}),
        ...(optionalText(e.note, 500) ? { note: optionalText(e.note, 500) } : {}),
      };
    });
    const note = optionalText(s.note, 1000);
    return { id, date, sessionId: s.sessionId, entries, ...(note ? { note } : {}) };
  });
  sessions.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));

  // Soreness check-ins: one per day, each area rated 0 (none) to 3 (very).
  const rawCheckins = input.checkins ?? [];
  if (!Array.isArray(rawCheckins) || rawCheckins.length > 5000) throw new Error('bad check-ins');
  const days = new Set<string>();
  const checkins = rawCheckins.map((c) => {
    if (!isObj(c) || !isObj(c.soreness)) throw new Error('bad check-in');
    const date = str(c.date, 10);
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || days.has(date)) throw new Error('bad check-in date');
    days.add(date);
    const soreness: Record<string, number> = {};
    for (const [area, level] of Object.entries(c.soreness)) {
      if (!SORE_AREAS.includes(area)) throw new Error('bad area');
      if (level !== 0 && level !== 1 && level !== 2 && level !== 3) throw new Error('bad level');
      soreness[area] = level;
    }
    const note = optionalText(c.note, 500);
    return { date, soreness, ...(note ? { note } : {}) };
  });
  checkins.sort((a, b) => a.date.localeCompare(b.date));

  return { version: 1 as const, sessions, checkins };
}

// ---------- Passcode ----------

const hash = (passcode: string, salt: Buffer) => scryptSync(passcode, salt, 32);

function matches(passcode: string, auth: { salt: string; hash: string }): boolean {
  const expected = Buffer.from(auth.hash, 'base64');
  const actual = hash(passcode, Buffer.from(auth.salt, 'base64'));
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

// ---------- Handler ----------

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export function createHandler(store: Store) {
  async function readAuth() {
    const found = await store.read(AUTH_PATH);
    return found ? (JSON.parse(found.text) as { salt: string; hash: string }) : null;
  }

  async function handleGet() {
    const [log, auth] = await Promise.all([store.read(LOG_PATH), readAuth()]);
    return json({ doc: log ? JSON.parse(log.text) : null, etag: log?.etag ?? null, claimed: auth !== null });
  }

  async function handlePut(request: Request) {
    const header = request.headers.get('authorization') ?? '';
    const passcode = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (passcode.length < MIN_PASSCODE || passcode.length > 200) {
      return json({ error: `The passcode needs at least ${MIN_PASSCODE} characters.` }, 401);
    }

    let auth = await readAuth();
    if (!auth) {
      // First save: this passcode becomes the passcode.
      const salt = randomBytes(16);
      const fresh = { salt: salt.toString('base64'), hash: hash(passcode, salt).toString('base64') };
      try {
        await store.write(AUTH_PATH, JSON.stringify(fresh), { createOnly: true });
        auth = fresh;
      } catch (error) {
        if (!(error instanceof ConflictError)) throw error;
        auth = await readAuth(); // someone claimed it a moment ago
      }
    }
    if (!auth || !matches(passcode, auth)) return json({ error: 'That passcode doesn’t match.' }, 401);

    const length = Number(request.headers.get('content-length') ?? 0);
    if (length > MAX_BODY_BYTES) return json({ error: 'Too big.' }, 413);
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) return json({ error: 'Too big.' }, 413);

    let doc;
    try {
      doc = sanitizeDoc(JSON.parse(text));
    } catch (error) {
      return json({ error: `That log doesn’t look right (${(error as Error).message}).` }, 400);
    }

    const ifMatch = request.headers.get('if-match') ?? undefined;
    try {
      const { etag } = await store.write(LOG_PATH, JSON.stringify(doc), ifMatch ? { ifMatch } : { createOnly: true });
      return json({ etag, doc });
    } catch (error) {
      if (error instanceof ConflictError) {
        return json({ error: 'The log changed on another device. Reload and try again.' }, 409);
      }
      throw error;
    }
  }

  return async function handle(request: Request): Promise<Response> {
    try {
      if (request.method === 'GET') return await handleGet();
      if (request.method === 'PUT') return await handlePut(request);
      return json({ error: 'Method not allowed' }, 405);
    } catch (error) {
      console.error(error);
      return json({ error: 'The log store isn’t answering. Try again in a minute.' }, 500);
    }
  };
}

const handle = createHandler(blobStore);

export default {
  fetch(request: Request) {
    return handle(request);
  },
};
