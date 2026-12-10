import type { ErrorCode } from "../errors.ts";

/** Values an error message may interpolate, such as a field's maximum. */
export type ErrorParams = Readonly<Record<string, string | number | boolean>>;

/** One field that failed validation. `path` locates it in the input. */
export interface IValidationIssue {
  readonly path: readonly (string | number)[];
  /** The Zod issue code, such as `too_big`, mapped to a message by the UI. */
  readonly code: string;
}

/**
 * An error as it crosses IPC: data, not a thrown object, because Electron
 * drops custom `Error` properties (MASTERPLAN 4.2). The renderer maps `code`
 * to a translated message.
 */
export interface IErrorData {
  readonly code: ErrorCode;
  readonly params?: ErrorParams;
  /** Set only for `VALIDATION_FAILED`. */
  readonly issues?: readonly IValidationIssue[];
}

/** A successful call. */
export interface IOk<T> {
  readonly ok: true;
  readonly data: T;
}

/** A failed call. */
export interface IFail {
  readonly ok: false;
  readonly error: IErrorData;
}

/** What every IPC call resolves to. */
export type Result<T> = IOk<T> | IFail;

/** Wraps a successful value. */
export function ok<T>(data: T): IOk<T> {
  return { ok: true, data };
}

/** Wraps an error. */
export function fail(error: IErrorData): IFail {
  return { ok: false, error };
}
