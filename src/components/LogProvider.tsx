import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { seedLog } from '../data/seedLog';
import {
  ApiError,
  fetchLog,
  readCache,
  readPasscode,
  saveLog,
  writeCache,
  writePasscode,
  type LogDoc,
  type RemoteState,
} from '../lib/log';
import { LogContext, type LogApi, type LogState } from '../lib/logContext';

function fromRemote(remote: RemoteState | null) {
  return { doc: remote?.doc ?? seedLog, etag: remote?.etag ?? null, claimed: remote?.claimed ?? false };
}

/** Loads the log from the database, keeps a copy on this device, and saves changes. */
export function LogProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<LogState>(() => ({
    ...fromRemote(readCache()),
    connected: false,
    loading: true,
    saving: false,
    error: null,
    needsPasscode: false,
  }));
  const latest = useRef(state);
  useEffect(() => {
    latest.current = state;
  }, [state]);

  useEffect(() => {
    let cancelled = false;
    fetchLog()
      .then((remote) => {
        if (cancelled) return;
        writeCache(remote);
        setState((s) => ({ ...s, ...fromRemote(remote), connected: true, loading: false }));
      })
      .catch(() => {
        if (!cancelled) setState((s) => ({ ...s, connected: false, loading: false }));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const save = useCallback(async (change: (doc: LogDoc) => LogDoc, passcodeInput?: string) => {
    const passcode = passcodeInput?.trim() || readPasscode();
    if (!passcode) {
      setState((s) => ({ ...s, needsPasscode: true, error: null }));
      return false;
    }
    setState((s) => ({ ...s, saving: true, error: null }));
    try {
      let { doc, etag } = latest.current;
      let result;
      try {
        result = await saveLog(change(doc), passcode, etag);
      } catch (error) {
        if (!(error instanceof ApiError && error.status === 409)) throw error;
        // Changed on another device: apply the same change to the fresh copy.
        ({ doc, etag } = fromRemote(await fetchLog()));
        result = await saveLog(change(doc), passcode, etag);
      }
      writePasscode(passcode);
      const remote: RemoteState = { doc: result.doc, etag: result.etag, claimed: true };
      writeCache(remote);
      setState((s) => ({ ...s, ...fromRemote(remote), connected: true, saving: false, needsPasscode: false }));
      return true;
    } catch (error) {
      const unauthorised = error instanceof ApiError && error.status === 401;
      if (unauthorised) writePasscode(null);
      const message =
        error instanceof ApiError && error.status !== 0
          ? error.message
          : 'Couldn’t reach the log. Check your connection and try again.';
      setState((s) => ({ ...s, saving: false, error: message, needsPasscode: unauthorised || s.needsPasscode }));
      return false;
    }
  }, []);

  const clearError = useCallback(() => setState((s) => ({ ...s, error: null })), []);

  const value = useMemo<LogApi>(() => ({ ...state, save, clearError }), [state, save, clearError]);
  return <LogContext value={value}>{children}</LogContext>;
}
