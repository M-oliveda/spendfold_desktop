/**
 * Stable error codes (MASTERPLAN 4.9). Ranges: `SPF-1xxx` storage,
 * `SPF-2xxx` validation, `SPF-3xxx` auth, `SPF-4xxx` files, `SPF-5xxx`
 * backup, `SPF-9xxx` unexpected. A code never changes meaning once released;
 * each one has a translated message in `locales/<lang>/errors.json` and a
 * help entry.
 */
export const ERROR_CODES = {
  STORAGE_OPEN_FAILED: "SPF-1001",
  STORAGE_WRONG_KEY: "SPF-1002",
  STORAGE_MIGRATION_FAILED: "SPF-1003",
  STORAGE_BACKUP_FAILED: "SPF-1004",
  STORAGE_BUSY: "SPF-1005",
  DATA_FOLDER_INCOMPLETE: "SPF-1006",
  KEYRING_CORRUPT: "SPF-1007",
  VALIDATION_FAILED: "SPF-2001",
  USERNAME_TAKEN: "SPF-2002",
  PASSWORD_UNCHANGED: "SPF-2003",
  FAMILY_NAME_TAKEN: "SPF-2004",
  CLASS_NAME_TAKEN: "SPF-2005",
  FAMILY_IN_USE: "SPF-2006",
  CLASS_IN_USE: "SPF-2007",
  NOT_FOUND: "SPF-2008",
  REPORT_TOO_LARGE: "SPF-2009",
  CURRENCY_IN_USE: "SPF-2010",
  SESSION_LOCKED: "SPF-3001",
  FORBIDDEN: "SPF-3002",
  SENDER_REJECTED: "SPF-3003",
  AUTH_INVALID_CREDENTIALS: "SPF-3004",
  PASSWORD_CHANGE_REQUIRED: "SPF-3005",
  LAST_ADMIN: "SPF-3006",
  RECOVERY_KEY_INVALID: "SPF-3007",
  SETUP_ALREADY_DONE: "SPF-3008",
  SELF_ACTION_FORBIDDEN: "SPF-3009",
  AUTH_THROTTLED: "SPF-3010",
  EXPORT_WRITE_FAILED: "SPF-4001",
  ATTACHMENT_TYPE_UNSUPPORTED: "SPF-4002",
  ATTACHMENT_TOO_LARGE: "SPF-4003",
  ATTACHMENT_LIMIT: "SPF-4004",
  ATTACHMENT_DUPLICATE: "SPF-4005",
  PRINT_FAILED: "SPF-4006",
  PRINT_BUSY: "SPF-4007",
  BACKUP_INVALID: "SPF-5001",
  BACKUP_DAMAGED: "SPF-5002",
  BACKUP_TOO_NEW: "SPF-5003",
  BACKUP_TOO_LARGE: "SPF-5004",
  IMPORT_ROLLED_BACK: "SPF-5005",
  BACKUP_BUSY: "SPF-5006",
  BACKUP_EXPIRED: "SPF-5007",
  BACKUP_ACCOUNT_NOT_ADMIN: "SPF-5008",
  UNEXPECTED: "SPF-9001",
} as const;

/** The symbolic name of an error, such as `SESSION_LOCKED`. */
export type ErrorName = keyof typeof ERROR_CODES;

/** A stable error code, such as `SPF-3001`. */
export type ErrorCode = (typeof ERROR_CODES)[ErrorName];

const KNOWN_CODES: ReadonlySet<string> = new Set(Object.values(ERROR_CODES));

/** Tells whether `value` is one of the stable error codes. */
export function isErrorCode(value: unknown): value is ErrorCode {
  return typeof value === "string" && KNOWN_CODES.has(value);
}
