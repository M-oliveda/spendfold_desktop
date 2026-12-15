import { ERROR_CODES } from "@shared/errors.ts";

import { IpcError } from "./ipc.ts";

import type { ErrorCode } from "@shared/errors.ts";

/**
 * The stable code of a failed call (MASTERPLAN 4.9); anything that is not
 * an {@link IpcError} is unexpected. Translate it with `errors:<code>`.
 */
export function errorCodeOf(error: unknown): ErrorCode {
  return error instanceof IpcError ? error.code : ERROR_CODES.UNEXPECTED;
}

/** Messages the shared schemas give their custom checks (`app:validation`). */
const VALIDATION_MESSAGES = new Set([
  "required",
  "passwordTooShort",
  "passwordTooLong",
  "passwordIsUsername",
  "passwordUnchanged",
  "passwordsDiffer",
  "usernameFormat",
  "displayNameTooLong",
  "nameTooLong",
  "descriptionTooLong",
  "invalid_recovery_key",
  "recoveryKeyGroupMismatch",
  "mustConfirm",
  "chooseClass",
  "amountInvalid",
  "amountPositive",
  "dateOutOfRange",
  "receiptNumberTooLong",
  "notesTooLong",
  "rangeReversed",
  "reportTitleTooLong",
  "autoLockRange",
]);

/**
 * The translation key of a form error's message. The shared schemas set
 * their own keys; Zod's built-in messages (English) map to a generic one,
 * so no untranslated text reaches the screen.
 */
export function validationKey(message: string | undefined): string {
  return message !== undefined && VALIDATION_MESSAGES.has(message)
    ? `app:validation.${message}`
    : "app:validation.invalid";
}
