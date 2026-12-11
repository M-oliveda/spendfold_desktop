import { ERROR_CODES } from "../../shared/errors.ts";

import type { ErrorCode, ErrorName } from "../../shared/errors.ts";
import type {
  ErrorParams,
  IErrorData,
  IValidationIssue,
} from "../../shared/ipc/envelope.ts";

/** Optional details of an {@link AppError}. */
export interface IAppErrorOptions {
  readonly params?: ErrorParams;
  readonly issues?: readonly IValidationIssue[];
  readonly cause?: unknown;
}

/**
 * An expected failure with a stable code (MASTERPLAN 4.9). Services throw it;
 * the IPC router turns it into a result envelope. Its `message` is the
 * symbolic name, for logs only: users see the translated text for `code`.
 */
export class AppError extends Error {
  readonly code: ErrorCode;
  readonly params: ErrorParams | undefined;
  readonly issues: readonly IValidationIssue[] | undefined;

  constructor(name: ErrorName, options: IAppErrorOptions = {}) {
    super(name, { cause: options.cause });
    this.name = "AppError";
    this.code = ERROR_CODES[name];
    this.params = options.params;
    this.issues = options.issues;
  }
}

/**
 * Turns anything thrown into the data that may cross IPC. An `AppError`
 * keeps its code and details; anything else becomes `SPF-9001` without its
 * message, which could hold paths or data.
 */
export function toErrorData(error: unknown): IErrorData {
  if (!(error instanceof AppError)) {
    return { code: ERROR_CODES.UNEXPECTED };
  }
  return {
    code: error.code,
    ...(error.params === undefined ? {} : { params: error.params }),
    ...(error.issues === undefined ? {} : { issues: error.issues }),
  };
}
