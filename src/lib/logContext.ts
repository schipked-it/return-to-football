import { createContext, useContext } from 'react';
import type { LogDoc } from './log';

export interface LogState {
  /** The saved log, or the starting log before the first save. */
  doc: LogDoc;
  etag: string | null;
  /** A passcode has been set, so saving needs it. */
  claimed: boolean;
  /** True once the database has answered; false while loading or unreachable. */
  connected: boolean;
  loading: boolean;
  saving: boolean;
  error: string | null;
  /** Saving needs a passcode this device doesn't have yet. */
  needsPasscode: boolean;
}

export interface LogApi extends LogState {
  /** Apply a change to the log and save it. Resolves true when it's saved. */
  save: (change: (doc: LogDoc) => LogDoc, passcode?: string) => Promise<boolean>;
  clearError: () => void;
}

export const LogContext = createContext<LogApi | null>(null);

export function useLog(): LogApi {
  const value = useContext(LogContext);
  if (!value) throw new Error('useLog needs a LogProvider');
  return value;
}
