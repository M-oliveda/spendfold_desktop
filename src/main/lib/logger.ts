import winston from "winston";
import DailyRotateFile from "winston-daily-rotate-file";

import type { AppEnv } from "../../shared/schemas/app.ts";
import type Transport from "winston-transport";

/** Structured context for one log entry. */
export type LogMeta = Readonly<Record<string, unknown>>;

/**
 * The logging surface the app depends on, so modules can be tested with a
 * fake and never import Winston themselves.
 */
export interface ILogger {
  error: (message: string, meta?: LogMeta) => unknown;
  warn: (message: string, meta?: LogMeta) => unknown;
  info: (message: string, meta?: LogMeta) => unknown;
  debug: (message: string, meta?: LogMeta) => unknown;
  /** A logger that adds `meta` to every entry, such as a correlation id. */
  child: (meta: LogMeta) => ILogger;
}

/** The levels Spendfold logs at, most severe first. */
export const LOGGER_LEVELS = ["error", "warn", "info", "debug"] as const;

/** A level Spendfold logs at. */
export type LoggerLevel = (typeof LOGGER_LEVELS)[number];

/** What replaces a value that must never be logged. */
export const REDACTED = "[redacted]";

/**
 * Keys whose values are never logged (MASTERPLAN 4.11): passwords, keys,
 * recovery keys, amounts, notes, file contents and usernames. Matched
 * anywhere in the key, case-insensitively, so `newPassword` and
 * `amountMinor` are caught too. Log the user id instead of the username.
 */
const SENSITIVE_KEY =
  /pass|secret|token|key|recovery|dek|kek|amount|note|content|username|salt|iv$/iu;

/** Deeper values are replaced, so a cyclic or huge object cannot hang. */
const MAX_DEPTH = 6;

/** Keys Winston itself sets; they are never redacted. */
const WINSTON_KEYS = new Set(["level", "message", "timestamp"]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

/**
 * An error as it may be logged: its name and stack frames, without the
 * message line, which can quote user data (a SQL value, a path).
 */
function describeError(error: Error): Record<string, unknown> {
  const frames = (error.stack ?? "").split("\n").slice(1).join("\n").trim();
  return frames === "" ? { name: error.name } : { name: error.name, frames };
}

/**
 * Returns a copy of `value` with every sensitive key's value replaced by
 * {@link REDACTED}. Errors keep only their name and stack frames.
 */
export function redact(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    return REDACTED;
  }
  if (value instanceof Error) {
    return describeError(value);
  }
  if (Array.isArray(value)) {
    return value.map((item: unknown) => redact(item, depth + 1));
  }
  if (!isPlainObject(value)) {
    return value;
  }
  const copy: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    copy[key] = SENSITIVE_KEY.test(key) ? REDACTED : redact(item, depth + 1);
  }
  return copy;
}

/** The Winston format that applies {@link redact} to an entry's metadata. */
export const redactFormat = winston.format((info) => {
  for (const key of Object.keys(info)) {
    if (!WINSTON_KEYS.has(key)) {
      info[key] = SENSITIVE_KEY.test(key) ? REDACTED : redact(info[key], 1);
    }
  }
  return info;
});

/**
 * Picks the log level: a valid `LOG_LEVEL` wins; otherwise `debug` for local
 * builds and `info` for everything else (MASTERPLAN 4.11).
 */
export function resolveLogLevel(
  override: string | undefined,
  appEnv: AppEnv
): LoggerLevel {
  const wanted = override?.trim().toLowerCase();
  const match = LOGGER_LEVELS.find((level) => level === wanted);
  if (match !== undefined) {
    return match;
  }
  return appEnv === "local" ? "debug" : "info";
}

/** Rotating JSON-lines files in `dir`: one per day, 14 days, 10 MB each. */
export function createFileTransport(dir: string): Transport {
  return new DailyRotateFile({
    dirname: dir,
    filename: "spendfold-%DATE%.log",
    datePattern: "YYYY-MM-DD",
    maxFiles: "14d",
    maxSize: "10m",
    createSymlink: false,
    auditFile: `${dir}/.audit.json`,
  });
}

/** The longest wait for one transport to flush when the logger closes. */
export const FLUSH_TIMEOUT_MS = 2000;

/**
 * Ends a transport's own output and waits until it is written. Winston's
 * `end()` finishes the transport stream but not the file stream inside
 * `winston-daily-rotate-file`, whose `close()` ends it and emits `finish`
 * once the data is on disk. Transports without `close()` are already done.
 * A timeout keeps a transport that never answers from blocking shutdown.
 */
export function flushTransport(transport: Transport): Promise<void> {
  if (transport.close === undefined) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, FLUSH_TIMEOUT_MS);
    transport.once("finish", () => {
      clearTimeout(timer);
      resolve();
    });
    transport.close?.();
  });
}

/** What {@link createLogger} needs. */
export interface ICreateLoggerOptions {
  readonly level: LoggerLevel;
  readonly appEnv: AppEnv;
  readonly version: string;
  /** Where entries go: the rotating files in the app, a fake in tests. */
  readonly transports: readonly Transport[];
}

/** A logger and the way to flush it before the process exits. */
export interface ILoggerHandle {
  readonly logger: ILogger;
  /**
   * Ends the logger, then every transport, and resolves once their files
   * are flushed to disk. Call it once.
   */
  readonly close: () => Promise<void>;
}

/**
 * Creates the app logger (MASTERPLAN 4.11, deviation V4): JSON lines with a
 * timestamp and `{ service, version, env }`, redacted before any transport
 * sees them. Nothing is sent anywhere.
 */
export function createLogger(options: ICreateLoggerOptions): ILoggerHandle {
  const logger = winston.createLogger({
    level: options.level,
    levels: { error: 0, warn: 1, info: 2, debug: 3 },
    defaultMeta: {
      service: "spendfold",
      version: options.version,
      env: options.appEnv,
    },
    format: winston.format.combine(
      redactFormat(),
      winston.format.timestamp(),
      winston.format.json()
    ),
    transports: [...options.transports],
  });
  const close = async (): Promise<void> => {
    // Every entry reaches its transports, then each transport flushes.
    await new Promise<void>((resolve) => {
      logger.on("finish", () => {
        resolve();
      });
      logger.end();
    });
    await Promise.all(options.transports.map(flushTransport));
  };
  return { logger, close };
}
