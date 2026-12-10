import type { ErrorCode } from "../../../shared/errors.ts";
import type {
  ErrorParams,
  IErrorData,
  IValidationIssue,
  Result,
} from "../../../shared/ipc/envelope.ts";

/**
 * A failed IPC call, as TanStack Query sees it. The UI shows the translated
 * message for `code` (`errors:<code>`), never `message`.
 */
export class IpcError extends Error {
  readonly code: ErrorCode;
  readonly params: ErrorParams | undefined;
  readonly issues: readonly IValidationIssue[] | undefined;

  constructor(error: IErrorData) {
    super(error.code);
    this.name = "IpcError";
    this.code = error.code;
    this.params = error.params;
    this.issues = error.issues;
  }
}

/**
 * Resolves to the data of a successful call and rejects with an
 * {@link IpcError} otherwise, so query and mutation functions can use the
 * result envelope like a normal promise.
 */
export async function unwrap<T>(call: Promise<Result<T>>): Promise<T> {
  const result = await call;
  if (!result.ok) {
    throw new IpcError(result.error);
  }
  return result.data;
}
