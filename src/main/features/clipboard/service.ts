import { formatRecoveryKey } from "../../../shared/recovery-key.ts";

/** Copies a recovery key for the user (`clipboard:writeRecoveryKey`). */
export interface IClipboardService {
  /** Writes a normalized recovery key in its grouped display form. */
  writeRecoveryKey: (key: string) => Promise<void>;
}

/**
 * Creates the clipboard service. `writeText` is Electron's
 * `clipboard.writeText` (async since Electron 45), injected so the service
 * runs in plain Node.
 */
export function createClipboardService(
  writeText: (text: string) => Promise<void>
): IClipboardService {
  return {
    writeRecoveryKey: (key) => writeText(formatRecoveryKey(key)),
  };
}
